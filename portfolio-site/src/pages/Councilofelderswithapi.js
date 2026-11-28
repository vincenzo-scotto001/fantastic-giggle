import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import CouncilDebateService, { isAbortError } from '../pages/councilService';
import { ELDERS } from '../data/elders';
import '../styles/CouncilOfElders.css';

const LEADERBOARD_POLL_MS = 30000;

// Highest points first; ties broken alphabetically so the order is stable.
const byPointsThenName = (a, b) => b.points - a.points || a.name.localeCompare(b.name);

const CouncilOfEldersWithAPI = () => {
  // Initialize debate service
  const [debateService] = useState(() => new CouncilDebateService());

  // State management
  const [eldersList, setEldersList] = useState(ELDERS);
  const [question, setQuestion] = useState('');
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

  // Collapsible state
  const [eldersCollapsed, setEldersCollapsed] = useState(true);
  const [leaderboardCollapsed, setLeaderboardCollapsed] = useState(true);

  const debateContainerRef = useRef(null);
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
      alert('Please enter a question for the council');
      return;
    }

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

            // Refresh the standings in the background; no need to wait for it.
            if (votingResult.pointsAwarded) fetchLeaderboard();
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
        alert('An error occurred during the debate. Please try again.');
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

  // Auto-scroll debate container
  useEffect(() => {
    if (debateContainerRef.current) {
      debateContainerRef.current.scrollTop = debateContainerRef.current.scrollHeight;
    }
  }, [debateMessages, typingElder]);

  // Handle Enter key submission (onKeyPress is deprecated; onKeyDown replaces it)
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && !isDebating) {
      e.preventDefault();
      startDebate();
    }
  };

  return (
    <div className="council-container">
      {/* Collapsible Elders Panel */}
      <div className={`elders-panel ${eldersCollapsed ? 'collapsed' : ''}`}>
        <h2 onClick={() => setEldersCollapsed(!eldersCollapsed)}>
          The Council of Elders
        </h2>
        <div className="elders-table-container">
          <table className="elders-table">
            <thead>
              <tr>
                <th>Elder</th>
                <th>Personality</th>
              </tr>
            </thead>
            <tbody>
              {eldersList.map(elder => (
                <tr key={elder.id} className={selectedElders.some(e => e.id === elder.id) ? 'selected' : ''}>
                  <td className="elder-name">{elder.name}</td>
                  <td className="elder-description">{elder.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Main Debate Panel */}
      <div className="debate-panel">
        <h2 className={isDebating ? 'debate-active' : ''}>
          Council Debate Chamber
          {isDebating && <span style={{ marginLeft: '10px', fontSize: '14px' }}>
            {formatTime(elapsedTime)}
          </span>}
        </h2>
        
        {/* Question Input */}
        <div className="question-input-container">
          <textarea
            className="question-input"
            placeholder="Ask the Council of Elders your question..."
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isDebating}
            rows="3"
          />
          <button 
            className="submit-button"
            onClick={startDebate}
            disabled={isDebating || !question.trim()}
          >
            {isDebating ? 'Debate in Progress...' : 'Submit to Council'}
          </button>
        </div>

        {/* Debate Display */}
        <div className="debate-container" ref={debateContainerRef}>
          {debateMessages.length === 0 && !typingElder && (
            <div className="debate-placeholder">
              The council awaits your question...
            </div>
          )}
          
          {debateMessages.map((msg, index) => (
            <div key={index} className={`debate-message ${msg.type}`}>
              {msg.type === 'elder' && (
                <>
                  <div className="elder-avatar">
                    {msg.elder.name.split(' ').map(word => word[0]).join('')}
                  </div>
                  <div className="message-content">
                    <div className="elder-name-label">{msg.elder.name}</div>
                    <div className="message-text">{msg.content}</div>
                  </div>
                </>
              )}
              {msg.type === 'system' && (
                <div className="system-message">{msg.content}</div>
              )}
            </div>
          ))}

          {/* Typing indicator */}
          {typingElder && (
            <div className="typing-indicator">
              <div className="elder-avatar">
                {typingElder.name.split(' ').map(word => word[0]).join('')}
              </div>
              <div className="typing-bubble">
                <div className="typing-dot"></div>
                <div className="typing-dot"></div>
                <div className="typing-dot"></div>
              </div>
            </div>
          )}

          {/* Results display */}
          {showResults && winningAnswer && (
            <div className="debate-results">
              <h3>Council Decision</h3>
              <p>The winning argument was presented by <strong>{winningAnswer.name}</strong></p>
              {votingDetails && (votingDetails.reasoning || votingDetails.votes?.[winningAnswer.name]) && (
                <p className="voting-details">
                  {votingDetails.reasoning}
                  {votingDetails.votes?.[winningAnswer.name] && (
                    <>
                      {' '}Supported by: <strong>{votingDetails.votes[winningAnswer.name].join(', ')}</strong>
                    </>
                  )}
                </p>
              )}
              {finalAnswer && (
                <div className="final-answer">
                  <h4>Final Answer:</h4>
                  <p>{finalAnswer}</p>
                </div>
              )}
              {pointsAwarded && (
                <p className="points-awarded">+1 point awarded to {winningAnswer.name}</p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Collapsible Leaderboard Panel */}
      <div className={`leaderboard-panel ${leaderboardCollapsed ? 'collapsed' : ''}`}>
        <h2 onClick={() => setLeaderboardCollapsed(!leaderboardCollapsed)}>
          Global Standings
          {!isLoadingLeaderboard && (
            <span style={{ fontSize: '12px', marginLeft: '10px', color: '#718096' }}>
              (Live)
            </span>
          )}
        </h2>
        <div className="leaderboard-container">
          {isLoadingLeaderboard ? (
            <div style={{ padding: '20px', textAlign: 'center', color: '#718096' }}>
              Loading leaderboard...
            </div>
          ) : (
            <>
              <table className="leaderboard-table">
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Elder</th>
                    <th>Points</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.slice(0, 15).map((elder, index) => (
                    <tr key={elder.id} className={index < 3 ? `rank-${index + 1}` : ''}>
                      <td className="rank">
                        {index === 0 && '🥇'}
                        {index === 1 && '🥈'}
                        {index === 2 && '🥉'}
                        {index > 2 && index + 1}
                      </td>
                      <td className="leader-name">{elder.name}</td>
                      <td className="points">{elder.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {leaderboard.length > 15 && (
                <div className="leaderboard-more">
                  ... and {leaderboard.length - 15} more
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default CouncilOfEldersWithAPI;
