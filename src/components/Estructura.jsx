import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { getCachedCollection } from '../utils/firestoreCache';
import { useActiveTheme } from '../context/ThemeContext';
import { resolveCardTheme } from '../utils/resolveCardTheme';
import { CardCornerDecoration, CardOverlay } from './CardDecorations';
import { renderFormattedText } from '../utils/formattedText';
import { syllabify } from '../utils/syllabify';
import { buildDictionaryEntries } from '../utils/gramaticaDictionaryEntries';

const normalizeGrammarId = (raw) => raw.trim().toLowerCase().replace(/\s+/g, '_');

// Not decided yet which at-rest look reads better in practice — flip this
// one constant to switch the whole card:
// 'caret'  — a faint red editorial caret always sits under the "a", and a
//            handwritten red accent scribbles in above it on hover.
// 'pencil' — the label sits in muted pencil grey at rest and darkens as
//            the red accent lands on hover; no caret shown at rest.
const ACCENT_HOVER_VARIANT = 'caret';

// The card's own label — a self-correcting "gramatica" -> "gramática" —
// doubles as the card's one bit of whimsy and a demo of what the red-ink
// styling in the entries below is modeled on. Hovering ANYWHERE on the
// card (via the shared `group` class on the card root) draws the accent
// in; no React state needed, it's pure CSS.
const GramaticaLabel = () => (
  <span
    className={`inline-flex items-baseline font-sans text-xs font-black uppercase tracking-widest transition-colors duration-300 ${
      ACCENT_HOVER_VARIANT === 'pencil' ? 'text-stone-400 group-hover:text-stone-800' : 'text-stone-500'
    }`}
  >
    gram
    <span className="relative inline-block">
      <span className="transition-colors duration-300 group-hover:text-red-700">a</span>
      {ACCENT_HOVER_VARIANT === 'caret' && (
        <svg
          viewBox="0 0 10 7"
          className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2 pointer-events-none"
          aria-hidden="true"
        >
          <path
            d="M 1.2 5.8 L 5 1.4 L 8.8 5.8"
            fill="none"
            stroke="#dc2626"
            strokeOpacity="0.45"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
      {/* Faint strike-through across the bare "a" — draws in alongside the
          accent above it so the hover reads as a deliberate correction
          (strike the wrong form, write the fix above) rather than a typo. */}
      <svg
        viewBox="0 0 12 6"
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-2 pointer-events-none"
        aria-hidden="true"
      >
        <path
          d="M 0.8 4.6 L 11.2 1.6"
          fill="none"
          stroke="#dc2626"
          strokeOpacity="0.5"
          strokeWidth="1.3"
          strokeLinecap="round"
          className="transition-[stroke-dashoffset] duration-300 ease-out delay-75 [stroke-dasharray:12] [stroke-dashoffset:12] group-hover:[stroke-dashoffset:0]"
        />
      </svg>
      {/* The handwritten red-ink accent itself — bold and stamped, with a
          small offset drop-shadow so it reads as freshly pressed ink. */}
      <svg
        viewBox="0 0 14 12"
        className="absolute -top-2.5 left-1/2 -translate-x-[15%] w-4 h-3.5 overflow-visible pointer-events-none [filter:drop-shadow(1px_1.5px_0px_rgba(127,29,29,0.45))]"
        aria-hidden="true"
      >
        <path
          d="M 11.8 1.4 C 8.8 4, 5.2 7.4, 2.2 10.6"
          fill="none"
          stroke="#dc2626"
          strokeWidth="3.2"
          strokeLinecap="round"
          className="transition-[stroke-dashoffset] duration-300 ease-out [stroke-dasharray:17] [stroke-dashoffset:17] group-hover:[stroke-dashoffset:0]"
        />
      </svg>
    </span>
    tica
  </span>
);

// One dictionary-style headword entry — headword (linked to its category's
// landing note, or the category hub page if no landing note exists yet),
// a generated syllable line, numbered senses (introducing before
// reviewing, per buildDictionaryEntries), and a footer cross-reference
// line to any specific subtopic notes linked for this category.
const DictionaryEntry = ({ entry }) => (
  <article className="bg-white border border-stone-200 rounded-xl p-5 shadow-sm">
    <div className="flex flex-wrap items-baseline gap-2 mb-2">
      <Link
        to={entry.landingPageId
          ? `/gramatica/${encodeURIComponent(entry.landingPageId)}`
          : `/gramatica/categoria/${encodeURIComponent(entry.category)}`}
        className="font-serif font-black text-xl text-stone-800 hover:text-red-700 transition-colors"
      >
        {entry.category}
      </Link>
      <span className="font-serif text-base text-stone-400">
        {syllabify(entry.category)}
      </span>
    </div>

    <ol className="space-y-1.5">
      {entry.senses.map((sense, i) => (
        <li key={i} className="font-serif text-lg text-stone-800 leading-snug pl-6 -indent-6">
          <span className="font-bold text-stone-500 mr-1">{i + 1}.</span>
          <span className="italic text-red-700/80 mr-1.5 text-base">{sense.type}</span>
          {sense.text}
        </li>
      ))}
    </ol>

    {entry.crossRefs.length > 0 && (
      <div className="mt-3 pt-3 border-t border-stone-100 font-serif text-sm text-stone-500 flex flex-wrap gap-x-4 gap-y-1">
        {entry.crossRefs.map((ref) => (
          <Link
            key={ref.id}
            to={`/gramatica/${encodeURIComponent(ref.id)}`}
            className="hover:text-red-700 transition-colors"
          >
            <span className="italic text-stone-400 mr-1">V.</span>
            {ref.title}
          </Link>
        ))}
      </div>
    )}
  </article>
);

const Estructura = ({ estructura = [], liveDia, course }) => {
  const { theme } = useActiveTheme() || {};
  const cardTheme = resolveCardTheme(theme, 'estructura');
  const todaysLessons = estructura.filter((g) => Number(g.dia) === liveDia);
  const [allPages, setAllPages] = useState([]);
  const [activeCategory, setActiveCategory] = useState(null);

  // Fetch every grammar page once, so Recursos categories can be expanded into their pages
  useEffect(() => {
    const fetchAllPages = async () => {
      try {
        const pages = await getCachedCollection('grammar_pages');
        setAllPages(pages);
      } catch (error) {
        console.error('Error fetching grammar pages:', error);
      }
    };
    fetchAllPages();
  }, []);

  // Looked up from the already-fetched allPages above instead of a separate
  // getDoc per linked note — allPages already holds every grammar page, so
  // a second per-id Firestore read here was pure redundancy.
  const pagesById = useMemo(() => new Map(allPages.map((p) => [p.id, p])), [allPages]);

  // One set of dictionary entries per lesson row for today — null when a
  // row has no recursos and no enlaces resolving to a known category, in
  // which case that row falls back to plain Introducir/Repasar text below
  // rather than guessing at a headword.
  const lessonsWithEntries = useMemo(
    () => todaysLessons.map((lesson) => ({ lesson, entries: buildDictionaryEntries(lesson, pagesById) })),
    [todaysLessons, pagesById]
  );

  const linkTitles = useMemo(() => {
    const titles = {};
    todaysLessons.forEach((lesson) => {
      (lesson.enlaces ? lesson.enlaces.split(',') : []).forEach((raw) => {
        const trimmed = raw.trim();
        if (!trimmed) return;
        const page = pagesById.get(normalizeGrammarId(trimmed));
        if (page?.title) titles[trimmed] = page.title;
      });
    });
    return titles;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estructura, liveDia, pagesById]);

  // Always render this card — even with nothing assigned for today, a
  // student should always find grammar notes in the same spot and be able
  // to reach the index, rather than the whole card vanishing for a day or
  // two whenever nothing new is introduced.
  const hasLessonsToday = todaysLessons.length > 0;

  // "Index card" look: cream paper, a red margin rule, faint ruled lines —
  // default (non-themed) colors only. A seasonal theme's own cardStyle/
  // cardOverrides (via cardTheme.style/headingColor/textColor below) still
  // wins exactly as it did before this rework; nothing here removes that.
  const paperStyle = {
    backgroundColor: '#fdfaf3',
    backgroundImage:
      'repeating-linear-gradient(to bottom, transparent, transparent 27px, rgba(185,28,28,0.07) 28px)',
    backgroundPosition: '0 8px',
  };

  return (
    <div
      className="group relative overflow-hidden rounded-2xl p-6 sm:p-8 shadow-xl space-y-6 border border-stone-200"
      style={{ ...paperStyle, ...cardTheme.style }}
    >
      <CardOverlay overlay={cardTheme.overlay} />
      <CardCornerDecoration decoration={cardTheme.cornerDecoration} />

      <div className="relative flex justify-between items-center gap-3">
        <div className="min-w-0 flex items-center gap-3">
          <GramaticaLabel />
        </div>
        <Link
          to={`/gramatica${course ? `?course=${course}` : ''}`}
          className="shrink-0 text-xs font-black uppercase tracking-widest text-red-700 bg-white hover:bg-red-50 border-2 border-red-600 px-3 py-2 rounded-lg transition-colors"
          title="Buscar cualquier tema de gramática"
        >
          Índice
        </Link>
      </div>

      {!hasLessonsToday && (
        <p className="relative text-sm text-stone-500 italic">
          No hay notas nuevas asignadas hoy — usa el índice para repasar cualquier tema ya visto.
        </p>
      )}

      <div className="relative space-y-6">
        {/* Notebook margin rule — scoped to just the entries below, so it
            connects stacked entry cards without running up through the
            header row above them. */}
        <div className="absolute top-0 bottom-0 left-10 w-px bg-red-300/70 pointer-events-none" />
        {lessonsWithEntries.map(({ lesson, entries }, idx) => {
          if (entries) {
            return (
              <div key={idx} className="flex flex-col gap-4">
                {entries.map((entry) => (
                  <DictionaryEntry key={entry.category} entry={entry} />
                ))}
              </div>
            );
          }

          // Fallback: no recursos and no resolvable enlaces category — show
          // the plain text plus raw links rather than guess at a headword.
          const enlacesArr = lesson.enlaces ? lesson.enlaces.split(',').map((s) => s.trim()) : [];
          const recursosArr = lesson.recursos ? lesson.recursos.split(',').map((s) => s.trim()) : [];

          return (
            <div key={idx} className="flex flex-col gap-4">
              {lesson.introText && (
                <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-sm">
                  <span className="text-[10px] font-black uppercase text-red-600 tracking-widest block mb-2">
                    Introducir
                  </span>
                  <p className="text-lg text-stone-800 leading-relaxed font-serif">
                    {renderFormattedText(lesson.introText)}
                  </p>
                </div>
              )}

              {lesson.repasoText && (
                <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-sm">
                  <span className="text-[10px] font-black uppercase text-red-600 tracking-widest block mb-2">
                    Repasar
                  </span>
                  <p className="text-lg text-stone-800 leading-relaxed font-serif">
                    {renderFormattedText(lesson.repasoText)}
                  </p>
                </div>
              )}

              {(enlacesArr.length > 0 || recursosArr.length > 0) && (
                <div className="pt-4 border-t border-stone-200 space-y-3">
                  {enlacesArr.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-stone-400 font-bold uppercase tracking-widest text-[10px] mr-1">
                        Enlaces
                      </span>
                      {enlacesArr.map((enlace, i) => (
                        <Link
                          key={i}
                          to={`/gramatica/${encodeURIComponent(enlace)}`}
                          className="bg-white hover:bg-red-50 border border-red-200 text-red-700 text-xs font-bold px-3 py-1.5 rounded-full transition-colors"
                        >
                          {linkTitles[enlace] || enlace}
                        </Link>
                      ))}
                    </div>
                  )}

                  {recursosArr.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-stone-400 font-bold uppercase tracking-widest text-[10px] mr-1">
                        Recursos
                      </span>
                      {recursosArr.map((recurso, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setActiveCategory(recurso)}
                          className="bg-white hover:bg-red-50 border border-red-200 text-red-700 text-xs font-bold px-3 py-1.5 rounded-full transition-colors"
                        >
                          {recurso}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* RECURSOS CATEGORY POPUP — only reachable from the plain-text fallback above */}
      {activeCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col max-h-[80vh]">
            <div className="bg-stone-900 p-5 flex justify-between items-center">
              <h2 className="text-white font-black uppercase tracking-widest text-sm">
                {activeCategory}
              </h2>
              <button
                onClick={() => setActiveCategory(null)}
                className="text-stone-400 hover:text-white text-3xl font-bold leading-none p-2 -mr-2"
              >
                ×
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1 space-y-2 bg-stone-50">
              {(() => {
                const pagesInCategory = allPages.filter(
                  (page) => (page.category || '').toLowerCase() === activeCategory.toLowerCase()
                );

                if (pagesInCategory.length === 0) {
                  return (
                    <p className="text-center text-stone-400 italic font-bold py-8">
                      No hay páginas en esta categoría todavía.
                    </p>
                  );
                }

                return pagesInCategory.map((page) => (
                  <Link
                    key={page.id}
                    to={`/gramatica/${encodeURIComponent(page.id)}`}
                    onClick={() => setActiveCategory(null)}
                    className="block bg-white hover:bg-red-50 border border-stone-200 hover:border-red-200 p-4 rounded-xl shadow-sm transition-colors font-bold text-stone-800 text-sm"
                  >
                    {page.title || page.id}
                  </Link>
                ));
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Estructura;
