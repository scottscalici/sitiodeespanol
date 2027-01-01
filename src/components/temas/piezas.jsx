import { useEffect, useRef } from 'react';
import ThemeParticles from '../ThemeParticles';
import Guirnalda from './Guirnalda';

// What every scene is built from.
const CSS = `
.tm-cosa { transition: transform .2s cubic-bezier(.2, .9, .3, 1.3); }
.tm-cosa:focus-visible, .tm-boton:focus-visible { outline: 3px solid #fff; outline-offset: 2px; box-shadow: 0 0 0 7px #1b1330; }
@media (hover: hover) { .tm-cosa:hover { transform: translateY(-5px) rotate(-2deg); } }
.tm-boton:active { transform: scale(.97); }
@media (prefers-reduced-motion: no-preference) {
  .guirnalda-0, .guirnalda-1, .guirnalda-2 { animation: tm-luz 3.6s ease-in-out infinite; }
  .guirnalda-1 { animation-delay: -1.2s; } .guirnalda-2 { animation-delay: -2.4s; }
  .tm-dice { animation: tm-sale .3s ease-out; }
  .tm-salta { animation: tm-salta .45s cubic-bezier(.3, 1.5, .5, 1); }
}
@keyframes tm-luz { 50% { opacity: .1; } }
@keyframes tm-sale { from { opacity: 0; transform: translateY(8px); } }
@keyframes tm-salta { 40% { transform: scale(1.14) rotate(4deg); } }
`;

// Behind the whole page: a sky, a drawing along the bottom, and what drifts in the air.
export function Fondo({ sky, adorno, copos, children }) {
  const top = useRef(null);
  // What hangs from the top is as wide as the window (the page is a narrower column), so it's
  // fixed and goes up with the scroll.
  useEffect(() => {
    const follow = () => { top.current.style.transform = `translateY(${-Math.min(window.scrollY, 80)}px)`; };
    follow();
    window.addEventListener('scroll', follow, { passive: true });
    return () => window.removeEventListener('scroll', follow);
  }, []);
  return (
    <>
      <style>{CSS}</style>
      <div aria-hidden="true" className="fixed inset-0 z-0" style={{ background: sky }}>{children}</div>
      <ThemeParticles particles={copos} className="fixed inset-0 z-0 pointer-events-none motion-reduce:hidden" />
      <div ref={top} className="fixed inset-x-0 top-0 z-20 h-12 pointer-events-none"><Guirnalda {...adorno} className="w-full h-12" /></div>
    </>
  );
}

// A drawing 1200 wide that always stands on the bottom of its box and never leaves a gap.
export const Paisaje = ({ h = 300, className = 'absolute inset-x-0 bottom-0 w-full h-full', align = 'xMidYMax', children }) => (
  <svg viewBox={`0 0 1200 ${h}`} preserveAspectRatio={`${align} slice`} aria-hidden="true" className={className}>{children}</svg>
);

// The strip: a drawing, a title, and a line that changes with what was tapped. `dice` is
// { key, inicio, texto }; its key makes each new line come in again.
export function Tira({ titulo, dice, ink = '#fff', shade = 'rgba(0,0,0,.45)', fondo, arte, ancho = 'max-w-2xl', className = '', children }) {
  return (
    <section aria-label={titulo} className={`relative overflow-hidden rounded-2xl text-left shadow-xl ${className}`} style={{ background: fondo, color: ink }}>
      {arte}
      <div className="relative flex h-full flex-col p-5 sm:p-7 pointer-events-none [&_button]:pointer-events-auto [&_input]:pointer-events-auto [&_svg]:pointer-events-auto">
        <h2 className="text-3xl! sm:text-4xl! m-0! leading-tight!" style={{ fontFamily: 'var(--font-heading)', color: ink, textShadow: `0 2px 10px ${shade}` }}>{titulo}</h2>
        <p aria-live="polite" className={`mt-1.5 mb-0 min-h-[4.2rem] sm:min-h-[3.2rem] ${ancho} text-base sm:text-lg leading-snug font-semibold`} style={{ textShadow: `0 1px 8px ${shade}` }}>
          <span key={dice.key} className="tm-dice inline-block">{dice.inicio && <b className="font-black">{dice.inicio} </b>}{dice.texto}</span>
        </p>
        {children}
      </div>
    </section>
  );
}

export const Boton = ({ className = '', style, ...rest }) => <button type="button" className={`tm-boton min-h-11 px-5 rounded-full text-sm font-extrabold transition-transform ${className}`} style={style} {...rest} />;
