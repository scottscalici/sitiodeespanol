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
// The HL oral is about a passage from a book instead. Practice ones, for the HL students:
//     oral_practica/pasajes: { pasajes: { [id]: { obra, n, titulo, texto, preguntas: [text], pdf } } }
//     lesson_plan_notes/oral_pasajes: { pasajes: { [id]: { respuestas: [text], ingles } } }, teacher only
// A passage has `texto`, and everything else (recordings, comments) works like a photo's.
// Recordings are in conversacion_notes, which only the student and the teacher can read
// (files in Storage are public). A document holds under 1 MB, so the sound is apart, in
// pieces, and nothing that lists recordings downloads it:
//   {uid}_{foto}__oral: { uid, kind: 'oral', foto, nombre, examen, submittedAt,
//     tramos: { presentacion|preguntas|tema: { segundos, tipo, partes, tema? } }, revision }
//   {uid}_{foto}__oral_{tramo}_{n}: { uid, kind: 'oral_audio', audio }
export const TEMA_IDS = ['identidades', 'experiencias', 'ingenio', 'organizacion', 'planeta'];
export const TRAMOS = [
  { id: 'presentacion', nombre: 'Presentación', min: 3 * 60, max: 4 * 60 },
  { id: 'preguntas', nombre: 'Interacción 1', min: 4 * 60, max: 5 * 60 },
  { id: 'tema', nombre: 'Interacción 2', min: 5 * 60, max: 6 * 60 }, // only in the practice exam: a new theme
];
export const maxSeconds = (tramo) => TRAMOS.find((t) => t.id === tramo).max;
export const PREPARACION = 15 * 60;
export const PREPARACION_PASAJE = 20 * 60;
export const OBRAS = { marina: 'Marina', comoagua: 'Como agua para chocolate' };
export const isPasaje = (id) => /^(marina|comoagua)-practica-\d+$/.test(id || '');
export const pasajeName = (p) => `${OBRAS[p.obra]}, práctica ${p.n}`;

export const fetchOral = async (secret = false) => {
  const data = secret ? (await getDoc(doc(db, 'lesson_plan_notes', 'oral_fotos'))).data() : await getCachedDoc('oral_practica', '_bundle');
  const fotos = Object.entries(data?.fotos || {}).map(([id, f]) => ({ id, ...f, secret })).sort((a, b) => a.n - b.n);
  return { temas: data?.temas || {}, fotos };
};
export const fetchPasajes = async () => {
  const { pasajes = {} } = (await getCachedDoc('oral_practica', 'pasajes')) || {};
  return Object.entries(pasajes).map(([id, p]) => ({ id, ...p, preguntas: p.preguntas.map((q) => ({ p: q })) })).sort((a, b) => b.obra.localeCompare(a.obra) || a.n - b.n);
};
export const fetchPasajeKey = async (id) => (await getCachedDoc('lesson_plan_notes', 'oral_pasajes'))?.pasajes?.[id] || null;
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

// In the exam the teacher shows two photos from different themes, or a passage from each
// book, and the student picks.
export const examPair = (items) => {
  const [first, ...rest] = shuffled(items);
  return first ? [first, rest.find((f) => (f.texto ? f.obra !== first.obra : f.tema !== first.tema))].filter(Boolean) : [];
};
// What the teacher asks after the presentation: about the photo, then about its theme. A
// passage's questions follow its text, so they stay in order.
export const questionsFor = (foto, tema) => (foto.texto ? foto.preguntas : [...shuffled(foto.preguntas), ...shuffled(tema?.preguntas || []).slice(0, 4)]);

// The second conversation: in SL about any theme but the photo's, in HL about any of the five.
export const newTheme = (temas, foto) => shuffled(TEMA_IDS.filter((t) => t !== foto.tema && temas[t]?.preguntas?.length))[0];
export const themeQuestions = (tema) => shuffled(tema?.preguntas || []);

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
    tramos[tramo] = { segundos: Math.round(clip.seconds), tipo: clip.blob.type, partes, ...(clip.tema && { tema: clip.tema }) };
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

// The exact photos and passages of one class day, saved as that day's conversation. `plan` is
// one of these documents when it's being changed.
export const planPicks = (plan) => ({ fotos: plan?.oral?.fotos || [], pasajes: plan?.oral?.pasajes || [] });
export const isPlan = (c) => Boolean(c?.oral?.fotos);
export const savePlan = async ({ id = `oral_plan_${Date.now()}_s4`, dia, fotos, pasajes }) => {
  const what = [fotos.length && (fotos.length === 1 ? 'una foto' : 'fotos'), pasajes.length && (pasajes.length === 1 ? 'un pasaje' : 'pasajes')].filter(Boolean).join(' y ');
  const plan = {
    titulo: `Oral del IB, día ${dia}`,
    subtitulo: `Habla de ${what} y entrega tu grabación`,
    tag: 'Oral',
    courses: ['s4'],
    dias: [dia],
    externalLink: `/oral?plan=${id}`,
    oral: { fotos, pasajes },
  };
  await setDoc(doc(db, 'conversaciones', id), plan, { mergeFields: Object.keys(plan) });
  invalidateCollectionCache('conversaciones');
  return { id, ...plan };
};
export const deletePlan = async (id) => {
  await deleteDoc(doc(db, 'conversaciones', id));
  invalidateCollectionCache('conversaciones');
};

// The IB's 30 points, the way the old grader added them: each criterion is the average of
// its parts (1 to 6), and Lengua counts double.
export const CRITERIOS = [
  { id: 'lengua', nombre: 'Lengua', max: 12 },
  { id: 'mensaje', nombre: 'Mensaje: la foto', max: 6 }, // the passage, in HL
  { id: 'conversacion', nombre: 'Mensaje: la conversación', max: 6 },
  { id: 'interaccion', nombre: 'Interacción', max: 6 },
];
export const criteriosFor = (id) => (isPasaje(id) ? CRITERIOS.map((c) => (c.id === 'mensaje' ? { ...c, nombre: 'Mensaje: el pasaje' } : c)) : CRITERIOS);
export const aspectsOf = (rubric, criterio, nivel, id) => rubric[criterio === 'lengua' ? nivel : criterio === 'mensaje' && isPasaje(id) ? 'mensajePasaje' : criterio];
export const pointsFor = ({ id, max }, niveles = {}) => {
  const given = Object.values(niveles[id] || {});
  return given.length ? Math.round((given.reduce((a, b) => a + b, 0) / given.length) * (max / 6)) : null;
};
