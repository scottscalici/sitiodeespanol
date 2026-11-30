import React from 'react';
import { Link } from 'react-router-dom';
import { useActiveTheme } from '../context/ThemeContext';
import { resolveCardTheme } from '../utils/resolveCardTheme';
import { CardCornerDecoration, CardOverlay } from './CardDecorations';
import { tornEdgeClipPath } from '../utils/tornPaperEdge';
import { resolveOverrideMain, resolveOverrideAccent } from '../utils/resolveOverrideColor';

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

  if (!curiosidades || curiosidades.length === 0) return null;

  return (
    <div className="space-y-8">
      {curiosidades.map((item, idx) => {
        const title = item.title || item.titulo;
        const image = item.img || item.imagen || item.image_url;
        const completed = Boolean(userData?.progress?.curiosidades?.[item.id]?.completed);

        return (
          <article
            key={item.id || idx}
            className={`relative bg-[#fdfaf3] shadow-lg pb-8 ${TORN_EDGE_SIDES === 'all' ? 'pt-10' : ''}`}
            style={{ clipPath, borderColor: themeColor || undefined }}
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
                ¿Sabías que...?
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
              {item.questions?.length > 0 && (
                <div className="flex justify-center">
                  <Link
                    to={`/curiosidad-quiz/${item.id}`}
                    className="inline-flex items-center gap-2 text-white font-black uppercase tracking-widest text-xs px-6 py-3 rounded-xl shadow-sm transition-transform hover:-translate-y-0.5"
                    style={{ backgroundColor: bannerColor }}
                  >
                    🧠 Ponte a prueba
                  </Link>
                </div>
              )}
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
        );
      })}
    </div>
  );
};

export default Curiosidad;
