// The rules of Béisbol, with no pictures or timing in them.
//
// The student's team is the visitor: it bats first in each of three innings.
//  - A right answer is always at least the hit they asked for; swinging right on
//    time adds one base. Every runner advances as many bases as the batter.
//  - Batters start with one strike, so the second wrong answer is an out.
//  - A turn at bat ends after three outs or four batters, so a student who never
//    misses still gets a short game, and asking for harder pitches pays.
// Then the other team bats: a few runs score by themselves, and one play is up to
// the student. Answering it right saves every run it was worth.
export const INNINGS = 3;
export const OUTS = 3;
export const BATTERS = 4;
export const EXTRA_BATTERS = 3;
const FIRST_COUNT = 1; // strikes a batter starts with

// `free`: runs it may score by itself in an inning, picked at random. `play`: runs
// riding on the student's play. `pitchMs`: how long its pitch takes to arrive.
// With these numbers, a student who gets three in four right wins most games, one
// who gets half right wins about a third, and one who guesses almost never does.
export const BALLENAS = { name: 'Las Ballenas', place: 'Samaná, República Dominicana', free: [1, 1, 2, 2], play: 2, pitchMs: 1250 };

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

export const newGame = () => turnAtBat({ us: [], them: [], hits: 0, longest: 0, result: null }, 1);

export const battersIn = (inning) => (inning > INNINGS ? EXTRA_BATTERS : BATTERS);

const nextBatter = (game) => {
  if (game.outs >= OUTS || game.batter >= battersIn(game.inning)) return { ...game, phase: 'change' };
  return { ...game, batter: game.batter + 1, strikes: FIRST_COUNT };
};

// `asked` is 1 to 4. Returns the game after the hit, plus what to show.
export const hit = (game, asked, onTime) => {
  const bases = Math.min(4, asked + (onTime ? 1 : 0));
  const next = [false, false, false];
  let runs = 0;
  const move = (from) => {
    if (from + bases > 3) runs += 1;
    else next[from + bases - 1] = true;
  };
  game.bases.forEach((taken, i) => taken && move(i + 1));
  move(0);
  return {
    bases,
    runs,
    game: nextBatter({ ...game, bases: next, us: last(game.us, runs), hits: game.hits + 1, longest: Math.max(game.longest, bases) }),
  };
};

export const miss = (game) => {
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

export const field = (game, right) => {
  const after = { ...game, them: last(game.them, right ? 0 : game.play) };
  const { us, them } = score(after);
  if (after.inning < INNINGS || (us === them && after.inning === INNINGS)) return turnAtBat(after, after.inning + 1);
  return { ...after, phase: 'over', result: us > them ? 'won' : us < them ? 'lost' : 'tied' };
};
