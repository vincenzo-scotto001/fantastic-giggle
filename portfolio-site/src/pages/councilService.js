// councilService.js - Runs a Council of Elders debate against /api/council.
//
// Flow: start (server picks the 7 elders and their order, returns a signed
// debate token) -> one turn per elder per round, each passing back the
// transcript signature -> voting (every elder gives a closing answer and votes).
//
//  - the "typing..." pause runs at the same time as the model call, so a turn
//    takes max(pause, API latency) rather than the sum
//  - cancellable via AbortSignal (leaving the page stops further API calls)
//  - one retry per turn; `onDebateComplete` is awaited so its errors propagate

// All times in milliseconds. Tweak here to change the feel of the debate.
export const PACING = {
  opening: 1500, // pause after the "Council convenes" message
  typingMin: 1500, // minimum "typing..." time per turn
  typingJitter: 1500, // random extra typing time (0..jitter)
  afterSpeak: 600, // pause after an elder's message appears
  deliberating: 2000, // minimum "deliberating" time before the verdict
  reveal: 700, // pause before the results appear
};

const FALLBACK_REASONING =
  'The council could not complete its vote, so the chair picked an answer. No point was awarded.';

export class RateLimitError extends Error {
  constructor(message, retryAfter) {
    super(message || 'The Council needs a breather. Please try again in a few minutes.');
    this.name = 'RateLimitError';
    this.retryAfter = retryAfter;
  }
}

// A turn could not be completed, so the (signed) debate can't continue.
export class DebateInterruptedError extends Error {
  constructor(message) {
    super(message);
    this.name = 'DebateInterruptedError';
  }
}

function abortError() {
  const error = new Error('Debate cancelled');
  error.name = 'AbortError';
  return error;
}

export function isAbortError(error) {
  return Boolean(error) && error.name === 'AbortError';
}

const isRateLimitError = (error) => Boolean(error) && error.name === 'RateLimitError';

// setTimeout as a promise that rejects if the signal aborts.
function delay(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal && signal.aborted) {
      reject(abortError());
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError());
    };
    const timer = setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
  });
}

class CouncilDebateService {
  constructor({ apiUrl = '/api/council', pacing = {} } = {}) {
    this.apiUrl = apiUrl;
    this.pacing = { ...PACING, ...pacing };
  }

  async post(action, data, signal) {
    const response = await fetch(this.apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, data }),
      signal,
    });

    if (response.status === 429) {
      const body = await response.json().catch(() => ({}));
      throw new RateLimitError(body.message, body.retryAfter);
    }
    if (!response.ok) {
      const error = new Error(`${action} request failed (${response.status})`);
      error.status = response.status;
      throw error;
    }
    return response.json();
  }

  // Ask the server to convene a council. Returns { token, elders, turns }.
  async startDebate(question, signal) {
    const council = await this.post('start', { question }, signal);
    if (!council || typeof council.token !== 'string' || !Array.isArray(council.elders) || council.elders.length < 2) {
      throw new Error('Invalid response when starting the debate');
    }
    return council;
  }

  // One elder's turn (one retry). Returns { response, transcriptMac }.
  async takeTurn({ token, elder, previousMessages, transcriptMac }, signal) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const data = await this.post(
          'elderResponse',
          { token, elder: { id: elder.id }, previousMessages, transcriptMac },
          signal
        );
        if (data && typeof data.response === 'string' && data.response && typeof data.transcriptMac === 'string') {
          return data;
        }
        throw new Error('Empty response');
      } catch (error) {
        if (isAbortError(error) || isRateLimitError(error)) throw error;
        console.error(`Error getting response for ${elder.name} (attempt ${attempt + 1}):`, error);
        if (error.status >= 400 && error.status < 500) break; // retrying won't help
      }
    }
    throw new DebateInterruptedError(`${elder.name} could not take their turn.`);
  }

  // Orchestrate the full debate. Pass an AbortSignal as the 3rd argument to cancel.
  async orchestrateDebate(question, callbacks, signal) {
    const { onCouncilSelected, onElderTyping, onElderSpeak, onSystemMessage, onDebateComplete } = callbacks;
    const pacing = this.pacing;

    const council = await this.startDebate(question, signal);
    const { elders, token } = council;
    const turns = council.turns || elders.length * 2;
    if (onCouncilSelected) onCouncilSelected(elders);

    onSystemMessage(`The Council convenes to discuss: "${question}"`);
    await delay(pacing.opening, signal);

    const debateMessages = [];
    let transcriptMac = '';

    for (let turn = 0; turn < turns; turn++) {
      const elder = elders[turn % elders.length];
      onElderTyping(elder);

      const typingTime = pacing.typingMin + Math.random() * pacing.typingJitter;

      // Ask the model while the typing indicator is already showing.
      const [reply] = await Promise.all([
        this.takeTurn({ token, elder, previousMessages: debateMessages, transcriptMac }, signal),
        delay(typingTime, signal),
      ]);

      onElderSpeak(elder, reply.response);
      debateMessages.push({ elderId: elder.id, elder: elder.name, content: reply.response });
      transcriptMac = reply.transcriptMac;

      await delay(pacing.afterSpeak, signal);
    }

    onSystemMessage('The elders give their final answers and cast their votes...');
    const [votingResult] = await Promise.all([
      this.conductVoting({ token, debateMessages, transcriptMac, elders }, signal),
      delay(pacing.deliberating, signal),
    ]);

    onSystemMessage('The Council has reached a decision...');
    await delay(pacing.reveal, signal);

    await onDebateComplete(votingResult);
  }

  // Every elder gives a closing answer and votes; the server tallies, awards the
  // point and returns the winning answer as `summary`.
  async conductVoting({ token, debateMessages, transcriptMac, elders }, signal) {
    try {
      const votingResult = await this.post(
        'voting',
        { token, previousMessages: debateMessages, transcriptMac },
        signal
      );
      if (!votingResult || !votingResult.winner) {
        throw new Error('Voting returned no winner');
      }
      return votingResult;
    } catch (error) {
      if (isAbortError(error) || isRateLimitError(error)) throw error;
      console.error('Error conducting voting:', error);

      // Still show the user a result, but never award a point for it.
      const randomWinner = elders[Math.floor(Math.random() * elders.length)];
      return {
        winner: randomWinner.name,
        winnerId: randomWinner.id,
        reasoning: FALLBACK_REASONING,
        votes: {},
        summary: '',
        fallback: true,
        pointsAwarded: false,
      };
    }
  }
}

export default CouncilDebateService;
