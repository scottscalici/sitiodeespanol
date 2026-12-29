import { useState } from 'react';
import { EXEMPT } from '../../../utils/notas';
import { saveNotes } from '../../../utils/notasData';
import { longDate } from '../../../utils/examFlights';

const button = 'min-h-11 cursor-pointer rounded-lg px-4 py-2 font-bold disabled:cursor-default disabled:opacity-50';
const plainButton = `${button} bg-slate-700 text-white hover:bg-slate-600`;
const valid = (value) => value === EXEMPT || (String(value).trim() !== '' && Number(value) >= 0 && Number(value) <= 100);
const toGrade = (value) => (value === EXEMPT ? EXEMPT : Number(value));

// One song's grades for the class. Everybody starts with a 100, so only the exceptions are
// touched and saved.
export default function NotasDeCancion({ song, students, notes, onSaved, onClose }) {
  const [values, setValues] = useState(() => Object.fromEntries(students.map((s) => [s.id, song.grades.get(s.id)])));
  const [state, setState] = useState('idle'); // idle | saving | failed
  const setAll = (value) => setValues(Object.fromEntries(students.map((s) => [s.id, value])));
  const ready = students.every((s) => valid(values[s.id]));
  const changed = ready ? students.filter((s) => toGrade(values[s.id]) !== song.grades.get(s.id)) : [];

  const save = async () => {
    setState('saving');
    try {
      const courses = [...new Set(changed.map((s) => s.course))];
      onSaved(await saveNotes(notes, courses.map((course) => ({
        course,
        category: 'practico',
        title: song.title,
        max: 100,
        date: song.fecha,
        source: 'musica',
        songId: song.id,
        scores: Object.fromEntries(changed.filter((s) => s.course === course).map((s) => [s.id, toGrade(values[s.id])])),
      }))));
    } catch (error) {
      console.error('Error saving the song grades:', error);
      setState('failed');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-4 backdrop-blur-sm" onClick={onClose}>
      <div role="dialog" aria-label={`Notas de ${song.title}`} onClick={(e) => e.stopPropagation()} className="flex max-h-[88vh] w-full max-w-xl flex-col rounded-2xl border border-slate-700 bg-slate-800 text-left shadow-2xl">
        <div className="border-b border-slate-700 p-6 pb-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="m-0! text-lg! font-black! text-white!">{song.title}</h3>
              <p className="m-0! text-sm text-slate-300">Español Práctico, {longDate(song.fecha)}. Todos empiezan con 100: cambia solo las excepciones.</p>
            </div>
            <button type="button" onClick={onClose} aria-label="Cerrar" className="cursor-pointer p-2 text-2xl font-bold leading-none text-slate-300 hover:text-white">×</button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => setAll(100)} className={plainButton}>100 para todos</button>
            <button type="button" onClick={() => setAll(EXEMPT)} className={plainButton}>No la escuchamos: exentos</button>
          </div>
        </div>
        <ul className="m-0! min-h-0 flex-1 list-none! overflow-y-auto px-6! py-2!">
          {students.map((s) => {
            const exempt = values[s.id] === EXEMPT;
            return (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-slate-700/60 py-2">
                <span className="font-bold text-white">{s.name}</span>
                <span className="flex items-center gap-4">
                  <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-slate-200">
                    <input type="checkbox" checked={exempt} onChange={() => setValues({ ...values, [s.id]: exempt ? 100 : EXEMPT })} className="h-5 w-5" />
                    Exento
                  </label>
                  <input
                    type="number" min="0" max="100" inputMode="decimal" aria-label={`Nota de ${s.name}`}
                    value={exempt ? '' : values[s.id]} disabled={exempt}
                    onChange={(e) => setValues({ ...values, [s.id]: e.target.value })}
                    className={`h-11 w-20 rounded-lg border bg-slate-900 px-3 text-right font-bold text-white disabled:opacity-40 ${valid(values[s.id]) ? 'border-slate-600' : 'border-rose-400'}`}
                  />
                </span>
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-700 p-4">
          {!ready && <p className="m-0! mr-auto! text-sm text-rose-300">Cada nota va de 0 a 100.</p>}
          {state === 'failed' && <p role="alert" className="m-0! mr-auto! text-sm text-rose-300">No se guardó. Revisa tu conexión y toca Guardar otra vez.</p>}
          <button type="button" onClick={save} disabled={!changed.length || state === 'saving'} className={`${button} bg-emerald-700 text-white hover:bg-emerald-600`}>
            {state === 'saving' ? 'Guardando…' : changed.length ? `Guardar (${changed.length})` : 'Guardar'}
          </button>
        </div>
      </div>
    </div>
  );
}
