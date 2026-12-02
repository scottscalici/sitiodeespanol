import { isReferenceSection } from './vocabSectionLabel';

// A word embedded in a vocab_bundles snapshot carries its FULL
// metadata.secciones — including tags from any OTHER chapter it also
// repeats in (publishChapters embeds the word's complete current doc, not
// a copy trimmed to just this chapter) — so anything treating a word as
// "belonging to this chapter's section X" must first narrow secciones
// down to only the entries that actually belong to the chapter in
// question. A section string is "<chapter>.<subsection>" (including
// "<chapter>.referencias"), so the chapter is always the part before the
// first "." — see VocabPage.jsx's own List View grouping, which uses this
// exact same filter.
export const sectionsInChapter = (secciones, chapter) => {
  const ch = String(chapter ?? '').trim();
  // `secciones` is supposed to always be an array (see CLAUDE.md's
  // `vocabulary` schema), but a hand-entered or older doc can still have it
  // as a bare string — normalize instead of letting `.filter` throw and
  // take down every caller that aggregates across many words at once (this
  // is exactly the blank-screen/empty-dropdown landmine CLAUDE.md warns
  // about: it bit Ráfaga's whole room-creation screen for Descubre 1
  // Capítulo 3, since one throw here rejected its entire Promise.all).
  const list = Array.isArray(secciones) ? secciones : secciones ? [secciones] : [];
  return list.filter((s) => typeof s === 'string' && s.split('.')[0] === ch);
};

// Every section a vocab_bundles doc actually has, sorted numbered-sections
// first (low to high) then any "referencias" section last — same order
// VocabPage.jsx's List View uses.
export function getChapterSections(bundle) {
  if (!bundle?.words) return [];
  const set = new Set();
  bundle.words.forEach((w) => {
    sectionsInChapter(w.metadata?.secciones, bundle.chapter).forEach((s) => set.add(s));
  });
  return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

// The chapter's first real (non-referencias) section, e.g. "9.1" — used
// for a "jump straight into the chapter" shortcut. Falls back to whatever
// section sorts first if a chapter somehow has only a referencias section.
export function getFirstChapterSection(bundle) {
  const sections = getChapterSections(bundle);
  const numbered = sections.filter((s) => !isReferenceSection(s));
  return numbered[0] || sections[0] || null;
}
