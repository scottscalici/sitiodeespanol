import { deleteField, doc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { getCachedDoc, invalidateCollectionCache, invalidateDocCache } from './firestoreCache';
import { getAllowedTextbooks, getCanonicalTextbookName, TEXTBOOK_ORDER } from './textbookAccess';

// Tabú where the students make the clues: each vocabulary word with a sentence starter,
// four helper words and what not to say.
//   tabu_sets/{bundle id}: { textbook, chapter, cards: { [wordId]: { n, palabra, traduccion,
//     sec: ['3.1'], inicio, ayudas: [{ es, en }] x4, no: [] } } }
//   config/tabu: { sets: [{ id, textbook, chapter, sections: [{ id, n }] }], open: { [id]: true },
//     ayudaS4: false hides the seniors' "Ver ayuda" }
// A conversation with `tabu: { set, section }` is one of these assigned to a day.
// The "referencias" sections (set phrases for emails and presentations) are left off every
// list because they can't be guessed word for word. Their cards stay saved.
const isReference = (section) => /referencias$/.test(section);
export const fetchTabuIndex = async () => {
  const index = (await getCachedDoc('config', 'tabu')) || { sets: [], open: {} };
  return { ...index, sets: (index.sets || []).map((s) => ({ ...s, sections: s.sections.filter((x) => !isReference(x.id)) })) };
};
export const fetchTabuSet = (id) => getCachedDoc('tabu_sets', id);

export const sectionName = (section) => (section === 'mas' ? 'Más palabras' : isReference(section) ? `Vocabulario ${section.split('.')[0]}, referencias` : `Vocabulario ${section}`);
export const wordCount = (n) => `${n} ${n === 1 ? 'palabra' : 'palabras'}`;
export const tabuHref = (setId, section) => `/tabu/${setId}/${section}`;

export const cardsOf = (set, section) =>
  Object.entries(set?.cards || {})
    .map(([id, card]) => ({ id, ...card }))
    .filter((c) => c.palabra && [c.sec || []].flat().includes(section))
    .sort((a, b) => (a.n ?? 9999) - (b.n ?? 9999) || a.palabra.localeCompare(b.palabra));

const byBook = (a, b) =>
  TEXTBOOK_ORDER.indexOf(getCanonicalTextbookName(a.textbook)) - TEXTBOOK_ORDER.indexOf(getCanonicalTextbookName(b.textbook)) ||
  (Number(a.chapter) || 99) - (Number(b.chapter) || 99);
export const sortSets = (sets = []) => [...sets].sort(byBook);

// The class that studies a book.
export const courseOfBook = (textbook) => (/^(Descubre 3|Reporteros 4)$/.test(getCanonicalTextbookName(textbook)) ? 's4' : 's2');

// What a class can open on its own: the chapters the teacher turned on, its own book first.
export const openSets = (index, course) => {
  const books = getAllowedTextbooks(course);
  return sortSets(index?.sets)
    .filter((s) => index.open?.[s.id] && books.includes(getCanonicalTextbookName(s.textbook)))
    .sort((a, b) => books.indexOf(getCanonicalTextbookName(b.textbook)) - books.indexOf(getCanonicalTextbookName(a.textbook)) || (Number(a.chapter) || 99) - (Number(b.chapter) || 99));
};

// Sophomores always get the help. Seniors practice for their oral quizzes with the word
// alone, and can ask for it unless the teacher hid the button.
export const helpFor = (course, index) => (course !== 's4' ? 'always' : index?.ayudaS4 === false ? 'never' : 'button');

export const isAssigned = (conversation, setId, section) => conversation.tabu?.set === setId && conversation.tabu?.section === section;
export const assignmentId = (setId, section, course) => `tabu_${setId}_${section}_${course}`;
export const assignTabu = async (setId, section, course, dia) => {
  await setDoc(
    doc(db, 'conversaciones', assignmentId(setId, section, course)),
    {
      titulo: `Tabú: ${sectionName(section)}`,
      subtitulo: 'Describe la palabra sin decirla',
      tag: 'Tabú',
      courses: [course],
      dias: dia == null ? [] : [dia],
      rubrica: true,
      tabu: { set: setId, section },
    },
    { merge: true }
  );
  invalidateCollectionCache('conversaciones');
};

export const saveTabuCard = async (setId, wordId, card) => {
  await setDoc(doc(db, 'tabu_sets', setId), { cards: { [wordId]: card || deleteField() } }, { merge: true });
  invalidateDocCache('tabu_sets', setId);
};
export const saveTabuSettings = async (change) => {
  await setDoc(doc(db, 'config', 'tabu'), change, { merge: true });
  invalidateDocCache('config', 'tabu');
};

export const shuffled = (list) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};
