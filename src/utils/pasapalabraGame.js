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

export const ALL_LETTERS = 'ABCDEFGHIJLMNÑOPQRSTUVXYZ'.split('');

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
    const letter = (c.letter || c.answer?.[0] || '').toUpperCase();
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

const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);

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

  const distractorPool = letterClues.filter((c) => c.id !== clue.id).map((c) => c.answer);
  const distractors = shuffle([...new Set(distractorPool)]).slice(0, 3);
  const options = shuffle([clue.answer, ...distractors]);

  return { clue, options, correctIndex: options.indexOf(clue.answer) };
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
