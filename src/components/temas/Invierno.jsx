import { useState } from 'react';
import { Fondo, Paisaje } from './piezas';
import { COPOS } from './copos';

// The same day in January, in Michigan and in Mar del Plata, with a bar to go from one to
// the other.
const Pino = ({ x, y, s = 1, snow = true }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-5 0h10v14H-5Z" fill="#5b4332" />
    {[[46, 34], [36, 58], [25, 80]].map(([w, top], i) => <g key={top}><path d={`M${-w} ${4 - i * 24}L0 ${-top - 8}L${w} ${4 - i * 24}Z`} fill={i % 2 ? '#2f6b58' : '#285c4c'} />{snow && <path d={`M${-w * 0.52} ${-28 - i * 21}L0 ${-top - 8}L${w * 0.52} ${-28 - i * 21}q${-w * 0.2} 10 ${-w * 0.36} 1t${-w * 0.36} 1-${w * 0.32}-2Z`} fill="#fff" />}</g>)}
  </g>
);

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#123a6b, #3f86b8 48%, #a9d3e8 80%, #eaf6fc)" adorno={{ tipo: 'carambanos' }} copos={COPOS.invierno}>
      <Paisaje h={260} className="absolute inset-x-0 bottom-0 w-full h-[38vh]">
        <path d="M0 130 170 60l120 62 150-88 190 98 140-70 180 82 130-64 120 60v120H0Z" fill="#7fb2d1" /><path d="m440 34-52 30 30 4 22-14 26 16 30-8ZM770 62l-40 20 24 6 18-10 20 10 20-6Z" fill="#f4fbff" />
        <path d="M0 176q180-50 360-14t420-8 420 16v90H0Z" fill="#d8ecf6" />
        {[[60, 196, 0.9], [150, 210, 1.15], [1010, 190, 0.8], [1120, 212, 1.2], [300, 190, 0.6], [880, 184, 0.6]].map(([x, y, s]) => <Pino key={x} x={x} y={y} s={s} />)}
        <path d="M0 214q300-34 620-6t580-10v62H0Z" fill="#fff" />
      </Paisaje>
    </Fondo>
  );
}

const Michigan = () => (
  <Paisaje>
    <path d="M0 0h1200v300H0Z" fill="#9cc6df" /><path d="M0 0h1200v120H0Z" fill="#6ea5c9" opacity=".6" />
    <path d="M0 176h1200v60H0Z" fill="#5f93b5" /><path d="M90 196h120M260 210h90M700 192h130M960 206h140M430 200h60" stroke="#cfe6f3" strokeWidth="5" strokeLinecap="round" />
    <path d="M700 300q-20-96 150-106t350 20v86Z" fill="#f6fbff" />
    {/* the lighthouse */}
    <g transform="translate(610 0)">
      <path d="M-110 214q110-26 220 0l30 40h-280Z" fill="#e4f1f8" /><path d="M-64 168h46v52h-46Z" fill="#b8432f" /><path d="m-72 170 31-26 31 26Z" fill="#fff" /><path d="M-52 184h12v14h-12Z" fill="#ffe08a" />
      <path d="M-20 218 -12 84h30l8 134Z" fill="#c8402c" /><path d="M-16 150h38l2 24h-42Z" fill="#fff" /><path d="M-20 78h46v9h-46Z" fill="#2c3b4d" /><path d="M-10 54h26v24h-26Z" fill="#ffe89a" /><path d="M-14 54h34L3 36Z" fill="#8f2a1c" /><path d="M-4 54v24M9 54v24" stroke="#2c3b4d" strokeWidth="2.500" />
      <path d="M-18 78q8-9 21-8t21 8Z" fill="#fff" />
    </g>
    {[[300, 246, 1], [380, 232, 0.72], [90, 256, 1.25], [860, 250, 1.1], [1010, 236, 0.8], [1120, 262, 1.3]].map(([x, y, s]) => <Pino key={x} x={x} y={y} s={s} />)}
    <path d="M0 242q260-28 560 6t640-12v64H0Z" fill="#fff" />
    {/* the snowman */}
    <g transform="translate(470 256)"><ellipse cy="4" rx="30" ry="24" fill="#f4faff" stroke="#c9dfec" strokeWidth="2" /><circle cy="-30" r="19" fill="#f4faff" stroke="#c9dfec" strokeWidth="2" /><path d="M-17-20q17 9 34 0l3 8q-20 10-40 0ZM10-14l16 22-9 5-12-22Z" fill="#d6402f" /><path d="M-15-46h30v6h-30ZM-10-66h20v22h-20Z" fill="#26364a" /><path d="m0-31 17 4-17 4Z" fill="#f08a24" /><circle cx="-7" cy="-36" r="2.400" fill="#26364a" /><circle cx="6" cy="-36" r="2.400" fill="#26364a" /></g>
    {Array.from({ length: 70 }, (_, i) => <circle key={i} cx={(i * 173) % 1200} cy={(i * 97) % 290} r={2 + (i % 3)} fill="#fff" opacity=".9" />)}
  </Paisaje>
);

const Carpa = ({ x, color }) => <g transform={`translate(${x} 252)`}><path d="M-38 0v-42L0-70l38 28V0Z" fill="#fff" />{[-30, -14, 2, 18].map((w) => <path key={w} d={`M${w} 0v-52h9V0Z`} fill={color} />)}<path d="M-44-40 0-74l44 34-5 6L0-63l-39 29Z" fill={color} /><path d="M-15 0v-30h30V0Z" fill="#5b4332" opacity=".55" /></g>;

const MarDelPlata = () => (
  <Paisaje>
    <path d="M0 0h1200v300H0Z" fill="#5cc0ea" /><path d="M0 110h1200v70H0Z" fill="#a7e0f3" />
    <circle cx="770" cy="62" r="62" fill="#fff2b0" opacity=".45" /><circle cx="770" cy="62" r="40" fill="#ffd84d" />
    <path d="M0 176V132h60v-30h54v44h40V92h66v58h46v-34h44v60ZM1200 176v-54h-62V88h-58v54h-44v-30h-60v40h-44v24Z" fill="#e9d9c0" /><path d="M70 112h34v8H70ZM164 104h46v8h-46ZM164 120h46v8h-46ZM1090 100h38v8h-38ZM1090 116h38v8h-38ZM986 124h40v8h-40Z" fill="#8fb7c9" />
    <path d="M0 172h1200v60H0Z" fill="#1a8fb8" /><path d="M0 200q50-12 100 0t100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0v20H0Z" fill="#37b0cf" /><path d="M0 222q60-16 120 0t120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0v14H0Z" fill="#fff" />
    <path d="M0 232h1200v68H0Z" fill="#f4d9a0" /><path d="M0 232h1200v8H0Z" fill="#e0bd7c" />
    {/* the stone sea lion of its beach */}
    <g transform="translate(610 246)"><path d="M-62 6h124v16H-62Z" fill="#c9b79c" /><path d="M-54 6c-8-24 16-40 44-40 8-20 14-44 28-52 12-6 24 2 30 12-6 6-14 8-16 14-2 24 6 40 10 66Z" fill="#8d7a66" /><path d="M16-82c10-8 22-4 30 8-6 5-12 7-16 12Z" fill="#a08c76" /><circle cx="27" cy="-74" r="2.800" fill="#33281f" /><path d="M-54 6c-10-4-20-2-26 4 8 2 16 2 26 0ZM4 6c6-10 18-12 28 0Z" fill="#76654f" /></g>
    <Carpa x={120} color="#e0503a" /><Carpa x={230} color="#2f7fd0" /><Carpa x={960} color="#f2a52c" /><Carpa x={1080} color="#1f9e8f" />
    {/* an umbrella where the snowman is, and ice cream */}
    <g transform="translate(470 262)"><path d="M0 14-10-74" stroke="#7a5a3a" strokeWidth="5" strokeLinecap="round" /><path d="M-66-52q46-52 112-16-26-4-36 6-20-10-38 2-20-4-38 8Z" fill="#e5397f" /><path d="M-29-60q18-12 38-2L-10-86Z" fill="#fff" opacity=".85" /><path d="M10 14h64l10-10H22Z" fill="#2f7fd0" /><path d="M22 4h62l2-4H30Z" fill="#fff" /></g>
    <path d="m800 250 9 30 9-30Z" fill="#d99a4e" /><circle cx="809" cy="244" r="12" fill="#ff9fc0" /><circle cx="809" cy="232" r="9" fill="#fff4dc" />
    <path d="M300 60q9-9 18 0 9-9 18 0M360 84q7-7 14 0 7-7 14 0M900 50q9-9 18 0 9-9 18 0" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
  </Paisaje>
);

export function Banda() {
  const [cut, setCut] = useState(50);
  const line = cut > 72
    ? ['Michigan, −6 °C.', 'Abrigo, guantes y el coche lleno de nieve.']
    : cut < 28
      ? ['Mar del Plata, 27 °C.', 'Playa, helado y sandalias. Las clases empiezan en marzo.']
      : ['El mismo día de enero.', 'Mueve la barra: Michigan o Mar del Plata, Argentina.'];
  return (
    <section aria-label="Dos eneros" className="text-left">
      <div className="relative h-56 sm:h-64 overflow-hidden rounded-2xl border-4 border-white shadow-xl has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-white">
        <MarDelPlata />
        <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - cut}% 0 0)` }}><Michigan /></div>
        <h2 className="absolute left-4 top-3 text-3xl! sm:text-4xl! m-0! leading-tight! text-white! pointer-events-none" style={{ fontFamily: 'var(--font-heading)', textShadow: '0 2px 8px rgba(8,40,80,.8)' }}>Dos eneros</h2>
        <div aria-hidden="true" className="absolute inset-y-0 w-1 -ml-0.5 bg-white pointer-events-none" style={{ left: `${cut}%` }}>
          <svg viewBox="0 0 48 48" className="absolute top-1/2 left-1/2 w-12 h-12 -ml-6 -mt-6 max-w-none"><circle cx="24" cy="24" r="22" fill="#fff" stroke="#123a6b" strokeWidth="3" /><path d="m19 15-9 9 9 9M29 15l9 9-9 9" fill="none" stroke="#123a6b" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </div>
        <input type="range" min="0" max="100" step="1" value={cut} onChange={(e) => setCut(Number(e.target.value))} aria-label="De Mar del Plata a Michigan" aria-valuetext={line[0]} className="absolute inset-0 w-full h-full m-0 opacity-0 cursor-ew-resize" />
      </div>
      <p aria-live="polite" className="m-0 mt-3 min-h-[3rem] w-fit max-w-full rounded-xl bg-[#123a6b] px-4 py-2 text-base sm:text-lg font-semibold leading-snug text-white"><b className="font-black text-[#ffe08a]">{line[0]}</b> {line[1]}</p>
    </section>
  );
}
