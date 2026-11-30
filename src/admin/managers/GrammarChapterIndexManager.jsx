import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { collection, getDocs, doc, getDoc, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { invalidateCollectionCache } from '../../utils/firestoreCache';
import { resolveCategoryColor } from '../../utils/grammarCategoryColors';

const COURSES = ['s2', 's4'];
const chapterIndexId = (course, chapter) => `${course}_cap${chapter}`;

const emptyDraft = () => ({ id: null, course: 's2', chapter: '', title: '', noteIds: [] });

// A curated subset of grammar_pages, picked and ordered by hand for one
// course+chapter — referenced by note id (never copied), so editing a
// note's own title/category/blocks later is automatically reflected
// everywhere it's indexed. Landing notes ARE included in the picker —
// a category's headword link on the student chapter page resolves to its
// landing note automatically, but that category only ever gets its own
// group/header there if at least one of its notes is actually picked. A
// handful of real categories (e.g. "Adverbios") have ONLY a landing note
// and zero subtopic notes, so excluding landing notes here (an earlier,
// stricter version of this picker did) made those categories impossible
// to ever add to a chapter index at all — confirmed against real data,
// not just a hypothetical.
const GrammarChapterIndexManager = () => {
  const [notes, setNotes] = useState([]);
  const [categoryColors, setCategoryColors] = useState({});
  const [indexes, setIndexes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState(null); // null = nothing open; otherwise the index being created/edited
  const [isSaving, setIsSaving] = useState(false);
  const [pickerFilter, setPickerFilter] = useState('');
  const [pickerCategory, setPickerCategory] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const [notesSnap, indexesSnap, colorsSnap] = await Promise.all([
          getDocs(collection(db, 'grammar_pages')),
          getDocs(collection(db, 'grammar_chapter_indexes')),
          getDoc(doc(db, 'config', 'grammar_categories')),
        ]);
        setNotes(notesSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setIndexes(
          indexesSnap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => a.course.localeCompare(b.course) || Number(a.chapter) - Number(b.chapter))
        );
        if (colorsSnap.exists()) setCategoryColors(colorsSnap.data());
      } catch (err) {
        console.error('Error loading grammar chapter indexes:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const notesById = useMemo(() => new Map(notes.map((n) => [n.id, n])), [notes]);
  const categoryNames = useMemo(
    () => [...new Set(notes.map((n) => n.category).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [notes]
  );

  const filteredNotes = useMemo(() => {
    const q = pickerFilter.trim().toLowerCase();
    return notes
      .filter((n) => !pickerCategory || n.category === pickerCategory)
      .filter((n) => !q || (n.title || n.id).toLowerCase().includes(q) || n.id.toLowerCase().includes(q))
      .sort((a, b) => (a.title || a.id).localeCompare(b.title || b.id));
  }, [notes, pickerFilter, pickerCategory]);

  const startNew = () => {
    setDraft(emptyDraft());
    setError('');
  };

  const startEdit = (index) => {
    setDraft({ id: index.id, course: index.course, chapter: String(index.chapter), title: index.title || '', noteIds: [...index.noteIds] });
    setError('');
  };

  const toggleNote = (noteId) => {
    setDraft((prev) => ({
      ...prev,
      noteIds: prev.noteIds.includes(noteId) ? prev.noteIds.filter((id) => id !== noteId) : [...prev.noteIds, noteId],
    }));
  };

  const moveNote = (idx, dir) => {
    setDraft((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.noteIds.length) return prev;
      const next = [...prev.noteIds];
      [next[idx], next[target]] = [next[target], next[idx]];
      return { ...prev, noteIds: next };
    });
  };

  const removeNote = (idx) => {
    setDraft((prev) => ({ ...prev, noteIds: prev.noteIds.filter((_, i) => i !== idx) }));
  };

  const handleSave = async () => {
    setError('');
    const chapterNum = Number(draft.chapter);
    if (!draft.chapter || !Number.isFinite(chapterNum) || chapterNum <= 0) {
      setError('El capítulo debe ser un número positivo.');
      return;
    }
    if (draft.noteIds.length === 0) {
      setError('Elige al menos una nota.');
      return;
    }
    const newId = chapterIndexId(draft.course, chapterNum);
    // Editing an existing index's course/chapter isn't offered in the UI
    // (both lock once saved, same convention as a grammar_pages note's own
    // id) — but defend anyway: a draft.id mismatch here would mean writing
    // under a different doc id than the one being "edited," silently
    // leaving the old doc behind rather than replacing it.
    if (draft.id && draft.id !== newId) {
      setError('El curso y el capítulo no se pueden cambiar una vez guardado.');
      return;
    }
    // Creating new (draft.id is null): guard against silently overwriting an
    // index that already exists for this exact course+chapter — the admin
    // almost certainly meant to click "Editar" on the existing row instead.
    if (!draft.id && indexes.some((i) => i.id === newId)) {
      setError(`Ya existe un índice para ${draft.course.toUpperCase()} — Capítulo ${chapterNum}. Edítalo desde la lista en vez de crear uno nuevo.`);
      return;
    }
    setIsSaving(true);
    try {
      const payload = {
        course: draft.course,
        chapter: chapterNum,
        title: draft.title.trim(),
        noteIds: draft.noteIds,
        updatedAt: new Date().toISOString(),
      };
      await setDoc(doc(db, 'grammar_chapter_indexes', newId), payload);
      invalidateCollectionCache('grammar_chapter_indexes');
      setIndexes((prev) => {
        const withoutThis = prev.filter((i) => i.id !== newId);
        return [...withoutThis, { id: newId, ...payload }].sort(
          (a, b) => a.course.localeCompare(b.course) || Number(a.chapter) - Number(b.chapter)
        );
      });
      setDraft(null);
    } catch (err) {
      console.error('Error saving grammar chapter index:', err);
      setError('No se pudo guardar. Intenta de nuevo.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (index) => {
    const confirmed = window.confirm(`¿Borrar el índice de ${index.course.toUpperCase()} — Capítulo ${index.chapter}? Esto no borra las notas, solo esta lista.`);
    if (!confirmed) return;
    try {
      await deleteDoc(doc(db, 'grammar_chapter_indexes', index.id));
      invalidateCollectionCache('grammar_chapter_indexes');
      setIndexes((prev) => prev.filter((i) => i.id !== index.id));
      if (draft?.id === index.id) setDraft(null);
    } catch (err) {
      console.error('Error deleting grammar chapter index:', err);
      alert('Error al borrar.');
    }
  };

  if (loading) {
    return <div className="p-8 text-slate-400 font-bold uppercase tracking-widest animate-pulse">Cargando Índices por Capítulo...</div>;
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-black text-slate-800 tracking-tight">Índices por Capítulo</h1>
            <p className="text-sm font-bold text-slate-400 uppercase tracking-widest mt-1">
              Listas curadas de notas por curso + capítulo
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/admin-grammar-notes"
              className="bg-white hover:bg-slate-50 text-slate-500 border border-slate-200 px-5 py-3 rounded-lg font-black uppercase tracking-widest text-xs transition-colors"
            >
              ← Notas de Gramática
            </Link>
            <button
              type="button"
              onClick={startNew}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 rounded-lg font-black uppercase tracking-widest text-xs transition-colors"
            >
              + Nuevo Índice
            </button>
          </div>
        </div>

        {/* Existing indexes */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 divide-y divide-slate-100">
          {indexes.length === 0 && (
            <p className="p-6 text-sm text-slate-400 font-bold uppercase tracking-widest text-center">Todavía no hay índices por capítulo.</p>
          )}
          {indexes.map((index) => (
            <div key={index.id} className="p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="font-black text-slate-800">
                  {index.course.toUpperCase()} — Capítulo {index.chapter}
                  {index.title && <span className="font-medium text-slate-500"> · {index.title}</span>}
                </p>
                <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-0.5">{index.noteIds.length} nota(s)</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => startEdit(index)}
                  className="text-[10px] font-black uppercase tracking-widest text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 rounded-lg px-3 py-2 border border-indigo-200 transition-colors"
                >
                  ✏️ Editar
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(index)}
                  className="text-[10px] font-black uppercase tracking-widest text-rose-500 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg px-3 py-2 border border-rose-200 transition-colors"
                >
                  🗑️ Borrar
                </button>
              </div>
            </div>
          ))}
        </div>

      </div>

      {draft && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={isSaving ? undefined : () => setDraft(null)}>
          <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-slate-200 p-5 flex justify-between items-center z-10">
              <h2 className="text-lg font-black text-slate-800">{draft.id ? 'Editar Índice' : 'Nuevo Índice'}</h2>
              <button onClick={() => setDraft(null)} disabled={isSaving} className="text-slate-400 hover:text-slate-700 text-xl px-2 disabled:opacity-30">
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Curso</label>
                  {draft.id ? (
                    <p className="font-bold text-slate-700 p-2">{draft.course.toUpperCase()}</p>
                  ) : (
                    <select
                      value={draft.course}
                      onChange={(e) => setDraft((p) => ({ ...p, course: e.target.value }))}
                      className="border border-slate-300 rounded-lg p-2 text-sm font-bold"
                    >
                      {COURSES.map((c) => (
                        <option key={c} value={c}>
                          {c.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Capítulo</label>
                  {draft.id ? (
                    <p className="font-bold text-slate-700 p-2">{draft.chapter}</p>
                  ) : (
                    <input
                      type="number"
                      min="1"
                      value={draft.chapter}
                      onChange={(e) => setDraft((p) => ({ ...p, chapter: e.target.value }))}
                      className="w-24 border border-slate-300 rounded-lg p-2 text-sm font-bold"
                    />
                  )}
                </div>
                <div className="flex-1">
                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Título (opcional)</label>
                  <input
                    type="text"
                    value={draft.title}
                    onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                    placeholder="p. ej. El pretérito"
                    className="w-full border border-slate-300 rounded-lg p-2 text-sm"
                  />
                </div>
              </div>

              {/* Chosen notes, in order */}
              <div>
                <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">
                  Notas elegidas ({draft.noteIds.length}) — en el orden que verán los estudiantes dentro de cada categoría
                </h3>
                {draft.noteIds.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">Marca notas de la lista de abajo para agregarlas aquí.</p>
                ) : (
                  <div className="space-y-1.5">
                    {draft.noteIds.map((noteId, idx) => {
                      const note = notesById.get(noteId);
                      return (
                        <div key={noteId} className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg p-2">
                          <div className="flex flex-col shrink-0">
                            <button onClick={() => moveNote(idx, -1)} disabled={idx === 0} className="text-slate-400 hover:text-slate-700 disabled:opacity-20 text-xs leading-none px-1">
                              ▲
                            </button>
                            <button onClick={() => moveNote(idx, 1)} disabled={idx === draft.noteIds.length - 1} className="text-slate-400 hover:text-slate-700 disabled:opacity-20 text-xs leading-none px-1">
                              ▼
                            </button>
                          </div>
                          <span className="w-6 text-center text-xs font-black text-slate-400 shrink-0">{idx + 1}.</span>
                          <span
                            className="shrink-0 text-[9px] font-bold uppercase tracking-widest text-white px-2 py-1 rounded-full"
                            style={{ backgroundColor: resolveCategoryColor(note?.category || 'General', categoryColors) }}
                          >
                            {note?.category || 'General'}
                          </span>
                          <span className="flex-1 min-w-0 truncate text-sm font-bold text-slate-700">{note?.title || noteId}</span>
                          <button onClick={() => removeNote(idx)} className="shrink-0 text-slate-400 hover:text-rose-600 text-sm px-1">
                            ✕
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Picker */}
              <div>
                <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Agregar notas</h3>
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    value={pickerFilter}
                    onChange={(e) => setPickerFilter(e.target.value)}
                    placeholder="Buscar por título..."
                    className="flex-1 border border-slate-300 rounded-lg p-2 text-sm"
                  />
                  <select
                    value={pickerCategory}
                    onChange={(e) => setPickerCategory(e.target.value)}
                    className="border border-slate-300 rounded-lg p-2 text-xs font-bold"
                  >
                    <option value="">Todas las categorías</option>
                    {categoryNames.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {filteredNotes.map((n) => (
                    <label key={n.id} className="flex items-center gap-3 p-2.5 hover:bg-slate-50 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.noteIds.includes(n.id)}
                        onChange={() => toggleNote(n.id)}
                        className="shrink-0"
                      />
                      <span
                        className="shrink-0 text-[9px] font-bold uppercase tracking-widest text-white px-2 py-1 rounded-full"
                        style={{ backgroundColor: resolveCategoryColor(n.category || 'General', categoryColors) }}
                      >
                        {n.category || 'General'}
                      </span>
                      <span className="flex-1 min-w-0 truncate text-sm font-medium text-slate-700">{n.title || n.id}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="sticky bottom-0 bg-white border-t border-slate-200 p-4 flex items-center justify-end gap-3">
              {error && <p className="text-xs text-rose-600 font-bold mr-auto">{error}</p>}
              <button onClick={() => setDraft(null)} disabled={isSaving} className="px-5 py-2.5 text-slate-500 font-bold text-xs uppercase disabled:opacity-50">
                Cancelar
              </button>
              <button
                onClick={handleSave}
                disabled={isSaving}
                className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-lg text-xs uppercase tracking-widest disabled:opacity-50"
              >
                {isSaving ? 'Guardando...' : 'Guardar Índice'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default GrammarChapterIndexManager;
