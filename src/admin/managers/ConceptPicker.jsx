import { useMemo, useState } from 'react';
import { VERB_TENSES } from '../../utils/verbTenses';
import { FREQ_LEVELS, FREQ_MIXES, conceptsForTense, verbFreq } from '../../utils/verbPatterns';

const isRegular = (id) => id.startsWith('regular');
// Lots of verbs share these with another concept, so they're only added by hand.
const BY_HAND = ['reflexivo', 'gustar'];

// About a quarter regular verbs, the rest spread over the changes, with more
// questions for the changes that more common verbs make.
const spread = (concepts, total) => {
  const common = (c) => c.verbs.filter((v) => verbFreq(v) < 3).length;
  const share = (list, amount) => {
    const weights = list.map((c) => Math.sqrt(common(c)));
    const sum = weights.reduce((a, b) => a + b, 0) || 1;
    const exact = weights.map((w) => (w / sum) * amount);
    const counts = exact.map((x) => Math.floor(x));
    let left = amount - counts.reduce((a, b) => a + b, 0);
    exact
      .map((x, i) => [x - counts[i], i])
      .sort((a, b) => b[0] - a[0])
      .forEach(([, i]) => left-- > 0 && counts[i]++);
    return list.map((c, i) => [c.id, counts[i]]);
  };
  const usable = concepts.filter((c) => common(c) > 0 && !BY_HAND.includes(c.id));
  const regular = usable.filter((c) => isRegular(c.id));
  const changes = usable.filter((c) => !isRegular(c.id));
  const forRegular = changes.length ? Math.round(total / 4) : total;
  return Object.fromEntries([...share(regular, forRegular), ...share(changes, total - forRegular)].filter(([, n]) => n > 0));
};

export default function ConceptPicker({ verbs, onAdd }) {
  const [tense, setTense] = useState('presente');
  const [mix, setMix] = useState('normal');
  const [total, setTotal] = useState(20);
  const [counts, setCounts] = useState({});
  const [open, setOpen] = useState(null);

  const concepts = useMemo(() => conceptsForTense(verbs, tense), [verbs, tense]);
  const chosen = concepts.filter((c) => counts[c.id] > 0);
  const sum = chosen.reduce((n, c) => n + counts[c.id], 0);
  const setCount = (id, n) => setCounts((prev) => ({ ...prev, [id]: Math.max(0, Math.min(40, Number(n) || 0)) }));
  const shown = concepts.find((c) => c.id === open);

  const handleAdd = () => {
    onAdd(chosen.map((c) => ({ concept: c, count: counts[c.id], tense, mix })));
    setCounts({});
    setOpen(null);
  };

  return (
    <div className="p-4 bg-amber-50 rounded-xl border border-amber-200 space-y-4">
      <div>
        <h3 className="text-sm! m-0! font-black text-slate-800 uppercase">Construir por concepto</h3>
        <p className="text-[11px] text-slate-500 mt-1">
          Elige el tiempo y cuántas preguntas quieres de cada cambio. Cada pregunta usa una persona donde el cambio se nota.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block text-xs font-black text-slate-500 uppercase">
          Tiempo
          <select
            value={tense}
            onChange={(e) => {
              setTense(e.target.value);
              setCounts({});
              setOpen(null);
            }}
            className="mt-1 w-full p-2.5 border rounded-xl font-bold bg-white text-slate-800 normal-case"
          >
            {VERB_TENSES.map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-black text-slate-500 uppercase">
          Qué tan comunes
          <select
            value={mix}
            onChange={(e) => setMix(e.target.value)}
            className="mt-1 w-full p-2.5 border rounded-xl font-bold bg-white text-slate-800 normal-case"
          >
            {FREQ_MIXES.map((m) => (
              <option key={m.id} value={m.id}>{m.label}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setCounts(spread(concepts, total))}
          className="px-4 py-2 bg-white border border-amber-400 text-amber-800 font-black rounded-xl text-xs hover:bg-amber-100"
        >
          ✨ Repartir por mí
        </button>
        <input
          type="number"
          min="1"
          max="40"
          aria-label="Preguntas para repartir"
          value={total}
          onChange={(e) => setTotal(Math.max(1, Math.min(40, Number(e.target.value) || 1)))}
          className="w-16 p-2 border rounded-lg text-xs font-bold text-center bg-white"
        />
        <span className="text-xs text-slate-500">preguntas</span>
        {sum > 0 && (
          <button type="button" onClick={() => setCounts({})} className="ml-auto text-xs font-bold text-slate-500 underline">
            Limpiar
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {concepts.map((c) => {
          const n = counts[c.id] || 0;
          return (
            <div
              key={c.id}
              className={`flex items-center gap-2 pl-3 pr-1.5 py-1.5 rounded-xl border bg-white ${n > 0 ? 'border-amber-500 ring-1 ring-amber-500' : 'border-slate-200'}`}
            >
              <button
                type="button"
                onClick={() => setOpen(open === c.id ? null : c.id)}
                aria-expanded={open === c.id}
                className="flex-1 min-w-0 text-left"
              >
                <span className="block text-xs font-black text-slate-800">{c.label}</span>
                <span className="block text-[10px] text-slate-500 underline decoration-dotted">
                  {c.verbs.length} verbo{c.verbs.length === 1 ? '' : 's'}
                </span>
              </button>
              <button type="button" aria-label={`Menos ${c.label}`} onClick={() => setCount(c.id, n - 1)} className="w-9 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 font-black text-slate-600">−</button>
              <input
                type="number"
                min="0"
                aria-label={`Preguntas de ${c.label}`}
                value={n}
                onChange={(e) => setCount(c.id, e.target.value)}
                className="w-10 h-9 border rounded-lg text-xs font-black text-center"
              />
              <button type="button" aria-label={`Más ${c.label}`} onClick={() => setCount(c.id, n + 1)} className="w-9 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 font-black text-slate-600">+</button>
            </div>
          );
        })}
      </div>

      {shown && (
        <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-2 max-h-64 overflow-y-auto">
          <p className="text-xs font-black text-slate-800">{shown.label}</p>
          {FREQ_LEVELS.map((level) => {
            const list = shown.verbs.filter((v) => verbFreq(v) === level.id);
            return list.length === 0 ? null : (
              <p key={level.id} className="text-xs text-slate-600">
                <strong>{level.label} ({list.length}):</strong> {list.map((v) => v.palabra).join(', ')}
              </p>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={handleAdd}
        disabled={sum === 0}
        className="px-5 py-2.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-black rounded-xl text-xs uppercase tracking-wider"
      >
        {sum === 0 ? 'Elige cuántas preguntas' : `+ Añadir ${sum} pregunta${sum === 1 ? '' : 's'}`}
      </button>
    </div>
  );
}
