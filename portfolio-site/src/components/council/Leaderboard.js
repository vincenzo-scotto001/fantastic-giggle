import React, { useMemo, useState } from 'react';
import Medal from './Medal';
import PokerChip from '../PokerChip';

const VISIBLE = 10;

// Standard competition ranking (ties share a rank). Elders with no points yet
// are listed without a rank, so nobody "wins" a medal on alphabetical order.
function withRanks(leaderboard) {
  let lastPoints = null;
  let lastRank = 0;
  return leaderboard.map((elder, index) => {
    if (!elder.points) return { ...elder, rank: null };
    if (elder.points !== lastPoints) {
      lastRank = index + 1;
      lastPoints = elder.points;
    }
    return { ...elder, rank: lastRank };
  });
}

export const standingRowId = (elderId) => `standing-${elderId}`;

// landedId: the elder who just won this debate's point. Their row carries a chip
// and a tint so the point visibly lands. If it ranks below the top 10, the
// collapsed list shows it after the top 10 with its real rank.
function Leaderboard({ leaderboard, isLoading, landedId = null }) {
  const [showAll, setShowAll] = useState(false);
  const ranked = useMemo(() => withRanks(leaderboard), [leaderboard]);
  const landedIndex = landedId == null ? -1 : ranked.findIndex((elder) => elder.id === landedId);
  const rows = showAll
    ? ranked
    : landedIndex >= VISIBLE
    ? [...ranked.slice(0, VISIBLE), ranked[landedIndex]]
    : ranked.slice(0, VISIBLE);

  return (
    <section className="side-card leaderboard" aria-labelledby="standings-title">
      <div className="side-card-head">
        <h2 id="standings-title">Global Standings</h2>
        {!isLoading && (
          <span className="live-tag">
            <span className="live-dot" aria-hidden="true" />
            Live
          </span>
        )}
      </div>

      {isLoading ? (
        <p className="side-empty">Loading leaderboard...</p>
      ) : (
        <>
          <table className="leaderboard-table">
            <caption className="visually-hidden">Points won by each elder across all debates</caption>
            <thead>
              <tr>
                <th scope="col">Rank</th>
                <th scope="col">Elder</th>
                <th scope="col" className="points-col">
                  Points
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((elder, index) => {
                const landed = elder.id === landedId;
                const classes = [index < 3 && elder.rank ? `rank-${index + 1}` : '', landed ? 'is-landed' : '']
                  .filter(Boolean)
                  .join(' ');
                return (
                  <tr
                    key={elder.id}
                    id={standingRowId(elder.id)}
                    className={classes || undefined}
                    tabIndex={landed ? -1 : undefined}
                  >
                    <td className="rank-cell">
                      {elder.rank && elder.rank <= 3 ? (
                        <Medal place={elder.rank} />
                      ) : (
                        <span className="num">{elder.rank || '–'}</span>
                      )}
                    </td>
                    <td className="leader-name">
                      {elder.name}
                      {landed && (
                        <span className="landed-mark" aria-hidden="true">
                          <PokerChip size={20} flat />
                          +1
                        </span>
                      )}
                    </td>
                    <td className="points num">
                      {elder.points}
                      {landed && <span className="visually-hidden"> (+1 from this debate)</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {ranked.length > VISIBLE && (
            <button type="button" className="text-button" onClick={() => setShowAll((value) => !value)}>
              {showAll ? 'Show top 10' : `Show all ${ranked.length} elders`}
            </button>
          )}
        </>
      )}
    </section>
  );
}

export default Leaderboard;
