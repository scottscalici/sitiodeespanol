import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { getCachedCollection, getCachedDoc } from '../utils/firestoreCache';
import { resolveCategoryColor } from '../utils/grammarCategoryColors';

// A curated, ordered subset of grammar_pages for one course+chapter — see
// GrammarChapterIndexManager.jsx (the admin editor that builds the
// grammar_chapter_indexes doc this reads) and GrammarIndexPage.jsx (the
// full, uncurated all-notes index this page sits alongside, never
// replaces). Notes are grouped under their real category headword, same
// grouping/landing-link logic as GrammarIndexPage's own category gallery,
// but in the admin's chosen order rather than alphabetical.
export default function GrammarChapterIndexPage() {
  const { course: courseParam, chapter: chapterParam } = useParams();
  const navigate = useNavigate();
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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <h2 className="text-xl font-bold animate-pulse text-slate-400 uppercase tracking-widest">Cargando Capítulo...</h2>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-8 font-sans text-slate-800 pb-24">
      <div className="max-w-4xl mx-auto">
        <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <div>
            <p className="text-xs font-black text-indigo-500 uppercase tracking-widest mb-1">
              {course?.toUpperCase()} — Capítulo {chapterParam}
            </p>
            <h1 className="text-3xl font-black text-slate-800 uppercase tracking-tight">
              {activeIndex?.title || `Capítulo ${chapterParam}`}
            </h1>
          </div>
          <Link to="/gramatica" className="text-slate-500 hover:text-slate-800 font-bold text-sm bg-slate-100 hover:bg-slate-200 px-5 py-2.5 rounded-xl transition-colors">
            📚 Índice Completo
          </Link>
        </header>

        {chaptersForCourse.length > 1 && (
          <div className="flex flex-wrap gap-2 mb-6">
            {chaptersForCourse.map((ci) => (
              <button
                key={ci.id}
                type="button"
                onClick={() => navigate(`/gramatica/capitulo/${course}/${ci.chapter}`)}
                className={`px-4 py-2 rounded-xl text-sm font-black uppercase tracking-wide transition-colors ${
                  String(ci.chapter) === String(chapterParam)
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white text-slate-500 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                Cap. {ci.chapter}
              </button>
            ))}
          </div>
        )}

        {!activeIndex ? (
          <div className="text-center py-20 text-slate-400 font-bold uppercase tracking-widest">
            Todavía no hay un índice para este capítulo.
          </div>
        ) : (
          <div className="space-y-6">
            {groups.map((group) => (
              <div key={group.categoryName} className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <Link
                  to={group.href}
                  className="block px-5 py-3 text-white font-black uppercase tracking-tight hover:opacity-90 transition-opacity"
                  style={{ backgroundColor: resolveCategoryColor(group.categoryName, categoryColors) }}
                >
                  {group.categoryName}
                </Link>
                <div className="divide-y divide-slate-100">
                  {group.notes.map((note) => (
                    <Link
                      key={note.id}
                      to={`/gramatica/${encodeURIComponent(note.id)}`}
                      className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-slate-50 transition-colors"
                    >
                      <p className="font-bold text-slate-700 truncate">{note.title || note.id}</p>
                      <span className="text-slate-300">→</span>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
