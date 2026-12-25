import { useEffect, useRef, useState } from 'react';
import { checkRepair, repairQueue } from '../../utils/repairs';
import { BrokenTool } from './Tool';

const BUTTON = 'rounded-lg px-5 py-3 font-bold';

// Practicing one broken verb: its missed forms, each a couple of times. A wrong one comes
// back at the end, and the halves get closer with every right answer.
export default function RepairDialog({ item, onRepaired, onNext, onClose }) {
  const dialog = useRef(null);
  const input = useRef(null);
  const [queue, setQueue] = useState(() => repairQueue(item.forms));
  const [typed, setTyped] = useState('');
  const [miss, setMiss] = useState(null); // 'accent' | 'wrong', while the right form is showing
  const [note, setNote] = useState('');
  const total = repairQueue(item.forms).length;
  const done = queue.length === 0;
  const form = queue[0];
  const negative = form?.tense === 'imperativo_negativo';

  useEffect(() => {
    dialog.current.showModal();
    input.current?.focus();
  }, []);

  const submit = (e) => {
    e.preventDefault();
    if (miss) {
      setQueue([...queue.slice(1), form]);
      setMiss(null);
      setTyped('');
      setNote('');
      return;
    }
    if (!typed.trim()) return;
    const result = checkRepair(form, typed);
    if (result !== 'right') {
      setMiss(result);
      return;
    }
    setNote(`¡Bien! ${form.expected.split(/[/|;,]/)[0].trim()}`);
    setTyped('');
    setQueue(queue.slice(1));
    if (queue.length === 1) onRepaired(item.verb);
  };

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="repair-title"
      className="m-auto max-h-[92dvh] w-[calc(100%-1.500rem)] max-w-lg overflow-y-auto rounded-2xl bg-[#fffaf1] p-0 text-left text-[#241a14] shadow-2xl backdrop:bg-black/75"
    >
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="repair-title" className="text-3xl! font-black! leading-tight! tracking-tight! text-[#241a14]! m-0! break-words">{item.verb}</h2>
            <p className="m-0! text-[#5c4a3d]">{done ? 'Ya está reparado.' : `Te faltan ${queue.length} de ${total}`}</p>
          </div>
          <button type="button" onClick={() => dialog.current.close()} aria-label="Cerrar" className="h-11 w-11 shrink-0 rounded-lg text-2xl font-bold hover:bg-[#f0e2cd]">×</button>
        </div>
        <div className="my-4 rounded-xl bg-[#33261f] py-4"><BrokenTool kind={item.group} fixed={(total - queue.length) / total} className="mx-auto block h-32 w-32" /></div>
        {done ? (
          <>
            <p className="m-0! text-lg font-bold" role="status">¡Lo lograste! La raya dorada muestra dónde lo reparaste.</p>
            <div className="mt-5 flex flex-wrap gap-3">
              {onNext && <button type="button" autoFocus onClick={onNext} className={`${BUTTON} bg-[#a63a0b] text-white hover:bg-[#8a2f08]`}>Reparar otro</button>}
              <button type="button" onClick={() => dialog.current.close()} className={`${BUTTON} bg-white text-[#241a14] ring-1 ring-[#b9a58c] hover:bg-[#f4e9d8]`}>Volver al taller</button>
            </div>
          </>
        ) : (
          <form onSubmit={submit}>
            <label htmlFor="repair-answer" className="block text-xl font-black">{form.tense === 'participio_pasado' ? form.tenseName : `${form.subject}, ${form.tenseName}`}</label>
            <div className="mt-2 flex items-center gap-2">
              {negative && <span className="text-xl font-bold">No</span>}
              <input
                id="repair-answer"
                ref={input}
                value={typed}
                readOnly={Boolean(miss)}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                className={`w-full min-w-0 rounded-lg border-2 bg-white px-4 py-3 text-xl font-bold outline-none focus:ring-2 focus:ring-[#a63a0b] ${miss ? 'border-[#b3261e]' : 'border-[#8b7660]'}`}
              />
            </div>
            <div className="mt-3 min-h-14 text-lg" role="status">
              {miss ? (
                <>
                  <span className="block font-bold text-[#a01d16]">{miss === 'accent' ? 'Casi. Mira el acento.' : 'Todavía no.'}</span>
                  La forma correcta es <strong>{form.expected}</strong>.
                </>
              ) : (
                <span className="font-bold text-[#17603a]">{note}</span>
              )}
            </div>
            <button type="submit" className={`${BUTTON} mt-2 w-full bg-[#a63a0b] text-white hover:bg-[#8a2f08] sm:w-auto`}>{miss ? 'Siguiente' : 'Revisar'}</button>
          </form>
        )}
      </div>
    </dialog>
  );
}
