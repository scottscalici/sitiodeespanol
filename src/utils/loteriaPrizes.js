import { arrayUnion, collection, doc, getDocs, increment, query, runTransaction, where } from 'firebase/firestore';
import { db } from '../firebase';
import { getChestConfig } from './chests';
import { dealTablas, linesOf } from './loteria';
import { isAdminPreview } from './pointsHelper';

// Prizes of each tabla, once each: a common chest for the student's first lotería
// (four in a row), a rare one instead if it's the first of their section, and Pass
// Cards for a full tabla. What was won stays in progress.loteria[tabla].
export const FULL_TABLA_PASSES = 5;

// The class filled Tablas 1 and 2 before there were prizes, so they have none.
const FIRST_WITH_PRIZES = 2;
export const hasPrizes = (tabla) => tabla >= FIRST_WITH_PRIZES;

// When each bean was placed. `completedAt` never changes; older ones only have
// the last time the quiz was played.
const beanTimes = (progress) => ({
  ...Object.fromEntries(Object.entries(progress?.curiosidades || {}).filter(([, c]) => c?.completed).map(([id, c]) => [id, c.completedAt || c.timestamp || ''])),
  ...progress?.frijoles,
});

// The moment of a tabla's first full line, or null.
const firstLoteria = (cells, times) => {
  const ends = Object.values(linesOf(cells, (id) => id in times)).map((line) => line.map((i) => times[cells[i].id]).sort().at(-1));
  return ends.sort()[0] ?? null;
};

// What is still to be given, as [{ tabla, line, full }].
export const prizesOwed = (tablas, hasBean, won = {}) =>
  tablas
    .map((cells, tabla) => ({
      tabla,
      line: !won[tabla]?.line && Object.keys(linesOf(cells, hasBean)).length > 0,
      full: !won[tabla]?.full && cells.every((c) => c && hasBean(c.id)),
    }))
    .filter(({ tabla, line, full }) => hasPrizes(tabla) && (line || full));

// Whether nobody in the section had one earlier on this tabla. Goes by when the
// beans were placed, not by who opened the page first. Reads the section's
// profiles, once per student and tabla.
const isFirstOfSection = async (userData, items, tabla, myTimes) => {
  if (userData.role !== 'student' || !userData.section) return false;
  const mine = firstLoteria(dealTablas(items, userData.uid)[tabla], myTimes);
  const classmates = (await getDocs(query(collection(db, 'users'), where('section', '==', userData.section)))).docs
    .map((d) => ({ ...d.data(), uid: d.id }))
    .filter((u) => u.uid !== userData.uid && u.role === 'student' && !u.independent && u.course === userData.course);
  return classmates.every((u) => {
    if (u.progress?.loteria?.[tabla]?.first) return false;
    const theirs = firstLoteria(dealTablas(items, u.uid)[tabla], beanTimes(u.progress));
    return theirs === null || mine < theirs || (mine === theirs && userData.uid < u.uid);
  });
};

// Gives what is owed and says what it was: [{ tabla, chest: 'rare' | 'common' | null,
// passes }]. `items` are the course's curiosidades in the order they were dealt, and
// `placed` the beans placed by hand, which may not be in the profile yet.
export const claimPrizes = async (userData, items, owed, placed) => {
  const myTimes = beanTimes({ ...userData.progress, frijoles: placed });
  const { tiers } = await getChestConfig();
  const tierOf = { common: tiers.find((t) => t.id === 'common') || tiers.at(-1), rare: tiers.find((t) => t.id === 'rare') || tiers.at(-2) || tiers.at(-1) };
  const firsts = await Promise.all(owed.map(({ tabla, line }) => line && isFirstOfSection(userData, items, tabla, myTimes)));
  const prizes = owed.map(({ tabla, line, full }, i) => ({ tabla, chest: line ? (firsts[i] ? 'rare' : 'common') : null, passes: full ? FULL_TABLA_PASSES : 0 }));
  if (isAdminPreview(userData)) return prizes;

  const ref = doc(db, 'users', userData.uid);
  return runTransaction(db, async (transaction) => {
    // Read again, so a second tab can't collect the same prize.
    const won = (await transaction.get(ref)).data()?.progress?.loteria || {};
    const given = prizes
      .map((p) => ({ ...p, chest: won[p.tabla]?.line ? null : p.chest, passes: won[p.tabla]?.full ? 0 : p.passes }))
      .filter((p) => p.chest || p.passes);
    if (!given.length) return given;
    const now = new Date().toISOString();
    const update = {};
    given.forEach(({ tabla, chest, passes }) => {
      if (chest) update[`progress.loteria.${tabla}.line`] = now;
      if (chest === 'rare') update[`progress.loteria.${tabla}.first`] = true;
      if (passes) update[`progress.loteria.${tabla}.full`] = now;
    });
    const chests = given.filter((p) => p.chest).map((p) => ({ id: `chest_loteria_${p.tabla}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`, rarity: tierOf[p.chest].id, earnedAt: now }));
    if (chests.length) update.pendingChests = arrayUnion(...chests);
    const passes = given.reduce((sum, p) => sum + p.passes, 0);
    if (passes) update.passCards = increment(passes);
    transaction.update(ref, update);
    return given;
  });
};
