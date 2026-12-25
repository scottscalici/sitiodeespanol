import { parseIds } from './gramaticaIds';
import { categoryOf, findCategory, fold, mainPageFor, normalizeGrammarId, topicHref, topicWords } from './grammarPages';

// "Categoría: resto" files a line under that category. The part before the colon
// has to name a real one; otherwise the colon is just part of the sentence.
const PREFIX = /^([^:]{2,70}):\s*(.*)$/;

// A review of a whole chapter isn't about any one topic.
const CHAPTER = /^(repaso (de |del )?)?(la )?(lecci[oó]n|cap[ií]tulo|unidad)\s*\d/i;

// Splits one saved day of the sequencer (`{ introText, repasoText, enlaces, recursos }`)
// into dictionary entries, one per topic:
//   { category, href, senses: [{ type, text }], crossRefs: [{ id, title }] }
// category is null for a line that belongs to no topic ("Lección 2"). Returns [] for
// a day with nothing on it. `pages` is every grammar_pages doc.
//
// Each line goes to the topic it names, or else to the topic of the note it has most
// words in common with, the day's own notes first. recursos only helps to tell topics apart: the
// sequencer adds one with every note ticked and never takes it off, so old topics
// stay on it for days and it can't decide anything by itself.
export function buildDictionaryEntries(lesson, pages) {
  const byId = new Map(pages.map((p) => [p.id, p]));
  const categories = [...new Set(pages.map(categoryOf))];
  const linked = [...new Set(parseIds(lesson.enlaces).map(normalizeGrammarId))].map((id) => byId.get(id)).filter(Boolean);
  const listed = [...new Set(parseIds(lesson.recursos).map((r) => findCategory(r, categories)).filter(Boolean))];
  const linkedCategories = [...new Set(linked.map(categoryOf))];
  const dayCategories = linkedCategories.length ? linkedCategories : listed;

  const closest = (said, notes, names, enough = () => true) => {
    let best = null;
    const consider = (category, words) => {
      const shared = [...words].filter((w) => said.has(w)).length;
      const extra = [...topicWords(category)].filter((w) => !said.has(w)).length;
      const score = shared * 10 - extra;
      if (shared && enough(shared) && (!best || score > best.score)) best = { category, score };
    };
    notes.forEach((p) => consider(categoryOf(p), topicWords(`${p.title} ${p.id} ${categoryOf(p)}`)));
    names.forEach((c) => consider(c, topicWords(c)));
    return best?.category;
  };

  const topicOf = (text) => {
    if (CHAPTER.test(text)) return null;
    const said = topicWords(text);
    return (
      closest(said, linked, listed) ||
      closest(said, pages, [], (shared) => shared > 1 || shared === said.size) ||
      (dayCategories.length === 1 ? dayCategories[0] : null)
    );
  };

  // "Pretérito perfecto de subjuntivo" is a note, not a topic, so a linked note that
  // has every word of the name comes before a topic that has only some of them.
  const topicNamed = (name) => {
    const said = topicWords(name);
    return (
      categories.find((c) => fold(c) === fold(name)) ||
      closest(said, linked, [], (shared) => shared === said.size) ||
      findCategory(name, categories)
    );
  };

  // The heading can stand in for the name only if it says the same thing: under
  // "Pretérito perfecto y pluscuamperfecto", "Pluscuamperfecto: formación" keeps its name.
  const saysIt = (name, category) => {
    const said = topicWords(name);
    return [...topicWords(category.replace(/\(.*?\)/g, ''))].every((w) => said.has(w));
  };

  const sensesOf = (type, text) => {
    const senses = [];
    let heading = null;
    (text || '').split('\n').map((l) => l.trim()).filter(Boolean).forEach((line) => {
      const [, name, rest] = line.match(PREFIX) || [];
      const named = name && topicNamed(name);
      if (named && !rest) {
        // "Presente de subjuntivo:" alone is a heading for the lines under it.
        heading = named;
        return;
      }
      if (named) heading = null;
      const sense = { type, category: named || heading || topicOf(line), text: named && saysIt(name, named) ? rest.replaceAll(`; ${name}: `, '; ') : line };
      const before = senses.at(-1);
      // A list typed on several lines ("regulares," / "irregulares") reads as one.
      if (before?.text.endsWith(',') && before.category === sense.category) before.text += ` ${sense.text}`;
      else senses.push(sense);
    });
    return senses;
  };

  const senses = [...sensesOf('introducir', lesson.introText), ...sensesOf('repasar', lesson.repasoText)];
  const topics = [...new Set([...senses.map((s) => s.category), ...linkedCategories])];
  if (!topics.length) topics.push(...listed);

  return topics.map((category) => {
    const main = category && mainPageFor(category, pages);
    return {
      category,
      href: category && topicHref(category, pages),
      senses: senses.filter((s) => s.category === category).map(({ type, text }) => ({ type, text })),
      // The heading already goes to the topic's main page.
      crossRefs: linked
        .filter((p) => categoryOf(p) === category && !(p.type === 'landing' && p.id === main?.id))
        .map((p) => ({ id: p.id, title: p.title || p.id })),
    };
  });
}
