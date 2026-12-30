import React from 'react';
import { Link } from 'react-router-dom';
import { useActiveTheme } from '../context/ThemeContext';
import { resolveCardTheme } from '../utils/resolveCardTheme';
import { CardCornerDecoration, CardOverlay } from './CardDecorations';
import { isImageUrl } from '../utils/isImageUrl';

// A small graded practice (Gustar, prepositional pronouns, etc.) — distinct
// from the ungated, always-visible Practice Hub tile: this one is assigned
// to a specific day/course, graded, and folds into the same running
// "Promedio Calentamientos" average as warm-ups (see warmupBreakdown.js).
export default function PracticeCard({ card }) {
  const { theme } = useActiveTheme() || {};
  const cardTheme = resolveCardTheme(theme, 'practicaCard');

  if (!card) return null;

  // `assignmentId`/`sections` (set only for a scheduled occurrence that
  // narrows the card to some of its sections — see PracticeCardAdmin's
  // "Asignaciones") decide both the link and the question count shown,
  // so the tile never promises more than what that occurrence actually
  // includes. Absent for the common case: the whole card, same as always.
  const href = card.assignmentId ? `/practica/tarjeta/${card.id}?assignment=${card.assignmentId}` : `/practica/tarjeta/${card.id}`;
  const questionCount = card.sections
    ? (card.questions || []).filter((q) => card.sections.includes((q.section || '').trim())).length
    : card.questions?.length || 0;

  return (
    // Links by the card's own doc id, not course+día — a day can have more
    // than one practice card assigned (e.g. preterite + imperfect the same
    // día), and the old course+día route only ever resolved the first
    // match, silently sending every tile for that día to the same card.
    <div
      className="group relative block overflow-hidden rounded-2xl bg-gradient-to-br from-violet-600 via-fuchsia-700 to-slate-900 p-6 shadow-xl transition-all hover:shadow-2xl hover:-translate-y-1"
      style={cardTheme.style}
    >
      <CardOverlay overlay={cardTheme.overlay} />
      <CardCornerDecoration decoration={cardTheme.cornerDecoration} />
      <div className="absolute -bottom-8 -right-8 w-32 h-32 bg-white/10 rounded-full blur-2xl pointer-events-none"></div>

      <div className="flex items-center gap-4">
        <div className="w-16 h-16 shrink-0 rounded-2xl bg-white/15 backdrop-blur-sm flex items-center justify-center shadow-inner overflow-hidden">
          {isImageUrl(theme?.styles?.imageOverrides?.practicaCard) ? (
            <img src={theme.styles.imageOverrides.practicaCard} alt="" className="w-full h-full object-cover" />
          ) : (
            <span className="text-3xl drop-shadow">{theme?.styles?.imageOverrides?.practicaCard || '✏️'}</span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <span className="block text-xs font-black uppercase tracking-widest text-violet-100 mb-1">Práctica · Día {card.dia}</span>
          <h3 className="text-xl sm:text-2xl leading-tight font-black text-white uppercase tracking-tighter break-words" style={{ color: cardTheme.headingColor }}>{card.title}</h3>
          <p className="text-violet-50/80 text-sm font-medium mt-1 line-clamp-2" style={{ color: cardTheme.textColor }}>{questionCount} preguntas rápidas.</p>
        </div>
      </div>

      {/* The whole card opens the práctica; the other link sits above that layer. */}
      <div className="mt-5 flex flex-col-reverse items-end justify-end gap-3 sm:flex-row sm:items-center">
        <Link to="/practicas" className="relative z-10 rounded-lg border-2 border-white/70 px-5 py-2 text-sm font-black uppercase tracking-wider text-white transition-colors hover:bg-white hover:text-violet-700">
          Mis prácticas
        </Link>
        <Link to={href} className="bg-white/15 group-hover:bg-white text-white group-hover:text-violet-700 font-black text-sm px-6 py-2.5 rounded-lg text-center uppercase tracking-wider transition-colors shadow-sm inline-flex items-center gap-2 after:absolute after:inset-0">
          Practicar <span>→</span>
        </Link>
      </div>
    </div>
  );
}
