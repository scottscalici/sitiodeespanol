import { buildWarmupBreakdown } from './warmupBreakdown';

// The workshop wall at /calentamientos: every calentamiento a class has had is a tool,
// and each group of tenses makes its own kind.
export const GROUPS = {
  presente: { name: 'Presente', tools: 'herraduras' },
  preterito: { name: 'Pretérito', tools: 'llaves' },
  imperfecto: { name: 'Imperfecto', tools: 'campanas' },
  ambos: { name: 'Pretérito e imperfecto', tools: 'tijeras' },
  mandatos: { name: 'Mandatos', tools: 'coronas' },
  subjuntivo: { name: 'Subjuntivo', tools: 'faroles' },
  perfectos: { name: 'Participios y tiempos perfectos', tools: 'candados' },
  futuro: { name: 'Futuro y condicional', tools: 'veletas' },
};

export const groupOfTense = (tense = '') => {
  if (tense.startsWith('imperativo')) return 'mandatos';
  if (/^(participio|pluscuam)|_perfecto$/.test(tense)) return 'perfectos';
  if (tense.startsWith('subjuntivo')) return 'subjuntivo';
  if (/^(futuro|condicional)/.test(tense)) return 'futuro';
  if (tense === 'pretérito') return 'preterito';
  if (tense.startsWith('imperfecto')) return 'imperfecto';
  return 'presente';
};

// From the questions themselves, because titles are typed by hand.
export const groupOf = (warmup) => {
  const count = {};
  (warmup.bakedQuestions || []).forEach((q) => {
    const group = groupOfTense(q.tense);
    count[group] = (count[group] || 0) + 1;
  });
  if (count.preterito && count.imperfecto) return 'ambos';
  return Object.keys(count).sort((a, b) => count[b] - count[a])[0] || 'presente';
};

// Every calentamiento of the days in `days` (día -> fecha), newest first, with how this
// student did: status is 'done', 'started' (some pages checked, not finished) or 'todo'.
// `counts` is false for one that isn't part of the grade.
export const warmupsSoFar = (warmups, days, progress = {}) => {
  const byDay = new Map();
  warmups.forEach((w) => {
    const dia = Number(w.dia);
    if (w.dia == null || !days.has(dia)) return;
    // Two on one day: the page of that day opens the first, unless they did the other.
    if (!byDay.has(dia) || (!progress.warmups?.[byDay.get(dia).id]?.completed && progress.warmups?.[w.id]?.completed)) byDay.set(dia, w);
  });
  const list = [...byDay].map(([dia, w]) => ({ ...w, dia, fecha: days.get(dia) }));
  const results = buildWarmupBreakdown(list, progress.warmups);
  return list
    .map((w, i) => {
      const r = results[i];
      const draft = progress.warmups_draft?.[w.id];
      return {
        id: w.id,
        title: (w.title || '').trim() || `Día ${w.dia}`,
        dia: w.dia,
        fecha: w.fecha,
        group: groupOf(w),
        status: r.completed ? 'done' : draft && !draft.submitted ? 'started' : 'todo',
        counts: !w.excused && !r.excusedByTeacher,
        grade: Math.round(r.grade),
        errors: r.errors,
      };
    })
    .sort((a, b) => b.dia - a.dia);
};

// The tense the class is on comes first.
export const groupWarmups = (list) => {
  const groups = new Map();
  list.forEach((w) => groups.set(w.group, [...(groups.get(w.group) || []), w]));
  const start = (items) => Math.min(...items.map((w) => w.dia));
  return [...groups].map(([id, items]) => ({ id, ...GROUPS[id], items })).sort((a, b) => start(b.items) - start(a.items));
};
