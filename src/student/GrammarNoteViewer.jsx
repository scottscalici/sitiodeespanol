import { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { getCachedCollection } from '../utils/firestoreCache';
import { useActiveTheme } from '../context/ThemeContext';
import { resolveCardTheme } from '../utils/resolveCardTheme';
import { resolveOverrideMain } from '../utils/resolveOverrideColor';
import PrintShop from '../components/scenes/PrintShop';
import { CardCornerDecoration, CardOverlay } from '../components/CardDecorations';
import { BLOCK_TYPES } from '../shared/noteBlocks';
import useDone from '../hooks/useDone';
import { practiceOf } from '../utils/imprenta';
import PrintingPress from '../components/imprenta/PrintingPress';
import TypeLine, { WoodTitle } from '../components/imprenta/TypeLine';
import Stamp from '../components/shared/Stamp';
import NoteSheets from '../components/imprenta/NoteSheets';
import Tray from '../components/imprenta/Tray';

// Renders one note's `blocks` array via the shared block-type registry —
// the `showEnglish` toggle and `existingIds` (for safe forward-reference
// links) are threaded through to every block; each type ignores whatever
// props it doesn't need.
// `press` (from usePress) sets a line of type when a practice block is finished.
const BlockList = ({ blocks, showEnglish, existingIds, press }) => (
  <div className="space-y-6">
    {(blocks || []).map((block, i) => {
      const BlockRenderer = BLOCK_TYPES[block.type]?.Renderer;
      if (!BlockRenderer) return null;
      const line = press.set.has(i) && !press.printed && press.lines.findIndex((l) => l.index === i);
      return (
        <div key={i}>
          <BlockRenderer block={block} showEnglish={showEnglish} existingIds={existingIds} onPracticed={() => press.setLine(i)} />
          {line >= 0 && line !== false && (
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold text-stone-600">
              Línea {line + 1} de {press.lines.length}
              <TypeLine text={press.lines[line].text} setting={press.justSet === i} />
            </div>
          )}
        </div>
      );
    })}
  </div>
);

// The practice of one note, as lines of type for the press. Kept in
// progress.imprenta[id]: the lines set so far, and when the page was printed
// (which stays, even if questions are added to the note later).
const usePress = (id, note) => {
  const { done, mark } = useDone('imprenta');
  const [justSet, setJustSet] = useState(null);
  const [pressing, setPressing] = useState(false);
  const lines = useMemo(() => practiceOf(note), [note]);
  const printed = done[id]?.impresa;
  const set = new Set(lines.map((l) => l.index).filter((i) => printed || done[id]?.lineas?.includes(i)));
  const setLine = (index) => {
    if (printed || set.has(index)) return;
    const lineas = [...set, index];
    const impresa = lineas.length === lines.length;
    setJustSet(index);
    setPressing(impresa);
    mark(id, impresa ? { lineas, impresa: new Date().toISOString() } : { lineas });
  };
  return { lines, set, printed, pressing, justSet, setLine };
};

// A landing page's `subtopics` for NoteSheets. One that isn't written yet (notes
// are built a couple of topics ahead) has no page, and shows as "Próximamente".
const subtopicNotes = (subtopics, allPages) =>
  (subtopics || []).map((entry) => {
    const page = allPages.find((p) => p.id === entry.id);
    return { id: entry.id, title: entry.label || page?.title || entry.id, page };
  });

// The top of every note: its title in wood type and how much of its page is set.
const NoteTop = ({ title, press }) => (
  <div className="mb-6 border-b-2 border-stone-300 pb-5">
    <WoodTitle>{title}</WoodTitle>
    {press.lines.length > 0 && !press.printed && (
      <p className="mt-4! flex flex-wrap items-center gap-x-3 gap-y-2 font-semibold text-stone-700">
        <Tray total={press.lines.length} count={press.set.size} />
        {press.set.size ? `${press.set.size} de ${press.lines.length} líneas de tu página` : 'Cada práctica pone una línea. Con todas, se imprime tu página.'}
      </p>
    )}
  </div>
);

export default function GrammarNoteViewer() {
  const { noteId } = useParams();
  return <Note key={noteId} noteId={noteId} />;
}

function Note({ noteId }) {
  const navigate = useNavigate();
  const { theme } = useActiveTheme() || {};

  const [noteData, setNoteData] = useState(null);
  const [allPages, setAllPages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showEnglish, setShowEnglish] = useState(false);
  const legacyContentRef = useRef(null);

  useEffect(() => {
    const fetchNote = async () => {
      if (!noteId) return;
      setLoading(true);
      setShowEnglish(false);
      try {
        const docId = noteId.trim().toLowerCase().replace(/\s+/g, '_');
        const [snap, pages] = await Promise.all([getDoc(doc(db, 'grammar_pages', docId)), getCachedCollection('grammar_pages')]);
        setAllPages(pages);
        if (snap.exists()) {
          setNoteData(snap.data());
        } else {
          console.warn('Grammar note not found:', docId);
          setNoteData(null);
        }
      } catch (err) {
        console.error('Error fetching grammar note:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchNote();
  }, [noteId]);

  // dangerouslySetInnerHTML parses <script> tags into inert elements that
  // never run — standard DOM behavior for anything inserted as innerHTML,
  // not a React bug. A legacy note with an inline <script> (e.g. a clickable
  // interactive flowchart) that worked fine as a standalone .html file goes
  // dead here unless its scripts are re-created and re-inserted, which is
  // what actually makes the browser execute them.
  useEffect(() => {
    const container = legacyContentRef.current;
    if (!container) return;
    Array.from(container.querySelectorAll('script')).forEach((oldScript) => {
      const newScript = document.createElement('script');
      Array.from(oldScript.attributes).forEach((attr) => newScript.setAttribute(attr.name, attr.value));
      newScript.textContent = oldScript.textContent;
      oldScript.replaceWith(newScript);
    });
    // Some legacy notes' own scripts scroll the page on load (e.g. an old
    // standalone page that auto-scrolled to a highlighted row or an input) —
    // a leftover of being a standalone .html page, where that made sense.
    // Here it runs AFTER the route-level scroll-to-top reset (this note's
    // content, and therefore its script, only exists once the async
    // Firestore fetch resolves — well after that earlier reset already
    // fired), so it was winning the race and leaving the page scrolled away
    // from the top. Forcing it back once more, right after the script's own
    // synchronous execution, makes landing at the top the final word.
    window.scrollTo(0, 0);
  }, [noteData?.htmlContent]);

  const existingIds = useMemo(() => new Set(allPages.map((p) => p.id)), [allPages]);
  const accentColor = resolveOverrideMain(theme?.styles?.cardOverrides?.notaGramatica);
  // The content card is a plain white surface with just a colored top-border
  // accent, not resolveCardTheme's solid gradient fill, so only its
  // decoration/overlay layers are used here — the border keeps using the
  // existing flat accentColor so a theme with cardOverrides.notaGramatica
  // but no named cardStyle keeps working exactly as before.
  const cardTheme = resolveCardTheme(theme, 'notaGramatica');
  const resolvedId = noteId ? noteId.trim().toLowerCase().replace(/\s+/g, '_') : '';
  const press = usePress(resolvedId, noteData);
  const isLandingForPrint = noteData?.type === 'landing';
  const topicPrintIds = isLandingForPrint
    ? [resolvedId, ...(noteData.subtopics || []).map((s) => s.id).filter((id) => existingIds.has(id))]
    : [];

  if (loading) {
    return (
      <div className="min-h-screen bg-[#2c3236] flex items-center justify-center text-white">
        <p className="animate-pulse font-bold text-slate-400 uppercase tracking-widest">Cargando Nota...</p>
      </div>
    );
  }

  const isLanding = noteData?.type === 'landing';
  const isBlockNote = !isLanding && Array.isArray(noteData?.blocks);
  const hasEnglishContent = isBlockNote && (noteData.blocks || []).some((b) => b.textEn || (b.items || []).some?.((it) => it?.en));

  return (
    <div className="min-h-screen relative text-white font-sans">
      <PrintShop />
      <div className={`relative z-10 mx-auto w-full px-3 pt-5 pb-28 sm:px-6 ${press.lines.length ? 'max-w-4xl lg:max-w-[78rem]' : 'max-w-4xl'}`}>
        {/* TOP NAVIGATION BAR */}
        <div className="flex flex-wrap justify-between items-center gap-3 mb-6 pb-4 border-b border-white/15">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => navigate(-1)}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-black uppercase tracking-wider transition-all border border-slate-700"
            >
              ← Volver
            </button>
            <Link
              to="/gramatica"
              className="px-4 py-2 bg-indigo-950/40 hover:bg-indigo-900/60 text-indigo-300 rounded-xl text-xs font-black uppercase tracking-wider transition-all border border-indigo-800/50"
            >
              📚 Índice Completo
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {noteData && (
              <Link
                to={`/gramatica/imprimir?ids=${encodeURIComponent(isLandingForPrint ? topicPrintIds.join(',') : resolvedId)}`}
                className="px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700"
              >
                🖨 {isLandingForPrint ? 'Imprimir Tema' : 'Imprimir'}
              </Link>
            )}
            {hasEnglishContent && (
              <button
                onClick={() => setShowEnglish((v) => !v)}
                className={`px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border ${
                  showEnglish ? 'bg-sky-600 border-sky-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-300'
                }`}
              >
                🇬🇧 Ver en inglés
              </button>
            )}
            {noteData?.category && (
              <span className="text-xs font-black uppercase tracking-widest text-emerald-400 bg-emerald-950/40 px-3 py-1 rounded-full border border-emerald-900/50">
                {noteData.category}
              </span>
            )}
          </div>
        </div>

        {/* CONTENT CARD */}
        <div className={press.lines.length ? 'grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] xl:grid-cols-[minmax(0,1fr)_21rem]' : ''}>
        <div
          className="relative overflow-hidden bg-white border border-slate-200 p-5 sm:p-8 md:p-12 rounded-2xl shadow-xl text-left"
          style={accentColor ? { borderTopColor: accentColor, borderTopWidth: 4 } : undefined}
        >
          <CardOverlay overlay={cardTheme.overlay} />
          <CardCornerDecoration decoration={cardTheme.cornerDecoration} />
          {press.printed && <Stamp ink="#b91c1c" landing={press.pressing} className="mb-4 ml-auto [animation-delay:1.7s]!">Impreso</Stamp>}
          {!noteData ? (
            <div className="text-center py-16">
              <p className="text-xl font-bold text-rose-500 mb-2">Nota no encontrada</p>
              <p className="text-sm text-slate-500">
                Asegúrate de que el documento en la colección <code className="text-sky-600 bg-sky-50 px-1 rounded">grammar_pages</code> coincida con el enlace.
              </p>
            </div>
          ) : isLanding ? (
            <div>
              <NoteTop title={noteData.title || noteId} press={press} />
              {Array.isArray(noteData.blocks) && noteData.blocks.length > 0 && (
                <div className="mb-8">
                  <BlockList blocks={noteData.blocks} showEnglish={showEnglish} existingIds={existingIds} press={press} />
                </div>
              )}
              <NoteSheets notes={subtopicNotes(noteData.subtopics, allPages)} />
            </div>
          ) : isBlockNote ? (
            <div>
              <NoteTop title={noteData.title || noteId} press={press} />
              <BlockList blocks={noteData.blocks} showEnglish={showEnglish} existingIds={existingIds} press={press} />
            </div>
          ) : (
            <div>
              <NoteTop title={noteData.title || noteId} press={press} />

              {/* TABLE & CODE FORCING STYLES (legacy HTML notes) */}
              <style>{`
                .grammar-doc table { width: 100%; border-collapse: collapse; margin: 1.5rem 0; }
                .grammar-doc th { background: #f8fafc; color: #0f172a !important; font-weight: 900; padding: 12px; border: 2px solid #cbd5e1; }
                .grammar-doc td { padding: 12px; border: 1px solid #e2e8f0; color: #334155 !important; font-weight: 500; }
                .grammar-doc code { background: #f0f9ff; color: #0284c7 !important; font-weight: 800; padding: 3px 6px; border-radius: 4px; }
              `}</style>
              <div ref={legacyContentRef} className="grammar-doc prose max-w-none text-slate-700 leading-relaxed space-y-4" dangerouslySetInnerHTML={{ __html: noteData.htmlContent }} />
            </div>
          )}
        </div>
          {press.lines.length > 0 && (
            <div className="mx-auto w-full max-w-md self-start lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
              <PrintingPress title={noteData.title} {...press} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
