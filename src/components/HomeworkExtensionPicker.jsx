import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { meetsOn } from '../utils/classQuizzes';
import { extendableTasks, extendedDia, extendHomework } from '../utils/homeworkExtension';
import { formatDueDate } from '../utils/formatDueDate';

// Where a student spends an Extensión de Tarea: pick the homework, confirm, done.
export default function HomeworkExtensionPicker({ token }) {
  const { currentUser, userData, refreshUserData } = useAuth();
  // An admin has no class: use the one being viewed on the Dashboard.
  const viewing = userData?.role === 'admin' ? sessionStorage.getItem('adminViewCourse') || 's4' : 's2';
  const course = userData?.course || viewing;
  const [homework, setHomework] = useState(null); // { tasks, liveDia, fechaByDia }
  const [chosen, setChosen] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      getDoc(doc(db, 'curriculum_tracks', 'tareas_master')),
      getDoc(doc(db, 'config', 'academic_year_2026_2027')),
    ])
      .then(([tareas, year]) => {
        const days = (year.data()?.map || []).filter((d) => d.dia != null && d.fecha);
        const ciclo = /[AB]$/i.exec(userData?.section || '')?.[0].toUpperCase();
        const mine = days.filter((d) => !d.ciclo || !ciclo || d.ciclo === ciclo).filter((d) => meetsOn(d, userData?.section));
        const today = new Date().toLocaleDateString('en-CA');
        const past = mine.filter((d) => d.fecha <= today).sort((a, b) => b.fecha.localeCompare(a.fecha));
        setHomework({
          tasks: tareas.data()?.[course] || [],
          liveDia: Number(past[0]?.dia) || 1,
          fechaByDia: Object.fromEntries(mine.map((d) => [Number(d.dia), d.fecha])),
        });
      })
      .catch((err) => {
        console.error('Error loading homework:', err);
        setError('No se pudieron cargar tus tareas. Intenta otra vez.');
      });
  }, [course, userData?.section]);

  const use = async () => {
    setSaving(true);
    setError('');
    try {
      await extendHomework(currentUser.uid, token, course, chosen);
      await refreshUserData();
      setChosen(null);
    } catch (err) {
      console.error('Error extending homework:', err);
      setError('No se pudo guardar. Intenta otra vez.');
    }
    setSaving(false);
  };

  if (error && !homework) return <p className="text-sm text-rose-300">{error}</p>;
  if (!homework) return <p className="text-sm text-slate-400">Cargando tus tareas...</p>;

  const options = extendableTasks(homework.tasks, userData?.homeworkExtensions, course, homework.liveDia, homework.fechaByDia);
  const date = (dia) => formatDueDate(dia, homework.fechaByDia);
  if (!options.length) {
    return (
      <p className="text-sm text-slate-300">
        Ahora no tienes ninguna tarea que puedas extender. Guárdala: se usa antes de que venza la tarea.
      </p>
    );
  }
  return (
    <div className="space-y-2">
      <p className="text-sm text-slate-300">Elige una tarea para tener un día de clase más, sin perder puntos.</p>
      {options.map((task) => (
        <div key={task.id} className="flex flex-wrap items-center gap-2 bg-slate-900 border border-white/10 rounded-xl px-3 py-2">
          <div className="flex-1 min-w-40">
            <p className="text-sm font-bold text-white">{task.titulo}</p>
            <p className="text-xs text-slate-400">
              {chosen?.id === task.id ? `Nueva fecha: ${date(extendedDia(task.day_due))}` : `Vence: ${date(task.day_due)}`}
            </p>
          </div>
          {chosen?.id === task.id ? (
            <>
              <button type="button" disabled={saving} onClick={() => setChosen(null)} className="text-xs font-bold text-slate-300 px-3 py-2">
                Cancelar
              </button>
              <button type="button" disabled={saving} onClick={use} className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-black uppercase text-xs tracking-widest px-4 py-2 rounded-xl">
                {saving ? '...' : 'Confirmar'}
              </button>
            </>
          ) : (
            <button type="button" disabled={saving} onClick={() => setChosen(task)} className="bg-sky-600 hover:bg-sky-500 text-white font-black uppercase text-xs tracking-widest px-4 py-2 rounded-xl">
              +1 clase
            </button>
          )}
        </div>
      ))}
      {error && <p className="text-sm text-rose-300">{error}</p>}
    </div>
  );
}
