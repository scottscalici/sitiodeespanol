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

  // Several of a day's own categories can legitimately relate to each
  // other — a compound name ("Pretérito e Imperfecto") literally contains
  // a shorter one ("Imperfecto") as a substring, and a teacher may list
  // both as separate recursos the same day. Matching something against
  // ALL day categories independently (the simple categoryMatches check
  // alone) would attach it to EVERY one that loosely contains or is
  // contained by it — confirmed against real data: a single linked note
  // was showing up under three different headword cards at once.
  // Preferring whichever day category is closest in length (an exact
  // match has zero length difference, so it always wins outright) keeps
  // it on the one entry it actually belongs to.
  const bestDayCategoryFor = (raw) => {
    const candidates = dayCategories.filter((c) => categoryMatches(c, raw));
    if (candidates.length === 0) return null;
    return candidates.reduce((best, c) =>
      Math.abs(categoryKey(c).length - categoryKey(raw).length) < Math.abs(categoryKey(best).length - categoryKey(raw).length)
        ? c
        : best
    );
  };

  const senses = [
    ...splitLines(lesson.introText).map((line) => ({ type: 'introducir', ...parseLine(line, primaryCategory) })),
    ...splitLines(lesson.repasoText).map((line) => ({ type: 'repasar', ...parseLine(line, primaryCategory) })),
  ];

  // Bucket each sense under whichever of the day's own categories it best
  // matches (a "Categoría:" prefix, or the day's default/primary category
  // when a line has none — see parseLine). A prefix matching none of them
  // keeps its own raw text as a one-off orphan bucket, picked up below.
  const senseBucketsByKey = new Map(); // categoryKey -> { raw, senses: [] }
  senses.forEach((sense) => {
    const known = bestDayCategoryFor(sense.category) || sense.category;
    const key = categoryKey(known);
    if (!senseBucketsByKey.has(key)) senseBucketsByKey.set(key, { raw: known, senses: [] });
    senseBucketsByKey.get(key).senses.push({ type: sense.type, text: sense.text });
  });

  // Each enlace attaches to exactly ONE entry — whichever day category it
  // best matches — never more than one, for the same reason senses are
  // bucketed this way above. An enlace matching none of the day's
  // categories at all is left out entirely, same as before.
  const enlacesByKey = new Map(); // categoryKey -> enlace[]
  enlaces.forEach((e) => {
    if (!e.category) return;
    const known = bestDayCategoryFor(e.category);
    if (!known) return;
    const key = categoryKey(known);
    if (!enlacesByKey.has(key)) enlacesByKey.set(key, []);
    enlacesByKey.get(key).push(e);
  });

  // recursos is stored as a lowercased slug — prefer a linked page's own
  // .category value (real casing/accents) as the display headword
  // whenever this entry has a note of its own linked; fall back to the
  // recursos text itself when it doesn't (never borrow a NEIGHBORING
  // entry's enlace just because it loosely relates — that previously
  // relabeled an empty "Pretérito" entry as "Pretérito e Imperfecto"
  // purely because some OTHER entry's linked note happened to match).
  const displayNameFor = (raw, attachedEnlaces) => (attachedEnlaces || []).find((e) => e.category)?.category || raw;

  // One entry per day-category the teacher actually listed (recursos, or
  // every distinct enlace category when recursos is empty) — built from
  // dayCategories directly (plus any orphan "Categoría:"-prefixed bucket),
  // NOT only from wherever senses happened to default to. A day spanning
  // two categories (e.g. "subjuntivo (presente)" + "subjuntivo (usos)")
  // used to collapse every sense AND every enlace lookup onto
  // dayCategories[0] alone — a category whose only content that day was
  // its enlaces (no sense line ever defaults to anything but the primary
  // category) never got an entry, so its linked notes never appeared
  // anywhere on the card even though they were saved in the Sequencer.
  const dayCategoryKeys = new Set(dayCategories.map((c) => categoryKey(c)));
  const orphanRaws = [...senseBucketsByKey.keys()]
    .filter((key) => !dayCategoryKeys.has(key))
    .map((key) => senseBucketsByKey.get(key).raw);

  const entries = [...dayCategories, ...orphanRaws]
    .map((raw) => {
      const key = categoryKey(raw);
      const entrySenses = senseBucketsByKey.get(key)?.senses || [];
      const entryEnlaces = enlacesByKey.get(key) || [];
      const landing = entryEnlaces.find((e) => e.type === 'landing');
      const crossRefs = entryEnlaces.filter((e) => e.type !== 'landing');
      return { category: displayNameFor(raw, entryEnlaces), landingPageId: landing?.id || null, senses: entrySenses, crossRefs };
    })
    .filter((entry) => entry.senses.length > 0 || entry.crossRefs.length > 0 || entry.landingPageId);

  // Estructura.jsx treats a truthy return as "render these entries" and
  // falls back to plain Introducir/Repasar text only on a falsy one — an
  // empty array is truthy in JS, so every day-category ending up with
  // nothing to show (no senses, no linked notes) must come back as null,
  // not [], or that fallback (which might still have something to show,
  // e.g. recursos chips with no resolved titles) would never run.
  return entries.length > 0 ? entries : null;
}
