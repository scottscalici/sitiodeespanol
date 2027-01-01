// Comida con Cultura's levels and food keys (Scott's design, Jan 1, 2027): pure
// rules, no Phaser, so they can be tested without opening the game.
//
// Each monster is a world of three steps, easiest monster first: 1-1, 1-2 and 1-3
// are only the Chupacabras, more of them each time; world 2 adds the Cucuy to him,
// and so on. 2-1 is still the Chupacabras alone, because what's new there is five
// rows instead of three. Inside the game and in `users.comidaCulturaLevel` a level is a plain
// number: 1 is 1-1, 4 is 2-1, 33 is 11-3.
export const MONSTER_ORDER = ['chupacabras', 'cucuy', 'sombreron', 'cegua', 'cadejo', 'llorona', 'patasola', 'duende', 'silbon', 'ciguapa', 'carreta'];
export const STEPS = 3;
export const WORLD_COUNT = MONSTER_ORDER.length;
export const LEVEL_COUNT = WORLD_COUNT * STEPS;
export const worldOf = (level) => Math.ceil(level / STEPS);
export const stepOf = (level) => ((level - 1) % STEPS) + 1;
export const levelAt = (world, step) => (world - 1) * STEPS + step;
export const levelName = (level) => `${worldOf(level)}-${stepOf(level)}`;

// Foods in the order they're earned. The first two are everybody's (without the
// Elote there are hardly any pesos). Each of the others needs two keys: a world
// beaten AND a number of ranking points. The Chile comes first because it's cheap and
// makes the start of a level survivable; the Mesa and the Nopal, early because only they stop La Patasola (world 7) and La Carreta (world 11).
export const FOODS = ['burrito', 'elote', 'mine', 'table', 'hotsauce', 'piragua', 'nopal', 'quesadilla', 'doubletaco', 'smasher', 'lime', 'fajita'];
const FREE_FOODS = 2;
// Ranking points to open the game at all, in both courses; the foods' own points
// are counted from there.
export const ENTRY_POINTS = 10000;
// Less for Spanish 4, whose students earn points more slowly.
const POINTS_PER_FOOD = { s2: 2000, s4: 1500 };

// What a food asks for, or null if it's free.
export const foodKeys = (kind, course) => {
  const n = FOODS.indexOf(kind) - FREE_FOODS + 1;
  return n < 1 ? null : { world: n, points: ENTRY_POINTS + n * (POINTS_PER_FOOD[course] || POINTS_PER_FOOD.s2) };
};
// The food that beating a world gives a key to, if any.
export const foodOfWorld = (world) => FOODS[world + FREE_FOODS - 1] || null;

// Which of its keys a student still needs. `maxLevel` is the highest level they've
// reached (LEVEL_COUNT + 1 once they beat the last).
export const missingKeys = (kind, { maxLevel, points, course }) => {
  const keys = foodKeys(kind, course);
  if (!keys) return { world: 0, points: 0 };
  return {
    world: maxLevel > levelAt(keys.world, STEPS) ? 0 : keys.world,
    points: Math.max(0, keys.points - points),
  };
};

const FIVE_ROWS = levelAt(2, 1);
// The monster a level is about, and whether that's the level where it arrives.
export const starOf = (level) => (level === FIVE_ROWS ? MONSTER_ORDER[0] : MONSTER_ORDER[worldOf(level) - 1]);
export const isNewAt = (level) => level > 1 && starOf(level) !== starOf(level - 1);

// Rows in play: one in the very first level, then three, and all five from world 2 on
// once the student has the Chile. Without it five rows are too much to hold, so a
// student still short of its points keeps three. The rest are bare soil.
export const lanesFor = (level, hasChile) => {
  if (level === 1) return [2];
  return level < FIVE_ROWS || !hasChile ? [1, 2, 3] : [0, 1, 2, 3, 4];
};

// Every level has these five stages (see MainScene.js for how the waits were
// tuned); COUNTS says how many monsters each one sends.
const STAGES = [
  { kind: 'steady', initialDelayMs: 20000, intervalMs: 15000 },
  { kind: 'steady', intervalMs: 9000 },
  { kind: 'steady', intervalMs: 200, label: '¡Oleada 1!' },
  { kind: 'steady', intervalMs: 9000 },
  { kind: 'steady', intervalMs: 4700, label: '¡Oleada Final!', final: true },
];
const FIRST_WORLD = [[4, 4, 0, 0, 2], [5, 6, 0, 0, 7], [5, 6, 3, 6, 8]];
const COUNTS = [[5, 5, 0, 0, 6], [5, 6, 3, 6, 9], [5, 8, 5, 10, 15]];
// The third step of worlds 2 and 3 isn't full length yet.
const SHORTER = { 2: [5, 7, 4, 8, 11], 3: [5, 8, 5, 9, 13] };
// How many of each stage's monsters are the world's own.
const OWN = [[0, 1, 0, 0, 2], [0, 2, 0, 1, 3], [0, 2, 1, 2, 3]];
// These two are each worth several of the others.
const FEWER = { ciguapa: [[0, 1, 0, 0, 1], [0, 1, 0, 1, 1], [0, 1, 0, 1, 2]], carreta: [[0, 1, 0, 0, 1], [0, 1, 0, 1, 1], [0, 1, 0, 1, 2]] };
// Earlier monsters that come back in a third step.
const BACK = [0, 0, 0, 2, 4];
const EVERYONE_BACK = [0, 0, 0, 4, 5];
// Each world also sends its monsters this much closer together (never the
// opening, so there's always time to set up).
const PACE_PER_WORLD = 0.025;

const countsFor = (world, step) => {
  if (world === 1) return FIRST_WORLD[step - 1];
  return (step === STEPS && SHORTER[world]) || COUNTS[step - 1];
};

// The exact lineup of a level, so replaying it is always equally hard. The
// Chupacabras fills every spot nobody else takes. A third step brings back the last
// two monsters; the very last level, all of them.
export const buildSchedule = (level) => {
  const world = worldOf(level);
  const step = stepOf(level);
  const own = starOf(level);
  const earlier = MONSTER_ORDER.slice(1, world - 1).reverse();
  const back = step < STEPS ? [] : (level === LEVEL_COUNT ? earlier : earlier.slice(0, 2));
  const mine = own === MONSTER_ORDER[0] ? [0, 0, 0, 0, 0] : (FEWER[own] || OWN)[step - 1];
  const returning = level === LEVEL_COUNT ? EVERYONE_BACK : BACK;
  let next = 0;
  return STAGES.map((stage, i) => {
    const count = countsFor(world, step)[i];
    const lineup = Array.from({ length: count }, (_, n) => {
      if (n < mine[i]) return own;
      if (back.length && n < mine[i] + returning[i]) return back[next++ % back.length];
      return MONSTER_ORDER[0];
    });
    return { ...stage, count, lineup, intervalMs: i === 0 ? stage.intervalMs : stage.intervalMs * (1 - PACE_PER_WORLD * (world - 1)) };
  }).filter((stage) => stage.count > 0);
};
