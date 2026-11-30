import { parseIds } from './gramaticaIds';

// Matches how Estructura.jsx/GrammarNoteViewer.jsx resolve a stored
// enlaces id against a grammar_pages doc id.
const normalizeGrammarId = (raw) => raw.trim().toLowerCase().replace(/\s+/g, '_');

// Case/accent-insensitive key for grouping category names a teacher may
// type slightly differently day to day ("Posesivos" vs "posesivos
// tónicos" vs "POSESIVOS", or GramaticaSequencer's own lowercased
// recursos slug).
const categoryKey = (str) =>
  (str || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase();

// A plain-text category (typed into recursos, e.g. "mandatos") rarely
// matches a real grammar_pages category string verbatim (e.g. "Mandatos
// informales (tú)") — one contains the other instead. Every place that
// decides "is this enlace/recurso the same category as that one" needs
// this same fuzzy check, not strict equality, or a correctly-typed
// recursos value silently fails to resolve its own linked notes at all.
const categoryMatches = (a, b) => {
  const ka = categoryKey(a);
  const kb = categoryKey(b);
  return ka === kb || (ka && kb && (ka.includes(kb) || kb.includes(ka)));
};

// A line can open with "Categoría: resto" (or "Category: ...") to file it
// under a different category than whatever this day's content defaults
// to — the one authoring convention this card introduces, for a day that
// introduces one grammar topic and reviews a different one. No prefix
// match → the line uses the day's default/primary category.
const CATEGORY_PREFIX = /^([^:]{2,40}):\s*(.+)$/;

const parseLine = (line, defaultCategory) => {
  const match = line.match(CATEGORY_PREFIX);
  if (match) return { category: match[1].trim(), text: match[2].trim() };
  return { category: defaultCategory, text: line };
};

const splitLines = (text) => (text || '').split('\n').map((l) => l.trim()).filter(Boolean);

// Builds the dictionary-style entries for one gramática_master day row
// (`{ introText, repasoText, enlaces, recursos }`). `pagesById` is a Map of
// every grammar_pages doc, keyed by its id-normalized doc id — see
// Estructura.jsx, which fetches the whole collection once and reuses it
// here instead of a per-id Firestore read.
//
// Returns null when no category can be determined at all (no recursos and
// no enlaces resolve to a known category) — the caller should fall back to
// plain, undecorated Introducir/Repasar text in that case rather than
// guess at a headword.
export function buildDictionaryEntries(lesson, pagesById) {
  const enlaces = parseIds(lesson.enlaces).map((id) => {
    const page = pagesById.get(normalizeGrammarId(id));
    return { id, title: page?.title || id, category: page?.category || null, type: page?.type || null };
  });
  const recursos = parseIds(lesson.recursos);

  // recursos is already a plain category name (see GramaticaSequencer's
  // toggleRecurso), so it's the day's own stated list of categories —
  // falling back to whatever the linked notes resolve to only if a
  // teacher filled in enlaces without ever touching recursos.
  const dayCategories = recursos.length > 0
    ? recursos
    : [...new Set(enlaces.map((e) => e.category).filter(Boolean))];

  if (dayCategories.length === 0) return null;

  const primaryCategory = dayCategories[0];

  // recursos is stored as a lowercased slug — prefer a linked page's own
  // .category value (real casing/accents) as the display headword
  // whenever one matches; fall back to the recursos text itself only when
  // nothing links to it yet.
  const displayNameFor = (raw) => {
    const matchingPage = enlaces.find((e) => e.category && categoryMatches(e.category, raw));
    return matchingPage?.category || raw;
  };

  // A line's own prefix text ("Posesivos") often won't exactly match the
  // day's longer category name ("posesivos tónicos") — prefer whichever
  // of the day's own known categories contains/is-contained-by it.
  const canonicalize = (raw) => {
    const known = dayCategories.find((c) => categoryMatches(c, raw));
    return displayNameFor(known || raw);
  };

  const senses = [
    ...splitLines(lesson.introText).map((line) => ({ type: 'introducir', ...parseLine(line, primaryCategory) })),
    ...splitLines(lesson.repasoText).map((line) => ({ type: 'repasar', ...parseLine(line, primaryCategory) })),
  ].map((s) => ({ ...s, category: canonicalize(s.category) }));

  if (senses.length === 0) return null;

  // Group into entries, preserving first-appearance order (introducing
  // senses already come before reviewing senses from the spread above).
  const order = [];
  const byKey = new Map();
  senses.forEach((sense) => {
    const key = categoryKey(sense.category);
    if (!byKey.has(key)) {
      order.push(key);
      byKey.set(key, { category: sense.category, senses: [] });
    }
    byKey.get(key).senses.push({ type: sense.type, text: sense.text });
  });

  return order.map((key) => {
    const entry = byKey.get(key);
    const landing = enlaces.find((e) => e.type === 'landing' && categoryKey(e.category) === key);
    const crossRefs = enlaces.filter((e) => e.type !== 'landing' && categoryKey(e.category) === key);
    return {
      category: entry.category,
      landingPageId: landing?.id || null,
      senses: entry.senses,
      crossRefs,
    };
  });
}
