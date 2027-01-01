import { createElement } from 'react';

const W = 720;
const SPAN = 180; // from one hook to the next
const sag = (x, dip) => 5 + dip * (1 - ((((x % SPAN) / SPAN) * 2) - 1) ** 2);

// What hangs from the string. Each one is drawn around its own knot, 42 tall at most.
const Luz = ({ color, n }) => (
  <>
    <circle cy="9" r="11" fill={color} opacity=".22" className={`guirnalda-${n % 3}`} />
    <rect x="-2.500" y="-1" width="5" height="5" rx="1" fill="#0a0f2a" />
    <path d="M0 3.500c4 0 5.500 3.500 5.500 6.500S3 16 0 16s-5.500-3-5.500-6S-4 3.500 0 3.500Z" fill={color} />
    <path d="M-2.500 8c0-1.500 1-2.500 2-2.800" fill="none" stroke="#fff" strokeWidth="1.200" strokeLinecap="round" />
  </>
);
// The holes are real holes, so the sky shows through.
const Papel = ({ color }) => <path fillRule="evenodd" fill={color} d="M-19-1H19V25q-3.200 5-6.400 0-3.200 5-6.400 0-3.200 5-6.200 0-3.200 5-6.400 0-3.200 5-6.400 0-3.200 5-6.400 0ZM0 7a4 4 0 1 0 .01 0ZM-12 5l3 4-3 4-3-4ZM12 5l3 4-3 4-3-4ZM-7 17h3v4h-3ZM4 17h3v4H4ZM-14 17h3v4h-3ZM11 17h3v4h-3ZM0 2l2 2-2 2-2-2Z" />;
const Farolillo = ({ color, n }) => (
  <>
    <circle cy="14" r="17" fill={color} opacity=".18" className={`guirnalda-${n % 3}`} />
    <path d="M0 2c8 0 12 5.500 12 12S8 26 0 26-12 20.500-12 14-8 2 0 2Z" fill={color} />
    <path d="M0 2c-3.500 4-5 8-5 12s1.500 8 5 12M0 2c3.500 4 5 8 5 12s-1.500 8-5 12M-10 7.500H10M-12 14H12M-10 20.500H10" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="1.300" />
    <path d="M-4 1h8v3h-8ZM-4 24.500h8v3h-8Z" fill="#2c1a10" /><path d="M-2.500 27.500v6M0 27.500v8M2.500 27.500v6" stroke={color} strokeWidth="1.400" />
  </>
);
const Banderin = ({ color }) => <><path d="M-13-1h26L0 27Z" fill={color} /><path d="M-13-1h26l-2.200 4.700h-21.600Z" fill="#fff" opacity=".4" /></>;
const Corazon = ({ color }) => <><path d="M0 27C-14 17-14 5-7 3.500-3 2.700-.700 5 0 7 .700 5 3 2.700 7 3.500 14 5 14 17 0 27Z" fill={color} /><path d="M-8 9c.400-2 1.500-3 3-3.200" fill="none" stroke="#fff" strokeWidth="1.800" strokeLinecap="round" opacity=".8" /></>;
const Trebol = ({ color }) => <><path d="M0 14c1 6 1 9 4 13" fill="none" stroke="#145c33" strokeWidth="2.400" strokeLinecap="round" />{[0, 120, 240].map((turn) => <path key={turn} transform={`translate(0 12) rotate(${turn})`} d="M0 0C-8-3-9-12-4.500-12.500-1.500-12.800 0-10 0-9 0-10 1.500-12.800 4.500-12.500 9-12 8-3 0 0Z" fill={color} />)}</>;
const Carambano = ({ color, n }) => <><path d={`M-9-3H9L${3 - (n % 3)} ${14 + ((n * 7) % 4) * 6} 0 ${20 + ((n * 5) % 4) * 6}-4 ${10 + (n % 3) * 4}Z`} fill={color} opacity=".9" /><path d={`M-3 0-1 ${10 + ((n * 5) % 4) * 4}`} stroke="#fff" strokeWidth="1.600" strokeLinecap="round" /></>;

const Calabaza = ({ color, n }) => <><circle cy="14" r="17" fill="#ffc35a" opacity=".22" className={`guirnalda-${n % 3}`} /><path d="M0 1v5" stroke="#3f7a3a" strokeWidth="3.500" /><path d="M0 5c9-3 14 2 14 10s-6 12-14 12-14-4-14-12S-9 2 0 5Z" fill={color} /><path d="M-4 5q-5 11 0 22M4 5q5 11 0 22" stroke="#000" strokeOpacity=".2" strokeWidth="1.600" fill="none" /><path d="M-8 14l4-4 2 5ZM8 14l-4-4-2 5ZM-9 18q9 4 18 0-2 6-9 6t-9-6Z" fill="#fff0a8" /></>;
const Pompon = ({ color }) => <>{Array.from({ length: 9 }, (_, i) => <circle key={i} cx={Math.cos(i * 0.7) * 6} cy={9 + Math.sin(i * 0.7) * 6} r="4" fill={color} />)}<circle cy="9" r="6" fill={color} /><circle cx="-2" cy="7" r="2" fill="#fff" opacity=".5" /><path d="M-3 17l-3 12M0 17v14M3 17l3 12" stroke={color} strokeWidth="2.400" strokeLinecap="round" /></>;

const Hoja = ({ color, n }) => <g transform={`rotate(${((n * 31) % 40) - 20})`}><path d="M0 2C-11 8-11 22 0 31 11 22 11 8 0 2Z" fill={color} /><path d="M0 3v26M0 13l-6-4M0 13l6-4M0 21l-6-4M0 21l6-4" stroke="#fff" strokeOpacity=".45" strokeWidth="1.400" /></g>;

// [drawing, how many to a tile, dip of the string, its color, the colors by default]
const TIPOS = {
  luces: [Luz, 24, 20, '#0a0f2a', ['#ffd77a', '#ff8a7a', '#cfe58a', '#9fc5ff', '#ffd77a', '#ffb3dd']],
  papel: [Papel, 16, 9, '#5b3a29', ['#e5397f', '#f7a823', '#1f9e8f', '#7a3fb0', '#e8502f', '#2f7fd0', '#8fb52e', '#f2c230']],
  farolillos: [Farolillo, 16, 12, '#4a2a18', ['#d6252e', '#1d8a4e', '#f4f0e4', '#d6252e', '#f0a91f', '#1d8a4e', '#2c6fc2', '#f4f0e4']],
  banderines: [Banderin, 24, 14, '#3a2b3f', ['#f7b52b', '#e5397f', '#22a699', '#7a3fb0', '#f0642f', '#3b82d6']],
  corazones: [Corazon, 16, 14, '#8a2f4d', ['#e5395f', '#ff8fab', '#c2185b', '#ffc2d1']],
  treboles: [Trebol, 16, 14, '#145c33', ['#2f9e52', '#5cc46f', '#1f7f41', '#8bd67f']],
  calabazas: [Calabaza, 16, 14, '#1c0f2e', ['#f58a1f', '#e0641a', '#ffa62e']],
  pompones: [Pompon, 24, 12, '#7a2a1c', ['#e5397f', '#f7c52b', '#1f9e8f', '#d6302a', '#8e44ad', '#f0802c']],
  hojas: [Hoja, 32, 12, '#5c3a28', ['#d9542c', '#f0a93c', '#c93a2c', '#e8902c', '#b5652c']],
  carambanos: [Carambano, 40, 0, '#dff1ff', ['#dff1ff', '#bfe2fb', '#eef9ff']],
};

// A string of something, hung along the top: party lights, papel picado, lanterns. It
// repeats to fill any width. `id` has to be its own when two are on one page.
export default function Guirnalda({ tipo = 'luces', colores, id = `guirnalda-${tipo}`, className = '', style }) {
  if (tipo === 'ninguno') return null;
  const [drawing, count, dip, cord, usual] = TIPOS[tipo];
  const colors = colores || usual;
  return (
    <svg aria-hidden="true" className={`pointer-events-none ${className}`} style={style}>
      <defs>
        <pattern id={id} width={W} height="48" patternUnits="userSpaceOnUse">
          <path d={Array.from({ length: W / SPAN }, (_, i) => `M${i * SPAN} 5Q${(i + 0.5) * SPAN} ${5 + dip * 2} ${(i + 1) * SPAN} 5`).join('')} fill="none" stroke={cord} strokeWidth="2" />
          {Array.from({ length: count }, (_, i) => {
            const x = ((i + 0.5) * W) / count;
            return <g key={i} transform={`translate(${x} ${sag(x, dip)})`}>{createElement(drawing, { color: colors[i % colors.length], n: i })}</g>;
          })}
        </pattern>
      </defs>
      <rect width="100%" height="48" fill={`url(#${id})`} />
    </svg>
  );
}
