import { Link } from 'react-router-dom';
import { CardCornerDecoration, CardOverlay } from '../CardDecorations';
import { isImageUrl } from '../../utils/isImageUrl';

const SPOTIFY = 'M12 2a10 10 0 100 20 10 10 0 000-20zm4.3 14.4a.6.6 0 01-.83.2c-2.27-1.39-5.13-1.7-8.5-.93a.6.6 0 11-.27-1.17c3.69-.84 6.86-.48 9.4 1.07a.6.6 0 01.2.83zm1.2-2.72a.75.75 0 01-1.03.25c-2.6-1.6-6.56-2.06-9.63-1.13a.75.75 0 11-.44-1.44c3.51-1.07 7.87-.55 10.85 1.29a.75.75 0 01.25 1.03zm.1-2.83C14.9 9.06 9.9 8.88 6.98 9.77a.9.9 0 11-.53-1.72c3.35-1.02 8.9-.8 12.4 1.28a.9.9 0 11-.92 1.55z';

const Vinyl = () => (
  <svg viewBox="0 0 80 80" className="w-full h-full p-2" aria-hidden="true">
    <circle cx="40" cy="40" r="38" fill="#0b0a0a" />
    {[31, 26, 21].map((r) => <circle key={r} cx="40" cy="40" r={r} fill="none" stroke="#fff" strokeOpacity=".16" />)}
    <circle cx="40" cy="40" r="14" fill="#f2c14e" />
    <circle cx="40" cy="40" r="2.500" fill="#0b0a0a" />
  </svg>
);

// The day's song. On a day without one it opens the record shop, where every
// song the class has done stays on the wall.
export default function MusicaCard({ song, dia, cardTheme, image }) {
  const picture = song?.imagen || (isImageUrl(image) ? image : null);
  return (
    <Link
      to={song ? `/musica/${song.id}` : '/musica'}
      className="group relative block overflow-hidden rounded-2xl bg-gradient-to-br from-purple-600 via-purple-800 to-slate-900 p-5 shadow-xl transition-all hover:shadow-2xl hover:-translate-y-1"
      style={cardTheme.style}
    >
      <CardOverlay overlay={cardTheme.overlay} />
      <CardCornerDecoration decoration={cardTheme.cornerDecoration} />
      <div className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-lg">
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-purple-700"><path d={SPOTIFY} /></svg>
      </div>

      <div className="flex items-center gap-4">
        <div className="w-20 h-20 shrink-0 rounded-xl overflow-hidden shadow-lg bg-purple-950">
          {song && picture ? (
            <img src={picture} alt={song.titulo} className="w-full h-full object-cover" />
          ) : song && image ? (
            <div className="w-full h-full flex items-center justify-center text-4xl drop-shadow">{image}</div>
          ) : (
            <Vinyl />
          )}
        </div>
        <div className="min-w-0 flex-1 pr-8">
          <span className="block text-xs font-black uppercase tracking-widest text-purple-300 mb-1">{song ? `Música: Día ${dia}` : 'Música'}</span>
          <h2 className="text-xl font-black text-white truncate" style={{ color: cardTheme.headingColor }}>{song ? song.titulo : 'Tienda de Discos'}</h2>
          <p className="text-base text-purple-200 truncate" style={{ color: cardTheme.textColor }}>{song ? song.artista : 'Las canciones de tu clase'}</p>
        </div>
      </div>

      {/* Fake "Now Playing" progress bar */}
      <div className="mt-5 flex items-center gap-3">
        <div className="flex-1 h-1 rounded-full bg-white/20 overflow-hidden">
          {song && <div className="h-full w-1/4 rounded-full bg-white/70 group-hover:bg-white transition-colors" />}
        </div>
        <span className="text-xs font-bold text-purple-300 uppercase tracking-widest">{song ? 'Escuchar' : 'Ver los discos'}</span>
        <div className="w-9 h-9 shrink-0 rounded-full bg-white flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform">
          <svg viewBox="0 0 24 24" className="w-4 h-4 fill-purple-700 ml-0.5"><path d="M8 5v14l11-7z" /></svg>
        </div>
      </div>
    </Link>
  );
}
