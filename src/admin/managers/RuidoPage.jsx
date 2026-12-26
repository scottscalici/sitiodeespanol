import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Gato from '../../components/ruido/Gato';
import useNoise from '../../hooks/useNoise';
import { sectionKey } from '../../utils/classQuizzes';
import { blocksOf, cycleOf, dateKey, inClass, sendWarning } from '../../utils/gatoAviso';
import { GLARES, MAX_LIMIT, MIN_LIMIT, STRIKES, fresh, limitFrom, stageOf, tick } from '../../utils/ruido';

const SAYS = ['El gato duerme.', 'El gato se movió. Por ahora.', 'Un ojo abierto. Está tomando nota.'];
const AGAIN = 'El gato ya dijo lo que tenía que decir.'; // noise after the third strike
const PROBLEMS = {
  denied: 'El navegador no dio permiso para usar el micrófono. Tócalo en el candado, junto a la dirección, y vuelve a intentarlo.',
  none: 'No encontré un micrófono en esta computadora.',
  busy: 'Otro programa está usando el micrófono. Ciérralo y vuelve a intentarlo.',
  lost: 'Se perdió el micrófono. Revisa que esté conectado y vuelve a empezar.',
  error: 'No pude usar el micrófono. Vuelve a cargar la página e inténtalo otra vez.',
};
const DEFAULTS = { limit: 0.55, hold: 12, cooldown: 30, screens: true, task: '', reward: false, rewardText: 'Cero strikes. El gato casi los respeta.' };
const CALIBRATES = 5000;

// Every section, and the one that has class now or in the next few minutes.
const SOON = 15 * 60 * 1000;
const findClasses = async () => {
  const today = dateKey();
  const [cycle, blocks] = await Promise.all([cycleOf(today), blocksOf(today)]);
  const sections = blocks.map((b) => sectionKey(b.section)).filter(Boolean);
  const meets = (at) => sections.find((s) => inClass(s, blocks, cycle, new Date(at)));
  return { sections, now: meets(Date.now()) || meets(Date.now() + SOON) || '' };
};

// Settings and strikes stay in this browser, so a reload in the middle of class loses
// nothing. Strikes older than three hours belong to another class.
const KEY = 'siestaDelGato';
const CLASS_MS = 3 * 60 * 60 * 1000;
const load = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) || {};
    const same = Date.now() - (saved.at || 0) < CLASS_MS;
    return { settings: { ...DEFAULTS, ...saved.settings }, strikes: same ? saved.strikes || 0 : 0, used: same && Boolean(saved.used), picked: (same && saved.picked) || '' };
  } catch {
    return { settings: DEFAULTS, strikes: 0, used: false, picked: '' };
  }
};

const BUTTON = 'min-h-11 rounded-lg bg-white px-4 font-bold ring-2 ring-stone-900 ring-inset hover:bg-stone-100 disabled:opacity-40';
const FIELD = 'w-full rounded-lg border-2 border-stone-900 bg-white px-3 py-2 font-normal text-stone-900';

function Slider({ name, note, ...input }) {
  return (
    <label className="block font-bold">
      <span className="flex justify-between gap-3"><span>{name}</span><span className="tabular-nums">{note}</span></span>
      <input type="range" {...input} onChange={(e) => input.onChange(Number(e.target.value))} className="h-11 w-full accent-stone-900" />
    </label>
  );
}

// La siesta del gato: noise for too long wakes the cat, and that's a strike for the whole
// class. For the projector. The microphone is only listened to in the browser; nothing is
// recorded, saved or sent. The class's own screens hear only that there was a strike.
export default function RuidoPage() {
  const [saved] = useState(load);
  const [settings, setSettings] = useState(saved.settings);
  const [used, setUsed] = useState(saved.used); // has it listened to this class?
  const [cat, setCat] = useState({ ...fresh(), strikes: saved.strikes });
  const [level, setLevel] = useState(0);
  const [message, setMessage] = useState(null); // null | 'three' | 'reward'
  const [open, setOpen] = useState(false);
  const [full, setFull] = useState(false);
  const [calibrating, setCalibrating] = useState(null); // seconds left
  const [classes, setClasses] = useState({ sections: [], now: '' });
  const [picked, setPicked] = useState(saved.picked); // a class chosen by hand; otherwise, the one in class now
  const [unsent, setUnsent] = useState(false);
  const [heard, setHeard] = useState(''); // how the last calibration went
  const page = useRef(null);
  const main = useRef(null);
  const rules = useRef(cat); // the same cat, up to date between renders
  const last = useRef(0);
  const sample = useRef(null); // { until, levels, thenStop } while calibrating

  const put = (next) => {
    rules.current = next;
    setCat(next);
  };
  const set = (change) => setSettings((old) => ({ ...old, ...change }));

  const screens = settings.screens ? picked || classes.now : ''; // whose screens get the warning
  const look = () => findClasses().then(setClasses).catch((err) => console.error('Error loading the classes:', err));
  useEffect(() => { look(); }, []);
  const warn = (strikes) => {
    if (!screens) return;
    setUnsent(false);
    sendWarning(screens, strikes).catch((err) => {
      console.error('Error warning the class:', err);
      setUnsent(true);
    });
  };

  // The strikes stay; everything else goes back to a quiet room.
  const settle = () => {
    setLevel(0);
    sample.current = null;
    setCalibrating(null);
    put({ ...fresh(), strikes: rules.current.strikes });
  };

  const { status, muted, start, stop } = useNoise((now, halt) => {
    const t = performance.now();
    const seconds = Math.min(1, (t - last.current) / 1000);
    last.current = t;
    setLevel(now);
    if (sample.current) {
      const { until, levels, thenStop } = sample.current;
      levels.push(now);
      setCalibrating(Math.max(1, Math.ceil((until - t) / 1000)));
      if (t < until) return;
      sample.current = null;
      setCalibrating(null);
      const silent = Math.max(...levels) < 0.02;
      if (!silent) set({ limit: limitFrom(levels) });
      setHeard(silent ? 'No se oyó nada. Revisa el micrófono y vuelve a calibrar.' : 'Listo: el límite quedó justo encima de ese volumen.');
      if (thenStop) {
        halt();
        settle();
      }
      return;
    }
    const before = rules.current;
    const after = tick(before, now > settings.limit, seconds, settings);
    put(after);
    if (after.strikes > before.strikes) warn(after.strikes);
    if (after.strikes === STRIKES && before.strikes < STRIKES) {
      setMessage('three');
      halt();
      settle();
    }
  });
  const on = status === 'on';
  const listening = on && calibrating === null;
  const stage = message === 'three' ? 3 : listening ? stageOf(cat, settings) : 0;
  const waits = listening && cat.since < settings.cooldown ? Math.ceil(settings.cooldown - cat.since) : 0;

  const rest = () => {
    stop();
    settle();
  };
  const listen = async () => {
    look();
    put({ ...fresh(), strikes: rules.current.strikes });
    last.current = performance.now();
    const ok = await start();
    if (ok) setUsed(true);
  };
  const toggle = () => (on ? rest() : listen());
  const calibrate = async () => {
    setHeard('');
    const thenStop = !on;
    put({ ...fresh(), strikes: rules.current.strikes });
    sample.current = { until: Infinity, levels: [], thenStop };
    setCalibrating(CALIBRATES / 1000);
    if (on || (await start())) sample.current = { until: performance.now() + CALIBRATES, levels: [], thenStop };
    else {
      sample.current = null;
      setCalibrating(null);
    }
  };
  const nextClass = () => {
    rest();
    put(fresh());
    setUsed(false);
    setPicked('');
    setMessage(null);
  };
  const endClass = () => {
    const won = settings.reward && used && cat.strikes === 0;
    nextClass();
    setOpen(false);
    if (won) setMessage('reward');
  };

  const savedStrikes = useRef(null);
  useEffect(() => {
    // The time is the last strike's (or the start's), not the last change of a setting.
    const mark = `${cat.strikes}${used}`;
    try {
      const old = JSON.parse(localStorage.getItem(KEY)) || {};
      const at = savedStrikes.current === null || savedStrikes.current === mark ? old.at : Date.now();
      localStorage.setItem(KEY, JSON.stringify({ settings, strikes: cat.strikes, used, picked, at }));
    } catch { /* a browser that saves nothing still works until it's reloaded */ }
    savedStrikes.current = mark;
  }, [settings, cat.strikes, used, picked]);

  useEffect(() => {
    const change = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', change);
    return () => document.removeEventListener('fullscreenchange', change);
  }, []);
  // Space starts and pauses, unless it's being typed or presses the button it's on.
  useEffect(() => {
    const key = (e) => {
      if (e.code !== 'Space' || e.repeat || message || calibrating !== null || e.target.closest?.('input, textarea, button, a')) return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  const title = calibrating !== null ? `Escuchando el salón… ${calibrating}` : !on ? 'La siesta del gato' : stage === 3 ? (cat.strikes === STRIKES ? AGAIN : GLARES[cat.strikes]) : SAYS[stage];
  const under = calibrating !== null ? 'Trabajen al volumen que está bien para hoy.' : waits ? `Nada cuenta por ${waits} segundos.` : !on ? (used ? 'En pausa. El gato no escucha.' : 'El gato no está de servicio. No escucha hasta que empieces.') : '';
  const problem = PROBLEMS[status] || (muted && 'El micrófono está encendido, pero no se oye nada. Revisa que no esté en silencio.');

  return (
    <div ref={page} className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-[#f2c879] text-left text-stone-900">
      <div className="relative min-h-64 flex-1">
        <Gato stage={stage} className="absolute inset-0 h-full w-full" />
        {!full && <Link to="/admin-daily-plan-hub" className="absolute top-3 left-3 rounded-lg bg-white/90 px-3 py-2 font-bold text-stone-900 hover:bg-white">← Panel</Link>}
        <div className="absolute top-3 right-3 rounded-2xl bg-[#fff4d6] px-5 py-3 text-center shadow-lg" role="img" aria-label={`Strikes: ${cat.strikes} de ${STRIKES}`}>
          <p className="m-0! text-xl leading-none font-black sm:text-3xl">Strikes</p>
          <p className={`m-0! mt-1! text-5xl leading-none font-black tabular-nums sm:text-7xl ${cat.strikes ? 'text-[#c1121f]' : ''}`}>{cat.strikes} <span className="text-2xl text-stone-900 sm:text-4xl">de {STRIKES}</span></p>
        </div>
      </div>

      {message ? (
        <div role="alert" className={`px-5 py-6 text-white sm:py-8 ${message === 'three' ? 'bg-[#a50f1a]' : 'bg-[#2f6d3b]'}`}>
          <div className="mx-auto max-w-5xl">
            <h1 className="m-0! text-3xl! leading-tight! font-black! tracking-tight! text-white! sm:text-6xl!">{message === 'three' ? GLARES[3] : settings.rewardText.trim() || DEFAULTS.rewardText}</h1>
            {message === 'three' && settings.task.trim() && <p className="m-0! mt-4! text-2xl leading-snug font-bold sm:text-4xl">Tarea extra: {settings.task.trim()}</p>}
            <div className="mt-6 flex flex-wrap gap-3 text-stone-900">
              {message === 'three' && <button type="button" onClick={() => { setMessage(null); listen(); }} className={BUTTON}>Seguir escuchando</button>}
              {message === 'three' && <button type="button" onClick={() => { put({ ...fresh(), strikes: STRIKES - 1 }); setMessage(null); }} className={BUTTON}>Quitar este strike</button>}
              <button type="button" onClick={message === 'three' ? nextClass : () => setMessage(null)} className={BUTTON}>{message === 'three' ? 'Terminar la clase' : 'Cerrar'}</button>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-[#fff4d6] px-5 py-4">
          <div className="mx-auto max-w-5xl">
            <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
              <div className="min-w-0 flex-1 basis-72">
                <h1 aria-live="polite" className="m-0! text-2xl! leading-tight! font-black! tracking-tight! text-stone-900! sm:text-4xl!">{title}</h1>
                <p className="m-0! mt-1! min-h-7 text-lg tabular-nums">{under}</p>
              </div>
              <button ref={main} type="button" onClick={toggle} disabled={status === 'asking' || calibrating !== null} className={`min-h-14 min-w-40 rounded-xl px-6 text-xl font-black text-white disabled:opacity-60 ${on ? 'bg-stone-900 hover:bg-stone-700' : 'bg-[#c1121f] hover:bg-[#a50f1a]'}`}>{status === 'asking' ? 'Pidiendo permiso…' : on ? 'Pausar' : 'Empezar'}</button>
            </div>
            {unsent && <p role="alert" className="mt-3! mb-0! text-lg font-bold text-[#a50f1a]">El último strike no llegó a las pantallas de la clase.</p>}
            {problem && <p role="alert" className="mt-3! mb-0! text-lg font-bold text-[#a50f1a]">{problem}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <div className="relative h-7 min-w-60 flex-1 overflow-hidden rounded-full bg-[#e3cf9c]" aria-hidden="true">
                <div className="h-full rounded-full" style={{ width: `${level * 100}%`, background: level > settings.limit ? '#c1121f' : '#3f8a4c' }} />
                <div className="absolute inset-y-0 w-1 bg-stone-900" style={{ left: `${settings.limit * 100}%` }} />
              </div>
              <p className="m-0! font-bold">{screens ? `Avisa a ${screens}` : 'Sin avisos'}</p>
              <button type="button" aria-expanded={open} onClick={() => { setOpen(!open); main.current.focus(); }} className={BUTTON}>{open ? 'Cerrar ajustes' : 'Ajustes'}</button>
              <button type="button" onClick={() => { main.current.focus(); if (full) document.exitFullscreen(); else page.current.requestFullscreen?.(); }} className={BUTTON}>{full ? 'Salir' : 'Pantalla completa'}</button>
            </div>

            {open && (
              <div className="mt-5 grid gap-x-10 gap-y-5 border-t-2 border-stone-900/20 pt-5 md:grid-cols-2">
                <div>
                  <Slider name="Sensibilidad" note={settings.limit < 0.4 ? 'Alta' : settings.limit < 0.7 ? 'Media' : 'Baja'} min={MIN_LIMIT} max={MAX_LIMIT} step="0.01" value={Number((MIN_LIMIT + MAX_LIMIT - settings.limit).toFixed(2))} onChange={(v) => { setHeard(''); set({ limit: Number((MIN_LIMIT + MAX_LIMIT - v).toFixed(2)) }); }} />
                  <button type="button" onClick={calibrate} disabled={calibrating !== null || status === 'asking'} className={BUTTON}>Calibrar con este salón</button>
                  <p role="status" className="m-0! mt-2!">{heard || 'La clase trabaja cinco segundos al volumen que te parece bien, y el límite queda justo encima.'}</p>
                </div>
                <div>
                  <Slider name="Ruido seguido para un strike" note={`${settings.hold} segundos`} min="6" max="40" step="1" value={settings.hold} onChange={(hold) => set({ hold })} />
                  <Slider name="Descanso después de un strike" note={`${settings.cooldown} segundos`} min="15" max="120" step="5" value={settings.cooldown} onChange={(cooldown) => set({ cooldown })} />
                </div>
                <fieldset className="m-0 border-0 p-0 md:col-span-2">
                  <legend className="p-0 font-bold">Avisar de cada strike en las pantallas de</legend>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {['', ...classes.sections].map((s) => (
                      <label key={s} className={`flex min-h-11 cursor-pointer items-center rounded-lg px-4 font-bold ring-2 ring-stone-900 ring-inset has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-stone-900 ${s === screens ? 'bg-stone-900 text-white' : 'bg-white hover:bg-stone-100'}`}>
                        <input type="radio" name="screens" checked={s === screens} onChange={() => { set({ screens: Boolean(s) }); setPicked(s); }} className="sr-only" />
                        {s || 'Nadie'}
                      </label>
                    ))}
                  </div>
                  <p className="m-0! mt-2! text-sm">Se elige sola la clase que tienes en ese momento. El aviso dura diez segundos y no sale en un examen.</p>
                </fieldset>
                <label className="block font-bold">Tarea extra con tres strikes (opcional)
                  <textarea rows="2" maxLength="200" value={settings.task} onChange={(e) => set({ task: e.target.value })} className={`mt-1 ${FIELD}`} />
                </label>
                <div>
                  <label className="flex min-h-11 items-center gap-3 font-bold"><input type="checkbox" checked={settings.reward} onChange={(e) => set({ reward: e.target.checked })} className="size-5 accent-stone-900" />Mensaje si terminan con cero strikes</label>
                  {settings.reward && <input type="text" maxLength="120" aria-label="El mensaje" value={settings.rewardText} onChange={(e) => set({ rewardText: e.target.value })} className={FIELD} />}
                </div>
                <div className="flex flex-wrap gap-3 md:col-span-2">
                  <button type="button" disabled={!cat.strikes} onClick={() => put({ ...rules.current, strikes: rules.current.strikes - 1 })} className={BUTTON}>Quitar un strike</button>
                  <button type="button" onClick={endClass} className={BUTTON}>Terminar la clase</button>
                  <p className="m-0! basis-72 flex-1 self-center text-sm">Terminar borra los strikes para la próxima clase. La barra espaciadora empieza y pausa. Solo mide el volumen: no graba, guarda ni envía sonido.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
