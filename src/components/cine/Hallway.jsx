import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import Poster from './Poster';

const STYLES = `
.cine-hall { --floor: 14dvh; --tall: min(58dvh, 440px); scrollbar-width: thin; scrollbar-color: #e2b04a #2a0b10; }
.cine-wall { background: repeating-linear-gradient(90deg, #6d1424 0 46px, #751829 46px 92px); }
.cine-carpet { background: linear-gradient(rgba(0,0,0,.5), transparent 40%), radial-gradient(circle at 50% 50%, #e0a63a 0 7px, transparent 8px) 0 0/76px 38px, radial-gradient(circle at 50% 50%, #1f5a63 0 11px, transparent 12px) 38px 19px/76px 38px, #531022; }
.cine-door { transition: transform .45s cubic-bezier(.3,0,.2,1); }
.cine-bay:hover .cine-door-l, .cine-bay:focus-visible .cine-door-l { transform: scaleX(.72); }
.cine-bay:hover .cine-door-r, .cine-bay:focus-visible .cine-door-r { transform: scaleX(.72); }
.cine-bay:hover .cine-frame, .cine-bay:focus-visible .cine-frame { box-shadow: 0 0 0 5px #d49b35, 0 0 46px 10px rgba(255,206,110,.6); }
.cine-frame { transition: box-shadow .3s; box-shadow: 0 0 0 5px #b8832a, 0 0 26px 4px rgba(255,206,110,.35); }
.cine-today i { animation: cine-bulb 1s steps(1) 6 both; }
.cine-today i:nth-child(even) { animation-delay: -.5s; }
@keyframes cine-bulb { 50% { opacity: .25; } }
@media (prefers-reduced-motion: reduce) { .cine-door, .cine-frame { transition: none; } .cine-today i { animation: none; } }
`;

const Doors = () => (
  <span aria-hidden="true" className="relative hidden h-[calc(var(--tall)*1.02)] w-[calc(var(--tall)*.52)] shrink-0 self-end border-x-[9px] border-t-[9px] border-[#3a1c0e] sm:flex" style={{ background: 'linear-gradient(#ffe9a8, #f2a83a)' }}>
    {['l', 'r'].map((side) => (
      <span key={side} className={`cine-door cine-door-${side} relative block h-full w-1/2 ${side === 'l' ? 'origin-left' : 'origin-right'}`} style={{ background: 'linear-gradient(90deg, #7a3f1d, #8f4d25 50%, #7a3f1d)', boxShadow: 'inset 0 0 0 1px #4b230f' }}>
        <span className="absolute top-[14%] left-1/2 block aspect-square w-[52%] -translate-x-1/2 rounded-full border-4 border-[#d6a042]" style={{ background: 'radial-gradient(circle at 40% 35%, #fff2c8, #d98f2b)' }} />
        <span className={`absolute top-[52%] block h-[14%] w-1.5 rounded bg-[#e2b04a] ${side === 'l' ? 'right-1.5' : 'left-1.5'}`} />
        <span className="absolute inset-x-1 bottom-1 block h-[8%] bg-[#c9973c]" />
      </span>
    ))}
  </span>
);

// The theater's hallway: walk along it sideways and go in by a poster or its doors.
export default function Hallway({ films, today, seen }) {
  const hall = useRef(null);
  useEffect(() => {
    // The page has nowhere to go up or down, so the wheel walks along the hallway.
    const el = hall.current;
    const wheel = (e) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);
  const walk = (way) => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    hall.current.scrollBy({ left: way * hall.current.clientWidth * 0.75, behavior: still ? 'auto' : 'smooth' });
  };

  return (
    <div className="fixed inset-0 z-10 bg-[#2a0b10] text-left text-[#ffeec2]">
      <style>{STYLES}</style>
      <div ref={hall} className="cine-hall h-full overflow-x-auto overflow-y-hidden">
        <div className="relative flex h-full w-max min-w-full items-end gap-10 pr-16 pl-5 sm:gap-16 sm:pl-12">
          <div aria-hidden="true" className="cine-wall absolute inset-0" />
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-3 bg-[#d9a441]" />
          <div aria-hidden="true" className="absolute inset-0" style={{ background: 'linear-gradient(rgba(20,3,8,.75), transparent 34%)' }} />
          <div aria-hidden="true" className="absolute inset-x-0 h-[16dvh]" style={{ bottom: 'var(--floor)', background: 'linear-gradient(#d9a441 0 5px, transparent 5px), repeating-linear-gradient(90deg, #4b2613 0 4px, #6a3a1e 4px 116px, #3b1c0d 116px 120px)' }} />
          <div aria-hidden="true" className="cine-carpet absolute inset-x-0 bottom-0" style={{ height: 'var(--floor)' }} />

          <header className="relative w-60 shrink-0 self-center pb-[6dvh] sm:w-72">
            <h1 className="m-0! text-7xl! leading-none! font-black! tracking-tight! text-[#ffd766]!" style={{ textShadow: '0 0 18px rgba(255,190,60,.75), 0 3px 0 #7a4a08' }}>Cine</h1>
            <p className="mt-3! text-xl leading-snug font-bold">
              {films.length ? 'Camina por el pasillo y entra por un cartel.' : 'Todavía no hay ninguna función.'}
            </p>
          </header>

          <ul className="relative m-0! flex list-none items-end gap-12 p-0! sm:gap-20" style={{ marginBottom: 'var(--floor)' }}>
            {films.map((film, i) => {
              const now = film.fecha === today;
              return (
                <li key={film.id} className="shrink-0">
                  <Link to={`/cine/${film.id}`} aria-label={`${film.title}. ${film.when}${seen[film.id] ? '. Ya la viste' : ''}`} className="cine-bay flex items-end gap-5 outline-offset-8">
                    <span className="block">
                      <span className={`mb-3 flex items-center justify-center gap-1.5 ${now ? 'cine-today' : ''}`} aria-hidden="true">
                        <i className="h-2.5 w-2.5 rounded-full bg-[#ffe08a]" /><i className="h-2.5 w-2.5 rounded-full bg-[#ffe08a]" />
                        <span className="rounded bg-[#1b0a0c] px-3 py-0.5 text-lg font-black text-[#ffd766] ring-2 ring-[#d9a441]">{now ? 'Hoy' : `Sala ${films.length - i}`}</span>
                        <i className="h-2.5 w-2.5 rounded-full bg-[#ffe08a]" /><i className="h-2.5 w-2.5 rounded-full bg-[#ffe08a]" />
                      </span>
                      <span className="cine-frame relative mb-[3dvh] block h-(--tall) w-[calc(var(--tall)*.66)]">
                        <Poster film={film} />
                        {seen[film.id] && <span aria-hidden="true" className="absolute top-3 -right-3 rotate-6 rounded-sm bg-[#fff3d1] px-3 py-1 text-base font-black text-[#8c1c13] shadow-lg outline-2 -outline-offset-4 outline-dashed outline-[#8c1c13]/50">Vista</span>}
                      </span>
                    </span>
                    <Doors />
                  </Link>
                </li>
              );
            })}
          </ul>
          <svg viewBox="0 0 120 170" aria-hidden="true" className="relative h-[calc(var(--tall)*.72)] shrink-0" style={{ marginBottom: 'var(--floor)' }}>
            <rect x="8" y="6" width="104" height="18" rx="4" fill="#d9a441" /><path d="M8 24h104l-6 10H14z" fill="#b3224a" />
            <rect x="16" y="34" width="88" height="62" fill="#ffe7a6" opacity=".35" /><path d="M22 96c-4-14 6-20 14-17 3-11 18-12 23-3 8-8 21-2 20 8 9-1 16 5 12 12z" fill="#fff3c4" /><path d="M16 34h88v62H16z" fill="none" stroke="#d9a441" strokeWidth="4" />
            <path d="M12 96h96v56H12z" fill="#b3224a" /><path d="M24 96h14v56H24zM53 96h14v56H53zM82 96h14v56H82z" fill="#fff3d1" /><circle cx="30" cy="156" r="13" fill="#2a1410" stroke="#d9a441" strokeWidth="4" /><circle cx="90" cy="156" r="13" fill="#2a1410" stroke="#d9a441" strokeWidth="4" />
          </svg>
        </div>
      </div>
      <Link to="/" className="absolute top-6 left-4 z-10 inline-flex min-h-11 items-center rounded-lg bg-[#1b0a0c] px-4 font-bold text-[#ffeec2] hover:underline">← Volver al Dashboard</Link>
      {films.length > 1 && (
        <div className="absolute top-6 right-4 z-10 flex gap-2">
          {[[-1, 'Hacia la entrada', 'M15 5l-7 7 7 7'], [1, 'Seguir por el pasillo', 'M9 5l7 7-7 7']].map(([way, label, d]) => (
            <button key={way} type="button" onClick={() => walk(way)} aria-label={label} className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg bg-[#ffd766] text-[#2a0b10] hover:bg-white">
              <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="3.500" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
