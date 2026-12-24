import { between } from '../sports/speed.js';

// The rules of Penales, with no pictures or timing in them.
//
// The goal has nine places, [col, row]: col -1 left, 0 center, 1 right, as the student
// sees it, and row 1 up, 0 halfway, -1 down.
//  - To shoot, a marker goes back and forth along a bar and the student stops it while
//    holding the arrows. The green part is smaller for the harder places. Before it the
//    kick is weak; after it, it sails over. A slow answer makes the marker faster.
//  - A well aimed kick beats the goalkeeper unless they guessed the side. A perfect one
//    is only stopped by guessing the exact place, and never in a top corner.
//  - After a wrong answer the goalkeeper knows the side: only a perfect kick into a
//    corner goes in.
//  - To save, the student reads where the kick is going and dives there once it's struck.
//    Diving early gives it away, and the kick goes to the other side.
// Five kicks each, then one each until somebody is ahead.
export const KICKS = 5;

// Each one is harder: `reads`, how much their goalkeeper learns from where the student
// has been shooting; `pace`, how long everything takes; `twist`, how often the clue also
// names a wrong place; `misses`, how often they miss by themselves; `strong`, whether
// their kicks go in unless the student dives to the exact place.
export const RIVALS = [
  { id: 'perezoso', team: 'Los Perezosos', one: 'el Perezoso', from: 'Costa Rica', reads: 0.2, pace: 1.1, twist: 0, misses: 0.15, strong: false, asks: [1, 2] },
  { id: 'llama', team: 'Las Llamas', one: 'la Llama', from: 'Perú', reads: 0.5, pace: 1, twist: 0.3, misses: 0.1, strong: false, asks: [2] },
  { id: 'jaguar', team: 'Los Jaguares', one: 'el Jaguar', from: 'México', reads: 0.8, pace: 0.86, twist: 0.5, misses: 0.07, strong: true, asks: [2, 3] },
  { id: 'condor', team: 'Los Cóndores', one: 'el Cóndor', from: 'los Andes', reads: 1.2, pace: 0.75, twist: 0.7, misses: 0.05, strong: true, asks: [2, 3] },
];

// What the student may choose before a kick. A harder question widens the green.
export const LEVELS = [
  { id: 1, name: 'Fácil', level: 1, wide: 0.65 },
  { id: 2, name: 'Media', level: 3, wide: 1.1 },
  { id: 3, name: 'Difícil', level: 4, wide: 1.9 },
];

// Milliseconds. The pairs go from the quickest right answer to the slowest.
const SWEEP = { right: [1500, 750], wrong: 620 }; // the marker, from end to end
const CLUE = { right: [2700, 1600], wrong: 1100 }; // to read before the kick
const FLIGHT = { right: [900, 650], wrong: 500 }; // the kick itself
const time = ({ right, wrong }, rival, isRight, slow) => Math.round((isRight ? between(right, slow) : wrong) * rival.pace);
export const sweepMs = (rival, right, slow) => time(SWEEP, rival, right, slow);
export const clueMs = (rival, right, slow) => time(CLUE, rival, right, slow);
export const flightMs = (rival, right, slow) => time(FLIGHT, rival, right, slow);

// The bar goes from -1 to 1 and the green is around 0. These are half of its width.
const GREEN = { 1: [0.14, 0.1], 0: [0.28, 0.18], '-1': [0.2, 0.14] }; // row: [center, side]
const WRONG = 0.5; // what's left of it after a wrong answer, however hard the question
export const greenOf = ([col, row], right, wide) => GREEN[row][Math.abs(col)] * (right ? wide : WRONG);
export const YELLOW = 0.16; // on each side of the green
const POST = 0.08; // barely too strong

export const timing = (at, green) => {
  const off = Math.abs(at);
  if (off <= green) return 'perfect';
  if (off <= green + YELLOW) return 'good';
  if (at < 0) return 'weak';
  return off <= green + YELLOW + POST ? 'post' : 'over';
};

const pick = (options, weights, random) => {
  let at = random() * weights.reduce((a, b) => a + b, 0);
  return options.find((_, i) => (at -= weights[i]) < 0) ?? options.at(-1);
};
const COLS = [-1, 0, 1];
const same = (a, b) => a[0] === b[0] && a[1] === b[1];

export const newMatch = (rival) => ({ rival, us: [], them: [], aims: [], saves: 0 });
export const goals = (kicks) => kicks.filter(Boolean).length;
export const ourTurn = ({ us, them }) => us.length === them.length;

export const handled = ({ us, saves }) => goals(us) + saves; // goals and saves

// 'us' | 'them', as soon as the other side can't catch up.
export const winner = ({ us, them }) => {
  const [a, b] = [goals(us), goals(them)];
  if (us.length > KICKS || them.length > KICKS || (us.length === KICKS && them.length === KICKS)) return us.length !== them.length || a === b ? null : a > b ? 'us' : 'them';
  if (a > b + KICKS - them.length) return 'us';
  if (b > a + KICKS - us.length) return 'them';
  return null;
};

// How the student's kick ends: 'goal' | 'saved' | 'post' | 'over' | 'wide', and where
// the goalkeeper dives.
export const kick = (match, { aim, how, right }, random = Math.random) => {
  const [col, row] = aim;
  const guess = [
    pick(COLS, COLS.map((c) => (c ? 1 : 0.7) + match.rival.reads * match.aims.filter((a) => a === c).length), random),
    pick([1, 0, -1], [1, 1, 1], random),
  ];
  const result = (kind, keeper) => ({ kind, keeper, match: { ...match, us: [...match.us, kind === 'goal'], aims: [...match.aims, col] } });
  // In the right column but at another height, for a kick they don't reach.
  const beaten = [col, row === 0 ? -1 : 0];
  const side = right ? guess[0] === col : true;

  if (how === 'weak') return result('saved', [0, -1]);
  if (how === 'over') return result(row < 0 && col ? 'wide' : 'over', guess);
  if (how === 'post') return result('post', guess);
  if (!side) return result('goal', guess);
  if (how === 'good') return result('saved', aim);
  const corner = col !== 0 && row !== 0;
  if (!right) return corner ? result('goal', beaten) : result('saved', aim);
  return same(guess, aim) && !(corner && row === 1) ? result('saved', aim) : result('goal', same(guess, aim) ? beaten : guess);
};

// Where the other team is going to kick, and whether it misses by itself.
export const theirKick = (rival, random = Math.random) => ({
  zone: [pick(COLS, [3, 1.5, 3], random), pick([1, 0, -1], [2, 1.2, 2.5], random)],
  misses: random() < rival.misses,
});

// `dive` is the place, or null without one. `early` is a dive before the kick.
export const guard = (match, { zone, misses }, { dive, early, right }, random = Math.random) => {
  const result = (kind, lands) => ({ kind, lands, match: { ...match, them: [...match.them, kind === 'goal'], saves: match.saves + (kind === 'saved' || kind === 'tipped' ? 1 : 0) } });
  if (early) return result('goal', [dive[0] ? -dive[0] : random() < 0.5 ? -1 : 1, zone[1]]);
  if (misses) return result('over', zone);
  const at = dive || [0, 0];
  if (same(at, zone)) return result('saved', zone);
  // Fingertips: the right side at nearly the right height, for who knew the answer.
  if (dive && right && !match.rival.strong && at[0] === zone[0] && Math.abs(at[1] - zone[1]) === 1) return result('tipped', zone);
  return result('goal', zone);
};
