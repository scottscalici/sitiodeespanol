import { useEffect } from 'react';
import useRecorder, { canRecord } from '../../hooks/useRecorder';
import { clock } from '../../utils/oral';
import { Player } from './Sound';

const WIDTH = 60;
// The last few seconds while it records, the whole recording afterwards.
export const Wave = ({ bars, live }) => {
  const step = live ? 1 : Math.max(1, bars.length / WIDTH);
  const shown = live ? bars.slice(-WIDTH) : Array.from({ length: Math.min(WIDTH, bars.length) }, (_, i) => Math.max(...bars.slice(Math.floor(i * step), Math.floor((i + 1) * step)), 0));
  return (
    <svg viewBox={`0 0 ${WIDTH * 6} 60`} preserveAspectRatio="none" aria-hidden="true" className="h-16 w-full">
      <path d={`M0 30H${WIDTH * 6}`} stroke="#fff" strokeOpacity=".25" strokeWidth="1" />
      {shown.map((v, i) => {
        const h = Math.max(2, Math.min(56, Math.sqrt(v) * 62));
        return <rect key={i} x={i * 6 + 1} y={30 - h / 2} width="4" height={h} rx="2" fill={live ? '#ff6b5b' : '#f5c518'} />;
      })}
    </svg>
  );
};

const PROBLEM = {
  denied: 'El navegador no tiene permiso para usar el micrófono. Toca el icono al lado de la dirección, permite el micrófono e inténtalo otra vez.',
  error: 'No encuentro el micrófono. Revisa que esté conectado e inténtalo otra vez.',
};

// The tape recorder. Tells the page about each finished clip through onClip (null while a
// new one is being made).
export default function Recorder({ max, onClip, startLabel = 'Grabar', disabled }) {
  const { status, seconds, bars, clip, start, stop } = useRecorder(max);
  useEffect(() => {
    onClip(clip);
  }, [clip]); // eslint-disable-line react-hooks/exhaustive-deps
  const recording = status === 'recording';
  const left = max - seconds;

  if (!canRecord()) return <p className="m-0! rounded-xl bg-stone-200 p-4 font-bold text-stone-900">Este navegador no puede grabar. Puedes practicar en voz alta.</p>;
  return (
    <div className="rounded-xl bg-stone-900 p-4 text-white">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={recording ? stop : start}
          disabled={disabled || status === 'asking'}
          aria-label={recording ? 'Terminar la grabación' : clip ? 'Grabar otra vez' : startLabel}
          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white ring-4 ring-white/30 hover:ring-white/60 disabled:opacity-50"
        >
          <span className={`block bg-[#d92d20] ${recording ? 'h-6 w-6 rounded-sm' : 'h-9 w-9 rounded-full'}`} />
        </button>
        <div className="min-w-0 flex-1">
          <Wave bars={bars} live={recording} />
        </div>
        <p className="m-0! w-16 shrink-0 text-right text-2xl font-black tabular-nums">{clock(seconds)}</p>
      </div>
      <p role="status" className="mt-3! mb-0! font-bold">
        {PROBLEM[status] ||
          (status === 'asking'
            ? 'Permite el micrófono para empezar.'
            : recording
              ? left <= 30
                ? `Grabando. Te quedan ${Math.ceil(left)} segundos.`
                : 'Grabando. Toca el cuadrado para terminar.'
              : clip
                ? clip.silent
                  ? 'No se oyó tu voz. Revisa el micrófono y graba otra vez.'
                  : 'Escúchate. Si quieres cambiar algo, graba otra vez.'
                : `${startLabel}: hasta ${max / 60} minutos.`)}
      </p>
      {clip && <div className="mt-3"><Player src={clip.url} label="Tu grabación" /></div>}
    </div>
  );
}
