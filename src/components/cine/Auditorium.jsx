import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ScreenPlayer from '../video/ScreenPlayer';

const VELVET = 'repeating-linear-gradient(90deg, #6e0f1f 0 12px, #a31c33 12px 26px, #7f1427 26px 38px)';
const STYLES = `
.room-door { animation: room-door 1s .1s cubic-bezier(.5,0,.2,1) both; }
@keyframes room-door { to { transform: scaleX(0); } }
.room-curtain-l { animation: room-l 1.7s .8s cubic-bezier(.45,0,.2,1) both; }
.room-curtain-r { animation: room-r 1.7s .8s cubic-bezier(.45,0,.2,1) both; }
@keyframes room-l { to { transform: translateX(-101%); } }
@keyframes room-r { to { transform: translateX(101%); } }
.room-lights { transition: opacity 1.2s; }
.room[data-dark=true] .room-lights:not(:hover):not(:focus-within) { opacity: .35; }
@media (prefers-reduced-motion: reduce) { .room-door, .room-curtain-l, .room-curtain-r { animation: none; display: none; } .room-lights { transition: none; } }
`;

const Seats = () => (
  <svg aria-hidden="true" className="room-lights block h-28 w-full" preserveAspectRatio="xMidYMax slice" viewBox="0 0 1200 112">
    {[[0, 34, 46, '#4d0d1a'], [30, 62, 50, '#641324']].map(([shift, y, h, color]) =>
      Array.from({ length: 22 }, (_, i) => <path key={`${y}${i}`} d={`M${i * 60 - shift} ${y + h + 20}V${y + 14}a14 14 0 0114-14h22a14 14 0 0114 14v${h + 6}z`} fill={color} stroke="#2a060d" strokeWidth="3" />)
    )}
  </svg>
);

// Inside one of the theater's rooms: the doors open, the curtains part, and the room
// goes dark while the video plays. `onSeen` is called the first time it does.
export default function Auditorium({ film, next, onSeen }) {
  const [state, setState] = useState('idle');
  const [blocked, setBlocked] = useState(false);
  // Not inside the player's own callback: a new one there would restart the player.
  useEffect(() => {
    if (state === 'playing') onSeen(film.id);
  }, [state, film.id, onSeen]);
  const onBlocked = useCallback(() => setBlocked(true), []);

  return (
    <div className="room relative flex min-h-dvh flex-col text-left text-[#ffeec2]" data-dark={state === 'playing'}>
      <div aria-hidden="true" className="fixed inset-0 bg-[#12070a]" />
      <style>{STYLES}</style>
      <div className="room-lights relative px-4 pt-4">
        <Link to="/cine" className="inline-flex min-h-11 items-center rounded-lg bg-[#2f0f17] px-4 font-bold text-[#ffeec2] hover:underline">← Salir al pasillo</Link>
      </div>
      {/* As wide as fits with the whole screen in view. */}
      <div className="relative mx-auto mt-3 w-full px-3" style={{ maxWidth: 'max(20rem, min(72rem, calc((100dvh - 15rem) * 16 / 9)))' }}>
        <div aria-hidden="true" className="h-7 rounded-t-xl border-b-4 border-[#d9a441]" style={{ background: VELVET }} />
        <div className="relative overflow-hidden border-x-8 border-b-8 border-[#241016] bg-black" style={{ boxShadow: '0 0 70px rgba(255,225,170,.2)' }}>
          <ScreenPlayer source={film.source} title={film.title} onState={setState} onBlocked={onBlocked} />
          <div aria-hidden="true" className="room-curtain-l pointer-events-none absolute inset-y-0 left-0 w-1/2" style={{ background: VELVET }} />
          <div aria-hidden="true" className="room-curtain-r pointer-events-none absolute inset-y-0 right-0 w-1/2" style={{ background: VELVET }} />
        </div>
        {blocked && (
          <p role="status" className="mt-3! rounded-lg bg-[#ffd766] p-4 text-lg font-bold text-[#2a0b10]">YouTube está bloqueado en esta red, así que este video no se puede ver aquí. En casa, sí.</p>
        )}
        <div className="room-lights mt-4 flex flex-wrap items-start justify-between gap-x-8 gap-y-3 pb-4">
          <div className="min-w-0 flex-1 basis-72">
            <h1 className="m-0! text-3xl! leading-tight! font-black! tracking-tight! break-words text-white!">{film.title}</h1>
            <p className="mt-1! text-lg">{film.when}</p>
            {film.text && <p className="mt-2! max-w-prose text-lg leading-relaxed break-words">{film.text}</p>}
            {film.page && <a href={film.page} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center font-bold text-[#ffd766] underline underline-offset-4">Más sobre este video</a>}
          </div>
          {next && <Link to={`/cine/${next.id}`} className="inline-flex min-h-11 max-w-full items-center rounded-lg bg-[#ffd766] px-4 py-2 font-bold break-words text-[#2a0b10] hover:bg-white">Otra sala: {next.title}</Link>}
        </div>
      </div>
      <div className="relative mt-auto w-screen overflow-hidden" style={{ left: 'calc(50% - 50vw)' }}><Seats /></div>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 flex">
        {['left', 'right'].map((side) => (
          <div key={side} className="room-door h-full w-1/2" style={{ transformOrigin: side, background: 'linear-gradient(90deg, #6a3417, #8f4d25 50%, #6a3417)', boxShadow: 'inset 0 0 0 3px #3a1c0e' }}>
            <div className={`mt-[16dvh] h-32 w-32 rounded-full border-8 border-[#d6a042] ${side === 'left' ? 'mr-[12%] ml-auto' : 'ml-[12%]'}`} style={{ background: 'radial-gradient(circle at 40% 35%, #fff2c8, #c77e22)' }} />
          </div>
        ))}
      </div>
    </div>
  );
}
