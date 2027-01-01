// Proposed new looks for PracticeCard.jsx. Nothing imports this yet: if Scott says yes it replaces
// that file, and if not it gets deleted.
import { Link } from 'react-router-dom';
import { useActiveTheme } from '../context/ThemeContext';
import { resolveCardTheme } from '../utils/resolveCardTheme';
import { resolveOverrideMain } from '../utils/resolveOverrideColor';
import { inkOn } from '../utils/color';
import { practiceHref } from '../utils/warmupBreakdown';
import { CardCornerDecoration, CardOverlay } from './CardDecorations';
import { isImageUrl } from '../utils/isImageUrl';

const svg = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>${body}</svg>`)}")`;
const SPIRAL = `${svg(36, 24, "<circle cx='28' cy='12' r='5' fill='#0b1020' fill-opacity='.55'/><path d='M28 11C20 3 4 4 4 11s12 7 22 3' fill='none' stroke='#64748b' stroke-width='4.5' stroke-linecap='round'/><path d='M28 11C20 3 4 4 4 11s12 7 22 3' fill='none' stroke='#e2e8f0' stroke-width='2.5' stroke-linecap='round'/>")} left top / 36px 24px no-repeat round`;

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

const useCard = () => {
  const { theme } = useActiveTheme() || {};
  return {
    cardTheme: resolveCardTheme(theme, 'practicaCard'),
    picture: theme?.styles?.imageOverrides?.practicaCard,
    main: resolveOverrideMain(theme?.styles?.cardOverrides?.practicaCard),
  };
};

const Mine = ({ paper }) => (
  <Link to="/practicas" className={`relative z-10 border-2 px-5! ${paper ? 'border-slate-400 text-slate-700 hover:bg-slate-700 hover:text-white' : 'border-white/70 text-white hover:bg-white hover:text-violet-700'} ${BUTTON}`}>
    Mis prácticas
  </Link>
);

// The quick one for the day's grammar, an index card on top of its stack.
// A small graded practice (Gustar, prepositional pronouns, etc.) — distinct
// from the ungated, always-visible Practice Hub tile: this one is assigned
// to a specific day/course, graded, and counts in Práctica
// (see warmupBreakdown.js).
// `entry` is what the student has saved for it.
export default function PracticeCard({ card, entry }) {
  const { cardTheme, picture, main } = useCard();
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

  // White text goes on this color, so a theme's pale one gives way to the usual purple.
  const ink = main && inkOn(main) === '#ffffff' ? main : '#5b21b6';
  const boxes = Math.min(questionCount, 12);

  return (
    <div className="group relative mb-2 transition-transform hover:-translate-y-1">
      {/* The rest of the stack, peeking out from under the top card. */}
      <span aria-hidden="true" className="absolute inset-x-2 top-2 -bottom-2 rotate-[0.8deg] rounded-lg bg-[#efe6cf] shadow-md" />
      <div
        className="relative overflow-hidden rounded-lg px-5 pb-5 pt-4 shadow-lg sm:px-6"
        style={{ background: 'repeating-linear-gradient(#fffdf5 0 27px, #d6e6f2 27px 28px)' }}
      >
        <CardCornerDecoration decoration={cardTheme.cornerDecoration} />
        <div className="relative -mx-5 -mt-4 flex items-center justify-between gap-3 border-b-2 border-[#e58a8a] bg-[#fffdf5] px-5 py-2.5 sm:-mx-6 sm:px-6">
          <span className="text-xs font-black uppercase tracking-widest" style={{ color: ink }}>Práctica rápida · Día {card.dia}</span>
          {isImageUrl(picture) ? <img src={picture} alt="" className="h-9 w-9 rounded object-cover" /> : <span aria-hidden="true" className="text-2xl leading-none">{picture || '✏️'}</span>}
        </div>

        <div className="relative pt-4 text-left">
          <h3 className="text-xl sm:text-2xl leading-tight font-black tracking-tight text-slate-900 break-words">{card.title}</h3>
          <p className="m-0! mt-2! flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm font-semibold text-slate-600">
            {/* One box per question, filled in once it's turned in. */}
            <span aria-hidden="true" className="flex gap-1">
              {Array.from({ length: boxes }, (_, i) => (
                <span key={i} className="h-4 w-4 rounded-sm border-2" style={{ borderColor: ink, background: done ? ink : '#fff' }} />
              ))}
            </span>
            {questionCount} preguntas rápidas
          </p>
        </div>

        {/* The whole card opens the práctica; the other link sits above that layer. It links by the
            card's own id, not course+día: a day can have more than one. */}
        <div className="mt-5 flex items-center justify-between gap-3">
          <span>{done && <Stamp entry={entry} big />}</span>
          <div className="flex flex-col-reverse items-end gap-3 sm:flex-row sm:items-center">
            <Mine paper />
            <Link to={practiceHref(card.id, card.assignmentId)} className={`text-white shadow-sm after:absolute after:inset-0 group-hover:brightness-110 ${BUTTON}`} style={{ background: ink }}>
              {action(done, entry)} <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

// A lesson's homework, a spiral notebook (utils/practicaSets.js), one card per lesson: every tarea that's open,
// each part with its own button. `tasks` are { id, title, due, parts: [{ id, done, entry }] }.
export function HomeworkCard({ lesson, tasks }) {
  const { cardTheme } = useCard();
  const number = lesson.match(/\d+/)?.[0];
  const parts = tasks.flatMap((t) => t.parts);
  const left = parts.filter((p) => !p.done).length;
  return (
    <div className="relative rounded-2xl bg-gradient-to-br from-violet-600 via-fuchsia-700 to-slate-900 py-6 pl-12 pr-5 shadow-xl sm:pl-16 sm:pr-6" style={cardTheme.style}>
      <span className="absolute inset-0 overflow-hidden rounded-[inherit] pointer-events-none">
        <CardOverlay overlay={cardTheme.overlay} />
        <CardCornerDecoration decoration={cardTheme.cornerDecoration} />
      </span>
      {/* The wire that holds the notebook together. */}
      <span aria-hidden="true" className="absolute inset-y-4 -left-2 w-9 pointer-events-none" style={{ background: SPIRAL }} />

      <div className="relative flex items-center gap-4">
        <span className="flex h-20 w-16 shrink-0 flex-col items-center justify-center rounded-md bg-[#fffdf5] text-slate-900 shadow-md ring-2 ring-inset ring-slate-300">
          {number ? (
            <>
              <span className="text-[10px] font-black uppercase tracking-wider">{/unidad/i.test(lesson) ? 'Unidad' : 'Lección'}</span>
              <span className="text-4xl font-black leading-none">{number}</span>
            </>
          ) : <span className="text-3xl">📓</span>}
        </span>
        <div className="min-w-0 flex-1 text-left">
          <span className="block text-xs font-black uppercase tracking-widest text-violet-100 mb-1">Cuaderno · Tarea</span>
          <h3 className="text-xl sm:text-2xl leading-tight font-black text-white uppercase tracking-tighter break-words" style={{ color: cardTheme.headingColor }}>{lesson}</h3>
          <p className="m-0! mt-1! text-white/90 text-sm font-medium" style={{ color: cardTheme.textColor }}>{left ? `Te ${left === 1 ? 'falta 1 actividad' : `faltan ${left} actividades`}.` : 'Todo hecho.'}</p>
          {/* One piece per activity, filled as they're turned in. */}
          <span aria-hidden="true" className="mt-2 flex max-w-60 gap-1">
            {parts.map((p) => <span key={p.id} className={`h-2 flex-1 rounded-full ${p.done ? 'bg-amber-300' : 'bg-white/25'}`} />)}
          </span>
        </div>
      </div>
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
    </div>
  );
}
