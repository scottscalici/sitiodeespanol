import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { longDate } from '../../utils/examFlights';
import { practiceHref } from '../../utils/warmupBreakdown';
import { lessonHref } from '../../utils/practicaSets';

const resultOf = (a) => {
  if (!a.done) return a.started ? 'A medias' : 'Sin hacer';
  const credit = Math.round(a.credit);
  return credit < a.grade ? `${a.grade}%, cuenta como ${credit}%` : `${a.grade}%`;
};
const actionOf = (a) => {
  if (!a.done) return a.started ? 'Terminar' : 'Hacer';
  return a.grade < 100 ? 'Mejorar' : 'Abrir';
};

// One lesson's homework (utils/practicaSets.js): its activities, its date and its one grade.
export default function LessonPractice({ task, grade, open, scrollTo }) {
  const box = useRef(null);
  useEffect(() => {
    if (scrollTo) box.current.scrollIntoView({ block: 'start' });
  }, [scrollTo]);
  const done = grade.activities.filter((a) => a.done).length;
  const late = grade.worth < 1 && grade.canWin > 0;

  return (
    <details ref={box} open={open} className="scroll-mt-24 rounded-2xl bg-white shadow-md ring-1 ring-[#e2d3bd]">
      <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl p-5 outline-offset-2 focus-visible:outline-2 focus-visible:outline-[#8f1748]">
        <span className="min-w-0">
          <span className="block text-xl font-black leading-tight break-words">{task.titulo || task.lesson}</span>
          <span className="block text-[#5f5040]">
            {grade.until && `Para el ${longDate(grade.until)}. `}{done} de {grade.activities.length} hechas
          </span>
        </span>
        <span className="text-xl font-black">{grade.excused ? 'Exenta' : `${grade.percent}%`}</span>
      </summary>
      <div className="px-5 pb-5">
        {late && !grade.excused && <p className="m-0! mb-2! font-bold text-[#8f1748]">Ya pasó la fecha: lo que hagas hoy vale el {Math.round(grade.worth * 100)}%.</p>}
        <ul className="m-0! list-none! divide-y divide-[#eadfce] border-t border-[#eadfce] p-0!">
          {grade.activities.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-4 py-3">
              <div className="min-w-0">
                <p className="m-0! font-bold break-words">{a.title}</p>
                <p className="m-0! text-[#5f5040]">{resultOf(a)}</p>
              </div>
              <Link to={practiceHref(a.id)} state={{ from: lessonHref(task) }} className={`shrink-0 rounded-lg px-5 py-3 font-bold ${a.done ? 'bg-white text-[#8f1748] ring-1 ring-[#b9a58c] hover:bg-[#f4e9d8]' : 'bg-[#8f1748] text-white hover:bg-[#741038]'}`}>{actionOf(a)}</Link>
            </li>
          ))}
        </ul>
        <p className="mb-0! mt-2! text-sm text-[#5f5040]">Es una sola nota, el promedio de todas. Se guarda tu mejor resultado en cada una.</p>
      </div>
    </details>
  );
}
