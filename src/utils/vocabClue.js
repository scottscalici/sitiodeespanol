// The vocab collection has words in two different shapes for
// definiciones.nivelN, depending on which tool/import created them:
// - VocabVault (the current admin editor) saves an ARRAY of lines: [0] is
//   the definition (a paraphrase written to describe the word WITHOUT using
//   it), [1], when present, is an added example sentence showing the word
//   in context. [0] is the one that's actually safe to show as a
//   taboo-style clue — [1] is written specifically to use the target word,
//   so preferring it reliably leaks the answer into its own clue.
// - Older/AI-imported words instead store a MAP with named `definition` and
//   `context` fields — for that shape, `definition` is the intended clue
//   (a paraphrase a student can guess from), not the example sentence.
// Shared by VocabPage's own Tabú view and the Ráfaga vocab question
// generator (src/utils/vocabTriviaGenerator.js) so both read a word's clue
// identically — reading nivel2 as if it were always the array shape (e.g.
// nivel2?.[1]) silently returns undefined for every map-shaped word.
export const getTabuClue = (nivel2) => {
  if (Array.isArray(nivel2)) return nivel2[0] || nivel2[1] || null;
  if (nivel2 && typeof nivel2 === 'object') return nivel2.definition || nivel2.context || null;
  return null;
};
