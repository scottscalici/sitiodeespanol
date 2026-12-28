import { increment } from 'firebase/firestore';
import { seeded } from '../components/scenes/seeded';
import { mainCountry } from './countries';
import { COUNTRIES } from './lecturas';
import { seedOf } from './loteria';
import { saveToProfile } from './pointsHelper';
import { countriesIn } from './telePlaces';

// El reto del cartero: once a month, ten questions about that month's postcards. No grade
// and no points, only prizes, and only for the first try.
export const LETTERS = 10;
export const SECONDS = { pais: 20, palabra: 20, dato: 30 }; // a fact has more to read
const FIRST_MONTH = '2027-01';
const MIN_CLASSES = 2; // a reto stays open until the section has met this often, so a vacation can't hide it
const SATURDAY = 6;

export const PRIZES = [
  { from: 10, passes: 5, boosts: 3 },
  { from: 8, passes: 2, boosts: 2 },
  { from: 6, passes: 0, boosts: 2 },
];
export const prizeFor = (right) => PRIZES.find((p) => right >= p.from) || { passes: 0, boosts: 0 };
// "2 boosts de tiempo y 5 pases"
export const prizeText = ({ passes, boosts }) =>
  [boosts && `${boosts} boosts de tiempo`, passes && `${passes} pases`].filter(Boolean).join(' y ');

const dateKey = (date) => date.toLocaleDateString('en-CA');
const at = (fecha) => new Date(`${fecha}T12:00:00`);
const plusDays = (fecha, n) => {
  const date = at(fecha);
  date.setDate(date.getDate() + n);
  return dateKey(date);
};
const monthAfter = (month, n) => {
  const date = at(`${month}-01`);
  date.setMonth(date.getMonth() + n);
  return dateKey(date).slice(0, 7);
};

// The month's last Saturday, or the last one before classes end for the year.
const openingDay = (month, lastClass) => {
  const end = [plusDays(`${monthAfter(month, 1)}-01`, -1), lastClass].sort()[0];
  return plusDays(end, -((at(end).getDay() - SATURDAY + 7) % 7));
};
const listOf = new Intl.ListFormat('es', { type: 'conjunction' });
const namesOf = (months) => listOf.format(months.map((month) => at(`${month}-01`).toLocaleDateString('es', { month: 'long' })));

// { month, name, after, opens, closes }: its postcards are the ones that came after `after` and
// up to `opens`; the last day to play is `closes`, a Sunday. Null when there's no class then.
// `classes` are the section's class dates for the year, in order.
export const retoOf = (month, classes) => {
  if (month < FIRST_MONTH || !classes.length || month > classes.at(-1).slice(0, 7)) return null;
  const opens = openingDay(month, classes.at(-1));
  let closes = plusDays(opens, 8);
  while (classes.at(-1) > closes && classes.filter((c) => c > opens && c <= closes).length < MIN_CLASSES) closes = plusDays(closes, 7);
  // The year's last month is too short for ten postcards, so its reto has two months in it.
  const months = month === classes.at(-1).slice(0, 7) ? 2 : 1;
  return {
    month,
    name: namesOf(Array.from({ length: months }, (_, i) => monthAfter(month, i + 1 - months))),
    after: openingDay(monthAfter(month, -months), classes.at(-1)),
    opens,
    closes,
  };
};

// The reto open today, or null; and the next one to open.
export const retosNow = (classes, today) => {
  const month = today.slice(0, 7);
  const near = [-1, 0, 1, 2].map((n) => retoOf(monthAfter(month, n), classes)).filter(Boolean);
  return { open: near.findLast((r) => r.opens <= today && today <= r.closes) || null, next: near.find((r) => r.opens > today) || null };
};

// The retos that are over, newest first, to play for practice: [{ name, cards }]. The months
// before there was a game count too, and one with too few postcards joins the next. `had` is
// every postcard the class has had, with its `fecha`.
export const pastRetos = (had, classes, today, open) => {
  const past = [];
  if (!classes.length) return past;
  let after = '';
  let months = [];
  for (let month = classes[0].slice(0, 7); month <= classes.at(-1).slice(0, 7); month = monthAfter(month, 1)) {
    const opens = openingDay(month, classes.at(-1));
    if (opens > today || month === open?.month) break;
    months.push(month);
    const cards = had.filter((i) => i.fecha > after && i.fecha <= opens);
    if (cards.length < LETTERS) continue;
    past.unshift({ name: namesOf(months), cards });
    after = opens;
    months = [];
  }
  return past;
};

const shuffled = (list, random) => {
  const cards = [...list];
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
};

const wordOf = (item) => ({ es: item.word_of_the_day?.word, en: item.word_of_the_day?.translation });
// Verbs with verbs and "The ..." with "The ...", or the odd one out would be the answer.
const shapeOf = (en) => en.match(/^(to|the) /i)?.[1].toLowerCase() || 'other';
// "Land / Earth" and "The world" both answer the same word, and so do two that share a word.
const SMALL = ['the', 'to', 'up', 'of', 'for'];
const meanings = (en) => en.toLowerCase().replace('world', 'earth').split(/[^a-z]+/).filter((w) => w && !SMALL.includes(w));
const overlap = (a, b) => meanings(a).some((w) => meanings(b).includes(w));

// The three kinds of question. Each makes { ask, answer, wrong } or null if this postcard
// can't have one. `all` is every postcard there is, for the wrong answers.
const KINDS = {
  dato: ({ reto }) => (reto?.q && reto.a && reto.no?.length === 3 && reto.no.every(Boolean) ? { ask: reto.q, answer: reto.a, wrong: reto.no } : null),
  pais: (item, all, random) => {
    // `reto.pais: false` marks things many countries have; a place shared by two has no single answer.
    const codes = countriesIn(item.location);
    if (codes.length !== 1 || item.reto?.pais === false) return null;
    const others = Object.keys(COUNTRIES).filter((code) => code !== 'XX' && code !== codes[0]);
    return { ask: '¿De qué país viene esta postal?', answer: COUNTRIES[codes[0]], wrong: shuffled(others, random).slice(0, 3).map((code) => COUNTRIES[code]) };
  },
  palabra: (item, all, random) => {
    const { es, en } = wordOf(item);
    if (!es || !en) return null;
    const wrong = [];
    shuffled(all, random).forEach((other) => {
      const option = wordOf(other).en;
      if (wrong.length < 3 && option && shapeOf(option) === shapeOf(en) && ![en, ...wrong].some((w) => overlap(w, option))) wrong.push(option);
    });
    return wrong.length === 3 ? { ask: '¿Qué significa esta palabra?', word: es, answer: en, wrong } : null;
  },
};
const ORDER = ['dato', 'pais', 'palabra', 'dato', 'pais', 'palabra', 'dato', 'pais', 'palabra', 'dato'];

// Ten questions from `cards`, each about another postcard. The same `seed` always gives the
// same ten, so starting over doesn't bring easier ones.
export const makeLetters = (cards, all, seed) => {
  const random = seeded((seedOf(seed) % 2147483645) + 1);
  random(); // the first number of a small seed is always small
  let left = shuffled(cards, random);
  const letters = [];
  const take = (kind) =>
    left.some((item) => {
      const made = KINDS[kind](item, all, random);
      if (!made) return false;
      left = left.filter((other) => other !== item);
      letters.push({ kind, item, title: item.titulo || mainCountry(item.location), ...made, options: shuffled([made.answer, ...made.wrong], random) });
      return true;
    });
  ORDER.forEach((kind) => [kind, ...Object.keys(KINDS)].some(take));
  return shuffled(letters, random);
};

export const newSeed = () => `${Math.random()}`; // for playing again, with other questions

// Saves the first try and pays it, together, so it can never pay twice. Gives back what is
// saved, which is an earlier try if there was one.
export const saveReto = async (uid, month, right) => {
  let saved;
  await saveToProfile(uid, (data) => {
    saved = data.progress?.cartero?.[month];
    if (saved) return {};
    const { passes, boosts } = prizeFor(right);
    saved = { right, passes, boosts, at: new Date().toISOString() };
    return { progress: { cartero: { [month]: saved } }, passCards: increment(passes), timeBoosts: increment(boosts) };
  });
  return saved;
};
