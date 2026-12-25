import { Bytes, doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { getCachedCollection, getCachedDoc, invalidateDocCache } from './firestoreCache';

// Listening clips come in two kinds, and every page gets both together:
//   audio_clips/{id}: a recording (audio_url)
//   audio_guiones/_bundle: { items: { [id]: { title, dia, tags, pais, description, guion, questions } } }
//     clips the browser's own Spanish voice reads aloud. `guion` is [{ q: who, t: sentence(s) }].
//     They are in one document so that a student's visit costs one read, not one per clip.
export const fetchClips = async () => {
  const [recorded, bundle] = await Promise.all([getCachedCollection('audio_clips'), getCachedDoc('audio_guiones', '_bundle')]);
  return [...recorded, ...Object.entries(bundle?.items || {}).map(([id, item]) => ({ ...item, id }))];
};
export const saveGuion = async (id, changes) => {
  await updateDoc(doc(db, 'audio_guiones', '_bundle'), Object.fromEntries(Object.entries(changes).map(([k, v]) => [`items.${id}.${k}`, v])));
  invalidateDocCache('audio_guiones', '_bundle');
};
export const canListen = (clip) => Boolean(clip.audio_url || clip.guion?.length);

// The voice reads one sentence at a time: Chrome goes silent in the middle of a long text,
// and "one sentence back" needs somewhere to go back to.
export const sentencesOf = (guion) =>
  (guion || []).flatMap(({ q, t }) => (t.match(/[^.!?…]+[.!?…]+["»]?|[^.!?…]+$/g) || []).map((s) => ({ quien: q, texto: s.trim() })).filter((s) => s.texto));

// IB listening tests. The sound is in pieces inside the database because every file in
// Storage is public, and students only see the ones the teacher has opened.
//   ib_audio/_bundle: { abiertas: [id], grabaciones: { [id]: { anio, mes, nivel, segundos, partes, tipo, bytes } } }
//   ib_audio_partes/{id}_{n}: { audio }
export const fetchIbTests = async () => {
  const data = await getCachedDoc('ib_audio', '_bundle');
  const all = Object.entries(data?.grabaciones || {}).map(([id, g]) => ({ id, ...g }));
  return { abiertas: data?.abiertas || [], grabaciones: all.sort((a, b) => b.anio - a.anio || b.mes.localeCompare(a.mes) || b.nivel.localeCompare(a.nivel)) };
};
export const saveOpenTests = async (abiertas) => {
  await updateDoc(doc(db, 'ib_audio', '_bundle'), { abiertas });
  invalidateDocCache('ib_audio', '_bundle');
};
export const loadIbSound = async ({ id, partes, tipo }, onPiece) => {
  let ready = 0;
  const pieces = await Promise.all(
    Array.from({ length: partes }, async (_, n) => {
      const snap = await getDoc(doc(db, 'ib_audio_partes', `${id}_${n}`));
      if (!snap.exists() || !(snap.data().audio instanceof Bytes)) throw new Error(`Missing piece ${n} of ${id}`);
      ready += 1;
      onPiece?.(ready);
      return snap.data().audio.toUint8Array();
    })
  );
  return new Blob(pieces, { type: tipo });
};
