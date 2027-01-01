import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { classMeetings } from '../../utils/classQuizzes';
import { longDate } from '../../utils/examFlights';
import { getCachedDoc } from '../../utils/firestoreCache';
import { OBRAS, TEMA_IDS, deletePlan, fetchPasajes, planPicks, savePlan } from '../../utils/oral';
import Foto from './Foto';
import { PasajeCover } from './Pasajes';

const PLAIN = 'min-h-11 rounded-lg border border-slate-400 bg-white px-4 py-2 font-bold hover:bg-slate-100 disabled:opacity-50';
const SECTION = '4B'; // the only Spanish 4 class
const toggle = (list, id) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const pickStyle = (on) => `relative block cursor-pointer rounded-lg p-1 has-focus-visible:outline-4 has-focus-visible:outline-teal-700 ${on ? 'bg-teal-800 text-white' : 'bg-white ring-1 ring-slate-300 hover:bg-teal-50'}`;

// The exact photos and passages of a class day. Only the practice ones are here: the real
// exam's never reach this page.
export default function PlanDia({ temas, fotos, plans, onChange }) {
  const [pasajes, setPasajes] = useState([]);
  const [calendar, setCalendar] = useState([]);
  const [dia, setDia] = useState('');
  const [editing, setEditing] = useState(null); // the saved day being changed
  const [picks, setPicks] = useState({ fotos: [], pasajes: [] });
  const [group, setGroup] = useState(TEMA_IDS[0]); // a theme or a book
  const [status, setStatus] = useState('');
  useEffect(() => {
    Promise.all([fetchPasajes(), getCachedDoc('config', 'academic_year_2026_2027')])
      .then(([list, year]) => {
        setPasajes(list);
        setCalendar(year?.map || []);
      })
      .catch((err) => {
        console.error('Error loading the passages or the calendar:', err);
        setStatus('No cargaron los pasajes o el calendario. Actualiza la página.');
      });
  }, []);

  const today = new Date().toLocaleDateString('en-CA');
  const meetings = useMemo(() => classMeetings(calendar, SECTION), [calendar]);
  const dateOf = (d) => meetings.find((c) => Number(c.dia) === Number(d))?.fecha;
  const planOf = (d) => plans.find((p) => [p.dias || []].flat().some((x) => Number(x) === Number(d)));
  const options = meetings.filter((c) => c.fecha >= today || Number(c.dia) === Number(dia));
  const sorted = [...plans].sort((a, b) => Number(a.dias?.[0]) - Number(b.dias?.[0]));
  const total = picks.fotos.length + picks.pasajes.length;
  const other = dia && planOf(dia)?.id !== editing?.id ? planOf(dia) : null;

  const open = (plan) => {
    setEditing(plan);
    setDia(plan ? String(plan.dias?.[0] ?? '') : '');
    setPicks(planPicks(plan));
    setStatus('');
  };
  const pick = (kind, id) => {
    setPicks((now) => ({ ...now, [kind]: toggle(now[kind], id) }));
    setStatus('');
  };
  const save = async () => {
    setStatus('Guardando…');
    try {
      const saved = await savePlan({ id: editing?.id, dia: Number(dia), ...picks });
      onChange([...plans.filter((p) => p.id !== saved.id), saved]);
      setEditing(saved);
      setStatus(`Guardado. Sale en Conversación el día ${dia}.`);
    } catch (err) {
      console.error('Error saving the day:', err);
      setStatus('No se guardó. Inténtalo otra vez.');
    }
  };
  const remove = async (plan) => {
    if (!window.confirm(`¿Quitar el oral del día ${plan.dias?.[0]}? Las grabaciones no se borran.`)) return;
    try {
      await deletePlan(plan.id);
      onChange(plans.filter((p) => p.id !== plan.id));
      if (editing?.id === plan.id) open(null);
    } catch (err) {
      console.error('Error removing the day:', err);
      window.alert('No se quitó. Inténtalo otra vez.');
    }
  };

  return (
    <>
      {sorted.length > 0 && (
        <ul className="m-0! mb-4! list-none! divide-y divide-slate-200 rounded-xl border border-slate-300 bg-white px-4! py-1!">
          {sorted.map((p) => {
            const { fotos: f, pasajes: t } = planPicks(p);
            const d = p.dias?.[0];
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-3 py-2">
                <span className="min-w-0 flex-1 basis-56">
                  <Link to={`/oral?plan=${p.id}`} className="font-bold text-teal-800 underline underline-offset-4">Día {d}</Link>
                  {dateOf(d) && `, ${longDate(dateOf(d))}`}: {[f.length && count(f.length, 'foto', 'fotos'), t.length && count(t.length, 'pasaje', 'pasajes')].filter(Boolean).join(' y ')}
                </span>
                <button type="button" onClick={() => open(p)} className={PLAIN}>Cambiar</button>
                <button type="button" onClick={() => remove(p)} className={PLAIN}>Quitar</button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="rounded-xl border border-slate-300 bg-slate-50 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="max-w-full font-bold">
            Día{' '}
            <select value={dia} onChange={(e) => { setDia(e.target.value); setStatus(''); }} className="ml-1 min-h-11 max-w-[calc(100%-3rem)] rounded-lg border border-slate-400 bg-white px-3 font-normal">
              <option value="">Elige un día</option>
              {options.map((c) => <option key={c.fecha} value={String(c.dia)}>Día {c.dia}: {longDate(c.fecha)}{planOf(c.dia) ? ' (ya tiene)' : ''}</option>)}
            </select>
          </label>
          {(editing || total > 0) && <button type="button" onClick={() => open(null)} className={PLAIN}>{editing ? 'Planear otro día' : 'Empezar de nuevo'}</button>}
        </div>
        {other && <p className="mt-3! font-bold text-amber-900">El día {dia} ya tiene un oral. <button type="button" onClick={() => open(other)} className="cursor-pointer font-bold underline underline-offset-4">Cambiar ese</button></p>}

        <div className="mt-4 flex flex-wrap gap-2">
          {[...TEMA_IDS.map((t) => [t, temas[t]?.nombre, fotos.filter((f) => f.tema === t && picks.fotos.includes(f.id)).length]), ...Object.entries(OBRAS).map(([o, name]) => [o, name, pasajes.filter((p) => p.obra === o && picks.pasajes.includes(p.id)).length])].map(([g, name, n]) => (
            <button key={g} type="button" aria-pressed={g === group} onClick={() => setGroup(g)} className={`min-h-11 rounded-lg px-3 py-2 font-bold ${g === group ? 'bg-slate-900 text-white' : 'border border-slate-400 bg-white hover:bg-slate-100'}`}>{name}{n > 0 && ` (${n})`}</button>
          ))}
        </div>
        <div className="mt-3 max-h-[32rem] overflow-y-auto rounded-lg border border-slate-300 bg-white p-3">
          {OBRAS[group] ? (
            <ul className="m-0! grid list-none! gap-3 p-0! sm:grid-cols-2">
              {pasajes.filter((p) => p.obra === group).map((p) => {
                const on = picks.pasajes.includes(p.id);
                return (
                  <li key={p.id}>
                    <label className={`${pickStyle(on)} h-full p-3! ${on ? '[&_span]:text-white!' : ''}`}>
                      <input type="checkbox" checked={on} onChange={() => pick('pasajes', p.id)} className="float-right ml-3 h-6 w-6 accent-teal-700" />
                      <PasajeCover pasaje={p} />
                    </label>
                  </li>
                );
              })}
            </ul>
          ) : (
            <ul className="m-0! grid list-none! grid-cols-2 gap-3 p-0! sm:grid-cols-4">
              {fotos.filter((f) => f.tema === group).map((f) => {
                const on = picks.fotos.includes(f.id);
                return (
                  <li key={f.id}>
                    <label className={pickStyle(on)}>
                      <Foto small foto={f} className="aspect-3/2 w-full rounded-md object-cover" />
                      <input type="checkbox" checked={on} onChange={() => pick('fotos', f.id)} aria-label={f.titulo || f.descripcion} className="absolute top-2 right-2 h-6 w-6 accent-teal-700" />
                      {f.titulo && <span className="block truncate px-1 pt-1 text-sm">{f.titulo}</span>}
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {total > 0 && (
          <div className="mt-4">
            <p className="m-0! font-bold">Elegiste {[picks.fotos.length && count(picks.fotos.length, 'foto', 'fotos'), picks.pasajes.length && count(picks.pasajes.length, 'pasaje', 'pasajes')].filter(Boolean).join(' y ')}. Toca para quitar.</p>
            <ul className="m-0! mt-2! flex list-none! flex-wrap gap-2 p-0!">
              {picks.fotos.map((id) => fotos.find((f) => f.id === id)).filter(Boolean).map((f) => (
                <li key={f.id}><button type="button" aria-label={`Quitar: ${f.titulo || f.descripcion}`} onClick={() => pick('fotos', f.id)} className="block cursor-pointer rounded-md hover:opacity-70"><Foto small foto={f} className="h-16 w-24 rounded-md object-cover" /></button></li>
              ))}
              {picks.pasajes.map((id) => pasajes.find((p) => p.id === id)).filter(Boolean).map((p) => (
                <li key={p.id}><button type="button" aria-label={`Quitar: ${OBRAS[p.obra]}, práctica ${p.n}`} onClick={() => pick('pasajes', p.id)} className="h-16 cursor-pointer rounded-md border border-slate-400 bg-white px-3 text-sm font-bold hover:bg-slate-100">{OBRAS[p.obra]} {p.n}</button></li>
              ))}
            </ul>
            {!picks.fotos.length && <p className="mt-3! mb-0! font-bold text-amber-900">Los pasajes solo los ve Nivel Superior. Agrega una foto para los de Nivel Medio.</p>}
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <button type="button" onClick={save} disabled={!dia || !total || Boolean(other) || status === 'Guardando…'} className="min-h-11 rounded-lg bg-teal-800 px-5 py-2 font-black text-white hover:bg-teal-900 disabled:bg-slate-300 disabled:text-slate-700">Guardar el día</button>
          <span role="status" className="font-bold">{status}</span>
        </div>
      </div>
    </>
  );
}
