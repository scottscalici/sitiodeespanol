// What a verb practices in each tense: "-gar" for llegar in the pretérito and
// the subjunctive, "yo -go" + "e→ie" for tener in the present, "morphing" in
// the pretérito. Worked out from the verb's own saved forms, so the labels
// always match the conjugations. Each one also says WHICH persons show it
// (llegar's -gar is only in "yo llegué"), so a question can ask one of those.
//
// A teacher's own list for a tense, saved on the verb as `tenseTags[tense]`,
// replaces the automatic one. `freq` on the verb is how common it is (1–3).
import { VERB_TENSES, VERB_SUBJECTS } from './verbTenses';

const SUBJECTS = VERB_SUBJECTS.map((s) => s.id);
const [YO, TU, EL, NOS, VOS, ELLOS] = SUBJECTS;

export const FREQ_LEVELS = [
  { id: 1, label: 'Muy común' },
  { id: 2, label: 'Común' },
  { id: 3, label: 'Menos común' },
];
export const verbFreq = (verb) => ([1, 2, 3].includes(verb?.freq) ? verb.freq : 2);

// In teaching order; the warm-up builder lists them this way.
export const PATTERNS = [
  { id: 'regular_ar', label: 'regular -ar' },
  { id: 'regular_er', label: 'regular -er' },
  { id: 'regular_ir', label: 'regular -ir' },
  { id: 'regular', label: 'regular' },
  { id: 'yo_go', label: 'yo -go' },
  { id: 'zco', label: '-cer/-cir → zc' },
  { id: 'ger', label: '-ger/-gir → j' },
  { id: 'guir', label: '-guir → g' },
  { id: 'cz', label: '-cer/-cir → z' },
  { id: 'car', label: '-car' },
  { id: 'gar', label: '-gar' },
  { id: 'zar', label: '-zar' },
  { id: 'guar', label: '-guar → gü' },
  { id: 'e_ie', label: 'e → ie' },
  { id: 'o_ue', label: 'o → ue' },
  { id: 'e_i', label: 'e → i' },
  { id: 'o_u', label: 'o → u' },
  { id: 'nos_ir', label: 'nosotros e → i / o → u' },
  { id: 'y', label: 'con y' },
  { id: 'eir', label: '-eír' },
  { id: 'nir', label: '-ñir' },
  { id: 'morphing', label: 'morphing' },
  { id: 'tilde', label: 'con tilde' },
  { id: 'participio_irregular', label: 'participio irregular' },
  { id: 'participio_tilde', label: 'participio con tilde' },
  { id: 'tu_irregular', label: 'Vin Diesel (tú)' },
  { id: 'yo_irregular', label: 'yo irregular' },
  { id: 'irregular', label: 'irregular' },
  { id: 'reflexivo', label: 'reflexivo' },
  { id: 'gustar', label: 'tipo gustar' },
];
export const patternLabel = (id) => PATTERNS.find((p) => p.id === id)?.label || id;

const plain = (s) => s.normalize('NFD').replace(/[\u0300\u0301]/g, '').normalize('NFC');
const lastWord = (s) => s.trim().split(/\s+/).pop();

// "acostarse" → acost + ar. "oír" and "reír" end in "ir" like any other.
const parse = (verb) => {
  const base = (verb.palabra || '').trim().toLowerCase().split(/[\s(]/)[0];
  const reflexive = /[aeií]rse$/.test(base);
  const inf = reflexive ? base.slice(0, -2) : base;
  return { inf, reflexive, stem: inf.slice(0, -2), end: plain(inf.slice(-2)) };
};

const ENDINGS = {
  presente: {
    ar: ['o', 'as', 'a', 'amos', 'áis', 'an'],
    er: ['o', 'es', 'e', 'emos', 'éis', 'en'],
    ir: ['o', 'es', 'e', 'imos', 'ís', 'en'],
  },
  subjuntivo_presente: {
    ar: ['e', 'es', 'e', 'emos', 'éis', 'en'],
    er: ['a', 'as', 'a', 'amos', 'áis', 'an'],
    ir: ['a', 'as', 'a', 'amos', 'áis', 'an'],
  },
  pretérito: {
    ar: ['é', 'aste', 'ó', 'amos', 'asteis', 'aron'],
    er: ['í', 'iste', 'ió', 'imos', 'isteis', 'ieron'],
    ir: ['í', 'iste', 'ió', 'imos', 'isteis', 'ieron'],
  },
  imperfecto: {
    ar: ['aba', 'abas', 'aba', 'ábamos', 'abais', 'aban'],
    er: ['ía', 'ías', 'ía', 'íamos', 'íais', 'ían'],
    ir: ['ía', 'ías', 'ía', 'íamos', 'íais', 'ían'],
  },
};

// The stem's last vowel, changed one way.
const swap = (from, to) => (stem) => {
  const i = stem.lastIndexOf(from);
  if (i < 0 || /[aeiouáéíóú]/.test(stem.slice(i + from.length).replace(/([gq])u$/, '$1'))) return null;
  // A changed vowel that opens the word is spelled "ye" / "hue" (yerro, huelo).
  const opening = i === 0 ? { ie: 'ye', ue: 'hue' }[to] : null;
  return stem.slice(0, i) + (opening || to) + stem.slice(i + from.length);
};
const VOWELS = [
  [null, (s) => s],
  ['e_ie', swap('e', 'ie')],
  ['e_ie', swap('i', 'ie')],
  ['o_ue', swap('o', 'ue')],
  ['o_ue', swap('o', 'üe')],
  ['o_ue', swap('u', 'ue')],
  ['e_i', swap('e', 'i')],
  ['o_u', swap('o', 'u')],
  ['tilde', swap('i', 'í')],
  ['tilde', swap('u', 'ú')],
];
const ending = (from, to) => (s) => (s.endsWith(from) ? s.slice(0, s.length - from.length) + to : null);
const SOUNDS = [
  [null, (s) => s],
  ['ger', ending('g', 'j')],
  ['guir', ending('gu', 'g')],
  ['zco', ending('c', 'zc')],
  ['cz', ending('c', 'z')],
  ['car', ending('c', 'qu')],
  ['gar', ending('g', 'gu')],
  ['zar', ending('z', 'c')],
  ['guar', ending('gu', 'gü')],
  ['yo_go', (s) => `${s}g`],
  ['y', (s) => (/[uü]$|^o$/.test(s) ? `${s.replace(/ü$/, 'u')}y` : null)],
];

// Which spelling and vowel changes turn the regular form into this one.
// Returns [] for a regular form and null when no usual change explains it.
const explain = (form, stem, end, suffix, inf) => {
  for (const [vowel, changeVowel] of VOWELS) {
    for (const [sound, changeSound] of SOUNDS) {
      if (sound === 'y' && !/[uü]ir$|^oír$/.test(inf)) continue;
      if (['car', 'gar', 'zar', 'guar'].includes(sound) && end !== 'ar') continue;
      if (['ger', 'guir', 'zco', 'cz', 'yo_go'].includes(sound) && end === 'ar') continue;
      const changed = changeVowel(stem);
      const built = changed && changeSound(changed);
      if (built && built + suffix === form) return [vowel, sound].filter(Boolean);
    }
  }
  return null;
};

const add = (out, id, subject) => {
  (out[id] ||= []).includes(subject) || out[id].push(subject);
};
// The conjugated word alone: "no se acueste" → "acueste".
const word = (verb, tense, subject) => {
  const form = verb.tenses?.[tense]?.[subject]?.target;
  return form ? lastWord(form.toLowerCase()) : '';
};

const presente = (verb, v) => {
  const out = {};
  SUBJECTS.forEach((s, i) => {
    const form = word(verb, 'presente', s);
    if (!form) return;
    if (v.end === 'ir' && /eír$/.test(v.inf)) {
      if (s !== NOS && s !== VOS) add(out, 'e_i', s);
      return;
    }
    const why = explain(form, v.stem, v.end, ENDINGS.presente[v.end][i], v.inf);
    if (why) why.forEach((id) => add(out, id, s));
    else if (s === YO && form.endsWith('go')) {
      add(out, 'yo_go', s);
      if (/dig?go$/.test(form)) add(out, 'e_i', s);
    } else if (plain(form) !== plain(v.stem + ENDINGS.presente[v.end][i])) {
      // caemos, oímos and dais only differ by an accent; not worth a label.
      add(out, 'irregular', s);
    }
  });
  return out;
};

const subjuntivo = (verb, v) => {
  const out = {};
  const irregular = /^(ser|estar|ir|dar|haber|saber)$/.test(v.inf);
  const now = presente(verb, v);
  const fromYo = Boolean(now.yo_go);
  SUBJECTS.forEach((s, i) => {
    const form = word(verb, 'subjuntivo_presente', s);
    if (!form) return;
    if (irregular) return add(out, 'irregular', s);
    if (/eír$/.test(v.inf)) return add(out, 'e_i', s);
    const why = explain(form, v.stem, v.end, ENDINGS.subjuntivo_presente[v.end][i], v.inf);
    // sintamos, durmamos: a change only nosotros (and vosotros) makes.
    const onlyNos = (id) => (id === 'e_i' && !now.e_i) || id === 'o_u';
    if (why) why.forEach((id) => add(out, onlyNos(id) ? 'nos_ir' : id, s));
    else if (fromYo) add(out, 'yo_go', s);
    else if (plain(form) !== plain(v.stem + ENDINGS.subjuntivo_presente[v.end][i])) add(out, 'yo_irregular', s);
  });
  return out;
};

const preterito = (verb, v) => {
  const out = {};
  const third = word(verb, 'pretérito', EL);
  const first = word(verb, 'pretérito', YO);
  const has = SUBJECTS.filter((s) => word(verb, 'pretérito', s));
  if (/^(ser|ir|dar|ver)$/.test(v.inf)) return { irregular: has };
  // tuve/tuvo, dije/dijo, traje/trajo: no accent on yo or él.
  if (/[^aeiouáéíóú]o$/.test(third) && (!first || /e$/.test(first))) return { morphing: has };
  SUBJECTS.forEach((s, i) => {
    const form = word(verb, 'pretérito', s);
    if (!form) return;
    if (/eír$/.test(v.inf)) {
      if (s === EL || s === ELLOS) add(out, 'eir', s);
      return;
    }
    const suffix = ENDINGS['pretérito'][v.end][i];
    const why = explain(form, v.stem, v.end, suffix, v.inf);
    if (why) return why.forEach((id) => add(out, id, s));
    if (s !== EL && s !== ELLOS) return; // leíste, caímos: only an accent
    if (/(yó|yeron)$/.test(form)) add(out, 'y', s);
    else if (/[ñl](ó|eron)$/.test(form)) {
      add(out, 'nir', s);
      if (plain(form).slice(0, v.stem.length) !== plain(v.stem)) add(out, 'e_i', s);
    } else add(out, 'irregular', s);
  });
  return out;
};

// -ra and -se are built on "ellos" of the pretérito, in every person.
const imperfectoSubjuntivo = (verb, v, tense) => {
  const has = SUBJECTS.filter((s) => word(verb, tense, s));
  if (v.inf === 'ver') return {};
  return Object.fromEntries(
    Object.entries(preterito(verb, v)).filter(([, who]) => who.includes(ELLOS) || v.inf === 'haber').map(([id]) => [id, has])
  );
};

const imperfecto = (verb, v) => {
  const has = SUBJECTS.filter((s) => word(verb, 'imperfecto', s));
  const odd = has.some((s) => word(verb, 'imperfecto', s) !== v.stem + ENDINGS.imperfecto[v.end][SUBJECTS.indexOf(s)]);
  return odd ? { irregular: has } : {};
};

const futuro = (verb, v, tense) => {
  const has = SUBJECTS.filter((s) => word(verb, tense, s));
  return has.some((s) => !word(verb, tense, s).startsWith(plain(v.inf))) ? { irregular: has } : {};
};

const participio = (verb, v, tense) => {
  const has = SUBJECTS.filter((s) => word(verb, tense, s));
  const form = has.length ? word(verb, tense, has[0]) : '';
  if (!form || form === v.stem + (v.end === 'ar' ? 'ado' : 'ido')) return {};
  return { [form.endsWith('ído') ? 'participio_tilde' : 'participio_irregular']: has };
};

const gerundio = (verb, v, tense) => {
  const has = SUBJECTS.filter((s) => word(verb, tense, s));
  const form = has.length ? plain(word(verb, tense, has[0])).replace(/(ndo)(me|te|se|nos|os)$/, '$1') : '';
  if (!form || form === v.stem + (v.end === 'ar' ? 'ando' : 'iendo')) return {};
  if (/yendo$/.test(form)) return { y: has };
  const why = explain(form, v.stem, v.end, 'iendo', v.inf);
  if (why?.length) return Object.fromEntries(why.map((id) => [id, has]));
  return { [/eír$|ñir$/.test(v.inf) || form === 'diciendo' ? 'e_i' : 'irregular']: has };
};

const onlyFor = (map, subjects) =>
  Object.fromEntries(
    Object.entries(map).map(([id, who]) => [id, who.filter((s) => subjects.includes(s))]).filter(([, who]) => who.length)
  );
const merge = (...maps) => {
  const out = {};
  maps.forEach((m) => Object.entries(m).forEach(([id, who]) => who.forEach((s) => add(out, id, s))));
  return out;
};

const mandatos = (verb, v, tense) => {
  const has = SUBJECTS.filter((s) => verb.tenses?.[tense]?.[s]?.target);
  const formal = subjuntivo(verb, v);
  if (tense === 'imperativo_negativo') return onlyFor(formal, has);

  // Tú is the "él" form of the present, except for the eight short ones.
  let tu = word(verb, tense, TU);
  if (v.reflexive) tu = tu.replace(/te$/, '');
  const same = plain(tu) === plain(word(verb, 'presente', EL));
  const tuMap = !tu ? {} : same ? onlyFor(presente(verb, v), [EL]) : { tu_irregular: [TU] };
  const tuTags = Object.fromEntries(Object.keys(tuMap).map((id) => [id, [TU]]));
  const nosotros = v.inf === 'ir' ? { irregular: [NOS] } : onlyFor(formal, [NOS]);
  return onlyFor(merge(tuTags, nosotros, onlyFor(formal, [EL, ELLOS])), has);
};

const RULES = {
  presente,
  subjuntivo_presente: subjuntivo,
  pretérito: preterito,
  imperfecto,
  subjuntivo_imperfecto_ra: imperfectoSubjuntivo,
  subjuntivo_imperfecto_se: imperfectoSubjuntivo,
  futuro,
  condicional: futuro,
  presente_progresivo: gerundio,
  imperfecto_progresivo: gerundio,
  imperativo_afirmativo: mandatos,
  imperativo_negativo: mandatos,
};

// { patternId: [persons that show it] } from the saved forms alone.
export const autoPatterns = (verb, tense) => {
  const v = parse(verb);
  const has = SUBJECTS.filter((s) => verb.tenses?.[tense]?.[s]?.target);
  if (has.length === 0 || !ENDINGS.presente[v.end]) return {};
  if (/^les? /.test(verb.tenses?.presente?.[EL]?.target || '')) return { gustar: has };

  const out = onlyFor((RULES[tense] || participio)(verb, v, tense), has);
  if (Object.keys(out).length === 0) {
    const split = !['futuro', 'condicional'].includes(tense);
    out[split ? `regular_${v.end}` : 'regular'] = has;
  }
  if (v.reflexive) out.reflexivo = has;
  return out;
};

// The same, with the teacher's own list for that tense when there is one.
export const tensePatterns = (verb, tense) => {
  const auto = autoPatterns(verb, tense);
  const own = verb?.tenseTags?.[tense];
  if (!Array.isArray(own)) return auto;
  const has = SUBJECTS.filter((s) => verb.tenses?.[tense]?.[s]?.target);
  return Object.fromEntries(own.map((id) => [id, auto[id] || has]));
};

// Every concept a tense has, with its verbs (most common first), for one or
// for any person: [{ id, label, verbs }].
export const conceptsForTense = (verbs, tense, subject = 'any') => {
  const byId = {};
  verbs.forEach((verb) => {
    Object.entries(tensePatterns(verb, tense)).forEach(([id, who]) => {
      if (subject === 'any' ? who.some((s) => s !== VOS) : who.includes(subject)) (byId[id] ||= []).push(verb);
    });
  });
  return PATTERNS.filter((p) => byId[p.id]).map((p) => ({
    ...p,
    verbs: byId[p.id].sort((a, b) => verbFreq(a) - verbFreq(b) || a.palabra.localeCompare(b.palabra, 'es')),
  }));
};

// How often each level comes up: very common, common, less common.
export const FREQ_MIXES = [
  { id: 'normal', label: 'Normal: casi todos muy comunes', weights: [70, 25, 5] },
  { id: 'solo_comunes', label: 'Solo los muy comunes', weights: [100, 0, 0] },
  { id: 'variado', label: 'Variado', weights: [40, 40, 20] },
  { id: 'raros', label: 'Día de verbos raros', weights: [10, 30, 60] },
];

// One verb from the list, choosing the level first. A level with no verbs
// left passes its turn to the nearest one, so the count always comes out.
export const pickByFrequency = (verbs, mixId) => {
  const weights = (FREQ_MIXES.find((m) => m.id === mixId) || FREQ_MIXES[0]).weights;
  const levels = [1, 2, 3].map((f) => verbs.filter((v) => verbFreq(v) === f));
  const open = weights.map((w, i) => (levels[i].length ? w : 0));
  let roll = Math.random() * open.reduce((a, b) => a + b, 0);
  let level = open.findIndex((w) => w > 0 && (roll -= w) < 0);
  if (level < 0) level = levels.findIndex((l) => l.length);
  return level < 0 ? null : levels[level][Math.floor(Math.random() * levels[level].length)];
};

export const TENSE_IDS = VERB_TENSES.map((t) => t.id);
