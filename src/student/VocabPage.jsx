import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { getVocabUnitWord } from '../utils/vocabUnitLabel';
import { getCanonicalTextbookName } from '../utils/textbookAccess';
import { useAuth } from '../context/AuthContext';
import { checkAnswerLeniently } from '../utils/checkAnswer';
import { awardPoints } from '../utils/pointsHelper';
import { isReferenceSection, formatVocabSectionLabel } from '../utils/vocabSectionLabel';
import { sectionsInChapter } from '../utils/vocabChapterSections';

// The vocab collection has words in two different shapes for
// definiciones.nivelN, depending on which tool/import created them:
// - VocabVault (the current admin editor) saves an ARRAY of lines: [0] is
//   the definition (a paraphrase written to describe the word WITHOUT using
//   it), [1], when present, is an added example sentence showing the word
//   in context. For Tabú, [0] is the one that's actually safe to show — [1]
//   is written specifically to use the target word, so preferring it (as
//   this used to) reliably leaks the answer into its own clue.
// - Older/AI-imported words instead store a MAP with named `definition` and
//   `context` fields — for that shape, `definition` is the intended Tabú
//   clue (a paraphrase a student can guess from), not the example sentence.
// Reading nivel2 as if it were always the array shape (e.g. nivel2?.[1])
// silently returns undefined for every map-shaped word, falling through to
// the plain translation instead of a real clue.
const getTabuClue = (nivel2) => {
  if (Array.isArray(nivel2)) return nivel2[0] || nivel2[1] || null;
  if (nivel2 && typeof nivel2 === 'object') return nivel2.definition || nivel2.context || null;
  return null;
};

// Font/column sizing tuned so a section's word list fits a projector
// screen in one glance without scrolling — fewer words means bigger text,
// more words means more columns and smaller text.
const projectorScaleFor = (count) => {
  if (count <= 12) return { columns: 'columns-2', text: 'text-4xl' };
  if (count <= 24) return { columns: 'columns-3', text: 'text-3xl' };
  if (count <= 40) return { columns: 'columns-4', text: 'text-2xl' };
  return { columns: 'columns-5', text: 'text-xl' };
};

// The Referencias view groups by tipo_texto (the textbook's own "where you'd
// use this" categories) rather than alphabetically. These headings are
// looked up by the raw value itself — not per-unit — so a future unit
// reusing "conversación" automatically gets the same heading; anything not
// in this table (including Unidad 1's own "artículo de opinión") falls back
// to its capitalized raw text instead of needing a code change.
const TIPO_TEXTO_LABELS = {
  'conversación': 'Conversar en un intercambio',
  'correo formal': 'El correo electrónico formal',
  'texto argumentativo': 'El texto argumentativo',
  'presentación oral': 'La presentación oral',
  'conectores': 'Conectores',
};
const formatTipoTextoLabel = (tipo) => TIPO_TEXTO_LABELS[tipo] || (tipo.charAt(0).toUpperCase() + tipo.slice(1));

export default function VocabPage() {
  const { bundleId } = useParams();
  const [searchParams] = useSearchParams();
  const { userData, currentUser } = useAuth();
  const isAdmin = userData?.role === 'admin';
  // Escribir mode only (never the flip cards, so students always have an
  // ungraded way to just review) — every 2nd correct typed answer this
  // session earns a leaderboard point. Counted with a ref since it doesn't
  // need to drive any render, just the awardPoints call on every other hit.
  const typedCorrectCountRef = useRef(0);
  const handleTypedCorrect = useCallback(() => {
    typedCorrectCountRef.current += 1;
    if (typedCorrectCountRef.current % 2 === 0 && currentUser?.uid) {
      awardPoints(currentUser.uid, 1).catch((err) => console.error('Error awarding points:', err));
    }
  }, [currentUser]);
  // An admin previewing a course via the Dashboard's S2/S4 toggle arrives
  // here with that course in the URL (see Dashboard's vocab card Link) —
  // carry it forward into the index link below too, so "Ver Índice
  // Completo" from a Reporteros 4 page doesn't fall back to the admin's
  // own profile course and land on the wrong book.
  const courseOverride = searchParams.get('course');
  const [bundleData, setBundleData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Flashcard-badge label for a word — same chapter-scoping as the List
  // View's grouping above (see sectionsInChapter), so a repeat word's own
  // other-chapter tag never shows up on its study card either.
  const sectionLabelForWord = (word) => {
    const sec = sectionsInChapter(word?.metadata?.secciones, bundleData?.chapter)[0];
    return isReferenceSection(sec) ? 'Referencias' : `Sec. ${sec || '-'}`;
  };

  // View Modes: 'lista', 'tarjetas', 'tabu' — `?view=tabu` deep-links straight
  // into Tabú (e.g. the Dashboard's Conversación-styled card pointing at a
  // specific section's Tabú practice), same spirit as `?section=` below.
  const [viewMode, setViewMode] = useState(() => (searchParams.get('view') === 'tabu' ? 'tabu' : 'lista'));
  // Projector overlay: null when closed, otherwise the section key being shown.
  const [projectorSection, setProjectorSection] = useState(null);

  // Interactive Deck States
  const [activeFilters, setActiveFilters] = useState([]);
  const [studyDeck, setStudyDeck] = useState([]);
  const [activeCardIndex, setActiveCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  // Tarjetas only: which language shows on the front of the card.
  const [cardDirection, setCardDirection] = useState('es-en');
  // Tarjetas only: 'flip' (classic, click to reveal) or 'type' (type the
  // answer and have it checked) — independent of direction, so either
  // study method works in either direction.
  const [cardMode, setCardMode] = useState('flip');

  // Theme colors for the list sections
  const sectionThemes = [
    { border: 'border-sky-500', text: 'text-sky-700', bg: 'bg-sky-50' },
    { border: 'border-emerald-500', text: 'text-emerald-700', bg: 'bg-emerald-50' },
    { border: 'border-purple-500', text: 'text-purple-700', bg: 'bg-purple-50' },
    { border: 'border-amber-500', text: 'text-amber-700', bg: 'bg-amber-50' },
    { border: 'border-rose-500', text: 'text-rose-700', bg: 'bg-rose-50' }
  ];

  // 1. Fetch Data
  useEffect(() => {
    const loadChapterVocab = async () => {
      if (!bundleId) return;
      try {
        const bundleRef = doc(db, 'vocab_bundles', bundleId);
        const bundleSnap = await getDoc(bundleRef);
        
        if (bundleSnap.exists()) {
          setBundleData(bundleSnap.data());
        }
      } catch (error) {
        console.error("Error loading vocab bundle:", error);
      } finally {
        setLoading(false);
      }
    };

    loadChapterVocab();
  }, [bundleId]);

  // 2. Base Lists (Used for the chronological List View & extracting available sections)
  const { sortedWords, groupedWords, allSections } = useMemo(() => {
    if (!bundleData || !bundleData.words) return { sortedWords: [], groupedWords: {}, allSections: [] };

    // Pair each word with only the sections it has IN THIS CHAPTER (see
    // sectionsInChapter above) — a repeat word's other chapters' tags must
    // never leak into this bundle's own grouping/sorting/section list.
    const withSecs = bundleData.words
      .map((w) => ({ w, secs: sectionsInChapter(w.metadata?.secciones, bundleData.chapter) }))
      .filter(({ secs }) => secs.length > 0);

    // A word tagged with more than one section in this chapter (e.g.
    // ["9.1", "9.2"]) used to only ever count toward its FIRST section
    // everywhere below — invisible under any other section's checkbox/
    // filter/projector view no matter how many sections its own doc
    // actually listed. "Earliest" section (for sorting) is the
    // lowest-sorting value across ALL of a word's sections in this
    // chapter, not just whichever happened to be first in the array.
    const earliestSection = (secs) =>
      [...secs].sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))[0];

    // Sort chronologically by (earliest) section tag
    const sorted = [...withSecs].sort((a, b) =>
      earliestSection(a.secs).localeCompare(earliestSection(b.secs), undefined, { numeric: true, sensitivity: 'base' })
    );

    // Extract unique sections — every in-chapter section any word lists,
    // not just each word's first one.
    const sectionsSet = new Set(withSecs.flatMap(({ secs }) => secs));
    const uniqueSections = Array.from(sectionsSet).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    // Group for the List View — a multi-section word appears under EACH of
    // its sections in this chapter (same "appears under every group it
    // belongs to" pattern as the Referencias grouping above), not just the
    // first, and never under a different chapter's section.
    const grouped = sorted.reduce((acc, { w, secs }) => {
      secs.forEach((sec) => {
        if (!acc[sec]) acc[sec] = [];
        acc[sec].push(w);
      });
      return acc;
    }, {});

    return { sortedWords: sorted.map(({ w }) => w), groupedWords: grouped, allSections: uniqueSections };
  }, [bundleData]);

  // Referencias view: the reference section's words grouped first by each
  // value in tipo_texto (a word with several values appears under EACH one,
  // e.g. "podríamos" under both conversación and correo formal), then by
  // funcion within that. Both groups and entries keep the order they first
  // appear in — never alphabetical — using metadata.orden when present
  // (set at import time) so the order survives the round-trip through
  // Firestore, which doesn't preserve upload order on its own; words
  // without it keep whatever order the fetch returned, appended after any
  // explicitly-ordered ones.
  const { referenciaGroups, hasReferenciaWords } = useMemo(() => {
    if (!bundleData?.words) return { referenciaGroups: [], hasReferenciaWords: false };

    const refWords = bundleData.words.filter((w) =>
      sectionsInChapter(w.metadata?.secciones, bundleData.chapter).some((s) => isReferenceSection(s))
    );
    if (refWords.length === 0) return { referenciaGroups: [], hasReferenciaWords: false };

    const ordered = [...refWords].sort((a, b) => {
      const oa = a.metadata?.orden;
      const ob = b.metadata?.orden;
      if (oa != null && ob != null) return oa - ob;
      if (oa != null) return -1;
      if (ob != null) return 1;
      return 0; // stable: keeps original fetch order for ties
    });

    const groups = [];
    const groupIndex = new Map();
    ordered.forEach((word) => {
      const tipos = Array.isArray(word.metadata?.tipo_texto) && word.metadata.tipo_texto.length > 0
        ? word.metadata.tipo_texto
        : ['Sin categoría'];
      tipos.forEach((tipo) => {
        if (!groupIndex.has(tipo)) {
          const group = { tipo, funcionGroups: [], funcionIndex: new Map() };
          groupIndex.set(tipo, group);
          groups.push(group);
        }
        const group = groupIndex.get(tipo);
        const funcion = word.metadata?.funcion || 'Sin función';
        if (!group.funcionIndex.has(funcion)) {
          const funcionGroup = { funcion, words: [] };
          group.funcionIndex.set(funcion, funcionGroup);
          group.funcionGroups.push(funcionGroup);
        }
        group.funcionIndex.get(funcion).words.push(word);
      });
    });

    return { referenciaGroups: groups, hasReferenciaWords: true };
  }, [bundleData]);

  // 3. Initialize Filters (Check all sections by default when data loads) —
  // unless the page was opened with a `?section=` deep link (see the
  // Dashboard flip-flashcard's "jump straight into the chapter" and
  // section-list links), in which case only that one section starts
  // checked. Only ever runs once per bundle load (activeFilters.length ===
  // 0 is false after this first run), so it never fights a student's own
  // later checkbox changes.
  useEffect(() => {
    if (allSections.length > 0 && activeFilters.length === 0) {
      const requestedSection = searchParams.get('section');
      setActiveFilters(requestedSection && allSections.includes(requestedSection) ? [requestedSection] : allSections);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allSections]);

  // 4. Build the Randomized Study Deck based on active filters
  const shuffleAndSetDeck = useCallback((sectionsToInclude) => {
    if (!bundleData || !bundleData.words) return;
    
    // Filter words based on the active checkboxes — a word counts as "in"
    // if ANY of its sections is checked, not just its first one (see the
    // same fix in the grouping logic above for why this matters).
    const filtered = bundleData.words.filter(w => {
      const secs = w.metadata?.secciones || [];
      return secs.some((sec) => sectionsToInclude.includes(sec));
    });

    // Fisher-Yates Shuffle for true randomness
    const shuffled = [...filtered];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    setStudyDeck(shuffled);
    setActiveCardIndex(0);
    setIsFlipped(false);
  }, [bundleData]);

  // Re-build deck whenever filters change
  useEffect(() => {
    if (activeFilters.length > 0) {
      shuffleAndSetDeck(activeFilters);
    }
  }, [activeFilters, shuffleAndSetDeck]);

  // 5. Handlers
  const toggleFilter = (section) => {
    setActiveFilters(prev => {
      if (prev.includes(section)) {
        if (prev.length === 1) return prev; // Prevent unchecking the very last box
        return prev.filter(s => s !== section);
      } else {
        return [...prev, section];
      }
    });
  };

  const nextCard = () => {
    setIsFlipped(false);
    setTimeout(() => {
      setActiveCardIndex((prev) => (prev + 1) % studyDeck.length);
    }, 150);
  };

  const prevCard = () => {
    setIsFlipped(false);
    setTimeout(() => {
      setActiveCardIndex((prev) => (prev === 0 ? studyDeck.length - 1 : prev - 1));
    }, 150);
  };

  const handleModeChange = (mode) => {
    setViewMode(mode);
    setIsFlipped(false);
  };

  // --- RENDER ---

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-indigo-600 font-black animate-pulse uppercase tracking-widest">
          Cargando Capítulo...
        </div>
      </div>
    );
  }

  if (sortedWords.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-8 text-center">
        <h2 className="text-3xl font-black text-slate-500 uppercase mb-4">Capítulo No Encontrado</h2>
        <Link to="/" className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-lg transition-all">
          Volver al Inicio
        </Link>
      </div>
    );
  }

  const currentStudyWord = studyDeck[activeCardIndex];

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-8 font-sans text-slate-800 pb-24">
      <div className="max-w-4xl mx-auto">
        
        {/* HEADER */}
        <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <div>
            <p className="text-xs font-black text-indigo-500 uppercase tracking-widest mb-1">
              {getCanonicalTextbookName(bundleData.textbook)}
            </p>
            <h1 className="text-3xl font-black text-slate-800 uppercase tracking-tight">
              {getVocabUnitWord(bundleData.textbook)} {bundleData.chapter}
            </h1>
            <p className="text-sm font-medium text-slate-500 mt-1">
              {sortedWords.length} Términos Totales
            </p>
          </div>
          <div className="flex gap-2">
            <Link
              to={`/vocabulario${isAdmin && courseOverride ? `?course=${courseOverride}` : ''}`}
              className="text-indigo-600 hover:text-indigo-800 font-bold text-sm bg-indigo-50 hover:bg-indigo-100 px-5 py-2.5 rounded-xl transition-colors"
            >
              📚 Ver Índice Completo
            </Link>
            <Link to="/" className="text-slate-500 hover:text-slate-800 font-bold text-sm bg-slate-100 hover:bg-slate-200 px-5 py-2.5 rounded-xl transition-colors">
              Volver al Inicio ↗
            </Link>
          </div>
        </header>

        {/* STUDY MODES TOGGLE */}
        <div className="flex flex-wrap gap-2 mb-6 bg-white p-2 rounded-2xl shadow-sm border border-slate-200 w-fit">
           <button 
             onClick={() => handleModeChange('lista')}
             className={`px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${viewMode === 'lista' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100'}`}
           >
             📋 Lista
           </button>
           <button 
             onClick={() => handleModeChange('tarjetas')}
             className={`px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${viewMode === 'tarjetas' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100'}`}
           >
             🗂️ Tarjetas
           </button>
           <button
             onClick={() => handleModeChange('tabu')}
             className={`px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${viewMode === 'tabu' ? 'bg-rose-500 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100'}`}
           >
             🗣️ Tabú
           </button>
           {hasReferenciaWords && (
             <button
               onClick={() => handleModeChange('referencias')}
               className={`px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${viewMode === 'referencias' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-100'}`}
             >
               📎 Referencias
             </button>
           )}
           {isAdmin && allSections.length > 0 && (
             <button
               onClick={() => setProjectorSection(allSections[0])}
               className="px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all text-slate-500 hover:bg-slate-100 border-l border-slate-200 ml-1 pl-5"
             >
               📽️ Proyector
             </button>
           )}
        </div>

        {/* STUDY DECK CONTROLS (Only visible in Tarjetas/Tabu) */}
        {(viewMode === 'tarjetas' || viewMode === 'tabu') && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-8 bg-white p-4 rounded-2xl shadow-sm border border-slate-200">
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Incluir Secciones:</span>
              {allSections.map(sec => (
                <label key={sec} className={`flex items-center gap-2 cursor-pointer px-3 py-1.5 rounded-lg border transition-colors ${activeFilters.includes(sec) ? 'bg-indigo-50 border-indigo-200' : 'bg-slate-50 border-slate-200 hover:bg-slate-100'}`}>
                  <input
                    type="checkbox"
                    checked={activeFilters.includes(sec)}
                    onChange={() => toggleFilter(sec)}
                    className="accent-indigo-600 w-4 h-4 cursor-pointer"
                  />
                  <span className={`text-xs font-bold ${activeFilters.includes(sec) ? 'text-indigo-700' : 'text-slate-500'}`}>{isReferenceSection(sec) ? 'Referencias' : sec}</span>
                </label>
              ))}
            </div>

            {viewMode === 'tarjetas' && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl">
                  <button
                    onClick={() => { setCardDirection('es-en'); setIsFlipped(false); }}
                    className={`px-4 py-2 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${cardDirection === 'es-en' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    Español → Inglés
                  </button>
                  <button
                    onClick={() => { setCardDirection('en-es'); setIsFlipped(false); }}
                    className={`px-4 py-2 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${cardDirection === 'en-es' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    Inglés → Español
                  </button>
                </div>
                <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl">
                  <button
                    onClick={() => setCardMode('flip')}
                    className={`px-4 py-2 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${cardMode === 'flip' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                    title="Voltear la tarjeta para revelar la respuesta"
                  >
                    🔄 Voltear
                  </button>
                  <button
                    onClick={() => setCardMode('type')}
                    className={`px-4 py-2 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${cardMode === 'type' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                    title="Escribir la respuesta y revisarla"
                  >
                    ⌨️ Escribir
                  </button>
                </div>
              </div>
            )}

            <button
              onClick={() => shuffleAndSetDeck(activeFilters)}
              className="flex items-center justify-center gap-2 px-5 py-2.5 bg-indigo-100 hover:bg-indigo-200 text-indigo-700 font-bold text-xs uppercase tracking-widest rounded-xl transition-all active:scale-95 shrink-0"
            >
              <span>🔀</span> Mezclar Cartas
            </button>
          </div>
        )}

        {/* 📋 VIEW: STUDY LIST */}
        {viewMode === 'lista' && (
          <div className="space-y-6">
            {Object.entries(groupedWords).map(([section, wordsInSection], index) => {
              const theme = sectionThemes[index % sectionThemes.length];
              return (
                <section key={section} className={`bg-white rounded-2xl shadow-sm p-6 sm:p-8 border-l-4 ${theme.border}`}>
                  <h2 className={`text-xl font-bold mb-4 ${theme.text}`}>
                    {isReferenceSection(section) ? 'Referencias' : `Sección ${section}`}
                  </h2>
                  <div className="overflow-auto">
                    <table className="min-w-full text-sm sm:text-base">
                      <tbody className="divide-y divide-slate-100">
                        {wordsInSection.map((w, idx) => (
                          <tr key={idx} className={`hover:${theme.bg} transition-colors group`}>
                            <td className="py-3 pr-4 font-bold text-slate-800 w-1/2 align-top">
                              {w.palabra}
                            </td>
                            <td className="py-3 text-slate-600 w-1/2 align-top">
                              {w.traduccion}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              );
            })}
          </div>
        )}

        {/* 📎 VIEW: REFERENCIAS — grouped by tipo_texto, then by funcion,
            in file order (never alphabetical); see the referenciaGroups
            memo above for how that grouping/ordering is built. */}
        {viewMode === 'referencias' && (
          <div className="space-y-8">
            {referenciaGroups.map((group) => (
              <section key={group.tipo} className="bg-white rounded-2xl shadow-sm p-6 sm:p-8 border-l-4 border-emerald-500">
                <h2 className="text-xl font-bold mb-5 text-emerald-700">
                  {formatTipoTextoLabel(group.tipo)}
                </h2>
                <div className="space-y-5">
                  {group.funcionGroups.map((funcionGroup) => (
                    <div key={funcionGroup.funcion}>
                      <h3 className="text-[11px] font-black uppercase tracking-widest text-slate-400 mb-2">
                        {funcionGroup.funcion}
                      </h3>
                      <div className="overflow-auto">
                        <table className="min-w-full text-sm sm:text-base">
                          <tbody className="divide-y divide-slate-100">
                            {funcionGroup.words.map((w, idx) => (
                              <tr key={idx} className="hover:bg-emerald-50 transition-colors group">
                                <td className="py-3 pr-4 font-bold text-slate-800 w-1/2 align-top">
                                  {w.palabra}
                                </td>
                                <td className="py-3 text-slate-600 w-1/2 align-top">
                                  {w.traduccion}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        {/* 🗂️ VIEW: TARJETAS */}
        {viewMode === 'tarjetas' && currentStudyWord && (
          <div className="flex flex-col items-center justify-center w-full max-w-2xl mx-auto relative perspective-1000 mt-4">
            <div className="w-full flex justify-between items-end mb-4 px-2">
              <span className="text-slate-400 font-bold text-xs uppercase tracking-widest">
                {studyDeck.length} Términos en juego
              </span>
              <span className="text-indigo-500 font-mono font-bold tracking-widest uppercase text-xs bg-indigo-50 px-3 py-1 rounded-md">
                Tarjeta {activeCardIndex + 1} / {studyDeck.length}
              </span>
            </div>

            {cardMode === 'flip' ? (
              <div
                onClick={() => setIsFlipped(!isFlipped)}
                className="relative w-full h-[400px] cursor-pointer group"
                style={{ perspective: "1000px" }}
              >
                <div className="w-full h-full transition-transform duration-500 ease-in-out" style={{ transformStyle: 'preserve-3d', transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0)' }}>

                  {/* FRONT */}
                  <div className="absolute inset-0 w-full h-full bg-white border border-slate-200 rounded-[2rem] p-8 flex flex-col justify-center items-center text-center shadow-xl" style={{ backfaceVisibility: 'hidden' }}>
                    <div className="absolute top-6 left-6 flex gap-2">
                      <span className="bg-slate-100 text-slate-500 text-[10px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg border border-slate-200">
                        {sectionLabelForWord(currentStudyWord)}
                      </span>
                      <span className="bg-indigo-50 text-indigo-500 text-[10px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg border border-indigo-100">
                        {currentStudyWord.metadata?.tipo || 'Término'}
                      </span>
                    </div>
                    <h2 className="text-4xl sm:text-5xl font-black text-slate-800 tracking-tighter">
                      {cardDirection === 'es-en' ? currentStudyWord.palabra : currentStudyWord.traduccion}
                    </h2>
                    <p className="absolute bottom-6 text-slate-400 text-[10px] font-bold uppercase tracking-widest">
                      Toca para voltear
                    </p>
                  </div>

                  {/* BACK */}
                  <div className="absolute inset-0 w-full h-full bg-indigo-600 rounded-[2rem] p-8 flex flex-col justify-center items-center text-center shadow-xl" style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>
                    <h3 className="text-4xl sm:text-5xl font-black text-white tracking-tighter">
                      {cardDirection === 'es-en' ? currentStudyWord.traduccion : currentStudyWord.palabra}
                    </h3>
                  </div>
                </div>
              </div>
            ) : (
              <TypeCard
                key={`${currentStudyWord.id || activeCardIndex}-${cardDirection}`}
                word={currentStudyWord}
                chapter={bundleData?.chapter}
                direction={cardDirection}
                onCorrectAnswer={handleTypedCorrect}
                onNext={nextCard}
              />
            )}

            {/* CONTROLS */}
            <div className="flex gap-6 mt-8">
              <button onClick={prevCard} className="w-16 h-16 rounded-full bg-white border border-slate-200 text-slate-400 flex items-center justify-center text-2xl hover:bg-slate-50 hover:text-indigo-600 shadow-sm transition-all active:scale-95">
                ←
              </button>
              <button onClick={nextCard} className="w-16 h-16 rounded-full bg-white border border-slate-200 text-slate-400 flex items-center justify-center text-2xl hover:bg-slate-50 hover:text-indigo-600 shadow-sm transition-all active:scale-95">
                →
              </button>
            </div>
          </div>
        )}

        {/* 🗣️ VIEW: TABÚ */}
        {viewMode === 'tabu' && currentStudyWord && (
          <div className="flex flex-col items-center justify-center w-full max-w-2xl mx-auto relative perspective-1000 mt-4">
            <div className="w-full flex justify-between items-end mb-4 px-2">
              <span className="text-slate-400 font-bold text-xs uppercase tracking-widest">
                {studyDeck.length} Pistas en juego
              </span>
              <span className="text-rose-500 font-mono font-bold tracking-widest uppercase text-xs bg-rose-50 px-3 py-1 rounded-md">
                Pista {activeCardIndex + 1} / {studyDeck.length}
              </span>
            </div>

            <div 
              onClick={() => setIsFlipped(!isFlipped)}
              className="relative w-full h-[400px] cursor-pointer group"
              style={{ perspective: "1000px" }}
            >
              <div className="w-full h-full transition-transform duration-500 ease-in-out" style={{ transformStyle: 'preserve-3d', transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0)' }}>
                
                {/* FRONT (Definición) */}
                <div className="absolute inset-0 w-full h-full bg-white border-t-8 border-rose-500 rounded-[2rem] p-8 sm:p-12 flex flex-col justify-center items-center text-center shadow-xl" style={{ backfaceVisibility: 'hidden' }}>
                  <span className="bg-rose-50 text-rose-500 text-[10px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg absolute top-6 right-6 border border-rose-100">
                    Adivina la palabra
                  </span>
                  <p className="text-xl sm:text-2xl font-medium text-slate-700 leading-relaxed">
                    {getTabuClue(currentStudyWord.definiciones?.nivel2) || currentStudyWord.traduccion}
                  </p>
                  <p className="absolute bottom-6 text-slate-400 text-[10px] font-bold uppercase tracking-widest">
                    Toca para revelar
                  </p>
                </div>

                {/* BACK (Palabra) */}
                <div className="absolute inset-0 w-full h-full bg-rose-500 rounded-[2rem] p-8 flex flex-col justify-center items-center text-center shadow-xl" style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>
                  <h3 className="text-4xl sm:text-5xl font-black text-white tracking-tighter">
                    {currentStudyWord.palabra}
                  </h3>
                </div>
              </div>
            </div>

            {/* CONTROLS */}
            <div className="flex gap-6 mt-8">
              <button onClick={prevCard} className="w-16 h-16 rounded-full bg-white border border-slate-200 text-slate-400 flex items-center justify-center text-2xl hover:bg-rose-50 hover:text-rose-500 shadow-sm transition-all active:scale-95">
                ←
              </button>
              <button onClick={nextCard} className="w-16 h-16 rounded-full bg-white border border-slate-200 text-slate-400 flex items-center justify-center text-2xl hover:bg-rose-50 hover:text-rose-500 shadow-sm transition-all active:scale-95">
                →
              </button>
            </div>
          </div>
        )}

      </div>

      {/* 📽️ PROYECTOR — full-section word wall, admin-only trigger above */}
      {projectorSection && (
        <div className="fixed inset-0 z-[200] bg-white flex flex-col p-8 sm:p-12">
          <div className="flex items-center justify-between gap-4 mb-8 shrink-0">
            <select
              value={projectorSection}
              onChange={(e) => setProjectorSection(e.target.value)}
              className="text-lg font-black text-slate-700 uppercase tracking-widest border-2 border-slate-200 rounded-xl px-4 py-2 bg-white focus:outline-none focus:border-indigo-400"
            >
              {allSections.map((sec) => (
                <option key={sec} value={sec}>{isReferenceSection(sec) ? 'Referencias' : `Sección ${sec}`}</option>
              ))}
            </select>
            <div className="flex gap-2">
              <button
                onClick={() => document.documentElement.requestFullscreen?.()}
                className="px-5 py-2 rounded-xl text-xs font-black uppercase tracking-widest text-slate-500 border-2 border-slate-200 hover:bg-slate-50 transition-colors"
              >
                ⛶ Pantalla Completa
              </button>
              <button
                onClick={() => setProjectorSection(null)}
                className="px-5 py-2 rounded-xl text-xs font-black uppercase tracking-widest text-white bg-slate-800 hover:bg-slate-700 transition-colors"
              >
                ✕ Cerrar
              </button>
            </div>
          </div>

          {(() => {
            const words = groupedWords[projectorSection] || [];
            const { columns, text } = projectorScaleFor(words.length);
            return (
              <div className={`flex-1 overflow-hidden ${columns} gap-x-10`} style={{ columnFill: 'balance' }}>
                {words.map((w, idx) => (
                  <p key={idx} className={`font-black text-slate-800 tracking-tight break-inside-avoid mb-4 ${text}`}>
                    {w.palabra}
                  </p>
                ))}
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}

// "Escribir" study mode: the single-sided counterpart to the flip card —
// shows the prompt and a text input instead of a reveal-on-click back face.
// Keyed by word+direction in the parent so navigating, shuffling, or
// switching direction always remounts this with fresh (empty) state rather
// than carrying over a stale typed answer/result from the previous word.
// Drops a leading English infinitive marker ("to speak" -> "speak") so a
// student who skips it isn't marked wrong — Spanish infinitives almost
// always translate as "to ___", and typing the bare verb is the natural
// instinct. Returns '' when there's nothing left to offer as a second
// accepted variant (the translation didn't start with "to ").
const stripLeadingTo = (s) => {
  const stripped = (s || '').replace(/^to\s+/i, '').trim();
  return stripped !== (s || '').trim() ? stripped : '';
};

function TypeCard({ word, chapter, direction, onCorrectAnswer, onNext }) {
  const [value, setValue] = useState('');
  const [result, setResult] = useState(null); // null | { correct, correctAnswer }

  const promptText = direction === 'es-en' ? word.palabra : word.traduccion;

  const checkAnswer = () => {
    if (!value.trim() || result) return;
    let correct, correctAnswer, missedAccent;
    if (direction === 'es-en') {
      // Prompted with Spanish, typing the English translation. No alt_answers
      // stored for this side, but "to ___" is accepted with or without the
      // infinitive marker.
      const translation = word.traduccion || '';
      const noTo = stripLeadingTo(translation);
      const accepted = noTo ? `${translation}, ${noTo}` : translation;
      ({ correct, missedAccent } = checkAnswerLeniently(value, accepted, false));
      correctAnswer = translation;
    } else {
      // Prompted with English, typing Spanish — alt_answers (synonyms, e.g.
      // "sano" for "saludable") widen what's accepted, same as everywhere
      // else a typed Spanish answer is graded (see utils/checkAnswer.js).
      // isVerb=false means an accent-only miss (café -> cafe) still counts
      // as correct — checkAnswerLeniently already flags it as missedAccent
      // regardless, so a student is told to watch their accents even though
      // it didn't cost them the point.
      const altAnswers = (word.alt_answers || []).map((a) => (a || '').trim()).filter(Boolean);
      const accepted = [word.palabra, ...altAnswers].filter(Boolean).join(', ');
      ({ correct, missedAccent } = checkAnswerLeniently(value, accepted, false));
      correctAnswer = word.palabra;
    }
    setResult({ correct, correctAnswer, missedAccent });
    if (correct) onCorrectAnswer?.();
  };

  return (
    <div className="relative w-full min-h-[400px] bg-white border border-slate-200 rounded-[2rem] p-8 flex flex-col justify-center items-center text-center shadow-xl gap-6">
      <div className="absolute top-6 left-6 flex gap-2">
        <span className="bg-slate-100 text-slate-500 text-[10px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg border border-slate-200">
          {(() => {
            const sec = sectionsInChapter(word.metadata?.secciones, chapter)[0];
            return isReferenceSection(sec) ? 'Referencias' : `Sec. ${sec || '-'}`;
          })()}
        </span>
        <span className="bg-indigo-50 text-indigo-500 text-[10px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg border border-indigo-100">
          {word.metadata?.tipo || 'Término'}
        </span>
      </div>

      <h2 className="text-4xl sm:text-5xl font-black text-slate-800 tracking-tighter">
        {promptText}
      </h2>

      <div className="w-full max-w-sm flex flex-col items-center gap-3">
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            // Checks on the first Enter; once answered, a second Enter
            // advances to the next card — keyboard-only flow through the deck.
            if (result) onNext?.();
            else checkAnswer();
          }}
          readOnly={!!result}
          autoFocus
          placeholder={direction === 'es-en' ? 'Escribe en inglés...' : 'Escribe en español...'}
          className={`w-full text-center text-lg font-bold px-4 py-3 rounded-xl border-2 outline-none transition-colors ${
            result
              ? result.correct
                ? result.missedAccent
                  ? 'border-amber-400 bg-amber-50 text-amber-700'
                  : 'border-emerald-400 bg-emerald-50 text-emerald-700'
                : 'border-rose-400 bg-rose-50 text-rose-700'
              : 'border-slate-200 focus:border-indigo-400 text-slate-800'
          }`}
        />
        {!result ? (
          <button
            onClick={checkAnswer}
            disabled={!value.trim()}
            className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-black text-xs uppercase tracking-widest rounded-xl transition-all active:scale-95"
          >
            Revisar
          </button>
        ) : (
          <>
            <p className={`text-sm font-bold ${result.correct ? (result.missedAccent ? 'text-amber-600' : 'text-emerald-600') : 'text-rose-600'}`}>
              {result.correct
                ? result.missedAccent
                  ? `¡Correcto! ⚠️ Cuidado con los acentos — se escribe: ${result.correctAnswer}`
                  : '¡Correcto! ✓'
                : `Respuesta: ${result.correctAnswer}`}
            </p>
            <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest">
              Presiona Enter para continuar →
            </p>
          </>
        )}
      </div>
    </div>
  );
}