import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { collection, getDocs, doc, getDoc, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { invalidateCollectionCache, invalidateDocCache } from '../../utils/firestoreCache';
import GrammarNoteBlocksModal from './GrammarNoteBlocksModal';
import GrammarLandingSubtopicsModal from './GrammarLandingSubtopicsModal';
import GrammarCategoryColorsModal from './GrammarCategoryColorsModal';
import GrammarSequenceModal from './GrammarSequenceModal';
import GrammarPracticeModal from './GrammarPracticeModal';

// grammar_pages is a flat, one-document-per-note collection (no _bundle
// pattern) — see GrammarIndexPage/GrammarNoteViewer, the collection's only
// other readers. IDs here are meaningful and durable (other notes and the
// day-sequencer link to them directly), so unlike CuriosidadesManager this
// editor never auto-generates or silently changes an id — a new note's id
// is typed in by hand and locked once saved.
const emptyNote = () => ({
  id: '',
  title: '',
  category: '',
  topic: '',
  noteType: 'subtopic', // 'subtopic' | 'landing'
  blocks: [],
  subtopics: [],
  isNew: true,
});

const GrammarNotesManager = () => {
  const [items, setItems] = useState([]);
  const [legacyCount, setLegacyCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [blocksModalItem, setBlocksModalItem] = useState(null);
  const [subtopicsModalItem, setSubtopicsModalItem] = useState(null);
  const [categoryColors, setCategoryColors] = useState({});
  const [colorsModalOpen, setColorsModalOpen] = useState(false);
  const [sequences, setSequences] = useState({ s2: [], s4: [] });
  const [practice, setPractice] = useState({}); // config/grammar_practice: note id -> links
  const [practiceModalItem, setPracticeModalItem] = useState(null);
  const [sequenceModalCourse, setSequenceModalCourse] = useState(null); // null | 's2' | 's4'
  // Chapter-index usage ("which chapter indexes is this note in") — lazily
  // fetched once, the first time any row's indicator is opened, rather than
  // eagerly for every row on page load (grammar_chapter_indexes is a small
  // collection, but there's no reason to pay for it unless this is used).
  const [chapterIndexes, setChapterIndexes] = useState(null); // null = not yet fetched
  const [indexPopoverFor, setIndexPopoverFor] = useState(null); // null | note id

  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const [colorsSnap, sequencesSnap, practiceSnap] = await Promise.all([
          getDoc(doc(db, 'config', 'grammar_categories')),
          getDoc(doc(db, 'config', 'grammar_sequences')),
          getDoc(doc(db, 'config', 'grammar_practice')),
        ]);
        if (practiceSnap.exists()) setPractice(practiceSnap.data());
        if (colorsSnap.exists()) setCategoryColors(colorsSnap.data());
        if (sequencesSnap.exists()) {
          const data = sequencesSnap.data();
          setSequences({ s2: data.s2 || [], s4: data.s4 || [] });
        }
      } catch (err) {
        console.error('Error fetching grammar config:', err);
      }
    };
    fetchConfig();
  }, []);

  useEffect(() => {
    const fetchNotes = async () => {
      try {
        const snap = await getDocs(collection(db, 'grammar_pages'));
        let legacy = 0;
        const fetched = snap.docs.map((d) => {
          const data = d.data();
          const isLegacy = data.htmlContent !== undefined && !Array.isArray(data.blocks) && data.type !== 'landing';
          if (isLegacy) legacy += 1;
          return {
            id: d.id,
            title: data.title || '',
            category: data.category || '',
            topic: data.topic || '',
            noteType: data.type === 'landing' ? 'landing' : 'subtopic',
            blocks: Array.isArray(data.blocks) ? data.blocks : [],
            subtopics: Array.isArray(data.subtopics) ? data.subtopics : [],
            isLegacy,
          };
        });
        fetched.sort((a, b) => (a.topic || a.id).localeCompare(b.topic || b.id) || a.id.localeCompare(b.id));
        setItems(fetched);
        setLegacyCount(legacy);
      } catch (err) {
        console.error('Error fetching grammar notes:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchNotes();
  }, []);

  const handleFieldChange = (idx, field, value) => {
    setItems((prev) => prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item)));
  };

  const handleAddNote = () => setItems((prev) => [emptyNote(), ...prev]);

  const handleRemoveNote = async (idx) => {
    const item = items[idx];
    const confirmed = window.confirm(`¿Borrar "${item.title || item.id}"? Esto NO se puede deshacer — cualquier enlace a este ID quedará roto.`);
    if (!confirmed) return;
    if (!item.isNew) {
      try {
        await deleteDoc(doc(db, 'grammar_pages', item.id));
        invalidateCollectionCache('grammar_pages');
      } catch (err) {
        console.error('Error deleting grammar note:', err);
        alert('Error al borrar.');
        return;
      }
    }
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  // Writes just this one note. `includeBlocks` gates whether `type`/
  // `blocks`/`subtopics` get written at all — a plain top-level "Guardar
  // Cambios" over EVERY row must never silently write `blocks: []` onto an
  // untouched legacy (htmlContent) note, since GrammarNoteViewer treats the
  // mere presence of a `blocks` array as "render the new system" and would
  // start showing a blank page instead of that note's real content. Only a
  // brand-new note (no prior doc to clobber) or an explicit save from the
  // blocks/subtopics modal (the deliberate "convert this note" action) is
  // allowed to write those fields.
  const writeNote = async (item, { includeBlocks = false } = {}) => {
    const payload = { title: item.title, category: item.category, topic: item.topic };
    if (!item.isLegacy || includeBlocks) {
      payload.type = item.noteType;
      payload.blocks = item.blocks;
      payload.subtopics = item.subtopics;
    }
    await setDoc(doc(db, 'grammar_pages', item.id), payload, { merge: !item.isNew });
    invalidateCollectionCache('grammar_pages');
  };

  const handleSaveBlocks = async (idx, blocks) => {
    const item = { ...items[idx], blocks };
    if (!item.id.trim()) throw new Error('Falta el ID de la nota.');
    await writeNote(item, { includeBlocks: true });
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, blocks, isNew: false, isLegacy: false } : it)));
  };

  const handleSaveSubtopics = async (idx, subtopics) => {
    const item = { ...items[idx], subtopics };
    if (!item.id.trim()) throw new Error('Falta el ID de la nota.');
    await writeNote(item, { includeBlocks: true });
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, subtopics, isNew: false, isLegacy: false } : it)));
  };

  const categoryNames = useMemo(
    () => [...new Set(items.map((it) => it.category).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [items]
  );

  const chapterIndexesByNoteId = useMemo(() => {
    const map = new Map();
    (chapterIndexes || []).forEach((ci) => {
      (ci.noteIds || []).forEach((noteId) => {
        if (!map.has(noteId)) map.set(noteId, []);
        map.get(noteId).push(ci);
      });
    });
    return map;
  }, [chapterIndexes]);

  const toggleIndexPopover = async (noteId) => {
    if (indexPopoverFor === noteId) {
      setIndexPopoverFor(null);
      return;
    }
    if (chapterIndexes === null) {
      try {
        const snap = await getDocs(collection(db, 'grammar_chapter_indexes'));
        setChapterIndexes(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      } catch (err) {
        console.error('Error fetching grammar chapter indexes:', err);
        setChapterIndexes([]);
      }
    }
    setIndexPopoverFor(noteId);
  };

  const [exportCategory, setExportCategory] = useState('');
  const [exportedJson, setExportedJson] = useState('');
  const [exportCopyStatus, setExportCopyStatus] = useState('');

  // Reverses writeNote's own shape back into exactly what the bulk uploader
  // expects — "export, amend by hand (or with Claude), paste back into the
  // uploader with its 'permitir actualizar' box checked" is the whole point
  // of this button: nothing here should ever require reshaping by hand.
  // Legacy (htmlContent) notes are skipped — they don't have a blocks/
  // subtopics shape at all, so round-tripping them through this schema
  // would produce JSON the uploader would rightly reject.
  const handleExport = () => {
    setExportCopyStatus('');
    const toExport = items.filter((it) => !it.isLegacy && (!exportCategory || it.category === exportCategory));
    const skippedLegacy = items.filter((it) => it.isLegacy && (!exportCategory || it.category === exportCategory)).length;
    const payload = toExport.map((it) => {
      const note = { id: it.id, title: it.title, category: it.category || '', topic: it.topic || '', type: it.noteType };
      if (it.noteType === 'landing') {
        note.subtopics = it.subtopics;
        if (it.blocks.length > 0) note.blocks = it.blocks;
      } else {
        note.blocks = it.blocks;
      }
      return note;
    });
    const json = JSON.stringify(payload, null, 2);
    setExportedJson(json);
    navigator.clipboard
      ?.writeText(json)
      .then(() => setExportCopyStatus(`✅ ${toExport.length} nota(s) copiada(s) al portapapeles${skippedLegacy > 0 ? ` (${skippedLegacy} en formato antiguo omitida(s))` : ''}.`))
      .catch(() => setExportCopyStatus('⚠️ No se pudo copiar automáticamente — selecciona el texto de abajo y cópialo a mano.'));
  };

  const handleSaveCategoryColors = async (colors) => {
    await setDoc(doc(db, 'config', 'grammar_categories'), colors);
    invalidateDocCache('config', 'grammar_categories');
    setCategoryColors(colors);
  };

  const handleSaveSequence = async (course, rows) => {
    const next = { ...sequences, [course]: rows };
    await setDoc(doc(db, 'config', 'grammar_sequences'), next);
    invalidateDocCache('config', 'grammar_sequences');
    setSequences(next);
  };

  // Only this note's list is written: merge replaces the array and keeps the other notes.
  const handleSavePractice = async (noteId, links) => {
    await setDoc(doc(db, 'config', 'grammar_practice'), { [noteId]: links }, { merge: true });
    invalidateDocCache('config', 'grammar_practice');
    setPractice((prev) => ({ ...prev, [noteId]: links }));
  };

  const handleSaveAll = async () => {
    const newWithoutId = items.find((it) => it.isNew && !it.id.trim());
    if (newWithoutId) {
      alert('Cada nota nueva necesita un ID antes de guardar.');
      return;
    }
    setIsSaving(true);
    try {
      for (const item of items) {
        await writeNote(item);
      }
      setItems((prev) => prev.map((it) => ({ ...it, isNew: false })));
      alert('¡Notas guardadas exitosamente!');
    } catch (err) {
      console.error('Error saving grammar notes:', err);
      alert('Error al guardar.');
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-slate-400 font-bold uppercase tracking-widest animate-pulse">Cargando Notas de Gramática...</div>;
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-8">
      <div className="max-w-[1500px] mx-auto bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="sticky top-0 bg-white border-b border-slate-200 p-6 flex justify-between items-center z-10 shadow-sm">
          <div>
            <h1 className="text-2xl font-black text-slate-800 tracking-tight">Grammar Notes Manager</h1>
            <p className="text-sm font-bold text-slate-400 uppercase tracking-widest mt-1">Gestor de notas de gramática (nuevo sistema de bloques)</p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/admin-grammar-chapter-index"
              className="bg-white hover:bg-slate-50 text-slate-500 border border-slate-200 px-5 py-3 rounded-lg font-black uppercase tracking-widest text-xs transition-colors"
            >
              📚 Índices por Capítulo
            </Link>
            <Link
              to="/admin-grammar-notes-upload"
              className="bg-white hover:bg-slate-50 text-slate-500 border border-slate-200 px-5 py-3 rounded-lg font-black uppercase tracking-widest text-xs transition-colors"
            >
              📤 Subir JSON
            </Link>
            <button
              type="button"
              onClick={() => setColorsModalOpen(true)}
              className="bg-white hover:bg-slate-50 text-slate-500 border border-slate-200 px-5 py-3 rounded-lg font-black uppercase tracking-widest text-xs transition-colors"
            >
              🎨 Colores
            </button>
            <button
              type="button"
              onClick={() => setSequenceModalCourse('s2')}
              className="bg-white hover:bg-slate-50 text-slate-500 border border-slate-200 px-5 py-3 rounded-lg font-black uppercase tracking-widest text-xs transition-colors"
            >
              🧭 Secuencia S2
            </button>
            <button
              type="button"
              onClick={() => setSequenceModalCourse('s4')}
              className="bg-white hover:bg-slate-50 text-slate-500 border border-slate-200 px-5 py-3 rounded-lg font-black uppercase tracking-widest text-xs transition-colors"
            >
              🧭 Secuencia S4
            </button>
            <Link
              to="/admin-daily-plan-gramatica"
              className="bg-white hover:bg-slate-50 text-slate-500 border border-slate-200 px-5 py-3 rounded-lg font-black uppercase tracking-widest text-xs transition-colors"
            >
              ← Secuenciador
            </Link>
            <button
              onClick={handleAddNote}
              className="bg-white hover:bg-slate-50 text-indigo-600 border border-indigo-200 px-5 py-3 rounded-lg font-black uppercase tracking-widest text-xs transition-colors"
            >
              + Agregar Nota
            </button>
            <button
              onClick={handleSaveAll}
              disabled={isSaving}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-lg font-black uppercase tracking-widest text-xs transition-colors disabled:opacity-50"
            >
              {isSaving ? 'Guardando...' : 'Guardar Cambios'}
            </button>
          </div>
        </div>

        {legacyCount > 0 && (
          <div className="p-4 bg-amber-50 border-b-2 border-amber-300">
            <p className="text-xs font-black text-amber-800 uppercase tracking-widest">
              ℹ️ {legacyCount} nota(s) todavía en el formato antiguo (HTML)
            </p>
            <p className="text-xs text-amber-700 mt-1">
              Siguen funcionando exactamente igual — no es necesario migrarlas ahora. Para editarlas con el nuevo sistema de bloques, agrégales un bloque aquí (eso las convierte).
            </p>
          </div>
        )}

        <div className="p-4 bg-indigo-50 border-b-2 border-indigo-200">
          <p className="text-xs font-black text-indigo-800 uppercase tracking-widest mb-2">📤 Exportar notas (para amendar sin perder nada)</p>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={exportCategory}
              onChange={(e) => setExportCategory(e.target.value)}
              className="bg-white border border-indigo-300 rounded-lg p-2 text-xs font-bold text-indigo-800"
            >
              <option value="">Todas las categorías</option>
              {categoryNames.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleExport}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-black uppercase tracking-widest text-xs transition-colors"
            >
              Exportar a JSON
            </button>
            {exportCopyStatus && <span className="text-xs font-bold text-indigo-700">{exportCopyStatus}</span>}
          </div>
          <p className="text-xs text-indigo-700 mt-2">
            Copia el JSON, pídeme que le agregue contenido (p. ej. bloques "Profundiza Más"), y pégalo de vuelta en el Subir JSON con "Permitir actualizar notas existentes" marcado.
          </p>
          {exportedJson && (
            <textarea
              readOnly
              rows={8}
              value={exportedJson}
              onClick={(e) => e.target.select()}
              className="w-full mt-3 font-mono text-[10px] bg-white border border-indigo-200 rounded-lg p-3"
            />
          )}
        </div>

        <div className="grid grid-cols-[repeat(14,minmax(0,1fr))] gap-4 p-4 bg-slate-100 border-b border-slate-200 font-black text-[10px] uppercase tracking-widest text-slate-500 items-center">
          <div className="col-span-3 text-indigo-600">ID</div>
          <div className="col-span-2">Título</div>
          <div className="col-span-2">Categoría</div>
          <div className="col-span-2">Tema</div>
          <div className="col-span-1 text-center">Tipo</div>
          <div className="col-span-2 text-center">Contenido</div>
          <div className="col-span-1 text-center">Índices</div>
          <div className="col-span-1 text-center">Borrar</div>
        </div>

        <div className="divide-y divide-slate-100">
          {items.map((item, idx) => (
            <div key={item.isNew ? `new-${idx}` : item.id} className="grid grid-cols-[repeat(14,minmax(0,1fr))] gap-4 p-2 hover:bg-slate-50 transition-colors items-center">
              <div className="col-span-3">
                {item.isNew ? (
                  <input
                    type="text"
                    value={item.id}
                    onChange={(e) => handleFieldChange(idx, 'id', e.target.value)}
                    placeholder="topico:subtema"
                    className="w-full bg-white border border-indigo-300 focus:ring-2 focus:ring-indigo-500 rounded-md p-2 text-xs font-mono outline-none"
                  />
                ) : (
                  <span className="font-mono text-[10px] text-slate-400 font-bold truncate block px-2" title="El ID no se puede editar una vez guardado — los enlaces de otras notas dependen de él.">
                    {item.id} {item.isLegacy && <span className="text-amber-500">(HTML)</span>}
                  </span>
                )}
              </div>

              <div className="col-span-2">
                <input
                  type="text"
                  value={item.title}
                  onChange={(e) => handleFieldChange(idx, 'title', e.target.value)}
                  className="w-full bg-transparent border-none focus:ring-2 focus:ring-indigo-500 rounded-md p-2 text-xs font-medium outline-none"
                />
              </div>

              <div className="col-span-2">
                <input
                  type="text"
                  value={item.category}
                  onChange={(e) => handleFieldChange(idx, 'category', e.target.value)}
                  placeholder="Opcional"
                  className="w-full bg-transparent border-none focus:ring-2 focus:ring-indigo-500 rounded-md p-2 text-xs font-medium outline-none text-slate-500"
                />
              </div>

              <div className="col-span-2">
                <input
                  type="text"
                  value={item.topic}
                  onChange={(e) => handleFieldChange(idx, 'topic', e.target.value)}
                  placeholder="p. ej. imperfecto"
                  className="w-full bg-transparent border-none focus:ring-2 focus:ring-indigo-500 rounded-md p-2 text-xs font-medium outline-none text-slate-500"
                />
              </div>

              <div className="col-span-1 text-center">
                <select
                  value={item.noteType}
                  onChange={(e) => handleFieldChange(idx, 'noteType', e.target.value)}
                  className="w-full bg-slate-100 border-none rounded-md p-1.5 text-[10px] font-bold outline-none"
                >
                  <option value="subtopic">Subtema</option>
                  <option value="landing">Landing</option>
                </select>
              </div>

              <div className="col-span-2 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setBlocksModalItem(idx)}
                  className="text-[10px] font-black uppercase tracking-widest text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 rounded-lg px-2 py-1.5 border border-indigo-200 transition-colors"
                  title="Editar bloques de contenido"
                >
                  🧩 {item.blocks.length}
                </button>
                <button
                  type="button"
                  onClick={() => setPracticeModalItem(item)}
                  disabled={item.isNew}
                  className="text-[10px] font-black uppercase tracking-widest text-amber-700 hover:text-amber-900 bg-amber-50 hover:bg-amber-100 rounded-lg px-2 py-1.5 border border-amber-200 transition-colors disabled:opacity-30"
                  title="Elegir los círculos y rutas para practicar esta nota"
                >
                  🎯 {(practice[item.id] || []).length}
                </button>
                {item.noteType === 'landing' && (
                  <button
                    type="button"
                    onClick={() => setSubtopicsModalItem(idx)}
                    className="text-[10px] font-black uppercase tracking-widest text-emerald-600 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg px-2 py-1.5 border border-emerald-200 transition-colors"
                    title="Editar lista de subtemas"
                  >
                    📑 {item.subtopics.length}
                  </button>
                )}
              </div>

              <div className="col-span-1 text-center relative">
                <button
                  type="button"
                  onClick={() => toggleIndexPopover(item.id)}
                  disabled={item.isNew}
                  className="text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg px-2 py-1.5 border border-slate-200 transition-colors disabled:opacity-30"
                  title="¿En qué índices por capítulo está esta nota?"
                >
                  📂 {chapterIndexes === null ? '?' : (chapterIndexesByNoteId.get(item.id) || []).length}
                </button>
                {indexPopoverFor === item.id && (
                  <div className="absolute z-20 right-0 top-full mt-1 w-64 bg-white border border-slate-200 rounded-lg shadow-lg p-3 text-left">
                    {(chapterIndexesByNoteId.get(item.id) || []).length === 0 ? (
                      <p className="text-xs text-slate-400 italic">No está en ningún índice por capítulo todavía.</p>
                    ) : (
                      <ul className="space-y-1">
                        {(chapterIndexesByNoteId.get(item.id) || []).map((ci) => (
                          <li key={ci.id} className="text-xs text-slate-600 font-medium">
                            {ci.course.toUpperCase()} — Capítulo {ci.chapter}
                            {ci.title && <span className="text-slate-400"> · {ci.title}</span>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              <div className="col-span-1 text-center">
                <button
                  type="button"
                  onClick={() => handleRemoveNote(idx)}
                  className="text-[10px] font-black uppercase tracking-widest text-rose-500 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg px-2 py-1.5 border border-rose-200 transition-colors"
                >
                  🗑️
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {blocksModalItem !== null && (
        <GrammarNoteBlocksModal
          note={items[blocksModalItem]}
          onClose={() => setBlocksModalItem(null)}
          onSave={(blocks) => handleSaveBlocks(blocksModalItem, blocks)}
        />
      )}
      {subtopicsModalItem !== null && (
        <GrammarLandingSubtopicsModal
          note={items[subtopicsModalItem]}
          onClose={() => setSubtopicsModalItem(null)}
          onSave={(subtopics) => handleSaveSubtopics(subtopicsModalItem, subtopics)}
        />
      )}
      {practiceModalItem && (
        <GrammarPracticeModal
          note={practiceModalItem}
          links={practice[practiceModalItem.id] || []}
          onClose={() => setPracticeModalItem(null)}
          onSave={(links) => handleSavePractice(practiceModalItem.id, links)}
        />
      )}
      {colorsModalOpen && (
        <GrammarCategoryColorsModal
          categories={categoryNames}
          initialColors={categoryColors}
          onClose={() => setColorsModalOpen(false)}
          onSave={handleSaveCategoryColors}
        />
      )}
      {sequenceModalCourse && (
        <GrammarSequenceModal
          course={sequenceModalCourse}
          items={sequences[sequenceModalCourse]}
          categories={categoryNames}
          onClose={() => setSequenceModalCourse(null)}
          onSave={(rows) => handleSaveSequence(sequenceModalCourse, rows)}
        />
      )}
    </div>
  );
};

export default GrammarNotesManager;
