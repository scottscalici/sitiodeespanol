import { useState } from 'react';

const FIELD = 'w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 font-bold text-white';
const LABEL = 'mb-1 block text-sm font-bold text-slate-200';

// One student's exception for one lesson's práctica. onSave gets the exception, or null to
// go back to the normal rules.
export default function LessonExceptionModal({ name, title, override, onSave, onClose }) {
  const [percent, setPercent] = useState(String(override?.forceCreditPercent ?? ''));
  const [days, setDays] = useState(String(override?.extendDays ?? ''));
  const [waive, setWaive] = useState(!!override?.waivePenalty);
  const [excused, setExcused] = useState(!!override?.excused);
  const [state, setState] = useState('');

  const save = async (patch) => {
    setState('Guardando…');
    try {
      await onSave(patch);
      onClose();
    } catch (err) {
      console.error('Error saving the exception:', err);
      setState('No se pudo guardar. Inténtalo otra vez.');
    }
  };
  const submit = (e) => {
    e.preventDefault();
    const patch = {
      ...(percent.trim() !== '' && { forceCreditPercent: Math.max(0, Math.min(100, Number(percent) || 0)) }),
      ...(Number(days) > 0 && { extendDays: Number(days) }),
      ...(waive && { waivePenalty: true }),
      ...(excused && { excused: true }),
    };
    save(Object.keys(patch).length ? patch : null);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/80 p-4 backdrop-blur-sm">
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-label={`Excepción: ${title}`} className="w-full max-w-md space-y-4 rounded-2xl border border-slate-700 bg-slate-800 p-6 text-left shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="m-0! text-lg! font-black! text-white!">{title}</h3>
            <p className="m-0! text-slate-300">{name}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="cursor-pointer px-2 text-3xl font-bold leading-none text-slate-300 hover:text-white">×</button>
        </div>
        <label className="block"><span className={LABEL}>Nota a mano (%). Vacío = la que gane en el sitio.</span><input type="number" min="0" max="100" value={percent} onChange={(e) => setPercent(e.target.value)} className={FIELD} /></label>
        <label className="block"><span className={LABEL}>Días extra para entregarla</span><input type="number" min="0" value={days} onChange={(e) => setDays(e.target.value)} className={FIELD} /></label>
        <label className="flex items-center gap-2 font-bold text-slate-200"><input type="checkbox" checked={waive} onChange={(e) => setWaive(e.target.checked)} className="h-5 w-5" />Lo que haga tarde vale completo</label>
        <label className="flex items-center gap-2 font-bold text-slate-200"><input type="checkbox" checked={excused} onChange={(e) => setExcused(e.target.checked)} className="h-5 w-5" />Exento: no cuenta para la nota</label>
        <p aria-live="polite" className="m-0! font-bold text-amber-300 empty:hidden">{state}</p>
        <div className="flex flex-wrap gap-3">
          <button type="submit" className="cursor-pointer rounded-lg bg-teal-700 px-5 py-3 font-bold text-white hover:bg-teal-600">Guardar</button>
          {override && <button type="button" onClick={() => save(null)} className="cursor-pointer rounded-lg border border-slate-500 px-5 py-3 font-bold text-slate-200 hover:bg-slate-700">Quitar la excepción</button>}
        </div>
      </form>
    </div>
  );
}
