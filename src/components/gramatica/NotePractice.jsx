import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import useClassDays from '../../hooks/useClassDays';
import { getCachedDoc } from '../../utils/firestoreCache';
import { getAssignedDominioTasks } from '../../utils/learningPathProgress';

// Where to practice what a note explains: the circles and Learning Paths the teacher
// chose for it (config/grammar_practice, edited in Grammar Notes Manager). A path
// only opens once it's been assigned, so until then it isn't offered.
export default function NotePractice({ noteId }) {
  const { course, days } = useClassDays();
  const [chosen, setChosen] = useState([]);
  const [tasks, setTasks] = useState([]);

  useEffect(() => {
    Promise.all([getCachedDoc('config', 'grammar_practice'), getCachedDoc('curriculum_tracks', 'tareas_master')])
      .then(([practice, all]) => {
        setChosen(practice?.[noteId] || []);
        setTasks(all?.[course] || []);
      })
      .catch((err) => console.error('Error loading the practice for this note:', err));
  }, [noteId, course]);

  const lastDia = [...days.keys()].at(-1) || 0;
  const assigned = new Set(getAssignedDominioTasks(tasks, lastDia).map((t) => t.path_id));
  const links = chosen
    .filter((p) => p.course === course && (p.type === 'circulo' || assigned.has(p.id)))
    .map((p) => ({
      ...p,
      to: p.type === 'circulo'
        ? `/practice-hub?circulo=${encodeURIComponent(p.id)}&course=${course}`
        : `/student-learning-path/${lastDia}?course=${course}&path=${encodeURIComponent(p.id)}`,
    }));
  if (!links.length) return null;

  return (
    <section className="relative mt-10 border-t border-slate-200 pt-6">
      <h2 className="text-lg! font-black! text-slate-800! m-0!">Practica este tema</h2>
      <ul className="m-0! mt-3! p-0! flex list-none flex-wrap gap-3">
        {links.map((p) => (
          <li key={`${p.type}${p.id}`}>
            <Link to={p.to} className="block rounded-xl bg-emerald-700 px-4 py-3 font-bold text-white transition-colors hover:bg-emerald-800">
              {p.type === 'ruta' ? 'Ruta: ' : ''}{p.label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
