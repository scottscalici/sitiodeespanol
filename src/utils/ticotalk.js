import { doc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { getCachedDoc, invalidateDocCache } from './firestoreCache';
import { videoSource } from './videos';

// The clips come from the teacher's Google Sheet, which an Apps Script serves as a
// list. `config/ticotalk` keeps, for each one, where it shows: `tico` (in TicoTalk)
// and `cine` ('' | 's2' | 's4' | 'ambos', on the theater's hallway since `desde`).
// It is a single document, so a student reads it once whatever its length.
const SHEET = 'https://script.google.com/macros/s/AKfycbyL_siaRKlrOAtyrbE5v-53PH0gRJDhS9LFEAdUH3zB3czS10DzGc6tlwo7YovNBoGi/exec';
// A clip the Sheet puts in one of these categories is too long for TicoTalk.
const LONG = /^(cine|largo|película|pelicula)$/i;

const fromSheet = (row) => {
  const id = String(row.video_id || '').trim();
  const where = { drive: `https://drive.google.com/file/d/${id}/preview`, youtube: `https://www.youtube.com/embed/${id}`, tiktok: `https://www.tiktok.com/embed/v2/${id}` };
  const source = videoSource(row.url) || (id && videoSource(where[String(row.platform || '').trim().toLowerCase()]));
  if (!source || source.kind === 'page') return null;
  const cat = String(row.category || '').trim();
  return {
    id: `${source.kind}:${source.id}`,
    url: source.url,
    title: String(row.title || '').trim(),
    cat,
    ...(row.start ? { start: Number(row.start) } : {}),
    ...(row.end ? { end: Number(row.end) } : {}),
    tico: !LONG.test(cat),
    cine: '',
  };
};

export const fetchSheet = async () => {
  const answer = await fetch(`${SHEET}?v=${Date.now()}`);
  if (!answer.ok) throw new Error('The Sheet did not answer');
  const seen = new Set();
  return (await answer.json()).map(fromSheet).filter((c) => c && !seen.has(c.id) && seen.add(c.id));
};

export const fetchClips = async () => (await getCachedDoc('config', 'ticotalk'))?.clips || [];

export const saveClips = async (clips) => {
  await setDoc(doc(db, 'config', 'ticotalk'), { clips, updatedAt: new Date().toISOString() });
  invalidateDocCache('config', 'ticotalk');
};

// What the teacher already placed, plus anything new in the Sheet.
export const joinClips = (saved, sheet) => {
  const known = new Set(saved.map((c) => c.id));
  return [...saved, ...sheet.filter((c) => !known.has(c.id))];
};
