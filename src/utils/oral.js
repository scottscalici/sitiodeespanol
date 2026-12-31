import { Bytes, collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { db } from '../firebase';
import { getCachedDoc, invalidateCollectionCache } from './firestoreCache';
import { shuffled } from './tabu';

// The IB oral with photos. There are two sets, and they must never mix:
//   Practice, for students (/oral), in oral_practica/_bundle:
//     { temas: { [id]: { nombre, preguntas: [{ p, f }] } },
//       fotos: { [id]: { tema, n, titulo?, descripcion, w, h, preguntas: [{ p, f }], ayuda?: true,
//                        imagen?, credito?, fuente? } } }
//     (p = the question, f = an easier one about the same thing)
//     The free photos have an address (`imagen`). The class's own old ones (ficha-*, ronda-*)
//     aren't free, so they are only for people who are signed in, never in Storage:
//     oral_practica/foto_{id}: { type, bytes, ayuda?: [{ titulo, items }] }
//     oral_practica/mini_{tema}: { type, fotos: { [id]: bytes } }, small, for the contact sheet
//   The real exam's (/admin-oral/fotos): students must not see them, or their questions, ahead
//   of time, so they are in records only the teacher can read, never in Storage (public) or in
//   a collection students can open:
//     lesson_plan_notes/oral_fotos: the same shape, without imagen
//     lesson_plan_notes/oral_foto_{id}: { type, bytes }
// Recordings are in conversacion_notes, which only the student and the teacher can read
// (files in Storage are public). A document holds under 1 MB, so the sound is apart, in
// pieces, and nothing that lists recordings downloads it:
//   {uid}_{foto}__oral: { uid, kind: 'oral', foto, nombre, examen, submittedAt,
//     tramos: { presentacion|preguntas: { segundos, tipo, partes } }, revision }
//   {uid}_{foto}__oral_{tramo}_{n}: { uid, kind: 'oral_audio', audio }
export const TEMA_IDS = ['identidades', 'experiencias', 'ingenio', 'organizacion', 'planeta'];
export const TRAMOS = [
  { id: 'presentacion', nombre: 'Presentación', max: 4 * 60 },
  { id: 'preguntas', nombre: 'Respuestas', max: 5 * 60 },
];
export const maxSeconds = (tramo) => TRAMOS.find((t) => t.id === tramo).max;
export const PREPARACION = 15 * 60;

export const fetchOral = async (secret = false) => {
  const data = secret ? (await getDoc(doc(db, 'lesson_plan_notes', 'oral_fotos'))).data() : await getCachedDoc('oral_practica', '_bundle');
  const fotos = Object.entries(data?.fotos || {}).map(([id, f]) => ({ id, ...f, secret })).sort((a, b) => a.n - b.n);
  return { temas: data?.temas || {}, fotos };
};
// A record with photos is read once, the first time it's needed.
const loaded = new Map();
const once = (ref, read) => {
  if (!loaded.has(ref.path)) {
    const record = getDoc(ref).then((snap) => read(snap.data() || {}));
    record.catch(() => loaded.delete(ref.path));
    loaded.set(ref.path, record);
  }
  return loaded.get(ref.path);
};
const asUrl = (bytes, type) => (bytes ? URL.createObjectURL(new Blob([bytes.toUint8Array()], { type })) : null);
export const loadFoto = ({ id, secret }) =>
  once(secret ? doc(db, 'lesson_plan_notes', `oral_foto_${id}`) : doc(db, 'oral_practica', `foto_${id}`), ({ type, bytes, ayuda }) => ({ url: asUrl(bytes, type), ayuda }));
const loadMinis = (tema) =>
  once(doc(db, 'oral_practica', `mini_${tema}`), ({ type, fotos = {} }) => Object.fromEntries(Object.entries(fotos).map(([id, bytes]) => [id, asUrl(bytes, type)])));
export const fotoUrl = async (foto, small) => (small && !foto.secret ? (await loadMinis(foto.tema))[foto.id] : (await loadFoto(foto)).url);
export const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// In the exam the teacher shows two photos from different themes and the student picks.
export const examPair = (fotos) => {
  const [first, ...rest] = shuffled(fotos);
  return first ? [first, rest.find((f) => f.tema !== first.tema)].filter(Boolean) : [];
};
// What the teacher asks after the presentation: about the photo, then about its theme.
export const questionsFor = (foto, tema) => [...shuffled(foto.preguntas), ...shuffled(tema?.preguntas || []).slice(0, 4)];

const KIND = 'oral';
const PIECE = 900000;
const recordDoc = (uid, foto) => doc(db, 'conversacion_notes', `${uid}_${foto}__${KIND}`);
const pieceDoc = (uid, foto, tramo, n) => doc(db, 'conversacion_notes', `${uid}_${foto}__${KIND}_${tramo}_${n}`);
const records = async (...conditions) => {
  const snap = await getDocs(query(collection(db, 'conversacion_notes'), where('kind', '==', KIND), ...conditions));
  return snap.docs.map((d) => d.data()).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
};

export const fetchMyRecordings = (uid) => records(where('uid', '==', uid));
export const fetchAllRecordings = () => records();

// The sound goes first: a recording is only listed once all of it is saved.
export const saveRecording = async ({ uid, nombre, foto, examen, clips, previous }) => {
  const tramos = { ...previous?.tramos };
  for (const [tramo, clip] of Object.entries(clips)) {
    const bytes = new Uint8Array(await clip.blob.arrayBuffer());
    const partes = Math.ceil(bytes.length / PIECE);
    for (let n = 0; n < partes; n += 1) {
      await setDoc(pieceDoc(uid, foto, tramo, n), { uid, kind: 'oral_audio', audio: Bytes.fromUint8Array(bytes.slice(n * PIECE, (n + 1) * PIECE)) });
    }
    tramos[tramo] = { segundos: Math.round(clip.seconds), tipo: clip.blob.type, partes };
  }
  const record = { uid, kind: KIND, foto, nombre, examen: Boolean(examen), tramos, submittedAt: new Date().toISOString(), ...(previous?.revision && { revision: previous.revision }) };
  await setDoc(recordDoc(uid, foto), record);
  return record;
};
export const loadSound = async ({ uid, foto, tramos }, tramo) => {
  const { partes, tipo } = tramos[tramo];
  const pieces = await Promise.all(Array.from({ length: partes }, (_, n) => getDoc(pieceDoc(uid, foto, tramo, n))));
  return new Blob(pieces.map((p) => p.data().audio.toUint8Array()), { type: tipo });
};

// --- The teacher's side ---
export const saveReview = async (record, revision) => {
  const next = { ...revision, fecha: new Date().toISOString() };
  await setDoc(recordDoc(record.uid, record.foto), { revision: next }, { mergeFields: ['revision'] });
  return next;
};
export const deleteRecording = async ({ uid, foto, tramos }) => {
  for (const [tramo, { partes }] of Object.entries(tramos)) {
    for (let n = 0; n < partes; n += 1) await deleteDoc(pieceDoc(uid, foto, tramo, n));
  }
  await deleteDoc(recordDoc(uid, foto));
};
// A new recording after the comment is waiting to be heard again.
export const isReviewed = (r) => Boolean(r.revision && r.revision.fecha >= r.submittedAt);

export const oralAssignmentId = (tema) => `oral_${tema}_s4`;
export const assignOral = async (tema, nombre, dia) => {
  await setDoc(
    doc(db, 'conversaciones', oralAssignmentId(tema)),
    {
      titulo: `Habla de una foto: ${nombre}`,
      subtitulo: 'Elige una foto, grábate y entrega tu grabación',
      tag: 'Oral',
      courses: ['s4'],
      dias: dia == null ? [] : [dia],
      externalLink: `/oral?tema=${tema}`,
      oral: { tema },
    },
    { merge: true }
  );
  invalidateCollectionCache('conversaciones');
};

// The IB's 30 points, the way the old grader added them: each criterion is the average of
// its parts (1 to 6), and Lengua counts double.
export const CRITERIOS = [
  { id: 'lengua', nombre: 'Lengua', max: 12 },
  { id: 'mensaje', nombre: 'Mensaje: la foto', max: 6 },
  { id: 'conversacion', nombre: 'Mensaje: la conversación', max: 6 },
  { id: 'interaccion', nombre: 'Interacción', max: 6 },
];
export const aspectsOf = (rubric, criterio, nivel) => rubric[criterio === 'lengua' ? nivel : criterio];
export const pointsFor = ({ id, max }, niveles = {}) => {
  const given = Object.values(niveles[id] || {});
  return given.length ? Math.round((given.reduce((a, b) => a + b, 0) / given.length) * (max / 6)) : null;
};
