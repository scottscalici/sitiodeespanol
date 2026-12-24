import { useEffect, useState } from 'react';
import StudentAvatar from '../StudentAvatar';
import SplitFlap from '../evaluacion/SplitFlap';
import { lastSeen, saveSeen } from '../../utils/lastSeen';

const STYLES = `
.scoreboard .flap-text { display: inline-flex; font-family: ui-monospace, Consolas, 'Liberation Mono', monospace; font-weight: 700; font-size: 17px; line-height: 1; letter-spacing: 0; }
.scoreboard .flap-word { display: inline-flex; gap: 2px; }
.scoreboard .flap { display: inline-flex; align-items: center; justify-content: center; width: 15px; height: 26px; border-radius: 2px; background: linear-gradient(#262b28 0 48%, #0a0c0b 48% 53%, #1c201e 53%); color: #fbf3dc; }
`;

const Flaps = ({ value, changed }) => <SplitFlap text={String(value)} still={!changed} />;

// The painted tin scoreboard. `id` names what it shows: the board remembers the
// last table this browser saw, and only the numbers that are new since then turn.
// Each row brings its own `place`, so a list can skip from 3 to 12.
export default function Scoreboard({ id, rows, me, avatars, onAvatar, empty }) {
  const [before] = useState(() => lastSeen(id));
  const shown = JSON.stringify(Object.fromEntries(rows.map((r) => [r.uid, [r.place, r.points]])));
  useEffect(() => saveSeen(id, JSON.parse(shown)), [id, shown]);

  if (!rows.length) return empty;
  return (
    <div className="scoreboard">
      <style>{STYLES}</style>
      <ol className="m-0 list-none space-y-1.5 p-0">
        {rows.map((row) => {
          const old = before?.[row.uid];
          return (
            <li key={row.uid} className={`flex items-center gap-2.5 rounded px-2 py-1.5 ${row.uid === me ? 'bg-[#f4cf5d] text-stone-950' : 'bg-black/25 text-[#fbf3dc]'}`}>
              <Flaps value={row.place} changed={before && old?.[0] !== row.place} />
              {onAvatar && (
                <button type="button" onClick={() => onAvatar(row)} aria-label={`Ver el avatar de ${row.name}`} className="shrink-0 rounded-full p-1.5 -m-1.5">
                  <StudentAvatar avatarConfig={avatars[row.uid]} uid={row.uid} size={30} />
                </button>
              )}
              <span className="min-w-0 flex-1 text-left font-bold leading-tight break-words">{row.name}</span>
              <Flaps value={row.points} changed={before && old?.[1] !== row.points} />
            </li>
          );
        })}
      </ol>
    </div>
  );
}
