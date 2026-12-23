import { memo, useMemo } from 'react';
import { seeded } from './seeded';

const STYLES = `
.sky-scene { background: linear-gradient(to bottom, #070b22 0%, #111a45 48%, #26336e 78%, #46508a 100%); }
.sky-twinkle { animation: sky-twinkle 5s ease-in-out infinite alternate; }
.sky-twinkle:nth-child(even) { animation-delay: -2.7s; animation-duration: 7s; }
.sky-star { transition: opacity .9s, transform .9s cubic-bezier(.2,1.6,.4,1); transform-box: fill-box; transform-origin: center; }
.sky-line { transition: opacity 1.4s .3s; }
@keyframes sky-twinkle { from { opacity: .45; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .sky-scene *, .sky-constellation * { animation: none !important; transition: none !important; } }
`;

const DUST = (() => {
  const random = seeded(41);
  return [0, 1, 2].map(() => Array.from({ length: 46 }, () => ({ x: random() * 1600, y: random() * 700, r: 0.7 + random() * 1.5 })));
})();

const STAR = 'M0-10L2.6-3 10-2.600 4.200 2.200 6.200 9.600 0 5.400-6.200 9.600-4.200 2.200-10-2.600-2.600-3Z';

// A quiet night over the mountains, behind an exam. Meant to calm, so nothing
// moves but a slow twinkle.
export const NightSky = memo(function NightSky() {
  return (
    <>
      <style>{STYLES}</style>
      <div aria-hidden="true" className="sky-scene fixed inset-0 z-0 overflow-hidden pointer-events-none">
        <svg className="absolute inset-0 w-full h-full" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMin slice">
          {DUST.map((stars, i) => (
            <g key={i} className={i ? 'sky-twinkle' : undefined} fill="#e8edff">
              {stars.map((s, n) => <circle key={n} cx={s.x} cy={s.y} r={s.r} />)}
            </g>
          ))}
          <circle cx="1390" cy="150" r="92" fill="#fdf3cf" opacity=".09" />
          <circle cx="1390" cy="150" r="52" fill="#fdf3cf" />
          <g fill="#e9d9a2" opacity=".75"><circle cx="1372" cy="136" r="10" /><circle cx="1404" cy="166" r="14" /><circle cx="1410" cy="126" r="6" /><circle cx="1376" cy="172" r="5" /></g>
        </svg>
        <svg className="absolute inset-x-0 bottom-0 w-full h-[30%]" viewBox="0 0 1200 300" preserveAspectRatio="none">
          <path fill="#1c2657" d="M0 300V150L120 70 210 150 330 40 450 160 560 90 680 180 800 60 930 170 1040 90 1200 190V300Z" />
          <path fill="#111838" d="M0 300V220L140 150 260 230 420 130 560 230 700 160 860 240 1000 150 1200 240V300Z" />
        </svg>
      </div>
    </>
  );
});

// One star per question. It lights once there's an answer in it, whether that
// answer is right or wrong, and joins up with its lit neighbors into a
// constellation. `current` gets a ring.
export function Constellation({ lit, current = -1, label }) {
  const count = lit.length;
  const width = Math.max(420, count * 34 + 60);
  const stars = useMemo(() => {
    const random = seeded(count * 97 + 5);
    return Array.from({ length: count }, (_, i) => ({
      x: count === 1 ? width / 2 : 30 + (i / (count - 1)) * (width - 60),
      y: 52 + Math.sin(i * 1.15 + 0.6) * 20 + (random() - 0.5) * 22,
      size: 0.85 + random() * 0.35,
      tilt: random() * 70,
    }));
  }, [count, width]);
  return (
    <svg role="img" aria-label={label} className="sky-constellation block w-full max-h-28 mx-auto mb-2" viewBox={`0 0 ${width} 104`}>
      {stars.slice(1).map((star, i) => (
        <line key={i} className="sky-line" x1={stars[i].x} y1={stars[i].y} x2={star.x} y2={star.y} stroke="#cdd8ff" strokeWidth="1.300" opacity={lit[i] && lit[i + 1] ? 0.6 : 0} />
      ))}
      {stars.map((star, i) => (
        <g key={i} transform={`translate(${star.x} ${star.y})`}>
          {i === current && <circle r="16" fill="none" stroke="#a5b4fc" strokeWidth="1.600" strokeDasharray="3 4" />}
          <circle r="2.400" fill="#8792c4" />
          <g className="sky-star" style={{ opacity: lit[i] ? 1 : 0, transform: `scale(${lit[i] ? star.size : 0.2})` }}>
            <circle r="13" fill="#ffe9a8" opacity=".22" />
            <path d={STAR} fill="#ffe9a8" transform={`rotate(${star.tilt})`} />
          </g>
        </g>
      ))}
    </svg>
  );
}
