import React from 'react';
import { Link } from 'react-router-dom';
import { useActiveTheme } from '../context/ThemeContext';
import { resolveCardTheme } from '../utils/resolveCardTheme';
import { CardCornerDecoration, CardOverlay } from './CardDecorations';
import { tornEdgeClipPath } from '../utils/tornPaperEdge';
import { resolveOverrideMain, resolveOverrideAccent } from '../utils/resolveOverrideColor';
import { darkenHex } from '../utils/color';

// Easy to flip: 'bottom' (torn along the bottom edge only, the rest of the
// card stays a clean rectangle) or 'all' (torn the whole way around, like
// a clipping actually torn out of a magazine page).
const TORN_EDGE_SIDES = 'bottom';

const Curiosidad = ({ curiosidades = [], userData }) => {
  const { theme } = useActiveTheme() || {};
  // cardOverrides.curiosidad may be a plain hex string (legacy) or a
  // {main, accent} object (since the main+accent+intensity redesign) — see
  // resolveOverrideColor.js.
  const curiosidadOverride = theme?.styles?.cardOverrides?.curiosidad;
  const themeColor = resolveOverrideMain(curiosidadOverride);
  const themeAccent = resolveOverrideAccent(curiosidadOverride);
  // This card has always been a light paper-colored surface rather than
  // the solid gradient fill resolveCardTheme's `style` builds for other
  // cards — only its decoration/overlay layers are used here, same as
  // before this redesign. The banner strip below is the new, more visible
  // place a theme's color actually shows.
  const cardTheme = resolveCardTheme(theme, 'curiosidad');
  const bannerColor = themeAccent || theme?.styles?.accent || themeColor || '#0284c7';
  const clipPath = tornEdgeClipPath(TORN_EDGE_SIDES);
  // The paper itself — themeable via cardOverrides.curiosidad's "Principal"
  // color (Temas), defaulting to the original cream. A "backing" layer in a
  // darkened shade of that same color peeks out from just behind the torn
  // notches (see the wrapper/wrapperTransform below) — the whole point of
  // this card is a torn-paper silhouette, and a plain drop-shadow doesn't
  // work for that: box-shadow is clipped away entirely by clip-path, and
  // even filter: drop-shadow reads as too faint once the paper color sits
  // close to the page background (confirmed visually — a cream paper on a
  // near-white page was nearly invisible at the torn edge without this).
  const paperColor = themeColor || '#fdfaf3';
  const backingColor = darkenHex(paperColor, 0.45);
  const backingTransform = TORN_EDGE_SIDES === 'all' ? 'scale(1.015)' : 'translateY(6px)';

  if (!curiosidades || curiosidades.length === 0) return null;

  return (
    <div className="space-y-8">
      {curiosidades.map((item, idx) => {
        const title = item.title || item.titulo;
        const image = item.img || item.imagen || item.image_url;
        const completed = Boolean(userData?.progress?.curiosidades?.[item.id]?.completed);

        return (
          <div
            key={item.id || idx}
            className="relative"
            style={{ filter: 'drop-shadow(0 6px 10px rgba(0,0,0,0.15))' }}
          >
            {/* Backing layer — a darker shade of the paper color, offset
                just behind the torn notches so it peeks through as a thin,
                clearly-visible rim tracing the tear, regardless of how
                close the paper color sits to the page background behind
                it (pointer-events-none: nothing interactive ever sits in
                that sliver, and clicks there should fall through to
                whatever's really behind the card, not this decoration). */}
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{ clipPath, backgroundColor: backingColor, transform: backingTransform }}
            />
            <article
              className={`relative pb-8 ${TORN_EDGE_SIDES === 'all' ? 'pt-10' : ''}`}
              style={{ clipPath, backgroundColor: paperColor }}
            >
              <CardOverlay overlay={cardTheme.overlay} />
              <CardCornerDecoration decoration={cardTheme.cornerDecoration} />

              {/* Masthead banner — in 'all' mode the torn top edge needs a
                  sliver of blank paper above the banner to bite into,
                  or it tears right through the banner text instead. */}
              <div
                className="relative px-4 py-3 text-center"
                style={{ backgroundColor: bannerColor }}
              >
                <span className="font-black uppercase tracking-wide text-white text-base sm:text-lg [text-shadow:1px_1px_0_rgba(0,0,0,0.15)]">
                  Curiosidad
                </span>
              </div>

              <div className="relative px-6 sm:px-8 pt-6">
                {/* Picture, centered like a pasted-in photo */}
                {image && (
                  <div className="mb-5 mx-auto w-fit max-w-full bg-white p-2 border border-stone-200 shadow-sm rotate-[-1deg]">
                    <img
                      src={image}
                      alt={title}
                      className="max-h-64 object-contain mx-auto"
                    />
                  </div>
                )}

                {/* Headline */}
                <h2 className="text-center text-2xl sm:text-3xl font-black text-stone-900 leading-tight tracking-tight mb-5">
                  {title}
                </h2>

                {/* Interactive quiz entry point — only shown once this curiosidad
                    actually has questions attached (see CuriosidadQuestionsModal) */}
                <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
                  {item.questions?.length > 0 && (
                    <Link
                      to={`/curiosidad-quiz/${item.id}`}
                      className="inline-flex items-center gap-2 text-white font-black uppercase tracking-widest text-xs px-6 py-3 rounded-xl shadow-sm transition-transform hover:-translate-y-0.5"
                      style={{ backgroundColor: bannerColor }}
                    >
                      🧠 Ponte a prueba
                    </Link>
                  )}
                  <Link to="/curiosidades" className="py-2 font-bold text-stone-700 underline underline-offset-4 hover:text-stone-950">
                    Mi tabla de lotería
                  </Link>
                </div>
              </div>

              {/* Completion stamp — stays visible (and the card stays fully
                  clickable, see pointer-events-none) after the student has
                  already played today's curiosidad, per
                  users.progress.curiosidades[id].completed. */}
              {completed && (
                <div
                  className="absolute top-4 right-4 sm:top-6 sm:right-6 pointer-events-none select-none"
                  style={{ transform: 'rotate(-11deg)' }}
                >
                  <div
                    className="border-[3px] border-red-600 rounded-md px-3 py-1.5"
                    style={{ boxShadow: 'inset 0 0 0 2px rgba(220,38,38,0.55)', mixBlendMode: 'multiply', opacity: 0.85 }}
                  >
                    <span className="block font-black uppercase tracking-widest text-red-600 text-sm sm:text-base leading-none">
                      Completado
                    </span>
                  </div>
                </div>
              )}
            </article>
          </div>
        );
      })}
    </div>
  );
};

export default Curiosidad;
