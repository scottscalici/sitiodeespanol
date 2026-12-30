import { Link } from 'react-router-dom';
import { useActiveTheme } from '../context/ThemeContext';
import { resolveCardTheme } from '../utils/resolveCardTheme';
import { practiceHref } from '../utils/warmupBreakdown';
import { CardCornerDecoration, CardOverlay } from './CardDecorations';
import { isImageUrl } from '../utils/isImageUrl';

const BUTTON = 'inline-flex min-h-11 items-center gap-2 rounded-lg px-6 text-center text-sm font-black uppercase tracking-wider transition-colors';
// Turned in: a rubber stamp with the score.
const Stamp = ({ entry, big }) => (
  <span className={`inline-flex shrink-0 -rotate-6 items-center rounded-md border-[#9d174d] bg-[#fff7e6] font-black uppercase leading-none text-[#9d174d] shadow-md ${big ? 'flex-col gap-1 border-4 px-3 py-2 text-sm tracking-widest' : 'gap-1.5 border-2 px-2 py-1.5 text-xs tracking-wider'}`}>
    <span>Hecha</span>
    {entry?.grade != null && <span className={big ? 'text-2xl tracking-tight' : 'text-sm'}>{entry.grade}%</span>}
  </span>
);
// Once it's turned in there's still something to win, or not.
const action = (done, entry) => (!done ? 'Practicar' : (entry?.grade ?? 100) < 100 ? 'Mejorar' : 'Abrir');

// The purple card itself, the same for both kinds of práctica.
const Shell = ({ eyebrow, title, line, children, className = '' }) => {
  const { theme } = useActiveTheme() || {};
  const cardTheme = resolveCardTheme(theme, 'practicaCard');
  const picture = theme?.styles?.imageOverrides?.practicaCard;
  return (
    <div
      className={`group relative block overflow-hidden rounded-2xl bg-gradient-to-br from-violet-600 via-fuchsia-700 to-slate-900 p-6 shadow-xl transition-all ${className}`}
      style={cardTheme.style}
    >
      <CardOverlay overlay={cardTheme.overlay} />
      <CardCornerDecoration decoration={cardTheme.cornerDecoration} />
      <div className="absolute -bottom-8 -right-8 w-32 h-32 bg-white/10 rounded-full blur-2xl pointer-events-none"></div>

      <div className="flex items-center gap-4">
        <div className="w-16 h-16 shrink-0 rounded-2xl bg-white/15 backdrop-blur-sm flex items-center justify-center shadow-inner overflow-hidden">
          {isImageUrl(picture) ? <img src={picture} alt="" className="w-full h-full object-cover" /> : <span className="text-3xl drop-shadow">{picture || '✏️'}</span>}
        </div>
        <div className="min-w-0 flex-1">
          <span className="block text-xs font-black uppercase tracking-widest text-violet-100 mb-1">{eyebrow}</span>
          <h3 className="text-xl sm:text-2xl leading-tight font-black text-white uppercase tracking-tighter break-words" style={{ color: cardTheme.headingColor }}>{title}</h3>
          <p className="text-violet-50/80 text-sm font-medium mt-1 line-clamp-2" style={{ color: cardTheme.textColor }}>{line}</p>
        </div>
      </div>
      {children}
    </div>
  );
};

const Mine = () => (
  <Link to="/practicas" className={`relative z-10 border-2 border-white/70 px-5! text-white hover:bg-white hover:text-violet-700 ${BUTTON}`}>
    Mis prácticas
  </Link>
);

// A small graded practice (Gustar, prepositional pronouns, etc.) — distinct
// from the ungated, always-visible Practice Hub tile: this one is assigned
// to a specific day/course, graded, and folds into the same running
// "Promedio Calentamientos" average as warm-ups (see warmupBreakdown.js).
// `entry` is what the student has saved for it.
export default function PracticeCard({ card, entry }) {
  if (!card) return null;

  // `assignmentId`/`sections` (set only for a scheduled occurrence that
  // narrows the card to some of its sections — see PracticeCardAdmin's
  // "Asignaciones") decide both the link and the question count shown,
  // so the tile never promises more than what that occurrence actually
  // includes. Absent for the common case: the whole card, same as always.
  const questionCount = card.sections
    ? (card.questions || []).filter((q) => card.sections.includes((q.section || '').trim())).length
    : card.questions?.length || 0;
  const done = !!entry?.completed;

  return (
    <Shell
      eyebrow={`Práctica · Día ${card.dia}`}
      title={card.title}
      line={`${questionCount} preguntas rápidas.`}
      className="hover:shadow-2xl hover:-translate-y-1"
    >
      {/* The whole card opens the práctica; the other link sits above that layer. It links by the
          card's own id, not course+día: a day can have more than one. */}
      <div className="mt-5 flex items-center justify-between gap-3">
        <span>{done && <Stamp entry={entry} big />}</span>
        <div className="flex flex-col-reverse items-end gap-3 sm:flex-row sm:items-center">
          <Mine />
          <Link to={practiceHref(card.id, card.assignmentId)} className={`bg-white/15 text-white shadow-sm after:absolute after:inset-0 group-hover:bg-white group-hover:text-violet-700 ${BUTTON}`}>
            {action(done, entry)} <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </Shell>
  );
}

// A lesson's homework (utils/practicaSets.js), one card per lesson: every tarea that's open,
// each part with its own button. `tasks` are { id, title, due, parts: [{ id, done, entry }] }.
export function HomeworkCard({ lesson, tasks }) {
  const parts = tasks.flatMap((t) => t.parts);
  const left = parts.filter((p) => !p.done).length;
  return (
    <Shell eyebrow="Práctica · Tarea" title={lesson} line={left ? `Te ${left === 1 ? 'falta 1 actividad' : `faltan ${left} actividades`}.` : 'Todo hecho.'}>
      <ul className="relative m-0! mt-5! list-none! divide-y divide-white/25 border-t border-white/25 p-0! text-left">
        {tasks.map((t) => (
          <li key={t.id} className="py-3">
            <p className="m-0! font-bold leading-snug text-white break-words">{t.title}</p>
            <p className="m-0! text-sm text-white/85">Vence {t.due}</p>
            {t.parts.map((p, i) => {
              const name = t.parts.length > 1 ? `Parte ${i + 1}` : '';
              return (
                <div key={p.id} className="mt-2 flex items-center justify-between gap-3">
                  <span className="flex flex-col items-start gap-1.5 text-white sm:flex-row sm:items-center sm:gap-3">
                    {name && <span className="font-bold">{name}</span>}
                    {p.done && <Stamp entry={p.entry} />}
                  </span>
                  <Link
                    to={practiceHref(p.id)}
                    aria-label={`${action(p.done, p.entry)}: ${t.title}${name && `, ${name.toLowerCase()}`}`}
                    className={`shrink-0 ${p.done ? 'border-2 border-white/70 text-white hover:bg-white hover:text-violet-700' : 'bg-white text-violet-800 hover:bg-violet-100'} ${BUTTON}`}
                  >
                    {action(p.done, p.entry)}
                  </Link>
                </div>
              );
            })}
          </li>
        ))}
      </ul>
      <div className="mt-2 flex justify-end">
        <Mine />
      </div>
    </Shell>
  );
}
