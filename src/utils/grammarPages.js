// Shared by every page that shows grammar notes: finding a topic by name, and
// finding the page that explains the whole topic.

export const normalizeGrammarId = (raw) => (raw || '').trim().toLowerCase().replace(/\s+/g, '_');

export const fold = (str) => (str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

// Words that say nothing about the topic. "para" is one of them on purpose: "por"
// alone already finds Por vs. Para, and "Se para eventos accidentales" isn't it.
const SMALL = new Set('a al con contra de del e el en la las los no o para que tambien un una vs y'.split(' '));

// "Se con voz pasiva" and "Se impersonal y se pasivo" share se and pasiv.
export const topicWords = (str) =>
  new Set(
    fold(str)
      .split(/[^a-z0-9]+/)
      .filter((w) => w && !SMALL.has(w))
      .map((w) => (w.length > 3 ? w.replace(/(es|s)$/, '').replace(/[aeo]$/, '') : w))
  );

export const categoryOf = (page) => page.category || 'General';
export const isEmptyNote = (page) => page.type !== 'landing' && !page.blocks?.length && !page.htmlContent;

const hrefTo = (page) => `/gramatica/${encodeURIComponent(page.id)}`;

// The page for a whole topic: its landing page (one that isn't itself listed inside
// another, like Presente's page of spelling changes), its only note, or the landing
// page that lists its notes (Mandatos for "Mandatos (nosotros y vosotros)").
export const mainPageFor = (category, pages) => {
  const own = pages.filter((p) => fold(categoryOf(p)) === fold(category));
  const landings = own.filter((p) => p.type === 'landing');
  const lists = (landing, id) => (landing.subtopics || []).some((s) => s.id === id);
  const main = landings.find((l) => !landings.some((other) => other !== l && lists(other, l.id))) || landings[0];
  if (main) return main;
  const notes = own.filter((p) => !isEmptyNote(p));
  if (notes.length === 1) return notes[0];
  return (notes.length && pages.find((p) => p.type === 'landing' && notes.every((n) => lists(p, n.id)))) || null;
};

export const topicHref = (category, pages) => {
  const main = mainPageFor(category, pages);
  return main ? hrefTo(main) : `/gramatica/categoria/${encodeURIComponent(category)}`;
};

// The real category a teacher's words name ("mandatos formales", "Presente de
// subjuntivo"), or null. All the words of one have to be in the other, and the
// category sharing the most of them wins.
export const findCategory = (name, categories) => {
  const exact = categories.find((c) => fold(c) === fold(name));
  if (exact) return exact;
  const said = topicWords(name);
  if (!said.size) return null;
  let best = null;
  categories.forEach((c) => {
    const words = topicWords(c);
    const shared = [...words].filter((w) => said.has(w)).length;
    if (!shared || (shared < words.size && shared < said.size)) return;
    const score = shared * 10 - (words.size - shared);
    if (!best || score > best.score) best = { c, score };
  });
  return best?.c || null;
};

// Every word typed has to be in the title, the topic, or how a topic's main page
// describes the note ("construya, huya"). Accents don't matter.
export const searchNotes = (query, pages) => {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const labels = {};
  pages.forEach((p) => (p.subtopics || []).forEach((s) => (labels[s.id] = `${labels[s.id] || ''} ${s.label || ''}`)));
  return pages
    .filter((p) => !isEmptyNote(p))
    .map((page) => {
      const title = fold(page.title || page.id);
      const all = `${title} ${fold(categoryOf(page))} ${fold(labels[page.id])}`;
      if (!words.every((w) => all.includes(w))) return null;
      return { page, rank: (words.every((w) => title.includes(w)) ? 0 : 2) + (page.type === 'landing' ? 0 : 1) };
    })
    .filter(Boolean)
    .sort((a, b) => a.rank - b.rank || (a.page.title || a.page.id).localeCompare(b.page.title || b.page.id))
    .map((r) => r.page);
};

// "Index card" look: cream paper with faint ruled lines.
export const PAPER = {
  backgroundColor: '#fdfaf3',
  backgroundImage: 'repeating-linear-gradient(to bottom, transparent, transparent 27px, rgba(185,28,28,0.07) 28px)',
  backgroundPosition: '0 8px',
};
