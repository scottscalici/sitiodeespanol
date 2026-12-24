import { Link } from 'react-router-dom';
import { shortDate } from '../../utils/examFlights';
import { countryColors } from '../../utils/countries';
import { songColors } from '../../utils/songs';

// Four sleeve designs. Each is only shapes in the song's two colors, with the
// title over them, so a new song has its cover as soon as it is written down.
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

function Sleeve({ song }) {
  const colors = songColors(song);
  const flag = countryColors(song.pais);
  const title = song.titulo || 'Sin título';
  return (
    <div className="relative aspect-square overflow-hidden rounded-[3px] text-left" style={{ background: colors[0], containerType: 'inline-size', boxShadow: '0 6px 14px rgba(0,0,0,.45), inset 0 0 0 1px rgba(255,255,255,.14)' }}>
      <svg aria-hidden="true" viewBox="0 0 200 200" className="absolute inset-0 w-full h-full">{ART[hash(title) % ART.length](colors)}</svg>
      <div className="absolute inset-0 flex flex-col p-[7%]" style={{ background: `linear-gradient(${colors[0]} 34%, transparent 72%)` }}>
        <span className="font-black leading-[1.02] tracking-tight text-white break-words" style={{ fontSize: `${titleSize(title)}cqw` }}>{title}</span>
        <span className="mt-[4%] font-bold text-white" style={{ fontSize: 'max(12px, 7.500cqw)' }}>{song.artista}</span>
      </div>
      {flag && (
        <span aria-hidden="true" className="absolute right-[7%] bottom-[7%] flex h-[7%] w-[20%] ring-1 ring-black/30">
          {flag.map((color, i) => <span key={i} className="flex-1" style={{ background: color }} />)}
        </span>
      )}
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
                className={`block rounded-lg p-1.5 outline-offset-2 transition-colors ${on ? 'bg-amber-300/25' : 'hover:bg-white/10'}`}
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
