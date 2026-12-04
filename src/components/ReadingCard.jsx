import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useActiveTheme } from '../context/ThemeContext';
import { resolveCardTheme } from '../utils/resolveCardTheme';
import { CardCornerDecoration, CardOverlay } from './CardDecorations';
import { isImageUrl } from '../utils/isImageUrl';
import { resolveOverrideMain, resolveOverrideAccent } from '../utils/resolveOverrideColor';
import { loadGoogleFont } from '../utils/loadGoogleFont';

// A classic "typed on a typewriter" Google Font — distinct, slightly worn
// letterforms, used for every piece of text on this card (not wired into
// the theme system's own fontHeading/fonts.* slots, since that's for a
// season to pick its OWN site-wide fonts — this card's identity is fixed,
// the same way Curiosidad's torn-paper look or Estructura's dictionary
// serif don't change with the season either).
const TYPEWRITER_FONT = 'Special Elite';
const typewriterStyle = { fontFamily: `'${TYPEWRITER_FONT}', 'Courier New', monospace` };

// A reading card assigned to a specific day/course — same tile pattern as
// PracticeCard.jsx, linking into ReadingCardEngine's course+día route.
// Styled as a page out of a book: a warm paper background, a bookmark
// ribbon (theme-accent colored, like Curiosidad's masthead banner) hanging
// from the top edge with a real notched end, and a typewriter font
// throughout. Always links to the same reading for a given día, so — same
// reasoning as El Recreo's card — this stays a plain Link with decorative
// hover polish, no reveal-then-commit state machine.
export default function ReadingCard({ card }) {
  const { theme } = useActiveTheme() || {};
  const cardTheme = resolveCardTheme(theme, 'readingCard');
  const readingOverride = theme?.styles?.cardOverrides?.readingCard;
  const paperColor = resolveOverrideMain(readingOverride) || '#f7f1e1';
  const ribbonColor = resolveOverrideAccent(readingOverride) || theme?.styles?.accent || '#b91c1c';

  useEffect(() => {
    loadGoogleFont(TYPEWRITER_FONT, [400]);
  }, []);

  if (!card) return null;

  return (
    <Link
      to={`/lectura/tarjeta/${card.course}/${card.dia}`}
      className="group relative block overflow-hidden rounded-2xl p-6 shadow-xl transition-all hover:shadow-2xl hover:-translate-y-1"
      style={{ backgroundColor: paperColor, boxShadow: 'inset 7px 0 10px -7px rgba(0,0,0,0.3)' }}
    >
      <CardOverlay overlay={cardTheme.overlay} />
      <CardCornerDecoration decoration={cardTheme.cornerDecoration} />

      {/* Bookmark ribbon — hangs from the top edge with a real V-notch cut
          into its bottom end, like a physical ribbon bookmark. Lengthens
          on hover as its one piece of decorative interactivity. */}
      <div
        className="absolute right-7 top-0 w-7 h-[64px] group-hover:h-20 transition-[height] duration-300 ease-out"
        style={{
          backgroundColor: ribbonColor,
          clipPath: 'polygon(0 0, 100% 0, 100% 82%, 50% 100%, 0 82%)',
          boxShadow: '0 2px 5px rgba(0,0,0,0.25)',
        }}
      />

      <div className="relative flex items-center gap-4 pr-6">
        <div className="w-14 h-14 shrink-0 rounded-xl bg-black/5 flex items-center justify-center overflow-hidden">
          {card.passage?.images?.[0] ? (
            <img src={card.passage.images[0]} alt="" className="w-full h-full object-cover" />
          ) : isImageUrl(theme?.styles?.imageOverrides?.readingCard) ? (
            <img src={theme.styles.imageOverrides.readingCard} alt="" className="w-full h-full object-cover" />
          ) : (
            <span className="text-3xl">{theme?.styles?.imageOverrides?.readingCard || '📖'}</span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <span
            className="block text-xs uppercase tracking-widest mb-1"
            style={{ ...typewriterStyle, color: ribbonColor }}
          >
            Lectura · Día {card.dia}
          </span>
          <h3
            className="text-xl truncate"
            style={{ ...typewriterStyle, color: cardTheme.headingColor || '#292524' }}
          >
            {card.title}
          </h3>
          <p
            className="text-sm mt-1 line-clamp-2"
            style={{ ...typewriterStyle, color: cardTheme.textColor || '#57534e' }}
          >
            {card.questions?.length || 0} preguntas de comprensión.
          </p>
        </div>
      </div>

      <div className="mt-5 flex justify-end">
        <span
          className="text-white text-sm px-6 py-2.5 rounded-lg text-center uppercase tracking-wider transition-colors shadow-sm inline-flex items-center gap-2"
          style={{ ...typewriterStyle, backgroundColor: ribbonColor }}
        >
          Leer <span>→</span>
        </span>
      </div>
    </Link>
  );
}
