import { collection, doc, getDocs, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { dateKey } from './gatoAviso';

// How loud each kind of class really is, measured before any strike counts, so each one can
// get a limit of its own. A record is one stretch of one activity: only the volume, twice a
// second, as one character each (never sound, never a student):
// ruido_medidas/{id}: { section, activity, music, date, startedAt, levels, clean, marks, rating, mic }
//   music: true if music was playing, so those stretches get a limit of their own
//   clean: only with music, the same readings after the browser took the music away
//   marks: seconds from the start when the teacher said it was too much
//   rating: 'bien' | 'alto' | 'demasiado' | 'no' (don't count it), absent if not answered
export const ACTIVITIES = [
  { id: 'trabajo', name: 'Trabajo', note: 'Rutas, prácticas, calentamientos' },
  { id: 'hablar', name: 'Hablar', note: 'Parejas, mesas, Tabú' },
  { id: 'presento', name: 'Presento yo', note: 'La clase escucha' },
  { id: 'examen', name: 'Examen', note: 'Silencio' },
];
export const PER_SECOND = 2;
const FIRST = 40; // "(" is silence and "x" is the loudest
const STEPS = 80;
const MISSING = ' '; // the computer was too busy to measure
const LONGEST_GAP = 60; // seconds; after more than this it was asleep

export const toChar = (level) => String.fromCharCode(FIRST + Math.round(Math.min(1, Math.max(0, level)) * STEPS));
export const toLevels = (levels) => [...levels].filter((c) => c !== MISSING).map((c) => (c.charCodeAt(0) - FIRST) / STEPS);

export const newStretch = (activity, section, mic, music) => ({
  id: `${section || 'otra'}_${new Date().toISOString().replace(/[:.]/g, '-')}`,
  data: { section, activity, music, date: dateKey(), startedAt: new Date().toISOString(), mic, marks: [] },
  from: performance.now(), levels: '', sum: 0, n: 0, clean: '', cleanSum: 0, cleanN: 0,
});
export const secondsOf = (stretch) => stretch.levels.length / PER_SECOND;

// Adds one reading. False when the computer was asleep: the stretch is over.
export function addReading(stretch, level, t, clean = null) {
  const at = Math.floor(((t - stretch.from) / 1000) * PER_SECOND);
  if (at - stretch.levels.length > LONGEST_GAP * PER_SECOND) return false;
  if (at > stretch.levels.length && stretch.n) {
    stretch.levels += toChar(stretch.sum / stretch.n);
    if (stretch.cleanN) stretch.clean = stretch.clean.padEnd(stretch.levels.length - 1, MISSING) + toChar(stretch.cleanSum / stretch.cleanN);
    Object.assign(stretch, { sum: 0, n: 0, cleanSum: 0, cleanN: 0 });
  }
  stretch.levels = stretch.levels.padEnd(at, MISSING);
  stretch.sum += level;
  stretch.n += 1;
  if (clean !== null) {
    stretch.cleanSum += clean;
    stretch.cleanN += 1;
  }
  return true;
}

const refOf = (id) => doc(db, 'ruido_medidas', id);
export const saveStretch = ({ id, data, levels, clean }) => setDoc(refOf(id), { ...data, marks: [...data.marks], levels, ...(clean && { clean }) }, { merge: true });
export const rateStretch = (id, rating) => updateDoc(refOf(id), { rating });
export const fetchStretches = async () => (await getDocs(collection(db, 'ruido_medidas'))).docs.map((d) => ({ ...d.data(), id: d.id }));

// For each activity, with and without music: how many classes and minutes, how loud it usually was and in its
// loudest tenth (0-100), and how many times it was too much.
export function summarize(stretches) {
  return ACTIVITIES.flatMap(({ id, name }) => [{ id, name, music: false }, { id: `${id}-musica`, name: `${name} con música`, activity: id, music: true }]).map(({ id, name, activity = id, music }) => {
    const mine = stretches.filter((s) => s.activity === activity && Boolean(s.music) === music && s.rating !== 'no');
    const levels = mine.flatMap((s) => toLevels(s.levels || '')).sort((a, b) => a - b);
    const at = (part) => (levels.length ? Math.round(levels[Math.floor((levels.length - 1) * part)] * 100) : null);
    return {
      id, name, music,
      classes: new Set(mine.map((s) => `${s.section} ${s.date}`)).size,
      minutes: Math.round(levels.length / PER_SECOND / 60),
      usual: at(0.5), loud: at(0.9),
      marks: mine.reduce((sum, s) => sum + (s.marks?.length || 0), 0),
    };
  }).filter((row) => !row.music || row.classes);
}
