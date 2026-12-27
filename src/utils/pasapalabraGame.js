import { osaDistance } from './textDistance';

// Pure game logic shared across every Pasapalabra-family game — no
// Firestore, no React, no UI. Deliberately written this way so a future
// room/class/show mode can call the SAME functions a solo page calls today;
// only the wiring around "whose turn", "how many players", and "where the
// score goes" differs per mode, never how a letter/clue/distractor gets
// picked or how a run is scored. See CLAUDE.md's Pasapalabra section for
// the bigger-picture plan this is the first piece of.

// K and W are skipped entirely by the letter games (Silla Azul, Rosco) —
// there's no reasonable "empieza por K/W" Spanish vocabulary to sustain a
// full game on those letters. An answer starting with K/W can still live in
// a theme pack (e.g. KIWI) for Una de Cuatro/Palabras Cruzadas, which don't
// care about the first letter at all.
export const LETTER_GAME_SKIP_LETTERS = new Set(['K', 'W']);

// Same "Contiene la ___" treatment the real show gives these — too few
// genuine Spanish words start with them to sustain a fair "empieza por"
// slot, so the letter games draw from each clue's 'contiene' pool instead
// of 'empieza' for exactly these five. Every other letter is empieza-only.
export const CONTAINS_MODE_LETTERS = new Set(['Ñ', 'Q', 'X', 'Y', 'Z']);

const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);
const stripAccents = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export const ALL_LETTERS = 'ABCDEFGHIJLMNÑOPQRSTUVXYZ'.split('');

// ÁRBOL plays under the A; the Ñ is its own letter.
const plainLetter = (letter) => {
  const upper = letter.toUpperCase();
  return upper === 'Ñ' ? upper : stripAccents(upper);
};

// A clue counts toward a letter's pool if its own `letter` matches AND its
// `type` fits how that letter is played. For a normal letter that's
// 'empieza' only. For a CONTAINS_MODE_LETTERS letter it's EITHER an
// explicit 'contiene' clue OR a plain 'empieza' one for that same letter —
// a word that starts with Q trivially also contains a Q, and since no clue
// text here ever references position ("starts with"/"contains" is purely
// the on-screen prompt, not baked into the wording), an empieza-tagged
// clue reads just as naturally as a "Contiene la Q" question. Excluding
// those would just be throwing away perfectly good questions for no real
// reason.
export const cluesByLetter = (allClues) => {
  const byLetter = {};
  allClues.forEach((c) => {
    // Opt a specific clue out of every letter game (Silla Azul, Rosco) while
    // leaving it fully usable by a theme-pack game (Una de Cuatro, Palabras
    // Cruzadas), which never calls this function at all. For a proper noun
    // like a country/place name that reads oddly as a guess-the-word answer
    // but is still good content for a themed pack later — set this instead
    // of deleting the clue.
    if (c.excludeFromLetterGame) return;
    const letter = plainLetter(c.letter || c.answer?.[0] || '');
    if (!letter || LETTER_GAME_SKIP_LETTERS.has(letter)) return;
    const type = c.type || 'empieza';
    const allowedTypes = CONTAINS_MODE_LETTERS.has(letter) ? ['empieza', 'contiene'] : ['empieza'];
    if (!allowedTypes.includes(type)) return;
    if (!byLetter[letter]) byLetter[letter] = [];
    byLetter[letter].push(c);
  });
  return byLetter;
};

// Letters with at least `minClues` clues are "playable" — offering a
// thin letter would run the real risk of a student clearing the whole
// pool before getting two misses, which isn't a real loss condition.
export const playableLetters = (byLetter, minClues = 15) =>
  Object.keys(byLetter).filter((l) => (byLetter[l]?.length || 0) >= minClues);

// Picks two DIFFERENT random playable letters for the student to choose
// between (Silla Azul's opening screen). Returns [] if fewer than 2
// letters currently qualify — the caller is responsible for surfacing
// that as "not enough content yet" rather than crashing on undefined.
export const pickTwoLetters = (byLetter, minClues = 15) => {
  const candidates = playableLetters(byLetter, minClues);
  if (candidates.length < 2) return [];
  const shuffled = [...candidates].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, 2);
};


const plainWord = (word) => stripAccents(word).toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();

// One turn's full draw: a clue not yet used this run, plus a 4-option
// multiple-choice set built from OTHER answers sharing the same letter —
// so the teacher never authors a single distractor by hand. Returns null
// once every clue for this letter has been used (the pool ran dry before
// two misses — a rare but real possibility on a thin-ish letter), which
// the caller should treat as "run ends here" rather than a crash.
export const drawTurn = (letterClues, usedIds) => {
  const available = letterClues.filter((c) => !usedIds.has(c.id));
  if (available.length === 0) return null;
  const clue = available[Math.floor(Math.random() * available.length)];

  const alsoRight = new Set([clue.answer, ...(clue.alternates || [])].map(plainWord));
  const distractorPool = letterClues.map((c) => c.answer).filter((answer) => !alsoRight.has(plainWord(answer)));
  const distractors = shuffle([...new Set(distractorPool)]).slice(0, 3);
  const options = shuffle([clue.answer, ...distractors]);

  return { clue, options, correctIndex: options.indexOf(clue.answer) };
};

// --- Una de Cuatro --------------------------------------------------------
//
// Four words stay on the board. After each question only its right answer
// leaves, and one new word takes its place; the other three don't move. So a
// board is four clues, and `correctIndex` says which one is being asked.

const wordsFor = (clue) => [clue.answer, ...(clue.alternates || [])].map(plainWord);
// Two words can share the board if neither would also be right for the other's clue.
const canShare = (a, b) => !wordsFor(a).includes(plainWord(b.answer)) && !wordsFor(b).includes(plainWord(a.answer));

// Any of the four can be next, the new one included, so the change is no hint.
const ask = (board) => ({ board, correctIndex: Math.floor(Math.random() * board.length) });

// Null when the theme doesn't have four different words.
export const dealFour = (pool) => {
  const board = [];
  shuffle(pool).forEach((clue) => {
    if (board.length < 4 && board.every((other) => canShare(clue, other))) board.push(clue);
  });
  return board.length === 4 ? ask(board) : null;
};

// `usedIds` = the clues already asked, this one too. When every word has been
// out, old ones come back, but never the one that just left.
export const replaceAnswer = ({ board, correctIndex }, pool, usedIds) => {
  const gone = board[correctIndex];
  const staying = board.filter((_, i) => i !== correctIndex);
  const fits = shuffle(pool.filter((c) => canShare(c, gone) && staying.every((other) => canShare(c, other))));
  const usedWords = new Set(pool.filter((c) => usedIds.has(c.id)).map((c) => plainWord(c.answer)));
  const next = fits.find((c) => !usedWords.has(plainWord(c.answer))) || fits[0];
  return next ? ask(board.map((c, i) => (i === correctIndex ? next : c))) : dealFour(pool);
};

// Silla Azul's own run state machine: correct advances the score, wrong
// (including a timeout, which the caller reports identically to a wrong
// tap) advances the miss count, and the run ends at MISS_LIMIT misses.
// Kept as a tiny pure reducer — the solo page owns the actual useState,
// this just answers "given the current state and an outcome, what's next".
export const MISS_LIMIT = 2;

export const applyTurnResult = (state, wasCorrect) => {
  if (wasCorrect) {
    return { score: state.score + 1, misses: state.misses, isOver: false };
  }
  const misses = state.misses + 1;
  return { score: state.score, misses, isOver: misses >= MISS_LIMIT };
};

// --- El Rosco -------------------------------------------------------------

const ROSCO_MAX_LENGTH = 11;

// One clue per letter, in order. Typed answers, so single words of a reasonable
// length whenever that letter has any.
export const drawRosco = (byLetter) =>
  ALL_LETTERS.flatMap((letter) => {
    const pool = byLetter[letter] || [];
    const typable = pool.filter((c) => !c.answer.includes(' ') && c.answer.length <= ROSCO_MAX_LENGTH);
    const [clue] = shuffle(typable.length ? typable : pool);
    return clue ? [{ letter, clue }] : [];
  });

// Accents, capitals and a leading article never matter, and one slip in a long
// word is forgiven: the show is spoken, so spelling isn't what's being tested.
const withoutArticle = (word) => plainWord(word).replace(/^(el|la|los|las|un|una) /, '');
export const saysWord = (typed, answer) => {
  const said = withoutArticle(typed);
  const word = withoutArticle(answer);
  return !!said && (said === word || (word.length >= 6 && osaDistance(said, word) === 1));
};

export const isRoscoAnswer = (typed, clue) => [clue.answer, ...(clue.alternates || [])].some((answer) => saysWord(typed, answer));

// --- Themes (Una de Cuatro, Palabras Cruzadas) ------------------------------

export const cluesByTheme = (clues) => {
  const byTheme = {};
  clues.forEach((c) => (c.themes || []).forEach((theme) => (byTheme[theme] ||= []).push(c)));
  return byTheme;
};

// A few random themes with enough clues to choose from.
export const pickThemes = (byTheme, minClues, count = 4) =>
  shuffle(Object.keys(byTheme).filter((theme) => byTheme[theme].length >= minClues)).slice(0, count);

// --- Palabras Cruzadas ------------------------------------------------------

export const BOARD_WORDS = 6;

const halves = (clue) => clue.split.split('-');

// Spaces are left out: OSO-POLAR is split where its space was.
const joined = (start, end) => (start + end).replace(/ /g, '');
export const joinedAnswers = (clues) => new Set(clues.map((c) => joined(c.answer, '')));

export const splitClues = (clues) => clues.filter((c) => c.split && halves(c).every((half) => half.length <= 12));

// Words whose halves can only be joined one way: no repeated half, and no
// beginning that makes another real answer with somebody else's ending.
export const drawBoard = (pool, usedIds, allAnswers) => {
  const chosen = [];
  shuffle(pool.filter((c) => !usedIds.has(c.id))).forEach((clue) => {
    if (chosen.length === BOARD_WORDS) return;
    const [start, end] = halves(clue);
    const clashes = chosen.some((other) => {
      const [otherStart, otherEnd] = halves(other);
      return start === otherStart || end === otherEnd || allAnswers.has(joined(start, otherEnd)) || allAnswers.has(joined(otherStart, end));
    });
    if (!clashes) chosen.push(clue);
  });
  const tiles = shuffle(
    chosen.flatMap((clue) => halves(clue).map((text, i) => ({ id: `${clue.id}-${i}`, clueId: clue.id, isStart: i === 0, text })))
  );
  return { clues: chosen, tiles };
};
