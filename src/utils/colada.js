import { addDays, plain, today, weekdayOf } from './misterio';

// La Letra Colada: five pairs of words, where the second is the first plus the
// week's letter (año / baño). Pure rules only; dates and saving work like the
// mystery word's (misterio.js), except that these puzzles wait in a queue.

export const PAIRS = 5;

export const DEFAULT_SETTINGS = {
  name: 'Lunes: La Letra Colada',
  days: [1], // opening days, 0 = Sunday
  start: '2027-01-04', // the queue opens nothing before this
  pointsPerWord: 2,
  pointsHint: 1, // taken off the next word solved in that pair
  // For finishing, hints or not: a bonus for using no hints would make asking a
  // friend for the answer worth more than asking the game for help.
  pointsFinish: 10,
};

export const maxPoints = (s) => PAIRS * 2 * s.pointsPerWord + s.pointsFinish;

// --- Pairs -------------------------------------------------------------------

// Where the letter was added, or -1 if the pair doesn't work. In PERRO either R could
// be the new one: always the second.
export const addedAt = (first, second, letter) => {
  const [a, b] = [plain(first), plain(second)];
  return a ? [...b].findLastIndex((c, i) => c === letter && b.slice(0, i) + b.slice(i + 1) === a) : -1;
};

export const pairError = ({ first, second }, letter) => {
  const missing = [first, second].flatMap((w, i) => [
    !w.answer && `falta la ${i ? 'segunda' : 'primera'} palabra`,
    !w.clue && `falta la pista de la ${i ? 'segunda' : 'primera'} palabra`,
  ]).filter(Boolean);
  if (missing.length) return missing.join(' y ');
  const odd = [first, second].find((w) => !/^[A-ZÑ]+$/.test(plain(w.answer)));
  if (odd) return `«${odd.answer}» tiene que ser una sola palabra, solo con letras`;
  if (addedAt(first.answer, second.answer, letter) < 0) return `si le quitas una ${letter} a ${second.answer}, no queda ${first.answer}`;
  return '';
};

// Only the exact word counts: capitals, accents, spaces and a leading el or la don't
// matter, but the Ñ does. 'enye' = right except for that; 'other' = its partner's answer.
export const checkAnswer = (typed, answer, partner) => {
  const text = plain(typed);
  const says = (word, change = (t) => t) => [text, text.replace(/^(EL|LA) /, '')].some((t) => change(t.replaceAll(' ', '')) === change(plain(word)));
  if (says(answer)) return 'right';
  if (says(partner)) return 'other';
  return says(answer, (t) => t.replaceAll('Ñ', 'N')) ? 'enye' : 'wrong';
};

const isLetter = (letter) => /^[A-ZÑ]$/.test(letter);

// What stops a puzzle from being saved; [] when it's ready.
export const puzzleErrors = ({ letter, pairs }) => {
  const errors = [];
  if (!isLetter(letter)) errors.push('Falta la letra (una sola).');
  if (pairs.length !== PAIRS) errors.push(`Tiene ${pairs.length} parejas y deben ser ${PAIRS}.`);
  if (!isLetter(letter)) return errors;
  const seen = new Set();
  pairs.forEach((pair, i) => {
    const error = pairError(pair, letter);
    if (error) errors.push(`Pareja ${i + 1} (${pair.first.answer || '?'} / ${pair.second.answer || '?'}): ${error}.`);
    [pair.first, pair.second].map((w) => plain(w.answer)).filter(Boolean).forEach((word) => {
      if (seen.has(word)) errors.push(`${word} está dos veces.`);
      seen.add(word);
    });
  });
  return errors;
};

const text = (value) => (typeof value === 'string' ? value.trim() : '');
const toWord = (word) => ({
  answer: text(word?.answer).toLocaleUpperCase('es'),
  clue: text(word?.clue),
  alternates: Array.isArray(word?.alternates) ? word.alternates.map(text).filter(Boolean) : [],
});
export const toPuzzle = (raw) => ({
  letter: plain(text(raw?.letter)),
  pairs: (Array.isArray(raw?.pairs) ? raw.pairs : []).map((pair) => ({ first: toWord(pair?.first), second: toWord(pair?.second) })),
});
export const emptyPuzzle = () => toPuzzle({ pairs: Array.from({ length: PAIRS }, () => ({})) });

export const wordsOf = (puzzle) => puzzle.pairs.map((p) => `${p.first.answer} / ${p.second.answer}`);
const sameWords = (a, b) => a.letter === b.letter && wordsOf(a).map(plain).sort().join() === wordsOf(b).map(plain).sort().join();

// One puzzle or a list. Nothing is imported while there is any error. A puzzle that is
// already saved is left out and named in `repeated`.
export const readJson = (json, saved) => {
  let raw;
  try {
    raw = JSON.parse(json);
  } catch (err) {
    return { puzzles: [], repeated: [], errors: [`El JSON no se puede leer: ${err.message}`] };
  }
  const all = (Array.isArray(raw) ? raw : [raw]).map(toPuzzle);
  const errors = all.flatMap((p, i) => puzzleErrors(p).map((e) => `Puzzle ${i + 1}${p.letter ? ` (+${p.letter})` : ''}. ${e}`));
  if (!all.length) errors.push('El JSON no tiene ningún puzzle.');
  if (errors.length) return { puzzles: [], repeated: [], errors };
  const repeated = all.filter((p, i) => [...saved, ...all.slice(0, i)].some((other) => sameWords(p, other)));
  return { puzzles: all.filter((p) => !repeated.includes(p)), repeated, errors };
};

// --- The clue bank -------------------------------------------------------------

const clueKey = (w) => `${plain(w.answer)}|${plain(w.clue).replace(/[ .]+$/, '')}`;

// Every word of these puzzles, for the clue bank. `repeated`: the bank, or a word before
// it here, already has that answer with that same clue. The same answer with another
// clue is welcome.
export const wordsForBank = (puzzles, bank) => {
  const words = puzzles.flatMap((p) => p.pairs.flatMap((pair) => [pair.first, pair.second]));
  const seen = new Set(bank.map(clueKey));
  return words.map((w) => {
    const repeated = seen.has(clueKey(w));
    seen.add(clueKey(w));
    return { ...w, repeated };
  });
};

// The bank's own shape, under the word's own first letter, not the week's.
export const toBankClue = ({ answer, clue, alternates }) => ({
  answer, clue, letter: plain(answer)[0], type: 'empieza', themes: [], split: null, alternates,
});

const pairKey = (first, second) => `${plain(first)} ${plain(second)}`;

// Every pair hiding in the bank, by letter, the letter with the most pairs first:
// [{ letter, pairs: [{ first: { answer, clues }, second }] }], where clues are
// [{ clue, alternates }]. Leaves out phrases, plurals (casa / casas), pairs already in a
// puzzle, and the clues kept out of the letter games.
export const findPairs = (bank, puzzles) => {
  const words = new Map(); // by its letters: PAPA and PAPÁ share a place
  bank.filter((c) => !c.excludeFromLetterGame && c.answer && c.clue).forEach((c) => {
    const { answer, clue, alternates } = toWord(c);
    const letters = plain(answer);
    if (!/^[A-ZÑ]{2,}$/.test(letters)) return;
    if (!words.has(letters)) words.set(letters, new Map());
    const spellings = words.get(letters);
    if (!spellings.has(answer)) spellings.set(answer, { answer, clues: [] });
    const { clues } = spellings.get(answer);
    if (!clues.some((other) => other.clue === clue)) clues.push({ clue, alternates });
  });
  const used = new Set(puzzles.flatMap((p) => p.pairs.map((pair) => pairKey(pair.first.answer, pair.second.answer))));
  const byLetter = new Map();
  words.forEach((seconds, long) => {
    const shorter = new Map([...long].map((letter, i) => [long.slice(0, i) + long.slice(i + 1), letter]));
    shorter.forEach((letter, short) => {
      if (!words.has(short) || long === `${short}S` || used.has(pairKey(short, long))) return;
      if (!byLetter.has(letter)) byLetter.set(letter, []);
      words.get(short).forEach((first) => seconds.forEach((second) => byLetter.get(letter).push({ first, second })));
    });
  });
  return [...byLetter]
    .map(([letter, pairs]) => ({ letter, pairs: pairs.sort((a, b) => a.first.answer.localeCompare(b.first.answer, 'es')) }))
    .sort((a, b) => b.pairs.length - a.pairs.length || a.letter.localeCompare(b.letter, 'es'));
};

// --- What a student has done ---------------------------------------------------

// progress.colada[id] = { palabras: { '0': true, ... }, ayudas: { '2': true } }: the words
// solved (0 to 9, both of each pair in order) and the pairs where the hint was used. Never
// what was typed: classmates can read each other's profiles. A hint is true until a word
// has paid for it, and then false.
export const readProgress = (userData, id) => {
  const { palabras = {}, ayudas = {} } = userData?.progress?.colada?.[id] || {};
  return { words: Object.keys(palabras).map(Number), hints: Object.keys(ayudas).map(Number), unpaid: Object.keys(ayudas).filter((i) => ayudas[i]).map(Number) };
};

const marks = (list, value) => Object.fromEntries(list.map((i) => [i, value]));

// What to save and pay for `done` ({ words, hints }), given the profile as it really is:
// only what isn't marked there yet. null when there is nothing new. Points are only ever
// added: a hint takes its points off the next word of that pair, never off the total.
export const newWork = (userData, id, done, { pointsPerWord, pointsHint, pointsFinish }) => {
  const saved = readProgress(userData, id);
  const words = done.words.filter((i) => !saved.words.includes(i));
  const hints = done.hints.filter((i) => !saved.hints.includes(i));
  if (!words.length && !hints.length) return null;
  const pays = (pair) => words.some((i) => i >> 1 === pair);
  const paid = [...saved.unpaid, ...hints].filter(pays);
  const finished = words.length > 0 && saved.words.length + words.length === PAIRS * 2;
  // Left out when empty: Firestore would replace what is saved with an empty list.
  const fields = {};
  if (words.length) fields.palabras = marks(words, true);
  if (hints.length || paid.length) fields.ayudas = { ...marks(hints, true), ...marks(paid, false) };
  return {
    points: Math.max(0, words.length * pointsPerWord - paid.length * pointsHint) + (finished ? pointsFinish : 0),
    fields: { progress: { colada: { [id]: fields } } },
  };
};

// --- The queue ---------------------------------------------------------------

export const isOpen = (puzzle, now = today()) => !!puzzle.date && puzzle.date <= now;

const waitingOnes = (puzzles, now) => puzzles.filter((p) => !isOpen(p, now)).sort((a, b) => a.order - b.order);

// Gives every waiting puzzle its date: a pinned one keeps its own, and the rest take the
// opening days that are left, in order, starting tomorrow. Open ones never move. Returns
// them all by date.
export const schedule = (puzzles, { days, start }, now = today()) => {
  const waiting = waitingOnes(puzzles, now);
  const taken = new Set(waiting.filter((p) => p.pinned).map((p) => p.date));
  let day = addDays(now, 1) > start ? addDays(now, 1) : start;
  const dated = waiting.map((p, order) => {
    if (p.pinned) return { ...p, order };
    while (!days.includes(weekdayOf(day)) || taken.has(day)) day = addDays(day, 1);
    taken.add(day);
    return { ...p, order, date: day };
  });
  return [...puzzles.filter((p) => isOpen(p, now)), ...dated].sort((a, b) => a.date.localeCompare(b.date));
};

// Trades places with the puzzle before (-1) or after (1) it in the queue. Pinned ones
// aren't in line.
export const move = (puzzles, id, step, now = today()) => {
  const line = waitingOnes(puzzles, now).filter((p) => !p.pinned);
  const i = line.findIndex((p) => p.id === id);
  const other = line[i + step];
  if (i < 0 || !other) return puzzles;
  return puzzles.map((p) => (p.id === id ? { ...p, order: other.order } : p.id === other.id ? { ...p, order: line[i].order } : p));
};

export const weeksLeft = (puzzles, { days }, now = today()) => waitingOnes(puzzles, now).length / days.length;
