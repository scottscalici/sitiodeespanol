import { QUESTION_TYPES, getQuestionPreview } from '../shared/questionTypes';
import { normalizeLegacyPracticeQuestion } from './legacyPracticeQuestion';
import { buildWarmupBreakdown, expandCardOccurrences, weightedAverageFromBreakdown } from './warmupBreakdown';

export const practiceWeight = (card) => card.gradeWeight || 1;
export const practiceHref = (card, assignmentId) => `/practica/tarjeta/${card}${assignmentId ? `?assignment=${assignmentId}` : ''}`;

const BLANK = '{{blank}}';
export const sentencesOf = (text = '') => text.replace(/([^\d\s][.!?…]+["»)]*)\s+/g, '$1\n').split('\n');

// Sentences with the student's own answers in the blanks, only those with a mistake.
const filledIn = (sentences, given, right) => {
  let i = 0;
  return sentences
    .map((s) =>
      s.split(BLANK).flatMap((text, n) => {
        if (n === 0) return [{ text }];
        const blank = { given: given[i] || '', ok: right[i] };
        i += 1;
        return [blank, { text }];
      })
    )
    .filter((parts) => parts.some((p) => p.ok === false));
};

const givenTo = (q, state) => {
  if (q.type === 'multiple_choice') return q.options?.[state?.selectedIdx] || '';
  if (q.type === 'true_false') return state?.selected === undefined || state?.selected === null ? '' : state.selected ? 'Verdadero' : 'Falso';
  if (['write', 'listen', 'progressive_reveal'].includes(q.type)) return state?.value || '';
  return null; // a picture or an order: nothing to quote
};

// What a student has wrong right now in one practice, from the answers saved with it.
// It never carries the right answer: they can fix it and send it again for a better grade.
export const mistakesIn = (questions, states = {}) =>
  questions.flatMap((raw, index) => {
    const q = normalizeLegacyPracticeQuestion(raw);
    const state = states[index];
    const right = QUESTION_TYPES[q.type]?.gradeState?.(q, state) || [];
    if (!right.includes(false)) return [];
    const mistake = { index, prompt: getQuestionPreview(q), explanation: q.explanation || '' };
    if (q.type === 'matching') {
      const textOf = (key) => (key?.[0] === 'p' ? q.pairs[key.slice(1)]?.right?.text ?? q.pairs[key.slice(1)]?.answer : q.distractors?.[key?.slice(1)]) || '';
      mistake.pairs = q.pairs.flatMap((p, i) => (right[i] ? [] : [{ left: p.left?.text || p.left?.value || '', given: textOf(state?.assignments?.[i]) }]));
    } else if (q.type === 'line_bank_cloze') {
      mistake.lines = filledIn((q.lines || []).map((l) => l.text || ''), state?.selections || [], right);
      if (!q.prompt?.trim()) mistake.prompt = 'Completa las oraciones.';
    } else if (/_cloze$/.test(q.type)) {
      mistake.lines = filledIn(sentencesOf(q.text), state?.values || state?.selections || [], right);
      if (!q.prompt?.trim()) mistake.prompt = 'Completa el texto.';
    } else {
      mistake.given = givenTo(q, state);
    }
    return [mistake];
  });

// Every práctica of the days in `days` (día -> fecha), newest first, with how this student
// did. `counts` is false for one that isn't part of the grade.
export const practicesSoFar = (cards, course, days, progress = {}) => {
  const list = cards
    .flatMap(expandCardOccurrences)
    .filter((c) => c.course === course && c.dia != null && days.has(Number(c.dia)) && (c.questions || []).some((q) => getQuestionPreview(q)))
    .map((c) => ({ ...c, dia: Number(c.dia), fecha: days.get(Number(c.dia)) }));
  return buildWarmupBreakdown(list, progress.practiceCards, practiceWeight)
    .map((r, i) => {
      const c = list[i];
      const saved = progress.practiceCards?.[c.id]?.inProgress;
      const states = saved?.questionStates || {};
      const questions = c.sections ? c.questions.filter((q) => c.sections.includes((q.section || '').trim())) : c.questions;
      return {
        ...r,
        title: (c.title || '').trim() || `Día ${c.dia}`,
        href: practiceHref(c.cardId || c.id, c.assignmentId),
        status: r.completed ? 'done' : Object.keys(states).length ? 'started' : 'todo',
        counts: !c.excused && !r.excusedByTeacher,
        grade: Math.round(r.grade),
        // null when that attempt's answers weren't kept.
        mistakes: r.completed && saved?.submitted && Object.keys(states).length ? mistakesIn(questions, states) : null,
      };
    })
    .sort((a, b) => b.dia - a.dia);
};

export const practiceAverage = (list) => weightedAverageFromBreakdown(list.filter((p) => p.counts));

// The ones that pull the average down the most, with where it would be if each were a 100.
export const worthFixing = (list) => {
  const counted = list.filter((p) => p.counts);
  const total = counted.reduce((n, p) => n + p.possible, 0);
  const earned = counted.reduce((n, p) => n + p.points, 0);
  const now = practiceAverage(list);
  return counted
    .map((p) => ({ ...p, wouldBe: Math.round(((earned + p.possible - p.points) / total) * 100) }))
    .filter((p) => p.wouldBe > now)
    .sort((a, b) => b.possible - b.points - (a.possible - a.points) || b.dia - a.dia)
    .slice(0, 3);
};

// How many of the cuts of its papel picado (PapelPicado.jsx) a grade has made. Only a
// perfect one gets the last, the figure in the middle.
const CUTS = 15;
export const cutsFor = (grade) => (grade >= 100 ? CUTS : Math.min(CUTS - 1, Math.floor((grade / 100) * CUTS)));
