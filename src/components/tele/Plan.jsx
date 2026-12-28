import { useState } from 'react';
import { Link } from 'react-router-dom';
import { clock, dayName, isAside } from '../../utils/tele';
import { PLACES } from '../../utils/telePlaces';

const BUTTON = 'min-h-11 rounded-lg bg-white/10 px-4 font-bold hover:bg-white/20 disabled:opacity-35';
const SMALL = 'size-11 shrink-0 rounded-lg bg-white/10 text-lg font-bold hover:bg-white/20 disabled:opacity-30';
const FIELD = 'min-h-11 rounded-lg border-0 bg-white px-3 font-bold text-stone-900';

// The teacher's side of the screen: the day's plan and how the screen behaves.
export default function Plan({ session, items, settings, set, onItems, onClose, saving, problem }) {
  const [name, setName] = useState('');
  const change = (key, more) => onItems(items.map((i) => (i.key === key ? { ...i, ...more } : i)));
  const list = items.filter((i) => !isAside(i));
  const postal = items.find(isAside);
  const move = (from, to) => {
    const next = [...items];
    next.splice(to, 0, ...next.splice(from, 1));
    onItems(next);
  };
  const add = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    const last = items.findIndex((i) => i.key === 'cierre');
    const next = [...items];
    next.splice(last < 0 ? next.length : last, 0, { key: `otro:${Date.now()}`, kind: 'otro', label: name.trim(), title: '', minutes: 0 });
    onItems(next);
    setName('');
  };

  return (
    <div className="fixed inset-0 z-30 flex justify-end bg-black/50 text-left font-sans" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Preparar la clase" className="flex h-full w-full max-w-xl flex-col gap-7 overflow-y-auto bg-[#141a33] p-5 text-base text-white sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="m-0! text-2xl! font-extrabold! text-white!">Preparar la clase</h2>
            <p className="m-0! text-white/75">{session.section}, día {session.dia}, {dayName(session.date)}</p>
          </div>
          <button type="button" autoFocus onClick={onClose} disabled={saving} className="min-h-11 rounded-lg bg-[#ffb238] px-5 font-extrabold text-stone-900 hover:bg-[#ffc563] disabled:opacity-50">{saving ? 'Guardando...' : 'Listo'}</button>
        </div>
        {problem && <p role="alert" className="m-0! rounded-lg bg-red-200 px-4 py-3 font-bold text-red-950">No se pudo guardar el plan. Revisa tu conexión y toca Listo otra vez.</p>}

        <section>
          <p className="m-0! mb-3! font-bold">
            Lo que tiene minutos pasa solo a la siguiente. Lo demás se queda al frente hasta que abras otra actividad más adelante.
          </p>
          <ul className="m-0! flex list-none flex-col gap-2 p-0!">
            {list.map((i, n) => (
              <li key={i.key} className={`flex flex-wrap items-center gap-2 rounded-xl bg-white/5 p-2 ${i.hidden ? 'opacity-50' : ''}`}>
                <div className="min-w-0 flex-1 basis-40 px-1">
                  <p className="m-0! font-bold">{i.label}</p>
                  {i.title && <p className="m-0! truncate text-sm text-white/70">{i.title}</p>}
                </div>
                <button type="button" aria-label={`Subir ${i.label}`} disabled={!n} onClick={() => move(n, n - 1)} className={SMALL}>↑</button>
                <button type="button" aria-label={`Bajar ${i.label}`} disabled={n === list.length - 1} onClick={() => move(n, n + 1)} className={SMALL}>↓</button>
                <label className="flex items-center gap-1"><input type="number" min="0" max="120" placeholder="–" aria-label={`Minutos de ${i.label}`} value={i.minutes || ''} disabled={i.key === 'cierre'} onChange={(e) => change(i.key, { minutes: Math.max(0, Math.min(120, Math.round(Number(e.target.value)) || 0)) })} className={`${FIELD} w-18 text-center`} /><span className="text-sm">min</span></label>
                {i.kind === 'otro'
                  ? <button type="button" onClick={() => onItems(items.filter((x) => x.key !== i.key))} className={`${BUTTON} w-24 px-2!`}>Borrar</button>
                  : <button type="button" onClick={() => change(i.key, { hidden: !i.hidden })} disabled={i.key === 'cierre'} className={`${BUTTON} w-24 px-2!`}>{i.hidden ? 'Mostrar' : 'Quitar'}</button>}
              </li>
            ))}
          </ul>
          <form onSubmit={add} className="mt-3 flex gap-2">
            <input value={name} maxLength="40" onChange={(e) => setName(e.target.value)} placeholder="Otra actividad" aria-label="Otra actividad" className={`${FIELD} min-w-0 flex-1`} />
            <button type="submit" disabled={!name.trim()} className={BUTTON}>Añadir</button>
          </form>
          <button type="button" onClick={() => onItems(null)} className={`${BUTTON} mt-3`}>Volver al plan del día</button>
        </section>

        <section>
          <h3 className="m-0! mb-2! text-lg! font-extrabold! text-white!">La pantalla</h3>
          <label className="flex min-h-11 items-center gap-3"><input type="checkbox" checked={settings.auto} onChange={(e) => set({ auto: e.target.checked })} className="size-5 accent-[#ffb238]" />Traer la prueba al frente a su hora y pasar sola a la siguiente cuando se acabe el tiempo</label>
          {postal && <label className="flex min-h-11 items-center gap-3"><input type="checkbox" checked={!postal.hidden} onChange={(e) => change(postal.key, { hidden: !e.target.checked })} className="size-5 accent-[#ffb238]" />Mostrar el destacado del día</label>}
          <label className="mt-2 flex flex-wrap items-center gap-3">Foto de fondo
            <select value={settings.place} onChange={(e) => set({ place: e.target.value })} className={FIELD}>
              <option value="">una distinta en cada actividad</option>
              {PLACES.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
        </section>

        <section className="text-sm text-white/75">
          <p className="m-0!">En el teclado: → siguiente, ← anterior, Enter abre la actividad, Escape vuelve al inicio, + pone o añade cinco minutos, F pantalla completa, P este panel. Un control de presentaciones también sirve.</p>
          <p className="m-0! mt-2!">La clase es de {clock(session.start)} a {clock(session.end)}. Eso y la hora de la prueba se cambian en <Link to="/admin-class-schedule" className="font-bold text-white underline">Horario de Clases</Link>.</p>
        </section>
        <Link to="/admin-daily-plan-hub" className="self-start font-bold text-white underline">Volver al panel del profesor</Link>
      </div>
    </div>
  );
}
