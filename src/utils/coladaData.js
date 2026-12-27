import { Timestamp, collection, doc, getDoc, getDocs, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import { DEFAULT_SETTINGS, isOpen, newWork, schedule } from './colada';
import { opensAt, today } from './misterio';
import { readPuzzle } from './misterioData';
import { awardPoints, withRetries } from './pointsHelper';

// colada_puzzles/{id}: { letter, pairs: [{ first, second }], date, opensAt, order, pinned, updatedAt },
// where first and second are { answer, clue, alternates }.
// config/colada: the settings, plus `puzzles`, every one's { id, date }. That record can
// be read without a login, so never put a letter, a word or a clue in it.
const PUZZLES = 'colada_puzzles';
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

// Saves the settings and the whole queue together, with everybody's date worked out
// again. `changed` = ids of open puzzles that were edited (waiting ones are always
// written); `removed` = ids to delete. Returns the puzzles with their new dates.
export const saveAll = async (puzzles, settings, { changed = [], removed = [] } = {}) => {
  const now = today();
  const dated = schedule(puzzles, settings, now);
  const batch = writeBatch(db);
  dated.filter((p) => !isOpen(p, now) || changed.includes(p.id)).forEach(({ id, letter, pairs, date, order = 0, pinned = false }) =>
    batch.set(doc(db, PUZZLES, id), { letter, pairs, date, order, pinned, opensAt: Timestamp.fromDate(opensAt(date)), updatedAt: new Date().toISOString() })
  );
  removed.forEach((id) => batch.delete(doc(db, PUZZLES, id)));
  const { name, days, start, pointsPerWord, pointsHint, pointsFinish } = settings;
  batch.set(SETTINGS(), { name, days, start, pointsPerWord, pointsHint, pointsFinish, puzzles: dated.map(({ id, date }) => ({ id, date })) }, { merge: true });
  await batch.commit();
  return dated;
};
