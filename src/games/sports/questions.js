import { checkAnswerLeniently, generateAcceptedVariants } from '../../utils/checkAnswer';
import { isReferenceSection } from '../../utils/vocabSectionLabel';

// Questions for the sports games. The higher the level, the less help:
//   1  recognize it   2  choose the Spanish
//   3  understand it in Spanish   4  type it
export const HOW = {
  words: ['Lee en español, elige en inglés', 'Lee en inglés, elige en español', 'Lee la definición en español', 'Escribe la palabra, sin opciones'],
  verbs: ['Elige la persona correcta', 'Elige entre varios tiempos', 'Lee en inglés, elige la forma', 'Escribe la forma, sin opciones'],
};

export const TENSES = [
  { id: 'presente', label: 'Presente' },
  { id: 'pretérito', label: 'Pretérito' },
  { id: 'imperfecto', label: 'Imperfecto' },
  { id: 'imperativo_afirmativo', label: 'Mandatos (tú)' },
  { id: 'futuro', label: 'Futuro' },
  { id: 'condicional', label: 'Condicional' },
  { id: 'subjuntivo_presente', label: 'Subjuntivo' },
];

// Everyday verbs, regular and irregular. A game reads a few of them, not all 399.
export const VERB_IDS = [
  'hablar', 'comer', 'vivir', 'tener', 'hacer', 'ir', 'ser', 'estar', 'poder', 'querer', 'decir', 'venir', 'poner', 'salir', 'traer',
  'saber', 'conocer', 'ver', 'dar', 'leer', 'escribir', 'dormir', 'pedir', 'jugar', 'empezar', 'pensar', 'volver', 'buscar', 'llegar',
  'pagar', 'comprar', 'estudiar', 'caminar', 'aprender', 'beber', 'abrir', 'perder', 'encontrar', 'servir',
];

const SUBJECTS = { yo: 'yo', tú: 'tú', él_ella_ud: 'ella', nosotros: 'nosotros', ellos_ellas_uds: 'ellos' };

const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const shuffle = (list, random) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

// "to neaten; to straighten up" means two things. Two words that share a meaning
// can't be offered together, or there would be two right answers.
const meanings = (english) => plain(english).replace(/\([^)]*\)/g, '').split(/[;,/]/).map((m) => m.replace(/^(to|the|a|an) /, '').replace(/[^a-z0-9 ]/g, '').trim()).filter(Boolean);
const spellings = (spanish) => spanish.split(/[;,]| \/ /).map((s) => plain(s).replace(/^((el|la|los|las|un|una)(\/(el|la|los|las|un|una))?) /, '').trim());
const overlap = (a, b) => a.some((x) => b.includes(x));

const asItem = (w) => {
  const definition = w.definiciones?.nivel2?.[0]?.trim() || '';
  // A definition that says the word itself gives it away.
  const roots = spellings(w.palabra).flatMap((s) => s.split(' ')).filter((s) => s.length > 3).map((s) => s.replace(/\/.*$/, '').slice(0, Math.max(4, s.replace(/\/.*$/, '').length - 2)));
  const gives = roots.some((r) => plain(definition).includes(r));
  const spanish = w.palabra.trim();
  return {
    id: w.id || spanish,
    spanish,
    english: w.traduccion.trim(),
    kind: w.metadata?.tipo?.split(' ')[0] || '',
    means: meanings(w.traduccion),
    spelled: spellings(spanish),
    definition: definition && !gives ? definition : null,
    typed: spanish.length <= 26 && !/[+.!?¿¡]/.test(spanish),
  };
};

// Most words of the Referencias sections aren't marked `evaluacion: false`, so the
// section counts too. Older words have one `seccion` instead of a list.
const onlyReference = ({ secciones, seccion } = {}) => {
  const sections = [secciones?.length ? secciones : seccion || []].flat();
  return sections.length > 0 && sections.every(isReferenceSection);
};

// Words the class was never quizzed on, and sentence frames ending in "...", stay out.
export const wordItems = (bundles) => {
  const seen = new Map();
  bundles.flatMap((b) => b.words || []).forEach((w) => {
    if (!w.palabra || !w.traduccion || w.metadata?.evaluacion === false || onlyReference(w.metadata) || /\.\.\.|…/.test(w.palabra)) return;
    const item = asItem(w);
    if (!seen.has(item.spelled[0])) seen.set(item.spelled[0], item);
  });
  return [...seen.values()];
};

const wordQuestion = (item, level, items, random) => {
  const others = shuffle(items.filter((o) => o !== item && !overlap(o.means, item.means) && !overlap(o.spelled, item.spelled)), random);
  const show = level === 1 ? 'english' : 'spanish';
  // Same kind of word first, so "el lago" isn't the only noun among four verbs.
  const wrong = [...others.filter((o) => o.kind === item.kind), ...others.filter((o) => o.kind !== item.kind)]
    .filter((o, i, all) => all.findIndex((x) => x[show] === o[show]) === i)
    .slice(0, 3);
  const base = { id: item.id, level, answer: item[show], review: { spanish: item.spanish, english: item.english } };
  if (level === 4) {
    // Another chosen word with the same meaning is right too.
    const also = items.filter((o) => overlap(o.means, item.means)).map((o) => o.spanish);
    return { ...base, ask: 'Escribe en español', prompt: item.english, check: (typed) => [item.spanish, ...also].some((s) => checkAnswerLeniently(typed, s).correct) };
  }
  return {
    ...base,
    ask: { 1: '¿Qué significa?', 2: '¿Cómo se dice?', 3: '¿Qué palabra es?' }[level],
    prompt: { 1: item.spanish, 2: item.english, 3: item.definition }[level],
    long: level === 3,
    options: shuffle([item, ...wrong], random).map((o) => o[show]),
  };
};

const cleanEnglish = (s) => (s || '').replace(/^[A-Z ]+:\s*/, '').replace(/[!¡]/g, '').trim();
export const verbItems = (verbs, tense) => verbs.flatMap((v) => {
  const persons = tense === 'imperativo_afirmativo' ? ['tú'] : Object.keys(SUBJECTS);
  return persons.filter((p) => v.tenses?.[tense]?.[p]?.target).map((p) => ({
    id: `${v.palabra}-${p}`,
    verb: v,
    tense,
    person: p,
    form: v.tenses[tense][p].target.trim(),
    english: cleanEnglish(v.tenses[tense][p].english),
  }));
});

const FORM_TENSES = ['presente', 'pretérito', 'imperfecto', 'futuro', 'subjuntivo_presente'];
const formsOf = (verb, tenses, persons) => tenses.flatMap((t) => persons.map((p) => verb.tenses?.[t]?.[p]?.target?.trim())).filter(Boolean);

const verbQuestion = (item, level, items, random) => {
  const { verb, tense, person, form, english } = item;
  const command = tense === 'imperativo_afirmativo';
  const persons = Object.keys(SUBJECTS);
  const label = TENSES.find((t) => t.id === tense).label;
  const meaning = verb.translations?.infinitivo?.english;
  const infinitive = meaning ? `${verb.palabra} (${meaning})` : verb.palabra;
  const base = { id: item.id, level, answer: form, review: { spanish: command ? `¡${form}!` : `${SUBJECTS[person]} ${form}`, english: english || infinitive } };
  if (level === 4) return { ...base, ask: `Escribe la forma · ${label}`, prompt: `${SUBJECTS[person]} · ${infinitive}`, accents: true, check: (typed) => generateAcceptedVariants(form).some((s) => checkAnswerLeniently(typed, s, true).correct) };
  // Easy: the same tense, another person. Harder: the same person in other tenses.
  const near = level === 1 && !command ? formsOf(verb, [tense], persons) : [...formsOf(verb, FORM_TENSES, [person]), ...formsOf(verb, ['presente', 'pretérito'], persons)];
  // "You live" is both "vives" and "vive": never offer one against the other.
  const alsoYou = level === 3 && { tú: 'él_ella_ud', él_ella_ud: 'tú' }[person];
  const twins = alsoYou ? formsOf(verb, [tense], [alsoYou]) : [];
  const extra = items.filter((o) => o.verb !== verb).map((o) => o.form);
  const pool = [...shuffle([...new Set(near)], random), ...shuffle(extra, random)].filter((f, i, all) => f !== form && !twins.includes(f) && all.indexOf(f) === i);
  return {
    ...base,
    ask: level === 3 && english ? `¿Cómo se dice? · ${label}` : `Elige la forma · ${label}`,
    prompt: level === 3 && english ? english : `${SUBJECTS[person]} · ${infinitive}`,
    options: shuffle([form, ...pool.slice(0, 3)], random),
  };
};

const REST = 3; // questions before a missed one can come back

// Deals the questions of one game: nothing twice, except that a missed one comes
// back a few questions later. `kind` is 'words' or 'verbs'.
export const makeDealer = (kind, items, random = Math.random) => {
  let fresh = shuffle(items, random);
  let missed = []; // { item, at }
  let asked = 0;
  const fits = (level) => (item) => kind === 'verbs' || (level === 3 ? !!item.definition : level === 4 ? item.typed : true);
  const build = kind === 'verbs' ? verbQuestion : wordQuestion;
  return {
    deal(level) {
      asked += 1;
      const back = missed.find((m) => asked - m.at > REST && fits(level)(m.item));
      let item = back?.item;
      if (back) missed = missed.filter((m) => m !== back);
      else {
        if (!fresh.some(fits(level))) fresh = shuffle(items, random);
        item = fresh.find(fits(level)) || fresh[0];
        fresh = fresh.filter((i) => i !== item);
      }
      return { ...build(item, level, items, random), again: !!back, item };
    },
    missed(question) {
      missed.push({ item: question.item, at: asked });
    },
  };
};
export const isRight = (question, answer) => (question.check ? question.check(answer) : answer === question.answer);
