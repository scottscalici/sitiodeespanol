import { useImperativeHandle, useLayoutEffect, useRef } from 'react';
import { Ball, Ballpark, Coqui, Runner, Whale } from './art';
import { BASES, CATCH, HAND, MOUND, PLATE } from './places';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const at = ([x, y], scale = 1) => ({ transform: `translate(${x}px, ${y}px) scale(${scale})` });
// A runner on second stands a step off the base, clear of the pitcher.
const stand = ([x, y], base) => at(base === 2 ? [x - 50, y + 4] : [x, y]);

const stand2 = [BASES[2][0] - 50, BASES[2][1] + 4];

// Where each hit comes down. The last one is the bay.
const LANDS = [null, [520, 316], [476, 216], [206, 226], [512, 172]];

// The ball's path as an arc; it shrinks as it goes away.
const arc = (to, height, from = PLATE, sizes = [1, 0.32]) => Array.from({ length: 13 }, (_, i) => {
  const t = i / 12;
  return at([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - height * 4 * t * (1 - t)], sizes[0] + (sizes[1] - sizes[0]) * t);
});
const GLOVE = [CATCH[0] + 30, CATCH[1] - 52];

// Resolves when it ends, or never if something newer stopped it.
const ended = (animation) => new Promise((done) => { animation.finished.then(done, () => {}); });

// The ballpark. The page tells it what to play through `ref`, and waits for the
// promises it gets back. Starting a pitch, or a new turn, stops whatever was moving.
// While `onBase` is given, a tap on a base sends its number (4 is home).
export default function Field({ ref, message, small, bases, theirTurn, onTap, onBase }) {
  const ball = useRef(null);
  const batArm = useRef(null);
  const pitchArm = useRef(null);
  const batter = useRef(null);
  const fielder = useRef(null);
  const whale = useRef(null);
  const splash = useRef(null);
  const runners = useRef([]);
  const rivals = useRef([]);
  const playing = useRef([]);

  const play = (node, frames, options) => {
    const animation = node.animate(frames, { fill: 'forwards', ...options });
    playing.current.push(animation);
    return animation;
  };
  const clear = () => {
    playing.current.forEach((animation) => animation.cancel());
    playing.current = [];
  };
  // The new runners are drawn where the running ended, so it can be let go.
  useLayoutEffect(clear, [bases, theirTurn]);

  useImperativeHandle(ref, () => ({
    // Resolves with the pitch in the air. It keeps going past the plate, so
    // `currentTime` can be compared with `ms`, the moment to swing.
    async pitch(ms) {
      clear();
      const windUp = play(pitchArm.current, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(-60deg)', offset: 0.6 }, { transform: 'rotate(70deg)' }], { duration: still() ? 1 : 700, easing: 'ease-in-out' });
      await ended(windUp);
      const late = 1.3;
      play(ball.current, [{ opacity: 1 }, { opacity: 1 }], { duration: 1 });
      return play(ball.current, [at(HAND, 0.3), { ...at(PLATE, 1), offset: 1 / late }, at([PLATE[0] - 8, PLATE[1] + 72], 1.35)], { duration: ms * late });
    },
    async hit(bases) {
      play(batArm.current, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(150deg)' }], { duration: 130, easing: 'ease-in' });
      play(ball.current, [{ opacity: 1 }, { opacity: 1 }], { duration: 1 });
      const quick = still();
      const fly = play(ball.current, arc(LANDS[bases], [0, 26, 90, 120, 170][bases]), { duration: quick ? 1 : 420 + bases * 170, easing: 'ease-out' });
      if (bases === 4) {
        await ended(fly);
        play(ball.current, [{ opacity: 0 }], { duration: 1 });
        play(splash.current, [{ opacity: 1, transform: 'translateY(26px)' }, { opacity: 1, transform: 'translateY(0)', offset: 0.4 }, { opacity: 0, transform: 'translateY(20px)' }], { duration: 700 });
        play(whale.current, [{ opacity: 1, transform: 'translateY(44px)' }, { opacity: 1, transform: 'translateY(0)', offset: 0.35 }, { opacity: 1, transform: 'translateY(0)', offset: 0.75 }, { opacity: 0, transform: 'translateY(44px)' }], { duration: 1900, easing: 'ease-in-out' });
      }
      return ended(fly);
    },
    // Hit well, but a Ballena gets under it.
    caught() {
      const ms = still() ? 1 : 1100;
      play(batArm.current, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(150deg)' }], { duration: 130, easing: 'ease-in' });
      play(ball.current, [{ opacity: 1 }, { opacity: 1 }], { duration: 1 });
      play(fielder.current, [at(CATCH), at([CATCH[0] + 34, CATCH[1] - 12])], { duration: ms * 0.8, easing: 'ease-out' });
      return ended(play(ball.current, arc([CATCH[0] + 34, CATCH[1] - 70], 150), { duration: ms, easing: 'ease-out' }));
    },
    // The swing that goes with a strike; the ball just goes by.
    whiff() {
      return ended(play(batArm.current, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(170deg)', offset: 0.5 }, { transform: 'rotate(0deg)' }], { duration: still() ? 1 : 600 }));
    },
    // `taken`: who was on base. Everyone moves the same number of bases.
    run(taken, bases) {
      play(batter.current, [{ opacity: 0 }], { duration: 1 });
      const step = still() ? 1 : 330;
      return Promise.all([true, ...taken].map((on, from) => {
        if (!on) return null;
        const path = BASES.slice(from, Math.min(4, from + bases) + 1);
        const home = from + bases >= 4;
        const node = runners.current[from];
        const frames = path.map((p, i) => ({ ...(i === 0 || i === path.length - 1 ? stand(p, from + i) : at(p)), opacity: 1 }));
        return ended(play(node, home ? [...frames, { ...at(BASES[4]), opacity: 0 }] : frames, { duration: step * frames.length }));
      }));
    },
    // The other team hits one: a Coquí stops it, or it gets past everyone.
    fielded(caught) {
      play(batArm.current, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(150deg)' }], { duration: 130 });
      // The batter runs, and leaves home in sight.
      play(batter.current, [{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: still() ? 1 : 900 });
      const to = caught ? GLOVE : [216, 200];
      play(ball.current, [{ opacity: 1 }, { opacity: 1 }], { duration: 1 });
      const fly = play(ball.current, arc(to, 150), { duration: still() ? 1 : 900, easing: 'ease-out' });
      if (caught) play(fielder.current, [at([CATCH[0] - 60, CATCH[1] + 18]), at(CATCH)], { duration: still() ? 1 : 800, easing: 'ease-out' });
      return ended(fly);
    },
    // To first, second, third or home (4). The runner there is out, or it scores.
    async throwTo(base, out) {
      const [x, y] = base === 2 ? stand2 : BASES[base];
      await ended(play(ball.current, arc([x, y - 24], 24, GLOVE, [0.32, base === 4 ? 0.9 : 0.4]), { duration: still() ? 1 : 420 }));
      if (out && base < 4) play(rivals.current[base], [{ opacity: 1 }, { opacity: 0 }], { duration: 500 });
    },
    // The bases are full, so for `runs` to score, everyone moves that many bases.
    advance(runs) {
      if (!runs) return;
      [1, 2, 3].forEach((base) => {
        const path = BASES.slice(base, Math.min(4, base + runs) + 1);
        const frames = path.map((p, i) => ({ ...stand(p, base + i), opacity: 1 }));
        play(rivals.current[base], base + runs > 3 ? [...frames, { ...at(BASES[4]), opacity: 0 }] : frames, { duration: still() ? 1 : 450 * frames.length });
      });
    },
  }), []);

  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Estadio de béisbol junto a la bahía de Samaná" onPointerDown={onTap} className="beisbol-field block h-full w-full select-none">
      <Ballpark message={message} small={small} whaleRef={whale} splashRef={splash} />
      <g ref={fielder} style={at(CATCH)}>{theirTurn ? <Runner /> : <g transform="scale(.38)"><Whale holding="none" /></g>}</g>
      {theirTurn && [2, 1, 3].map((base) => (
        <g key={base} ref={(node) => { rivals.current[base] = node; }} style={stand(BASES[base], base)}><g transform="scale(.36)"><Whale holding="none" /></g></g>
      ))}
      {/* Farthest first. 0 is the batter once they run. */}
      {[2, 1, 3, 0].map((base) => (
        <g key={base} ref={(node) => { runners.current[base] = node; }} style={{ ...stand(BASES[base], base), opacity: base > 0 && bases[base - 1] && !theirTurn ? 1 : 0 }}>
          <Runner />
        </g>
      ))}
      <g transform={`translate(${MOUND[0]} ${MOUND[1]}) scale(.5)`}>
        {theirTurn ? <Coqui holding="glove" armRef={pitchArm} /> : <Whale flip armRef={pitchArm} />}
      </g>
      <g ref={batter}>
        <g transform="translate(300 474) scale(.95)">{theirTurn ? <Whale holding="bat" armRef={batArm} /> : <Coqui armRef={batArm} />}</g>
      </g>
      <g ref={ball} style={{ opacity: 0 }}><Ball /></g>
      {onBase && [1, 2, 3, 4].map((base) => (
        <g key={base} transform={`translate(${(base === 2 ? stand2 : BASES[base]).join(' ')})`} onPointerDown={() => onBase(base)} className="cursor-pointer">
          <ellipse rx="52" ry="38" fill="#fde047" fillOpacity=".25" stroke="#fde047" strokeWidth="5" strokeDasharray="10 8" />
        </g>
      ))}
    </svg>
  );
}
