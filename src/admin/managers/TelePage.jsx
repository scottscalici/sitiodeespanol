import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import '@fontsource-variable/gabarito/index.css';
import '@fontsource/jersey-10/index.css';
import Plan from '../../components/tele/Plan';
import Ventana from '../../components/tele/Ventana';
import { Icono, Numeros } from '../../components/tele/Pixeles';
import { PLACES, sunHour } from '../../components/tele/paisajes';
import useTele from '../../hooks/useTele';
import { REFRANES, clock, countdown, dateOf, dayName, phaseAt, runAt } from '../../utils/tele';

const MIN = 60 * 1000;
const COLORS = {
  evaluacion: '#c4283b', repaso: '#8a3fb0', calentamiento: '#e0561f', curiosidad: '#c98a00', gramatica: '#2f6fd0', practica: '#0f8a6d', oraciones: '#2f5d50',
  conversacion: '#8a5a34', video: '#b3202c', musica: '#1a9a52', lectura: '#5b4bb8', audio: '#b8506a', cultura: '#0d8296', destacado: '#2b87a8', cierre: '#3d4668', libre: '#6a7a2a', otro: '#66708f',
};

// The settings, and what the teacher did last, stay in this browser: a reload in the
// middle of class changes nothing. What the plan is goes with the day (useTele).
const KEY = 'laTele';
const load = () => {
  try {
    return { settings: { auto: true, place: '' }, anchor: null, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return { settings: { auto: true, place: '' }, anchor: null };
  }
};
const keep = (more) => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...load(), ...more }));
  } catch { /* it lasts until the page is reloaded */ }
};

// The room is 270 big pixels tall and 480 wide, or more on a screen of another shape.
const measure = () => {
  const { innerWidth: w, innerHeight: h } = window;
  if (w < h) return { u: w / 276, width: 276, height: Math.ceil((h * 276) / w), tall: true };
  const u = Math.min(w / 480, h / 270);
  return { u, width: Math.ceil(w / u), height: Math.ceil(h / u), tall: false };
};

function Tile({ item, onPick }) {
  const [broken, setBroken] = useState(false);
  const now = item.state === 'ahora';
  const done = item.state === 'hecho';
  const picture = item.image && !broken;
  return (
    <li className={`tl-tile tl-${item.state}`}>
      <button type="button" onClick={onPick} aria-current={now ? 'step' : undefined} aria-label={`${item.label}${item.title ? `: ${item.title}` : ''}${done ? ', hecho' : ''}`}>
        <span className="tl-art" style={{ background: COLORS[item.kind] }}>
          {picture ? <img src={item.image} alt="" onError={() => setBroken(true)} /> : <Icono kind={item.kind} className="tl-icon" />}
          {done && <span className="tl-done"><svg viewBox="0 0 11 9" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true"><path d="M9 0h2v2H9zM8 2h2v1H8zM7 3h2v2H7zM5 5h3v1H5zM4 6h3v2H4zM2 5h3v2H2zM0 3h2v2H0zM1 4h2v2H1z" /></svg></span>}
        </span>
        <span className="tl-name">{item.label}</span>
        {!done && <span className="tl-time">{now ? 'ahora' : clock(item.from)}</span>}
      </button>
    </li>
  );
}

const CSS = `
.tl { font-family: 'Gabarito Variable', system-ui, sans-serif; color: #fff6e3; text-align: left; background: #111; overflow: hidden; }
.tl-px { font-family: 'Jersey 10', monospace; letter-spacing: .03em; }
.tl-say { position: absolute; left: calc(var(--u) * 14); top: calc(var(--u) * 12); width: calc(var(--u) * (var(--w) - 306)); height: calc(var(--u) * 158); display: flex; flex-direction: column; align-items: flex-start; }
.tl-clock { height: calc(var(--u) * 24); width: auto; }
.tl-date { margin: calc(var(--u) * 5) 0 0; font-size: calc(var(--u) * 12); line-height: 1; }
.tl .tl-big { margin: auto 0 0; font-family: inherit; font-size: calc(var(--u) * 24); line-height: .98; font-weight: 800; letter-spacing: -.02em; text-wrap: balance; overflow-wrap: anywhere; }
.tl-big b { color: #ffb238; font-weight: 800; }
.tl .tl-mid { font-size: calc(var(--u) * 19); }
.tl-sub { margin: calc(var(--u) * 4) 0 0; font-size: calc(var(--u) * 9.4); line-height: 1.2; font-weight: 500; text-wrap: balance; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; }
.tl-left { display: flex; align-items: center; gap: calc(var(--u) * 7); margin-top: calc(var(--u) * 8); min-height: calc(var(--u) * 20); }
.tl-count { height: calc(var(--u) * 17); width: auto; color: #ffb238; }
.tl-open { display: inline-flex; align-items: center; gap: calc(var(--u) * 3.5); min-height: max(44px, calc(var(--u) * 17)); padding: 0 calc(var(--u) * 8) 0 calc(var(--u) * 6); border-radius: 999px; background: rgba(255,246,227,.13); box-shadow: inset 0 0 0 max(1.5px, calc(var(--u) * .7)) #ffb238; font-size: calc(var(--u) * 8.4); font-weight: 700; color: #fff6e3; white-space: nowrap; }
.tl-open:hover { background: #ffb238; color: #1d1733; }
.tl-open svg { width: calc(var(--u) * 6); }
.tl-list { margin: calc(var(--u) * 5) 0 0; padding: 0; list-style: none; font-size: calc(var(--u) * 8.4); line-height: 1.2; display: flex; flex-direction: column; gap: calc(var(--u) * 2.5); }
.tl-list b { color: #ffb238; }
.tl-row { position: absolute; left: calc(var(--u) * 14); right: calc(var(--u) * 14); top: calc(var(--u) * 177); margin: 0; padding: 0; list-style: none; display: flex; align-items: flex-start; gap: calc(var(--u) * 5); }
.tl-tile { flex: 1 1 0; min-width: 0; max-width: calc(var(--u) * 66); transition: flex-grow .5s cubic-bezier(.2, .8, .2, 1), max-width .5s cubic-bezier(.2, .8, .2, 1); }
.tl-ahora { flex-grow: 1.5; max-width: calc(var(--u) * 86); }
.tl-hecho { flex-grow: .5; max-width: calc(var(--u) * 26); }
.tl-tile button { display: block; width: 100%; text-align: left; color: inherit; }
.tl-art { position: relative; display: flex; align-items: center; justify-content: center; width: 100%; height: calc(var(--u) * 35); border-radius: calc(var(--u) * 5); overflow: hidden; transition: height .5s cubic-bezier(.2, .8, .2, 1), margin .5s cubic-bezier(.2, .8, .2, 1); margin-top: calc(var(--u) * 7); box-shadow: 0 calc(var(--u) * 2) calc(var(--u) * 6) rgba(0,0,0,.35); }
.tl-ahora .tl-art { height: calc(var(--u) * 45); margin-top: 0; outline: calc(var(--u) * 1.8) solid #fff6e3; outline-offset: calc(var(--u) * 1.6); }
.tl-tile button:hover .tl-art { filter: brightness(1.15); }
.tl-art img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.tl-icon { width: calc(var(--u) * 22); max-width: 62%; }
.tl-ahora .tl-icon { width: calc(var(--u) * 28); }
.tl-done { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(14,16,36,.72); color: #ffb238; }
.tl-done svg { width: calc(var(--u) * 11); }
.tl-name { display: block; margin-top: calc(var(--u) * 4.5); font-size: calc(var(--u) * var(--name)); line-height: 1.1; font-weight: 700; hyphens: auto; overflow-wrap: break-word; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.tl-ahora .tl-name { margin-top: calc(var(--u) * 5.5); font-size: calc(var(--u) * (var(--name) + 1)); -webkit-line-clamp: 1; }
.tl-hecho .tl-name { display: none; }
.tl-hecho .tl-icon { opacity: 0; }
.tl-time { display: block; margin-top: calc(var(--u) * 1); font-size: calc(var(--u) * 9.6); line-height: 1; font-family: 'Jersey 10', monospace; letter-spacing: .03em; color: #ffd48f; }
.tl-foot { position: absolute; left: calc(var(--u) * 14); right: calc(var(--u) * 14); bottom: calc(var(--u) * 5); display: flex; align-items: center; gap: calc(var(--u) * 6); font-size: calc(var(--u) * 9.6); line-height: 1; }
.tl-bar { flex: 1; height: calc(var(--u) * 3); background: rgba(255,246,227,.2); }
.tl-bar i { display: block; height: 100%; background: #ffb238; }
.tl-keys { display: flex; gap: max(4px, calc(var(--u) * 1.5)); }
.tl-keys button { min-width: max(40px, calc(var(--u) * 13)); height: max(40px, calc(var(--u) * 13)); padding: 0 calc(var(--u) * 3); border-radius: calc(var(--u) * 3); background: rgba(255,246,227,.12); font-size: max(13px, calc(var(--u) * 6)); font-weight: 700; }
.tl-keys button:hover { background: rgba(255,246,227,.28); }
.tl-place { position: absolute; right: calc(var(--u) * 16); top: calc(var(--u) * 5.4); }
.tl-place span { display: block; padding: calc(var(--u) * 1.4) calc(var(--u) * 4); background: rgba(14,16,36,.66); font-size: calc(var(--u) * 9); line-height: 1; transform: translateY(calc(var(--u) * 9)); }
.tl button:focus-visible, .tl a:focus-visible { outline: 3px solid #fff; outline-offset: 3px; }
.tl-try { position: absolute; right: calc(var(--u) * 16); top: calc(var(--u) * 30); display: flex; align-items: center; gap: 10px; padding: 6px 8px 6px 16px; border-radius: 12px; background: #fff6e3; color: #1d1733; font-size: 15px; font-weight: 700; white-space: nowrap; }
.tl-try button { min-height: 40px; padding: 0 12px; border-radius: 8px; background: #1d1733; color: #fff6e3; }
@media (prefers-reduced-motion: no-preference) {
  .tl-in { animation: tl-in .5s cubic-bezier(.2, .8, .2, 1); }
  .tl-over .tl-count { animation: tl-over 2s steps(2, jump-none) infinite; }
}
@keyframes tl-in { from { opacity: 0; transform: translateY(calc(var(--u) * 6)); } }
@keyframes tl-over { 50% { opacity: .45; } }
@media (prefers-reduced-motion: reduce) { .tl * { transition: none !important; } }
.tl-tall { overflow-y: auto; }
.tl-tall .tl-say { position: relative; left: 0; top: 0; width: auto; height: auto; margin: calc(var(--u) * 176) calc(var(--u) * 14) 0; }
.tl-tall .tl-big { margin-top: calc(var(--u) * 10); }
.tl-tall .tl-row { position: relative; inset: auto; flex-wrap: wrap; margin: calc(var(--u) * 14) calc(var(--u) * 14) calc(var(--u) * 40); }
.tl-tall .tl-tile { flex: 0 0 calc(var(--u) * 58); max-width: none; }
.tl-tall .tl-foot { position: relative; inset: auto; margin: 0 calc(var(--u) * 14) calc(var(--u) * 14); flex-wrap: wrap; }
.tl-tall .tl-try { right: 8px; }
`;

const greeting = (hour) => (hour < 12 ? 'Buenos días.' : hour < 19 ? 'Buenas tardes.' : 'Buenas noches.');
const exam = ({ label, oral }) => `${label}${oral ? ' (oral)' : ''}`;

// La Tele: one screen for the whole class, on the projector. The clock, what the class is
// doing and for how long, and the rest of the day as apps on a TV. It finds the class, its
// day and its activities by itself. Nothing about a student ever goes on it.
export default function TelePage() {
  const [saved] = useState(load);
  const [settings, setSettings] = useState(saved.settings);
  const [anchor, setAnchor] = useState(saved.anchor); // { id: class, key, since, extra }
  const [shift, setShift] = useState(0); // a rehearsal moves the clock
  const [now, setNow] = useState(() => Date.now());
  const [size, setSize] = useState(measure);
  const [open, setOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState(false);
  const page = useRef(null);

  const t = now + shift;
  const { times, session, items, ahead, setItems, save, failed, none } = useTele(t);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    const resize = () => setSize(measure());
    window.addEventListener('resize', resize);
    return () => {
      clearInterval(timer);
      window.removeEventListener('resize', resize);
    };
  }, []);

  // The projector shouldn't go to sleep in the middle of class.
  useEffect(() => {
    let lock;
    const ask = () => document.visibilityState === 'visible' && navigator.wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => {});
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      document.removeEventListener('visibilitychange', ask);
      lock?.release?.().catch(() => {});
    };
  }, []);

  const phase = session && phaseAt(t, session);
  const shown = items?.filter((i) => !i.hidden);
  const run = shown && runAt(Math.max(t, session.start), shown, session, anchor?.id === session.id ? anchor : null, settings.auto);
  const current = run && run.rows[run.index];

  const put = (next) => {
    setAnchor(next);
    if (!shift) keep({ anchor: next });
  };
  const go = (i) => shown?.[i] && phase !== 'fin' && put({ id: session.id, key: shown[i].key, since: Math.max(t, session.start), extra: 0 });
  const more = () => run && phase === 'clase' && put({ id: session.id, key: run.current.key, since: run.current.since, extra: run.current.extra + (settings.auto || t < run.current.until ? 5 : 5 + Math.ceil((t - run.current.until) / MIN)) });
  const full = () => (document.fullscreenElement ? document.exitFullscreen() : page.current?.requestFullscreen?.())?.catch?.(() => {});
  const close = async () => {
    if (!dirty) return setOpen(false);
    setSaving(true);
    setProblem(false);
    try {
      await save();
      setDirty(false);
      setOpen(false);
    } catch (err) {
      console.error('Error saving the plan:', err);
      setProblem(true);
    }
    return setSaving(false);
  };
  const rehearse = (section, date) => {
    const block = section && times.blocks.find((b) => b.section?.trim().toUpperCase() === section);
    setAnchor(null);
    if (!block) return setShift(0);
    setShift(new Date(`${date}T${block.start.padStart(5, '0')}:00`).getTime() - 12000 - Date.now());
    return dirty ? undefined : setOpen(false);
  };

  const keys = useRef(null);
  useEffect(() => {
    keys.current = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (open) {
        if (e.key === 'Escape') close();
        return;
      }
      if (e.target.closest?.('a, button') && (e.key === 'Enter' || e.key === ' ')) return;
      const act = {
        ArrowRight: () => go(run.index + 1), PageDown: () => go(run.index + 1), ArrowLeft: () => go(run.index - 1), PageUp: () => go(run.index - 1),
        '+': more, f: full, F: full, p: () => setOpen(true), P: () => setOpen(true),
        Enter: () => current?.href && phase === 'clase' && window.open(current.href, '_blank', 'noopener'),
      }[e.key];
      if (!act || !run) return;
      e.preventDefault();
      act();
    };
  });
  useEffect(() => {
    const listen = (e) => keys.current(e);
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);

  const hour = new Date(t).getHours();
  const part = session ? Math.max(0, Math.min(1, (t - session.start) / (session.end - session.start))) : 0.5;
  const today = dateOf(t);
  const place = PLACES.find((p) => p.name === settings.place) || PLACES[(session?.dia || new Date(t).getDate()) % PLACES.length];
  const soon = session && session.start - t < 60 * MIN;
  const refran = REFRANES[(session?.dia || 0) % REFRANES.length];
  // The more activities left, the narrower each one, and "Calentamiento" still has to fit.
  const left = run ? run.rows.length - (phase === 'antes' ? 0 : run.index) : 1;
  const nameSize = size.tall ? 7 : Math.max(5, Math.min(7.2, (size.width - 28 - 26 * (run ? run.rows.length - left : 0)) / (left + 0.6) / 7.6));
  const late = run && t > run.current.until && run.index < run.rows.length - 1;
  const saying = phase === 'antes' && Math.floor(t / 20000) % 2 === 1; // the greeting and the saying take turns
  const nextDay = ahead?.next && dayName(ahead.next.fecha, { weekday: 'long' });

  const homework = ahead && (
    <ul className="tl-list">
      <li>{ahead.homework ? <><b>Tarea para el {dayName(ahead.homework.date)}:</b> {ahead.homework.titles.join(', ')}</> : 'No hay tarea.'}</li>
      {ahead.exam && <li><b>Próximo examen:</b> {exam(ahead.exam)}, {dayName(ahead.exam.date)}</li>}
    </ul>
  );

  // After a click, Enter goes back to opening the activity instead of pressing that button again.
  const letGo = (e) => e.detail > 0 && !open && e.target.closest('button')?.blur();

  return (
    <div ref={page} onClick={letGo} className={`tl fixed inset-0 z-20 ${size.tall ? 'tl-tall' : ''}`} style={{ '--u': `${size.u}px`, '--w': size.width }}>
      <style>{CSS}</style>
      <Ventana place={place} hour={sunHour(t)} part={part} width={size.width} height={size.height} />
      <div className="tl-place tl-px"><span>{place.name}</span></div>

      <main className="tl-say">
        <Numeros text={clock(t)} className="tl-clock" />
        <p className="tl-date tl-px">{dayName(today)}{session && session.date === today ? ` · día ${session.dia} · ${session.section}` : ''}</p>

        {failed && <p className="tl-sub" role="alert">No se pudo cargar el horario. Revisa tu conexión y recarga la página.</p>}
        {none && <><h1 className="tl-big m-0! mt-auto! text-inherit!">No hay más clases.</h1><p className="tl-sub">El calendario no tiene más días de clase.</p></>}
        {!failed && !none && !items && <p className="tl-sub mt-auto!">Encendiendo la tele...</p>}

        {items && phase === 'antes' && (
          <div key={saying ? 'refran' : 'hola'} className="tl-in mt-auto">
            {saying
              ? <><p className="tl-big tl-mid m-0!"><b>{refran[0]}</b> {refran[1]}</p><p className="tl-sub">{refran[2]}</p></>
              : <h1 className="tl-big m-0! text-inherit!">{greeting(hour)}<br />{soon ? <>¿Qué hay <b>hoy</b>?</> : <>Próxima clase: <b>{session.section}</b></>}</h1>}
          </div>
        )}
        {items && phase === 'antes' && (
          <div className="tl-left">
            {soon ? <><Numeros text={countdown(session.start - t)} label={`Empezamos en ${countdown(session.start - t)}`} className="tl-count" /><span className="tl-sub mt-0!">para empezar</span></> : <span className="tl-sub mt-0!">{dayName(session.date)}, a las {clock(session.start)}</span>}
          </div>
        )}

        {items && phase === 'clase' && (
          <div key={current.key} className="tl-in mt-auto">
            <h1 className={`tl-big m-0! text-inherit! ${current.label.length > 11 ? 'tl-mid' : ''}`}>{current.label}</h1>
            {current.kind === 'cierre' ? homework : current.title && <p className="tl-sub">{current.title}</p>}
          </div>
        )}
        {items && phase === 'clase' && (
          <div className={`tl-left ${late ? 'tl-over' : ''}`}>
            <Numeros text={`${late ? '+' : ''}${countdown(run.current.until - t)}`} label={`${late ? 'Pasados' : 'Quedan'} ${countdown(run.current.until - t)}`} className="tl-count" />
            {current.href && <a href={current.href} target="_blank" rel="noreferrer" className="tl-open"><svg viewBox="0 0 7 9" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true"><path d="M0 0h2v1h2v1h1v1h1v1h1v1H6v1H5v1H4v1H2v1H0z" /></svg>Abrir</a>}
          </div>
        )}

        {items && phase === 'fin' && (
          <div className="tl-in mt-auto"><h1 className="tl-big m-0! text-inherit!">Eso es todo.<br />{nextDay ? <>¡Hasta el <b>{nextDay}</b>!</> : '¡Hasta pronto!'}</h1>{homework}</div>
        )}
      </main>

      {run && <ul className="tl-row" lang="es" style={{ '--name': nameSize }}>{run.rows.map((item, i) => <Tile key={`${item.key}${item.image || ''}`} item={phase === 'antes' ? { ...item, state: 'luego', from: item.from } : phase === 'fin' ? { ...item, state: 'hecho' } : item} onPick={() => (phase === 'clase' ? go(i) : undefined)} />)}</ul>}

      <div className="tl-foot">
        {session && <><span className="tl-px">{clock(session.start)}</span><div className="tl-bar" role="progressbar" aria-label="La clase" aria-valuenow={Math.round(part * 100)}><i style={{ width: `${part * 100}%` }} /></div><span className="tl-px">{clock(session.end)}</span></>}
        <div className="tl-keys">
          {run && phase === 'clase' && (
            <>
              <button type="button" onClick={() => go(run.index - 1)} disabled={!run.index} aria-label="Actividad anterior">←</button>
              <button type="button" onClick={more}>+5 min</button>
              <button type="button" onClick={() => go(run.index + 1)} disabled={run.index === run.rows.length - 1} aria-label="Siguiente actividad">→</button>
            </>
          )}
          {items && <button type="button" onClick={() => setOpen(true)}>Plan</button>}
          <button type="button" onClick={full}>Pantalla completa</button>
          {!items && <Link to="/admin-daily-plan-hub" className="self-center underline">Panel</Link>}
        </div>
      </div>

      {shift !== 0 && !open && (
        <div className="tl-try font-sans">Ensayo: {session?.section}, día {session?.dia}
          <button type="button" onClick={() => setShift((s) => s + 5 * MIN)}>Adelantar 5 min</button>
          <button type="button" onClick={() => rehearse(null)}>Terminar</button>
        </div>
      )}

      {open && items && (
        <Plan
          session={session} items={items} times={times} settings={settings} trying={shift !== 0} saving={saving} problem={problem}
          set={(change) => setSettings((old) => { const next = { ...old, ...change }; keep({ settings: next }); return next; })}
          onItems={(next) => { setItems(next); setDirty(true); }}
          onTry={rehearse}
          onClose={close}
        />
      )}
    </div>
  );
}
