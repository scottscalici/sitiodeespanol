// The rules of Béisbol, with no pictures or timing in them.
//
// The student's team is the visitor: it bats first in each of three innings.
//  - Every answer brings a pitch, slower the quicker a right answer was. As in
//    baseball, knowing it only improves the odds: see CHANCES. A well timed ball
//    that isn't a hit is caught, and anything else is a strike. A hit timed perfectly
//    may go one base farther. Every runner advances as many bases as the batter.
//  - Batters start with one strike, so the second one is an out.
//  - A turn at bat ends after three outs or six batters, so a student who never
//    misses still gets a short game, and asking for harder pitches pays.
// Then the other team bats: a few runs score by themselves, and one play is up to
// the student. A right answer catches the ball, and the quicker it was, the more
// time there is to throw it to the base the announcer calls. The right base saves
// every run; the wrong one, or too late, lets in one run fewer than a dropped ball.
export const INNINGS = 3;
export const OUTS = 3;
export const BATTERS = 6;
export const EXTRA_BATTERS = 3;
const FIRST_COUNT = 1; // strikes a batter starts with

// `free`: runs it may score by itself in an inning, picked at random. `play`: runs
// riding on the student's play. The pairs go from the quickest answer to the
// slowest: `pitchMs`, how long a pitch takes to arrive, `kmh`, the speed shown for
// it, and `throwMs`, the time to throw.
// With these numbers a student who gets three in four right wins about three games
// in four; half right, about one in four; guessing, almost never.
export const BALLENAS = { name: 'Las Ballenas', place: 'Samaná, República Dominicana', free: [0, 0, 1, 1], play: 2, pitchMs: [1800, 850], kmh: [95, 155], throwMs: [5000, 3000] };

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
  strikes: FIRST_COUNT,
  batter: 1,
  // Extra innings start with a runner on second, as in international baseball.
  bases: [false, inning > INNINGS, false],
  us: [...game.us, 0],
});

export const newGame = () => turnAtBat({ us: [], them: [], hits: 0, result: null }, 1);

export const battersIn = (inning) => (inning > INNINGS ? EXTRA_BATTERS : BATTERS);

const nextBatter = (game) => {
  if (game.outs >= OUTS || game.batter >= battersIn(game.inning)) return { ...game, phase: 'change' };
  return { ...game, batter: game.batter + 1, strikes: FIRST_COUNT };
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
  const next = [false, false, false];
  let runs = 0;
  const move = (from) => {
    if (from + bases > 3) runs += 1;
    else next[from + bases - 1] = true;
  };
  game.bases.forEach((taken, i) => taken && move(i + 1));
  move(0);
  return {
    kind: right ? 'hit' : 'error',
    bases,
    farther,
    runs,
    game: nextBatter({ ...game, bases: next, us: last(game.us, runs), hits: game.hits + (right ? 1 : 0) }),
  };
};

const miss = (game) => {
  const strikes = game.strikes + 1;
  if (strikes < 3) return { out: false, game: { ...game, strikes } };
  return { out: true, game: nextBatter({ ...game, strikes, outs: game.outs + 1 }) };
};

// The other team's turn. Trailing after the last inning's first half, it needs to
// bat; already ahead, the game is over without it, as in real baseball.
export const otherTeamBats = (game, rival, random = Math.random) => {
  const { us, them } = score(game);
  const final = game.inning >= INNINGS;
  if (final && them > us) return { ...game, phase: 'over', result: 'lost' };
  const free = final ? 0 : rival.free[Math.floor(random() * rival.free.length)];
  // In the last inning the play is worth the game while the lead is one or two.
  const lead = us - them;
  const play = final && lead <= 2 ? lead + 1 : rival.play;
  return { ...game, phase: 'field', them: [...game.them, free], free, play };
};

// `how`: 'out', 'safe' (caught, but thrown wrong or late) or 'dropped'.
export const playRuns = (game, how) => ({ out: 0, safe: game.play - 1, dropped: game.play })[how];
export const field = (game, how) => {
  const after = { ...game, them: last(game.them, playRuns(game, how)) };
  const { us, them } = score(after);
  if (after.inning < INNINGS || (us === them && after.inning === INNINGS)) return turnAtBat(after, after.inning + 1);
  return { ...after, phase: 'over', result: us > them ? 'won' : us < them ? 'lost' : 'tied' };
};
