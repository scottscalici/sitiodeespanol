// The rules of Béisbol, with no pictures or timing in them.
//
// The student's team is the visitor: it bats first in each of three innings.
//  - Every answer brings a pitch, slower the quicker a right answer was. As in
//    baseball, knowing it only improves the odds: see CHANCES. A well timed ball
//    that isn't a hit is caught, and anything else is a strike. A hit timed perfectly
//    may go one base farther. Every runner advances as many bases as the batter.
//  - Every batter, on both teams, starts with a 1-1 count: two more strikes and
//    it's a strikeout.
//  - Both teams bat until they have three outs.
// Then the other team bats, and the student picks how hard a question to pitch: see
// PITCHES. The four choices are the four bases, so answering is throwing. A right
// answer may be an out; a wrong one, or none in time, puts the batter on first and
// moves every runner one base. A typed answer has no base, but
// a right one is never hit: it's an easy fly ball or a strike.
export const INNINGS = 3;
export const OUTS = 3;
// As in children's leagues, an inning stops here, or a student who only guesses
// would never get off the field.
export const MOST_RUNS = 5;
export const BALLS = 1;
const STRIKES = 1; // a batter starts with these

// `out` is the chance that a right answer is an out. When it isn't, the ball is hit,
// or with `strike`, it's a strike. `level` is the kind of question and `ms` the time
// for it, with plenty for reading.
// Simulated with these numbers, a student who gets three in four right wins about
// four games in five; half right, about one in eight; guessing, never.
export const PITCHES = [
  { id: 1, name: 'Recta', hard: 'Fácil', level: 1, out: 0.55, ms: 20000 },
  { id: 2, name: 'Curva', hard: 'Media', level: 3, out: 0.75, ms: 30000 },
  { id: 3, name: 'Bola de nudillos', hard: 'Difícil', level: 4, out: 0.85, strike: true, ms: 30000 },
];

// The pairs go from the quickest answer to the slowest: `pitchMs`, how long a pitch
// takes to arrive, and `kmh`, the speed shown for it.
export const BALLENAS = { name: 'Las Ballenas', place: 'Samaná, República Dominicana', pitchMs: [1800, 850], kmh: [95, 155] };

// How far along the pair an answer lands, 0 to 1, by the kind of question: time to
// read it first, then the clock runs. Definitions and typing get longer.
const READING = { 1: [1500, 7000], 2: [2000, 7000], 3: [4000, 11000], 4: [3500, 12000] };
export const slowness = (ms, level) => Math.min(1, Math.max(0, (ms - READING[level][0]) / READING[level][1]));
export const between = ([quick, slow], at) => Math.round(quick + (slow - quick) * at);

// How well timed a swing was. `off` is the time from the perfect moment, or null
// without a swing. The windows grow with a slow pitch: that's its reward.
export const timing = (off, pitchMs) => {
  if (off === null) return 'none';
  const miss = Math.abs(off) / pitchMs;
  return miss <= 0.09 ? 'perfect' : miss <= 0.28 ? 'good' : 'wild';
};

// Scott's odds of reaching base, by the answer and the swing. The 1% is a Ballena
// dropping the ball: first base, and not a hit.
export const CHANCES = {
  right: { perfect: 0.6, good: 0.6, wild: 0.25 },
  wrong: { perfect: 0.01, good: 0.01 },
};
export const EXTRA_BASE = 0.4; // for a perfectly timed hit

export const HITS = [
  { bases: 1, name: 'Sencillo' },
  { bases: 2, name: 'Doble' },
  { bases: 3, name: 'Triple' },
  { bases: 4, name: 'Jonrón' },
];

const sum = (runs) => runs.reduce((a, b) => a + (b || 0), 0);
export const score = (game) => ({ us: sum(game.us), them: sum(game.them) });
const last = (runs, add) => runs.map((r, i) => (i === runs.length - 1 ? r + add : r));

const turnAtBat = (game, inning) => ({
  ...game,
  phase: 'bat',
  inning,
  outs: 0,
  strikes: STRIKES,
  batter: 1,
  // Extra innings start with a runner on second, as in international baseball.
  bases: [false, inning > INNINGS, false],
  us: [...game.us, 0],
});

export const newGame = () => turnAtBat({ us: [], them: [], hits: 0, result: null }, 1);

const nextBatter = (game) => (game.outs >= OUTS ? { ...game, phase: 'change' } : { ...game, batter: game.batter + 1, strikes: STRIKES });

// The batter and every runner move the same number of bases. `moves` is what to
// show: 0 is the batter, and 4 is home.
const advance = (taken, bases) => {
  const moves = [0, 1, 2, 3].filter((from) => from === 0 || taken[from - 1]).map((from) => ({ from, to: Math.min(4, from + bases) }));
  return { moves, runs: moves.filter((m) => m.to === 4).length, bases: [1, 2, 3].map((base) => moves.some((m) => m.to === base)) };
};

// `asked` is 1 to 4 and `swing` comes from timing(). Returns the game after it, and
// what to show: 'hit', 'error', 'caught' or 'strike'.
export const swingAt = (game, asked, right, swing, random = Math.random) => {
  const timed = swing === 'perfect' || swing === 'good';
  if (random() >= (CHANCES[right ? 'right' : 'wrong'][swing] || 0)) {
    if (!right || !timed) return { kind: 'strike', ...miss(game) };
    return { kind: 'caught', out: true, game: nextBatter({ ...game, outs: game.outs + 1 }) };
  }
  const farther = right && swing === 'perfect' && asked < 4 && random() < EXTRA_BASE;
  const bases = right ? asked + (farther ? 1 : 0) : 1;
  const run = advance(game.bases, bases);
  return {
    kind: right ? 'hit' : 'error',
    bases,
    farther,
    runs: run.runs,
    moves: run.moves,
    game: nextBatter({ ...game, bases: run.bases, us: last(game.us, run.runs), hits: game.hits + (right ? 1 : 0) }),
  };
};

const miss = (game) => {
  const strikes = game.strikes + 1;
  if (strikes < 3) return { out: false, game: { ...game, strikes } };
  return { out: true, game: nextBatter({ ...game, strikes, outs: game.outs + 1 }) };
};

// The other team's turn. Already ahead in the last inning, it doesn't need to bat.
export const otherTeamBats = (game) => {
  const { us, them } = score(game);
  if (game.inning >= INNINGS && them > us) return { ...game, phase: 'over', result: 'lost' };
  return { ...game, phase: 'field', outs: 0, batter: 1, strikes: STRIKES, bases: [false, game.inning > INNINGS, false], them: [...game.them, 0] };
};

const afterPlay = (game) => {
  const { us, them } = score(game);
  // Going ahead in the last inning wins it on the spot.
  if (game.inning >= INNINGS && them > us) return { ...game, phase: 'over', result: 'lost' };
  if (game.outs < OUTS && game.them.at(-1) < MOST_RUNS) return { ...game, batter: game.batter + 1, strikes: STRIKES };
  if (game.inning < INNINGS || (us === them && game.inning === INNINGS)) return turnAtBat(game, game.inning + 1);
  return { ...game, phase: 'over', result: us > them ? 'won' : 'tied' };
};

// `base` is where the student threw: 1 to 3, 4 for home, 0 for a typed answer or
// none in time. Returns what to show, `after`, the field right after the play, and
// `game`, what comes next. `kind`: 'strike', 'strikeout', 'fly', 'out', 'hit' (right,
// but the Ballena hit it well), 'badThrow' or 'dropped'.
export const defend = (game, pitch, right, base, random = Math.random) => {
  const end = (kind, change, moves = [], runs = 0) => {
    const after = { ...game, ...change };
    return { kind, moves, runs, after, game: afterPlay(after) };
  };
  const out = right && random() < pitch.out;
  if (right && !out && pitch.strike) {
    const strikes = game.strikes + 1;
    if (strikes === 3) return end('strikeout', { strikes, outs: game.outs + 1, bases: [...game.bases] });
    const after = { ...game, strikes, bases: [...game.bases] };
    return { kind: 'strike', moves: [], runs: 0, after, game: after };
  }
  if (!out) {
    const run = advance(game.bases, 1);
    const kind = right ? 'hit' : base ? 'badThrow' : 'dropped';
    return end(kind, { bases: run.bases, them: last(game.them, run.runs) }, run.moves, run.runs);
  }
  const outs = game.outs + 1;
  if (!base) return end('fly', { outs, bases: [...game.bases] });
  // Out at that base goes the closest runner behind it, or the batter.
  const from = [3, 2, 1].find((b) => b < base && game.bases[b - 1]) || 0;
  const moves = [{ from, to: base, out: true }];
  const bases = game.bases.map((taken, i) => taken && i + 1 !== from);
  if (from) {
    // The batter takes first and pushes along whoever was in the way.
    const free = bases.indexOf(false);
    for (let i = 0; i <= free; i += 1) moves.push({ from: i, to: i + 1 });
    bases[free] = true;
  }
  return end('out', { outs, bases }, moves);
};
