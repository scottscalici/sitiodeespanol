const STYLES = `
.ink-stamp-landing { animation: ink-stamp .5s cubic-bezier(.5,0,.9,.4) .35s both; }
@keyframes ink-stamp { from { transform: rotate(-20deg) scale(2.6); opacity: 0; } 80% { transform: rotate(var(--tilt)) scale(.95); opacity: 1; } to { transform: rotate(var(--tilt)) scale(1); } }
@media (prefers-reduced-motion: reduce) { .ink-stamp-landing { animation: none; } }
`;

// A rubber stamp: "Impreso", "Trato hecho", "Completado"… `landing` makes it
// come down, and is only for the moment something is finished; on later visits
// it is simply there.
export default function Stamp({ children, ink = '#dc2626', landing = false, tilt = -9, className = '' }) {
  return (
    <div className={`pointer-events-none select-none w-fit ${landing ? 'ink-stamp-landing' : ''} ${className}`} style={{ '--tilt': `${tilt}deg`, transform: `rotate(${tilt}deg)` }}>
      {landing && <style>{STYLES}</style>}
      <div className="rounded-md px-3.5 py-2" style={{ border: `3px solid ${ink}`, boxShadow: `inset 0 0 0 2px ${ink}80`, color: ink }}>
        <span className="block font-black uppercase tracking-widest leading-none whitespace-nowrap">{children}</span>
      </div>
    </div>
  );
}
