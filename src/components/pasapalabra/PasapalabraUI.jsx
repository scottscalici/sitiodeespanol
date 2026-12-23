import { Link } from 'react-router-dom';
import PointsIndicator from '../PointsIndicator';

// The look every Pasapalabra game shares: blue rings, navy strokes, amber
// buttons.
const NAVY = '#0a1a3d';
const RINGS = {
  backgroundImage: `
    radial-gradient(circle at 50% 22%, rgba(255,255,255,0.10), transparent 45%),
    repeating-radial-gradient(circle at 50% 22%, #2f6df6 0px, #2f6df6 60px, #1c4ed9 60px, #1c4ed9 120px)
  `,
  backgroundColor: '#1c4ed9',
};

export const PANEL = 'bg-blue-950/60 backdrop-blur border-2 border-white/15 rounded-2xl';

export const BigButton = ({ className = '', ...props }) => (
  <button
    type="button"
    className={`bg-amber-400 hover:bg-amber-300 text-blue-950 font-black uppercase tracking-widest py-4 px-6 rounded-2xl shadow-lg active:scale-95 transition-all disabled:opacity-50 ${className}`}
    {...props}
  />
);

// Two yellow shards beside a title, as in the show's logo.
const Shine = ({ flip = false }) => (
  <svg aria-hidden="true" viewBox="0 0 60 60" className={`w-8 h-8 md:w-12 md:h-12 ${flip ? '-scale-x-100' : ''}`}>
    <polygon points="0,30 38,18 26,30 50,24 20,34 44,44 16,38 24,60 10,38 0,44 8,28" fill="#facc15" />
  </svg>
);

// `small` over `big`; the compact size leaves the screen to the game itself.
export const Wordmark = ({ small, big, compact = false }) => (
  <h1 className="m-0! flex items-center justify-center gap-2 md:gap-4 leading-[0.9]! font-black! uppercase">
    <Shine />
    <span className="text-center">
      <span
        className={`block tracking-tight text-white ${compact ? 'text-base md:text-lg' : 'text-2xl md:text-3xl'}`}
        style={{ WebkitTextStroke: compact ? '1px #0a1a3d' : '2px #0a1a3d', textShadow: `0 2px 0 ${NAVY}` }}
      >
        {small}
      </span>
      <span
        className={`block tracking-tighter text-transparent bg-clip-text bg-gradient-to-b from-sky-300 to-blue-500 ${compact ? 'text-3xl md:text-4xl' : 'text-5xl md:text-7xl'}`}
        style={{ WebkitTextStroke: compact ? '1.5px #0a1a3d' : '3px #0a1a3d', filter: `drop-shadow(0 ${compact ? 2 : 4}px 0 ${NAVY})` }}
      >
        {big}
      </span>
    </span>
    <Shine flip />
  </h1>
);

const MESSAGES = {
  loading: 'Cargando...',
  hidden: 'Este juego todavía no está disponible. ¡Vuelve pronto!',
  error: 'No se pudo cargar el juego. Revisa tu conexión y vuelve a intentarlo.',
  empty: 'Todavía no hay suficientes pistas para jugar. Vuelve pronto.',
};

// `status` other than 'ready' shows its message in place of the game.
export const PasapalabraPage = ({ status, title, tagline, pointsFlash, children }) => (
  <div style={RINGS} className="min-h-screen text-white p-4 flex flex-col items-center">
    <PointsIndicator flash={pointsFlash} />
    <div className="w-full max-w-4xl flex mb-4">
      <Link
        to="/recreo"
        className="bg-blue-950/60 border border-white/20 px-4 py-2 rounded-full font-bold text-xs text-white hover:bg-blue-950/80 transition-colors"
      >
        ← Volver al Recreo
      </Link>
    </div>
    <div className="text-center mb-6">
      {title}
      {tagline && <p className="text-white/80 text-xs font-black tracking-widest uppercase mt-3">{tagline}</p>}
    </div>
    {status === 'ready' ? children : <p className="mt-10 font-bold uppercase tracking-widest text-center max-w-sm">{MESSAGES[status]}</p>}
  </div>
);

// `missed`: clues to go over, each with its right answer.
export const GameOver = ({ score, total, personalBest, leaderboard, uid, missed = [], onAgain, headline = 'Respuestas correctas' }) => (
  <div className="w-full max-w-xl space-y-5 text-center">
    <div className={`${PANEL} border-amber-300/60! p-6`}>
      <p className="text-white/80 font-bold uppercase tracking-widest mb-1">{headline}</p>
      <p className="text-5xl font-black text-amber-300 mb-2">
        {score}
        {total ? <span className="text-2xl text-white/70"> / {total}</span> : null}
      </p>
      <p className="text-xs text-white/70 font-bold uppercase tracking-widest">Tu mejor marca: {Math.max(personalBest, score)}</p>
    </div>

    <BigButton className="w-full" onClick={onAgain}>
      Jugar de Nuevo
    </BigButton>

    {missed.length > 0 && (
      <div className={`${PANEL} p-5 text-left`}>
        <p className="text-xs font-black text-white/80 uppercase tracking-widest mb-3 text-center">Para repasar</p>
        <ul className="space-y-2 list-none p-0 m-0">
          {missed.map((c) => (
            <li key={c.id} className="text-sm leading-snug">
              <b className="text-amber-300">{c.answer}</b> <span className="text-white/90">{c.clue}</span>
            </li>
          ))}
        </ul>
      </div>
    )}

    {leaderboard.length > 0 && (
      <div className={`${PANEL} p-5 text-left`}>
        <p className="text-xs font-black text-white/80 uppercase tracking-widest mb-3 text-center">Mejores de Siempre</p>
        <div className="space-y-1.5">
          {leaderboard.map((s, idx) => (
            <div
              key={s.uid}
              className={`flex justify-between items-center rounded-lg px-3 py-1.5 ${s.uid === uid ? 'bg-amber-400/20 border border-amber-300/40' : ''}`}
            >
              <span className="text-sm font-bold">#{idx + 1} {s.name}</span>
              <span className="text-sm font-black text-amber-300">{s.personalBest}</span>
            </div>
          ))}
        </div>
      </div>
    )}
  </div>
);

export const ThemePicker = ({ themes, onPick, extra, rules }) => (
  <div className="w-full max-w-xl text-center space-y-5">
    <p className="font-bold">{rules}</p>
    <p className="font-black uppercase tracking-widest text-sm">Elige un tema</p>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {themes.map((theme) => (
        <BigButton key={theme} onClick={() => onPick(theme)}>
          {theme}
        </BigButton>
      ))}
    </div>
    {extra}
  </div>
);

export const Clock = ({ left, className = '' }) => (
  <span className={`font-black tabular-nums ${left <= 10 ? 'text-rose-300' : 'text-amber-300'} ${className}`}>
    {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
  </span>
);
