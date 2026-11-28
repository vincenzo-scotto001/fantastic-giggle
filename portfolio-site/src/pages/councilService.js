// councilService.js - Runs a Council of Elders debate against the backend API.
//
// Changes vs. the previous version:
//  - the "typing..." pause now runs AT THE SAME TIME as the model call instead of
//    before it, so each turn takes max(pause, API latency) rather than the sum
//  - the voting call overlaps the "deliberating" pause the same way
//  - uniform Fisher-Yates shuffle (the old `sort(() => Math.random() - 0.5)` is
//    biased, which skews both who gets picked and who speaks first)
//  - cancellable via AbortSignal, so leaving the page stops the debate (and the
//    billable API calls) instead of letting it run on in the background
//  - one retry per elder turn before falling back to a canned line
//  - `onDebateComplete` is awaited, so its errors reach the caller's try/catch
//  - removed unused prompt-building helpers (prompts live in api/council.js)

// All times in milliseconds. Tweak here to change the feel of the debate.
export const PACING = {
  opening: 1500, // pause after the "Council convenes" message
  typingMin: 1500, // minimum "typing..." time per turn
  typingJitter: 1500, // random extra typing time (0..jitter)
  afterSpeak: 600, // pause after an elder's message appears (was 1000)
  deliberating: 2000, // minimum "deliberating" time before the verdict
  reveal: 700, // pause before the results appear (was 1000)
};

const DEFAULT_REASONING = 'The council reached a decision through deliberation.';

// Unbiased shuffle; returns a new array.
export function shuffle(list, random = Math.random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function abortError() {
  const error = new Error('Debate cancelled');
  error.name = 'AbortError';
  return error;
}

export function isAbortError(error) {
  return Boolean(error) && error.name === 'AbortError';
}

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

// The server looks elders up by id and owns their personalities, so only
// identifying fields are sent.
const toApiElder = ({ id, name }) => ({ id, name });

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

    if (!response.ok) {
      throw new Error(`${action} request failed (${response.status})`);
    }
    return response.json();
  }

  // Get a single elder's response via API (one retry, then a canned line).
  async getElderResponse(elder, question, previousMessages, round, signal) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const data = await this.post(
          'elderResponse',
          { elder: toApiElder(elder), question, previousMessages, round },
          signal
        );
        if (data && typeof data.response === 'string' && data.response.trim()) {
          return data.response;
        }
        throw new Error('Empty response');
      } catch (error) {
        if (isAbortError(error)) throw error;
        console.error(`Error getting response for ${elder.name} (attempt ${attempt + 1}):`, error);
      }
    }
    return `As ${elder.name}, I believe we need to carefully consider all aspects of this question.`;
  }

  // Orchestrate the full debate. Pass an AbortSignal as the 4th argument to cancel.
  async orchestrateDebate(question, selectedElders, callbacks, signal) {
    const { onElderTyping, onElderSpeak, onSystemMessage, onDebateComplete } = callbacks;
    const pacing = this.pacing;
    const debateMessages = [];
    const speakingOrder = this.determineSpeakingOrder(selectedElders);

    onSystemMessage(`The Council convenes to discuss: "${question}"`);
    await delay(pacing.opening, signal);

    for (let round = 0; round < 2; round++) {
      for (const elder of speakingOrder) {
        onElderTyping(elder);

        const typingTime = pacing.typingMin + Math.random() * pacing.typingJitter;

        // Ask the model while the typing indicator is already showing.
        const [response] = await Promise.all([
          this.getElderResponse(elder, question, debateMessages, round, signal),
          delay(typingTime, signal),
        ]);

        onElderSpeak(elder, response);
        debateMessages.push({ elder: elder.name, content: response });

        await delay(pacing.afterSpeak, signal);
      }
    }

    onSystemMessage('The Council is deliberating...');
    const [votingResult] = await Promise.all([
      this.conductVoting(question, selectedElders, debateMessages, signal),
      delay(pacing.deliberating, signal),
    ]);

    onSystemMessage('The Council has reached a decision...');
    await delay(pacing.reveal, signal);

    await onDebateComplete(votingResult);
  }

  // Random speaking order.
  determineSpeakingOrder(elders) {
    return shuffle(elders);
  }

  // Conduct voting among elders via API. The server also awards the leaderboard
  // point (`pointsAwarded`) and returns a final-answer `summary`.
  async conductVoting(question, elders, debateMessages, signal) {
    try {
      const votingResult = await this.post(
        'voting',
        { question, elders: elders.map(toApiElder), debateMessages },
        signal
      );

      if (!votingResult || !votingResult.winner) {
        throw new Error('Voting returned no winner');
      }
      return votingResult;
    } catch (error) {
      if (isAbortError(error)) throw error;
      console.error('Error conducting voting:', error);

      // Still show the user a result, but never award a point for it.
      const randomWinner = elders[Math.floor(Math.random() * elders.length)];
      return {
        winner: randomWinner.name,
        winnerId: randomWinner.id,
        reasoning: DEFAULT_REASONING,
        votes: {},
        summary: '',
        fallback: true,
        pointsAwarded: false,
      };
    }
  }

  // Generate a summary of the debate outcome via API (only needed when the
  // voting response did not already include one).
  async generateDebateSummary(question, winner, reasoning, signal) {
    try {
      const data = await this.post('summary', { question, winner, reasoning }, signal);
      if (data && typeof data.summary === 'string' && data.summary.trim()) {
        return data.summary;
      }
      throw new Error('Empty summary');
    } catch (error) {
      if (isAbortError(error)) throw error;
      console.error('Error generating summary:', error);
      return `The council has spoken. ${winner} presented the winning argument.`;
    }
  }
}

export default CouncilDebateService;
