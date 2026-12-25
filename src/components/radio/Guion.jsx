import { useMemo, useState } from 'react';
import useVoice from '../../hooks/useVoice';
import { sentencesOf } from '../../utils/clips';
import { countryKey } from '../../utils/countries';

const BUTTON = 'min-h-11 rounded-lg px-5 py-2 font-bold';

// A clip read aloud by the browser. The words stay hidden until the questions are answered,
// or this would be a reading.
export default function Guion({ clip, open, onEnd }) {
  const sentences = useMemo(() => sentencesOf(clip.guion), [clip.guion]);
  const { at, playing, play, stop, missing, loading } = useVoice(sentences, countryKey(clip.pais), onEnd);
  const [slow, setSlow] = useState(false);
  const several = new Set(sentences.map((s) => s.quien)).size > 1;
  const pace = (next) => {
    setSlow(next);
    if (playing) play(at, next);
  };

  return (
    <>
      {missing ? (
        <p className="font-bold">Esta computadora no tiene una voz en español. Lee el texto de abajo, o prueba con Chrome.</p>
      ) : (
        <>
          <div className="flex h-6 items-center gap-1" aria-hidden="true">
            {sentences.map((_, i) => (
              <span key={i} className={`h-2 flex-1 rounded-full ${i < at ? 'bg-amber-300' : i === at && playing ? 'bg-white' : 'bg-white/25'}`} />
            ))}
          </div>
          <p role="status" className="mt-1! text-amber-100">{playing ? (several ? `Habla ${sentences[at].quien}` : 'Escuchando…') : at ? 'En pausa' : 'Escucha las veces que quieras.'}</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="button" disabled={loading} onClick={() => (playing ? stop() : play(at, slow))} className={`${BUTTON} min-w-32 bg-amber-300 text-stone-950 hover:bg-amber-200 disabled:opacity-60`}>
              {loading ? 'Cargando…' : playing ? 'Pausa' : at ? 'Seguir' : 'Escuchar'}
            </button>
            <button type="button" disabled={loading || !at} onClick={() => play(at - 1, slow)} className={`${BUTTON} bg-white/15 text-white hover:bg-white/25 disabled:opacity-40`}>Una frase atrás</button>
            <div role="group" aria-label="Velocidad" className="flex rounded-lg bg-white/15 p-1">
              {[[false, 'Normal'], [true, 'Más lento']].map(([value, name]) => (
                <button key={name} type="button" aria-pressed={slow === value} onClick={() => pace(value)} className={`min-h-9 rounded-md px-3 font-bold ${slow === value ? 'bg-white text-stone-950' : 'text-white hover:bg-white/15'}`}>{name}</button>
              ))}
            </div>
          </div>
        </>
      )}
      {(open || missing) && (
        <details className="mt-4 rounded-lg bg-white/10 px-4 py-2" open={missing}>
          <summary className="min-h-9 cursor-pointer py-1 font-bold">Leer el texto</summary>
          <div className="space-y-2 pb-2 text-lg leading-relaxed">
            {clip.guion.map((line, i) => (
              <p key={i} className="m-0!">{several && <b className="text-amber-200">{line.q}: </b>}{line.t}</p>
            ))}
          </div>
        </details>
      )}
    </>
  );
}
