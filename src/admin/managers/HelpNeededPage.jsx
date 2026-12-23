import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { getCachedCollection, getCachedDoc } from '../../utils/firestoreCache';
import { fetchUnitProgressMeta } from '../../utils/learningPathProgress';
import { buildHelpReport } from '../../utils/classHelp';

const FLAG_STYLE = {
  away: 'bg-amber-100 text-amber-900',
  exam: 'bg-rose-100 text-rose-900',
  path: 'bg-sky-100 text-sky-900',
  warmup: 'bg-orange-100 text-orange-900',
};
const FIRST_WORDS = 12;

const nameOf = (student) => `${student.firstName || ''} ${student.lastName || ''}`.trim();

const loadAll = async () => {
  const [users, calentamientos, attempts, tareas, year] = await Promise.all([
    getCachedCollection('users', { force: true }),
    getCachedCollection('calentamientos'),
    getCachedCollection('reassessment_attempts', { force: true }),
    getDoc(doc(db, 'curriculum_tracks', 'tareas_master')),
    getCachedDoc('config', 'academic_year_2026_2027'),
  ]);
  const students = users.filter((u) => u.role === 'student' && u.section && !u.independent).map((u) => ({ ...u, uid: u.uid || u.id }));
  const tasks = Object.fromEntries(
    Object.entries(tareas.data() || {}).filter(([, list]) => Array.isArray(list)).map(([course, list]) => [course, list.filter((t) => t.tipo === 'Dominio' && t.path_id)])
  );
  const pathIds = [...new Set(Object.values(tasks).flat().map((t) => t.path_id))];
  const metas = Object.fromEntries(await Promise.all(pathIds.map(async (id) => [id, await fetchUnitProgressMeta(id)])));
  return { students, calentamientos, attempts, tasks, metas, calendar: year?.map || [] };
};

function WordList({ title, words, nameByUid, empty }) {
  const [all, setAll] = useState(false);
  const shown = all ? words : words.slice(0, FIRST_WORDS);
  return (
    <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
      <h2 className="text-lg font-black text-slate-800 mb-3!">{title}</h2>
      {words.length === 0 && <p className="text-sm text-slate-500">{empty}</p>}
      <div className="divide-y divide-slate-100">
        {shown.map((word) => (
          <details key={word.key} className="py-2">
            <summary className="flex items-baseline gap-2 text-sm text-slate-700 cursor-pointer">
              <span className="min-w-0 flex-1">
                <b className="text-slate-900">{word.w}</b>
                {(word.t || word.en) && <span className="text-slate-500"> · {word.t || word.en}</span>}
              </span>
              <span className="font-black text-rose-700 whitespace-nowrap">{word.uids.size} estudiantes</span>
            </summary>
            <p className="text-xs text-slate-600 mt-1">{[...word.uids].map((uid) => nameByUid[uid]).join(', ')}</p>
          </details>
        ))}
      </div>
      {words.length > FIRST_WORDS && (
        <button type="button" onClick={() => setAll(!all)} className="mt-3 text-sm font-bold text-indigo-700 underline">
          {all ? 'Ver menos' : `Ver las ${words.length}`}
        </button>
      )}
    </section>
  );
}

export default function HelpNeededPage() {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState(null);

  useEffect(() => {
    loadAll().then(setData, (err) => {
      console.error('Error loading the help report:', err);
      setFailed(true);
    });
  }, []);

  // A section with one or two students is a leftover, not a class.
  const sections = useMemo(() => {
    const counts = {};
    data?.students.forEach((s) => (counts[s.section] = (counts[s.section] || 0) + 1));
    return Object.keys(counts).filter((s) => counts[s] > 2).sort();
  }, [data]);
  const section = picked || sections[0];

  const report = useMemo(() => {
    if (!data || !section) return null;
    const students = data.students.filter((s) => s.section === section);
    return { ...buildHelpReport({ ...data, students, section, tasks: data.tasks[students[0].course] || [] }), total: students.length };
  }, [data, section]);
  const nameByUid = useMemo(() => Object.fromEntries((data?.students || []).map((s) => [s.uid, nameOf(s)])), [data]);

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-8 text-left">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <Link to="/admin-daily-plan-hub" className="text-sm font-bold text-slate-600 hover:text-slate-900">← Panel</Link>
          <h1 className="text-3xl! font-black text-slate-800 mt-2! mb-1!">Quién necesita ayuda</h1>
          <p className="text-sm text-slate-600">Los últimos 30 días. Muestra nombres: no la abras en el proyector.</p>
        </div>

        {failed && <p className="font-bold text-rose-700">No se pudo cargar. Revisa tu conexión y vuelve a abrir la página.</p>}
        {!data && !failed && <p className="font-bold text-slate-500 animate-pulse">Cargando...</p>}

        {report && (
          <>
            <div className="flex flex-wrap gap-2">
              {sections.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={s === section}
                  onClick={() => setPicked(s)}
                  className={`px-5 py-2 rounded-full font-black text-sm border ${s === section ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-700 border-slate-300 hover:border-slate-500'}`}
                >
                  {s}
                </button>
              ))}
            </div>

            <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
              <h2 className="text-lg font-black text-slate-800 mb-1!">Estudiantes</h2>
              <p className="text-sm text-slate-600 mb-3">
                {report.flagged.length} de {report.total} con algo que revisar; primero quienes tienen más.
              </p>
              <div className="divide-y divide-slate-100">
                {report.flagged.map(({ student, flags }) => (
                  <div key={student.uid} className="py-3 sm:flex gap-4">
                    <p className="font-bold text-slate-900 sm:w-52 shrink-0">{nameOf(student)}</p>
                    <ul className="flex flex-wrap gap-1.5 list-none p-0 m-0 mt-1 sm:mt-0">
                      {flags.map((flag, i) => (
                        <li key={i} className={`text-xs font-bold rounded-md px-2 py-1 ${FLAG_STYLE[flag.kind]}`}>
                          {flag.text}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>

            <div className="grid md:grid-cols-2 gap-6 items-start">
              <WordList key={`v${section}`} title="Vocabulario que más fallan" words={report.vocab} nameByUid={nameByUid} empty="Todavía no hay palabras falladas por dos o más estudiantes." />
              <WordList key={`c${section}`} title="Verbos que más fallan" words={report.verbs} nameByUid={nameByUid} empty="Todavía no hay verbos fallados por dos o más estudiantes." />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
