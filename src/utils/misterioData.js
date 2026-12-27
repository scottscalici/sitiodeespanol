import { Timestamp, collection, doc, getDoc, getDocs, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import { DEFAULT_SETTINGS, newWork, opensAt } from './misterio';
import { awardPoints, withRetries } from './pointsHelper';

// misterio_puzzles/{date it opens}: { date, opensAt, word, rows: [{ clueId, answer, clue, alternates }], updatedAt }
// config/misterio: the settings, plus `dates`, every puzzle's date. That record can be
// read without a login, so never put a word or a clue in it.
const PUZZLES = 'misterio_puzzles';
const SETTINGS = () => doc(db, 'config', 'misterio');

export const fetchSettings = async () => ({ ...DEFAULT_SETTINGS, dates: [], ...(await getDoc(SETTINGS())).data() });

// A weekly puzzle of either game, or null when it doesn't exist or isn't open yet: the
// rules refuse a student who asks for a future one.
export const readPuzzle = async (puzzles, id) => {
  try {
    const snap = await getDoc(doc(db, puzzles, id));
    return snap.exists() ? snap.data() : null;
  } catch (err) {
    if (err.code === 'permission-denied') return null;
    throw err;
  }
};

export const fetchPuzzle = async (date) => {
  const puzzle = await readPuzzle(PUZZLES, date);
  return puzzle && { ...puzzle, date };
};

// Saves everything a student has solved and pays for the part that is new. Returns the
// points given.
export const saveSolved = (uid, date, done, settings) => withRetries(() => awardPoints(uid, (profile) => newWork(profile, date, done, settings)));

// Teacher only: the future ones too.
export const fetchAllPuzzles = async () => {
  const snap = await getDocs(collection(db, PUZZLES));
  return snap.docs.map((d) => ({ ...d.data(), date: d.id })).sort((a, b) => a.date.localeCompare(b.date));
};

export const saveSettings = async (settings) => {
  const batch = writeBatch(db);
  batch.set(SETTINGS(), settings, { merge: true });
  await batch.commit();
};

// The puzzle and the list of dates are saved together, or not at all. `from` is
// the date it had before, when it was moved.
export const savePuzzle = async ({ date, word, rows, from }, puzzles) => {
  const puzzle = { date, opensAt: Timestamp.fromDate(opensAt(date)), word: word.trim().toLocaleUpperCase('es'), rows, updatedAt: new Date().toISOString() };
  const next = [...puzzles.filter((p) => p.date !== from && p.date !== date), puzzle].sort((a, b) => a.date.localeCompare(b.date));
  const batch = writeBatch(db);
  batch.set(doc(db, PUZZLES, date), puzzle);
  if (from && from !== date) batch.delete(doc(db, PUZZLES, from));
  batch.set(SETTINGS(), { dates: next.map((p) => p.date) }, { merge: true });
  await batch.commit();
  return next;
};

export const deletePuzzle = async (date, puzzles) => {
  const next = puzzles.filter((p) => p.date !== date);
  const batch = writeBatch(db);
  batch.delete(doc(db, PUZZLES, date));
  batch.set(SETTINGS(), { dates: next.map((p) => p.date) }, { merge: true });
  await batch.commit();
  return next;
};
