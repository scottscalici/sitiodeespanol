import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { clock } from '../../utils/oral';

// The real exam's times (Scott's, Jan 1, 2027). Tapping one sets the clock to its longest time.
const EXAMEN = [
  ['Preparación SL', '15', 15],
  ['Preparación HL', '20', 20],
  ['Presentación', '3 a 4', 4],
  ['Interacción 1', '4 a 5', 5],
  ['Interacción 2', '5 a 6', 6],
];
const MAX = 60;
const STEP = 'flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-stone-200 text-2xl font-black text-stone-900 hover:bg-stone-300 disabled:opacity-40';
const BAR = 'min-h-11 rounded-lg bg-white px-4 py-2 font-bold text-stone-900 hover:bg-stone-200';

// The clock while it runs, always in sight at the bottom of the screen. It counts by the time of
// day, so it's right even if the Chromebook goes to sleep.
const Running = ({ seconds, onClose }) => {
  const [end, setEnd] = useState(() => Date.now() + seconds * 1000); // null while paused
  const [left, setLeft] = useState(seconds);
  const over = left === 0;
  useEffect(() => {
    if (!end || over) return undefined;
    const timer = setInterval(() => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000))), 250);
    return () => clearInterval(timer);
  }, [end, over]);
  const toggle = () => setEnd(end ? null : Date.now() + left * 1000);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-40 flex justify-center px-3">
      <div className={`pointer-events-auto flex items-center gap-4 rounded-2xl px-5 py-3 text-white shadow-xl ring-2 ring-white ${over ? 'bg-[#b42318]' : 'bg-[#14110f]'}`}>
        {over ? <p role="alert" className="m-0! text-4xl font-black">¡Tiempo!</p> : <p role="timer" className={`m-0! min-w-28 text-4xl font-black tabular-nums ${end ? '' : 'text-stone-400'}`}>{clock(left)}</p>}
        {!over && <button type="button" onClick={toggle} className={BAR}>{end ? 'Pausa' : 'Seguir'}</button>}
        <button type="button" onClick={onClose} className={BAR}>{over ? 'Cerrar' : 'Quitar'}</button>
      </div>
    </div>
  );
};

// A clock for practicing, set by hand to any time.
export default function Reloj({ start, simulacro, className }) {
  const [minutes, setMinutes] = useState(String(start));
  const [run, setRun] = useState(null); // { id, seconds }
  const n = Number(minutes);
  const valid = Number.isInteger(n) && n >= 1 && n <= MAX;
  const move = (by) => setMinutes(String(Math.min(MAX, Math.max(1, (valid ? n : start) + by))));
  return (
    <section className={className}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) setRun({ id: (run?.id || 0) + 1, seconds: n * 60 });
        }}
        className="flex flex-wrap items-center gap-x-5 gap-y-3"
      >
        <h2 className="text-2xl! font-black! tracking-tight! text-stone-900! m-0!">Reloj</h2>
        <div className="flex items-center gap-2">
          <button type="button" className={STEP} aria-label="Un minuto menos" disabled={n <= 1} onClick={() => move(-1)}>−</button>
          <input
            aria-label="Minutos"
            inputMode="numeric"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value.replace(/\D/g, '').slice(0, 2))}
            onFocus={(e) => e.target.select()}
            className="h-12 w-16 rounded-lg border border-stone-400 bg-white text-center text-2xl font-black text-stone-900 tabular-nums"
          />
          <button type="button" className={STEP} aria-label="Un minuto más" disabled={n >= MAX} onClick={() => move(1)}>+</button>
          <span className="text-lg font-bold">{n === 1 ? 'minuto' : 'minutos'}</span>
        </div>
        <button type="submit" disabled={!valid} className="min-h-12 rounded-xl bg-[#14110f] px-6 py-2 text-lg font-black text-[#f0a63c] hover:bg-stone-800 disabled:opacity-50">{run ? 'Empezar otra vez' : 'Empezar'}</button>
      </form>
      {!valid && <p role="status" className="mt-2! mb-0! font-bold text-[#b42318]">Escribe de 1 a {MAX} minutos.</p>}
      <p className="mt-4! mb-2! font-bold">En el examen de verdad, en minutos:</p>
      <ul className="m-0! flex list-none! flex-wrap gap-2 p-0!">
        {EXAMEN.map(([name, time, value]) => (
          <li key={name}>
            <button type="button" onClick={() => setMinutes(String(value))} className="min-h-11 rounded-lg bg-stone-100 px-3 py-2 text-stone-900 ring-1 ring-stone-300 hover:bg-stone-200">{name}: <strong>{time}</strong></button>
          </li>
        ))}
      </ul>
      <p className="mt-4! mb-0!">¿Quieres hacerlo en orden y con tiempo, como en el examen? <Link to={simulacro} className="inline-block py-1 font-bold underline underline-offset-4">Hacer un simulacro</Link></p>
      {run && <Running key={run.id} seconds={run.seconds} onClose={() => setRun(null)} />}
    </section>
  );
}
