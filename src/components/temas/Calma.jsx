import { Fondo, Paisaje } from './piezas';

// A lake early in the morning, for the students who chose the calm theme. Nothing moves, and
// there is no strip: that's the point.
export function Cielo() {
  return (
    <Fondo sky="linear-gradient(#bfe0e4, #dcecea 44%, #f5efe0 70%, #cfe3e2)" adorno={{ tipo: 'ninguno' }}>
      <Paisaje h={280} className="absolute inset-x-0 bottom-0 w-full h-[48vh]">
        <circle cx="1020" cy="86" r="34" fill="#fff8e0" />
        <path d="M0 176 130 70l110 76 120-60 180 90h120l160-84 130 62 120-76 130 98v8H0Z" fill="#a9cdd0" /><path d="M0 184 90 128l130 44 140-32 200 44h160l190-46 130 40 160-44v50H0Z" fill="#7fb0b3" />
        <path d="M0 182h1200v98H0Z" fill="#b5d6d8" /><path d="M0 184 90 226l130-30 140 24 200-32h160l190 34 130-28 160 30v-40H0Z" fill="#9cc5c8" opacity=".7" />
        <path d="M60 236h130M240 250h90M900 232h150M1040 254h110" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".7" />
        {[[22, 190, 1], [58, 188, 0.75], [1176, 190, 1.05], [1136, 188, 0.75]].map(([x, y, s]) => <path key={x} transform={`translate(${x} ${y}) scale(${s})`} d="M0-78 16-44H9l14 24h-9l16 22h-60l16-22h-9l14-24h-7Z" fill="#4f8a8c" />)}
      </Paisaje>
    </Fondo>
  );
}
