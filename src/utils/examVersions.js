import { generateVerbQuestions } from './verbQuestionGenerator';
import { generateSentenceRecallQuestions } from './reassessmentSentenceGenerator';
import { generateVocabRecallQuestions } from './reassessmentVocabGenerator';
import { getAllowedTextbooks } from './textbookAccess';
import { drawExamSet, examQuestionKey, isAskable } from './examQuestions';
import { tensePatterns, verbFreq } from './verbPatterns';
import { VERB_SUBJECTS } from './verbTenses';

// Every written exam has two versions, because the A-day and B-day classes take
// it on different days: A for A-day classes, B for B-day ones. Somebody who
// takes it late gets the other one, since their own class already saw theirs.
// Both live on the reassessment_configs doc.
export const VERSIONS = ['A', 'B'];
export const VERSION_FIELD = { A: 'curatedQuestions', B: 'curatedQuestionsB' };
export const otherVersion = (version) => (version === 'A' ? 'B' : 'A');
export const versionFor = (section, { late = false } = {}) => {
  const own = /B$/i.test((section || '').trim()) ? 'B' : 'A';
  return late ? otherVersion(own) : own;
};

// The questions of one version; the other one's when it has none yet.
export const examVersion = (config, version) => {
  const pick = config?.[VERSION_FIELD[version]]?.length ? version : otherVersion(version);
  const questions = config?.[VERSION_FIELD[pick]] || [];
  return { version: questions.length ? pick : null, questions };
};

export const repeatedQuestions = (one, two) => {
  const keys = new Set((one || []).map(examQuestionKey));
  return (two || []).filter((q) => keys.has(examQuestionKey(q)));
};

// What a repeat costs next to a difference in level: a repeated question is the
// last resort, and the same verb in another person comes just before it.
const SAME_QUESTION = 1000;
const SAME_WORD = 100;

const verbKey = (q) => `${q.tense}:${q.palabra}`;
const labelsOf = (q, verbs) =>
  Object.entries(tensePatterns(verbs[q.palabra] || {}, q.tense)).filter(([, who]) => who.includes(q.rawSubject)).map(([id]) => id);
const apart = (a, b) => a.filter((x) => !b.includes(x)).length + b.filter((x) => !a.includes(x)).length;
const words = (s) => s.split(',')[0].replace(/\([^)]*\)/g, '').trim().split(/\s+/);
const wordKind = (s) => {
  const parts = words(s);
  if (/^(el|la|los|las|el\/la|un|una)$/i.test(parts[0])) return 'noun';
  if (/[aeií]r(se)?$/i.test(parts[0])) return 'verb';
  return parts.length > 1 ? 'phrase' : 'word';
};

// Questions that could stand in for `q`, each with how different it is in level.
const candidatesFor = (q, config, source, textbook, verbs) => {
  if (q.type === 'vocab_recall') {
    const block = { label: q.topic, section: q.topic, count: 999, textbook, allowedTextbooks: getAllowedTextbooks(config.course) };
    return generateVocabRecallQuestions([block], source.vocabulary.filter(isAskable)).map((c) => ({
      q: c,
      cost:
        (wordKind(c.forma) === wordKind(q.forma) ? 0 : 6) +
        Math.abs(words(c.forma).length - words(q.forma).length) * 2 +
        Math.abs(words(c.forma).join('').length - words(q.forma).join('').length) * 0.3,
    }));
  }
  if (q.type === 'sentence_recall') {
    return generateSentenceRecallQuestions([{ label: q.topic, tag: q.topic, count: 999 }], source.sentenceBank).map((c) => ({
      q: c,
      cost:
        (c.forma.slice(-2) === q.forma.slice(-2) ? 0 : 6) +
        (c.infinitive.slice(-2) === q.infinitive.slice(-2) ? 0 : 1) +
        Math.abs(c.subject.length - q.subject.length) * 0.03,
    }));
  }
  // Another person only when the exam doesn't ask for one in particular.
  const row = (config.groups || []).find(
    (r) => r.tense === q.tense && !!r.bonus === !!q.bonus && String(source.verbGroupsById[r.groupId]?.verbIds) === String(q.allowedVerbs)
  );
  const anyone = (row?.targetSubject || 'any') === 'any';
  const people = anyone ? VERB_SUBJECTS.map((s) => s.id).filter((s) => s !== 'vosotros' || q.rawSubject === s) : [q.rawSubject];
  const labels = labelsOf(q, verbs);
  const block = { tense: q.tense, allowedVerbs: q.allowedVerbs, count: 999, specificVerb: 'any', bonus: q.bonus };
  return people.flatMap((targetSubject) =>
    generateVerbQuestions([{ ...block, targetSubject }], source.masterVerbsMap, { withoutReplacement: true }).map((c) => ({
      q: c,
      cost:
        (c.rawSubject === q.rawSubject ? 0 : 3) +
        apart(labels, labelsOf(c, verbs)) * 4 +
        Math.abs(verbFreq(verbs[c.palabra]) - verbFreq(verbs[q.palabra])) * 2,
    }))
  );
};

const pairUp = (set, options) => {
  const used = { questions: new Set(), words: new Set(), prompts: new Set() };
  const wordOf = (q) => (q.type === 'sentence_recall' ? `s:${q.infinitive}` : q.type ? null : verbKey(q));
  const inFirst = { questions: new Set(set.map(examQuestionKey)), words: new Set(set.map(wordOf).filter(Boolean)) };
  // The questions with the fewest new choices pick first.
  const fresh = options.map((list) => list.filter((c) => !inFirst.words.has(wordOf(c.q)) && !inFirst.questions.has(examQuestionKey(c.q))).length);
  const order = set.map((_, i) => i).sort((a, b) => fresh[a] - fresh[b] || Math.random() - 0.5);
  const twins = [];
  let total = 0;
  order.forEach((i) => {
    let best = null;
    options[i].forEach(({ q, cost }) => {
      const key = examQuestionKey(q);
      const prompt = q.type === 'vocab_recall' && q.prompt.trim().toLowerCase();
      if (used.questions.has(key) || (prompt && used.prompts.has(prompt))) return;
      const word = wordOf(q);
      const price =
        cost + Math.random() * 1.5 + (inFirst.questions.has(key) ? SAME_QUESTION : 0) + (inFirst.words.has(word) ? SAME_WORD : 0) + (used.words.has(word) ? SAME_WORD : 0);
      if (!best || price < best.price) best = { q, price, key, word, prompt };
    });
    if (!best) return;
    used.questions.add(best.key);
    if (best.word) used.words.add(best.word);
    if (best.prompt) used.prompts.add(best.prompt);
    twins[i] = best.q;
    total += best.price;
  });
  return { questions: twins.filter(Boolean), total };
};

// The other version of a saved set: for every question, a new one of the same
// kind and about the same level (same tense, person and spelling change; a noun
// for a noun). Repeats a question only when there is nothing else to ask.
export const drawTwinSet = (config, set, source, textbook) => {
  const verbs = Object.fromEntries(Object.values(source.masterVerbsMap).map((v) => [v.palabra, v]));
  const options = set.map((q) => candidatesFor(q, config, source, textbook, verbs));
  let best = null;
  for (let i = 0; i < 12; i++) {
    const pair = pairUp(set, options);
    if (!best || pair.questions.length > best.questions.length || (pair.questions.length === best.questions.length && pair.total < best.total)) best = pair;
  }
  return best.questions;
};

// The fields that give an exam both versions. Never replaces a saved one.
export const missingVersions = (config, source, textbook) => {
  const savedA = config.curatedQuestions?.length ? config.curatedQuestions : null;
  if (savedA && config.curatedQuestionsB?.length) return {};
  const a = savedA || drawExamSet(config, source, textbook);
  if (!a.length) return {};
  return {
    ...(savedA ? {} : { curatedQuestions: a }),
    ...(config.curatedQuestionsB?.length ? {} : { curatedQuestionsB: drawTwinSet(config, a, source, textbook) }),
    curatedQuestionsSavedAt: new Date().toISOString(),
  };
};
