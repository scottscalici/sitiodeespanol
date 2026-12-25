import { useMemo, useState } from 'react';
import useDone from '../../hooks/useDone';
import { shortDate } from '../../utils/examFlights';
import { verbsToRepair } from '../../utils/repairs';
import RepairDialog from './RepairDialog';
import { BrokenTool } from './Tool';

const SHOWN = 6;
const GRID = 'm-0 grid list-none grid-cols-[repeat(auto-fill,minmax(5.500rem,1fr))] gap-2 p-0';

// The bench with the verbs a student keeps missing. `onOpen` tells the page a verb is being
// repaired, so the fire can rest.
export default function RepairCorner({ warmups, onOpen }) {
  const { done, mark } = useDone('reparados');
  const { broken, fixed } = useMemo(() => verbsToRepair(warmups, done), [warmups, done]);
  const [item, setItem] = useState(null);
  const [all, setAll] = useState(false);
  const open = (next) => {
    setItem(next);
    onOpen(Boolean(next));
  };
  const next = item && broken.find((b) => b.verb !== item.verb);
  if (!broken.length && !fixed.length) return null;

  return (
    <section className="mt-8 rounded-2xl bg-[#4a2f1d] p-3 shadow-xl ring-1 ring-[#7a5232] sm:p-5">
      <h2 className="text-2xl! font-black! tracking-tight! text-white! m-0!">Para reparar</h2>
      <p className="m-0! mb-3! max-w-prose text-[#f3e4cc]">
        {broken.length ? 'Son los verbos que más fallas. Practica uno hasta que te salga bien y queda como nuevo. Es solo práctica: no cambia tu nota.' : '¡Reparaste todos! Si vuelves a fallar un verbo, regresa aquí.'}
      </p>
      {broken.length > 0 && (
        <ul className={GRID}>
          {(all ? broken : broken.slice(0, SHOWN)).map((b) => (
            <li key={b.verb}>
              <button type="button" onClick={() => open(b)} className="block h-full w-full rounded-xl px-1 py-2 text-center text-[#fff6e6] outline-offset-2 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-amber-300">
                <BrokenTool kind={b.group} className="mx-auto block h-20 w-20" />
                <span className="mt-1 block font-bold leading-tight break-words">{b.verb}</span>
                <span className="block text-sm text-[#f3e4cc]">{b.misses} errores</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!all && broken.length > SHOWN && (
        <button type="button" onClick={() => setAll(true)} className="mt-3 rounded-lg px-4 py-3 font-bold text-white underline underline-offset-4 hover:bg-white/10">Ver los {broken.length} verbos</button>
      )}
      {fixed.length > 0 && (
        <>
          <h3 className="mt-5! mb-2! text-lg font-black text-white">{fixed.length === 1 ? '1 verbo reparado' : `${fixed.length} verbos reparados`}</h3>
          <ul className={GRID}>
            {fixed.map((f) => (
              <li key={f.verb} className="py-1 text-center">
                <BrokenTool kind={f.group} fixed={1} className="mx-auto block h-14 w-14" />
                <span className="mt-1 block font-bold leading-tight break-words">{f.verb}</span>
                <span className="block text-sm text-[#f3e4cc]">{shortDate(new Date(f.when).toLocaleDateString('en-CA'))}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {item && <RepairDialog key={item.verb} item={item} onRepaired={(verb) => mark(verb, new Date().toISOString())} onNext={next ? () => open(next) : null} onClose={() => open(null)} />}
    </section>
  );
}
