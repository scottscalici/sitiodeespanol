import { Timestamp, collection, doc, getDoc, getDocs, query, where, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import { DEFAULT_SETTINGS, isOpen, newWork, schedule, toBankClue, wordsForBank } from './colada';
import { invalidateCollectionCache } from './firestoreCache';
import { opensAt, today } from './misterio';
import { readPuzzle } from './misterioData';
import { awardPoints, withRetries } from './pointsHelper';

// colada_puzzles/{id}: { letter, pairs: [{ first, second }], date, opensAt, order, pinned, updatedAt },
// where first and second are { answer, clue, alternates }.
// config/colada: the settings, plus `puzzles`, every one's { id, date }. That record can
// be read without a login, so never put a letter, a word or a clue in it.
const PUZZLES = 'colada_puzzles';
const BANK = 'pasapalabra_clues';
const SETTINGS = () => doc(db, 'config', 'colada');

export const newId = () => doc(collection(db, PUZZLES)).id;

export const fetchSettings = async () => ({ ...DEFAULT_SETTINGS, puzzles: [], ...(await getDoc(SETTINGS())).data() });

export const fetchPuzzle = (id) => readPuzzle(PUZZLES, id);

// Saves everything a student has done and pays for the part that is new. Returns the
// points given.
export const saveProgress = (uid, id, done, settings) => withRetries(() => awardPoints(uid, (profile) => newWork(profile, id, done, settings)));

// Teacher only: the ones still waiting too.
export const fetchAllPuzzles = async () => {
  const snap = await getDocs(collection(db, PUZZLES));
  return snap.docs.map((d) => ({ ...d.data(), id: d.id })).sort((a, b) => a.date.localeCompare(b.date));
};

// These puzzles' words, with the ones the clue bank already has marked. Asks only for
// these answers (30 at a time is Firestore's limit), so it's always up to date.
export const checkBank = async (puzzles) => {
  const answers = [...new Set(puzzles.flatMap((p) => p.pairs.flatMap((pair) => [pair.first.answer, pair.second.answer])))];
  const groups = Array.from({ length: Math.ceil(answers.length / 30) }, (_, i) => answers.slice(i * 30, i * 30 + 30));
  const found = await Promise.all(groups.map((group) => getDocs(query(collection(db, BANK), where('answer', 'in', group)))));
  return wordsForBank(puzzles, found.flatMap((snap) => snap.docs.map((d) => d.data())));
};

// Saves the settings and the whole queue together, with everybody's date worked out
// again. `changed` = ids of open puzzles that were edited (waiting ones are always
// written); `removed` = ids to delete; `bank` = words to add to the clue bank. Returns the puzzles with their new dates.
export const saveAll = async (puzzles, settings, { changed = [], removed = [], bank = [] } = {}) => {
  const now = today();
  const dated = schedule(puzzles, settings, now);
  const batch = writeBatch(db);
  dated.filter((p) => !isOpen(p, now) || changed.includes(p.id)).forEach(({ id, letter, pairs, date, order = 0, pinned = false }) =>
    batch.set(doc(db, PUZZLES, id), { letter, pairs, date, order, pinned, opensAt: Timestamp.fromDate(opensAt(date)), updatedAt: new Date().toISOString() })
  );
  removed.forEach((id) => batch.delete(doc(db, PUZZLES, id)));
  bank.forEach((word) => batch.set(doc(collection(db, BANK)), { ...toBankClue(word), createdAt: new Date().toISOString() }));
  const { name, days, start, pointsPerWord, pointsHint, pointsFinish } = settings;
  batch.set(SETTINGS(), { name, days, start, pointsPerWord, pointsHint, pointsFinish, puzzles: dated.map(({ id, date }) => ({ id, date })) }, { merge: true });
  await batch.commit();
  if (bank.length) invalidateCollectionCache(BANK);
  return dated;
};
