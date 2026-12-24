import { Link } from 'react-router-dom';
import useTablas from '../../hooks/useTablas';
import { linesOf } from '../../utils/loteria';

// Two half-moons bitten out where the stub tears off.
const NOTCHES = 'radial-gradient(circle 9px at calc(100% - var(--stub)) 0, transparent 98%, #000) top / 100% 51% no-repeat, radial-gradient(circle 9px at calc(100% - var(--stub)) 100%, transparent 98%, #000) bottom / 100% 51% no-repeat';

// The way to the student's lotería: a ticket pasted on the Curiosidad card like
// its photo, in the card's own `color`, with their tabla on it, small, and the
// beans it has so far.
export default function LoteriaTicket({ color }) {
  const { tablas, latest, hasBean, owed, loaded } = useTablas();
  const cells = tablas[latest] || [];
  const inTabla = cells.filter((c) => c?.fecha);
  const count = inTabla.filter((c) => hasBean(c.id)).length;
  const lines = Object.keys(linesOf(cells, hasBean)).length;

  return (
    <Link to="/curiosidades" className="group -mx-3 mt-7 block rotate-1 text-left text-stone-900 transition-transform [--stub:3rem] hover:rotate-0 sm:mx-auto sm:max-w-sm sm:[--stub:5.500rem]" style={{ filter: 'drop-shadow(0 2px 3px rgb(0 0 0 / .3))' }}>
      <span className="flex bg-white p-2" style={{ mask: NOTCHES, WebkitMask: NOTCHES }}>
        <span className="flex min-w-0 flex-1 items-center gap-3 sm:gap-5">
          <span aria-hidden="true" className="grid w-[4.750rem] shrink-0 grid-cols-4 gap-[3px] p-1.5" style={{ background: color }}>
            {Array.from({ length: 16 }, (_, i) => {
              const had = cells[i]?.fecha;
              return (
                <span key={i} className="relative block aspect-[3/4]" style={{ background: had ? '#fff' : '#ffffff38' }}>
                  {had && hasBean(cells[i].id) && <span className="absolute left-1/2 top-1/2 -ml-[5px] -mt-[4px] h-2 w-2.5 rotate-[-20deg] rounded-full bg-[#c98b61] ring-1 ring-[#5b3018]" />}
                </span>
              );
            })}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xl leading-none font-black tracking-tight min-[360px]:text-2xl sm:text-3xl">¡Lotería!</span>
            <span className="mt-1.5 block leading-tight">
              {!loaded ? 'Barajando…' : owed.length ? <b>¡Ganaste un premio!</b> : lines ? `${count} frijoles, ${lines} ${lines === 1 ? 'línea' : 'líneas'}` : `${count} de ${inTabla.length} con frijol`}
            </span>
          </span>
        </span>
        <span className="-my-2 -mr-2 flex w-[var(--stub)] shrink-0 items-center justify-center border-l-2 border-dashed border-white text-center text-white font-black tracking-widest uppercase group-hover:brightness-110" style={{ background: color }}>
          <span className="text-sm [writing-mode:vertical-rl] sm:w-min sm:text-base sm:leading-tight sm:[writing-mode:horizontal-tb]">Mi tabla</span>
        </span>
      </span>
    </Link>
  );
}
