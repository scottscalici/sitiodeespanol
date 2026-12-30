import { Link } from 'react-router-dom';
import { shortDate } from '../../utils/examFlights';
import { pointsText, worthText } from '../../utils/practicaSets';
import { practiceHref } from '../../utils/warmupBreakdown';

const extra = (s) => (s.absent ? ` Incluye ${s.absent} ${s.absent === 1 ? 'clase extra' : 'clases extra'} por ausencia.` : '');
const detail = (s) => {
  if (s.excused) return 'Exenta. No cuenta para la nota.';
  if (s.status === 'cerrada') return 'El cuarto ya terminó.';
  if (s.status === 'listo') return s.done ? null : 'Nota puesta por tu profe.';
  if (s.status === 'mejorar') return worthText(s, 'Todavía puedes ganar') + extra(s);
  if (s.late) return `Era para el ${shortDate(s.fecha)}. ${worthText(s)}${extra(s)}`;
  return `Para el ${shortDate(s.fecha)}. Vale ${pointsText(s.points)} hasta ${s.until.untilClass ? 'la clase del' : 'el'} ${shortDate(s.until.fecha)}.${extra(s)}`;
};
const action = (s) => (s.status === 'hacer' ? (s.started ? 'Terminar' : 'Hacer') : s.status === 'mejorar' ? 'Mejorar' : 'Abrir');

const SECTIONS = [
  ['Sin hacer', (s) => s.status === 'hacer' || s.status === 'cerrada'],
  ['Para mejorar', (s) => s.status === 'mejorar'],
  ['Listo', (s) => s.status === 'listo'],
];

// A lesson's segments in three groups: not done, done with points left to win, and finished.
// `from` is where the exercise goes back to. Without `links` (the teacher's view), no buttons.
export default function Segments({ segments, from, links = true }) {
  return SECTIONS.map(([name, is]) => {
    const list = segments.filter(is);
    if (!list.length) return null;
    return (
      <section key={name} className="mt-3 first:mt-0">
        <h3 className="m-0! text-base! font-black! text-inherit!">{name}</h3>
        <ul className="m-0! list-none! divide-y divide-black/10 p-0!">
          {list.map((s) => {
            const more = detail(s);
            return (
              <li key={s.id} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="m-0! font-bold break-words">{s.title}</p>
                  {s.done && !s.excused && <p className="m-0!">{Math.round(s.earned * 10) / 10} de {s.points}{Math.round(s.credit) < s.grade && ` (sacaste ${s.grade}%, con la rebaja por tarde)`}</p>}
                  {more && <p className="m-0! opacity-80">{more}</p>}
                </div>
                {links && <Link to={practiceHref(s.id)} state={{ from }} className={`shrink-0 rounded-lg px-5 py-3 font-bold ${s.status === 'hacer' ? 'bg-[#8f1748] text-white hover:bg-[#741038]' : 'bg-white text-[#8f1748] ring-1 ring-[#b9a58c] hover:bg-[#f4e9d8]'}`}>{action(s)}</Link>}
              </li>
            );
          })}
        </ul>
      </section>
    );
  });
}
