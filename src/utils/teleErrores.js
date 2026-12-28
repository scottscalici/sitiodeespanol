import { QUESTION_TYPES, getQuestionPreview } from '../shared/questionTypes';
import { normalizeLegacyPracticeQuestion } from './legacyPracticeQuestion';
import { mistakesIn, sentencesOf } from './practicas';

// What a class got wrong in the day's own work, for its Repaso on the projector. It adds
// students up and never says who: a mistake only shows when at least two of them made it,
// and something they typed only when three typed the same.
const SHARED = 2;
const SAME_WORDS = 3;
const BLANK = '{{blank}}';
const HOLE = '___';

const board = () => {
  const found = new Map();
  return {
    add(uid, key, card, typed) {
      if (!found.has(key)) found.set(key, { key, ...card, uids: new Set(), typed: new Map() });
      const one = found.get(key);
      if (one.uids.has(uid)) return;
      one.uids.add(uid);
      const text = typed?.trim().toLowerCase();
      if (text && text !== '(en blanco)') one.typed.set(text, (one.typed.get(text) || 0) + 1);
    },
    list: (of) =>
      [...found.values()]
        .filter((x) => x.uids.size >= SHARED)
        .map(({ uids, typed, ...card }) => {
          const [text, times] = [...typed].sort((a, b) => b[1] - a[1])[0] || [];
          return { ...card, count: uids.size, of, typed: times >= SAME_WORDS ? text : '' };
        })
        .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key)),
  };
};

// The verbs missed on the first try. The draft is saved while a student works, so this can
// be used before everybody finishes.
const warmupErrors = (students, warmups) => {
  const all = board();
  let done = 0;
  students.forEach(({ uid, progress }) => {
    const saved = warmups.map((w) => progress?.warmups_draft?.[w.id]?.firstAttemptErrors || progress?.warmups?.[w.id]?.errors).filter(Array.isArray);
    if (saved.length) done += 1;
    saved.flat().forEach((e) => e.verb && all.add(uid, `${e.verb}|${e.tense}|${e.subject}`, { front: e.verb, hint: e.subject, tense: e.tense, back: (e.expected || '').split(/[/|;,]/)[0].trim() }, e.studentInput));
  });
  return { done, list: all.list(done) };
};

// How a practice question looks with its right answer.
const solved = (q) => {
  if (q.type === 'true_false') return q.answer === true || q.answer === 'true' ? 'Verdadero' : 'Falso';
  if (typeof q.answer === 'string') return q.answer;
  return q.explanation || '';
};

// Each sentence of a text with blanks, as it was asked -> with its answers in.
const sentences = (q) => {
  let i = 0;
  const answer = () => String([q.answers?.[i++]].flat()[0] ?? '').split('/')[0].trim();
  return new Map(sentencesOf(q.text).map((s) => [s.replaceAll(BLANK, HOLE), s.replaceAll(BLANK, answer)]));
};

const practiceErrors = (students, cards, course, dia) => {
  const all = board();
  let done = 0;
  students.forEach(({ uid, progress }) => {
    let worked = false;
    cards.forEach((card) => {
      const turns = (card.assignments || []).filter((a) => a.course === course && Number(a.dia) === dia).map((a) => `${card.id}__${a.id}`);
      const states = [card.id, ...turns].map((key) => progress?.practiceCards?.[key]?.inProgress?.questionStates).find(Boolean);
      if (!states) return;
      worked = true;
      mistakesIn(card.questions || [], states).forEach((m) => {
        const q = normalizeLegacyPracticeQuestion(card.questions[m.index]);
        if (!QUESTION_TYPES[q.type]) return;
        const key = `${card.id}|${m.index}`;
        if (m.pairs) {
          m.pairs.filter((p) => p.left).forEach((p) => all.add(uid, `${key}|${p.left}`, { front: p.left, hint: '', back: q.pairs.find((x) => (x.left?.text || x.left?.value) === p.left)?.right?.text || '' }));
        } else if (q.type === 'text_cloze') {
          const right = sentences(q);
          (m.lines || []).map((parts) => parts.map((p) => p.text ?? HOLE).join('')).forEach((front) => all.add(uid, `${key}|${front}`, { front, hint: '', back: right.get(front) || '' }));
        } else {
          all.add(uid, key, { front: getQuestionPreview(q), hint: '', back: solved(q) }, q.type === 'write' ? m.given : '');
        }
      });
    });
    if (worked) done += 1;
  });
  return { done, list: all.list(done) };
};

// Words missed in a Ruta or a practice circle on that same date.
const wordErrors = (students, date) => {
  const all = board();
  students.forEach(({ uid, missedWords }) => (missedWords || []).filter((m) => m.d === date && !m.t && m.en && m.w).forEach((m) => all.add(uid, m.w, { front: m.en, hint: '', back: m.w })));
  return { done: 0, list: all.list(0) };
};

export const erroresOf = (students, view, session) =>
  [
    { id: 'verbos', label: 'Calentamiento', ...warmupErrors(students, view.calentamiento.verbs) },
    { id: 'practica', label: 'Práctica', ...practiceErrors(students, view.practica, session.course, session.dia) },
    { id: 'palabras', label: 'Vocabulario', ...wordErrors(students, session.date) },
  ];
