import React, { forwardRef } from 'react';
import ElderAvatar from './ElderAvatar';
import Icon from '../Icon';
import RichText from '../RichText';
import PokerChip from '../PokerChip';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function TallyBars({ title, rows, winnerId, total }) {
  const max = Math.max(1, ...rows.map((row) => row.votes));
  return (
    <div className="tally">
      <h4>{title}</h4>
      <ol className="tally-list">
        {rows.map((row, index) => (
          <li key={row.id} className={row.id === winnerId ? 'is-winner' : undefined}>
            <span className="tally-name">{row.name}</span>
            <span className="tally-track" aria-hidden="true">
              <span
                className="tally-bar"
                style={{ '--share': row.votes / max, animationDelay: `${180 + index * 110}ms` }}
              />
            </span>
            <span className="tally-count num">
              {row.votes}
              <span className="visually-hidden"> {row.votes === 1 ? 'vote' : 'votes'}</span>
            </span>
          </li>
        ))}
      </ol>
      {total ? <p className="tally-note">{plural(total, 'ballot')} cast</p> : null}
    </div>
  );
}

// The Council's decision: the winning answer up top, then how the vote went:
// tally bars (by position when several elders gave the same answer), any runoff,
// and every elder's final answer, grouped by position, with who backed it and why.
const Verdict = forwardRef(function Verdict(
  { result, winner, finalAnswer, pointsAwarded, council, onShowStandings },
  ref
) {
  const supporters = Array.isArray(result.supporters) ? result.supporters : result.votes && result.votes[winner.name];
  const closings = Array.isArray(result.closings) ? result.closings : [];
  const ballots = Array.isArray(result.ballots) ? result.ballots : [];
  const firstRoundBallots = ballots.filter((ballot) => ballot.round !== 2);
  const runoffBallots = ballots.filter((ballot) => ballot.round === 2);
  const tally = Array.isArray(result.tally) ? result.tally : [];
  const votesById = new Map(tally.map((row) => [row.id, row.votes]));
  const byId = new Map((council || []).map((elder) => [elder.id, elder]));

  // Positions: shown as such only when at least one has several elders behind it.
  const positions = Array.isArray(result.positions) ? result.positions : [];
  const grouped = positions.some((position) => (position.memberIds || []).length > 1);
  const winningPositionId = result.winningPositionId || null;
  const voteRows = grouped
    ? (result.positionTally || []).map((row) => ({ id: row.id, name: row.label, votes: row.votes }))
    : tally;
  const voteWinnerId = grouped ? winningPositionId : winner.id;
  const runoffRows = result.runoff
    ? (result.runoff.tally || []).map((row) => ({ id: row.id, name: row.name || row.label, votes: row.votes }))
    : [];
  const runoffWinnerId = winningPositionId || winner.id;

  const byVotes = (a, b) =>
    (a.id === winner.id ? -1 : b.id === winner.id ? 1 : 0) || (votesById.get(b.id) || 0) - (votesById.get(a.id) || 0);
  const answers = [...closings].sort(byVotes);
  const groups = grouped
    ? [...positions]
        .sort((a, b) => (a.id === winningPositionId ? -1 : b.id === winningPositionId ? 1 : b.votes - a.votes))
        .map((position) => ({
          ...position,
          answers: closings.filter((c) => (position.memberIds || []).includes(c.id)).sort(byVotes),
        }))
        .filter((group) => group.answers.length)
    : [];

  const answerCard = (closing) => {
    const votes = votesById.get(closing.id) || 0;
    const backers = firstRoundBallots.filter((ballot) => ballot.choiceId === closing.id);
    const elder = byId.get(closing.id) || { id: closing.id, name: closing.name };
    return (
      <li key={closing.id} className={closing.id === winner.id ? 'answer is-winner' : 'answer'}>
        <div className="answer-head">
          <ElderAvatar elder={elder} />
          <strong>{closing.name}</strong>
          {closing.id === winner.id && <span className="winner-tag">Winner</span>}
          <span className="answer-votes num">{plural(votes, 'vote')}</span>
        </div>
        <RichText className="answer-text" text={closing.answer} />
        {backers.length > 0 && (
          <ul className="ballot-list">
            {backers.map((ballot) => (
              <li key={ballot.voterId}>
                <strong>{ballot.voter}</strong>
                {ballot.reason ? (
                  <q>
                    <RichText inline text={ballot.reason} />
                  </q>
                ) : (
                  ' voted for this answer'
                )}
              </li>
            ))}
          </ul>
        )}
      </li>
    );
  };

  return (
    <section className="verdict" ref={ref} aria-labelledby="verdict-title" tabIndex="-1">
      <div className="verdict-winner">
        <h3 id="verdict-title">The Council's answer</h3>
        <p className="verdict-by">
          <ElderAvatar elder={winner} size="lg" />
          <span className="verdict-byline">
            Presented by <strong className="verdict-name">{winner.name}</strong>
          </span>
        </p>
        <blockquote className="verdict-answer">
          <RichText text={finalAnswer} />
        </blockquote>
        {(result.reasoning || supporters) && (
          <p className="voting-details">
            {result.reasoning}
            {supporters && supporters.length > 0 && (
              <>
                {' '}Supported by: <strong>{supporters.join(', ')}</strong>
              </>
            )}
          </p>
        )}
        {pointsAwarded ? (
          <p className="points-line">
            <button type="button" className="points-awarded" onClick={onShowStandings}>
              <PokerChip face="#ffde6b" edge="#3e4a1e" size={20} className="points-chip" />
              <span className="points-awarded-label">
                +1 point awarded to {winner.name}
                <span className="visually-hidden">. See the standings</span>
              </span>
              <Icon name="arrowRight" size={16} className="points-arrow" />
            </button>
          </p>
        ) : (
          result.fallback && <p className="no-point">No point was awarded for this debate.</p>
        )}
      </div>

      {voteRows.length > 0 && (
        <div className="verdict-votes">
          <TallyBars
            title={result.runoff ? 'First vote' : 'The vote'}
            rows={voteRows}
            winnerId={result.runoff ? null : voteWinnerId}
            total={result.totalBallots}
          />
          {result.runoff && (
            <div className="runoff">
              <TallyBars title="Runoff" rows={runoffRows} winnerId={runoffWinnerId} total={result.runoff.totalBallots} />
              {runoffBallots.length > 0 && (
                <ul className="ballot-list">
                  {runoffBallots.map((ballot) => (
                    <li key={`r-${ballot.voterId}`}>
                      <strong>{ballot.voter}</strong> backed {ballot.position || ballot.choice}
                      {ballot.reason ? (
                        <>
                          {': '}
                          <q>
                            <RichText inline text={ballot.reason} />
                          </q>
                        </>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {result.tieBrokenRandomly && (
            <p className="tally-note">Still tied after the runoff, so the chair drew lots.</p>
          )}
        </div>
      )}

      {answers.length > 0 && (
        <div className="answers">
          <h4>Every final answer</h4>
          {grouped ? (
            groups.map((group) => (
              <section key={group.id} className="answer-group" aria-labelledby={`position-${group.id}`}>
                <h5 id={`position-${group.id}`} className="answer-group-head">
                  <span className="answer-group-label">{group.label}</span>
                  <span className="answer-group-meta num">
                    {plural(group.votes, 'vote')} · {plural(group.answers.length, 'elder')}
                  </span>
                </h5>
                <ol className="answer-list">{group.answers.map(answerCard)}</ol>
              </section>
            ))
          ) : (
            <ol className="answer-list">{answers.map(answerCard)}</ol>
          )}
        </div>
      )}
    </section>
  );
});

export default Verdict;
