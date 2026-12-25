import { Flag } from '../scenes/mountainArt';

// One Learning Path as a mountain, 240 wide and 200 tall. `trail` goes from the foot to the
// top, always across the front.
const JUNGLE = {
  trail: [[70, 196], [132, 176], [84, 150], [142, 126], [98, 102], [134, 78], [108, 58], [119, 32]],
  art: (
    <>
      <path d="M0 200C26 156 52 84 96 42 108 29 130 29 143 43 188 92 214 158 240 200Z" fill="#23784c" />
      <path d="M119 32C131 32 137 36 143 43 188 92 214 158 240 200H138C160 150 132 96 119 32Z" fill="#175c39" />
      <path d="M40 146c16-10 30-6 38 8M56 104c12-8 24-4 30 6M166 120c12-6 22 0 26 10M176 164c12-6 24 0 28 10M88 66c8-5 16-3 20 4" fill="none" stroke="#3aa56b" strokeWidth="7" strokeLinecap="round" />
      {[[22, 188], [48, 178], [182, 184], [206, 192], [160, 190]].map(([x, y]) => <g key={x}><path d={`M${x} ${y + 12}v-14`} stroke="#5b4028" strokeWidth="4" /><ellipse cx={x} cy={y - 6} rx="13" ry="10" fill="#2f9a60" /></g>)}
    </>
  ),
};
const SNOW = {
  trail: [[78, 196], [140, 176], [92, 150], [146, 128], [104, 104], [138, 82], [112, 58], [124, 26]],
  art: (
    <>
      <path d="M0 200 48 118 74 132 124 26 160 96 180 84 240 200Z" fill="#73809a" />
      <path d="M124 26 160 96 180 84 240 200H150L132 138 142 96Z" fill="#525d76" />
      <path d="M48 118 74 132 60 160 40 172ZM180 84 204 130 190 150 172 118Z" fill="#8c98b0" />
      <path d="M124 26 95 88 108 80 116 94 127 78 138 92 148 74Z" fill="#fff" />
      <path d="M124 26 148 74 138 92 127 78Z" fill="#d5dfee" />
      <path d="M180 84 171 89 178 102 184 96 190 104Z" fill="#eef3fa" />
    </>
  ),
};
const VOLCANO = {
  trail: [[66, 196], [134, 178], [88, 154], [142, 132], [100, 108], [136, 88], [106, 70], [98, 44]],
  art: (
    <>
      <path d="M118 40C104 24 128 16 120 2 146 10 136 24 146 40Z" fill="#fff" fillOpacity=".75" />
      <path d="M0 200C44 160 72 104 92 44Q121 54 150 44C168 104 196 160 240 200Z" fill="#b4763d" />
      <path d="M126 50Q140 50 150 44C168 104 196 160 240 200H142C156 150 130 100 126 50Z" fill="#8a5427" />
      <ellipse cx="121" cy="45" rx="29" ry="7" fill="#4b2411" />
      <path d="M108 47q13 6 26 0l-3 24-6-9-5 15-5-14Z" fill="#ff7a2f" />
      <path d="M34 184l12-14M58 190l8-16M186 178l-8-14M206 192l-12-12" stroke="#d6a062" strokeWidth="5" strokeLinecap="round" />
    </>
  ),
};
const KINDS = { vocab: JUNGLE, verb: SNOW, grammar: VOLCANO };

const lengths = (points) => points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]));
// The trail up to `part` (0 to 1) of its length; the last point is where the student is.
const walked = (points, part) => {
  const steps = lengths(points);
  let left = steps.reduce((a, b) => a + b, 0) * part;
  const path = [points[0]];
  for (let i = 0; i < steps.length; i++) {
    if (left <= steps[i]) {
      const t = steps[i] ? left / steps[i] : 0;
      return [...path, points[i].map((v, k) => v + (points[i + 1][k] - v) * t)];
    }
    left -= steps[i];
    path.push(points[i + 1]);
  }
  return path;
};
const line = (points) => points.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join(' ');

const Camp = () => (
  <g>
    <ellipse cx="2" cy="1" rx="22" ry="5" fill="#000" fillOpacity=".3" />
    <path d="M-17 0 0-25 17 0Z" fill="#ffb020" stroke="#5a2b06" strokeWidth="2" strokeLinejoin="round" />
    <path d="M-5 0 0-15 5 0Z" fill="#5a2b06" />
    <path d="M0-25V-31" stroke="#5a2b06" strokeWidth="2" />
  </g>
);

// A flag at the top when it's finished, a camp wherever the student is until then.
export default function Peak({ kind, percent, className = '' }) {
  const { trail, art } = KINDS[kind] || JUNGLE;
  const top = trail.at(-1);
  const so = walked(trail, Math.min(1, (percent || 0) / 100));
  const here = so.at(-1);
  return (
    <svg viewBox="0 -44 240 244" aria-hidden="true" className={className}>
      {art}
      <polyline points={line(trail)} fill="none" stroke="#2a1c10" strokeOpacity=".35" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <polyline points={line(trail)} fill="none" stroke="#f4e2bd" strokeWidth="4" strokeDasharray="1 8" strokeLinecap="round" strokeLinejoin="round" />
      {percent > 0 && <polyline points={line(so)} fill="none" stroke="#ffb020" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />}
      {percent >= 100 ? <g transform={`translate(${top.join(' ')}) scale(.85)`}><Flag /></g> : percent > 0 && <g transform={`translate(${here.map((v) => v.toFixed(1)).join(' ')})`}><Camp /></g>}
    </svg>
  );
}
