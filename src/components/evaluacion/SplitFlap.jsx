import { useEffect, useState } from 'react';

const WHEEL = ' ABCDEFGHIJKLMNÑOPQRSTUVWXYZÁÉÍÓÚÜ0123456789:.%()';
const TURN_MS = 50;
// Which turn each letter stops on: left to right, long names don't take longer.
const stopsAt = (i) => 5 + Math.min(Math.floor(i / 1.5), 16);
const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const letterAt = (letter, i, turn) => {
  const left = stopsAt(i) - turn;
  const at = WHEEL.indexOf(letter);
  if (left <= 0 || at < 0) return letter;
  return WHEEL[(at - left + WHEEL.length * 2) % WHEEL.length];
};

// Text on little flaps that turn through the alphabet until they reach the
// right letter, like an old airport board. Turns again when the text changes.
export default function SplitFlap({ text, still = false, className = '' }) {
  const upper = text.toUpperCase();
  const [spin, setSpin] = useState({ text: upper, turn: 0 });
  const turn = still ? Infinity : spin.text === upper ? spin.turn : 0;

  useEffect(() => {
    if (still) return undefined;
    const last = calm() ? 0 : stopsAt(upper.length);
    let t = 0;
    const timer = setInterval(() => {
      t += 1;
      setSpin({ text: upper, turn: t >= last ? Infinity : t });
      if (t >= last) clearInterval(timer);
    }, TURN_MS);
    return () => clearInterval(timer);
  }, [upper, still]);

  const words = upper.split(' ');
  const startOf = (w) => words.slice(0, w).join(' ').length + (w ? 1 : 0);
  return (
    <span className={`flap-text ${className}`}>
      <span className="sr-only">{text}</span>
      {words.map((word, w) => (
        <span key={w} className="flap-word" aria-hidden="true">
          {[...word].map((letter, i) => (
            <span key={i} className="flap">{letterAt(letter, startOf(w) + i, turn)}</span>
          ))}
        </span>
      ))}
    </span>
  );
}
