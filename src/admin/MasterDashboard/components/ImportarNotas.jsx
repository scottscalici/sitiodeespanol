import { useEffect, useMemo, useState } from 'react';
import { EXAM_POINTS, EXEMPT, LIVE_CATEGORIES, MISSING, QUIZ_POINTS, averagePercent, cellPercent, decodeFile, isBlank, looksLikeExam, matchKey, nameKey, readGradeFile, studentFinder } from '../../../utils/notas';
import { deleteNote, fetchNotaVisible, noteId, saveNotes, setNotaVisible } from '../../../utils/notasData';

const SOURCE = { vhl: 'VHL', kwl: 'KWL', schoology: 'Schoology' };
const CATEGORY = { practica: 'Práctica', evaluaciones: 'Evaluaciones', practico: 'Español Práctico' };
const BOOST = 10;
const field = 'rounded-lg border border-slate-600 bg-slate-900 p-2 text-sm text-white [color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-sky-500';
const button = 'rounded-lg px-4 py-2.5 text-sm font-bold disabled:opacity-50';
const nameOf = (s) => `${s.firstName || ''} ${s.lastName || ''}`.trim() || s.email;
const show = (p) => (p === null ? '—' : p === EXEMPT ? 'Exento' : p === MISSING ? 'Falta' : `${p}%`);

// The grades a file can give, already filled in so most files only need a look.
const draftFor = (file, today) => {
  const base = { use: true, category: 'practica', max: QUIZ_POINTS, date: today, boost: false };
  if (file.source === 'vhl') {
    const exam = file.columns.find((c) => looksLikeExam(c.header));
    const lesson = file.columns.map((c) => c.header.match(/lecci[oó]n (\d+)/i)?.[1]).find(Boolean);
    const of = lesson ? ` de lección ${lesson}` : '';
    return [
      { ...base, key: 'practica', title: `Práctica${of}`, boost: true, average: false, picks: file.columns.filter((c) => c !== exam).map((c) => c.index) },
      { ...base, key: 'examen', use: Boolean(exam), title: `Examen${of}`, category: 'evaluaciones', max: EXAM_POINTS, index: exam?.index ?? file.columns.at(-1)?.index },
    ];
  }
  return file.columns
    .filter((c) => !c.empty && !LIVE_CATEGORIES.includes(c.category))
    .map((c) => ({ ...base, key: String(c.index), index: c.index, title: c.title, ...(file.source === 'schoology' ? { category: c.category, max: c.max, date: c.date } : {}) }));
};

const percentOf = (file, grade, row) => {
  const options = { source: file.source, max: grade.max, boost: grade.boost ? BOOST : 0 };
  if (grade.average) return averagePercent(grade.picks.map((i) => row.cells[i]), options);
  const cell = row.cells[grade.index ?? file.lessonGrade];
  // Speaking work wasn't given to everybody, so a blank there says nothing.
  return cellPercent(cell, options) ?? (grade.category !== 'practico' && isBlank(cell) ? MISSING : null);
};

const GradeRow = ({ grade, file, onChange }) => {
  const set = (patch) => onChange({ ...grade, ...patch });
  const fromBook = file.source !== 'schoology';
  return (
    <li className={`rounded-xl border border-slate-700 bg-slate-900/50 p-3 ${grade.use ? '' : 'opacity-60'}`}>
      <div className="flex flex-wrap items-center gap-2">
        <input type="checkbox" checked={grade.use} onChange={(e) => set({ use: e.target.checked })} aria-label={`Importar ${grade.title}`} className="h-5 w-5" />
        <input value={grade.title} onChange={(e) => set({ title: e.target.value })} aria-label="Título" className={`${field} min-w-[14rem] flex-1 font-bold`} />
        <select value={grade.category} onChange={(e) => set({ category: e.target.value })} aria-label="Categoría" className={field}>
          {Object.entries(CATEGORY).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select>
        <input type="date" value={grade.date} onChange={(e) => set({ date: e.target.value })} aria-label="Fecha" className={field} />
        {fromBook ? (
          <label className="flex items-center gap-1.5 text-sm text-slate-300">
            <input type="number" min="1" value={grade.max} onChange={(e) => set({ max: Number(e.target.value) || 0 })} className={`${field} w-20`} /> puntos
          </label>
        ) : <span className="text-sm text-slate-300">{grade.max} puntos</span>}
      </div>
      {fromBook && grade.use && (
        <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 pl-7 text-sm text-slate-300">
          <label className="flex items-center gap-2"><input type="checkbox" checked={grade.boost} onChange={(e) => set({ boost: e.target.checked })} /> Sumar {BOOST} (máximo 100)</label>
          {grade.key === 'examen' && (
            <label className="flex items-center gap-2">Columna
              <select value={grade.index} onChange={(e) => set({ index: Number(e.target.value) })} className={field}>
                {file.columns.map((c) => <option key={c.index} value={c.index}>{c.header}</option>)}
              </select>
            </label>
          )}
          {grade.picks && (
            <label className="flex items-center gap-2">Nota
              <select value={grade.average ? 'average' : 'lesson'} onChange={(e) => set({ average: e.target.value === 'average' })} className={field}>
                <option value="lesson">La de VHL (Lesson Grade)</option>
                <option value="average">El promedio de las que elija</option>
              </select>
            </label>
          )}
          {grade.picks && grade.average && file.columns.map((c) => (
            <label key={c.index} className="flex items-center gap-1.5">
              <input type="checkbox" checked={grade.picks.includes(c.index)} onChange={(e) => set({ picks: e.target.checked ? [...grade.picks, c.index] : grade.picks.filter((i) => i !== c.index) })} /> {c.header}
            </label>
          ))}
        </div>
      )}
    </li>
  );
};

// Bring in the grades that aren't on the site: VHL, KWL, and what's already in Schoology.
export default function ImportarNotas({ students, notes, names, onSaved }) {
  // A song's note is changed from its own column, not here.
  const imported = notes.filter((n) => !n.songId);
  const today = new Date().toLocaleDateString('en-CA');
  const [visible, setVisible] = useState(null);
  const [file, setFile] = useState(null);
  const [grades, setGrades] = useState([]);
  const [byHand, setByHand] = useState({}); // nameKey -> uid
  const [message, setMessage] = useState(null); // { ok, text }
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    fetchNotaVisible().then(setVisible).catch((err) => console.error('Error loading the switch:', err));
  }, []);

  const byUid = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const matched = useMemo(() => {
    if (!file) return [];
    const find = studentFinder(students, { ...names, ...byHand });
    return file.rows.map((row) => ({ row, key: nameKey(row.first, row.last), uid: find(row) }));
  }, [file, students, names, byHand]);
  const found = matched.filter((m) => m.uid);
  const lost = matched.filter((m) => !m.uid || byHand[m.key]);
  const taken = new Set(found.map((m) => m.uid));
  // Two rows for one person would keep only the last one's grades.
  const twice = found.filter((m, i) => found.findIndex((o) => o.uid === m.uid) !== i);
  const using = grades.filter((g) => g.use && g.title.trim());

  const incoming = file
    ? using.flatMap((g) => {
        const byCourse = {};
        found.forEach(({ row, uid }) => {
          const percent = percentOf(file, g, row);
          if (percent !== null) (byCourse[byUid.get(uid).course] ||= {})[uid] = percent;
        });
        return Object.entries(byCourse).map(([course, scores]) => ({ course, category: g.category, title: g.title.trim(), max: g.max, date: g.date, source: file.source, scores }));
      })
    : [];
  const newIds = incoming.map((n) => noteId(n.course, n.category, n.title));
  const repeated = newIds.some((id, i) => newIds.indexOf(id) !== i);
  const updating = new Set(newIds.filter((id) => notes.some((n) => n.id === id))).size;
  const ready = incoming.length > 0 && !twice.length && !repeated && using.every((g) => g.date && g.max > 0);

  const open = async (e) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;
    setMessage(null);
    setByHand({});
    const read = readGradeFile(decodeFile(await picked.arrayBuffer()));
    if (read.error) {
      setFile(null);
      return setMessage({ ok: false, text: read.error });
    }
    setFile({ ...read, name: picked.name });
        // A newer file for a grade that's already here keeps its date, so an old one never
    // moves into the current quarter.
    return setGrades(draftFor(read, today).map((g) => {
      const old = read.source !== 'schoology' && notes.find((n) => n.category === g.category && matchKey(n.title) === matchKey(g.title));
      return old ? { ...g, date: old.date, max: old.max } : g;
    }));
  };

  const save = async () => {
    setBusy(true);
    try {
      // Schoology's file has the official names, the ones VHL uses: remember them.
      const accountKeys = new Map(students.map((s) => [s.id, nameKey(s.firstName, s.lastName)]));
      const learned = Object.fromEntries(found.filter((m) => accountKeys.get(m.uid) !== m.key).map((m) => [m.key, m.uid]));
      const next = await saveNotes(notes, incoming, learned);
      onSaved(next, { ...names, ...learned });
      setMessage({ ok: true, text: `Guardado: ${incoming.length === 1 ? '1 nota' : `${incoming.length} notas`} de ${found.length === 1 ? '1 estudiante' : `${found.length} estudiantes`}.` });
      setFile(null);
    } catch (err) {
      console.error('Error saving the grades:', err);
      setMessage({ ok: false, text: 'No se guardó nada. Revisa la conexión e inténtalo otra vez.' });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => {
    setBusy(true);
    try {
      onSaved(await deleteNote(notes, id), names);
      setDeleting(null);
    } catch (err) {
      console.error('Error deleting the grade:', err);
      setMessage({ ok: false, text: 'No se pudo borrar. Inténtalo otra vez.' });
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (e) => {
    const on = e.target.checked;
    setVisible(on);
    try {
      await setNotaVisible(on);
    } catch (err) {
      console.error('Error saving the switch:', err);
      setVisible(!on);
      setMessage({ ok: false, text: 'No se pudo cambiar el interruptor.' });
    }
  };

  return (
    <main className="mx-auto max-w-6xl space-y-6 text-left text-slate-200">
      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-6">
        <h2 className="m-0! text-lg! font-black! text-white!">Importar notas</h2>
        <p className="mb-0! mt-1! max-w-3xl text-sm text-slate-300">
          Sube el archivo de VHL, de KWL (Student Summary Report) o del Gradebook de Schoology (⋮ → Export → Gradebook as CSV). El de Schoology trae
          las pruebas y conversaciones que ya pusiste allí, y enseña al sitio los nombres oficiales para VHL. Nada se guarda hasta que lo revises.
        </p>
        <label className={`${button} mt-4 inline-block cursor-pointer bg-sky-600 text-white hover:bg-sky-500 focus-within:ring-2 focus-within:ring-white`}>
          Elegir archivo CSV
          <input type="file" accept=".csv,text/csv" onChange={open} className="sr-only" />
        </label>
        {message && <p role="status" className={`mb-0! mt-3! font-bold ${message.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{message.text}</p>}
      </section>

      {file && (
        <section className="space-y-5 rounded-2xl border border-sky-700 bg-slate-800 p-6">
          <h2 className="m-0! text-lg! font-black! text-white!">{SOURCE[file.source]}: {file.rows.length} estudiantes en el archivo</h2>

          <div>
            <h3 className="m-0! mb-2! text-base! font-bold! text-white!">1. Las notas</h3>
            {grades.length ? (
              <ul className="m-0! list-none! space-y-2 p-0!">
                {grades.map((g) => <GradeRow key={g.key} grade={g} file={file} onChange={(next) => setGrades((all) => all.map((o) => (o.key === next.key ? next : o)))} />)}
              </ul>
            ) : <p className="m-0! text-sm">Este archivo no tiene notas para importar.</p>}
            {file.source === 'schoology' && <p className="mb-0! mt-2! text-sm text-slate-400">Dominio y Trabajo de Clase no salen aquí porque el sitio ya los calcula.</p>}
          </div>

          <div>
            <h3 className="m-0! mb-2! text-base! font-bold! text-white!">2. Los estudiantes</h3>
            <p className="m-0! text-sm">
              {found.length} encontrados{lost.length > 0 ? '. Estos nombres no están en el sitio; elige quién es cada uno o déjalo fuera:' : '. Están todos.'}
            </p>
            {lost.length > 0 && (
              <ul className="m-0! mt-2! list-none! space-y-2 p-0!">
                {lost.map((m) => (
                  <li key={m.key} className="flex flex-wrap items-center gap-3 text-sm">
                    <span className="w-56 font-bold text-white">{m.row.first} {m.row.last}</span>
                    <select value={byHand[m.key] || ''} onChange={(e) => setByHand((all) => ({ ...all, [m.key]: e.target.value }))} aria-label={`¿Quién es ${m.row.first} ${m.row.last}?`} className={field}>
                      <option value="">Dejar fuera</option>
                      {students.filter((s) => !taken.has(s.id) || s.id === byHand[m.key]).map((s) => <option key={s.id} value={s.id}>{nameOf(s)} ({s.section || s.course})</option>)}
                    </select>
                  </li>
                ))}
              </ul>
            )}
            {twice.length > 0 && <p className="mb-0! mt-2! text-sm font-bold text-rose-300">Hay dos filas para la misma persona: {twice.map((m) => nameOf(byUid.get(m.uid))).join(', ')}.</p>}
          </div>

          <div>
            <h3 className="m-0! mb-2! text-base! font-bold! text-white!">3. Así van a quedar</h3>
            <div className="max-h-96 overflow-auto rounded-lg border border-slate-700">
              <table className="w-full border-collapse text-sm">
                <thead className="sticky top-0 bg-slate-950 text-left text-slate-300"><tr><th className="p-2">Estudiante</th>{using.map((g) => <th key={g.key} className="p-2">{g.title}</th>)}</tr></thead>
                <tbody>
                  {found.map(({ row, uid }) => (
                    <tr key={uid} className="border-t border-slate-700"><td className="whitespace-nowrap p-2 font-bold text-white">{nameOf(byUid.get(uid))}</td>{using.map((g) => <td key={g.key} className="p-2">{show(percentOf(file, g, row))}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mb-0! mt-2! text-sm text-slate-400">Una raya es "sin nota". "Falta" tampoco cuenta como cero, pero "Mi nota" le dice al estudiante que todavía le falta.</p>
          </div>

          {repeated && <p className="m-0! text-sm font-bold text-rose-300">Dos notas tienen el mismo título. Cambia uno.</p>}
          {updating > 0 && <p className="m-0! text-sm text-amber-200">{updating === 1 ? 'Una de estas notas ya existe y se actualiza' : `${updating} de estas notas ya existen y se actualizan`} con este archivo.</p>}
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={save} disabled={!ready || busy} className={`${button} bg-emerald-600 text-white hover:bg-emerald-500`}>{busy ? 'Guardando…' : `Guardar ${using.length === 1 ? '1 nota' : `${using.length} notas`}`}</button>
            <button type="button" onClick={() => setFile(null)} disabled={busy} className={`${button} bg-slate-700 text-white hover:bg-slate-600`}>Cancelar</button>
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-6">
        <h2 className="m-0! text-lg! font-black! text-white!">"Mi nota" para los estudiantes</h2>
        <label className="mt-3 flex cursor-pointer items-center gap-3">
          <input type="checkbox" checked={visible === true} disabled={visible === null} onChange={toggle} className="h-5 w-5" />
          <span>Los estudiantes pueden ver su propia nota</span>
        </label>
        <p className="mb-0! mt-2! max-w-3xl text-sm text-slate-300">Importa primero el Gradebook de Schoology de cada clase: sin eso les faltan las pruebas de este año. En la pestaña Calificaciones, toca la nota de alguien para ver lo mismo que ve esa persona.</p>
      </section>

      <section className="rounded-2xl border border-slate-700 bg-slate-800 p-6">
        <h2 className="m-0! text-lg! font-black! text-white!">Notas importadas</h2>
        {!imported.length && <p className="mb-0! mt-2! text-sm">Todavía no hay ninguna.</p>}
        <ul className="m-0! mt-2! list-none! p-0!">
          {[...imported].sort((a, b) => (a.course || '').localeCompare(b.course || '') || (b.date || '').localeCompare(a.date || '')).map((n) => (
            <li key={n.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-700 py-2">
              <div>
                <p className="m-0! font-bold text-white">{n.title}</p>
                <p className="m-0! text-sm text-slate-300">{n.course?.toUpperCase()} · {CATEGORY[n.category]} · {n.date} · {n.max} puntos · {Object.values(n.scores || {}).filter((p) => p !== MISSING).length} estudiantes · {SOURCE[n.source]}</p>
              </div>
              {deleting === n.id ? (
                <span className="flex gap-2">
                  <button type="button" onClick={() => remove(n.id)} disabled={busy} className={`${button} bg-rose-700 text-white hover:bg-rose-600`}>Sí, borrar</button>
                  <button type="button" onClick={() => setDeleting(null)} className={`${button} bg-slate-700 text-white hover:bg-slate-600`}>No</button>
                </span>
              ) : <button type="button" onClick={() => setDeleting(n.id)} className={`${button} text-rose-300 hover:bg-slate-700`}>Borrar</button>}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
