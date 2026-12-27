import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BOX, FIELD, SMALL, WEEKDAYS } from '../shared/puzzleAdmin';
import {
  PAIRS, addedAt, emptyPuzzle, isOpen, maxPoints, move, pairError, puzzleErrors, readJson, toPuzzle, weeksLeft, wordsOf,
} from '../../utils/colada';
import { fetchAllPuzzles, fetchSettings, newId, saveAll } from '../../utils/coladaData';
import { formatDate, plain, today } from '../../utils/misterio';

const MAIN = 'bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-sm font-bold px-4 py-2.5 rounded-lg';
const SAVE = 'bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-sm font-bold px-5 py-2.5 rounded-lg';
const NUMBERS = [
  ['pointsPerWord', 'Puntos por palabra'],
  ['pointsHint', 'Puntos que cuesta la ayuda de una pareja'],
  ['pointsFinish', 'Puntos por terminar el puzzle'],
];

function Settings({ settings, onSave, saving }) {
  const [draft, setDraft] = useState(settings);
  const set = (key, value) => setDraft((d) => ({ ...d, [key]: value }));
  const toggle = (day) => set('days', draft.days.includes(day) ? draft.days.filter((d) => d !== day) : [...draft.days, day].sort());
  const valid = draft.name.trim() && draft.days.length && draft.start
    && NUMBERS.every(([key]) => Number.isInteger(draft[key]) && draft[key] >= 0) && draft.pointsHint <= draft.pointsPerWord;

  return (
    <details className={BOX}>
      <summary className="cursor-pointer text-lg font-black text-slate-800">⚙️ Ajustes</summary>
      <fieldset className="mt-4">
        <legend className="text-xs font-bold text-slate-600">Días en que abre un puzzle</legend>
        <div className="flex flex-wrap gap-2 mt-1">
          {[1, 2, 3, 4, 5, 6, 0].map((day) => (
            <label key={day} className={`${SMALL} inline-flex items-center gap-2 cursor-pointer`}>
              <input type="checkbox" checked={draft.days.includes(day)} onChange={() => toggle(day)} className="accent-indigo-600" />
              {WEEKDAYS[day]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid sm:grid-cols-2 gap-4 mt-4">
        <label className="text-xs font-bold text-slate-600">
          Nombre del juego
          <input value={draft.name} onChange={(e) => set('name', e.target.value)} className={`${FIELD} block w-full mt-1`} />
        </label>
        <label className="text-xs font-bold text-slate-600">
          No abrir ninguno antes del
          <input type="date" value={draft.start} onChange={(e) => set('start', e.target.value)} className={`${FIELD} block w-full mt-1`} />
        </label>
        {NUMBERS.map(([key, label]) => (
          <label key={key} className="text-xs font-bold text-slate-600">
            {label}
            <input
              type="number"
              min={0}
              value={draft[key]}
              onChange={(e) => set(key, e.target.value === '' ? '' : Number(e.target.value))}
              className={`${FIELD} block w-full mt-1`}
            />
          </label>
        ))}
      </div>
      {valid && <p className="text-sm font-bold text-slate-700 mt-3!">Un puzzle completo sin ayuda vale {maxPoints(draft)} puntos.</p>}
      <p className="text-xs text-slate-500 mt-3!">Al guardar, los puzzles de la cola toman sus fechas nuevas. Los que ya abrieron y los fijados no se mueven.</p>
      <button onClick={() => onSave({ ...draft, name: draft.name.trim() })} disabled={!valid || saving} className={`${MAIN} mt-3`}>Guardar ajustes</button>
    </details>
  );
}

function Importer({ puzzles, onImport, saving }) {
  const [json, setJson] = useState('');
  const [errors, setErrors] = useState([]);
  const [note, setNote] = useState('');

  const load = async () => {
    const found = readJson(json, puzzles);
    setErrors(found.errors);
    setNote('');
    if (found.errors.length) return;
    if (found.puzzles.length && !(await onImport(found.puzzles))) return;
    setJson('');
    setNote([
      found.puzzles.length > 0 && `✅ ${found.puzzles.length === 1 ? 'Se añadió 1 puzzle' : `Se añadieron ${found.puzzles.length} puzzles`} al final de la cola.`,
      found.repeated.length > 0 && `Ya ${found.repeated.length === 1 ? 'tenías este' : 'tenías estos'}: ${found.repeated.map((p) => `+${p.letter}`).join(', ')}.`,
    ].filter(Boolean).join(' '));
  };

  return (
    <details className={BOX}>
      <summary className="cursor-pointer text-lg font-black text-slate-800">📥 Importar puzzles (JSON)</summary>
      <textarea
        value={json}
        onChange={(e) => setJson(e.target.value)}
        rows="10"
        aria-label="JSON de los puzzles"
        placeholder={'[\n  { "letter": "B", "pairs": [\n    {"first": {"answer": "AÑO", "clue": "Tiene doce meses."},\n     "second": {"answer": "BAÑO", "clue": "El cuarto de la casa donde te duchas."}}\n  ]}\n]'}
        className={`${FIELD} w-full mt-3 font-mono text-xs!`}
      />
      {errors.length > 0 && (
        <div role="alert" className="mt-2 p-3 rounded-lg bg-rose-50 border border-rose-300 text-sm text-rose-800">
          <p className="font-black m-0!">No se importó nada. Corrige esto:</p>
          <ul className="mt-1 list-disc pl-5">{errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3 mt-3">
        <button onClick={load} disabled={!json.trim() || saving} className={MAIN}>Revisar e importar</button>
        <span role="status" className="text-sm font-bold text-slate-700">{note}</span>
      </div>
    </details>
  );
}

const Marked = ({ pair, letter }) => {
  const at = addedAt(pair.first.answer, pair.second.answer, letter);
  const word = pair.second.answer;
  return (
    <span className="font-black tracking-wide uppercase">
      {pair.first.answer} / {word.slice(0, at)}
      <span className="text-rose-600">{word[at]}</span>
      {word.slice(at + 1)}
    </span>
  );
};

function PairFields({ index, pair, letter, onChange }) {
  const error = letter ? pairError(pair, letter) : '';
  const written = pair.first.answer && pair.second.answer;
  return (
    <li className="border border-slate-200 rounded-xl p-3 sm:p-4">
      <p className="text-sm text-slate-600 m-0!">
        {index + 1}. {written && letter && !error ? <Marked pair={pair} letter={letter} /> : <span className={written ? 'font-bold text-rose-700' : ''}>{written && error ? `Ojo: ${error}.` : 'Pareja sin terminar'}</span>}
      </p>
      {['first', 'second'].map((which) => {
        const word = pair[which];
        const set = (fields) => onChange({ ...pair, [which]: { ...word, ...fields } });
        const label = which === 'first' ? 'Primera palabra' : `Con la ${letter || 'letra'}`;
        return (
          <div key={which} className="grid sm:grid-cols-[11rem_1fr] gap-2 mt-2">
            <input value={word.answer} onChange={(e) => set({ answer: e.target.value })} placeholder={label} aria-label={`Pareja ${index + 1}: ${label}`} className={`${FIELD} uppercase font-black`} />
            <div>
              <textarea value={word.clue} onChange={(e) => set({ clue: e.target.value })} rows="1" placeholder="Pista" aria-label={`Pareja ${index + 1}: pista, ${label}`} className={`${FIELD} block w-full field-sizing-content`} />
              {word.alternates.length > 0 && <p className="text-xs text-slate-500 mt-1!">Otras respuestas, solo para el banco: {word.alternates.join(', ')}</p>}
            </div>
          </div>
        );
      })}
    </li>
  );
}

function Editor({ draft, onChange, onSave, onClose, saving }) {
  const clean = toPuzzle(draft);
  const errors = puzzleErrors(clean);
  return (
    <>
      <label className="block text-xs font-bold text-slate-600 mt-3">
        Letra
        <input
          value={draft.letter}
          onChange={(e) => onChange({ ...draft, letter: plain(e.target.value).slice(-1) })}
          className={`${FIELD} block w-16 mt-1 text-center uppercase text-xl! font-black`}
        />
      </label>
      <ol className="mt-3 space-y-3 list-none p-0">
        {draft.pairs.map((pair, i) => (
          <PairFields key={i} index={i} pair={pair} letter={clean.letter} onChange={(next) => onChange({ ...draft, pairs: draft.pairs.map((p, j) => (j === i ? next : p)) })} />
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-3 mt-4">
        <button onClick={() => onSave({ ...draft, ...clean })} disabled={errors.length > 0 || saving} className={SAVE}>{saving ? 'Guardando...' : 'Guardar puzzle'}</button>
        <button onClick={onClose} className={SMALL}>Descartar</button>
        {errors.length > 0 && <span className="text-sm text-slate-600">{errors.length === 1 ? errors[0] : `Faltan ${errors.length} cosas por corregir.`}</span>}
      </div>
    </>
  );
}

function QueueRow({ puzzle, now, first, last, saving, onMove, onPin, onEdit, onRemove }) {
  const [choosing, setChoosing] = useState(false);
  const open = isOpen(puzzle, now);
  return (
    <li className="py-3">
      <div className="flex gap-3">
        <span className="shrink-0 w-11 h-11 rounded-lg bg-indigo-600 text-white font-black text-lg flex items-center justify-center">+{puzzle.letter}</span>
        <div className="flex-1 min-w-0">
          <p className="m-0! font-bold text-slate-800">
            {formatDate(puzzle.date)}
            {open && <span className="ml-2 text-xs text-emerald-700">ya abrió</span>}
            {!open && puzzle.pinned && <span className="ml-2 text-xs text-indigo-700">📌 fijado</span>}
          </p>
          <p className="m-0! text-sm text-slate-600">{wordsOf(puzzle).join(' · ')}</p>
          <div className="flex flex-wrap gap-2 mt-2">
            {!open && !puzzle.pinned && (
              <>
                <button onClick={() => onMove(-1)} disabled={first || saving} aria-label={`Adelantar +${puzzle.letter}`} className={`${SMALL} disabled:opacity-30`}>↑</button>
                <button onClick={() => onMove(1)} disabled={last || saving} aria-label={`Atrasar +${puzzle.letter}`} className={`${SMALL} disabled:opacity-30`}>↓</button>
              </>
            )}
            {!open && (puzzle.pinned
              ? <button onClick={() => onPin(null)} disabled={saving} className={SMALL}>Volver a la cola</button>
              : <button onClick={() => setChoosing((c) => !c)} aria-expanded={choosing} className={SMALL}>📌 Fijar fecha</button>)}
            <Link to={`/juegos/colada/${puzzle.id}`} className={`${SMALL} inline-flex items-center`}>👁️ Ver</Link>
            <button onClick={onEdit} className={SMALL}>✏️ Editar</button>
            <button onClick={onRemove} disabled={saving} className={`${SMALL} text-rose-700!`}>🗑️ Borrar</button>
          </div>
          {choosing && !puzzle.pinned && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (await onPin(new FormData(e.currentTarget).get('date'))) setChoosing(false);
              }}
              className="flex flex-wrap items-center gap-2 mt-2"
            >
              <input type="date" name="date" min={now} defaultValue={puzzle.date} required aria-label={`Fecha para +${puzzle.letter}`} className={FIELD} />
              <button type="submit" disabled={saving} className={SMALL}>Fijar</button>
            </form>
          )}
        </div>
      </div>
    </li>
  );
}

export default function ColadaManager() {
  const [data, setData] = useState(null); // { puzzles, settings }
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState(null);
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);
  const editor = useRef(null);

  useEffect(() => {
    Promise.all([fetchAllPuzzles(), fetchSettings()])
      .then(([puzzles, settings]) => setData({ puzzles, settings }))
      .catch((err) => {
        console.error('Error loading La Letra Colada:', err);
        setFailed(true);
      });
  }, []);

  if (failed) return <div className="min-h-screen bg-slate-50 p-12 text-center font-bold text-rose-700">No se pudo cargar la página. Vuelve a abrirla.</div>;
  if (!data) return <div className="min-h-screen bg-slate-50 p-12 text-center font-bold text-slate-500">Cargando...</div>;

  const now = today();
  const { puzzles, settings } = data;
  const waiting = puzzles.filter((p) => !isOpen(p, now));
  const past = puzzles.filter((p) => isOpen(p, now)).reverse();
  const line = waiting.filter((p) => !p.pinned);
  const weeks = weeksLeft(puzzles, settings, now);
  const last = Math.max(-1, ...waiting.map((p) => p.order));

  // Every change is saved at once, with all the dates. Resolves to whether it worked.
  const save = async (next, done, { newSettings = settings, ...what } = {}) => {
    setSaving(true);
    setStatus('');
    try {
      const saved = await saveAll(next, newSettings, what);
      setData({ puzzles: saved, settings: newSettings });
      setStatus(done);
      return true;
    } catch (err) {
      console.error('Error saving La Letra Colada:', err);
      setStatus('❌ No se pudo guardar. Intenta de nuevo.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const add = (found) => save([...puzzles, ...found.map((p, i) => ({ ...p, id: newId(), order: last + 1 + i }))], '');

  const pin = (puzzle, date) => {
    if (date) {
      const other = puzzles.find((p) => p.id !== puzzle.id && p.date === date && (p.pinned || isOpen(p, now)));
      if (other) {
        setStatus(`❌ El ${formatDate(date)} ya tiene el puzzle +${other.letter}.`);
        return false;
      }
      if (date <= now && !window.confirm('Con la fecha de hoy, el puzzle abre en cuanto lo guardes. ¿Fijarlo?')) return false;
    }
    const next = puzzles.map((p) => (p.id === puzzle.id ? { ...p, pinned: !!date, ...(date ? { date } : {}) } : p));
    return save(next, date ? `✅ +${puzzle.letter} abre el ${formatDate(date)}.` : `✅ +${puzzle.letter} volvió a la cola.`, { changed: [puzzle.id] });
  };

  const edit = (puzzle) => {
    setStatus('');
    setDraft(puzzle);
    editor.current?.scrollIntoView({ behavior: 'smooth' });
  };
  const saveDraft = async (puzzle) => {
    if (puzzle.id && isOpen(puzzle, now) && !window.confirm('Este puzzle ya está abierto y puede haber estudiantes jugándolo. ¿Guardar los cambios?')) return;
    const next = puzzle.id ? puzzles.map((p) => (p.id === puzzle.id ? puzzle : p)) : [...puzzles, { ...puzzle, id: newId(), order: last + 1 }];
    if (await save(next, `✅ +${puzzle.letter} guardado.`, { changed: [puzzle.id] })) setDraft(null);
  };
  const remove = async (puzzle) => {
    if (!window.confirm(`¿Borrar +${puzzle.letter} (${wordsOf(puzzle).join(', ')})?`)) return;
    if ((await save(puzzles.filter((p) => p.id !== puzzle.id), `+${puzzle.letter} borrado.`, { removed: [puzzle.id] })) && draft?.id === puzzle.id) setDraft(null);
  };

  const row = (puzzle) => (
    <QueueRow
      key={puzzle.id}
      puzzle={puzzle}
      now={now}
      first={line[0]?.id === puzzle.id}
      last={line.at(-1)?.id === puzzle.id}
      saving={saving}
      onMove={(step) => save(move(puzzles, puzzle.id, step, now), '')}
      onPin={(date) => pin(puzzle, date)}
      onEdit={() => edit(puzzle)}
      onRemove={() => remove(puzzle)}
    />
  );

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6 md:p-12 text-left">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl! font-black! text-slate-800 m-0! mb-6!">➕ {settings.name}</h1>

        <section className={BOX}>
          <h2 className="text-lg! font-black! text-slate-800 m-0!">Cola de puzzles</h2>
          <p className={`mt-1! text-sm font-bold ${weeks < 2 ? 'text-amber-800' : 'text-slate-600'}`}>
            {weeks < 2 && '⚠️ '}
            {waiting.length === 0 ? 'No queda ningún puzzle en la cola.' : `${waiting.length === 1 ? 'Queda 1 puzzle' : `Quedan ${waiting.length} puzzles`}: ${weeks === 1 ? '1 semana' : `${weeks.toLocaleString('es', { maximumFractionDigits: 1 })} semanas`}.`}
            {weeks < 2 && ' Añade más pronto.'}
          </p>
          <p role="status" className="m-0! mt-1! text-sm font-bold text-slate-700">{saving ? 'Guardando...' : status}</p>
          <ul className="mt-2 divide-y divide-slate-100">{waiting.map(row)}</ul>
          {past.length > 0 && (
            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-bold text-slate-600">Ya abiertos ({past.length})</summary>
              <ul className="divide-y divide-slate-100">{past.map(row)}</ul>
            </details>
          )}
        </section>

        <section ref={editor} className={BOX}>
          <h2 className="text-lg! font-black! text-slate-800 m-0!">{draft?.id ? `Editar +${draft.letter}` : 'Puzzle nuevo'}</h2>
          {draft ? (
            <Editor draft={draft} onChange={setDraft} onSave={saveDraft} onClose={() => setDraft(null)} saving={saving} />
          ) : (
            <>
              <p className="text-sm text-slate-600 mt-1!">Una letra y {PAIRS} parejas: la segunda palabra es la primera más esa letra.</p>
              <button onClick={() => { setStatus(''); setDraft(emptyPuzzle()); }} className={`${MAIN} mt-2`}>➕ Escribir uno</button>
            </>
          )}
        </section>

        <Importer puzzles={puzzles} onImport={add} saving={saving} />
        <Settings settings={settings} onSave={(newSettings) => save(puzzles, '✅ Ajustes guardados.', { newSettings })} saving={saving} />
      </div>
    </div>
  );
}
