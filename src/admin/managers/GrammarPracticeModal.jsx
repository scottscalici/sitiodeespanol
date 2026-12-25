import { useEffect, useMemo, useState } from 'react';
import { getCachedCollection } from '../../utils/firestoreCache';
import { fold } from '../../utils/grammarPages';

const COURSES = [['s2', 'Español 2'], ['s4', 'Español 4']];
const keyOf = (p) => `${p.type}|${p.course}|${p.id}`;

// Which practice circles and Learning Paths a grammar note offers at the bottom, for
// each course. The name shown on the button can be changed here; it doesn't rename
// the circle.
export default function GrammarPracticeModal({ note, links, onClose, onSave }) {
  const [rows, setRows] = useState(links);
  const [course, setCourse] = useState('s2');
  const [search, setSearch] = useState('');
  const [options, setOptions] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([getCachedCollection('practice_pods'), getCachedCollection('learning_paths')])
      .then(([pods, paths]) => {
        const circles = pods
          .filter((d) => d.mode !== 'speaking')
          .flatMap((d) => (d.pods || []).map((pod) => ({ type: 'circulo', course: d.course, id: `${d.path_id}__${pod.id}`, label: (pod.title || '').trim(), from: d.title || d.path_id })));
        // A path can be assigned to either course, whichever one it was made for.
        const rutas = paths.flatMap((d) => COURSES.map(([c]) => ({ type: 'ruta', course: c, id: d.id, label: (d.title || d.id).trim(), from: 'Ruta' })));
        setOptions([...rutas, ...circles]);
      })
      .catch((err) => {
        console.error('Error loading circles and paths:', err);
        setError('No se pudieron cargar los círculos y las rutas.');
        setOptions([]);
      });
  }, []);

  const found = useMemo(() => {
    const words = fold(search).split(/\s+/).filter(Boolean);
    if (!words.length || !options) return [];
    const taken = new Set(rows.map(keyOf));
    return options.filter((o) => (o.course === course || o.course === 'all') && !taken.has(keyOf({ ...o, course })) && words.every((w) => fold(`${o.label} ${o.from} ${o.id}`).includes(w))).slice(0, 12);
  }, [search, options, rows, course]);

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      await onSave(rows.map((r) => ({ ...r, label: r.label.trim() || 'Practicar' })));
      onClose();
    } catch (err) {
      console.error('Error saving the practice links:', err);
      setError('No se pudo guardar. Intenta de nuevo.');
      setSaving(false);
    }
  };

  const mine = rows.filter((r) => r.course === course);
  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={saving ? undefined : onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[85vh] overflow-y-auto text-left">
        <div className="sticky top-0 bg-white border-b border-slate-200 p-5 flex justify-between items-center">
          <h2 className="text-lg font-black text-slate-800">Práctica: {note.title || note.id}</h2>
          <button onClick={onClose} disabled={saving} aria-label="Cerrar" className="text-slate-500 hover:text-slate-700 text-xl px-2 disabled:opacity-30">✕</button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex gap-2">
            {COURSES.map(([id, name]) => (
              <button key={id} type="button" onClick={() => setCourse(id)} className={`px-4 py-2 rounded-lg text-sm font-bold ${course === id ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
                {name} ({rows.filter((r) => r.course === id).length})
              </button>
            ))}
          </div>
          {mine.map((r) => (
            <div key={keyOf(r)} className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg p-2">
              <span className="shrink-0 w-16 text-xs font-bold text-slate-600">{r.type === 'ruta' ? 'Ruta' : 'Círculo'}</span>
              <input
                type="text"
                aria-label="Nombre del botón"
                value={r.label}
                onChange={(e) => setRows((prev) => prev.map((x) => (keyOf(x) === keyOf(r) ? { ...x, label: e.target.value } : x)))}
                className="flex-1 min-w-0 border border-slate-300 rounded-md p-2 text-sm"
              />
              <button type="button" aria-label={`Quitar ${r.label}`} onClick={() => setRows((prev) => prev.filter((x) => keyOf(x) !== keyOf(r)))} className="shrink-0 text-slate-500 hover:text-rose-600 px-2">✕</button>
            </div>
          ))}
          {mine.length === 0 && <p className="text-sm text-slate-600">Esta nota no ofrece práctica en este curso.</p>}

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={options ? 'Buscar un círculo o una ruta para agregar...' : 'Cargando...'}
            disabled={!options}
            className="w-full border border-slate-300 rounded-md p-2 text-sm"
          />
          {found.map((o) => (
            <button key={keyOf(o)} type="button" onClick={() => setRows((prev) => [...prev, { type: o.type, course, id: o.id, label: o.label }])} className="block w-full rounded-lg border border-slate-200 px-3 py-2 text-left text-sm hover:bg-indigo-50">
              <span className="font-bold text-slate-800">+ {o.label}</span> <span className="text-slate-600">· {o.from}</span>
            </button>
          ))}
          {options && search.trim() && found.length === 0 && <p className="text-sm text-slate-600">No se encontró nada.</p>}
          <p className="text-xs text-slate-600">Una ruta solo le aparece al estudiante cuando ya está asignada en Tareas.</p>
        </div>

        <div className="sticky bottom-0 bg-white border-t border-slate-200 p-4 flex items-center justify-end gap-3">
          {error && <p className="text-xs text-rose-600 font-bold mr-auto">{error}</p>}
          <button onClick={onClose} disabled={saving} className="px-5 py-2.5 text-slate-600 font-bold text-sm disabled:opacity-50">Cancelar</button>
          <button onClick={save} disabled={saving} className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg text-sm disabled:opacity-50">{saving ? 'Guardando...' : 'Guardar'}</button>
        </div>
      </div>
    </div>
  );
}
