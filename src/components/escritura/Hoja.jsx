import { useEffect, useRef, useState } from 'react';
import AccentToolbar from '../AccentToolbar';
import { useAuth } from '../../context/AuthContext';
import { isAdminPreview } from '../../utils/pointsHelper';
import { TIPOS, countWords, hand, rangeOf, readLocal, saveDraft, writeLocal } from '../../utils/escritura';
import { clock } from '../../utils/oral';
import Carro from './Carro';

const SAVE_EVERY = 45000;
const LONG_PASTE = 40;
const REPASO = {
  s2: ['Cada verbo va con su persona', 'Los adjetivos van con el nombre (la casa bonita, los libros nuevos)', 'Los acentos y las ñ', 'Usé las estructuras que pide la tarea'],
  s4: ['Contesté todas las partes de la tarea', 'El registro es el mismo en todo el texto (tú o usted)', 'Hay conectores entre las ideas', 'Los tiempos verbales, los acentos y la concordancia'],
};

// The sheet in the typewriter. In an exam the helps are gone and the time runs.
export default function Hoja({ tarea, tipo, nivel, exam, saved, onHanded }) {
  const { currentUser, userData } = useAuth();
  const uid = currentUser && !currentUser.isAnonymous ? currentUser.uid : null;
  const nombre = [userData?.firstName, userData?.lastName].filter(Boolean).join(' ') || 'Estudiante';
  const keeps = uid && !exam;
  const [draft] = useState(() => {
    if (exam) return null;
    const local = uid && readLocal(uid, tarea.id);
    const cloud = saved?.borrador;
    return local && (!cloud || (local.at || '') >= (cloud.at || '')) ? local : cloud || saved?.entrega || null;
  });
  const [texto, setTexto] = useState(draft?.texto || '');
  const [status, setStatus] = useState('');
  const [checking, setChecking] = useState(false);
  const [revisado, setRevisado] = useState([]);
  const [sending, setSending] = useState(false);
  const { min, max, minutos } = rangeOf(tarea, nivel);
  const [left, setLeft] = useState((minutos || 0) * 60);
  const area = useRef(null);
  const pegados = useRef(draft?.pegados || 0);
  const pending = useRef(null); // what isn't in the database yet
  const info = tipo && TIPOS[tipo];
  const palabras = countWords(texto);
  const checks = [...(info ? info.convenciones : (tarea.pasos || []).map((p) => p.t)), ...REPASO[tarea.curso]];

  const push = useRef(null);
  useEffect(() => {
    push.current = async () => {
      if (!pending.current || !keeps || isAdminPreview(userData)) return;
      const now = pending.current;
      pending.current = null;
      try {
        await saveDraft(uid, tarea, nombre, now);
        setStatus('Borrador guardado');
      } catch (err) {
        console.error('Error saving the draft:', err);
        pending.current ||= now;
        setStatus('Sin conexión. El borrador está guardado en esta computadora.');
      }
    };
  });
  useEffect(() => {
    const save = () => push.current();
    const hidden = () => document.visibilityState === 'hidden' && save();
    const t = setInterval(save, SAVE_EVERY);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', hidden);
      save();
    };
  }, []);
  useEffect(() => {
    if (!exam) return undefined;
    const end = Date.now() + minutos * 60000;
    const t = setInterval(() => setLeft(Math.max(0, Math.round((end - Date.now()) / 1000))), 1000);
    return () => clearInterval(t);
  }, [exam, minutos]);

  const write = (value) => {
    setTexto(value);
    const now = { texto: value, tipo: tipo || null, nivel: nivel || null, pegados: pegados.current, at: new Date().toISOString() };
    if (uid) writeLocal(uid, exam ? `examen_${tarea.id}` : tarea.id, now);
    pending.current = now;
    setStatus('');
  };
  const insert = (char) => {
    const el = area.current;
    const at = el.selectionStart;
    write(texto.slice(0, at) + char + texto.slice(el.selectionEnd));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(at + char.length, at + char.length);
    });
  };
  const send = async () => {
    setSending(true);
    const entrega = { texto: texto.trim(), tipo: tipo || null, nivel: nivel || null, pegados: pegados.current, revisado, examen: Boolean(exam) };
    try {
      const record = !uid || isAdminPreview(userData) ? { tarea: tarea.id, entrega: { ...entrega, palabras, fecha: new Date().toISOString() } } : await hand(uid, tarea, nombre, entrega);
      pending.current = null;
      if (uid) writeLocal(uid, exam ? `examen_${tarea.id}` : tarea.id, null);
      onHanded(record);
    } catch (err) {
      console.error('Error handing in the text:', err);
      setStatus('No se entregó. Tu texto sigue aquí: inténtalo otra vez.');
      setSending(false);
    }
  };

  return (
    <div className={`grid items-start gap-6 ${exam ? 'max-w-3xl' : 'lg:grid-cols-[minmax(0,1fr)_19rem]'}`}>
      <div className="min-w-0">
        {exam && <p role="timer" className={`mb-3! rounded-lg px-4 py-2 text-xl font-black tabular-nums ${left ? 'bg-stone-900 text-white' : 'bg-[#a3231b] text-white'}`}>{left ? `Quedan ${clock(left)}` : 'Se acabó el tiempo. Termina la frase y entrega.'}</p>}
        <AccentToolbar onInsert={insert} />
        <div className="shadow-xl">
          <textarea
            ref={area}
            value={texto}
            onChange={(e) => write(e.target.value)}
            onPaste={(e) => { if (e.clipboardData.getData('text').length > LONG_PASTE) pegados.current += 1; }}
            spellCheck={false}
            lang="es"
            aria-label="Tu texto"
            placeholder="Empieza aquí…"
            className="block min-h-96 w-full resize-y rounded-t-md border-0 bg-[#fffdf6] bg-[linear-gradient(90deg,transparent_2.2rem,#e8b4ac_2.2rem,#e8b4ac_calc(2.2rem+2px),transparent_calc(2.2rem+2px))] py-6 pr-5 pl-14 font-serif text-lg leading-loose text-stone-900 outline-offset-2 focus:outline-3 focus:outline-[#2f9e6e]"
          />
          <Carro palabras={palabras} min={min} max={max} />
        </div>
        <p role="status" className="mt-2! mb-0! min-h-6 text-stone-700">{status || (exam ? '' : 'El borrador se guarda solo.')}</p>
        {!checking ? (
          <button type="button" disabled={palabras < 15} onClick={() => setChecking(true)} className="mt-2 min-h-11 rounded-lg bg-[#1f2a2e] px-6 py-2 text-lg font-bold text-white hover:bg-black disabled:opacity-40">Repasar y entregar</button>
        ) : (
          <section aria-labelledby="repaso" className="mt-3 rounded-2xl bg-white p-5 shadow-lg">
            <h2 id="repaso" className="text-xl! font-black! text-stone-900! m-0!">Antes de entregar, lee tu texto una vez más</h2>
            <p className="mt-1!">Marca lo que ya está. Tu profe ve lo que marcaste.</p>
            <ul className="mt-2 mb-0 list-none p-0">
              {checks.map((c) => (
                <li key={c}><label className="flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" checked={revisado.includes(c)} onChange={() => setRevisado(revisado.includes(c) ? revisado.filter((x) => x !== c) : [...revisado, c])} className="h-5 w-5 shrink-0" />{c}</label></li>
              ))}
            </ul>
            {palabras < min && <p className="mt-2! font-bold text-[#a3231b]">Tu texto tiene {palabras} palabras y se piden {min}. Puedes entregarlo así o seguir.</p>}
            <div className="mt-3 flex flex-wrap gap-3">
              <button type="button" disabled={sending} onClick={send} className="min-h-11 rounded-lg bg-[#1f7a54] px-6 py-2 text-lg font-bold text-white hover:bg-[#17603f] disabled:opacity-60">{sending ? 'Entregando…' : 'Entregar'}</button>
              <button type="button" onClick={() => setChecking(false)} className="min-h-11 rounded-lg px-4 py-2 font-bold underline underline-offset-4">Seguir escribiendo</button>
            </div>
          </section>
        )}
      </div>

      {!exam && (
        <aside className="space-y-5 rounded-2xl bg-white/85 p-5 lg:sticky lg:top-4">
          {info && (
            <>
              <div><h2 className="text-xl! font-black! text-stone-900! m-0!">{info.nombre}</h2><p className="mt-1!">{info.proposito}</p></div>
              <div><h3 className="text-base! font-bold! text-stone-900! m-0!">Lo que no puede faltar</h3><ul className="mt-1 mb-0 list-disc pl-5">{info.convenciones.map((c) => <li key={c}>{c}</li>)}</ul></div>
              <div><h3 className="text-base! font-bold! text-stone-900! m-0!">Frases útiles</h3><ul className="mt-1 mb-0 list-none p-0 italic">{info.frases.map((f) => <li key={f}>{f}</li>)}</ul></div>
            </>
          )}
          {tarea.pasos && (
            <div>
              <h2 className="text-xl! font-black! text-stone-900! m-0!">Paso a paso</h2>
              <ol className="mt-1 mb-0 list-decimal space-y-2 pl-5">{tarea.pasos.map((p) => <li key={p.t}>{p.t}<span lang="en" className="block text-sm text-stone-600">{p.en}</span></li>)}</ol>
            </div>
          )}
          {tarea.usa && <div><h3 className="text-base! font-bold! text-stone-900! m-0!">Usa por lo menos</h3><ul className="mt-1 mb-0 list-disc pl-5">{tarea.usa.map((u) => <li key={u}>{u}</li>)}</ul></div>}
          {tarea.banco && <div><h3 className="text-base! font-bold! text-stone-900! m-0!">Palabras que te ayudan</h3><p className="mt-1! mb-0!">{tarea.banco.join(', ')}</p></div>}
          <p className="m-0! border-t border-stone-300 pt-3 text-sm text-stone-700">Escríbelo tú: si pegas un texto largo, tu profe lo ve.</p>
        </aside>
      )}
    </div>
  );
}
