import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import CouncilDebateService, { isAbortError } from '../pages/councilService';
import { ELDERS } from '../data/elders';
import ElderAvatar from '../components/council/ElderAvatar';
import RichText from '../components/RichText';
import Verdict from '../components/council/Verdict';
import Leaderboard, { standingRowId } from '../components/council/Leaderboard';
import Roster from '../components/council/Roster';
import '../styles/CouncilOfElders.css';

const MAX_QUESTION = 500;

const LEADERBOARD_POLL_MS = 30000;

// Highest points first; ties broken alphabetically so the order is stable.
const byPointsThenName = (a, b) => b.points - a.points || a.name.localeCompare(b.name);

const CouncilOfEldersWithAPI = () => {
  // Initialize debate service
  const [debateService] = useState(() => new CouncilDebateService());

  // State management
  const [eldersList, setEldersList] = useState(ELDERS);
  const [question, setQuestion] = useState('');
  const [askHint, setAskHint] = useState(false);
  const [debateMessages, setDebateMessages] = useState([]);
  const [selectedElders, setSelectedElders] = useState([]);
  const [isDebating, setIsDebating] = useState(false);
  const [typingElder, setTypingElder] = useState(null);
  const [showResults, setShowResults] = useState(false);
  const [winningAnswer, setWinningAnswer] = useState(null);
  const [finalAnswer, setFinalAnswer] = useState('');
  const [pointsAwarded, setPointsAwarded] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [votingDetails, setVotingDetails] = useState(null);
  const [isLoadingLeaderboard, setIsLoadingLeaderboard] = useState(true);

  const debateContainerRef = useRef(null);
  const verdictRef = useRef(null);
  const timerIntervalRef = useRef(null);
  const abortRef = useRef(null); // non-null while a debate is running

  // The leaderboard is just the elders sorted by points - no separate state to keep in sync.
  const leaderboard = useMemo(() => [...eldersList].sort(byPointsThenName), [eldersList]);

  const fetchLeaderboard = useCallback(async (signal) => {
    try {
      const response = await fetch('/api?action=getLeaderboard', { signal });
      if (!response.ok) throw new Error(`Leaderboard request failed (${response.status})`);
      const data = await response.json();

      if (Array.isArray(data.elders)) {
        const pointsById = new Map(data.elders.map((e) => [Number(e.id), e.points]));
        setEldersList((prev) =>
          prev.map((elder) => ({ ...elder, points: pointsById.get(elder.id) ?? 0 }))
        );
      }
    } catch (error) {
      if (!isAbortError(error)) console.error('Error fetching leaderboard:', error);
    } finally {
      // Only the first load shows the "Loading leaderboard..." placeholder; later
      // refreshes update in place instead of blanking the table every 30 seconds.
      setIsLoadingLeaderboard(false);
    }
  }, []);

  // Load the leaderboard, then refresh it periodically while the tab is visible.
  useEffect(() => {
    const controller = new AbortController();
    fetchLeaderboard(controller.signal);

    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible') fetchLeaderboard(controller.signal);
    };
    const interval = setInterval(refreshIfVisible, LEADERBOARD_POLL_MS);
    document.addEventListener('visibilitychange', refreshIfVisible);

    return () => {
      controller.abort();
      clearInterval(interval);
      document.removeEventListener('visibilitychange', refreshIfVisible);
    };
  }, [fetchLeaderboard]);

  const stopTimer = useCallback(() => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
  }, []);

  // Leaving the page cancels a running debate (stops further API calls) and its timer.
  useEffect(() => {
    return () => {
      if (abortRef.current) abortRef.current.abort();
      stopTimer();
    };
  }, [stopTimer]);

  // Start debate with OpenAI integration
  const startDebate = async () => {
    if (abortRef.current) return; // a debate is already running
    const asked = question.trim();
    if (!asked) {
      setAskHint(true);
      const field = document.getElementById('council-question');
      if (field) field.focus();
      return;
    }
    setAskHint(false);

    const controller = new AbortController();
    abortRef.current = controller;

    // Reset debate state
    setDebateMessages([]);
    setShowResults(false);
    setWinningAnswer(null);
    setFinalAnswer('');
    setPointsAwarded(false);
    setVotingDetails(null);
    setIsDebating(true);
    setElapsedTime(0);
    setTypingElder(null);

    // Start timer
    stopTimer();
    timerIntervalRef.current = setInterval(() => {
      setElapsedTime((prev) => prev + 1);
    }, 1000);

    const addSystemMessage = (message) => {
      setDebateMessages((prev) => [...prev, { type: 'system', content: message, timestamp: new Date() }]);
    };

    // The server picks this debate's elders and tells us via onCouncilSelected.
    setSelectedElders([]);
    let council = [];

    try {
      // Orchestrate the debate
      await debateService.orchestrateDebate(
        asked,
        {
          onCouncilSelected: (elders) => {
            council = elders;
            setSelectedElders(elders);
          },
          onElderTyping: (elder) => {
            setTypingElder(elder);
          },
          onElderSpeak: (elder, message) => {
            setTypingElder(null);
            setDebateMessages((prev) => [
              ...prev,
              { type: 'elder', elder: elder, content: message, timestamp: new Date() },
            ]);
          },
          onSystemMessage: addSystemMessage,
          onDebateComplete: async (votingResult) => {
            stopTimer();
            setVotingDetails(votingResult);

            // The server already awarded the point; match the winner to a participant.
            const winner =
              council.find((e) => e.id === votingResult.winnerId) ||
              council.find((e) => e.name === votingResult.winner);
            if (!winner) return;

            // The winning elder's closing answer is the answer to the question.
            setFinalAnswer(
              votingResult.summary || `The council has spoken. ${winner.name} presented the winning argument.`
            );
            setWinningAnswer(winner);
            setPointsAwarded(Boolean(votingResult.pointsAwarded));
            setShowResults(true);

            // Show the point straight away, then refresh the standings from the server.
            if (votingResult.pointsAwarded) {
              setEldersList((prev) =>
                prev.map((elder) => (elder.id === winner.id ? { ...elder, points: (elder.points || 0) + 1 } : elder))
              );
              fetchLeaderboard();
            }
          },
        },
        controller.signal
      );
    } catch (error) {
      if (isAbortError(error)) {
        // page was left; nothing to show
      } else if (error.name === 'RateLimitError') {
        addSystemMessage(error.message);
      } else if (error.name === 'DebateInterruptedError') {
        addSystemMessage('The debate was interrupted: one of the elders lost their voice. Please ask again.');
      } else {
        console.error('Debate error:', error);
        addSystemMessage('Something went wrong during the debate. Please try again.');
      }
    } finally {
      stopTimer();
      if (abortRef.current === controller) abortRef.current = null;
      // After an abort (page left) the component is gone - don't touch its state.
      if (!controller.signal.aborted) {
        setIsDebating(false);
        setTypingElder(null);
      }
    }
  };

  // Format elapsed time
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Keep the newest message in view inside the transcript.
  useEffect(() => {
    if (debateContainerRef.current) {
      debateContainerRef.current.scrollTop = debateContainerRef.current.scrollHeight;
    }
  }, [debateMessages, typingElder]);

  // When the verdict lands, bring it into view and move focus to it.
  useEffect(() => {
    if (!showResults || !verdictRef.current) return;
    const node = verdictRef.current;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (typeof node.scrollIntoView === 'function') {
      node.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }
    node.focus({ preventScroll: true });
  }, [showResults]);

  // Handle Enter key submission (onKeyPress is deprecated; onKeyDown replaces it)
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && !isDebating) {
      e.preventDefault();
      startDebate();
    }
  };

  const selectedIds = useMemo(() => new Set(selectedElders.map((elder) => elder.id)), [selectedElders]);

  // Number each elder message so the transcript can mark where round 2 begins.
  const councilSize = selectedElders.length || 7;
  let elderTurn = 0;
  const transcript = debateMessages.map((msg, index) => {
    if (msg.type !== 'elder') return { msg, index, round: null };
    elderTurn += 1;
    return { msg, index, round: elderTurn === 1 ? 1 : elderTurn === councilSize + 1 ? 2 : null };
  });

  const winnerId = showResults && winningAnswer ? winningAnswer.id : null;
  const landedId = pointsAwarded ? winnerId : null;

  // The "+1 point" pill takes the visitor to the row where the point landed
  // (on phones the standings sit far below the verdict).
  const showStandings = () => {
    if (landedId == null) return;
    const row = document.getElementById(standingRowId(landedId));
    if (!row) return;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (typeof row.scrollIntoView === 'function') {
      row.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    }
    row.focus({ preventScroll: true });
  };

  return (
    <div className="council-page">
      <section className="page-head on-olive council-head">
        <div className="container council-head-grid">
          <div>
            <h1>The Council of Elders</h1>
            <p className="lede">
              Ask a question. Seven of {eldersList.length} AI elders are drawn at random, argue for two rounds, write
              their final answers and vote for the best one. The winner earns a point in the Global Standings.
            </p>
          </div>

          <form
            className="ask-card"
            onSubmit={(event) => {
              event.preventDefault();
              startDebate();
            }}
          >
            <label htmlFor="council-question" className="ask-label">
              Your question for the Council
            </label>
            <textarea
              id="council-question"
              className="question-input"
              placeholder="Ask the Council of Elders your question..."
              value={question}
              maxLength={MAX_QUESTION}
              onChange={(e) => {
                setQuestion(e.target.value);
                if (askHint) setAskHint(false);
              }}
              onKeyDown={handleKeyDown}
              disabled={isDebating}
              rows="3"
            />
            <p className={`ask-hint${askHint ? ' is-visible' : ''}`} aria-live="polite">
              {askHint ? 'Type a question for the Council first.' : ''}
            </p>
            <div className="ask-foot">
              <span className="ask-count num" aria-hidden="true">
                {question.length}/{MAX_QUESTION}
              </span>
              <button type="submit" className="btn btn-primary" disabled={isDebating}>
                {isDebating ? 'Debate in progress...' : 'Submit to Council'}
              </button>
            </div>
          </form>
        </div>
      </section>

      <section className="section council-body">
        <div className="container council-grid">
          <div className="council-main">
            <section className="chamber" aria-labelledby="chamber-title">
              <div className="chamber-head">
                <h2 id="chamber-title">Council Debate Chamber</h2>
                {isDebating && (
                  <span className="live-tag is-active">
                    <span className="live-dot" aria-hidden="true" />
                    In session <span className="num">{formatTime(elapsedTime)}</span>
                  </span>
                )}
              </div>

              <div className="debate-container" ref={debateContainerRef} role="log" aria-live="polite">
                {debateMessages.length === 0 && !typingElder && (
                  <div className="debate-placeholder">
                    <p className="debate-placeholder-title">The council awaits your question...</p>
                    <p>Seven elders will be drawn the moment you ask. Each speaks twice, then they vote.</p>
                  </div>
                )}

                {transcript.map(({ msg, index, round }) => (
                  <React.Fragment key={index}>
                    {round && (
                      <p className="round-marker">
                        <span>Round {round}</span>
                      </p>
                    )}
                    {msg.type === 'elder' ? (
                      <div className="debate-message elder">
                        <ElderAvatar elder={msg.elder} />
                        <div className="message-content">
                          <div className="elder-name-label">{msg.elder.name}</div>
                          <RichText className="message-text" text={msg.content} />
                        </div>
                      </div>
                    ) : (
                      <p className="system-message">{msg.content}</p>
                    )}
                  </React.Fragment>
                ))}

                {typingElder && (
                  <div className="typing-indicator">
                    <ElderAvatar elder={typingElder} />
                    <div className="typing-bubble">
                      <span className="dots" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                      </span>
                      <span className="visually-hidden">{typingElder.name} is speaking</span>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {showResults && winningAnswer && votingDetails && (
              <Verdict
                ref={verdictRef}
                result={votingDetails}
                winner={winningAnswer}
                finalAnswer={finalAnswer}
                pointsAwarded={pointsAwarded}
                council={selectedElders}
                onShowStandings={showStandings}
              />
            )}
          </div>

          <aside className="council-side" aria-label="Council details">
            <section className="side-card" aria-labelledby="sitting-title">
              <div className="side-card-head">
                <h2 id="sitting-title">This debate's council</h2>
              </div>
              {selectedElders.length === 0 ? (
                <p className="side-empty">Seven elders will be drawn when you ask a question.</p>
              ) : (
                <ul className="sitting-list">
                  {selectedElders.map((elder) => {
                    const speaking = typingElder && typingElder.id === elder.id;
                    return (
                      <li
                        key={elder.id}
                        className={`${speaking ? 'is-speaking' : ''}${winnerId === elder.id ? ' is-winner' : ''}`}
                      >
                        <ElderAvatar elder={elder} size="sm" />
                        <span>{elder.name}</span>
                        {speaking && <span className="sitting-state">speaking</span>}
                        {winnerId === elder.id && <span className="winner-tag">Winner</span>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <Leaderboard leaderboard={leaderboard} isLoading={isLoadingLeaderboard} landedId={landedId} />
            <Roster elders={eldersList} selectedIds={selectedIds} />
          </aside>
        </div>
      </section>
    </div>
  );
};

export default CouncilOfEldersWithAPI;
