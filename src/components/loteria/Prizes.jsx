import { Link } from 'react-router-dom';
import { FULL_TABLA_PASSES } from '../../utils/loteriaPrizes';

const Chest = ({ rare, className = 'w-14' }) => (
  <svg viewBox="0 0 64 54" aria-hidden="true" className={`shrink-0 ${className}`} stroke="#3b1d0c" strokeWidth="3" strokeLinejoin="round">
    <path d="M5 24C5 10 14 4 32 4s27 6 27 20z" fill={rare ? '#2f6fd0' : '#a8683a'} />
    <path d="M5 24h54v26H5z" fill={rare ? '#24509a' : '#8a5128'} />
    <path d="M14 7v43M50 7v43" stroke="#ffd34d" strokeWidth="6" /><path d="M5 24h54" />
    <path d="M26 19h12v14H26z" fill="#ffd34d" /><circle cx="32" cy="25" r="2" fill="#3b1d0c" />
  </svg>
);
const Pass = ({ className = 'w-14' }) => (
  <svg viewBox="0 0 64 54" aria-hidden="true" className={`shrink-0 ${className}`} stroke="#3b1d0c" strokeWidth="3" strokeLinejoin="round">
    <path d="M6 12h52v10a5 5 0 0 0 0 10v10H6V32a5 5 0 0 0 0-10z" fill="#ffd34d" transform="rotate(-8 32 27)" />
    <path d="M22 20l10 7-10 7zM33 20l10 7-10 7z" fill="#b4234c" transform="rotate(-8 32 27)" />
  </svg>
);

// What was just won, at the top of the page.
export const PrizeWon = ({ prizes, section }) => (
  <div role="status" className="rounded-2xl bg-[#ffe08a] p-5 text-stone-950 shadow-xl">
    {prizes.map(({ tabla, chest, passes }) => (
      <div key={tabla} className="space-y-4 [&+&]:mt-4">
        {chest && (
          <div className="flex items-center gap-4">
            <Chest rare={chest === 'rare'} className="w-16" />
            <p className="m-0 leading-snug">
              <b className="block text-xl font-black">{chest === 'rare' ? `¡La primera lotería de ${section}!` : '¡Lotería!'}</b>
              Ganaste un cofre {chest === 'rare' ? 'raro' : 'común'} en la Tabla {tabla + 1}.
            </p>
          </div>
        )}
        {passes > 0 && (
          <div className="flex items-center gap-4">
            <Pass className="w-16" />
            <p className="m-0 leading-snug">
              <b className="block text-xl font-black">¡Tabla llena!</b>
              Ganaste {passes} pases para saltar preguntas en tu Ruta de Aprendizaje.
            </p>
          </div>
        )}
      </div>
    ))}
    {prizes.some((p) => p.chest) && <Link to="/mis-cofres" className="mt-4 inline-block rounded-xl bg-[#b4234c] px-6 py-3 font-black text-white hover:bg-[#96193d]">Abrir mi cofre</Link>}
  </div>
);

// What this tabla gives, with a mark on what the student already has.
export const PrizeList = ({ won, section }) => {
  const rows = [
    // The rare chest takes the place of the common one.
    ...(won?.first ? [] : [[<Chest key="c" className="w-9" />, 'Tu primera lotería', 'un cofre común', won?.line]]),
    ...(section ? [[<Chest key="r" rare className="w-9" />, `La primera lotería de ${section}`, 'un cofre raro', won?.first]] : []),
    [<Pass key="p" className="w-9" />, 'La tabla llena', `${FULL_TABLA_PASSES} pases para saltar preguntas`, won?.full],
  ];
  return (
    <section aria-label="Premios de esta tabla" className="mt-6">
      <h3 className="m-0! mb-3! text-lg! font-black! text-white!">Premios de esta tabla</h3>
      <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-3">
        {rows.map(([picture, how, prize, got]) => (
          <li key={how} className={`flex items-center gap-3 rounded-xl p-3 leading-tight ${got ? 'bg-[#ffe08a] text-stone-950' : 'bg-black/25 text-white'}`}>
            {picture}
            <span><b className="block">{how}</b><span className="text-sm">{got ? `¡Ganado! ${prize[0].toUpperCase()}${prize.slice(1)}` : prize}</span></span>
          </li>
        ))}
      </ul>
    </section>
  );
};
