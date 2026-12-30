import { useEffect, useRef } from 'react';
import { lessonHref } from '../../utils/practicaSets';
import Segments from './Segments';

// One lesson's homework (utils/practicaSets.js): its points so far and every segment.
export default function LessonPractice({ group, open, scrollTo }) {
  const box = useRef(null);
  useEffect(() => {
    if (scrollTo) box.current.scrollIntoView({ block: 'start' });
  }, [scrollTo]);
  const todo = group.segments.filter((s) => s.status === 'hacer').length;

  return (
    <details ref={box} open={open} className="scroll-mt-24 rounded-2xl bg-white shadow-md ring-1 ring-[#e2d3bd]">
      <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl p-5 outline-offset-2 focus-visible:outline-2 focus-visible:outline-[#8f1748]">
        <span className="min-w-0">
          <span className="block text-xl font-black leading-tight break-words">{group.title}</span>
          <span className="block text-[#5f5040]">{todo ? `Te ${todo === 1 ? 'falta 1 actividad' : `faltan ${todo} actividades`}` : 'Todo hecho'}</span>
        </span>
        <span className="text-xl font-black">{group.max ? `${Math.round(group.earned * 10) / 10} de ${group.max}` : 'Todavía no cuenta'}</span>
      </summary>
      <div className="px-5 pb-5">
        <Segments segments={group.segments} from={lessonHref(group.lesson)} />
        <p className="mb-0! mt-2! text-sm text-[#5f5040]">Es una sola nota. Cada actividad cuenta cuando la envías, o cuando ya pasó su fecha. Se guarda tu mejor resultado en cada actividad.</p>
      </div>
    </details>
  );
}
