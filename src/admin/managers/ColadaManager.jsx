import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BOX, FIELD, SMALL, WEEKDAYS } from '../shared/puzzleAdmin';
import {
  PAIRS, addedAt, emptyPuzzle, findPairs, isOpen, maxPoints, move, pairError, puzzleErrors, readJson, toPuzzle, weeksLeft, wordsOf,
} from '../../utils/colada';
import { checkBank, fetchAllPuzzles, fetchSettings, newId, saveAll } from '../../utils/coladaData';
import { getCachedCollection } from '../../utils/firestoreCache';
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

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const cluesFor = (n) => count(n, 'pista', 'pistas');

// The words that could go to El Rosco's clue bank. `skipped` holds the places of the ones
// the teacher unticked.
const chosenWords = (words, skipped) => words.filter((w, i) => !w.repeated && !skipped.includes(i));

function BankWords({ words, skipped, onChange }) {
  const repeated = words.filter((w) => w.repeated);
  return (
    <fieldset className="mt-3 border border-slate-200 rounded-xl p-3 sm:p-4">
      <legend className="px-1 text-sm font-black text-slate-800">📚 Pistas para el banco de El Rosco</legend>
      {repeated.length < words.length && <p className="m-0! text-xs text-slate-600">Quita las que no quieras. Cada una va con su propia primera letra.</p>}
      <ul className="mt-2 list-none p-0 divide-y divide-slate-100">
        {words.map((word, i) => !word.repeated && (
          <li key={i}>
            <label className="flex items-start gap-3 py-2 cursor-pointer text-sm text-slate-700">
              <input
                type="checkbox"
                checked={!skipped.includes(i)}
                onChange={() => onChange(skipped.includes(i) ? skipped.filter((j) => j !== i) : [...skipped, i])}
                className="mt-1 w-4 h-4 accent-indigo-600"
              />
              <span className="min-w-0">
                <span className="font-black text-slate-900">{word.answer}</span> {word.clue}
                {word.alternates.length > 0 && <span className="block text-xs text-slate-500">También vale: {word.alternates.join(', ')}</span>}
              </span>
            </label>
          </li>
        ))}
      </ul>
      {repeated.length > 0 && <p className="mt-2! text-xs font-bold text-slate-600">Ya están en el banco: {repeated.map((w) => w.answer).join(', ')}.</p>}
    </fieldset>
  );
}

function Importer({ puzzles, onImport, saving }) {
  const [json, setJson] = useState('');
  const [errors, setErrors] = useState([]);
  const [review, setReview] = useState(null); // { puzzles, repeated, words, skipped }
  const [checking, setChecking] = useState(false);
  const [note, setNote] = useState('');

  const type = (value) => {
    setJson(value);
    setReview(null);
    setErrors([]);
    setNote('');
  };
  // Nothing is saved yet: first the pairs, then which words the bank already has.
  const check = async () => {
    const found = readJson(json, puzzles);
    setErrors(found.errors);
    setNote('');
    if (found.errors.length) return;
    setChecking(true);
    try {
      setReview({ ...found, words: await checkBank([...found.puzzles, ...found.repeated]), skipped: [] });
    } catch (err) {
      console.error('Error reading the clue bank:', err);
      setNote('❌ No se pudo revisar el banco de pistas. Intenta de nuevo.');
    } finally {
      setChecking(false);
    }
  };

  const chosen = review ? chosenWords(review.words, review.skipped) : [];
  const parts = review && [review.puzzles.length > 0 && count(review.puzzles.length, 'puzzle', 'puzzles'), chosen.length > 0 && cluesFor(chosen.length)].filter(Boolean);
  const load = async () => {
    if (!(await onImport(review.puzzles, chosen))) {
      setNote('❌ No se pudo guardar. Intenta de nuevo.');
      return;
    }
    type('');
    setNote(`✅ Importado: ${parts.join(' y ')}.${review.puzzles.length ? ' Los puzzles están al final de la cola.' : ''}`);
  };

  return (
    <details className={BOX}>
      <summary className="cursor-pointer text-lg font-black text-slate-800">📥 Importar puzzles (JSON)</summary>
      <textarea
        value={json}
        onChange={(e) => type(e.target.value)}
        disabled={checking || saving}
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
      {review && (
        <div className="mt-2">
          {review.puzzles.length > 0 && <p className="m-0! text-sm font-bold text-slate-800">Para la cola: {review.puzzles.map((p) => `+${p.letter}`).join(', ')}.</p>}
          {review.repeated.length > 0 && <p className="m-0! text-sm font-bold text-slate-800">Ya {review.repeated.length === 1 ? 'tenías este puzzle' : 'tenías estos puzzles'}: {review.repeated.map((p) => `+${p.letter}`).join(', ')}.</p>}
          <BankWords words={review.words} skipped={review.skipped} onChange={(skipped) => setReview({ ...review, skipped })} />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3 mt-3">
        {review
          ? <button onClick={load} disabled={!parts.length || saving} className={SAVE}>{parts.length ? `Importar ${parts.join(' y ')}` : 'No hay nada nuevo'}</button>
          : <button onClick={check} disabled={!json.trim() || checking || saving} className={MAIN}>{checking ? 'Revisando...' : 'Revisar'}</button>}
        <span role="status" className="text-sm font-bold text-slate-700">{note}</span>
      </div>
    </details>
  );
}

// The same choice for a puzzle that is already saved.
function BankPanel({ puzzle, onAdd, saving }) {
  const [words, setWords] = useState(null);
  const [skipped, setSkipped] = useState([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    checkBank([puzzle]).then(setWords, (err) => {
      console.error('Error reading the clue bank:', err);
      setFailed(true);
    });
  }, [puzzle]);

  if (!words) return <p className="mt-2! text-sm font-bold text-slate-600">{failed ? '❌ No se pudo revisar el banco de pistas. Ciérralo y vuelve a abrirlo.' : 'Revisando el banco...'}</p>;
  const chosen = chosenWords(words, skipped);
  return (
    <>
      <BankWords words={words} skipped={skipped} onChange={setSkipped} />
      {chosen.length > 0 && <button onClick={() => onAdd(chosen)} disabled={saving} className={`${SAVE} mt-3`}>Añadir {cluesFor(chosen.length)} al banco</button>}
    </>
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

// One letter's pairs. The teacher ticks up to five, picks a clue for each word, and they
// open in the editor.
function LetterPairs({ letter, pairs, onUse }) {
  const [picked, setPicked] = useState([]); // places in `pairs`, in the order ticked
  const [clues, setClues] = useState({}); // which clue, by word
  const clueOf = (word) => word.clues[clues[word.answer] || 0];
  const toDraft = (word) => ({ answer: word.answer, ...clueOf(word) });
  const words = picked.flatMap((i) => [pairs[i].first.answer, pairs[i].second.answer]);

  return (
    <details className="border border-slate-200 rounded-xl p-3 sm:p-4">
      <summary className="cursor-pointer font-black text-slate-800">
        +{letter} <span className="font-bold text-sm text-slate-600">{count(pairs.length, 'pareja', 'parejas')}</span>
      </summary>
      <ul className="mt-2 list-none p-0 divide-y divide-slate-100">
        {pairs.map((pair, i) => {
          const isPicked = picked.includes(i);
          const clash = !isPicked && [pair.first, pair.second].some((w) => words.includes(w.answer));
          return (
            <li key={`${pair.first.answer} ${pair.second.answer}`} className="py-2.5">
              <label className={`inline-flex items-center gap-3 min-h-9 text-sm text-slate-900 ${clash ? 'opacity-50' : 'cursor-pointer'}`}>
                <input
                  type="checkbox"
                  checked={isPicked}
                  disabled={!isPicked && (clash || picked.length === PAIRS)}
                  onChange={() => setPicked(isPicked ? picked.filter((j) => j !== i) : [...picked, i])}
                  className="w-4 h-4 accent-indigo-600"
                />
                <Marked pair={pair} letter={letter} />
                {clash && <span className="text-xs">ya elegiste una de estas palabras</span>}
              </label>
              {[pair.first, pair.second].map((word) => (
                <div key={word.answer} className="pl-7 mt-1 text-sm text-slate-600">
                  <span className="font-bold">{word.answer}:</span>{' '}
                  {word.clues.length === 1 ? word.clues[0].clue : (
                    <select
                      value={clues[word.answer] || 0}
                      onChange={(e) => setClues({ ...clues, [word.answer]: Number(e.target.value) })}
                      aria-label={`Pista de ${word.answer}`}
                      className={`${FIELD} max-w-full`}
                    >
                      {word.clues.map(({ clue }, j) => <option key={clue} value={j}>{clue}</option>)}
                    </select>
                  )}
                </div>
              ))}
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-3 mt-3">
        <button onClick={() => onUse(letter, picked.map((i) => ({ first: toDraft(pairs[i].first), second: toDraft(pairs[i].second) })))} disabled={!picked.length} className={MAIN}>
          {picked.length ? `Hacer un puzzle con ${picked.length === 1 ? 'esta pareja' : `estas ${picked.length} parejas`}` : 'Hacer un puzzle'}
        </button>
        <span className="text-sm text-slate-600">
          {picked.length === PAIRS ? 'Puzzle completo.' : `Elige ${PAIRS}. Si son menos, escribes las que faltan.`}
        </span>
      </div>
    </details>
  );
}

function PairFinder({ puzzles, onUse }) {
  const [bank, setBank] = useState(null);
  const [status, setStatus] = useState('');
  const groups = useMemo(() => bank && findPairs(bank, puzzles), [bank, puzzles]);

  const search = async () => {
    setStatus('Buscando...');
    try {
      setBank(await getCachedCollection('pasapalabra_clues'));
      setStatus('');
    } catch (err) {
      console.error('Error reading the clue bank:', err);
      setStatus('❌ No se pudo leer el banco de pistas. Intenta de nuevo.');
    }
  };

  return (
    <details className={BOX}>
      <summary className="cursor-pointer text-lg font-black text-slate-800">🔎 Buscar parejas en el banco</summary>
      <p className="mt-2! text-sm text-slate-600">
        Encuentra palabras del banco de El Rosco que solo cambian por una letra más. No salen los plurales, las frases ni las parejas que ya usaste.
      </p>
      <div className="flex flex-wrap items-center gap-3 mt-3">
        <button onClick={search} disabled={status === 'Buscando...'} className={MAIN}>{groups ? 'Buscar otra vez' : 'Buscar parejas'}</button>
        <span role="status" className="text-sm font-bold text-slate-700">
          {status || (groups && (groups.length
            ? `${count(groups.reduce((n, g) => n + g.pairs.length, 0), 'pareja', 'parejas')}. ${count(groups.filter((g) => g.pairs.length >= PAIRS).length, 'letra tiene', 'letras tienen')} ${PAIRS} o más.`
            : 'No hay parejas nuevas en el banco.'))}
        </span>
      </div>
      {groups && <div className="mt-3 space-y-2">{groups.map((g) => <LetterPairs key={`${g.letter}${g.pairs.length}`} {...g} onUse={onUse} />)}</div>}
    </details>
  );
}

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

function QueueRow({ puzzle, now, first, last, saving, bankOpen, onMove, onPin, onEdit, onRemove, onBank, onAddToBank }) {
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
            <button onClick={onBank} aria-expanded={bankOpen} className={SMALL}>📚 Al banco</button>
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
          {bankOpen && <BankPanel puzzle={puzzle} onAdd={onAddToBank} saving={saving} />}
        </div>
      </div>
    </li>
  );
}

export default function ColadaManager() {
  const [data, setData] = useState(null); // { puzzles, settings }
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState(null);
  const [bankFor, setBankFor] = useState(null); // the puzzle whose words are being chosen
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);
  const editor = useRef(null);
  const queue = useRef(null);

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

  const add = (found, bank) => save([...puzzles, ...found.map((p, i) => ({ ...p, id: newId(), order: last + 1 + i }))], '', { bank });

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
  const startFrom = (letter, pairs) => {
    if (draft && !window.confirm('Tienes un puzzle abierto sin guardar. ¿Cambiarlo por este?')) return;
    const blank = emptyPuzzle();
    edit({ letter, pairs: blank.pairs.map((pair, i) => pairs[i] || pair) });
  };
  const saveDraft = async (puzzle) => {
    if (puzzle.id && isOpen(puzzle, now) && !window.confirm('Este puzzle ya está abierto y puede haber estudiantes jugándolo. ¿Guardar los cambios?')) return;
    const id = puzzle.id || newId();
    const next = puzzle.id ? puzzles.map((p) => (p.id === id ? puzzle : p)) : [...puzzles, { ...puzzle, id, order: last + 1 }];
    if (!(await save(next, `✅ +${puzzle.letter} guardado.`, { changed: [id] }))) return;
    setDraft(null);
    if (puzzle.id) return;
    setBankFor(id);
    setStatus(`✅ +${puzzle.letter} guardado. Abajo puedes elegir qué pistas suyas van al banco.`);
    queue.current?.scrollIntoView({ behavior: 'smooth' });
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
      bankOpen={bankFor === puzzle.id}
      onBank={() => setBankFor(bankFor === puzzle.id ? null : puzzle.id)}
      onAddToBank={async (bank) => {
        if (await save(puzzles, `✅ ${bank.length === 1 ? 'Se añadió 1 pista' : `Se añadieron ${bank.length} pistas`} de +${puzzle.letter} al banco.`, { bank })) setBankFor(null);
      }}
    />
  );

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6 md:p-12 text-left">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl! font-black! text-slate-800 m-0! mb-6!">➕ {settings.name}</h1>

        <section ref={queue} className={BOX}>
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

        <PairFinder puzzles={puzzles} onUse={startFrom} />
        <Importer puzzles={puzzles} onImport={add} saving={saving} />
        <Settings settings={settings} onSave={(newSettings) => save(puzzles, '✅ Ajustes guardados.', { newSettings })} saving={saving} />
      </div>
    </div>
  );
}
