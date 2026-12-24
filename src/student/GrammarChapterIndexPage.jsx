import { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getCachedCollection, getCachedDoc } from '../utils/firestoreCache';
import { resolveCategoryColor } from '../utils/grammarCategoryColors';
import NoteSheets from '../components/imprenta/NoteSheets';
import { WoodTitle } from '../components/imprenta/TypeLine';
import PrintShop from '../components/scenes/PrintShop';

// A curated, ordered subset of grammar_pages for one course+chapter — see
// GrammarChapterIndexManager.jsx (the admin editor that builds the
// grammar_chapter_indexes doc this reads) and GrammarIndexPage.jsx (the
// full, uncurated all-notes index this page sits alongside, never
// replaces). Notes are grouped under their real category headword, same
// grouping/landing-link logic as GrammarIndexPage's own category gallery,
// but in the admin's chosen order rather than alphabetical.
export default function GrammarChapterIndexPage() {
  const { course: courseParam, chapter: chapterParam } = useParams();
  // Unlike GrammarIndexPage, course is already part of this page's own URL
  // (not read from the student's profile) — an admin's ?course= preview
  // override on GrammarIndexPage is baked into the chapter link it builds,
  // so this page never needs to re-resolve it itself.
  const course = courseParam;

  const [pages, setPages] = useState([]);
  const [categoryColors, setCategoryColors] = useState({});
  const [chapterIndexes, setChapterIndexes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [pagesData, colorsDoc, indexesData] = await Promise.all([
          getCachedCollection('grammar_pages'),
          getCachedDoc('config', 'grammar_categories'),
          getCachedCollection('grammar_chapter_indexes'),
        ]);
        setPages(pagesData);
        setCategoryColors(colorsDoc || {});
        setChapterIndexes(indexesData);
      } catch (err) {
        console.error('Error loading grammar chapter index:', err);
      }
      setLoading(false);
    };
    load();
  }, []);

  const pagesById = useMemo(() => new Map(pages.map((p) => [p.id, p])), [pages]);

  // Every chapter index for this course, sorted, for the "switch chapter"
  // strip — built once from the whole collection rather than a per-chapter
  // Firestore read.
  const chaptersForCourse = useMemo(
    () =>
      chapterIndexes
        .filter((ci) => ci.course === course)
        .sort((a, b) => Number(a.chapter) - Number(b.chapter)),
    [chapterIndexes, course]
  );

  const activeIndex = useMemo(
    () => chaptersForCourse.find((ci) => String(ci.chapter) === String(chapterParam)),
    [chaptersForCourse, chapterParam]
  );

  // Group this chapter's chosen noteIds by their real grammar_pages
  // category, in first-appearance order — preserving the admin's chosen
  // note order within each group (never re-sorted alphabetically, unlike
  // GrammarIndexPage's category gallery).
  const groups = useMemo(() => {
    if (!activeIndex) return [];
    const order = [];
    const byCategory = new Map();
    (activeIndex.noteIds || []).forEach((noteId) => {
      const page = pagesById.get(noteId);
      if (!page) return; // a referenced note id that no longer exists — skip rather than break the page
      const categoryName = page.category || 'General';
      if (!byCategory.has(categoryName)) {
        order.push(categoryName);
        byCategory.set(categoryName, []);
      }
      byCategory.get(categoryName).push(page);
    });
    return order.map((categoryName) => {
      const notesInGroup = byCategory.get(categoryName);
      const landing = pages.find((p) => p.type === 'landing' && (p.category || 'General') === categoryName);
      const href = landing
        ? `/gramatica/${encodeURIComponent(landing.id)}`
        : `/gramatica/categoria/${encodeURIComponent(categoryName)}`;
      return { categoryName, href, notes: notesInGroup };
    });
  }, [activeIndex, pagesById, pages]);

  return (
    <div className="relative min-h-screen font-sans text-white">
      <PrintShop />
      <div className="relative z-10 mx-auto w-full max-w-4xl px-4 pt-6 pb-32 text-left">
        <Link to="/gramatica" className="inline-block py-2 font-bold text-white">← Todos los temas</Link>
        <div className="mt-6"><WoodTitle max={2.6}>{activeIndex?.title || `Capítulo ${chapterParam}`}</WoodTitle></div>
        {activeIndex?.title && <p className="mt-4! text-lg text-amber-100">Capítulo {chapterParam}</p>}

        {chaptersForCourse.length > 1 && (
          <nav aria-label="Capítulos" className="mt-6 flex flex-wrap gap-2">
            {chaptersForCourse.map((ci) => {
              const here = String(ci.chapter) === String(chapterParam);
              return (
                <Link key={ci.id} to={`/gramatica/capitulo/${course}/${ci.chapter}`} aria-current={here ? 'page' : undefined} className={`min-h-11 rounded-lg px-4 py-2.5 font-bold ${here ? 'bg-[#f8efd9] text-stone-900' : 'text-white ring-2 ring-white/50 hover:bg-white/10'}`}>
                  Capítulo {ci.chapter}
                </Link>
              );
            })}
          </nav>
        )}

        {loading ? (
          <p className="mt-8! text-lg text-amber-100">Abriendo la imprenta…</p>
        ) : !activeIndex ? (
          <p className="mt-8! text-lg text-amber-100">Todavía no hay notas para este capítulo.</p>
        ) : (
          groups.map((group) => (
            <section key={group.categoryName} className="mt-9">
              <h2 className="m-0! mb-6! text-2xl! font-black! text-white!">
                <Link to={group.href} className="border-b-4 pb-1 text-white hover:border-white!" style={{ borderColor: resolveCategoryColor(group.categoryName, categoryColors) }}>{group.categoryName}</Link>
              </h2>
              <NoteSheets notes={group.notes.map((page) => ({ id: page.id, title: page.title || page.id, page }))} />
            </section>
          ))
        )}
      </div>
    </div>
  );
}
