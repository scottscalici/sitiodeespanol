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
        className="absolute -top-5 left-0 whitespace-nowrap text-red-600 opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 pointer-events-none"
        style={{ fontFamily: "'Caveat', cursive", fontSize: '1.25rem', lineHeight: 1 }}
      >
        la gramática de hoy
      </span>
      <span className="relative inline-block font-sans text-xs font-bold tracking-wide text-stone-500 transition-colors duration-300 group-hover:text-stone-400">
        hoy&rsquo;s gramática
        <span
          aria-hidden="true"
          className="absolute left-0 top-1/2 h-[2px] bg-red-600 transition-all duration-500 ease-out w-0 group-hover:w-full"
          style={{ transform: 'translateY(-50%) rotate(-2deg)' }}
        />
      </span>
    </span>
  );
};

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
  // own card style wins.
  return (
    <div
      className="group relative overflow-hidden rounded-2xl p-6 sm:p-8 text-left shadow-xl space-y-6 border border-stone-200"
      style={{ ...PAPER, ...cardTheme.style }}
    >
      <CardOverlay overlay={cardTheme.overlay} />
      <CardCornerDecoration decoration={cardTheme.cornerDecoration} />

      <div className="relative flex justify-between items-center gap-3">
        <GramaticaLabel />
        <Link
          to={`/gramatica${forCourse}`}
          className="shrink-0 text-xs font-black uppercase tracking-widest text-red-700 bg-white hover:bg-red-50 border-2 border-red-600 px-3 py-2 rounded-lg transition-colors"
          title="Buscar cualquier tema de gramática"
        >
          Índice
        </Link>
      </div>

      {allPages && lessons.length === 0 && (
        <p className="relative inline-block rounded bg-[#fdfaf3] text-base text-stone-600 italic">
          No hay notas nuevas hoy. Usa el índice para repasar cualquier tema.
        </p>
      )}

      {lessons.map((entries, i) => <DayEntries key={i} entries={entries} />)}

      <Link to="/gramatica/dias" className="relative inline-block rounded bg-[#fdfaf3] py-2.5 font-serif text-base text-red-700 underline underline-offset-4 hover:text-red-900">
        Gramática de otros días
      </Link>
    </div>
  );
};

export default Estructura;
