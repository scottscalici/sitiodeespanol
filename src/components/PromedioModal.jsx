import { Link } from 'react-router-dom';
import MiNotaLink from './notas/MiNotaLink';
import { practiceHref, weightedAverageFromBreakdown } from '../utils/warmupBreakdown';

const KINDS = [
  { kind: 'calentamiento', emoji: '🔥', name: 'Calentamientos', to: '/calentamientos', link: 'Mis calentamientos' },
  { kind: 'practica', emoji: '✏️', name: 'Práctica', to: '/practicas', link: 'Mis prácticas' },
  { kind: 'curiosidad', emoji: '✨', name: 'Curiosidades', to: '/curiosidades', link: 'Mis curiosidades' },
];
const EMOJI = Object.fromEntries(KINDS.map((k) => [k.kind, k.emoji]));
const sum = (items, key) => Math.round(items.reduce((n, b) => n + (b[key] || 0), 0) * 10) / 10;

const barColor = (grade) => (grade < 50 ? 'bg-rose-500' : grade < 70 ? 'bg-amber-500' : 'bg-emerald-600');
const gradeClasses = (item) => {
  if (item.excusedByTeacher) return 'bg-sky-50 text-sky-700 border-sky-200';
  if (!item.completed) return 'bg-slate-100 text-slate-600 border-slate-200';
  if (item.grade < 50) return 'bg-rose-50 text-rose-700 border-rose-200';
  if (item.grade < 70) return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-emerald-50 text-emerald-700 border-emerald-200';
};

const hrefOf = (item) => {
  if (item.kind === 'curiosidad') return `/curiosidad-quiz/${item.id}`;
  if (item.kind === 'practica') return practiceHref(item.cardId || item.id, item.assignmentId);
  return `/calentamiento/${item.course}/${item.dia}`;
};

const Kind = ({ emoji, name, to, link, items }) => {
  const average = weightedAverageFromBreakdown(items);
  if (average === null) return null;
  const missing = items.filter((b) => !b.completed && !b.excusedByTeacher).length;
  return (
    <li className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="m-0! font-black text-slate-800">{emoji} {name}</p>
        <p className="m-0! text-xl font-black text-slate-800">{average}%</p>
      </div>
      <div className="my-2 h-2 overflow-hidden rounded-full bg-slate-200"><div className={`h-full rounded-full ${barColor(average)}`} style={{ width: `${average}%` }} /></div>
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <p className="m-0! text-sm text-slate-600">
          {sum(items, 'points')} de {sum(items, 'possible')} puntos
          {missing > 0 && <b className="text-rose-700"> · {missing} sin hacer</b>}
        </p>
        <Link to={to} className="py-2 text-sm font-bold text-sky-800 underline underline-offset-4">{link}</Link>
      </div>
    </li>
  );
};

// What's inside the class average on the calentamiento card: how each kind of work is
// going first, so a student sees which one pulls it down, then every item.
export default function PromedioModal({ average, breakdown, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="promedio-title" className="bg-slate-50 rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] overflow-y-auto text-left">
        <div className="bg-slate-900 p-5 flex justify-between items-center sticky top-0">
          <h2 id="promedio-title" className="text-white! font-black! text-xl! m-0!">Tu promedio: {average}%</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="cursor-pointer text-slate-300 hover:text-white text-3xl font-bold leading-none p-2 -mr-2">×</button>
        </div>

        <div className="p-5">
          <MiNotaLink className="mb-4 block rounded-xl bg-white p-4 font-bold text-sky-800 underline underline-offset-4 ring-1 ring-slate-200 hover:bg-sky-50">
            Este promedio es solo una parte. Ver toda mi nota
          </MiNotaLink>
          <ul className="m-0! list-none! space-y-3 p-0!">
            {KINDS.map((k) => <Kind key={k.kind} {...k} items={breakdown.filter((b) => b.kind === k.kind)} />)}
          </ul>
          <h3 className="mt-6! mb-2! text-lg font-black text-slate-800">Todo lo que cuenta</h3>
          <div className="space-y-3">
            {breakdown.map((item) => {
              // Nothing left to do on an excused one, so it isn't a link.
              const Tag = item.excusedByTeacher ? 'div' : Link;
              return (
                <Tag
                  key={`${item.kind}_${item.id}`}
                  {...(item.excusedByTeacher ? {} : { to: hrefOf(item), onClick: onClose })}
                  className={`block bg-white rounded-xl border border-slate-200 p-4 transition-all ${item.excusedByTeacher ? '' : 'hover:border-orange-300 hover:shadow-md'}`}
                >
                  <div className="flex justify-between items-center gap-3">
                    <div className="min-w-0">
                      <p className="m-0! font-bold text-slate-800 text-sm truncate">{EMOJI[item.kind]} Día {item.dia}: {item.title}</p>
                      <p className="m-0! text-xs text-slate-500">{item.fecha}</p>
                    </div>
                    <div className={`shrink-0 border rounded-lg px-3 py-1.5 text-center min-w-[70px] font-black text-xs ${gradeClasses(item)}`}>
                      {item.excusedByTeacher ? 'Excusada' : item.completed ? `${item.grade}%` : 'Sin hacer'}
                    </div>
                  </div>
                  {item.errors.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-slate-100 space-y-1">
                      <p className="m-0! text-xs font-bold text-rose-700">Fallaste ({item.errors.length}):</p>
                      {item.errors.map((err, i) => (
                        <p key={i} className="m-0! text-xs text-slate-600">
                          <span className="font-bold text-slate-700">{err.verb}</span> ({err.subject}, {err.tense}): era <span className="text-emerald-700 font-mono">{err.expected}</span>
                        </p>
                      ))}
                    </div>
                  )}
                </Tag>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
