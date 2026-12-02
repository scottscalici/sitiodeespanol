// Builds Ráfaga question sets live from the vocabulary/vocab_bundles data —
// deliberately NOT a copy stored in question_pool, so editing a word's
// definition in Vocab Vault is automatically reflected the next time a
// teacher creates a room for that section, no re-generation step needed.
// Lives as its own source (separate from the cultural trivia question_pool
// path in triviaGame.js) per the room-creator's own "Vocabulario" tab,
// which never touches question_pool at all.
import { getCachedCollection, getCachedDoc } from './firestoreCache';
import { sectionsInChapter, getChapterSections } from './vocabChapterSections';
import { isReferenceSection } from './vocabSectionLabel';
import { getTabuClue } from './vocabClue';
import { getCanonicalTextbookName } from './textbookAccess';
import { shuffle } from './triviaGame';

// Every (textbook, chapter) pair that has a real vocab_bundles doc, each
// with its own list of real (non-referencias) sections — populates the
// room-creator's textbook/chapter/section pickers without hardcoding which
// chapters exist, so a newly-published chapter shows up with no code change.
export const discoverVocabChapters = async () => {
  const bundles = await getCachedCollection('vocab_bundles');
  const byTextbook = {};
  bundles.forEach((bundle) => {
    if (!bundle.textbook || !bundle.chapter) return;
    const textbook = getCanonicalTextbookName(bundle.textbook);
    const sections = getChapterSections(bundle).filter((s) => !isReferenceSection(s));
    if (sections.length === 0) return;
    if (!byTextbook[textbook]) byTextbook[textbook] = [];
    byTextbook[textbook].push({ bundleId: bundle.id, chapter: bundle.chapter, sections });
  });
  Object.values(byTextbook).forEach((chapters) =>
    chapters.sort((a, b) => Number(a.chapter) - Number(b.chapter))
  );
  return byTextbook;
};

// Every word in the given chapter's bundle whose secciones (scoped to THIS
// chapter — see sectionsInChapter's own reasoning) intersects the selected
// sections, paired with its clue. Drops any word with no usable clue, same
// as the one-off generator script this replaces — a word authored only
// with the older map-shaped context (no .definition) or with no nivel2 at
// all just can't produce a fair question.
export const getWordsForSections = async (selectedBundleId, selectedSections) => {
  const bundle = await getCachedDoc('vocab_bundles', selectedBundleId);
  if (!bundle?.words) return [];
  const sectionSet = new Set(selectedSections);
  const words = [];
  bundle.words.forEach((w) => {
    const secs = sectionsInChapter(w.metadata?.secciones, bundle.chapter);
    if (!secs.some((s) => sectionSet.has(s))) return;
    const clue = getTabuClue(w.definiciones?.nivel2);
    if (!w.palabra || !clue) return;
    words.push({ palabra: w.palabra, clue });
  });
  return words;
};

// Randomly samples `count` words (capped to however many are actually
// available) and builds each into the same {clue, options, correctIndex}
// shape the cultural trivia path builds from question_pool entries — 3
// distractors drawn from the REST of this same selection, so every
// distractor is a word from the same textbook/section(s) the teacher chose,
// never a random unrelated word.
export const buildVocabQuestionSet = (words, count) => {
  const picked = shuffle(words).slice(0, Math.min(count, words.length));
  return picked.map((w, i) => {
    const distractorPool = words.filter((o) => o.palabra !== w.palabra).map((o) => o.palabra);
    const distractors = shuffle(distractorPool).slice(0, 3);
    const options = shuffle([w.palabra, ...distractors]);
    return {
      id: `vocab_${i}_${w.palabra}`,
      clue: w.clue,
      category: '',
      image: null,
      options,
      correctIndex: options.indexOf(w.palabra),
    };
  });
};
