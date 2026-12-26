import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { getCachedCollection } from '../utils/firestoreCache';
import { useActiveTheme } from '../context/ThemeContext';
import { resolveCardTheme } from '../utils/resolveCardTheme';
import { CardCornerDecoration, CardOverlay } from './CardDecorations';
import { buildDictionaryEntries } from '../utils/gramaticaDictionaryEntries';
import { loadGoogleFont } from '../utils/loadGoogleFont';
import { PAPER } from '../utils/grammarPages';
import { DayEntries } from './gramatica/DictionaryEntry';

// The card's own label: "hoy's gramática" — the kind of literal-English
// possessive a Spanish learner reaches for by habit, which doesn't exist
// in Spanish — struck through on hover with the real phrasing ("la
// gramática de hoy") handwritten in red above it, the same red-pen
// mechanic a teacher's correction uses.
const GramaticaLabel = () => {
  useEffect(() => {
    loadGoogleFont('Caveat', [600, 700]);
  }, []);

  return (
    <span className="relative inline-block">
      <span
        aria-hidden="true"
        className="absolute -top-5 left-0 z-10 whitespace-nowrap rounded bg-[#fdfaf3] px-2 text-red-600 opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 pointer-events-none"
        style={{ fontFamily: "'Caveat', cursive", fontSize: '1.25rem', lineHeight: 1 }}
      >
        la gramática de hoy
      </span>
      <span className="relative inline-block rounded bg-[#fdfaf3] px-2 py-1 font-sans text-sm font-bold text-stone-700">
        hoy&rsquo;s gramática
        <span
          aria-hidden="true"
          className="absolute left-2 top-1/2 h-[2px] bg-red-600 transition-all duration-500 ease-out w-0 group-hover:w-[calc(100%-1rem)]"
          style={{ transform: 'translateY(-50%) rotate(-2deg)' }}
        />
      </span>
    </span>
  );
};

// The tabs cut into the edge of a big dictionary's pages.
const TAB = 'flex items-center justify-center rounded-r-xl pl-1 font-serif text-base font-bold shadow-md [writing-mode:vertical-rl]';
const TAB_LINK = 'bg-[#fdfaf3] text-red-800 ring-1 ring-stone-300 transition-[width,background-color] hover:w-13 hover:bg-white focus-visible:w-13 motion-reduce:transition-none';

const Estructura = ({ estructura = [], liveDia, course }) => {
  const { theme } = useActiveTheme() || {};
  const cardTheme = resolveCardTheme(theme, 'estructura');
  const [allPages, setAllPages] = useState(null); // null = still loading

  useEffect(() => {
    getCachedCollection('grammar_pages')
      .then(setAllPages)
      .catch((error) => {
        console.error('Error fetching grammar pages:', error);
        setAllPages([]);
      });
  }, []);

  const lessons = useMemo(
    () => (allPages ? estructura.filter((g) => Number(g.dia) === liveDia).map((g) => buildDictionaryEntries(g, allPages)).filter((e) => e.length > 0) : []),
    [estructura, liveDia, allPages]
  );
  const forCourse = course ? `?course=${course}` : '';

  // The card always shows, even with nothing on it that day: a student should always
  // find grammar in the same spot. Its paper colors are only the default; a theme's
  // own card style wins. The thumb tabs on its edge are the way to everything else.
  return (
    <div className="group flex items-stretch text-left">
      <div
        className="relative z-10 min-w-0 flex-1 overflow-hidden rounded-2xl p-4 pt-6 sm:p-8 shadow-xl space-y-6 border border-stone-200"
        style={{ ...PAPER, ...cardTheme.style }}
      >
        <CardOverlay overlay={cardTheme.overlay} />
        <CardCornerDecoration decoration={cardTheme.cornerDecoration} />

        <div className="relative"><GramaticaLabel /></div>

        {allPages && lessons.length === 0 && (
          <p className="relative inline-block rounded bg-[#fdfaf3] px-2 text-base text-stone-600 italic">
            No hay notas nuevas hoy. Usa el índice para repasar cualquier tema.
          </p>
        )}

        {lessons.map((entries, i) => <DayEntries key={i} entries={entries} />)}
      </div>

      <nav aria-label="Gramática" className="-ml-1 flex w-11 shrink-0 flex-col gap-1.5 py-4">
        <span aria-current="page" className={`${TAB} h-14 bg-red-700 text-white`}>Hoy</span>
        <Link to="/gramatica/dias" title="La gramática de otros días" className={`${TAB} ${TAB_LINK} h-28`}>Otros días</Link>
        <Link to={`/gramatica${forCourse}`} title="Buscar cualquier tema de gramática" className={`${TAB} ${TAB_LINK} h-20`}>Índice</Link>
      </nav>
    </div>
  );
};

export default Estructura;
