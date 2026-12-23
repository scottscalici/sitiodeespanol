import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Cloud, Condor, Flag, Llama } from './mountainArt';
import { BANDS } from './mountainBands';
import { seeded } from './seeded';

// Room above the last stop for the summit, and below the first for the jungle
// floor. The page puts its trail between the two.
export const SUMMIT_SPACE = 300;
export const BASE_SPACE = 90;

const WIDTH = 2600; // wider than any screen; centered, and cropped to fit
const PEAK_Y = 96;
const SLICE = 600; // a long path's mountain is drawn in pieces this tall
const TRAIL_HALF = 235; // the mountain is never narrower than this beside the trail

// The mountain is as wide as the window, which is wider than the site's column.
const STYLES = `
html { overflow-x: clip; }
.mtn-sky { background: linear-gradient(to bottom, #5aa9e6 0%, #9fd0f2 45%, #e2f1f7 100%); }
.mtn-dawn { background: linear-gradient(to bottom, #4c3f91 0%, #c65d8a 38%, #ff9e5e 68%, #ffe0a0 100%); transition: opacity 2s; }
.mtn-mist { transition: opacity 1.6s, height 1.6s cubic-bezier(.3,.7,.2,1); }
.mtn-cloud { animation: mtn-drift 60s linear infinite alternate; }
.mtn-condor { animation: mtn-soar 34s ease-in-out infinite alternate; }
.mtn-condor > div { animation: mtn-bank 5s ease-in-out infinite alternate; }
.mtn-flag { animation: mtn-wave 2.4s ease-in-out infinite alternate; transform-origin: 0 -58px; }
.mtn-sun { animation: mtn-glow 4s ease-in-out infinite alternate; }
.mtn-paused * { animation-play-state: paused !important; }
@keyframes mtn-drift { from { transform: translateX(-70px); } to { transform: translateX(90px); } }
@keyframes mtn-soar { from { transform: translate(-8vw, 26px); } 50% { transform: translate(14vw, -22px); } to { transform: translate(34vw, 18px); } }
@keyframes mtn-bank { from { transform: rotate(-7deg) scaleY(.92); } to { transform: rotate(6deg) scaleY(1.06); } }
@keyframes mtn-wave { from { transform: skewY(-5deg) scaleX(.94); } to { transform: skewY(5deg) scaleX(1.05); } }
@keyframes mtn-glow { from { opacity: .75; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .mtn-scene * { animation: none !important; transition: none !important; } }
`;

// How far the slope reaches to each side of the middle at height `y`.
const halfWidth = (y, height) => {
  const shoulder = SUMMIT_SPACE + 10;
  if (y <= shoulder) return ((y - PEAK_Y) / (shoulder - PEAK_Y)) * TRAIL_HALF;
  const slope = Math.max(0.3, (WIDTH / 2 - TRAIL_HALF) / Math.max(1, height - shoulder));
  return TRAIL_HALF + (y - shoulder) * slope;
};
const bandAt = (y, height) => {
  const climbed = 1 - (y - PEAK_Y) / (height - PEAK_Y);
  return BANDS.findIndex((band) => climbed <= band.upTo);
};

// Where a side of the mountain (points going down) is at height `y`.
const edgeAt = (points, y) => {
  const i = points.findIndex((p) => p[1] >= y);
  if (i < 0) return points[points.length - 1][0];
  if (i === 0) return points[0][0];
  const [a, b] = [points[i - 1], points[i]];
  return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1] || 1);
};

// The whole mountain as flat facets, gathered into one path per color in each
// slice.
const buildMountain = (height) => {
  const random = seeded(29);
  const middle = WIDTH / 2;

  const side = (sign) => {
    const points = [];
    for (let y = PEAK_Y + 38; y < height; y += 46) {
      points.push([middle + sign * (halfWidth(y, height) + (random() - 0.35) * (y < SUMMIT_SPACE ? 20 : 46)), y + (random() - 0.5) * 20]);
    }
    return points;
  };
  const right = [[middle, PEAK_Y], ...side(1), [WIDTH + 200, height]];
  const left = [[middle, PEAK_Y], ...side(-1), [-200, height]];
  const slices = Array.from({ length: Math.ceil(height / SLICE) }, (_, i) => {
    // Each slice overlaps the next by a pixel, so no seam shows between them.
    const top = Math.max(PEAK_Y, i * SLICE - 1);
    const bottom = Math.min(height, (i + 1) * SLICE + 1);
    const within = (points) => [[edgeAt(points, top), top], ...points.filter((p) => p[1] > top && p[1] < bottom), [edgeAt(points, bottom), bottom]];
    return { top, bottom, outline: `M${[...within(right), ...within(left).reverse()].map((p) => p.map(Math.round)).join('L')}Z`, facets: {}, things: [], herd: [] };
  });
  const sliceAt = (y) => slices[Math.min(slices.length - 1, Math.max(0, Math.floor(y / SLICE)))];

  const cell = 92;
  const grid = [];
  for (let y = PEAK_Y - cell; y <= height + cell; y += cell * 0.8) {
    const row = [];
    for (let x = -cell; x <= WIDTH + cell; x += cell) {
      row.push([x + (grid.length % 2) * cell * 0.5 + (random() - 0.5) * cell * 0.7, y + (random() - 0.5) * cell * 0.55]);
    }
    grid.push(row);
  }
  const addFacet = (a, b, c) => {
    const x = (a[0] + b[0] + c[0]) / 3;
    const y = (a[1] + b[1] + c[1]) / 3;
    if (Math.abs(x - middle) > halfWidth(y, height) + 150) return;
    const band = Math.max(0, bandAt(Math.max(PEAK_Y, y + (random() - 0.5) * 130), height));
    // Sunlight comes from the left, so past the ridge everything is a shade darker.
    const ridge = middle + Math.sin(y / 260) * 60;
    const shade = Math.min(4, Math.max(0, Math.round((x < ridge ? 2.9 : 1.1) + (random() - 0.5) * 2.4)));
    const color = BANDS[band].colors[shade];
    const [low, high] = [Math.min(a[1], b[1], c[1]) - 2, Math.max(a[1], b[1], c[1]) + 2];
    slices.forEach(({ top, bottom, facets }) => {
      if (high < top || low > bottom) return;
      facets[color] = `${facets[color] || ''}M${a.map(Math.round)}L${b.map(Math.round)}L${c.map(Math.round)}Z`;
    });
  };
  for (let r = 0; r < grid.length - 1; r++) {
    for (let i = 0; i < grid[r].length - 1; i++) {
      const [a, b, c, d] = [grid[r][i], grid[r][i + 1], grid[r + 1][i], grid[r + 1][i + 1]];
      if (r % 2) { addFacet(a, b, d); addFacet(a, d, c); } else { addFacet(a, b, c); addFacet(b, d, c); }
    }
  }

  // Plants and rocks: small ones beside the trail, bigger ones farther out.
  const things = [];
  const plant = (list, x, y, scale) => {
    const Thing = list[Math.floor(random() * list.length)];
    things.push({ Thing, x: Math.round(middle + x), y: Math.round(y), scale: scale * (0.85 + random() * 0.3), flip: random() > 0.5 ? -1 : 1 });
  };
  for (let y = SUMMIT_SPACE + 40, row = 0; y < height - 6; y += 84, row++) {
    const band = BANDS[Math.max(0, bandAt(y, height))];
    const reach = halfWidth(y, height) - 50;
    [-1, 1].forEach((sign) => {
      if ((row + (sign > 0 ? 1 : 0)) % 2) plant(band.near, sign * (148 + random() * 34), y + random() * 40, 0.72);
      for (let x = 270 + random() * 80; x < reach; x += 130 + random() * 120) plant(band.trees, sign * x, y + random() * 60, 1.05);
    });
  }
  // The jungle floor.
  for (let x = -WIDTH / 2; x < WIDTH / 2; x += 74) {
    if (Math.abs(x) > 130) plant(BANDS[0].trees, x + random() * 40, height - 4 + random() * 16, 1.25);
    plant(BANDS[0].near, x + random() * 50, height + 6, 1.1);
  }
  const herd = [[-196, 0.6, '#e11d48'], [205, 0.52, '#2563eb'], [-330, 0.63, '#7c3aed']]
    .map(([x, climbed, blanket]) => ({ x: middle + x, y: height - climbed * (height - PEAK_Y), blanket, flip: x > 0 ? -1 : 1 }))
    .filter((l) => l.y > SUMMIT_SPACE + 60 && Math.abs(l.x - middle) < halfWidth(l.y, height) - 40);
  things.sort((a, b) => a.y - b.y).forEach((t) => sliceAt(t.y).things.push(t));
  herd.forEach((l) => sliceAt(l.y).herd.push(l));

  return slices;
};

const Ground = memo(function Ground({ slice, id }) {
  return (
    <>
      <clipPath id={id}><path d={slice.outline} /></clipPath>
      <g clipPath={`url(#${id})`}>
        <path d={slice.outline} fill="#7f8597" />
        {Object.entries(slice.facets).map(([color, d]) => <path key={color} d={d} fill={color} stroke={color} strokeWidth="1" />)}
      </g>
    </>
  );
});

const Life = memo(function Life({ slice }) {
  return (
    <>
      {slice.things.map(({ Thing, x, y, scale, flip }, i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${(scale * flip).toFixed(2)} ${scale.toFixed(2)})`}><Thing /></g>
      ))}
      {slice.herd.map((l) => (
        <g key={l.blanket} transform={`translate(${l.x} ${l.y}) scale(${0.62 * l.flip} .62)`}><Llama blanket={l.blanket} /></g>
      ))}
    </>
  );
});

// A 57-stop path is over 7000px tall, too much for some computers to paint at
// once (the mountain never appeared), so only the slices near the window are
// drawn.
const Mountain = memo(function Mountain({ height }) {
  const slices = useMemo(() => buildMountain(height), [height]);
  const box = useRef(null);
  const [near, setNear] = useState([0, -1]);
  useEffect(() => {
    const look = () => {
      const top = box.current?.getBoundingClientRect().top ?? 0;
      const first = Math.max(0, Math.floor(-top / SLICE) - 1);
      const last = Math.floor((window.innerHeight - top) / SLICE) + 1;
      setNear((old) => (old[0] === first && old[1] === last ? old : [first, last]));
    };
    look();
    window.addEventListener('scroll', look, { passive: true });
    window.addEventListener('resize', look);
    return () => {
      window.removeEventListener('scroll', look);
      window.removeEventListener('resize', look);
    };
  }, [height]);
  const shown = slices.map((slice, i) => ({ slice, i })).filter(({ i }) => i >= near[0] && i <= near[1]);
  return (
    <svg ref={box} className="absolute top-0 left-1/2 -translate-x-1/2 max-w-none" width={WIDTH} height={height} viewBox={`0 0 ${WIDTH} ${height}`}>
      {shown.map(({ slice, i }) => <Ground key={i} slice={slice} id={`mtn-slice-${i}`} />)}
      {shown.map(({ slice, i }) => <Life key={i} slice={slice} />)}
      <g transform={`translate(${WIDTH / 2} ${PEAK_Y + 6})`}><Flag /></g>
    </svg>
  );
});

const Range = ({ points, fill, className }) => (
  <svg viewBox="0 0 1200 300" preserveAspectRatio="none" className={`absolute inset-x-0 bottom-0 w-full ${className}`}>
    <path d={points} fill={fill} />
  </svg>
);

// A trail up the Andes, from jungle to snow, behind a page `height` px tall.
// `climbY` is how far down the page the climber stands: everything above it is
// in mist, which lifts as they go. At `done` the mist is gone and the sun is
// up behind the summit. `paused` freezes it while something covers the page.
export default function MountainScene({ height, climbY, progress = 0, done = false, paused = false }) {
  const mist = done ? 0 : Math.max(0, climbY - 70);
  return (
    <>
      <style>{STYLES}</style>
      <div aria-hidden="true" className={`mtn-scene mtn-sky fixed inset-0 pointer-events-none ${paused ? 'mtn-paused' : ''}`}>
        <div className="mtn-dawn absolute inset-0" style={{ opacity: done ? 1 : progress * 0.35 }} />
        {done && <div className="mtn-sun absolute left-1/2 top-[8%] -translate-x-1/2 w-[70vmin] h-[70vmin] rounded-full" style={{ background: 'radial-gradient(circle, #fff6d6 0 18%, rgba(255,214,120,.75) 30%, rgba(255,190,90,0) 70%)' }} />}
        <Range className="h-[46%]" fill="#8fb4d3" points="M0 300V170L90 96 150 140 250 40 330 130 420 84 520 170 620 60 720 150 800 104 900 20 1010 140 1090 90 1200 160V300Z" />
        <Range className="h-[34%]" fill="#6a94b5" points="M0 300V120L110 190 220 80 340 190 460 110 580 200 700 90 830 200 950 100 1070 190 1200 70V300Z" />
      </div>
      <div aria-hidden="true" className={`mtn-scene absolute inset-y-0 left-1/2 -translate-x-1/2 w-screen overflow-hidden pointer-events-none ${paused ? 'mtn-paused' : ''}`}>
        <Mountain height={height} />
        <div className="mtn-condor absolute left-[26%]" style={{ top: 150, width: 104, height: 46 }}><div><Condor /></div></div>
        <div
          className="mtn-mist absolute inset-x-0 top-0"
          style={{ height: mist, opacity: mist ? 1 : 0, background: 'linear-gradient(to bottom, rgba(236,245,251,.34) 0%, rgba(236,245,251,.52) 72%, rgba(236,245,251,.38) 88%, rgba(236,245,251,0) 100%)' }}
        >
          {[[-14, 210, 330, 0], [62, 300, 400, -22], [-22, 120, 300, -40]].map(([left, up, width, delay], i) => (
            <div key={i} className="mtn-cloud absolute" style={{ left: `${left}%`, bottom: up - 160, width, height: width / 3, opacity: 0.8, animationDelay: `${delay}s` }}><Cloud /></div>
          ))}
        </div>
      </div>
    </>
  );
}
