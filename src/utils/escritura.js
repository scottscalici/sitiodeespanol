import { collection, deleteDoc, deleteField, doc, getDocs, query, runTransaction, setDoc, where } from 'firebase/firestore';
import { db } from '../firebase';
import TIPOS from '../data/tiposDeTexto.json';
import { getCachedDoc, invalidateDocCache } from './firestoreCache';

// The writing page.
//   escritura/_bundle: { tareas: { [id]: {
//     curso: 's2': a guided paragraph { n, titulo, situacion, en, min, max, pasos: [{ t, en }], usa: [], banco: [] }
//     curso: 's4': an IB Paper 1 task { n, serie, situacion, tipos: [{ id, ajuste: 'si'|'puede'|'no', por }], notas: [] } } } }
// What students write is in conversacion_notes, which only they and the teacher can read:
//   {uid}_{tarea}__escrito: { uid, kind: 'escrito', tarea, curso, nombre, borrador: { texto, tipo, nivel, pegados },
//     entrega: { texto, tipo, nivel, palabras, pegados, revisado: [], examen, fecha }, revision: { notas: [{ i, frase, nota }], comentario, puntos, fecha } }
// It is practice: nothing here is a grade.
const KIND = 'escrito';
export { TIPOS };
export const NIVELES = {
  nm: { nombre: 'Nivel Medio', min: 250, max: 400, minutos: 75 },
  ns: { nombre: 'Nivel Superior', min: 450, max: 600, minutos: 90 },
};
// The IB's three criteria for this exam, in our own words.
export const PUNTOS = [
  { id: 'lengua', nombre: 'Lengua', max: 12, que: 'Vocabulario y gramática: variedad y corrección' },
  { id: 'mensaje', nombre: 'Mensaje', max: 12, que: 'Contesta todo lo que pide, con ideas desarrolladas y ordenadas' },
  { id: 'comprension', nombre: 'Comprensión conceptual', max: 6, que: 'Tipo de texto, registro y tono para ese lector' },
];

export const fetchTareas = async () => {
  const data = await getCachedDoc('escritura', '_bundle');
  return Object.entries(data?.tareas || {}).map(([id, t]) => ({ id, ...t })).sort((a, b) => a.n - b.n);
};
export const countWords = (text) => (text.match(/[\p{L}\p{N}]+(?:['’.-][\p{L}\p{N}]+)*/gu) || []).length;
export const rangeOf = (tarea, nivel) => (tarea.curso === 's4' ? NIVELES[nivel || 'nm'] : tarea);

// Sentences are what the teacher taps to leave a note, so they are cut the same way everywhere.
// Each piece keeps its spaces and line breaks: joined, they are the text again.
export const sentencesIn = (text) => text.match(/[^.!?…\n]*[.!?…]+["»”)]*[^\S\n]*|[^.!?…\n]+$|[^.!?…\n]*\n+/g) || [];

const recordDoc = (uid, tarea) => doc(db, 'conversacion_notes', `${uid}_${tarea}__${KIND}`);
const records = async (...conditions) => {
  const snap = await getDocs(query(collection(db, 'conversacion_notes'), where('kind', '==', KIND), ...conditions));
  return snap.docs.map((d) => d.data());
};
export const fetchMine = (uid) => records(where('uid', '==', uid));
export const fetchAllEntregas = async () => (await records()).filter((r) => r.entrega).sort((a, b) => b.entrega.fecha.localeCompare(a.entrega.fecha));

const base = (uid, tarea, nombre) => ({ uid, kind: KIND, tarea: tarea.id, curso: tarea.curso, nombre });
export const saveDraft = (uid, tarea, nombre, borrador) =>
  setDoc(recordDoc(uid, tarea.id), { ...base(uid, tarea, nombre), borrador }, { mergeFields: ['uid', 'kind', 'tarea', 'curso', 'nombre', 'borrador'] });
export const hand = async (uid, tarea, nombre, entrega) => {
  const record = { ...base(uid, tarea, nombre), entrega: { ...entrega, palabras: countWords(entrega.texto), fecha: new Date().toISOString() } };
  await setDoc(recordDoc(uid, tarea.id), { ...record, borrador: deleteField() }, { merge: true });
  return record;
};

// A draft is also kept in this browser with every key, in case the internet goes.
const localKey = (uid, tarea) => `escrito_${uid}_${tarea}`;
export const readLocal = (uid, tarea) => {
  try {
    return JSON.parse(localStorage.getItem(localKey(uid, tarea)));
  } catch {
    return null;
  }
};
export const writeLocal = (uid, tarea, draft) => {
  try {
    if (draft) localStorage.setItem(localKey(uid, tarea), JSON.stringify(draft));
    else localStorage.removeItem(localKey(uid, tarea));
  } catch {
    // Without storage the draft still goes to the database.
  }
};

// --- The teacher's side ---
export const saveRevision = async (record, revision) => {
  const next = { ...revision, fecha: new Date().toISOString() };
  await setDoc(recordDoc(record.uid, record.tarea), { revision: next }, { mergeFields: ['revision'] });
  return next;
};
export const deleteEscrito = (record) => deleteDoc(recordDoc(record.uid, record.tarea));
// Handed in again after the comment: it waits to be read again.
export const isRead = (r) => Boolean(r.revision && r.revision.fecha >= r.entrega.fecha);

export const tituloDe = (t) => t.titulo || t.serie;
const TRACK = 'tareas_master';
// Assigning one puts it on the class's sticky note, like any other homework.
export const assignEscritura = async (tarea, desde, hasta) => {
  const ref = doc(db, 'curriculum_tracks', TRACK);
  const list = await runTransaction(db, async (tx) => {
    const now = (await tx.get(ref)).data()?.[tarea.curso] || [];
    const url = `/escribir/${tarea.id}`;
    const others = now.filter((t) => t.url !== url);
    const old = now.find((t) => t.url === url);
    const next = desde == null ? others : [...others, { notas_opcionales: '', path_id: '', enforceDueDate: false, latePenaltyPerDay: 0, ...old, id: old?.id || `t${desde}-escribir-${tarea.id}`, tipo: 'Escribir', titulo: `Escribe: ${tituloDe(tarea)}`, url, day_assigned: desde, day_due: hasta }];
    tx.update(ref, { [tarea.curso]: next });
    return next;
  });
  invalidateDocCache('curriculum_tracks', TRACK);
  return list;
};
export const fetchAsignadas = async () => {
  const data = await getCachedDoc('curriculum_tracks', TRACK, { force: true });
  return new Map([...(data?.s2 || []), ...(data?.s4 || [])].filter((t) => t.url?.startsWith('/escribir/')).map((t) => [t.url.slice(10), t]));
};
