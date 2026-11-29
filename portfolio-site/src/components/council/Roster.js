import React from 'react';
import Icon from '../Icon';

// All 29 elders and their personalities; this debate's seven are highlighted.
function Roster({ elders, selectedIds }) {
  return (
    <details className="side-card roster">
      <summary>
        <span>Meet all {elders.length} elders</span>
        <Icon name="chevronDown" size={18} className="roster-chevron" />
      </summary>
      <table className="elders-table">
        <caption className="visually-hidden">Every elder and their personality</caption>
        <thead>
          <tr>
            <th scope="col">Elder</th>
            <th scope="col">Personality</th>
          </tr>
        </thead>
        <tbody>
          {elders.map((elder) => (
            <tr key={elder.id} className={selectedIds.has(elder.id) ? 'selected' : undefined}>
              <td className="elder-name">{elder.name}</td>
              <td className="elder-description">{elder.description}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

export default Roster;
