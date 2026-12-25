import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Gato from '../../components/ruido/Gato';
import useNoise from '../../hooks/useNoise';

const PRESETS = [['En silencio', 0.4], ['En parejas', 0.6], ['Toda la clase', 0.78]];
const SAYS = ['Shh… el gato duerme.', 'Cuidado, movió una oreja.', '¡Más bajo! Ya abrió los ojos.', '¡Se despertó!'];
const WAKES_AFTER = 4; // seconds of too much noise
const CALMS_AFTER = 7; // seconds of quiet for all of it to pass
const ANGRY_MS = 5000;
const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

// La siesta del gato: how loud the class is, for the projector. The microphone is only
// listened to in the browser; nothing is recorded or saved.
export default function RuidoPage() {
  const [limit, setLimit] = useState(PRESETS[0][1]);
  const [now, setNow] = useState({ level: 0, stir: 0, nap: 0, best: 0, woke: 0, angry: false });
  const [full, setFull] = useState(false);
  const page = useRef(null);
  const at = useRef({ last: 0, stir: 0, nap: 0, best: 0, woke: 0, angryUntil: 0 });

  const { status, start, stop } = useNoise((level) => {
    const s = at.current;
    const t = performance.now();
    const seconds = s.last ? Math.min(1, (t - s.last) / 1000) : 0;
    s.last = t;
    if (t >= s.angryUntil) {
      s.stir = Math.min(1, Math.max(0, s.stir + (level > limit ? seconds / WAKES_AFTER : -seconds / CALMS_AFTER)));
      s.nap += seconds * 1000;
      s.best = Math.max(s.best, s.nap);
      if (s.stir >= 1) {
        s.woke += 1;
        s.nap = 0;
        s.stir = 0.6;
        s.angryUntil = t + ANGRY_MS;
      }
    }
    setNow({ level, stir: s.stir, nap: s.nap, best: s.best, woke: s.woke, angry: t < s.angryUntil });
  });
  const on = status === 'on';
  const stage = !on ? 0 : now.angry ? 3 : now.stir > 0.55 ? 2 : now.stir > 0.15 ? 1 : 0;

  useEffect(() => {
    const change = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', change);
    return () => document.removeEventListener('fullscreenchange', change);
  }, []);
  const again = () => {
    at.current = { last: 0, stir: 0, nap: 0, best: 0, woke: 0, angryUntil: 0 };
    start();
  };

  return (
    <div ref={page} className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-[#f2c879] text-left text-stone-900">
      <div className="relative min-h-64 flex-1">
        <Gato stage={stage} className="absolute inset-0 h-full w-full" />
        {!full && <Link to="/admin-daily-plan-hub" className="absolute top-3 left-3 rounded-lg bg-white/90 px-3 py-2 font-bold text-stone-900 hover:bg-white">← Panel</Link>}
        <button type="button" onClick={() => (full ? document.exitFullscreen() : page.current.requestFullscreen?.())} className="absolute top-3 right-3 min-h-10 rounded-lg bg-white/90 px-3 font-bold hover:bg-white">{full ? 'Salir' : 'Pantalla completa'}</button>
      </div>
      <div className="bg-[#fff4d6] px-5 py-4">
        <div className="mx-auto max-w-5xl">
          <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
            <h1 role="status" className="m-0! text-2xl! font-black! tracking-tight! text-stone-900! sm:text-4xl!">{on ? SAYS[stage] : 'La siesta del gato'}</h1>
            {on ? <p className="m-0! text-lg tabular-nums">Lleva <b>{clock(now.nap)}</b> dormido. Siesta más larga: <b>{clock(now.best)}</b>. Lo despertaron <b>{now.woke}</b> {now.woke === 1 ? 'vez' : 'veces'}.</p> : <button type="button" onClick={again} disabled={status === 'asking'} className="min-h-12 rounded-xl bg-[#c1121f] px-6 text-lg font-black text-white hover:bg-[#a50f1a] disabled:opacity-60">{status === 'asking' ? 'Pidiendo permiso…' : 'Encender el micrófono'}</button>}
          </div>
          {['denied', 'error'].includes(status) && <p role="alert" className="mt-3! mb-0! font-bold text-[#a50f1a]">{status === 'denied' ? 'El navegador no dio permiso para usar el micrófono. Tócalo en el candado, junto a la dirección, y vuelve a intentarlo.' : 'No encontré un micrófono en esta computadora.'}</p>}
          <div className="relative mt-4 h-7 overflow-hidden rounded-full bg-[#e3cf9c]" aria-hidden="true">
            <div className="h-full rounded-full" style={{ width: `${now.level * 100}%`, background: now.level > limit ? '#c1121f' : '#3f8a4c' }} />
            <div className="absolute inset-y-0 w-1 bg-stone-900" style={{ left: `${limit * 100}%` }} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="flex min-w-60 flex-1 items-center gap-3 font-bold">Límite<input type="range" min="0.15" max="0.95" step="0.01" value={limit} onChange={(e) => setLimit(Number(e.target.value))} className="flex-1 accent-stone-900" /></label>
            {PRESETS.map(([name, value]) => <button key={name} type="button" aria-pressed={limit === value} onClick={() => setLimit(value)} className={`min-h-11 rounded-lg px-4 font-bold ring-2 ring-stone-900 ring-inset ${limit === value ? 'bg-stone-900 text-white' : 'bg-white hover:bg-stone-100'}`}>{name}</button>)}
            {on && <button type="button" onClick={stop} className="min-h-11 px-3 font-bold underline">Apagar</button>}
          </div>
          <p className="mt-3! text-sm">Solo mide el volumen: no graba ni guarda nada. Mueve el límite hasta que quede bien para tu salón.</p>
        </div>
      </div>
    </div>
  );
}
