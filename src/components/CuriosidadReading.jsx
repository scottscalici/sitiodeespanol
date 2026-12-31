import { useCallback, useState } from 'react';
import ScreenPlayer from './video/ScreenPlayer';
import { videoSource } from '../utils/videos';

const ignore = () => {};

// A short text with its own picture or video that some questions are about. A
// curiosidad can have several (`readings`), and each question names its own (`reading`).
export default function CuriosidadReading({ reading, number, total }) {
  const [blocked, setBlocked] = useState(false);
  const onBlocked = useCallback(() => setBlocked(true), []);
  const source = videoSource(reading.video);
  const plays = source && source.kind !== 'page';

  return (
    <section className={`mb-6 flex w-full max-w-3xl flex-col gap-4 rounded-2xl border border-sky-900 bg-sky-950/60 p-5 text-left ${plays ? '' : 'sm:flex-row'}`}>
      {plays ? (
        <div className="w-full overflow-hidden rounded-xl bg-black">
          <ScreenPlayer source={source} title={reading.title} onState={ignore} onBlocked={onBlocked} />
        </div>
      ) : reading.img && (
        <div className="w-full shrink-0 self-start sm:w-56">
          <img src={reading.img} alt="" className="max-h-56 w-full rounded-xl object-contain sm:max-h-72" />
          {reading.credito && <p className="m-0! pt-1 text-xs! text-sky-200">Foto: <a href={reading.fuente} target="_blank" rel="noopener noreferrer" className="underline">{reading.credito}</a></p>}
        </div>
      )}
      {blocked && (
        <p role="status" className="m-0! rounded-lg bg-amber-300 p-3 text-base! font-bold text-stone-950">YouTube está bloqueado en esta red, así que este video no se puede ver aquí. En casa, sí.</p>
      )}
      <div className="min-w-0">
        {total > 1 && <p className="m-0! text-xs font-bold text-sky-300">Lectura {number} de {total}</p>}
        <h2 className="m-0! mb-2! text-xl! font-black text-white!">{reading.title}</h2>
        {reading.text && <p className="m-0! text-base! leading-relaxed text-sky-50 whitespace-pre-line">{reading.text}</p>}
      </div>
    </section>
  );
}
