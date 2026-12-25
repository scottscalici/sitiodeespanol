import { generateVerbQuestions } from './verbQuestionGenerator';
import { generateSentenceRecallQuestions } from './reassessmentSentenceGenerator';
import { generateVocabRecallQuestions } from './reassessmentVocabGenerator';
import { getAllowedTextbooks } from './textbookAccess';

// What makes two exam questions "the same one".
export const examQuestionKey = (q) => {
  if (q.type === 'sentence_recall') return `sentence:${q.sentenceId}`;
  if (q.type === 'vocab_recall') return `vocab:${q.vocabId}`;
  return `verb:${q.palabra}:${q.tense}:${q.rawSubject}`;
};

export const examQuestionCount = (config) =>
  [...(config.groups || []), ...(config.sentenceBlocks || []), ...(config.vocabBlocks || [])].reduce(
    (sum, row) => sum + (Number(row.count) || 0),
    0
  );

// The order a student gets: mixed, with the extra credit always last.
export const shuffleExam = (questions) => {
  const mixed = [...questions].sort(() => Math.random() - 0.5);
  return [...mixed.filter((q) => !q.bonus), ...mixed.filter((q) => q.bonus)];
};

// "8 preguntas + 2 extra"
export const countLabel = (rows, size = () => 1) => {
  const add = (list) => list.reduce((sum, r) => sum + (Number(size(r)) || 0), 0);
  const extra = add(rows.filter((r) => r.bonus));
  return `${add(rows.filter((r) => !r.bonus))} preguntas${extra ? ` + ${extra} extra` : ''}`;
};

// Words marked "not evaluated" stay out, and so do grammar notes and sentence
// starters saved as vocabulary ("expresiones + subjuntivo", "desplazarse de...
// a..."): nobody could type those back.
export const isAskable = (word) =>
  word.metadata?.evaluacion !== false && !/\.\.\.|…|\+/.test((word.palabra || '').replace(/\([^)]*\)/g, ''));

// Draws one set of questions from a reassessment_configs doc. The exam, the
// retake and the teacher's page all draw through here.
//   source = { verbGroupsById, masterVerbsMap, sentenceBank, vocabulary }
//   textbook = the practice circle's own book. Every book has a "3.4", so
//   without it a Reporteros exam also draws words from the Descubre books.
export const drawExamQuestions = (config, { verbGroupsById, masterVerbsMap, sentenceBank, vocabulary }, textbook) => {
  const verbBlocks = (config.groups || []).map((row) => ({
    label: verbGroupsById[row.groupId]?.name || row.groupId,
    tense: row.tense,
    allowedVerbs: verbGroupsById[row.groupId]?.verbIds || [],
    count: Number(row.count) || 0,
    specificVerb: 'any',
    targetSubject: row.targetSubject || 'any',
    bonus: row.bonus,
  }));
  const sentenceBlocks = (config.sentenceBlocks || []).map((row) => ({ label: row.tag, tag: row.tag, count: Number(row.count) || 0 }));
  // Only used when the circle has no book of its own.
  const allowedTextbooks = getAllowedTextbooks(config.course);
  const vocabBlocks = (config.vocabBlocks || []).map((row) => ({
    label: row.section,
    section: row.section,
    count: Number(row.count) || 0,
    textbook: textbook || row.textbook || null,
    allowedTextbooks,
  }));
  const once = { withoutReplacement: true };
  return [
    ...generateVerbQuestions(verbBlocks, masterVerbsMap, once),
    ...generateSentenceRecallQuestions(sentenceBlocks, sentenceBank, once),
    ...generateVocabRecallQuestions(vocabBlocks, vocabulary.filter(isAskable), once),
  ];
};

// A set good enough to save as THE exam: no question twice, and no English word
// that two of the answers share (nobody could tell which one is meant). Two
// verb groups can hold the same verb, so a draw can come up short; keep the
// fullest of a few.
export const drawExamSet = (config, source, textbook) => {
  const wanted = examQuestionCount(config);
  let best = [];
  for (let i = 0; i < 12 && best.length < wanted; i++) {
    const seen = new Set();
    const set = drawExamQuestions(config, source, textbook).filter((q) => {
      const keys = [examQuestionKey(q)];
      if (q.type === 'vocab_recall') keys.push(`english:${q.prompt.trim().toLowerCase()}`);
      if (keys.some((k) => seen.has(k))) return false;
      keys.forEach((k) => seen.add(k));
      return true;
    });
    if (set.length > best.length) best = set;
  }
  return best;
};
