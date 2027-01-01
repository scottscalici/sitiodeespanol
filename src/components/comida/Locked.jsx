import { Link } from 'react-router-dom';
import abuela from '../../games/comidaContraCultura/assets/abuela.svg';
import lock from '../../games/comidaContraCultura/assets/lock.svg';
import { ENTRY_POINTS } from '../../games/comidaContraCultura/levels';

const number = (n) => n.toLocaleString('en-US');
const BUTTON = 'flex min-h-12 items-center justify-center rounded-xl px-6 font-black no-underline';

// Comida con Cultura is a reward for practicing Spanish: it opens at ENTRY_POINTS.
export default function Locked({ points }) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center gap-6 p-6 text-center text-white">
      {/* #root is narrower than the window */}
      <div className="fixed inset-0 bg-slate-950" aria-hidden="true" />
      <div className="relative" aria-hidden="true">
        <img src={abuela} alt="" className="h-32 w-32" />
        <img src={lock} alt="" className="absolute -bottom-1 -right-3 h-12 w-12" />
      </div>
      <div className="relative">
        <h1 className="m-0! text-3xl! font-black! text-white!">Comida con Cultura</h1>
        <p className="m-0! mt-3! text-lg font-bold text-slate-200">Abuela te abre la puerta con {number(ENTRY_POINTS)} puntos.</p>
      </div>
      <div className="relative w-full max-w-sm">
        <div className="h-5 overflow-hidden rounded-full bg-slate-800 ring-2 ring-slate-700">
          <div className="h-full rounded-full bg-amber-400" style={{ width: `${Math.max(2, (points / ENTRY_POINTS) * 100)}%` }} />
        </div>
        <p className="m-0! mt-2! font-bold text-amber-200">Tienes {number(points)}. Te faltan {number(ENTRY_POINTS - points)}.</p>
      </div>
      <p className="relative m-0! max-w-sm text-slate-300">Ganas puntos cada vez que practicas: calentamientos, rutas, prácticas, curiosidades...</p>
      <div className="relative grid w-full max-w-sm gap-3">
        <Link to="/rutas" className={`${BUTTON} bg-amber-400 text-slate-950`}>Seguir con mis rutas</Link>
        <Link to="/recreo" className={`${BUTTON} bg-slate-800 text-white`}>Volver a El Recreo</Link>
      </div>
    </div>
  );
}
