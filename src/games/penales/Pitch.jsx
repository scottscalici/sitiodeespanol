import { useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { Ball, Player, Stadium } from './art';
import { GOAL, KEEPER, KICKER, SPOT, placeAt } from './places';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const KEEPER_SIZE = 0.72;
const REACH = 205 * KEEPER_SIZE; // from the feet to the gloves

const move = ([x, y], size, turn = 0) => `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${size})`;

// Where a kick ends when it doesn't go to the place it was aimed at.
const MISSED = {
  over: ([col]) => [400 + col * 200, 34],
  wide: ([col]) => [400 + col * 330, 280],
  post: ([col, row]) => (row === 1 || !col ? [400 + col * 172, GOAL.top] : [col < 0 ? GOAL.left : GOAL.right, placeAt([col, row])[1]]),
  weak: () => [400, 296],
};

// The gloves end at the place, so the body leans the way it has to.
const LEAN = { 1: 52, 0: 76, '-1': 96 };
const dived = ([col, row]) => {
  const [x, y] = placeAt([col, row]);
  if (!col) return row === 1 ? move([400, y + REACH], KEEPER_SIZE) : move([400, KEEPER[1] + (row < 0 ? 8 : 0)], KEEPER_SIZE);
  const turn = (col * LEAN[row] * Math.PI) / 180;
  return move([x - Math.sin(turn) * REACH, y + Math.cos(turn) * REACH], KEEPER_SIZE, col * LEAN[row]);
};

const ended = (animation) => new Promise((done) => { animation.finished.then(done, () => {}); });
const PAPER = ['#facc15', '#f0553f', '#22d3ee', '#f472b6', '#a3e635', '#fff'];

// The goal, a shooter and a goalkeeper. The page tells it what to play through `ref`,
// and waits for the promises it gets back. `ours` is the student's turn to shoot;
// `target` is where the arrows point, or null.
export default function Pitch({ ref, rival, ours, message, target, onTarget, turn }) {
  const ball = useRef(null);
  const kicker = useRef(null);
  const leg = useRef(null);
  const keeper = useRef(null);
  const net = useRef(null);
  const paper = useRef(null);
  const playing = useRef([]);
  const [diving, setDiving] = useState(null); // the turn it happened in

  const play = (node, frames, options) => {
    const animation = node.animate(frames, { fill: 'forwards', ...options });
    playing.current.push(animation);
    return animation;
  };
  // Everybody back in place for the next kick.
  useLayoutEffect(() => {
    playing.current.forEach((animation) => animation.cancel());
    playing.current = [];
  }, [turn]);

  useImperativeHandle(ref, () => ({
    // Resolves when the ball is struck.
    async runUp(ms) {
      const strike = 150;
      play(kicker.current, [{ transform: 'translate(-54px, 26px)' }, { transform: 'translate(-50px, 26px)', offset: Math.max(0, 1 - 420 / ms) }, { transform: 'translate(0, 0)' }], { duration: Math.max(1, ms - strike) });
      return ended(play(leg.current, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(38deg)' }], { duration: strike, delay: Math.max(0, ms - strike), easing: 'ease-in' }));
    },
    // `end` is a miss from MISSED, or null for the place itself. Resolves on arrival.
    fly(zone, end, ms) {
      const [x, y] = end ? MISSED[end](zone) : placeAt(zone);
      const lift = end === 'weak' || zone[1] < 0 ? 6 : 34;
      play(leg.current, [{ transform: 'rotate(38deg)' }, { transform: 'rotate(-34deg)' }], { duration: 160, easing: 'ease-out' });
      return ended(play(ball.current, Array.from({ length: 11 }, (_, i) => {
        const t = i / 10;
        return { transform: move([SPOT[0] + (x - SPOT[0]) * t, SPOT[1] + (y - SPOT[1]) * t - lift * 4 * t * (1 - t)], 1 - 0.42 * t, 540 * t) };
      }), { duration: ms }));
    },
    dive(zone, ms = 330) {
      if (zone[0] || zone[1] > 0) setDiving(turn); // or they stay on their feet
      return ended(play(keeper.current, [{ transform: move(KEEPER, KEEPER_SIZE) }, { transform: dived(zone) }], { duration: still() ? 1 : ms, easing: 'cubic-bezier(.2,.7,.4,1)' }));
    },
    // What the ball does once it gets there.
    finish(kind, zone, end) {
      const from = end ? MISSED[end](zone) : placeAt(zone);
      const quick = still() ? 1 : 0;
      const to = (point, size, ms, easing = 'ease-in') => ended(play(ball.current, [{ transform: move(from, 0.58) }, { transform: move(point, size, 200) }], { duration: quick || ms, easing }));
      if (kind === 'goal') {
        play(net.current, [{ transform: 'scale(1)' }, { transform: 'scale(1.03, 1.05)', offset: 0.3 }, { transform: 'scale(1)' }], { duration: quick || 420 });
        return to([from[0], GOAL.ground - 12], 0.5, 420);
      }
      if (kind === 'post') return to([400 + (from[0] - 400) * 0.6, 400], 0.85, 520, 'ease-out');
      if (kind === 'tipped') return to([400 + (zone[0] || 1) * 330, zone[1] > 0 ? 60 : 300], 0.5, 380, 'ease-out');
      return Promise.resolve();
    },
    celebrate() {
      if (still()) return;
      [...paper.current.children].forEach((bit, i) => {
        const x = 60 + ((i * 137) % 680);
        play(bit, [{ opacity: 1, transform: `translate(${x}px, -20px) rotate(0deg)` }, { opacity: 1, offset: 0.8 }, { opacity: 0, transform: `translate(${x + ((i * 53) % 90) - 45}px, ${300 + ((i * 71) % 160)}px) rotate(${360 + i * 40}deg)` }], { duration: 1100 + ((i * 97) % 500), delay: (i * 23) % 260 });
      });
    },
  }), [turn]);

  const [x, y] = target ? placeAt(target) : [0, 0];
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Un portero espera el penal en un estadio lleno" className="penales-pitch block h-full w-full select-none">
      <Stadium place={rival} message={message} netRef={net} />
      {target && (
        <g className="penales-target" transform={`translate(${x} ${y})`}>
          <circle r="31" fill="#fde047" fillOpacity=".35" stroke="#2b1608" strokeWidth="9" /><circle r="31" fill="none" stroke="#fde047" strokeWidth="4.500" />
          <path d="M-12 0H12M0 -12V12" stroke="#2b1608" strokeWidth="4" strokeLinecap="round" />
        </g>
      )}
      <g ref={keeper} style={{ transform: move(KEEPER, KEEPER_SIZE) }}>
        <Player who={ours ? rival : 'coqui'} diving={diving === turn} />
      </g>
      <g ref={paper}>{PAPER.flatMap((color, c) => [0, 1, 2, 3, 4].map((n) => <rect key={`${c}${n}`} width="12" height="8" fill={color} style={{ opacity: 0 }} />))}</g>
      <g ref={kicker}>
        <g transform={`translate(${KICKER.join(' ')}) scale(.8)`}>
          <ellipse rx="52" ry="11" fill="#2b1608" opacity=".25" />
          <Player who={ours ? 'coqui' : rival} back legRef={leg} />
        </g>
      </g>
      <g ref={ball} style={{ transform: move(SPOT, 1) }}><Ball /></g>
      {onTarget && [1, 0, -1].flatMap((row) => [-1, 0, 1].map((col) => (
        <rect key={`${col}${row}`} data-zone={`${col},${row}`} x={400 + col * 153 - 76.5} y={{ 1: 90, 0: 184, '-1': 250 }[row]} width="153" height={{ 1: 94, 0: 66, '-1': 80 }[row]} fill="transparent" className="cursor-pointer" onPointerDown={() => onTarget([col, row])} />
      )))}
    </svg>
  );
}
