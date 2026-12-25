import { useRef } from 'react';
import { coffeeById, COFFEES } from '../../utils/cafe';
import Cup from './Cup';

// Beside the conversation: the coffee and the menu. `timed` says what the cup is
// measuring while the page's own clock runs ("tu preparación"). On small screens
// the table is at the end of the page and a little cup stays in the corner.
export default function CoffeeTable({ coffee, level, timed, again = 'otro tema' }) {
  const table = useRef(null);
  const { kind, pour, order } = coffee;
  const { served } = coffeeById(kind) || COFFEES[0];
  return (
    <>
      <button type="button" onClick={() => table.current?.scrollIntoView({ block: 'center' })} aria-label="Ver tu café" className="fixed right-3 bottom-3 z-30 h-18 w-18 rounded-full bg-[#1d4a3a] p-1.5 shadow-lg ring-2 ring-[#c99b3f] xl:hidden">
        <Cup kind={kind} level={level} pour={pour} className="h-full w-full" />
      </button>
      <section ref={table} aria-label="Tu café" className="mx-auto w-full max-w-sm overflow-hidden rounded-2xl bg-[#1d4a3a] text-white shadow-lg xl:max-w-none">
        <Cup kind={kind} level={level} pour={pour} className="mx-auto block w-full max-w-[17rem] px-2 pt-3" />
        <p role="status" className="min-h-14 px-5 pb-4 text-center text-lg leading-snug font-bold">
          {level === 0 ? `Se acabó el café. Toca ${again} y te sirven otra taza.` : timed ? `Esta taza dura lo que dura ${timed}.` : <>Aquí tienes: {served}. <span className="whitespace-nowrap">¡A conversar!</span></>}
        </p>
        <div className="bg-[#fffdf7] p-4 text-stone-900">
          <h2 className="m-0! mb-2! text-lg! font-black! text-stone-900!">¿Qué te sirvo?</h2>
          <div className="grid grid-cols-2 gap-2">
            {COFFEES.map((c) => (
              <button key={c.id} type="button" onClick={() => order(c.id)} aria-pressed={c.id === kind} className={`min-h-11 rounded-lg px-2 py-2 leading-tight font-bold ${c.id === kind ? 'bg-[#1d4a3a] text-white' : 'bg-[#f3ead2] hover:bg-[#e9dbb6]'}`}>
                {c.name}
              </button>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
