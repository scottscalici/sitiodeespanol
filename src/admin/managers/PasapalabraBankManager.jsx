import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, getDocs, doc, deleteDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { invalidateCollectionCache } from '../../utils/firestoreCache';
import PasapalabraSwitches from './PasapalabraSwitches';
import { LETTER_GAME_SKIP_LETTERS, cluesByLetter } from '../../utils/pasapalabraGame';

// Matches the "aim for 20-30+ per letter" target from the game design — a
// letter under this never gets offered to a student in Silla Azul/Rosco
// (see playableLetters in pasapalabraGame.js), so it's flagged here as the
// thing actually worth fixing, not just a cosmetic low number.
const THIN_LETTER_THRESHOLD = 20;

const PasapalabraBankManager = () => {
  const [clues, setClues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState({ kind: null, key: null }); // {kind:'letter'|'theme', key}
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState({ answer: '', clue: '' });
  const [status, setStatus] = useState('');

  useEffect(() => {
    const loadClues = async () => {
      setLoading(true);
      try {
        const snap = await getDocs(collection(db, 'pasapalabra_clues'));
        setClues(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      } catch (err) {
        console.error('Error loading Pasapalabra clue bank:', err);
      } finally {
        setLoading(false);
      }
    };
    loadClues();
  }, []);

  const byLetter = useMemo(() => cluesByLetter(clues), [clues]);

  const letterCounts = useMemo(() => {
    // Every letter the "empieza" letter-games care about, A-Z minus K/W,
    // even one with zero clues right now — a blank row IS the signal that
    // nothing exists there yet, not something to hide.
    const letters = 'ABCDEFGHIJLMNÑOPQRSTUVXYZ'.split('').filter((l) => !LETTER_GAME_SKIP_LETTERS.has(l));
    return letters.map((letter) => ({ letter, count: byLetter[letter]?.length || 0 }));
  }, [byLetter]);

  const themeCounts = useMemo(() => {
    const counts = {};
    clues.forEach((c) => (c.themes || []).forEach((t) => { counts[t] = (counts[t] || 0) + 1; }));
    return Object.entries(counts).sort(([a], [b]) => a.localeCompare(b, 'es'));
  }, [clues]);

  const visibleClues = useMemo(() => {
    if (view.kind === 'letter') return clues.filter((c) => (c.letter || c.answer?.[0] || '').toUpperCase() === view.key);
    if (view.kind === 'theme') return clues.filter((c) => (c.themes || []).includes(view.key));
    return [];
  }, [clues, view]);

  const handleDelete = async (id) => {
    if (!window.confirm('¿Eliminar esta pista permanentemente?')) return;
    try {
      await deleteDoc(doc(db, 'pasapalabra_clues', id));
      invalidateCollectionCache('pasapalabra_clues');
      setClues((prev) => prev.filter((c) => c.id !== id));
      setStatus('✅ Pista eliminada.');
    } catch (err) {
      console.error('Error deleting Pasapalabra clue:', err);
      setStatus('❌ No se pudo eliminar.');
    }
  };

  const startEdit = (c) => {
    setEditingId(c.id);
    setEditDraft({ answer: c.answer || '', clue: c.clue || '' });
  };

  const saveEdit = async (id) => {
    try {
      const answer = editDraft.answer.trim().toUpperCase();
      await updateDoc(doc(db, 'pasapalabra_clues', id), { answer, clue: editDraft.clue.trim() });
      invalidateCollectionCache('pasapalabra_clues');
      setClues((prev) => prev.map((c) => (c.id === id ? { ...c, answer, clue: editDraft.clue.trim() } : c)));
      setEditingId(null);
      setStatus('✅ Pista actualizada.');
    } catch (err) {
      console.error('Error updating Pasapalabra clue:', err);
      setStatus('❌ No se pudo guardar el cambio.');
    }
  };

  if (loading) {
    return <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-500 font-bold">Cargando banco de pistas...</div>;
  }

  return (
    <div className="min-h-screen bg-slate-50 p-6 md:p-12">
      <div className="max-w-5xl mx-auto">
        <div className="flex justify-between items-start mb-6">
          <h1 className="text-3xl font-black text-slate-800">Pasapalabra — Banco de Pistas</h1>
          <Link to="/admin-pasapalabra-upload" className="shrink-0 text-slate-500 hover:text-slate-800 text-xs font-bold border border-slate-200 px-3 py-1.5 rounded-lg bg-white">
            📥 Importar en Lote
          </Link>
        </div>

        {status && <p className="mb-4 text-sm font-bold text-slate-700">{status}</p>}

        <PasapalabraSwitches />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* LETTERS */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
            <h2 className="text-lg font-black text-slate-800 mb-1">Por Letra ("empieza por")</h2>
            <p className="text-xs text-slate-500 mb-4">Una letra se vuelve jugable en La Silla Azul / El Rosco a partir de {THIN_LETTER_THRESHOLD} pistas.</p>
            <div className="grid grid-cols-5 sm:grid-cols-7 gap-2">
              {letterCounts.map(({ letter, count }) => (
                <button
                  key={letter}
                  onClick={() => setView({ kind: 'letter', key: letter })}
                  className={`rounded-lg p-2 text-center border-2 transition-colors ${
                    view.kind === 'letter' && view.key === letter
                      ? 'border-indigo-500 bg-indigo-50'
                      : count < THIN_LETTER_THRESHOLD
                      ? 'border-rose-200 bg-rose-50 hover:border-rose-400'
                      : 'border-slate-200 bg-slate-50 hover:border-slate-400'
                  }`}
                >
                  <div className="font-black text-slate-800">{letter}</div>
                  <div className={`text-[10px] font-bold ${count < THIN_LETTER_THRESHOLD ? 'text-rose-500' : 'text-slate-500'}`}>{count}</div>
                </button>
              ))}
            </div>
          </div>

          {/* THEMES */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
            <h2 className="text-lg font-black text-slate-800 mb-1">Por Tema</h2>
            <p className="text-xs text-slate-500 mb-4">Usado por Una de Cuatro / Palabras Cruzadas.</p>
            {themeCounts.length === 0 ? (
              <p className="text-xs text-slate-400 italic">Ninguna pista tiene un tema todavía.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {themeCounts.map(([theme, count]) => (
                  <button
                    key={theme}
                    onClick={() => setView({ kind: 'theme', key: theme })}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold border-2 transition-colors ${
                      view.kind === 'theme' && view.key === theme
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-400'
                    }`}
                  >
                    {theme} <span className="text-slate-400">({count})</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* CLUE LIST */}
        {view.kind && (
          <div className="mt-6 bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-black text-slate-800">
                {view.kind === 'letter' ? `Letra "${view.key}"` : `Tema "${view.key}"`} — {visibleClues.length} pista(s)
              </h2>
              <button onClick={() => setView({ kind: null, key: null })} className="text-xs font-bold text-slate-500 hover:text-slate-800">✕ Cerrar</button>
            </div>
            {visibleClues.length === 0 ? (
              <p className="text-sm text-slate-400 italic">No hay pistas aquí todavía.</p>
            ) : (
              <div className="space-y-2">
                {visibleClues.map((c) => (
                  <div key={c.id} className="border border-slate-200 rounded-lg p-3">
                    {editingId === c.id ? (
                      <div className="space-y-2">
                        <input
                          value={editDraft.answer}
                          onChange={(e) => setEditDraft((d) => ({ ...d, answer: e.target.value }))}
                          className="w-full font-black text-sm border border-slate-300 rounded-lg px-2 py-1 uppercase"
                        />
                        <textarea
                          value={editDraft.clue}
                          onChange={(e) => setEditDraft((d) => ({ ...d, clue: e.target.value }))}
                          rows="2"
                          className="w-full text-sm border border-slate-300 rounded-lg px-2 py-1"
                        />
                        <div className="flex gap-2">
                          <button onClick={() => saveEdit(c.id)} className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg">Guardar</button>
                          <button onClick={() => setEditingId(null)} className="text-xs font-bold text-slate-500 px-3 py-1.5">Cancelar</button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-black text-slate-800">{c.answer} <span className="text-[10px] font-bold text-slate-400 uppercase">({c.type || 'empieza'} · {c.letter})</span></p>
                          <p className="text-sm text-slate-600">{c.clue}</p>
                          {c.split && <p className="text-xs text-slate-400 font-mono mt-1">{c.split}</p>}
                        </div>
                        <div className="flex gap-2 shrink-0">
                          <button onClick={() => startEdit(c)} className="text-xs font-bold text-indigo-600 hover:text-indigo-800">✏️ Editar</button>
                          <button onClick={() => handleDelete(c.id)} className="text-xs font-bold text-rose-600 hover:text-rose-800">🗑️ Borrar</button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default PasapalabraBankManager;
