import { useState, useRef, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useActiveTheme } from '../context/ThemeContext';
import { resolveCardTheme } from '../utils/resolveCardTheme';
import { CardCornerDecoration, CardOverlay } from './CardDecorations';
import { getVocabUnitWord } from '../utils/vocabUnitLabel';
import { getCanonicalTextbookName } from '../utils/textbookAccess';
import { getChapterSections, getFirstChapterSection } from '../utils/vocabChapterSections';
import { formatVocabSectionLabel, isReferenceSection } from '../utils/vocabSectionLabel';
import { loadGoogleFont } from '../utils/loadGoogleFont';

// Hovering the card previews the back (mouse only) — but the front also
// carries two real links in its own corner, which sit inside the same
// hoverable area. A short hover-intent delay alone isn't enough to protect
// them: it only changes the odds of a race between the timer and a click
// landing, so a cursor moving at normal speed can still have the card flip
// away right as it reaches a link. Tracking the pointer with onMouseMove
// instead, and refusing to arm (or immediately disarming) the hover timer
// whenever it's currently over an <a>, removes the race entirely — a link
// can never disappear out from under an approaching cursor.
const HOVER_INTENT_DELAY_MS = 200;

const BACK_LINK = 'inline-flex min-h-11 min-w-14 items-center justify-center rounded-lg bg-white/15 px-3 text-lg font-bold text-white transition-colors hover:bg-white/30';
const cardBoxShadow = '3px 4px 0 0 rgba(0,0,0,0.18), 0 10px 22px rgba(0,0,0,0.14)';

// One physical flashcard: a front (chapter + two quick links) and a 3D-
// flipped back (every section in this chapter, plus "todo el capítulo").
// Only the current FRONT card in a stack is hoverable/flippable — a card
// peeking out from behind just waits for a click to be brought forward.
function FlipCard({ bundleId, bundle, isAdmin, course, quizSection, cardTheme, transform, zIndex, isFront, onBringToFront }) {
  // `flipped` is the single source of truth for which face shows — hover
  // and click both just set it, rather than being two separate booleans
  // ANDed/ORed together. That union was the bug: with hover and "clicked"
  // as independent state, clicking a card back to its front while the
  // cursor was still physically resting on it left `hovering` stuck true,
  // so the card stayed visually flipped no matter how many times you
  // clicked it — only moving the mouse away actually un-flipped it.
  // `lockedByClick` means the CURRENT flipped state was set by a click
  // (not a passing hover), so mousing away must not auto-revert it; only
  // another click (on the card or anywhere else) can clear it.
  const [flipped, setFlipped] = useState(false);
  const [lockedByClick, setLockedByClick] = useState(false);
  const hoverTimerRef = useRef(null);
  const cardRef = useRef(null);

  // A click elsewhere on the page (an "empty" area, another card, anything)
  // un-sticks a card that was flipped by clicking it — clicking the card
  // itself already toggles it back via handleActivate below, so this only
  // ever needs to listen while the sticky flip is actually on.
  useEffect(() => {
    if (!lockedByClick) return;
    const handleOutsideClick = (e) => {
      if (cardRef.current && !cardRef.current.contains(e.target)) {
        setFlipped(false);
        setLockedByClick(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [lockedByClick]);
  // Gating on isFront here (rather than resetting flipped/lockedByClick
  // when a card stops being front) is enough on its own — a card that's
  // no longer front always shows its own front face regardless of
  // whatever stale state it's still carrying internally.
  const displayFlipped = isFront && flipped;

  useEffect(() => () => clearTimeout(hoverTimerRef.current), []);

  const handleMouseEnter = (e) => {
    if (!isFront || lockedByClick) return;
    if (e.target.closest('a')) return; // entered the card already on a link (e.g. via keyboard focus) — never arm
    clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = setTimeout(() => setFlipped(true), HOVER_INTENT_DELAY_MS);
  };
  const handleMouseMove = (e) => {
    if (!isFront || lockedByClick) return;
    if (e.target.closest('[data-front] a')) {
      // Over one of the front's links — never let it vanish out from under the cursor.
      // (Never the back's own links: turning the card there put the front's button under the click.)
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
      setFlipped(false);
    }
  };
  const handleMouseLeave = () => {
    clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = null;
    if (!lockedByClick) setFlipped(false);
  };
  const handleActivate = () => {
    if (!isFront) {
      onBringToFront();
      return;
    }
    clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = null;
    const next = !flipped;
    setFlipped(next);
    setLockedByClick(next);
  };
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleActivate();
    }
  };
  // A link inside the card must navigate on its own, never also toggle
  // the flip or bring-to-front behavior of the card it sits on.
  const stopBubble = (e) => e.stopPropagation();

  const adminQuery = isAdmin ? `?course=${course}` : '';
  const adminQueryAmp = isAdmin ? `&course=${course}` : '';
  const sections = useMemo(() => getChapterSections(bundle), [bundle]);
  // The section the class is on: the one of the next vocab quiz in this chapter.
  const currentSection = sections.find((s) => s === quizSection) || getFirstChapterSection(bundle);
  const unitWord = bundle ? getVocabUnitWord(bundle.textbook) : '';
  const chapterLabel = bundle ? `${unitWord} ${bundle.chapter}` : bundleId.replace(/_/g, ' ');
  const textbookLabel = bundle ? getCanonicalTextbookName(bundle.textbook) : '';

  const faceStyle = { backfaceVisibility: 'hidden', boxShadow: cardBoxShadow, ...cardTheme.style };

  return (
    <div
      ref={cardRef}
      role="button"
      tabIndex={0}
      aria-label={`${chapterLabel} — tarjeta de vocabulario`}
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={handleActivate}
      onKeyDown={handleKeyDown}
      className="absolute inset-0 cursor-pointer select-none outline-none"
      style={{ transform, zIndex, transition: 'transform 0.4s ease' }}
    >
      <div className="relative w-full h-full" style={{ perspective: '1200px' }}>
        <div
          className="relative w-full h-full transition-transform duration-500 ease-in-out"
          style={{ transformStyle: 'preserve-3d', transform: displayFlipped ? 'rotateY(180deg)' : 'rotateY(0)' }}
        >
          {/* FRONT */}
          <div
            data-front=""
            className="absolute inset-0 rounded-2xl border-2 border-black/10 p-6 flex flex-col justify-between bg-teal-700"
            style={faceStyle}
          >
            <CardOverlay overlay={cardTheme.overlay} />
            <CardCornerDecoration decoration={cardTheme.cornerDecoration} />
            <div className="relative min-w-0">
              <span
                className="block text-xs font-black uppercase tracking-widest truncate"
                style={{ color: cardTheme.textColor || 'rgba(255,255,255,0.75)' }}
              >
                {textbookLabel || 'Vocabulario'}
              </span>
              <h3
                className="text-5xl leading-tight truncate"
                style={{ fontFamily: "'Caveat', cursive", color: cardTheme.headingColor || '#fff' }}
              >
                {chapterLabel}
              </h3>
            </div>

            <div className="relative flex items-center justify-between gap-2">
              <Link
                to={`/vocabulario${adminQuery}`}
                onClick={stopBubble}
                className="text-[11px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/30 text-white transition-colors"
              >
                Índice
              </Link>
              <span
                className="flex-1 text-center text-[11px] font-black uppercase tracking-widest truncate"
                style={{ color: cardTheme.textColor || 'rgba(255,255,255,0.6)' }}
              >
                Vocabulario
              </span>
              {currentSection && (
                <Link
                  to={`/vocabulario/${bundleId}?section=${encodeURIComponent(currentSection)}${adminQueryAmp}`}
                  onClick={stopBubble}
                  className="text-[11px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/30 text-white transition-colors"
                >
                  Sección {currentSection} →
                </Link>
              )}
            </div>
          </div>

          {/* BACK */}
          <div
            className="absolute inset-0 rounded-2xl border-2 border-black/10 p-6 overflow-y-auto bg-teal-700"
            style={{ ...faceStyle, transform: 'rotateY(180deg)' }}
          >
            <span
              className="block text-[11px] font-black uppercase tracking-widest mb-3"
              style={{ color: cardTheme.textColor || 'rgba(255,255,255,0.75)' }}
            >
              Secciones
            </span>
            {/* All in sight at once: a list used to hide the last ones below the edge. */}
            <div className="flex flex-wrap gap-2">
              {sections.map((sec) => (
                <Link
                  key={sec}
                  to={`/vocabulario/${bundleId}?section=${encodeURIComponent(sec)}${adminQueryAmp}`}
                  onClick={stopBubble}
                  aria-label={formatVocabSectionLabel(sec)}
                  className={BACK_LINK}
                >
                  {isReferenceSection(sec) ? 'Referencias' : sec}
                </Link>
              ))}
              <Link to={`/vocabulario/${bundleId}${adminQuery}`} onClick={stopBubble} className={BACK_LINK}>
                Todo el capítulo
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// "Vocabulario 3.5" -> "3.5", from the first quiz of this chapter that hasn't passed.
const nextQuizSection = (evals, liveDia, chapter) =>
  evals
    .filter((e) => Number(e.dia) >= Number(liveDia))
    .sort((a, b) => a.dia - b.dia)
    .map((e) => /vocab\S*\s+(\d+\.\d+)/i.exec(e.label)?.[1])
    .find((s) => s?.split('.')[0] === String(chapter));

const STACK_OFFSET_PX = 22;
const STACK_TILT_DEG = 1.6;

export default function VocabFlashcard({ bundleIds = [], bundleDetails = {}, evals = [], liveDia, isAdmin, course }) {
  const { theme } = useActiveTheme() || {};
  const cardTheme = resolveCardTheme(theme, 'vocabulario');

  useEffect(() => {
    loadGoogleFont('Caveat', [600, 700]);
  }, []);

  // Newest chapter (highest number) in front by default, on load or
  // whenever the actual set of bundles for today changes (a new día).
  const orderedIds = useMemo(() => {
    return [...bundleIds].sort((a, b) => {
      const chA = Number(bundleDetails[a]?.chapter);
      const chB = Number(bundleDetails[b]?.chapter);
      if (!Number.isNaN(chA) && !Number.isNaN(chB)) return chB - chA;
      return b.localeCompare(a);
    });
  }, [bundleIds, bundleDetails]);

  const [frontBundleId, setFrontBundleId] = useState(orderedIds[0]);
  // Reset to the newest chapter whenever today's actual bundle set changes
  // (a new día) — compared during render against state (not a ref, which
  // React disallows reading/writing mid-render), per React's documented
  // pattern for resetting state from a changed input rather than an effect.
  const bundleIdsKey = bundleIds.join(',');
  const [prevBundleIdsKey, setPrevBundleIdsKey] = useState(bundleIdsKey);
  if (prevBundleIdsKey !== bundleIdsKey) {
    setPrevBundleIdsKey(bundleIdsKey);
    setFrontBundleId(orderedIds[0]);
  }

  const safeFront = orderedIds.includes(frontBundleId) ? frontBundleId : orderedIds[0];
  const displayOrder = useMemo(
    () => [safeFront, ...orderedIds.filter((id) => id !== safeFront)],
    [orderedIds, safeFront]
  );

  if (bundleIds.length === 0) {
    return (
      <div className="relative" style={{ height: 190 }}>
        <Link
          to={`/vocabulario${isAdmin ? `?course=${course}` : ''}`}
          className="absolute inset-0 rounded-2xl border-2 border-black/10 p-6 flex flex-col justify-between bg-teal-700 transition-transform hover:-translate-y-1"
          style={{ transform: 'rotate(-1deg)', boxShadow: cardBoxShadow, ...cardTheme.style }}
        >
          <CardOverlay overlay={cardTheme.overlay} />
          <CardCornerDecoration decoration={cardTheme.cornerDecoration} />
          <div className="relative">
            <span className="block text-xs font-black uppercase tracking-widest" style={{ color: cardTheme.textColor || 'rgba(255,255,255,0.75)' }}>
              Vocabulario
            </span>
            <h3 className="text-5xl leading-tight" style={{ fontFamily: "'Caveat', cursive", color: cardTheme.headingColor || '#fff' }}>
              Explora el índice
            </h3>
          </div>
          <p className="relative text-sm font-medium" style={{ color: cardTheme.textColor || 'rgba(255,255,255,0.85)' }}>
            No hay un capítulo asignado hoy — busca cualquier palabra de cualquier capítulo aquí.
          </p>
        </Link>
      </div>
    );
  }

  return (
    <div className="relative" style={{ height: 230, marginBottom: (displayOrder.length - 1) * STACK_OFFSET_PX }}>
      {displayOrder.map((bundleId, distance) => {
        const isFront = distance === 0;
        const transform = isFront
          ? `rotate(${STACK_TILT_DEG}deg)`
          : `translate(${distance * STACK_OFFSET_PX}px, ${distance * STACK_OFFSET_PX}px) rotate(${-STACK_TILT_DEG - (distance - 1) * 1.1}deg)`;
        return (
          <FlipCard
            key={bundleId}
            bundleId={bundleId}
            bundle={bundleDetails[bundleId]}
            quizSection={nextQuizSection(evals, liveDia, bundleDetails[bundleId]?.chapter)}
            isAdmin={isAdmin}
            course={course}
            cardTheme={cardTheme}
            transform={transform}
            zIndex={displayOrder.length - distance}
            isFront={isFront}
            onBringToFront={() => setFrontBundleId(bundleId)}
          />
        );
      })}
    </div>
  );
}
