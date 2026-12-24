import { Link } from 'react-router-dom';
import useTablas from '../../hooks/useTablas';
import { FRAME, linesOf } from '../../utils/loteria';

const RED = '#b4234c';
// Two half-moons bitten out where the stub tears off.
const NOTCHES = 'radial-gradient(circle 9px at calc(100% - var(--stub)) 0, transparent 98%, #000) top / 100% 51% no-repeat, radial-gradient(circle 9px at calc(100% - var(--stub)) 100%, transparent 98%, #000) bottom / 100% 51% no-repeat';

// The way to the student's lotería: an old lottery bill with their own tabla on
// it, small, and the beans it has so far.
export default function LoteriaTicket() {
  const { tablas, latest, hasBean, loaded } = useTablas();
  const cells = tablas[latest] || [];
  const inTabla = cells.filter((c) => c?.fecha);
  const count = inTabla.filter((c) => hasBean(c.id)).length;
  const lines = Object.keys(linesOf(cells, hasBean)).length;

  return (
    <Link to="/curiosidades" className="group -mx-3 mt-7 block text-left [--stub:3rem] sm:mx-auto sm:max-w-sm sm:[--stub:5.500rem] text-stone-900 transition-transform hover:-rotate-1 hover:-translate-y-0.5" style={{ filter: 'drop-shadow(0 4px 5px rgb(0 0 0 / .28))' }}>
      <span className="flex bg-[#fbe7b8]" style={{ mask: NOTCHES, WebkitMask: NOTCHES }}>
        <span className="flex min-w-0 flex-1 items-center gap-3 p-2 sm:gap-5">
          <span aria-hidden="true" className="grid w-[4.750rem] shrink-0 grid-cols-4 gap-[3px] rounded p-1.5" style={{ background: RED }}>
            {Array.from({ length: 16 }, (_, i) => (
              <span key={i} className="relative block aspect-[3/4] rounded-[1px]" style={{ background: FRAME[(cells[i]?.dia ?? i) % FRAME.length], outline: '1px solid #fff8e7', opacity: cells[i]?.fecha ? 1 : 0.35 }}>
                {cells[i]?.fecha && hasBean(cells[i].id) && <span className="absolute left-1/2 top-1/2 -ml-[5px] -mt-[4px] h-2 w-2.5 rotate-[-20deg] rounded-full bg-[#e0a878] ring-1 ring-[#5b3018]" />}
              </span>
            ))}
          </span>
          <span className="min-w-0 flex-1 border-y-2 py-1.5 sm:mr-5" style={{ borderColor: RED }}>
            <span className="block font-serif text-[1.350rem] font-black leading-none min-[360px]:text-2xl sm:text-3xl" style={{ color: RED }}>¡Lotería!</span>
            <span className="mt-1 block font-bold leading-tight">Mi tabla</span>
            <span className="block text-sm leading-tight">
              {!loaded ? 'Barajando…' : lines ? `${count} frijoles, ${lines} ${lines === 1 ? 'línea' : 'líneas'}` : `${count} de ${inTabla.length} con frijol`}
            </span>
          </span>
        </span>
        <span className="flex w-[var(--stub)] shrink-0 items-center justify-center border-l-2 border-dashed text-center font-black text-white" style={{ background: RED, borderColor: '#fbe7b8' }}>
          <span className="rounded px-1 py-3 ring-2 [writing-mode:vertical-rl] sm:px-2 sm:[writing-mode:horizontal-tb] ring-white/70 group-hover:bg-white/20">Jugar</span>
        </span>
      </span>
    </Link>
  );
}
