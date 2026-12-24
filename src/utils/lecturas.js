import { collection, doc, getCountFromServer, getDocs, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { getCachedDoc, invalidateDocCache } from './firestoreCache';

// The library's catalog. There are hundreds of readings, one document each, so a
// student never reads the collection: `config/lecturas_index` is one document with
// every title in it, rebuilt by the teacher's browser (see refreshIndex).

export const SHELVES = [
  { id: 'musica', name: 'Música' },
  { id: 'arte', name: 'Arte, cine y moda' },
  { id: 'comida', name: 'Comida' },
  { id: 'fiestas', name: 'Fiestas y tradiciones' },
  { id: 'deportes', name: 'Deportes' },
  { id: 'lugares', name: 'Países y ciudades' },
  { id: 'naturaleza', name: 'Naturaleza y animales' },
  { id: 'historia', name: 'Historia y líderes' },
  { id: 'libros', name: 'Libros y autores' },
  { id: 'vida', name: 'Vida y sociedad' },
  { id: 'otras', name: 'Más lecturas' },
];
export const COUNTRIES = {
  AR: 'Argentina', BO: 'Bolivia', CL: 'Chile', CO: 'Colombia', CR: 'Costa Rica', CU: 'Cuba', DO: 'Rep. Dominicana', EC: 'Ecuador',
  SV: 'El Salvador', ES: 'España', US: 'Estados Unidos', GT: 'Guatemala', GQ: 'Guinea Ecuatorial', HN: 'Honduras', MX: 'México', NI: 'Nicaragua',
  PA: 'Panamá', PY: 'Paraguay', PE: 'Perú', PR: 'Puerto Rico', UY: 'Uruguay', VE: 'Venezuela', XX: 'Varios países',
};

export const plain = (text) => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

// One entry per topic, with the document of each level: { t: title, s: shelf,
// p: country, l: { 2: id, 3: id } }. The shelf and country come from the reading's
// own `tema` and `pais`, or from the list the first 378 were sorted with.
export const buildIndex = (lecturas, temas) => {
  const sorted = {};
  Object.entries(temas).forEach(([shelf, countries]) => Object.entries(countries).forEach(([p, slugs]) => slugs.forEach((slug) => (sorted[slug] = [shelf, p]))));
  const topics = new Map();
  const ib = [];
  lecturas.forEach((d) => {
    const title = String(d.subtitulo || d.titulo || 'Lectura').trim();
    if (d.type !== 'cultural') {
      const test = String(d.test_id || '');
      ib.push({ id: d.id, t: title.replace(/^Texto\s+\w+\s*[—–-]\s*/i, ''), x: String(d.text_id || 'A'), m: test || 'Otros textos' });
      return;
    }
    const slug = d.id.match(/^(.*)-level-\d$/)?.[1];
    const key = slug || plain(title);
    const level = String(d.text_id || '').match(/\d/)?.[0] || '2';
    const topic = topics.get(key) || { t: title, l: {} };
    const [shelf, country] = sorted[slug] || [];
    topic.s = d.tema || topic.s || shelf || 'otras';
    topic.p = d.pais || topic.p || country || 'XX';
    topic.l[level] = d.id;
    topics.set(key, topic);
  });
  const list = [...topics.values()].sort((a, b) => a.t.localeCompare(b.t, 'es'));
  // Two different readings with the same title: the second one says so.
  const times = {};
  list.forEach((topic) => {
    times[topic.t] = (times[topic.t] || 0) + 1;
    if (times[topic.t] > 1) topic.t = `${topic.t} (${times[topic.t]})`;
  });
  ib.sort((a, b) => a.m.localeCompare(b.m, 'es', { numeric: true }) || a.x.localeCompare(b.x));
  return { topics: list, ib, count: lecturas.length };
};

export const fetchIndex = () => getCachedDoc('config', 'lecturas_index');

export const saveIndex = async (lecturas) => {
  const { default: temas } = await import('../data/lecturasTemas.json');
  const index = buildIndex(lecturas, temas);
  // Which exams students see (`ibOpen`) is kept as it was.
  await setDoc(doc(db, 'config', 'lecturas_index'), { ...index, updatedAt: new Date().toISOString() }, { merge: true });
  invalidateDocCache('config', 'lecturas_index');
  return index;
};

// Only for the teacher: reads every reading and saves the catalog again, if there are
// more or fewer than it knows about.
export const refreshIndex = async (index, { force = false } = {}) => {
  if (!force && index) {
    const now = await getCountFromServer(collection(db, 'lecturas'));
    if (now.data().count === index.count) return index;
  }
  const all = await getDocs(collection(db, 'lecturas'));
  return { ibOpen: index?.ibOpen, ...(await saveIndex(all.docs.map((d) => ({ ...d.data(), id: d.id })))) };
};

export const saveIbOpen = async (ibOpen) => {
  await setDoc(doc(db, 'config', 'lecturas_index'), { ibOpen }, { merge: true });
  invalidateDocCache('config', 'lecturas_index');
};

// The readings the lesson plan mentions, by id, without reading the other hundreds.
export const fetchAssignedLecturas = async (master) => {
  const ids = [...new Set(['s2', 's4', 'ib'].flatMap((course) => Object.values(master?.[course] || {}).flat()))];
  const docs = await Promise.all(ids.map((id) => getCachedDoc('lecturas', id)));
  return Object.fromEntries(ids.map((id, i) => [id, docs[i] && { ...docs[i], id }]).filter(([, d]) => d));
};
