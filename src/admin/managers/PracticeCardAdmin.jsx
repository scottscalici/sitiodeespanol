import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { doc, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { getCachedCollection, invalidateCollectionCache } from '../../utils/firestoreCache';
import { QUESTION_TYPES, TYPE_LABELS, finalizeQuestion, reconstructQuestion, parseBulkRowPlain, parseBulkSections } from '../../shared/questionTypes';
import { normalizeLegacyPracticeQuestion } from '../../utils/legacyPracticeQuestion';
import { isHomework } from '../../utils/warmupBreakdown';
import { pointsOf } from '../../utils/practicaSets';
import PracticeCardPreviewModal from './PracticeCardPreviewModal';

const DEFAULT_TYPE = 'multiple_choice';
const emptyQuestion = () => QUESTION_TYPES[DEFAULT_TYPE].emptyQuestion();

const reconstructEditableFields = (questions) =>
  (questions || []).map((q) => reconstructQuestion(normalizeLegacyPracticeQuestion(q)));

export default function PracticeCardAdmin() {
  const [cardId, setCardId] = useState('practica_s2_d1_gustar');
  const [title, setTitle] = useState('Gustar');
  const [dia, setDia] = useState(1);
  const [course, setCourse] = useState('s2');
  const [gradeWeight, setGradeWeight] = useState(5);
  const [excused, setExcused] = useState(false);
  // Classwork on a día, or one activity of a lesson's homework (utils/practicaSets.js).
  const [homework, setHomework] = useState(false);
  const [lesson, setLesson] = useState('');
  const [points, setPoints] = useState('');
  const [topic, setTopic] = useState('');
  const [questions, setQuestions] = useState([emptyQuestion()]);
  // Extra scheduled occurrences beyond the card's own Curso/Día above —
  // each one can optionally be narrowed to just some of the card's
  // sections (see the "Asignaciones" panel below). An empty array (the
  // default, and every card saved before this existed) means the card's
  // top-level Curso/Día is its only occurrence, exactly as always.
  const [assignments, setAssignments] = useState([]);

  const [savedCards, setSavedCards] = useState([]);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [saving, setSaving] = useState(false);

  const [bulkImportOpen, setBulkImportOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkStatus, setBulkStatus] = useState('');

  const [sectionImportOpen, setSectionImportOpen] = useState(false);
  const [sectionBulkText, setSectionBulkText] = useState('');
  const [sectionBulkStatus, setSectionBulkStatus] = useState('');

  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    getCachedCollection('practice_cards')
      .then((cards) => setSavedCards([...cards].sort((a, b) => (a.dia || 0) - (b.dia || 0))))
      .catch((err) => console.error('Error loading practice cards:', err))
      .finally(() => setLoadingMeta(false));
  }, []);

  const loadCard = (id) => {
    if (!id) return;
    const c = savedCards.find((x) => x.id === id);
    if (c) {
      setCardId(c.id);
      setTitle(c.title || '');
      setDia(c.dia ?? '');
      setCourse(c.course || 's2');
      setGradeWeight(c.gradeWeight || 1);
      setExcused(c.excused || false);
      setHomework(isHomework(c));
      setLesson(c.lesson || '');
      setPoints(c.points || '');
      setTopic(c.topic || '');
      setAssignments(c.assignments || []);
      setQuestions(c.questions?.length ? reconstructEditableFields(c.questions) : [emptyQuestion()]);
    }
  };

  const updateQuestionData = (index, patch) => {
    setQuestions((prev) => prev.map((q, i) => (i === index ? { ...q, ...patch } : q)));
  };

  const changeType = (index, newType) => {
    setQuestions((prev) => prev.map((q, i) => (i === index ? QUESTION_TYPES[newType].emptyQuestion() : q)));
  };

  const addQuestion = () => setQuestions([...questions, emptyQuestion()]);
  const removeQuestion = (index) => setQuestions(questions.filter((_, i) => i !== index));
  const duplicateQuestion = (index) => {
    setQuestions((prev) => {
      const copy = JSON.parse(JSON.stringify(prev[index]));
      const next = [...prev];
      next.splice(index + 1, 0, copy);
      return next;
    });
  };
  const moveQuestion = (index, direction) => {
    setQuestions((prev) => {
      const targetIdx = index + direction;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[targetIdx]] = [next[targetIdx], next[index]];
      return next;
    });
  };

  // Distinct section labels, in first-appearance order — what the
  // "Asignaciones" checklist below lets a teacher pick from. A card with
  // no sectioned questions has an empty list, so no checklist shows.
  const distinctSections = [];
  questions.forEach((q) => {
    const s = (q.section || '').trim();
    if (s && !distinctSections.includes(s)) distinctSections.push(s);
  });

  const addAssignment = () =>
    setAssignments([
      ...assignments,
      // A brand-new occurrence defaults to covering the whole card
      // (sections: null) — the teacher narrows it by unchecking boxes,
      // rather than starting from an empty, unusable assignment.
      { id: `asg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, course: 's2', dia: '', sections: null },
    ]);
  const updateAssignment = (idx, patch) =>
    setAssignments((prev) => prev.map((a, i) => (i === idx ? { ...a, ...patch } : a)));
  const removeAssignment = (idx) => setAssignments((prev) => prev.filter((_, i) => i !== idx));

  // Toggling a box always recomputes from the FULL distinctSections list
  // (not just what's currently checked) so a question added/renamed to a
  // new section after an assignment was created doesn't silently get
  // left out or locked in — the checklist always reflects the card as it
  // stands right now. Checking every box collapses back to `null` (whole
  // card) rather than storing a redundant "all of them" array.
  const toggleAssignmentSection = (idx, section) => {
    setAssignments((prev) =>
      prev.map((a, i) => {
        if (i !== idx) return a;
        const current = a.sections ?? distinctSections;
        const next = current.includes(section) ? current.filter((s) => s !== section) : [...current, section];
        return { ...a, sections: next.length === distinctSections.length ? null : next };
      })
    );
  };

  const handleBulkImport = () => {
    const lines = bulkText.split('\n').map((l) => l.trim()).filter(Boolean);
    const parsed = lines.map(parseBulkRowPlain);
    const valid = parsed.filter(Boolean);
    const invalidCount = parsed.length - valid.length;

    if (valid.length === 0) {
      setBulkStatus('No se pudo leer ninguna línea. Formato: pregunta | respuesta | distractor1 | distractor2');
      return;
    }

    setQuestions((prev) => [...prev, ...valid]);
    setBulkText('');
    setBulkImportOpen(false);
    setBulkStatus(
      invalidCount > 0
        ? `Se importaron ${valid.length} pregunta(s). ${invalidCount} línea(s) no se pudieron leer y se omitieron.`
        : ''
    );
  };

  const handleSectionImport = () => {
    const newQuestions = parseBulkSections(sectionBulkText);
    if (newQuestions.length === 0) {
      setSectionBulkStatus('No se encontró ninguna línea para importar.');
      return;
    }
    setQuestions((prev) => [...prev, ...newQuestions]);
    setSectionBulkText('');
    setSectionImportOpen(false);
    setSectionBulkStatus(`Se importaron ${newQuestions.length} sección(es).`);
  };

  // dia is an explicit, teacher-typed number with no uniqueness constraint —
  // nothing stops an old/stale card from sharing the same course+día as a
  // newer one, so it keeps showing up to students alongside (or instead of)
  // the intended one. This is how a teacher removes it: load it above, then
  // delete it here.
  const handleDeleteCard = async () => {
    if (!savedCards.some((c) => c.id === cardId)) {
      alert('Primero carga una tarjeta guardada arriba para poder eliminarla.');
      return;
    }
    if (!window.confirm(`¿Eliminar permanentemente la tarjeta de práctica "${cardId}"?`)) return;
    try {
      await deleteDoc(doc(db, 'practice_cards', cardId));
      invalidateCollectionCache('practice_cards');
      setSavedCards((prev) => prev.filter((c) => c.id !== cardId));
      alert('Tarjeta de práctica eliminada.');
    } catch (err) {
      console.error('Error deleting practice card:', err);
      alert(`Error al eliminar: ${err.message}`);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (questions.length === 0) {
        alert('Agrega al menos una pregunta con respuesta antes de guardar.');
        setSaving(false);
        return;
      }
      if (homework && !lesson.trim()) {
        alert('Escribe de qué lección es (ej. "Práctica de lección 3").');
        setSaving(false);
        return;
      }
      const cleanQuestions = questions.map(finalizeQuestion);
      // Blank/cleared "Día" saves as a 📦 Banco item (dia: null) — invisible
      // to students (every query/filter compares dia by number) until it's
      // given a real día, same bank pattern Calentamientos already has.
      // A lesson's homework never has one: its dates are the tarea's.
      const diaValue = homework || dia === '' || dia === null || dia === undefined ? null : Number(dia);

      await setDoc(
        doc(db, 'practice_cards', cardId),
        {
          id: cardId,
          title,
          dia: diaValue,
          course,
          gradeWeight: Number(gradeWeight) || 1,
          excused,
          topic: topic.trim(),
          assignments: homework ? [] : assignments,
          countsAs: homework ? 'practica' : 'clase',
          lesson: homework ? lesson.trim() : '',
          points: homework ? Number(points) || null : null,
          questions: cleanQuestions,
          createdAt: new Date().toISOString(),
        },
        { merge: true }
      );
      invalidateCollectionCache('practice_cards');
      alert(homework ? '¡Guardada! Para darle fecha, márcala en una tarea de tipo "Práctica" en Tareas.' : '¡Tarjeta de práctica guardada!');
    } catch (error) {
      console.error('Error saving practice card:', error);
      alert(`Error: ${error.message}`);
    } finally {
      setSaving(false);
    }
  };

  if (loadingMeta) {
    return <div className="p-10 text-center font-bold text-slate-400">Cargando tarjetas de práctica...</div>;
  }

  const lessons = [...new Set(savedCards.filter((c) => isHomework(c) && c.course === course).map((c) => c.lesson))].sort();
  const hasAnySection = questions.some((q) => (q.section || '').trim());

  return (
    <div className="max-w-5xl mx-auto p-6 font-sans pb-20">
      <div className="bg-slate-900 p-4 rounded-2xl mb-6 shadow-sm border border-slate-700 flex flex-wrap justify-between items-center gap-3">
        <div className="flex items-center gap-3 w-full max-w-lg min-w-0">
          <span className="text-white font-bold text-sm tracking-wider uppercase shrink-0">Cargar Práctica:</span>
          <select onChange={(e) => loadCard(e.target.value)} className="flex-1 min-w-0 p-2 rounded-xl bg-slate-800 text-sky-400 font-bold border border-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500">
            <option value="">-- Seleccionar Tarjeta Anterior --</option>
            <optgroup label="📦 Banco (sin día asignado)">
              {savedCards.filter((c) => c.dia == null && !isHomework(c)).map((c) => (
                <option key={c.id} value={c.id}>{c.course?.toUpperCase()}: {c.title}</option>
              ))}
            </optgroup>
            <optgroup label="📚 Práctica de cada lección (tarea)">
              {savedCards.filter(isHomework).sort((a, b) => a.id.localeCompare(b.id, 'es', { numeric: true })).map((c) => (
                <option key={c.id} value={c.id}>{c.course?.toUpperCase()}: {c.lesson}: {c.title}</option>
              ))}
            </optgroup>
            <optgroup label="Asignadas">
              {savedCards.filter((c) => c.dia != null && !isHomework(c)).map((c) => (
                <option key={c.id} value={c.id}>{c.course?.toUpperCase()} Día {c.dia}: {c.title}</option>
              ))}
            </optgroup>
          </select>
          <button
            type="button"
            onClick={handleDeleteCard}
            className="p-2.5 text-rose-400 hover:text-rose-300 hover:bg-rose-950/40 rounded-xl border border-slate-700"
            title="Eliminar la tarjeta cargada arriba"
          >
            🗑️
          </button>
          <Link
            to="/admin-practice-cards-upload"
            className="shrink-0 text-indigo-300 hover:text-indigo-200 text-xs font-bold px-3 py-2.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 whitespace-nowrap"
          >
            📤 Importar en Lote
          </Link>
          <Link
            to="/admin-practice-cards-sequencer"
            className="shrink-0 text-emerald-300 hover:text-emerald-200 text-xs font-bold px-3 py-2.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 whitespace-nowrap"
          >
            🗓️ Sequencer
          </Link>
        </div>
        <p className="text-[10px] text-slate-400 uppercase tracking-widest text-right max-w-xs shrink-0">
          Para duplicar para otro día, cárgala y cambia el "Día" y el "ID Documento" antes de guardar. Para eliminar
          una tarjeta antigua, cárgala y haz clic en 🗑️.
        </p>
      </div>

      <div className="mb-6 border-b border-slate-200 pb-4">
        <h1 className="text-3xl font-black text-slate-800 uppercase tracking-tight">Creador de Tarjetas de Práctica</h1>
        <p className="text-slate-500 font-bold text-sm mt-1">
          Mismos tipos de pregunta que las curiosidades. Los puntos de clasificación y el peso en el promedio de clase se configuran por separado abajo.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-black text-slate-500 uppercase mb-1">ID Documento</label>
            <input type="text" value={cardId} onChange={(e) => setCardId(e.target.value)} className="w-full p-2.5 border rounded-xl font-bold bg-slate-50" required />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-black text-slate-500 uppercase mb-1">Título</label>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full p-2.5 border rounded-xl font-bold" required />
          </div>
          <div>
            <label className="block text-xs font-black text-slate-500 uppercase mb-1">Curso / Día</label>
            <p className="text-[10px] text-slate-400 mb-1">{homework ? 'Sin día: la fecha se pone en Tareas.' : 'Deja "Día" en blanco para guardarla en el 📦 Banco (sin asignar).'}</p>
            <div className="flex gap-2">
              <select value={course} onChange={(e) => setCourse(e.target.value)} className="w-1/2 p-2.5 border rounded-xl font-bold uppercase bg-slate-50">
                <option value="s2">S2</option>
                <option value="s4">S4</option>
              </select>
              <input type="number" aria-label="Día" disabled={homework} value={homework ? '' : dia} onChange={(e) => setDia(e.target.value)} className="w-1/2 disabled:bg-slate-200 p-2.5 border rounded-xl font-bold text-center" />
            </div>
          </div>
          <div className="md:col-span-4">
            <label className="block text-xs font-black text-slate-500 uppercase mb-1">Tema (opcional)</label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="ej. pretérito vs. imperfecto, por vs. para"
              className="w-full p-2.5 border rounded-xl font-bold placeholder:font-normal placeholder:text-slate-400"
            />
          </div>
        </div>

        <fieldset className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200">
          <legend className="sr-only">Cuenta como</legend>
          <h4 className="text-sm font-black text-slate-700">Cuenta como</h4>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {[
              [false, 'Trabajo de Clase', 'La rutina de la clase, en su día.'],
              [true, 'Práctica', 'Tarea de una lección, en lugar de VHL o KWL. Cada una da sus puntos y la lección es una sola nota.'],
            ].map(([value, name, help]) => (
              <label key={name} className={`flex cursor-pointer gap-3 text-left rounded-xl border-2 p-3 ${homework === value ? 'border-sky-600 bg-sky-50' : 'border-slate-200'}`}>
                <input type="radio" name="countsAs" checked={homework === value} onChange={() => setHomework(value)} className="mt-1" />
                <span><span className="block font-bold text-slate-800">{name}</span><span className="block text-sm text-slate-600">{help}</span></span>
              </label>
            ))}
          </div>
          {homework && (
            <label className="mt-3 block">
              <span className="block text-sm font-bold text-slate-700 mb-1">¿De qué lección? Escribe el mismo nombre en todas las de esa lección.</span>
              <input type="text" list="lecciones" value={lesson} onChange={(e) => setLesson(e.target.value)} placeholder="Práctica de lección 3" className="w-full p-2.5 border rounded-xl font-bold placeholder:font-normal" />
              <datalist id="lecciones">{lessons.map((l) => <option key={l} value={l} />)}</datalist>
            </label>
          )}
          {homework && (
            <label className="mt-3 block">
              <span className="block text-sm font-bold text-slate-700 mb-1">Puntos. Vacío = {pointsOf({ questions })} por su número de preguntas.</span>
              <input type="number" min="1" value={points} onChange={(e) => setPoints(e.target.value)} className="w-24 p-2.5 border rounded-xl font-bold" />
            </label>
          )}
        </fieldset>

        <div className="bg-sky-50 border border-sky-200 rounded-2xl p-4 text-xs text-sky-800 font-bold">
          🏆 Puntos de clasificación (XP) = 1 punto por cada pregunta que el estudiante responda correctamente en su primer intento. Se otorgan una sola vez, al completar la tarjeta por primera vez.
        </div>

        {!homework && <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h4 className="text-xs font-black text-slate-700 uppercase">Peso en el Promedio de Clase</h4>
            <p className="text-[11px] text-slate-400">
              Cuánto vale esta tarjeta en el promedio de calentamientos (independiente de los puntos de clasificación arriba). Un calentamiento vale 5 por defecto.
            </p>
          </div>
          <input type="number" min="0.5" step="0.5" value={gradeWeight} onChange={(e) => setGradeWeight(e.target.value)} className="w-24 p-2.5 border rounded-xl font-bold text-center bg-slate-50 shrink-0" />
        </div>}

        <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 flex items-center justify-between">
          <div>
            <h4 className="text-xs font-black text-slate-700 uppercase">Excusar esta Práctica</h4>
            <p className="text-[11px] text-slate-400">Se excluye por completo del promedio (gradebook y panel del estudiante).</p>
          </div>
          <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer bg-slate-50 px-3 py-2 rounded-xl border">
            <input type="checkbox" checked={excused} onChange={(e) => setExcused(e.target.checked)} className="rounded text-amber-500" />
            <span>Excusada</span>
          </label>
        </div>

        <div hidden={homework} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-3">
          <div className="flex justify-between items-center flex-wrap gap-2">
            <div>
              <h2 className="text-lg font-black text-slate-800 uppercase">Asignaciones Adicionales</h2>
              <p className="text-[11px] text-slate-400">
                El Curso/Día de arriba sigue siendo una asignación de la tarjeta completa. Usa esto para asignar{' '}
                <strong>otro día, solo algunas secciones</strong> — la tarjeta sigue entera en el banco.
              </p>
            </div>
            <button
              type="button"
              onClick={addAssignment}
              className="shrink-0 text-[10px] font-black uppercase tracking-widest bg-violet-600 hover:bg-violet-500 text-white px-3 py-2 rounded-xl"
            >
              + Agregar asignación
            </button>
          </div>

          {assignments.length === 0 ? (
            <p className="text-xs text-slate-400 italic">Ninguna asignación adicional todavía.</p>
          ) : (
            <div className="space-y-3">
              {assignments.map((a, aIdx) => (
                <div key={a.id} className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <select
                      value={a.course}
                      onChange={(e) => updateAssignment(aIdx, { course: e.target.value })}
                      className="p-1.5 border rounded-lg text-xs font-bold uppercase bg-white"
                    >
                      <option value="s2">S2</option>
                      <option value="s4">S4</option>
                    </select>
                    <input
                      type="number"
                      value={a.dia}
                      onChange={(e) => updateAssignment(aIdx, { dia: e.target.value })}
                      placeholder="Día"
                      className="w-20 p-1.5 border rounded-lg text-xs font-bold text-center bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => removeAssignment(aIdx)}
                      className="ml-auto p-1.5 text-rose-500 font-bold text-sm"
                      title="Eliminar esta asignación"
                    >
                      🗑️
                    </button>
                  </div>

                  {distinctSections.length === 0 ? (
                    <p className="text-[11px] text-slate-400 italic">
                      Esta tarjeta no tiene secciones etiquetadas todavía — esta asignación siempre incluirá la tarjeta completa.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {distinctSections.map((s) => {
                        const checked = a.sections == null || a.sections.includes(s);
                        return (
                          <label
                            key={s}
                            className="flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer bg-white px-2.5 py-1.5 rounded-lg border"
                          >
                            <input type="checkbox" checked={checked} onChange={() => toggleAssignmentSection(aIdx, s)} className="rounded text-violet-500" />
                            <span>{s}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-4">
          <div className="flex justify-between items-center border-b border-slate-100 pb-3 flex-wrap gap-2">
            <h2 className="text-lg font-black text-slate-800 uppercase">Preguntas ({questions.length})</h2>
            <div className="flex flex-wrap gap-2 justify-end items-center">
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                disabled={questions.length === 0}
                className="px-3 py-2 bg-violet-600 hover:bg-violet-700 text-white font-black rounded-xl text-[10px] uppercase tracking-wider shadow-sm disabled:opacity-40"
                title="Ver y responder esta tarjeta exactamente como la vería un estudiante — no se guarda nada"
              >
                👁️ Vista Previa
              </button>
              {Object.values(QUESTION_TYPES).map((mod) => (
                <button
                  key={mod.TYPE_KEY}
                  type="button"
                  onClick={() => setQuestions([...questions, mod.emptyQuestion()])}
                  className="px-3 py-2 bg-sky-500 hover:bg-sky-600 text-white font-black rounded-xl text-[10px] uppercase tracking-wider shadow-sm"
                >
                  + {mod.TYPE_LABEL}
                </button>
              ))}
            </div>
          </div>

          {questions.map((q, qIdx) => {
            const mod = QUESTION_TYPES[q.type];
            if (!mod) return null;
            const Editor = mod.Editor;
            // A section header only ever appears once ANY question in the
            // card has a non-empty section — a card nobody has sectioned
            // yet renders exactly as it always has, flat with no headers.
            const prevSection = qIdx > 0 ? (questions[qIdx - 1].section || '').trim() : null;
            const thisSection = (q.section || '').trim();
            const showSectionHeader = hasAnySection && thisSection && thisSection !== prevSection;
            return (
              <React.Fragment key={qIdx}>
                {showSectionHeader && (
                  <div className="flex items-center gap-2 pt-2">
                    <span className="text-[10px] font-black text-violet-600 uppercase tracking-widest bg-violet-50 border border-violet-200 px-2.5 py-1 rounded-lg">
                      📑 Sección: {thisSection}
                    </span>
                    <div className="flex-1 border-t border-violet-100" />
                  </div>
                )}
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                  <div className="flex justify-between items-center flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <select value={q.type} onChange={(e) => changeType(qIdx, e.target.value)} className="p-1.5 border rounded-lg text-xs font-bold bg-white">
                        {Object.values(QUESTION_TYPES).map((m) => (
                          <option key={m.TYPE_KEY} value={m.TYPE_KEY}>{TYPE_LABELS[m.TYPE_KEY]}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={q.section || ''}
                        onChange={(e) => updateQuestionData(qIdx, { section: e.target.value })}
                        placeholder="Sección (opcional)"
                        title="Etiqueta corta para poder asignar solo esta parte de la tarjeta en un día (ej. 'A', 'Noticias')"
                        className="w-36 p-1.5 border rounded-lg text-xs font-bold bg-white placeholder:font-normal placeholder:text-slate-400"
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveQuestion(qIdx, -1)}
                        disabled={qIdx === 0}
                        title="Mover arriba"
                        className="p-1.5 text-slate-400 hover:text-slate-700 disabled:opacity-20 disabled:hover:text-slate-400 text-sm"
                      >
                        ▲
                      </button>
                      <button
                        type="button"
                        onClick={() => moveQuestion(qIdx, 1)}
                        disabled={qIdx === questions.length - 1}
                        title="Mover abajo"
                        className="p-1.5 text-slate-400 hover:text-slate-700 disabled:opacity-20 disabled:hover:text-slate-400 text-sm"
                      >
                        ▼
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicateQuestion(qIdx)}
                        title="Duplicar pregunta"
                        className="p-1.5 text-indigo-500 hover:text-indigo-700 font-bold text-xs"
                      >
                        ⧉
                      </button>
                      <button type="button" onClick={() => removeQuestion(qIdx)} className="p-1.5 text-rose-500 font-bold text-sm" title="Eliminar pregunta">🗑️</button>
                    </div>
                  </div>

                  <Editor question={q} onChange={(patch) => updateQuestionData(qIdx, patch)} instanceId={qIdx} showCategory={false} />
                </div>
              </React.Fragment>
            );
          })}

          <div className="border-t border-slate-200 pt-4">
            {!bulkImportOpen ? (
              <button
                type="button"
                onClick={() => setBulkImportOpen(true)}
                className="text-xs font-black text-indigo-600 hover:text-indigo-800 uppercase tracking-widest"
              >
                📋 Importar en Lote (Opción Múltiple)
              </button>
            ) : (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">
                  Una pregunta por línea — útil para pegar muchas de una vez
                </p>
                <p className="text-[10px] text-slate-400 font-mono mb-2">
                  pregunta | respuesta correcta | distractor 1 | distractor 2 | distractor 3
                </p>
                <textarea
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  rows={5}
                  placeholder={
                    '¿Ustedes reciclan el papel? | Sí, lo reciclamos en el contenedor azul. | Sí, los reciclamos en el contenedor azul. | Sí, la reciclamos en el contenedor azul.\n' +
                    '¿Tú reciclas los envases? | Sí, siempre los reciclo. | Sí, siempre lo reciclo. | Sí, siempre las reciclo.'
                  }
                  className="w-full border border-slate-300 rounded-lg p-2 text-xs font-mono"
                />
                <div className="flex items-center gap-3 mt-2">
                  <button
                    type="button"
                    onClick={handleBulkImport}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-lg text-xs uppercase tracking-widest"
                  >
                    Importar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBulkImportOpen(false);
                      setBulkText('');
                      setBulkStatus('');
                    }}
                    className="text-xs font-bold text-slate-500 uppercase"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
            {bulkStatus && <p className="text-xs text-slate-600 font-bold mt-2">{bulkStatus}</p>}
          </div>

          <div className="border-t border-slate-200 pt-4">
            {!sectionImportOpen ? (
              <button
                type="button"
                onClick={() => setSectionImportOpen(true)}
                className="text-xs font-black text-indigo-600 hover:text-indigo-800 uppercase tracking-widest"
              >
                📋 Importar Secciones (Líneas con Banco de Palabras)
              </button>
            ) : (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">
                  Pega varias secciones a la vez — cada una se convierte en su propia pregunta, en vez de mezclarse
                  todas juntas
                </p>
                <p className="text-[10px] text-slate-400 font-mono mb-2">
                  Separa cada sección con una línea "---" (o "## Título de la sección" para ponerle un título visible
                  para el estudiante)
                </p>
                <textarea
                  value={sectionBulkText}
                  onChange={(e) => setSectionBulkText(e.target.value)}
                  rows={6}
                  placeholder={
                    '## Sección 3\n' +
                    'Tengo el libro. → {{Lo}} tengo.\n' +
                    'Veo a María. → {{La}} veo.\n' +
                    '---\n' +
                    '## Sección 4\n' +
                    'Ella me pasó el balón. → Ella {{me}} {{lo}} pasó.'
                  }
                  className="w-full border border-slate-300 rounded-lg p-2 text-xs font-mono"
                />
                <div className="flex items-center gap-3 mt-2">
                  <button
                    type="button"
                    onClick={handleSectionImport}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-lg text-xs uppercase tracking-widest"
                  >
                    Importar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSectionImportOpen(false);
                      setSectionBulkText('');
                      setSectionBulkStatus('');
                    }}
                    className="text-xs font-bold text-slate-500 uppercase"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
            {sectionBulkStatus && <p className="text-xs text-slate-600 font-bold mt-2">{sectionBulkStatus}</p>}
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="px-8 py-4 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-2xl shadow-lg uppercase tracking-widest text-xs transition-transform hover:scale-105 disabled:opacity-50">
            {saving ? 'Guardando...' : '🔒 Guardar Tarjeta de Práctica'}
          </button>
        </div>
      </form>

      {previewOpen && (
        <PracticeCardPreviewModal questions={questions} title={title} onClose={() => setPreviewOpen(false)} />
      )}
    </div>
  );
}
