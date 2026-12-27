// The mystery word is a neon sign hanging on a brick wall: one pane of glass per
// clue, joined top to bottom beside the rows, so it reads down like the real ones.
const EDGE = '#b45309';
const GLASS = '#2a0d1c';
const BULBS = 'radial-gradient(circle at 5px 9px, #fde68a 0 2px, transparent 2.6px), radial-gradient(circle at calc(100% - 5px) 9px, #fde68a 0 2px, transparent 2.6px)';

const STYLES = `
  @keyframes misterio-on { 0% { opacity: 0 } 12% { opacity: 1 } 20% { opacity: .15 } 34% { opacity: 1 } 42% { opacity: .4 } 60%, 100% { opacity: 1 } }
  @keyframes misterio-bulbs { 0%, 100% { opacity: 1 } 50% { opacity: .25 } }
  @media (prefers-reduced-motion: no-preference) {
    .misterio-letter { animation: misterio-on 700ms linear both }
    .misterio-done .misterio-bulbs { animation: misterio-bulbs 1.1s ease-in-out infinite }
    .misterio-done .misterio-pane:nth-child(even) .misterio-bulbs { animation-delay: -.55s }
  }
`;
export const SignStyles = () => <style>{STYLES}</style>;

const BRICKS = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="48"><path d="M0 .5h96M0 24.5h96M24.5 0v24M72.5 24v24" stroke="#000" stroke-opacity=".38"/><path d="M0 2h96M0 26h96" stroke="#fff" stroke-opacity=".035"/></svg>'
)}")`;

// `light` (0 to 1) is how much of the sign is lit: it warms the wall around it.
// Fixed, because the site's own column stops at 1126px.
export const Wall = ({ light, children }) => (
  <div className="relative min-h-screen text-slate-100">
    <div aria-hidden="true" className="fixed inset-0" style={{ background: `${BRICKS} #211b2e` }} />
    <div
      aria-hidden="true"
      className="fixed inset-0"
      style={{ background: 'linear-gradient(90deg, rgba(251,113,51,.34), rgba(244,63,94,.12) 45%, transparent 80%)', opacity: light, transition: 'opacity 900ms' }}
    />
    <div className="relative z-10">{children}</div>
  </div>
);

export const Cap = ({ bottom = false }) => (
  <div
    aria-hidden="true"
    className={`w-14 sm:w-20 h-7 flex items-center justify-center text-sm ${bottom ? 'rounded-b-3xl' : 'rounded-t-3xl'}`}
    style={{ background: '#7c1d3b', color: '#fde68a', border: `3px solid ${EDGE}`, [bottom ? 'borderTop' : 'borderBottom']: 0 }}
  >
    {bottom ? '' : '★'}
  </div>
);

// `lit`: this row's clue is answered. `known`: only the mystery word gave the letter away.
export const Pane = ({ letter, lit, known }) => (
  <div
    className="relative w-14 sm:w-20 shrink-0 flex items-center justify-center"
    style={{ background: GLASS, borderInline: `3px solid ${EDGE}`, borderBottom: '1px solid rgba(0,0,0,.5)' }}
  >
    <span aria-hidden="true" className="misterio-bulbs absolute inset-0" style={{ background: BULBS, backgroundSize: '100% 18px', opacity: lit ? 1 : 0.35 }} />
    {lit || known ? (
      <span
        key={lit ? 'lit' : 'known'}
        className="misterio-letter relative font-black text-4xl sm:text-5xl leading-none"
        style={
          lit
            ? { color: '#fff7d6', textShadow: '0 0 6px #fbbf24, 0 0 16px #fb7185, 0 0 34px #f43f5e' }
            : { color: 'transparent', WebkitTextStroke: '1.5px #fda4af' }
        }
      >
        {letter}
      </span>
    ) : (
      <span aria-hidden="true" className="relative font-black text-2xl" style={{ color: '#6b2a45' }}>?</span>
    )}
  </div>
);
