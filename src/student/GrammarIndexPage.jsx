import { useState, useEffect, useMemo, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getCachedCollection, getCachedDoc } from '../utils/firestoreCache';
import { useAuth } from '../context/AuthContext';
import { resolveCategoryColor } from '../utils/grammarCategoryColors';
import useDone from '../hooks/useDone';
import Drawer from '../components/imprenta/Drawer';
import NoteSheets from '../components/imprenta/NoteSheets';
import { WoodTitle } from '../components/imprenta/TypeLine';
import PrintShop from '../components/scenes/PrintShop';

// The type cabinet: a drawer for each category of grammar_pages. A drawer opens the
// category's landing note when there is one, otherwise GrammarCategoryPage. Typing in
// the search box shows the matching notes instead.
//
// A course with its own curated sequence (config/grammar_sequences, edited
// from GrammarNotesManager) lands on that ordered list by default instead
// of the alphabetical cabinet: see viewMode below.

export default function GrammarIndexPage() {
  const { userData } = useAuth() || {};
  const [searchParams] = useSearchParams();
  // An admin's course-preview toggle (see Dashboard/Header) never changes
  // their own stored profile field — it's local UI state — so Estructura's
  // Índice link carries the currently-previewed course here as a query
  // param (same pattern as the theme system's ?previewThemeId=). A real
  // student never sets this, so they always fall back to their own profile.
  const course = searchParams.get('course') || userData?.course;

  const { done: imprenta } = useDone('imprenta');

  const [pages, setPages] = useState([]);
  const [categoryColors, setCategoryColors] = useState({});
  const [sequences, setSequences] = useState({ s2: [], s4: [] });
  const [chapterIndexes, setChapterIndexes] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // null until the data below decides it for us — 'sequence' if this
  // course has a curated order set up, else the alphabetical gallery, same
  // as every course saw before sequences existed. A manual toggle after
  // that is never overridden again (this effect's guard only fires once).
  const [viewMode, setViewMode] = useState(null);
  const hasSetDefaultView = useRef(false);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [pagesData, colorsDoc, sequencesDoc, indexesData] = await Promise.all([
          getCachedCollection('grammar_pages'),
          getCachedDoc('config', 'grammar_categories'),
          getCachedDoc('config', 'grammar_sequences'),
          getCachedCollection('grammar_chapter_indexes'),
        ]);
        setPages(pagesData);
        setCategoryColors(colorsDoc || {});
        setSequences({ s2: sequencesDoc?.s2 || [], s4: sequencesDoc?.s4 || [] });
        setChapterIndexes(indexesData);
      } catch (err) {
        console.error('Error loading grammar index:', err);
      }
      setLoading(false);
    };
    load();
  }, []);

  const mySequence = useMemo(() => sequences[course] || [], [sequences, course]);

  const myChapters = useMemo(
    () =>
      chapterIndexes
        .filter((ci) => ci.course === course)
        .sort((a, b) => Number(a.chapter) - Number(b.chapter)),
    [chapterIndexes, course]
  );

  useEffect(() => {
    if (!loading && !hasSetDefaultView.current) {
      setViewMode(mySequence.length > 0 ? 'sequence' : 'alphabetical');
      hasSetDefaultView.current = true;
    }
  }, [loading, mySequence]);

  const categories = useMemo(() => {
    const map = {};
    pages.forEach((p) => {
      const cat = p.category || 'General';
      if (!map[cat]) map[cat] = { name: cat, notes: 0, printed: 0, landing: null };
      if (p.type === 'landing') map[cat].landing = p;
      // A landing page can be a whole note itself.
      if (p.type !== 'landing' || p.blocks?.length) map[cat].notes += 1;
      if (imprenta[p.id]?.impresa) map[cat].printed += 1;
    });
    return Object.values(map).sort((a, b) => a.name.localeCompare(b.name));
  }, [pages, imprenta]);

  const categoriesByName = useMemo(() => new Map(categories.map((c) => [c.name, c])), [categories]);
  const pagesById = useMemo(() => new Map(pages.map((p) => [p.id, p])), [pages]);

  // The sequence is usually categories, not individual notes — a category's
  // bar leads wherever its tile already leads on the alphabetical index (its
  // landing note, or the plain fallback category page), so a
  // category with zero notes yet is still a safe, clickable "coming soon"
  // rather than a broken link. An entry whose id doesn't match any category
  // but does match an exact grammar_pages id instead links straight to that
  // one note — for a category a teacher wants bundled for color grouping
  // (e.g. Reflexivos) but only ONE of whose subtopics actually belongs at
  // this point in their own sequence (e.g. reflexivos:reciprocos).
  const sequenceRows = useMemo(
    () => mySequence.map((entry) => {
      const cat = categoriesByName.get(entry.id);
      const directPage = !cat ? pagesById.get(entry.id) : null;
      const href = cat
        ? (cat.landing ? `/gramatica/${encodeURIComponent(cat.landing.id)}` : `/gramatica/categoria/${encodeURIComponent(entry.id)}`)
        : directPage
        ? `/gramatica/${encodeURIComponent(directPage.id)}`
        : `/gramatica/categoria/${encodeURIComponent(entry.id)}`;
      return {
        name: entry.id,
        title: entry.label || directPage?.title || entry.id,
        href,
      };
    }),
    [mySequence, categoriesByName, pagesById]
  );

  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return pages
      .filter((p) => p.type !== 'landing')
      .filter((p) => (p.title || p.id).toLowerCase().includes(q))
      .sort((a, b) => (a.title || a.id).localeCompare(b.title || b.id));
  }, [pages, search]);

  const detailOf = (cat) =>
    cat && [cat.notes === 1 ? '1 nota' : `${cat.notes} notas`, cat.printed > 0 && (cat.printed === 1 ? '1 impresa' : `${cat.printed} impresas`)].filter(Boolean).join(', ');
  const guide = viewMode === 'sequence';

  return (
    <div className="relative min-h-screen font-sans text-white">
      <PrintShop />
      <div className="relative z-10 mx-auto w-full max-w-5xl px-4 pt-6 pb-32 text-left">
        <Link to="/" className="inline-block py-2 font-bold text-white">← Volver al Dashboard</Link>
        <header className="mt-6 mb-7 flex flex-wrap items-end justify-between gap-5">
          <div>
            <WoodTitle max={3}>Gramática</WoodTitle>
            <p className="mt-4! text-lg text-amber-100">{guide ? 'Los temas de tu clase, en orden.' : 'Un cajón para cada tema.'}</p>
          </div>
          {mySequence.length > 0 && (
            <button type="button" onClick={() => setViewMode(guide ? 'alphabetical' : 'sequence')} className="min-h-11 rounded-lg bg-[#f8efd9] px-4 py-2 font-bold text-stone-900 hover:bg-white">
              {guide ? 'Ver todos los temas' : 'Ver la guía de mi clase'}
            </button>
          )}
        </header>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Buscar una nota"
          placeholder="Buscar una nota"
          className="mb-7 w-full rounded-lg border-2 border-[#c39a4a] bg-[#fffdf7] px-4 py-3 text-lg text-stone-900 outline-none placeholder:text-stone-600 focus:ring-4 focus:ring-[#c39a4a]/50"
        />

        {loading ? (
          <p className="text-lg text-amber-100">Abriendo la imprenta…</p>
        ) : search.trim() ? (
          searchResults.length ? <NoteSheets notes={searchResults.map((page) => ({ id: page.id, title: page.title || page.id, page }))} /> : <p className="text-lg text-amber-100">No hay ninguna nota con ese nombre.</p>
        ) : (
          <>
            {myChapters.length > 0 && (
              <nav aria-label="Por capítulo" className="mb-7 flex flex-wrap gap-2">
                {myChapters.map((ci) => (
                  <Link key={ci.id} to={`/gramatica/capitulo/${course}/${ci.chapter}`} className="min-h-11 rounded-lg px-4 py-2.5 font-bold text-white ring-2 ring-white/50 hover:bg-white/10">
                    Capítulo {ci.chapter}{ci.title && `: ${ci.title}`}
                  </Link>
                ))}
              </nav>
            )}
            {(guide ? sequenceRows : categories).length === 0 && <p className="text-lg text-amber-100">Todavía no hay notas.</p>}
            <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 min-[430px]:grid-cols-2 md:grid-cols-3">
              {guide
                ? sequenceRows.map((row, i) => (
                    <li key={row.name}><Drawer to={row.href} number={i + 1} name={row.title} detail={detailOf(categoriesByName.get(row.name))} color={resolveCategoryColor(row.name, categoryColors)} /></li>
                  ))
                : categories.map((cat) => (
                    <li key={cat.name}><Drawer to={cat.landing ? `/gramatica/${encodeURIComponent(cat.landing.id)}` : `/gramatica/categoria/${encodeURIComponent(cat.name)}`} name={cat.name} detail={detailOf(cat)} color={resolveCategoryColor(cat.name, categoryColors)} /></li>
                  ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
