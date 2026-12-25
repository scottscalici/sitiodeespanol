import { useEffect, useRef, useState } from 'react';
import { saveTabuCard } from '../../utils/tabu';

const FIELD = 'w-full rounded-lg border border-stone-400 bg-white p-2.5 text-base text-stone-900';
const BUTTON = 'min-h-11 cursor-pointer rounded-lg px-5 py-3 font-bold disabled:opacity-50';
const slug = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

// The teacher's quick edit of one card, or a new one (`card` null).
export default function TabuEditor({ setId, section, card, onSaved, onClose }) {
  const dialog = useRef(null);
  const [form, setForm] = useState(() => ({
    palabra: card?.palabra || '',
    traduccion: card?.traduccion || '',
    inicio: card?.inicio || '',
    ayudas: [0, 1, 2, 3].map((i) => card?.ayudas?.[i] || { es: '', en: '' }),
    no: (card?.no || []).join(', '),
  }));
  const [status, setStatus] = useState(null); // 'saving' | 'error' | 'sure'
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const setHelp = (i, lang) => (e) => setForm({ ...form, ayudas: form.ayudas.map((a, j) => (j === i ? { ...a, [lang]: e.target.value } : a)) });

  const run = async (id, value) => {
    setStatus('saving');
    try {
      await saveTabuCard(setId, id, value);
      onSaved(id, value);
      dialog.current?.close();
    } catch (err) {
      console.error('Error saving the card:', err);
      setStatus('error');
    }
  };
  const save = (e) => {
    e.preventDefault();
    const { id, ...rest } = card || {};
    run(id || `${setId}_${slug(form.palabra)}`, {
      sec: [section],
      ...rest,
      palabra: form.palabra.trim(),
      traduccion: form.traduccion.trim(),
      inicio: form.inicio.trim(),
      ayudas: form.ayudas.map((a) => ({ es: a.es.trim(), en: a.en.trim() })).filter((a) => a.es),
      no: form.no.split(',').map((x) => x.trim()).filter(Boolean),
    });
  };

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="tabu-editor" className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl bg-[#fffdf7] p-0 text-left text-stone-900 shadow-2xl backdrop:bg-black/70">
      <form onSubmit={save} className="flex flex-col gap-4 p-6">
        <h2 id="tabu-editor" className="text-2xl! font-black! text-stone-900! m-0!">{card ? 'Editar la tarjeta' : 'Añadir una palabra'}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="font-bold">Palabra<input required value={form.palabra} onChange={set('palabra')} className={FIELD} /></label>
          <label className="font-bold">En inglés<input required value={form.traduccion} onChange={set('traduccion')} className={FIELD} /></label>
        </div>
        <label className="font-bold">Empieza así<input required value={form.inicio} onChange={set('inicio')} placeholder="Es algo que…" className={FIELD} /></label>
        <fieldset className="m-0 border-0 p-0">
          <legend className="p-0 font-bold">Te ayudan</legend>
          {form.ayudas.map((a, i) => (
            <div key={i} className="mt-2 grid grid-cols-2 gap-3">
              <input aria-label={`Ayuda ${i + 1} en español`} value={a.es} onChange={setHelp(i, 'es')} placeholder="español" className={FIELD} />
              <input aria-label={`Ayuda ${i + 1} en inglés`} value={a.en} onChange={setHelp(i, 'en')} placeholder="inglés" className={FIELD} />
            </div>
          ))}
        </fieldset>
        <label className="font-bold">No digas (la palabra ya está incluida)<input value={form.no} onChange={set('no')} placeholder="separadas por comas" className={FIELD} /></label>
        {status === 'error' && <p role="alert" className="m-0! font-bold text-[#8f1d2c]">No se guardó. Inténtalo otra vez.</p>}
        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={status === 'saving'} className={`${BUTTON} bg-[#1d4a3a] text-white`}>{status === 'saving' ? 'Guardando…' : 'Guardar'}</button>
          <button type="button" onClick={() => dialog.current.close()} className={`${BUTTON} bg-[#f3ead2]`}>Cancelar</button>
          {card && (
            <button type="button" onClick={() => (status === 'sure' ? run(card.id, null) : setStatus('sure'))} className={`${BUTTON} ml-auto text-[#8f1d2c] underline`}>{status === 'sure' ? '¿Seguro? Quitarla' : 'Quitar la tarjeta'}</button>
          )}
        </div>
      </form>
    </dialog>
  );
}
