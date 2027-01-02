import { getCanonicalTextbookName } from './textbookAccess';

// Reporteros calls its chapters "Unidad"; every other textbook (Descubre,
// etc.) calls them "Lección" — keyed off the textbook name itself, not the
// course code, so it stays right even if a course ever mixes textbooks.
export const getVocabUnitWord = (textbook) => (/reporteros/i.test(textbook || '') ? 'Unidad' : 'Lección');

// "descubre_2_ch4" -> "Descubre 2, Lección 4"
export const chapterOf = (id) => {
  const [, book, number] = id.match(/^(.*)_ch(.+)$/) || [null, id, ''];
  const name = getCanonicalTextbookName(book.replace(/_/g, ' '));
  return { id, book: name, label: `${getVocabUnitWord(name)} ${number}` };
};
