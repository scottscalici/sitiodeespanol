import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, addDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { invalidateCollectionCache } from '../../utils/firestoreCache';
import { isNonEmptyString } from '../../utils/validateQuestion';

const VALID_TYPES = new Set(['empieza', 'contiene']);

// A clue entry never has a chosen id — unlike practice cards/calentamientos,
// nothing elsewhere ever links to one specific clue by id, and the SAME
// answer legitimately gets more than one clue over time (several different
// clues all for PICASSO, say), so a human-chosen id would just be friction.
// Auto-id (addDoc) sidesteps that entirely.
const clueLabel = (item, idx) => `Pista ${idx + 1}${item?.answer ? ` ("${item.answer}")` : ''}`;

const validateClue = (item, idx) => {
  const label = clueLabel(item, idx);
  if (!item || typeof item !== 'object') return [`${label}: no es un objeto válido.`];
  const errors = [];
  if (!isNonEmptyString(item.answer)) errors.push(`${label}: falta "answer".`);
  if (!isNonEmptyString(item.clue)) errors.push(`${label}: falta "clue".`);
  if (item.type !== undefined && !VALID_TYPES.has(item.type)) {
    errors.push(`${label}: "type" debe ser "empieza" o "contiene" si se incluye.`);
  }
  if (item.letter !== undefined && (typeof item.letter !== 'string' || item.letter.length !== 1)) {
    errors.push(`${label}: "letter" debe ser una sola letra si se incluye.`);
  }
  if (item.themes !== undefined && !Array.isArray(item.themes)) {
    errors.push(`${label}: "themes" debe ser un arreglo de texto si se incluye.`);
  }
  if (item.split !== undefined && item.split !== null && typeof item.split !== 'string') {
    errors.push(`${label}: "split" debe ser texto (ej. "PI-CASSO") si se incluye.`);
  }
  if (item.alternates !== undefined && !Array.isArray(item.alternates)) {
    errors.push(`${label}: "alternates" debe ser un arreglo de texto si se incluye.`);
  }
  return errors;
};

const PasapalabraClueUploader = () => {
  const [jsonInput, setJsonInput] = useState('');
  const [status, setStatus] = useState('');
  const [errors, setErrors] = useState([]);
  const [loading, setLoading] = useState(false);

  const handleUpload = async () => {
    setStatus('');
    setErrors([]);

    if (!jsonInput.trim()) {
      setErrors(['Pega el JSON primero.']);
      return;
    }
    let parsedData;
    try {
      parsedData = JSON.parse(jsonInput);
    } catch (e) {
      setErrors([`JSON inválido: ${e.message}`]);
      return;
    }
    if (!Array.isArray(parsedData)) {
      setErrors(['El JSON debe ser un arreglo [ ] de objetos.']);
      return;
    }

    const shapeErrors = parsedData.flatMap((item, idx) => validateClue(item, idx));
    if (shapeErrors.length > 0) {
      setErrors(shapeErrors);
      return;
    }

    setLoading(true);
    try {
      setStatus('Subiendo a Firestore...');
      const clueBankRef = collection(db, 'pasapalabra_clues');
      for (const item of parsedData) {
        const answer = item.answer.trim().toUpperCase();
        await addDoc(clueBankRef, {
          answer,
          clue: item.clue.trim(),
          // The explicit letter (set for a 'contiene' clue like Frida Kahlo
          // -> F) always wins over the auto-derived first letter.
          letter: (item.letter || answer[0] || '').toUpperCase(),
          type: item.type || 'empieza',
          themes: item.themes || [],
          split: item.split || null,
          alternates: item.alternates || [],
          createdAt: new Date().toISOString(),
        });
      }
      invalidateCollectionCache('pasapalabra_clues');

      setStatus(`✅ ¡Éxito! Se subieron ${parsedData.length} pista(s) a Firestore.`);
      setJsonInput('');
    } catch (error) {
      console.error('Error uploading Pasapalabra clues:', error);
      setErrors([`Error al subir: ${error.message}`]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-6 md:p-12">
      <div className="max-w-4xl mx-auto bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
        <div className="flex justify-between items-start mb-2">
          <h1 className="text-3xl font-black text-slate-800">Pasapalabra — Banco de Pistas (Bulk Uploader)</h1>
          <Link to="/admin-pasapalabra-bank" className="shrink-0 text-slate-500 hover:text-slate-800 text-xs font-bold border border-slate-200 px-3 py-1.5 rounded-lg">
            ← Banco de Pistas
          </Link>
        </div>
        <p className="text-slate-500 font-medium mb-6">
          Pega tu arreglo JSON completo abajo — un objeto por pista, sin importar si viene de un paquete temático
          (~15), un paquete por letra (~10), o un rosco completo (25, A–Z): la forma es siempre la misma.
          Ninguna pista necesita <code className="bg-slate-100 px-1 rounded">"letter"</code> ni{' '}
          <code className="bg-slate-100 px-1 rounded">"type"</code> — <code className="bg-slate-100 px-1 rounded">letter</code> se calcula
          sola de la primera letra de <code className="bg-slate-100 px-1 rounded">"answer"</code>, y{' '}
          <code className="bg-slate-100 px-1 rounded">type</code> es <code className="bg-slate-100 px-1 rounded">"empieza"</code> por
          defecto. Incluye <code className="bg-slate-100 px-1 rounded">"letter"</code> solo para una pista{' '}
          <code className="bg-slate-100 px-1 rounded">"contiene"</code> (ej. Frida Kahlo bajo la letra F). Una respuesta que empiece con
          K o W puede seguir viviendo en un paquete temático (ej. KIWI en un paquete de frutas) — simplemente nunca aparecerá en los
          juegos de letras (La Silla Azul, El Rosco), que las saltan automáticamente. Este importador nunca sobrescribe nada — cada
          pista se guarda como un documento nuevo, incluso si la misma <code className="bg-slate-100 px-1 rounded">answer</code> ya
          tiene otra pista guardada.
        </p>

        <textarea
          rows="14"
          value={jsonInput}
          onChange={(e) => setJsonInput(e.target.value)}
          placeholder={
            '[\n' +
            '  {\n' +
            '    "answer": "PICASSO",\n' +
            '    "clue": "Pintor español que pintó el Guernica.",\n' +
            '    "themes": ["artistas"],\n' +
            '    "split": "PI-CASSO"\n' +
            '  },\n' +
            '  {\n' +
            '    "answer": "KIWI",\n' +
            '    "clue": "Fruta verde y peluda por fuera.",\n' +
            '    "themes": ["frutas"]\n' +
            '  }\n' +
            ']'
          }
          className="w-full font-mono text-xs bg-slate-100 border border-slate-200 rounded-xl p-4 mb-4 focus:ring-2 focus:ring-indigo-500 outline-none"
        ></textarea>

        {errors.length > 0 && (
          <div className="mb-6 p-4 bg-rose-50 border border-rose-300 rounded-xl max-h-64 overflow-y-auto">
            <p className="text-xs font-black text-rose-800 uppercase tracking-widest mb-2">❌ {errors.length} error(es) — nada se ha subido todavía</p>
            <ul className="list-disc list-inside space-y-1">
              {errors.map((e, i) => (
                <li key={i} className="text-xs text-rose-700 font-mono">
                  {e}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex items-center justify-between">
          <button
            onClick={handleUpload}
            disabled={loading}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-black px-8 py-3 rounded-xl uppercase tracking-widest text-xs transition-colors disabled:opacity-50 shadow-sm"
          >
            {loading ? 'Subiendo...' : 'Subir Pistas a Firebase'}
          </button>
          {status && <p className="text-sm font-bold text-slate-700">{status}</p>}
        </div>
      </div>
    </div>
  );
};

export default PasapalabraClueUploader;
