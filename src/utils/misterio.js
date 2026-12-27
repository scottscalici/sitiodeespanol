// The weekly mystery word: answer the clues, and the first letters of the answers
// spell it. Pure rules only (no Firestore, no React). A puzzle keeps its own copy
// of the clues, so later changes to the bank never touch it.

export const DEFAULT_SETTINGS = {
  name: 'Miércoles Misterioso',
  weekday: 3, // 0 = Sunday
  pointsPerClue: 2,
  pointsWord: 10,
  wordTries: 3,
  earlyBonus: 0, // 0 = off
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
  const mystery = lettersOf(word).join('');
  const byLetter = {};
  bank.forEach((c) => {
    const answer = plain(c.answer);
    const letter = answer[0];
    if (!answer || !c.clue || c.excludeFromLetterGame || (c.type || 'empieza') !== 'empieza') return;
    if (plain(c.letter || c.answer)[0] !== letter) return;
    if (alike(answer.replace(/ /g, ''), mystery) || givesItAway(c.clue, answer) || givesItAway(c.clue, mystery)) return;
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

// The exact moment that day begins in Michigan (four or five hours behind).
export const opensAt = (date) => [4, 5].map((h) => new Date(`${date}T0${h}:00:00Z`)).find((d) => today(d) === date);

export const formatDate = (date, options = { weekday: 'long', day: 'numeric', month: 'long' }) =>
  noon(date).toLocaleDateString('es', { timeZone: 'UTC', ...options });
