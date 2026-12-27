import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getCachedCollection } from '../../utils/firestoreCache';
import {
  DEFAULT_SETTINGS, addDays, buildPuzzle, formatDate, lettersOf, mondayOf, nextWeekday,
  pickClue, plain, recentAnswers, spells, today, toRow, usableClues, weekdayOf, alike,
} from '../../utils/misterio';
import { deletePuzzle, fetchAllPuzzles, fetchSettings, savePuzzle, saveSettings } from '../../utils/misterioData';

const WEEKS_AHEAD = 8;
const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const BOX = 'bg-white rounded-2xl shadow-sm border border-slate-200 p-4 sm:p-6 mb-6';
const FIELD = 'border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white text-slate-800';
const SMALL = 'min-h-11 sm:min-h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:border-slate-400';
const short = (date) => formatDate(date, { day: 'numeric', month: 'short' });

const NUMBERS = [
  ['pointsPerClue', 'Puntos por pista'],
  ['pointsWord', 'Puntos por la palabra misteriosa'],
];

function Settings({ settings, onSaved }) {
  const [draft, setDraft] = useState(settings);
  const [status, setStatus] = useState('');
  const set = (key, value) => {
    setStatus('');
    setDraft((d) => ({ ...d, [key]: value }));
  };
  const valid = draft.name.trim() && NUMBERS.every(([key]) => Number.isInteger(draft[key]) && draft[key] >= 0);

  const save = async () => {
    const clean = { name: draft.name.trim(), weekday: draft.weekday, ...Object.fromEntries(NUMBERS.map(([key]) => [key, draft[key]])) };
    try {
      await saveSettings(clean);
      onSaved(clean);
      setStatus('✅ Guardado.');
    } catch (err) {
      console.error('Error saving the mystery word settings:', err);
      setStatus('❌ No se pudo guardar. Intenta de nuevo.');
    }
  };

  return (
    <details className={BOX}>
      <summary className="cursor-pointer text-lg font-black text-slate-800">⚙️ Ajustes</summary>
      <div className="grid sm:grid-cols-2 gap-4 mt-4">
        <label className="text-xs font-bold text-slate-600">
          Nombre del juego
          <input value={draft.name} onChange={(e) => set('name', e.target.value)} className={`${FIELD} block w-full mt-1`} />
        </label>
        <label className="text-xs font-bold text-slate-600">
          Día en que abre
          <select value={draft.weekday} onChange={(e) => set('weekday', Number(e.target.value))} className={`${FIELD} block w-full mt-1`}>
            {WEEKDAYS.map((name, i) => <option key={name} value={i}>{name}</option>)}
          </select>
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
      <p className="text-xs text-slate-500 mt-3!">Los estudiantes pueden intentar cada pista y la palabra las veces que quieran. Cambiar el día no mueve los puzzles que ya guardaste.</p>
      <div className="flex items-center gap-3 mt-3">
        <button onClick={save} disabled={!valid} className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-sm font-bold px-4 py-2 rounded-lg">Guardar ajustes</button>
        <span className="text-sm font-bold text-slate-700">{status}</span>
      </div>
    </details>
  );
}

// Every clue the bank has for one row, to choose by hand.
function ClueList({ letter, pool, taken, used, onPick }) {
  const [search, setSearch] = useState('');
  const wanted = plain(search);
  const list = pool
    .filter((c) => !taken.some((answer) => alike(answer, c.answer)) && (!wanted || plain(`${c.answer} ${c.clue}`).includes(wanted)))
    .sort((a, b) => a.answer.localeCompare(b.answer, 'es'));
  return (
    <div className="mt-3 border-t border-slate-200 pt-3">
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={`Buscar entre las pistas con ${letter}`}
        aria-label={`Buscar entre las pistas con ${letter}`}
        className={`${FIELD} w-full`}
      />
      <ul className="mt-2 max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
        {list.map((c) => (
          <li key={c.id}>
            <button onClick={() => onPick(c)} className="w-full text-left px-3 py-2.5 hover:bg-indigo-50">
              <span className="font-black text-sm text-slate-800">{c.answer}</span>
              {used[plain(c.answer)] && <span className="ml-2 text-[11px] font-bold text-amber-700">usada el {short(used[plain(c.answer)])}</span>}
              <span className="block text-sm text-slate-600">{c.clue}</span>
            </button>
          </li>
        ))}
        {!list.length && <li className="px-3 py-3 text-sm text-slate-500">No hay más pistas para esta fila.</li>}
      </ul>
    </div>
  );
}

function Row({ letter, row, pool, taken, used, onChange }) {
  const [open, setOpen] = useState(false);
  const seen = useRef(new Set());

  // Goes through every word once before repeating one.
  const another = () => {
    seen.current.add(plain(row.answer));
    const next = pickClue(pool, taken, used, seen.current);
    if (next) return onChange(toRow(next));
    seen.current = new Set([plain(row.answer)]);
    const again = pickClue(pool, taken, used, seen.current);
    if (again) onChange(toRow(again));
  };
  const original = pool.find((c) => c.id === row.clueId);
  const reworded = original && original.answer === row.answer && original.clue.trim() !== row.clue;
  const otherLetter = row.alternates.filter((a) => plain(a)[0] !== letter);
  const sameLetter = row.alternates.filter((a) => plain(a)[0] === letter);

  return (
    <li className="border border-slate-200 rounded-xl p-3 sm:p-4">
      <div className="flex gap-3">
        <span className="shrink-0 w-10 h-10 rounded-lg bg-indigo-600 text-white font-black text-xl flex items-center justify-center">{letter}</span>
        <div className="flex-1 min-w-0">
          <p className="font-black text-slate-800 m-0!">
            {row.answer}
            {used[plain(row.answer)] && <span className="ml-2 text-[11px] font-bold text-amber-700">usada el {short(used[plain(row.answer)])}</span>}
          </p>
          <textarea
            value={row.clue}
            onChange={(e) => onChange({ ...row, clue: e.target.value })}
            rows="2"
            aria-label={`Pista de ${row.answer}`}
            className={`${FIELD} w-full mt-1.5 field-sizing-content`}
          />
          {sameLetter.length > 0 && <p className="text-xs text-slate-500 mt-1!">También se acepta: {sameLetter.join(', ')}</p>}
          {otherLetter.length > 0 && <p className="text-xs text-slate-500 mt-1!">Buena respuesta, pero con otra letra: {otherLetter.join(', ')}</p>}
          <div className="flex flex-wrap gap-2 mt-2">
            <button onClick={another} className={SMALL}>🔄 Otra</button>
            <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className={SMALL}>📋 {open ? 'Cerrar la lista' : 'Elegir de la lista'}</button>
            {reworded && <button onClick={() => onChange({ ...row, clue: original.clue.trim() })} className={SMALL}>↺ Pista original</button>}
          </div>
          {open && (
            <ClueList
              letter={letter}
              pool={pool.filter((c) => c.id !== row.clueId)}
              taken={taken}
              used={used}
              onPick={(c) => {
                onChange(toRow(c));
                setOpen(false);
              }}
            />
          )}
        </div>
      </div>
    </li>
  );
}

const EMPTY = { from: null, word: '', rows: [], missing: {} };

export default function MisterioManager() {
  const [data, setData] = useState(null); // { bank, puzzles, settings }
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState(null);
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);
  const editor = useRef(null);

  useEffect(() => {
    Promise.all([getCachedCollection('pasapalabra_clues'), fetchAllPuzzles(), fetchSettings()])
      .then(([bank, puzzles, settings]) => setData({ bank, puzzles, settings }))
      .catch((err) => {
        console.error('Error loading the mystery word page:', err);
        setFailed(true);
      });
  }, []);

  const now = today();
  const { puzzles = [], bank = [], settings = DEFAULT_SETTINGS } = data || {};

  // One entry per week: its puzzles, on whatever day, or the date that is still empty.
  const weeks = useMemo(() => {
    const first = nextWeekday(now, settings.weekday);
    return Array.from({ length: WEEKS_AHEAD }, (_, i) => {
      const date = addDays(first, i * 7);
      const monday = mondayOf(date);
      return { date, puzzles: puzzles.filter((p) => mondayOf(p.date) === monday) };
    });
  }, [now, puzzles, settings.weekday]);
  const nextEmpty = weeks.find((w) => !w.puzzles.length)?.date || addDays(weeks.at(-1).date, 7);
  const listed = new Set(weeks.flatMap((w) => w.puzzles.map((p) => p.date)));
  const later = puzzles.filter((p) => p.date > now && !listed.has(p.date));
  const past = puzzles.filter((p) => p.date <= now && !listed.has(p.date)).reverse();
  const empty = weeks.filter((w) => !w.puzzles.length);

  const current = draft || { ...EMPTY, date: nextEmpty };
  const change = (fields) => {
    setStatus('');
    setDraft({ ...current, ...fields });
  };
  const letters = lettersOf(current.word);
  const byLetter = useMemo(() => usableClues(bank, current.word), [bank, current.word]);
  const used = useMemo(() => recentAnswers(puzzles.filter((p) => p.date !== current.from), current.date), [puzzles, current.from, current.date]);
  const ready = spells(current.word, current.rows);
  const changedWord = current.rows.length > 0 && !ready && !Object.keys(current.missing).length;
  const clash = puzzles.find((p) => p.date === current.date && p.date !== current.from);
  const blank = current.rows.some((r) => r && !r.clue.trim());

  const build = () => {
    if (ready && !window.confirm('¿Elegir pistas nuevas para todas las filas?')) return;
    change(buildPuzzle(current.word, byLetter, used));
  };
  const setRow = (i, row) => change({ rows: current.rows.map((r, j) => (j === i ? row : r)) });

  const open = (puzzle) => {
    setStatus('');
    setDraft({ from: puzzle.date, date: puzzle.date, word: puzzle.word, rows: puzzle.rows, missing: {} });
    editor.current?.scrollIntoView({ behavior: 'smooth' });
  };
  const startOn = (date) => {
    setStatus('');
    setDraft({ ...(current.from ? EMPTY : current), date });
    editor.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const save = async () => {
    const alreadyOpen = current.from && current.from <= now;
    if (alreadyOpen && !window.confirm('Este puzzle ya está abierto y puede haber estudiantes jugándolo. ¿Guardar los cambios?')) return;
    if (!alreadyOpen && current.date <= now && !window.confirm(current.date === now ? 'Con la fecha de hoy, el puzzle abre en cuanto lo guardes. ¿Guardarlo?' : 'Esa fecha ya pasó: el puzzle irá directo al archivo. ¿Guardarlo?')) return;
    setSaving(true);
    try {
      const rows = current.rows.map((r) => ({ ...r, clue: r.clue.trim() }));
      const next = await savePuzzle({ ...current, rows }, puzzles);
      setData((d) => ({ ...d, puzzles: next }));
      setDraft(null);
      setStatus(`✅ ${current.word.trim().toLocaleUpperCase('es')} guardado para el ${formatDate(current.date)}.`);
    } catch (err) {
      console.error('Error saving the mystery word puzzle:', err);
      setStatus('❌ No se pudo guardar. Tu puzzle sigue aquí; intenta de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (puzzle) => {
    if (!window.confirm(`¿Borrar ${puzzle.word} (${formatDate(puzzle.date)})?`)) return;
    try {
      const next = await deletePuzzle(puzzle.date, puzzles);
      setData((d) => ({ ...d, puzzles: next }));
      if (current.from === puzzle.date) setDraft(null);
      setStatus(`${puzzle.word} borrado.`);
    } catch (err) {
      console.error('Error deleting the mystery word puzzle:', err);
      setStatus('❌ No se pudo borrar. Intenta de nuevo.');
    }
  };

  if (failed) return <div className="min-h-screen bg-slate-50 p-12 text-center font-bold text-rose-700">No se pudo cargar la página. Vuelve a abrirla.</div>;
  if (!data) return <div className="min-h-screen bg-slate-50 p-12 text-center font-bold text-slate-500">Cargando...</div>;

  const line = (puzzle) => (
    <li key={puzzle.date} className="flex flex-wrap items-center gap-x-2 gap-y-1 py-2">
      <span className="w-36 sm:w-56 text-sm text-slate-600">{formatDate(puzzle.date)}</span>
      <span className="flex-1 min-w-32 font-black text-slate-800">
        {puzzle.word} <span className="text-xs font-bold text-slate-500">{puzzle.rows.length} pistas</span>
        {puzzle.date <= now && <span className="ml-2 text-xs font-bold text-emerald-700">ya abrió</span>}
      </span>
      <Link to={`/juegos/misterio/${puzzle.date}`} className={`${SMALL} inline-flex items-center`}>👁️ Ver</Link>
      <button onClick={() => open(puzzle)} className={SMALL}>✏️ Editar</button>
      <button onClick={() => remove(puzzle)} className={`${SMALL} text-rose-700!`}>🗑️ Borrar</button>
    </li>
  );

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6 md:p-12 text-left">
      <div className="max-w-4xl mx-auto">
        <div className="flex flex-wrap justify-between items-start gap-3 mb-6">
          <h1 className="text-3xl! font-black! text-slate-800 m-0!">🔎 {settings.name}</h1>
          <Link to="/admin-pasapalabra-bank" className={`${SMALL} inline-flex items-center`}>🪑 Banco de pistas</Link>
        </div>

        <section className={BOX}>
          <h2 className="text-lg! font-black! text-slate-800 m-0!">Próximas semanas</h2>
          {empty.length > 0 && (
            <p className="mt-2! text-sm font-bold text-amber-800">
              ⚠️ {empty.length === 1 ? 'Hay una semana sin puzzle' : `Hay ${empty.length} semanas sin puzzle`}. La primera es la del {formatDate(empty[0].date)}.
            </p>
          )}
          <ul className="mt-2 divide-y divide-slate-100">
            {weeks.map((week) =>
              week.puzzles.length ? (
                week.puzzles.map(line)
              ) : (
                <li key={week.date} className="flex flex-wrap items-center gap-x-2 gap-y-1 py-2">
                  <span className="w-36 sm:w-56 text-sm text-slate-600">{formatDate(week.date)}</span>
                  <span className="flex-1 min-w-20 text-sm font-bold text-amber-800">Sin puzzle</span>
                  <button onClick={() => startOn(week.date)} className={SMALL}>➕ Crear</button>
                </li>
              )
            )}
            {later.map(line)}
          </ul>
          {past.length > 0 && (
            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-bold text-slate-600">Anteriores ({past.length})</summary>
              <ul className="divide-y divide-slate-100">{past.map(line)}</ul>
            </details>
          )}
        </section>

        <section ref={editor} className={BOX}>
          <h2 className="text-lg! font-black! text-slate-800 m-0!">{current.from ? `Editar el del ${formatDate(current.from)}` : 'Puzzle nuevo'}</h2>
          <div className="flex flex-wrap items-end gap-3 mt-3">
            <label className="flex-1 min-w-48 text-xs font-bold text-slate-600">
              Palabra misteriosa
              <input
                value={current.word}
                onChange={(e) => change({ word: e.target.value, missing: {} })}
                onKeyDown={(e) => e.key === 'Enter' && letters.length > 2 && !current.rows.length && build()}
                placeholder="PROPÓSITOS"
                className={`${FIELD} block w-full mt-1 uppercase font-black tracking-widest`}
              />
            </label>
            <label className="text-xs font-bold text-slate-600">
              Fecha en que abre
              <input type="date" value={current.date} onChange={(e) => e.target.value && change({ date: e.target.value })} className={`${FIELD} block mt-1`} />
            </label>
            <button onClick={build} disabled={letters.length < 3} className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-sm font-bold px-4 py-2.5 rounded-lg">
              {current.rows.length ? '🎲 Elegir todas otra vez' : '🎲 Elegir pistas'}
            </button>
          </div>
          {weekdayOf(current.date) !== settings.weekday && (
            <p className="text-xs font-bold text-amber-800 mt-2!">Ojo: el {formatDate(current.date)} no es {WEEKDAYS[settings.weekday]}.</p>
          )}
          {clash && <p className="text-sm font-bold text-rose-700 mt-2!">Ese día ya tiene un puzzle: {clash.word}. Elige otra fecha o edita ese.</p>}
          {changedWord && <p className="text-sm font-bold text-rose-700 mt-2!">Las pistas ya no forman esta palabra. Elige las pistas otra vez.</p>}
          {Object.entries(current.missing).map(([letter, count]) => (
            <p key={letter} className="text-sm font-bold text-rose-700 mt-2!">
              {count === 1 ? 'Falta 1 pista' : `Faltan ${count} pistas`} con la letra {letter}. Añádelas al banco en{' '}
              <Link to="/admin-pasapalabra-upload" className="underline">Importar Pasapalabra</Link> o cambia la palabra.
            </p>
          ))}

          {current.rows.length > 0 && !changedWord && (
            <>
              <p className="text-sm text-slate-600 mt-4!">
                Los estudiantes no ven la letra, así que busca pistas con más de una respuesta posible. Lo que cambies en una pista vale solo para este puzzle.
              </p>
              <ol className="mt-3 space-y-3 list-none p-0">
                {current.rows.map((row, i) =>
                  row ? (
                    <Row
                      key={i}
                      letter={letters[i]}
                      row={row}
                      pool={byLetter[letters[i]] || []}
                      taken={current.rows.filter((r, j) => r && j !== i).map((r) => r.answer)}
                      used={used}
                      onChange={(next) => setRow(i, next)}
                    />
                  ) : (
                    <li key={i} className="border-2 border-dashed border-rose-300 rounded-xl p-4 text-sm font-bold text-rose-700">{letters[i]}: sin pista en el banco</li>
                  )
                )}
              </ol>
              <p className="text-sm font-bold text-slate-700 mt-4!">
                {letters.length} pistas × {settings.pointsPerClue} + {settings.pointsWord} por la palabra = {letters.length * settings.pointsPerClue + settings.pointsWord} puntos
              </p>
            </>
          )}

          <div className="flex flex-wrap items-center gap-3 mt-4">
            {current.rows.length > 0 && (
              <button onClick={save} disabled={!ready || !!clash || blank || saving} className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-sm font-bold px-5 py-2.5 rounded-lg">
                {saving ? 'Guardando...' : 'Guardar puzzle'}
              </button>
            )}
            {(current.rows.length > 0 || current.from) && <button onClick={() => { setDraft(null); setStatus(''); }} className={SMALL}>Descartar</button>}
            {blank && <span className="text-sm font-bold text-rose-700">Hay una pista vacía.</span>}
            <span role="status" className="text-sm font-bold text-slate-700">{status}</span>
          </div>
        </section>

        <Settings settings={settings} onSaved={(saved) => setData((d) => ({ ...d, settings: { ...d.settings, ...saved } }))} />
      </div>
    </div>
  );
}
