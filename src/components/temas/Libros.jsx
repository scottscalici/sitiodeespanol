import { Fondo, Paisaje, Tira } from './piezas';
import { useAbrir } from './useAbrir';
import { COPOS } from './copos';
import { confetiDesde } from './confeti';

// The 23rd of April in Barcelona: a stall with books and roses. Each book says who it's for.
const LIBROS = [
  { t: 'Mafalda', de: 'Quino, Argentina.', texto: 'Una niña de seis años que entiende el mundo mejor que los adultos.', c: '#d6303a', h: 96, w: 40 },
  { t: 'Cajas de cartón', de: 'Francisco Jiménez, México.', texto: 'Su familia trabaja en los campos de California. Es su historia real.', c: '#c98b3c', h: 118, w: 34 },
  { t: 'La casa en Mango Street', de: 'Sandra Cisneros, Estados Unidos.', texto: 'Capítulos de una página. Perfecto para gente ocupada.', c: '#f0a02c', h: 108, w: 44 },
  { t: 'Manolito Gafotas', de: 'Elvira Lindo, España.', texto: 'Habla demasiado, y por suerte lo escribe todo.', c: '#2f7fd0', h: 100, w: 42 },
  { t: 'Como agua para chocolate', de: 'Laura Esquivel, México.', texto: 'Cada capítulo empieza con una receta. No lo leas con hambre.', c: '#6b2f1d', h: 122, w: 38 },
  { t: 'Cien años de soledad', de: 'Gabriel García Márquez, Colombia.', texto: 'Todos se llaman igual. Haz un árbol genealógico.', c: '#1f8f6a', h: 126, w: 52 },
  { t: 'Odas elementales', de: 'Pablo Neruda, Chile.', texto: 'Poemas a la cebolla, al tomate y a los calcetines.', c: '#7a3fb0', h: 102, w: 32 },
];

const Rosa = ({ x, y, s = 1, turn = 0 }) => <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${s})`}><path d="M0 0v52" stroke="#2f7a45" strokeWidth="4" strokeLinecap="round" /><path d="M0 30c12-12 20-10 24-6-6 10-14 12-24 6Z" fill="#3f9d57" /><path d="M0 8c-16 0-20-14-16-26 8 0 10-6 16-6s8 6 16 6C20-6 16 8 0 8Z" fill="#c8102e" /><path d="M-9-14c6 8 14 8 18 0M-4-18c4 5 7 5 9 0M-13-4c8 8 18 8 26 0" fill="none" stroke="#7d0a1e" strokeWidth="2.500" strokeLinecap="round" /></g>;

export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#3b6ea8, #8fbbd9 44%, #f7dcb4 78%, #f3b98a)" adorno={{ tipo: 'banderines', colores: ['#f2c230', '#c8102e', '#f2c230', '#c8102e'] }} copos={COPOS.libros}>
      <Paisaje h={280} className="absolute inset-x-0 bottom-0 w-full h-[42vh]">
        {/* Barcelona: the towers of the Sagrada Familia over the plane trees of the avenue */}
        <g transform="translate(470 0)"><g fill="#b98d68" opacity=".85">{[[520, 150], [552, 190], [588, 206], [624, 190], [656, 150]].map(([x, h]) => <path key={x} d={`M${x - 14} 250V${250 - h * 0.7}q4-${h * 0.25} 14-${h * 0.34} 10 ${h * 0.09} 14 ${h * 0.34}V250Z`} />)}<path d="M490 250v-66h220v66Z" /></g>
        {[[552, 190], [588, 206], [624, 190]].map(([x, h]) => <path key={x} d={`M${x - 6} ${262 - h * 0.7}h12M${x - 7} ${276 - h * 0.7}h14M${x - 7} ${290 - h * 0.7}h14`} stroke="#7d5a40" strokeWidth="4" />)}</g>
        <path d="M0 250V150h130v-24h120v40h110v-30h110v114ZM730 250V140h120v24h90v86ZM1160 250v-80h40v80Z" fill="#d79a72" opacity=".8" />
        {Array.from({ length: 24 }, (_, i) => <path key={i} d={`M${20 + (i % 12) * 38 + (i % 12 > 5 ? 500 : 0)} ${184 + Math.floor(i / 12) * 30}h14v18h-14Z`} fill="#8a5038" opacity=".7" />)}
        {[40, 200, 380, 820, 960, 1180].map((x, i) => <g key={x} transform={`translate(${x} 256)`}><path d="M-6 0v-70h12V0Z" fill="#7d6450" /><circle cx="-24" cy="-88" r="30" fill="#6aa84f" /><circle cx="22" cy="-92" r="34" fill="#7dbb5c" /><circle cx="0" cy="-116" r="30" fill={i % 2 ? '#8cc96a' : '#6aa84f'} /></g>)}
        <path d="M0 252h1200v28H0Z" fill="#c9b49a" />
      </Paisaje>
    </Fondo>
  );
}

export function Banda() {
  const { now, open } = useAbrir();
  const b = LIBROS[now];
  return (
    <Tira
      titulo="Un libro y una rosa"
      dice={b ? { key: now, inicio: `${b.t}, de ${b.de}`, texto: b.texto } : { key: 'x', texto: 'El 23 de abril, en Barcelona, la gente regala libros y rosas. Saca un libro: ¿cuál te llevas?' }}
      fondo="linear-gradient(#4a1524, #8a2338 66%, #a8522f)"
      arte={<Paisaje h={260}><path d="M0 222h1200v38H0Z" fill="#8a5a36" /><path d="M0 222h1200v8H0Z" fill="#c08a58" />
        <g>{[[-44, -16], [-22, -6], [0, 0], [22, 8], [44, 18]].map(([x, turn]) => <Rosa key={x} x={1060 + x} y={150 - Math.abs(x) * -0.2} turn={turn} s={1.15} />)}<path d="M1018 190h84l-10 44h-64Z" fill="#dfe7ea" /><path d="M1018 190h84l-2 9h-80Z" fill="#b9c6cc" /></g></Paisaje>}
    >
      <div className="mt-1 -mb-1 flex items-end justify-center sm:justify-start gap-0.5 sm:gap-2 sm:pl-6 h-40 sm:h-44">
        {LIBROS.map(({ t, c, h, w }, i) => (
          <button key={t} type="button" aria-label={t} aria-pressed={now === i} onClick={(e) => { open(i); confetiDesde(e.currentTarget, { shape: 'petalo', count: 14, colors: ['#c8102e', '#e8506a', '#ff9fb0'] }); }} className="tm-cosa h-full flex-1 max-w-[4.500rem] min-w-11 flex items-end" style={now === i ? { transform: 'translateY(-16px)' } : undefined}>
            <svg viewBox={`0 0 ${w + 4} 130`} preserveAspectRatio="xMidYMax meet" aria-hidden="true" className="w-full h-full drop-shadow-md">
              <rect x="2" y={130 - h} width={w} height={h} rx="3" fill={c} /><path d={`M2 ${142 - h}h${w}M2 ${147 - h}h${w}M2 118h${w}`} stroke="#ffe3a3" strokeWidth="2" /><path d={`M5 ${134 - h}v${h - 8}`} stroke="#fff" strokeWidth="2.500" opacity=".35" strokeLinecap="round" />
              <text transform={`translate(${w / 2 + 2} 112) rotate(-90)`} dy=".35em" fontSize={Math.min(13, (h - 34) / (t.length * 0.5))} fontWeight="700" fontFamily="Georgia, serif" fill="#fff" textLength={h - 36} lengthAdjust="spacingAndGlyphs">{t}</text>
            </svg>
          </button>
        ))}
      </div>
    </Tira>
  );
}
