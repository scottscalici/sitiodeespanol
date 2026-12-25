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
const labelsOf = (q, verbs) => {
  const labels = Object.entries(tensePatterns(verbs[q.palabra] || {}, q.tense)).filter(([, who]) => who.includes(q.rawSubject)).map(([id]) => id);
  // Some forms have no label of their own (pedid); -ar, -er or -ir says it.
  return labels.length ? labels : [`-${q.palabra.replace(/se$/, '').slice(-2)}`];
};
const apart = (a, b) => a.filter((x) => !b.includes(x)).length + b.filter((x) => !a.includes(x)).length;
const words = (s) => s.split(',')[0].replace(/\([^)]*\)/g, '').trim().split(/\s+/);
const wordKind = (s) => {
  const parts = words(s);
  if (/^(el|la|los|las|el\/la|un|una)$/i.test(parts[0])) return 'noun';
  if (/[aeií]r(se)?$/i.test(parts[0])) return 'verb';
  return parts.length > 1 ? 'phrase' : 'word';
};

// Never borrowed: said only of things or events ("tú ocurres" makes no sense),
// or odd as a question on their own ("trip!", "let's treat!").
const NOT_BORROWED = /^(tropezar|tratar|suceder|ocurrir|acontecer|haber|llover|nevar|amanecer|anochecer|atardecer)$/;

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
  const block = { tense: q.tense, count: 999, specificVerb: 'any', bonus: q.bonus };
  const ask = (allowedVerbs, targetSubject, extra) =>
    generateVerbQuestions([{ ...block, allowedVerbs, targetSubject }], source.masterVerbsMap, { withoutReplacement: true }).map((c) => ({
      q: { ...c, allowedVerbs: q.allowedVerbs },
      cost:
        extra(c) +
        (c.rawSubject === q.rawSubject ? 0 : 3) +
        apart(labels, labelsOf(c, verbs)) * 12 +
        Math.abs(verbFreq(verbs[c.palabra]) - verbFreq(verbs[q.palabra])) * 2,
    }));
  const own = people.flatMap((person) => ask(q.allowedVerbs || [], person, () => 0));
  if (q.bonus) return own; // extra credit asks for the very verbs in its group
  // The group is often short of a kind (one -car verb, say), so the rest of the
  // library helps out, but only with verbs that change the very same way. One
  // that is in some other group is more likely to be known.
  const inGroups = new Set(Object.values(source.verbGroupsById).flatMap((g) => g.verbIds || []));
  const library = Object.entries(source.masterVerbsMap).filter(
    ([id, v]) =>
      !(q.allowedVerbs || []).includes(id) &&
      !/[\s(]/.test(v.palabra) &&
      !NOT_BORROWED.test(v.palabra) &&
      v.tenses?.[q.tense]?.[q.rawSubject]?.target &&
      apart(labels, labelsOf({ ...q, palabra: v.palabra }, verbs)) === 0
  );
  const borrowed = ask(library.map(([id]) => id), q.rawSubject, (c) => (inGroups.has(c.palabra) ? 2 : 4) + (verbFreq(verbs[c.palabra]) - 1) * 3);
  return [...own, ...borrowed];
};

const byName = (source) => Object.fromEntries(Object.values(source.masterVerbsMap).map((v) => [v.palabra, v]));

// One question to put in place of `q`: the same kind, and not already in
// `avoid`. Picks among the closest ones, so asking again gives another.
export const similarQuestion = (q, config, source, textbook, avoid) => {
  const keys = new Set(avoid.map(examQuestionKey));
  const taken = new Set(avoid.filter((x) => !x.type).map(verbKey));
  const open = candidatesFor(q, config, source, textbook, byName(source))
    .filter((c) => !keys.has(examQuestionKey(c.q)))
    .map((c) => ({ ...c, cost: c.cost + (!c.q.type && taken.has(verbKey(c.q)) ? SAME_WORD : 0) }));
  const lowest = Math.min(...open.map((c) => c.cost));
  const near = open.filter((c) => c.cost <= lowest + 2);
  return near.length ? near[Math.floor(Math.random() * near.length)].q : null;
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
  const verbs = byName(source);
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
