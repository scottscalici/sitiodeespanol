import { groupOfTense } from './taller';
import { VERB_TENSES } from './verbTenses';

// The repair corner of /calentamientos: the verbs a student misses again and again in the
// calentamientos (first tries only, which is what each one saves). Practice only.
export const BREAKS_AT = 3; // misses that break a verb
export const BREAKS_AGAIN_AT = 2; // and new ones after it was repaired
const FORMS_SHOWN = 5;

const tenseName = (tense) => (VERB_TENSES.find((t) => t.id === tense)?.label || tense || '').replace(/_/g, ' ').toLowerCase();
const mostOf = (counts) => Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];

// `repaired` = { [verb]: when }. Returns the broken ones, most missed first, and the
// repaired ones, newest first.
export const verbsToRepair = (warmups = {}, repaired = {}) => {
  const verbs = new Map();
  Object.values(warmups).forEach((w) =>
    (Array.isArray(w?.errors) ? w.errors : []).forEach((e) => {
      const verb = (e.verb || '').trim().toLowerCase();
      if (!verb || !e.expected) return;
      if (!verbs.has(verb)) verbs.set(verb, { verb, all: [], groups: {} });
      const found = verbs.get(verb);
      found.all.push(e);
      const group = groupOfTense(e.tense);
      found.groups[group] = (found.groups[group] || 0) + 1;
    })
  );
  const broken = [];
  const fixed = [];
  verbs.forEach(({ verb, all, groups }) => {
    const when = repaired[verb];
    const misses = when ? all.filter((e) => (e.timestamp || '') > when) : all;
    const group = mostOf(groups);
    if (misses.length < (when ? BREAKS_AGAIN_AT : BREAKS_AT)) {
      if (when) fixed.push({ verb, group, when });
      return;
    }
    const forms = new Map();
    misses.forEach((e) => {
      const key = `${e.tense}|${e.expected}`;
      const form = forms.get(key) || { key, tense: e.tense, tenseName: tenseName(e.tense), subject: e.subject, expected: e.expected, times: 0 };
      form.times += 1;
      forms.set(key, form);
    });
    broken.push({ verb, group, misses: misses.length, forms: [...forms.values()].sort((a, b) => b.times - a.times).slice(0, FORMS_SHOWN) });
  });
  return {
    broken: broken.sort((a, b) => b.misses - a.misses || a.verb.localeCompare(b.verb, 'es')),
    fixed: fixed.sort((a, b) => b.when.localeCompare(a.when)),
  };
};

// Every form twice, or three times when there is only one, never the same one back to back
// if it can be helped.
export const repairQueue = (forms) => Array.from({ length: forms.length === 1 ? 3 : 2 }, () => forms).flat();

const NO = /^no\s+/;
const plain = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
// 'right', 'accent' (only an accent is off) or 'wrong'. As strict as the calentamiento, but
// the "no" of a negative command is already on the page, so typing it is optional.
export const checkRepair = (form, typed) => {
  const clean = (s) => {
    const text = (s || '').trim().toLowerCase().replace(/\s+/g, ' ');
    return form.tense === 'imperativo_negativo' ? text.replace(NO, '') : text;
  };
  const answer = clean(typed);
  const right = form.expected.split(/[/|;,]/).map(clean).filter(Boolean);
  if (right.includes(answer)) return 'right';
  return answer && right.some((r) => plain(r) === plain(answer)) ? 'accent' : 'wrong';
};
