import { saysWord } from './pasapalabraGame';

// The weekly mystery word: answer the clues, and the first letters of the answers
// spell it. Pure rules only (no Firestore, no React). A puzzle keeps its own copy
// of the clues, so later changes to the bank never touch it.

export const DEFAULT_SETTINGS = {
  name: 'Miércoles Misterioso',
  weekday: 3, // 0 = Sunday
  // Any number of tries, for the clues and for the word, and no bonus for being
  // first or fast: Scott's call, so nobody gains by passing the word around.
  pointsPerClue: 4,
  pointsHelped: 2, // for a clue that already showed a letter, one or all of them
  pointsWord: 20,
};

// --- Words and letters -----------------------------------------------------

// Capitals, no accents, single spaces. The Ñ stays its own letter.
export const plain = (text) =>
  String(text || '')
    .toUpperCase()
    .normalize('NFD')
    .replace(/N\u0303/g, 'Ñ')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

export const lettersOf = (word) => [...plain(word)].filter((c) => /[A-ZÑ]/.test(c));

// Nearly the same word: OJO and OJOS, ABUELO and ABUELA, ROMPER and ROMPER CON.
const stem = (word) => word.replace(/[AEO]?S?$/, '');
export const alike = (one, other) => {
  const [a, b] = [plain(one), plain(other)].sort((x, y) => x.length - y.length);
  return a === b || b.startsWith(`${a} `) || (b.startsWith(a) && b.length - a.length <= 2) || (a.length > 3 && stem(a) === stem(b));
};

const givesItAway = (clue, word) => {
  const text = ` ${plain(clue).replace(/[^A-ZÑ0-9 ]/g, ' ')} `;
  return word.length > 3 ? text.includes(word) : text.includes(` ${word} `);
};

// --- Choosing the clues ----------------------------------------------------

// The bank's clues that can go in this puzzle, by letter.
export const usableClues = (bank, word) => {
  // REYES MAGOS: no clue may have the phrase, or either of its words.
  const mystery = [lettersOf(word).join(''), ...plain(word).split(' ')].filter((w, i) => !i || w.length > 3);
  const byLetter = {};
  bank.forEach((c) => {
    const answer = plain(c.answer);
    const letter = answer[0];
    if (!answer || !c.clue || c.excludeFromLetterGame || (c.type || 'empieza') !== 'empieza') return;
    if (plain(c.letter || c.answer)[0] !== letter) return;
    if (givesItAway(c.clue, answer) || mystery.some((w) => alike(answer.replace(/ /g, ''), w) || givesItAway(c.clue, w))) return;
    (byLetter[letter] ||= []).push(c);
  });
  return byLetter;
};

const EASY_LENGTH = 11;
const RECENT_DAYS = 84;

// When each answer was last used, from the other puzzles around this date.
export const recentAnswers = (puzzles, date) => {
  const used = {};
  puzzles.forEach((p) => {
    if (p.date === date || Math.abs(daysBetween(p.date, date)) > RECENT_DAYS) return;
    p.rows.forEach((r) => (used[plain(r.answer)] = p.date));
  });
  return used;
};

// Lower is better: not used lately first, then one short word that is easy to type.
const rank = (clue, used) => (used[plain(clue.answer)] ? 2 : 0) + (clue.answer.includes(' ') || clue.answer.length > EASY_LENGTH ? 1 : 0);

// One clue from the pool, different from the answers already in the puzzle. `skip` =
// plain answers not wanted either (the bank has several clues for some words).
export const pickClue = (pool, taken, used, skip = new Set()) => {
  const free = pool.filter((c) => !skip.has(plain(c.answer)) && !taken.some((answer) => alike(answer, c.answer)));
  if (!free.length) return null;
  const best = Math.min(...free.map((c) => rank(c, used)));
  const top = free.filter((c) => rank(c, used) === best);
  return top[Math.floor(Math.random() * top.length)];
};

export const toRow = ({ id, answer, clue, alternates }) => ({
  clueId: id,
  answer: answer.trim(),
  clue: clue.trim(),
  alternates: (alternates || []).filter(Boolean),
});

// `rows` has null where the bank ran out; `missing` says of which letter, and how many.
export const buildPuzzle = (word, byLetter, used) => {
  const letters = lettersOf(word);
  const taken = [];
  const rows = letters.map((letter) => {
    const clue = pickClue(byLetter[letter] || [], taken, used);
    if (!clue) return null;
    taken.push(clue.answer);
    return toRow(clue);
  });
  const missing = {};
  rows.forEach((row, i) => {
    if (!row) missing[letters[i]] = (missing[letters[i]] || 0) + 1;
  });
  return { rows, missing };
};

// The rows still spell the word (it may have been retyped since they were chosen).
export const spells = (word, rows) => {
  const letters = lettersOf(word);
  return letters.length > 0 && letters.length === rows.length && rows.every((r, i) => r && plain(r.answer)[0] === letters[i]);
};

// --- Checking an answer ----------------------------------------------------

// 'right', 'wrong', or 'other': a good answer that starts with another letter, so
// it would spoil the mystery word (PALTA for AGUACATE).
export const checkRow = (typed, { answer, alternates = [] }) => {
  const fits = (word) => plain(word)[0] === plain(answer)[0];
  if ([answer, ...alternates.filter(fits)].some((word) => saysWord(typed, word))) return 'right';
  return alternates.some((word) => saysWord(typed, word)) ? 'other' : 'wrong';
};

// A phrase counts with or without its spaces (REYES MAGOS, REYESMAGOS), and with or
// without an article in front.
const spellings = (text) => [plain(text), plain(text).replace(/^(EL|LA|LOS|LAS) /, '')].map((t) => lettersOf(t).join(''));
export const checkWord = (typed, word) => spellings(typed).some((said) => spellings(word).some((right) => saysWord(said, right)));

// After each wrong answer a clue shows one more letter, from the second on. The first one
// never shows: together they spell the mystery word.
export const lettersToShow = (answer) => lettersOf(answer).length - 1;
// The answer as boxes: a letter, or '' while it's hidden.
export const boxesFor = (answer, shown, knowsFirst = false) => [...answer].map((letter, i) => ((i === 0 ? knowsFirst : i <= shown) ? letter : ''));

// --- What a student has done -------------------------------------------------

// progress.misterio[date] = { filas: { '0': true, ... }, ayudas: { '3': true }, palabra: true,
// de: 9 }. `ayudas` are the clues that showed a letter after a wrong answer. Only
// which ones, never what was typed: classmates can read each other's profiles. `de` is
// how many clues there are, so the archive doesn't have to read every puzzle.
export const readProgress = (userData, date) => {
  const saved = userData?.progress?.misterio?.[date] || {};
  return { rows: Object.keys(saved.filas || {}).map(Number), helped: Object.keys(saved.ayudas || {}).map(Number), word: saved.palabra === true, total: saved.de || 0 };
};

const marks = (rows) => Object.fromEntries(rows.map((i) => [i, true]));
const progressFields = (date, { rows, helped, word, total }) => {
  const solved = { de: total };
  // Left out when empty: Firestore would replace the saved clues with an empty list.
  if (rows.length) solved.filas = marks(rows);
  if (helped.length) solved.ayudas = marks(helped);
  if (word) solved.palabra = true;
  return { progress: { misterio: { [date]: solved } } };
};

// What to save and pay for `done`, given the profile as it really is: only what isn't
// marked there yet. null when all of it was already paid.
export const newWork = (userData, date, done, { pointsPerClue, pointsHelped, pointsWord }) => {
  const saved = readProgress(userData, date);
  const rows = done.rows.filter((i) => !saved.rows.includes(i));
  const helped = done.helped.filter((i) => !saved.helped.includes(i));
  const word = done.word && !saved.word;
  if (!rows.length && !helped.length && !word) return null;
  const pays = (i) => (saved.helped.includes(i) || helped.includes(i) ? pointsHelped : pointsPerClue);
  return {
    points: rows.reduce((sum, i) => sum + pays(i), 0) + (word ? pointsWord : 0),
    fields: progressFields(date, { rows, helped, word, total: done.total }),
  };
};

// --- Dates: always the calendar in Michigan, whatever the computer's clock says

export const today = (now = new Date()) => now.toLocaleDateString('en-CA', { timeZone: 'America/Detroit' });

const noon = (date) => new Date(`${date}T12:00:00Z`);
export const addDays = (date, days) => {
  const d = noon(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const daysBetween = (a, b) => Math.round((noon(b) - noon(a)) / 86400000);

export const weekdayOf = (date) => noon(date).getUTCDay();
export const mondayOf = (date) => addDays(date, -((weekdayOf(date) + 6) % 7));

// This date if it already falls on that weekday, or the next one that does.
export const nextWeekday = (date, weekday) => addDays(date, (weekday - weekdayOf(date) + 7) % 7);

// The puzzles already open, newest first, and the date of the next one.
export const splitDates = (dates, now = today()) => ({
  open: dates.filter((d) => d <= now).sort().reverse(),
  next: dates.filter((d) => d > now).sort()[0],
});

// The exact moment that day begins in Michigan (four or five hours behind).
export const opensAt = (date) => [4, 5].map((h) => new Date(`${date}T0${h}:00:00Z`)).find((d) => today(d) === date);

export const formatDate = (date, options = { weekday: 'long', day: 'numeric', month: 'long' }) =>
  noon(date).toLocaleDateString('es', { timeZone: 'UTC', ...options });
