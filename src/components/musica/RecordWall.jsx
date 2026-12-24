import { useState } from 'react';
import { Link } from 'react-router-dom';
import { shortDate } from '../../utils/examFlights';
import { countryColors } from '../../utils/countries';
import { songColors } from '../../utils/songs';

// Four designs for songs without a picture: shapes in the song's two colors.
const ART = [
  ([, b]) => (
    <>
      <circle cx="146" cy="138" r="74" fill={b} />
      <path d="M72 160H220V168H72ZM72 178H220V184H72Z" fill="#fff" opacity=".22" />
    </>
  ),
  ([, b]) => (
    <g fill={b}>
      <path d="M0 200L200 78V200Z" />
      <path d="M0 176L200 54V62L0 184Z" opacity=".7" />
      <path d="M0 158L200 36V40L0 162Z" opacity=".5" />
    </g>
  ),
  ([, b]) => (
    <g fill="none" stroke={b} strokeWidth="11">
      {[24, 48, 72, 96].map((r) => <circle key={r} cx="200" cy="200" r={r} />)}
    </g>
  ),
  ([, b]) => (
    <g fill={b}>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <rect key={i} x={14 + i * 23} y={186 - [34, 62, 48, 86, 70, 96, 54, 78][i]} width="14" height={[34, 62, 48, 86, 70, 96, 54, 78][i]} />)}
    </g>
  ),
];
const hash = (text) => [...text].reduce((h, c) => (h * 33 + c.charCodeAt(0)) >>> 0, 5);
const titleSize = (title) => {
  const longest = Math.max(...title.split(/\s+/).map((w) => w.length));
  return Math.min(title.length <= 10 ? 19 : title.length <= 22 ? 14 : 11.5, 132 / longest);
};

// What makes the picture cardboard: the fold of the spine, light across the
// lamination, the ring the record has pressed into it over the years, worn edges.
const CARDBOARD = [
  'linear-gradient(90deg, rgb(0 0 0 / .45), rgb(255 255 255 / .3) 1.500%, rgb(0 0 0 / .05) 3.200%, rgb(0 0 0 / .4) 4%, rgb(255 255 255 / .16) 4.800%, transparent 8%)',
  'radial-gradient(circle, transparent 60.500%, rgb(255 255 255 / .11) 61.500%, rgb(0 0 0 / .12) 63%, transparent 64.500%)',
  'linear-gradient(115deg, rgb(255 255 255 / .22), transparent 26% 58%, rgb(255 255 255 / .1) 70%, transparent 82%)',
].join(', ');
const EDGES = 'inset 0 1px 0 rgb(255 255 255 / .5), inset -1px 0 0 rgb(255 255 255 / .35), inset 0 0 14px rgb(0 0 0 / .35)';

const Disc = ({ color }) => (
  <svg aria-hidden="true" viewBox="0 0 100 100" className="absolute top-[3%] right-0 h-[94%] transition-transform duration-300 group-hover:translate-x-[5%] motion-reduce:transition-none">
    <circle cx="50" cy="50" r="49.500" fill="#0c0b0b" stroke="#6b6560" strokeWidth=".8" />
    {[46, 42, 38, 34, 30, 26].map((r) => <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="#fff" strokeOpacity=".17" strokeWidth=".7" />)}
    <path d="M50 50 99 39A50 50 0 0 1 99 61Z" fill="#fff" opacity=".09" />
    <circle cx="50" cy="50" r="17" fill={color} />
  </svg>
);

// A record in its sleeve, with the song's own picture on the front and its title
// and artist over it. A song without a picture (or with one that doesn't load)
// gets a drawn front.
function Sleeve({ song }) {
  const [failed, setFailed] = useState(false);
  const photo = song.imagen && !failed;
  const colors = songColors(song);
  const flag = countryColors(song.pais);
  const title = song.titulo || 'Sin título';
  return (
    <div className="relative aspect-[10/8.700]">
      <Disc color={colors[1]} />
      <div className="absolute inset-y-0 left-0 aspect-square overflow-hidden rounded-[2px] text-left" style={{ background: colors[0], containerType: 'inline-size', boxShadow: '3px 5px 12px rgb(0 0 0 / .55)' }}>
        <div className="absolute inset-x-0 top-0 flex h-[11%] items-center justify-between bg-[#f3ead6] pr-[5%] pl-[8%] text-[#1a1210]">
          <span aria-hidden="true" className="font-black tracking-[.18em]" style={{ fontSize: '4.800cqw' }}>ESTÉREO</span>
          {flag && (
            <span aria-hidden="true" className="flex h-[52%] w-[13%] ring-1 ring-black/30">
              {flag.map((color, i) => <span key={i} className="flex-1" style={{ background: color }} />)}
            </span>
          )}
        </div>
        <div className="absolute inset-x-0 top-[11%] bottom-0 overflow-hidden">
          {photo ? (
            <img src={song.imagen} alt="" loading="lazy" onError={() => setFailed(true)} className="absolute inset-0 h-full w-full object-cover object-[50%_20%]" />
          ) : (
            <svg aria-hidden="true" viewBox="0 0 200 200" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 w-full h-full">{ART[hash(title) % ART.length](colors)}</svg>
          )}
          <div
            className={`absolute inset-0 flex flex-col p-[7%] pl-[9%] ${photo ? 'justify-end' : ''}`}
            style={{ background: photo ? 'linear-gradient(transparent 30%, rgb(0 0 0 / .65) 58%, rgb(0 0 0 / .9))' : `linear-gradient(${colors[0]} 34%, transparent 72%)` }}
          >
            <span className="font-black leading-[1.02] tracking-tight text-white break-words" style={{ fontSize: `${titleSize(title) * (photo ? 0.85 : 0.95)}cqw` }}>{title}</span>
            <span className="mt-[3%] font-bold text-white" style={{ fontSize: 'max(12px, 7.500cqw)' }}>{song.artista}</span>
          </div>
        </div>
        <span aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: CARDBOARD, boxShadow: EDGES }} />
      </div>
    </div>
  );
}

export default function RecordWall({ wall, loading, playing }) {
  return (
    <section aria-label="La pared de discos">
      <h2 className="text-2xl! font-black! text-white! m-0!">La pared</h2>
      <p className="text-amber-100 mb-5!">Todas las canciones de tu clase. Toca un disco para ponerlo.</p>
      {!loading && !wall.length && <p className="text-lg text-amber-100">La pared está vacía por ahora. Aquí estará la primera canción de tu clase.</p>}
      <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-5 gap-y-7 list-none p-0 m-0">
        {wall.map((song) => {
          const on = song.id === playing;
          return (
            <li key={song.id} style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 240px' }}>
              <Link
                to={`/musica/${song.id}`}
                aria-current={on ? 'true' : undefined}
                aria-label={`${song.titulo}, ${song.artista}${song.pais ? `, ${song.pais}` : ''}. En clase el ${shortDate(song.fecha)}`}
                className={`group block rounded-lg p-1.5 outline-offset-2 transition-colors ${on ? 'bg-amber-300/25' : 'hover:bg-white/10'}`}
              >
                <Sleeve song={song} />
                <span aria-hidden="true" className="block h-2 -mx-0.5 rounded-sm" style={{ background: 'linear-gradient(#a8744a, #5a3820)', boxShadow: '0 3px 5px rgba(0,0,0,.4)' }} />
                <span className="block pt-2 text-center text-sm font-bold text-amber-100">{on ? 'En el tocadiscos' : shortDate(song.fecha)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
