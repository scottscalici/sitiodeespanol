import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getArcadeTileImages, ARCADE_TILE_FALLBACK_IMAGES } from '../utils/arcadeTiles';
import { PASAPALABRA_GAMES, SWITCHED_GAMES, fetchVisibility } from '../utils/pasapalabraAccess';
import BeisbolTile from '../components/arcade/BeisbolTile';
import ColadaTile from '../components/arcade/ColadaTile';
import ComidaTile from '../components/arcade/ComidaTile';
import MisterioTile from '../components/arcade/MisterioTile';
import PenalesTile from '../components/arcade/PenalesTile';
import { ChasquiTile, HotelTile, RuletaTile } from '../components/arcade/PracticeTiles';
import useTodaysPuzzle from '../components/semanal/useTodaysPuzzle';
import { useActiveTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { entryPoints } from '../games/comidaContraCultura/levels';
import { formatDate, splitDates } from '../utils/misterio';
import * as colada from '../utils/coladaData';
import * as misterio from '../utils/misterioData';
import { parseHeaderGradientStyle } from '../utils/parseHeaderGradient';

// The weekly puzzles, with where each one keeps its dates.
const WEEKLY = {
  misterio: () => misterio.fetchSettings(),
  colada: () => colada.fetchSettings().then((s) => ({ ...s, dates: s.puzzles.map((p) => p.date) })),
};

// A weekly puzzle's tile says which one is open and when the next one arrives.
const puzzleNews = (dates) => {
  const { open, next } = splitDates(dates);
  return [
    open[0] && `Ya abierto: ${formatDate(open[0])}.`,
    next && `${open[0] ? 'Próximo:' : 'El primero llega el'} ${formatDate(next)}.`,
  ].filter(Boolean);
};

const SCENE_GAMES = [
  {
    game: 'misterio',
    Art: MisterioTile,
    blurb: 'Resuelve las pistas y descubre la palabra escondida en sus primeras letras.',
    frame: 'hover:border-pink-500 hover:shadow-[0_0_30px_rgba(236,72,153,0.3)]',
    ink: 'group-hover:text-pink-400',
    badge: 'text-pink-400 border-pink-500/50',
    label: 'Cada semana',
    news: 'text-pink-300',
  },
  {
    game: 'colada',
    Art: ColadaTile,
    blurb: 'Una letra se cuela en cinco palabras y las convierte en otras. ¡Encuentra las parejas!',
    frame: 'hover:border-yellow-500 hover:shadow-[0_0_30px_rgba(234,179,8,0.3)]',
    ink: 'group-hover:text-yellow-400',
    badge: 'text-yellow-400 border-yellow-500/50',
    label: 'Cada semana',
    news: 'text-yellow-300',
  },
  {
    game: 'comida_cultura',
    Art: ComidaTile,
    blurb: 'Los monstruos de las leyendas vienen por la casa de Abuela. ¡Defiéndela con comida!',
    frame: 'hover:border-lime-500 hover:shadow-[0_0_30px_rgba(132,204,22,0.3)]',
    ink: 'group-hover:text-lime-400',
    badge: 'text-lime-400 border-lime-500/50',
  },
  {
    game: 'beisbol',
    Art: BeisbolTile,
    blurb: 'Elige tu lanzamiento, responde en español y batea a tiempo. ¡Mándala a la bahía!',
    frame: 'hover:border-orange-500 hover:shadow-[0_0_30px_rgba(249,115,22,0.3)]',
    ink: 'group-hover:text-orange-400',
    badge: 'text-orange-400 border-orange-500/50',
  },
  {
    game: 'penales',
    Art: PenalesTile,
    blurb: 'Apunta a la esquina, patea a tiempo y ponte los guantes. ¡Gana la copa!',
    frame: 'hover:border-emerald-500 hover:shadow-[0_0_30px_rgba(16,185,129,0.3)]',
    ink: 'group-hover:text-emerald-400',
    badge: 'text-emerald-400 border-emerald-500/50',
  },
  {
    game: 'ruleta',
    Art: RuletaTile,
    blurb: 'Gira, di una letra y resuelve la frase. A solas o por equipos.',
    frame: 'hover:border-amber-500 hover:shadow-[0_0_30px_rgba(245,158,11,0.3)]',
    ink: 'group-hover:text-amber-400',
    badge: 'text-amber-400 border-amber-500/50',
  },
  {
    game: 'chasqui',
    Art: ChasquiTile,
    blurb: '¿Por o para? Corre por los Andes y pasa por la puerta correcta.',
    frame: 'hover:border-rose-500 hover:shadow-[0_0_30px_rgba(244,63,94,0.3)]',
    ink: 'group-hover:text-rose-400',
    badge: 'text-rose-400 border-rose-500/50',
  },
  {
    game: 'hotel',
    Art: HotelTile,
    blurb: '¿Pretérito o imperfecto? Abre la puerta correcta y enciende las cien ventanas.',
    frame: 'hover:border-sky-500 hover:shadow-[0_0_30px_rgba(14,165,233,0.3)]',
    ink: 'group-hover:text-sky-400',
    badge: 'text-sky-400 border-sky-500/50',
  },
];

const RecreoHub = () => {
  const [tileImages, setTileImages] = useState({});
  // Hidden until this loads, so students never see a tile flash by. The games'
  // own pages check the same switches (see usePasapalabra.js).
  const [visibleGames, setVisibleGames] = useState({});
  const [weekly, setWeekly] = useState({}); // the weekly puzzles' settings
  const todaysPuzzle = useTodaysPuzzle()?.game; // goes first, before Señordle
  const { userData } = useAuth();
  const isAdmin = userData?.role === 'admin';
  const points = userData?.total_points || 0;
  const comidaPoints = entryPoints(userData?.course);
  const shownWeekly = Object.keys(WEEKLY).filter((game) => visibleGames[game] || isAdmin).join();
  const { theme } = useActiveTheme();
  const pageBgClass = theme?.styles?.pageBackground || 'bg-slate-900';
  const pageBgStyle = parseHeaderGradientStyle(pageBgClass);

  useEffect(() => {
    getArcadeTileImages()
      .then(setTileImages)
      .catch((err) => console.error('Error loading arcade tile images:', err));
    fetchVisibility()
      .then(setVisibleGames)
      .catch((err) => console.error('Error loading Pasapalabra visibility flag:', err));
  }, []);

  useEffect(() => {
    shownWeekly.split(',').filter(Boolean).forEach((game) =>
      WEEKLY[game]()
        .then((settings) => setWeekly((all) => ({ ...all, [game]: settings })))
        .catch((err) => console.error('Error loading the weekly puzzle dates:', err))
    );
  }, [shownWeekly]);

  const nameOf = (game) => weekly[game]?.name || SWITCHED_GAMES[game].name;
  const imageFor = (tileId) => tileImages[tileId] || ARCADE_TILE_FALLBACK_IMAGES[tileId];

  // Opt-in per-theme tile treatments (set in FormTemas.jsx's "Tarjetas en
  // Arco" / "Fuente Mono" fields) — both default to today's look when the
  // active theme doesn't set them, so no theme means zero visual change.
  const archedTileStyle = theme?.styles?.archedCards
    ? { borderRadius: '50% 50% 10px 10px / 45% 45% 6% 6%' }
    : undefined;
  const monoLabelStyle = theme?.styles?.fontMono
    ? { fontFamily: 'var(--font-mono)', letterSpacing: '0.08em' }
    : undefined;

  // A game with its own scene, unless a picture is uploaded.
  const sceneTile = ({ game, Art, blurb, frame, ink, badge, news, label = 'Nuevo' }) => (
    <Link key={game} to={SWITCHED_GAMES[game].path} className={`group relative bg-slate-800 border-2 border-slate-700 rounded-2xl p-6 transition-all duration-300 hover:-translate-y-2 overflow-hidden ${frame}`}>
      <div className={`absolute top-4 right-4 z-20 bg-slate-900 text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest border ${badge}`} style={monoLabelStyle}>
        {game === todaysPuzzle ? '¡Hoy!' : visibleGames[game] ? label : 'Solo admin'}
      </div>
      <div className="w-full h-48 mb-6 flex items-center justify-center overflow-hidden rounded-xl" style={archedTileStyle}>
        {imageFor(game) ? (
          <img
            src={imageFor(game)}
            alt={nameOf(game)}
            className="w-full h-full object-contain group-hover:scale-110 transition-transform duration-500"
          />
        ) : (
          <Art />
        )}
      </div>
      <h2 className={`${nameOf(game).split(' ').some((word) => word.length > 9) ? 'text-2xl!' : 'text-3xl'} text-white font-black uppercase tracking-tight mb-2 transition-colors ${ink}`}>{nameOf(game)}</h2>
      <p className="text-slate-400 text-sm font-medium mb-8">
        {blurb}
        {weekly[game] && puzzleNews(weekly[game].dates).map((line) => (
          <span key={line} className={`block mt-2 font-bold ${news}`}>{line}</span>
        ))}
        {game === 'comida_cultura' && !isAdmin && userData && points < comidaPoints && (
          <span className="block mt-2 font-bold text-lime-300">
            🔒 Se abre con {comidaPoints.toLocaleString('en-US')} puntos. Te faltan {(comidaPoints - points).toLocaleString('en-US')}.
          </span>
        )}
      </p>
      <div className={`font-black uppercase text-xs tracking-widest flex items-center gap-2 ${badge}`} style={monoLabelStyle}>
        JUGAR <span className="group-hover:translate-x-2 transition-transform">→</span>
      </div>
    </Link>
  );

  return (
    <div
      className={`min-h-screen text-white font-sans overflow-hidden relative ${pageBgStyle ? '' : pageBgClass}`}
      style={pageBgStyle || undefined}
    >
      {/* Optional full-page photo background, with a dark overlay so text
          stays readable over it — independent of bgTexture below, which is
          a faint tiled pattern, not a photo. */}
      {theme?.styles?.pageBackgroundImage?.url && (
        <div
          className="fixed inset-0 z-0"
          style={{
            backgroundImage: `url("${theme.styles.pageBackgroundImage.url}")`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        >
          <div
            className="absolute inset-0"
            style={{
              backgroundColor: theme.styles.pageBackgroundImage.overlayColor || '#000000',
              opacity: theme.styles.pageBackgroundImage.overlayOpacity ?? 0.5,
            }}
          />
        </div>
      )}
      {/* Site-wide decorative texture — same theme field as Dashboard.jsx's,
          so a theme's background pattern stays consistent across pages. */}
      {theme?.styles?.bgTexture && (
        <div
          className="fixed inset-0 pointer-events-none z-[1]"
          style={{ backgroundImage: `url("${theme.styles.bgTexture}")`, backgroundRepeat: 'repeat', opacity: 0.06 }}
        />
      )}

      {/* HEADER SECTION */}
      <div className="w-full max-w-[1400px] mx-auto px-4 py-8 relative z-10">
        <Link to="/" className="text-indigo-400 font-bold mb-8 inline-flex items-center gap-2 hover:text-indigo-300 transition-colors group">
          <span className="text-xl leading-none group-hover:-translate-x-1 transition-transform">←</span>
          Volver al Gym
        </Link>

        <div className="text-center mb-16 mt-8">
          <h1 className="text-5xl md:text-7xl font-black text-transparent bg-clip-text bg-gradient-to-r from-fuchsia-500 via-indigo-500 to-cyan-500 tracking-tighter uppercase mb-4 animate-pulse">
            El Recreo
          </h1>
          <p className="text-slate-400 font-medium tracking-widest uppercase text-sm md:text-base">
            Salón de Juegos • Alto Voltaje
          </p>
        </div>

        {/* ARCADE CABINETS */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">

          {/* The weekly puzzle, on the day it opens */}
          {SCENE_GAMES.filter(({ game }) => game === todaysPuzzle).map(sceneTile)}

          {/* 1. SEÑORDLE */}
          <Link to="/juegos/senordle" className="group relative bg-slate-800 border-2 border-slate-700 rounded-2xl p-6 hover:border-emerald-500 transition-all duration-300 hover:shadow-[0_0_30px_rgba(16,185,129,0.3)] hover:-translate-y-2">
            <div className="absolute top-4 right-4 z-20 bg-emerald-500/20 text-emerald-400 text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest border border-emerald-500/50" style={monoLabelStyle}>
              Diario
            </div>
            <div className="w-full h-48 mb-6 flex items-center justify-center overflow-hidden rounded-xl" style={archedTileStyle}>
               <img
                 src={imageFor('senordle')}
                 alt="Señordle"
                 className="w-full h-full object-contain group-hover:scale-110 transition-transform duration-500"
               />
            </div>
            <h2 className="text-3xl text-white font-black uppercase tracking-tight mb-2 group-hover:text-emerald-400 transition-colors">Señordle</h2>
            <p className="text-slate-400 text-sm font-medium mb-8">El clásico rompecabezas de 5 letras. Adivina la palabra secreta de hoy.</p>
            <div className="text-emerald-500 font-black uppercase text-xs tracking-widest flex items-center gap-2" style={monoLabelStyle}>
              ADIVINAR <span className="group-hover:translate-x-2 transition-transform">→</span>
            </div>
          </Link>

          {/* 2. ESLABONES */}
          <Link to="/juegos/eslabones" className="group relative bg-slate-800 border-2 border-slate-700 rounded-2xl p-6 hover:border-cyan-500 transition-all duration-300 hover:shadow-[0_0_30px_rgba(6,182,212,0.3)] hover:-translate-y-2">
            <div className="w-full h-48 mb-6 flex items-center justify-center overflow-hidden rounded-xl" style={archedTileStyle}>
               <img
                 src={imageFor('eslabones')}
                 alt="Eslabones"
                 className="w-full h-full object-contain group-hover:scale-110 transition-transform duration-500"
               />
            </div>
            <h2 className="text-3xl text-white font-black uppercase tracking-tight mb-2 group-hover:text-cyan-400 transition-colors">Eslabones</h2>
            <p className="text-slate-400 text-sm font-medium mb-8">Encuentra la conexión. Crea cadenas de palabras que comparten un eslabón.</p>
            <div className="text-cyan-500 font-black uppercase text-xs tracking-widest flex items-center gap-2" style={monoLabelStyle}>
              ENLAZAR <span className="group-hover:translate-x-2 transition-transform">→</span>
            </div>
          </Link>

          {/* 3. ATANDO CABOS */}
          <Link to="/juegos/atandocabos" className="group relative bg-slate-800 border-2 border-slate-700 rounded-2xl p-6 hover:border-fuchsia-500 transition-all duration-300 hover:shadow-[0_0_30px_rgba(217,70,239,0.3)] hover:-translate-y-2">
            <div className="w-full h-48 mb-6 flex items-center justify-center overflow-hidden rounded-xl" style={archedTileStyle}>
               <img
                 src={imageFor('atandocabos')}
                 alt="Atando Cabos"
                 className="w-full h-full object-contain group-hover:scale-110 transition-transform duration-500"
               />
            </div>
            <h2 className="text-3xl text-white font-black uppercase tracking-tight mb-2 group-hover:text-fuchsia-400 transition-colors">Atando Cabos</h2>
            <p className="text-slate-400 text-sm font-medium mb-8">Une los conceptos correctos. Un desafío de lógica y vocabulario cruzado.</p>
            <div className="text-fuchsia-500 font-black uppercase text-xs tracking-widest flex items-center gap-2" style={monoLabelStyle}>
              CONECTAR <span className="group-hover:translate-x-2 transition-transform">→</span>
            </div>
          </Link>

          {/* 4. TICO TALK */}
          <Link to="/recreo/ticotalk" className="group relative bg-slate-800 border-2 border-slate-700 rounded-2xl p-6 hover:border-rose-500 transition-all duration-300 hover:shadow-[0_0_30px_rgba(244,63,94,0.3)] hover:-translate-y-2 overflow-hidden">
            <div className="absolute top-4 right-4 z-20 bg-rose-500/20 text-rose-400 text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest border border-rose-500/50" style={monoLabelStyle}>
              Nuevo
            </div>
            <div className="w-full h-48 mb-6 flex items-center justify-center overflow-hidden rounded-xl" style={archedTileStyle}>
               <img
                 src={imageFor('ticotalk')}
                 alt="Tico Talk"
                 className="w-full h-full object-contain group-hover:scale-110 transition-transform duration-500"
               />
            </div>
            <h2 className="text-3xl text-white font-black uppercase tracking-tight mb-2 group-hover:text-rose-400 transition-colors">Tico Talk</h2>
            <p className="text-slate-400 text-sm font-medium mb-8">Pura Vida. Puros Videos. Tu feed diario de cultura y humor en español.</p>
            <div className="text-rose-500 font-black uppercase text-xs tracking-widest flex items-center gap-2" style={monoLabelStyle}>
              EXPLORAR <span className="group-hover:translate-x-2 transition-transform">→</span>
            </div>
          </Link>
                    {/* 5. IMPOSTOR */}
                    <Link to="/juegos/impostor" className="group relative bg-slate-800 border-2 border-slate-700 rounded-2xl p-6 hover:border-indigo-500 transition-all duration-300 hover:shadow-[0_0_30px_rgba(99,102,241,0.3)] hover:-translate-y-2 overflow-hidden">
            <div className="absolute top-4 right-4 z-20 bg-indigo-500/20 text-indigo-400 text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest border border-indigo-500/50" style={monoLabelStyle}>
              Nuevo
            </div>
            <div className="w-full h-48 mb-6 flex items-center justify-center overflow-hidden rounded-xl" style={archedTileStyle}>
              <img src={imageFor('impostor')}
                   alt="Impostor"
                   className="w-full h-full object-contain group-hover:scale-110 transition-transform duration-500"
                 />
            </div>
            <h2 className="text-3xl text-white font-black uppercase tracking-tight mb-2 group-hover:text-indigo-400 transition-colors">Impostor</h2>
            <p className="text-slate-400 text-sm font-medium mb-8">Encuentra al impostor en tu mesa. Juega en grupo, en vivo, en español.</p>
            <div className="text-indigo-500 font-black uppercase text-xs tracking-widest flex items-center gap-2" style={monoLabelStyle}>
              JUGAR <span className="group-hover:translate-x-2 transition-transform">→</span>
            </div>
          </Link>

          {/* 6. SÍLABAS */}
          <Link to="/juegos/silabas" className="group relative bg-slate-800 border-2 border-slate-700 rounded-2xl p-6 hover:border-teal-500 transition-all duration-300 hover:shadow-[0_0_30px_rgba(20,184,166,0.3)] hover:-translate-y-2 overflow-hidden">
            <div className="absolute top-4 right-4 z-20 bg-teal-500/20 text-teal-400 text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest border border-teal-500/50" style={monoLabelStyle}>
              Nuevo
            </div>
            <div className="w-full h-48 mb-6 flex items-center justify-center overflow-hidden rounded-xl" style={archedTileStyle}>
               <img
                 src={imageFor('silabas')}
                 alt="Sílabas"
                 className="w-full h-full object-contain group-hover:scale-110 transition-transform duration-500"
               />
            </div>
            <h2 className="text-3xl text-white font-black uppercase tracking-tight mb-2 group-hover:text-teal-400 transition-colors">Sílabas</h2>
            <p className="text-slate-400 text-sm font-medium mb-8">Reconstruye palabras uniendo las sílabas correctas en orden.</p>
            <div className="text-teal-500 font-black uppercase text-xs tracking-widest flex items-center gap-2" style={monoLabelStyle}>
              JUGAR <span className="group-hover:translate-x-2 transition-transform">→</span>
            </div>
          </Link>

          {/* 7. RÁFAGA */}
          <Link to="/juegos/rafaga" className="group relative bg-slate-800 border-2 border-slate-700 rounded-2xl p-6 hover:border-orange-500 transition-all duration-300 hover:shadow-[0_0_30px_rgba(249,115,22,0.3)] hover:-translate-y-2 overflow-hidden">
            <div className="absolute top-4 right-4 z-20 bg-orange-500/20 text-orange-400 text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest border border-orange-500/50" style={monoLabelStyle}>
              Nuevo
            </div>
            <div className="w-full h-48 mb-6 flex items-center justify-center overflow-hidden rounded-xl" style={archedTileStyle}>
              <img
                src={imageFor('rafaga')}
                alt="Ráfaga"
                className="w-full h-full object-contain group-hover:scale-110 transition-transform duration-500"
              />
            </div>
            <h2 className="text-3xl text-white font-black uppercase tracking-tight mb-2 group-hover:text-orange-400 transition-colors">Ráfaga</h2>
            <p className="text-slate-400 text-sm font-medium mb-8">Compite con toda la clase en tiempo real. Únete con el código que te dé tu profesor.</p>
            <div className="text-orange-500 font-black uppercase text-xs tracking-widest flex items-center gap-2" style={monoLabelStyle}>
              JUGAR <span className="group-hover:translate-x-2 transition-transform">→</span>
            </div>
          </Link>

          {/* 8. ¡ZAS! */}
          <Link to="/juegos/zas" className="group relative bg-slate-800 border-2 border-slate-700 rounded-2xl p-6 hover:border-amber-500 transition-all duration-300 hover:shadow-[0_0_30px_rgba(245,158,11,0.3)] hover:-translate-y-2 overflow-hidden">
            <div className="absolute top-4 right-4 z-20 bg-amber-500/20 text-amber-400 text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest border border-amber-500/50" style={monoLabelStyle}>
              Nuevo
            </div>
            <div className="w-full h-48 mb-6 flex items-center justify-center overflow-hidden rounded-xl" style={archedTileStyle}>
              <img
                src={imageFor('zas')}
                alt="¡Zas!"
                className="w-full h-full object-contain group-hover:scale-110 transition-transform duration-500"
              />
            </div>
            <h2 className="text-3xl text-white font-black uppercase tracking-tight mb-2 group-hover:text-amber-400 transition-colors">¡Zas!</h2>
            <p className="text-slate-400 text-sm font-medium mb-8">Encuentra la palabra antes que tu compañero. Compite en vivo con toda la clase.</p>
            <div className="text-amber-500 font-black uppercase text-xs tracking-widest flex items-center gap-2" style={monoLabelStyle}>
              JUGAR <span className="group-hover:translate-x-2 transition-transform">→</span>
            </div>
          </Link>

          {/* 9-12. The Pasapalabra games. Students only see the ones switched
              on in Pasapalabra — Banco de Pistas; admins see them all. */}
          {Object.entries(PASAPALABRA_GAMES)
            .filter(([game]) => visibleGames[game] || userData?.role === 'admin')
            .map(([game, { name, path, blurb }]) => (
              <Link key={game} to={path} className="group relative bg-slate-800 border-2 border-slate-700 rounded-2xl p-6 hover:border-sky-500 transition-all duration-300 hover:shadow-[0_0_30px_rgba(14,165,233,0.3)] hover:-translate-y-2 overflow-hidden">
                <div className="absolute top-4 right-4 z-20 bg-slate-900/80 text-sky-300 text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest border border-sky-500/50" style={monoLabelStyle}>
                  {visibleGames[game] ? 'Nuevo' : 'Solo admin'}
                </div>
                <div className="w-full h-48 mb-6 flex items-center justify-center overflow-hidden rounded-xl" style={archedTileStyle}>
                  {imageFor(game) ? (
                    <img
                      src={imageFor(game)}
                      alt={name}
                      className="w-full h-full object-contain group-hover:scale-110 transition-transform duration-500"
                    />
                  ) : (
                    <span className="text-7xl group-hover:scale-110 transition-transform duration-500">{game === 'silla_azul' ? '🪑' : '🃏'}</span>
                  )}
                </div>
                <h2 className="text-3xl text-white font-black uppercase tracking-tight mb-2 group-hover:text-sky-400 transition-colors">{name}</h2>
                <p className="text-slate-400 text-sm font-medium mb-8">{blurb}</p>
                <div className="text-sky-500 font-black uppercase text-xs tracking-widest flex items-center gap-2" style={monoLabelStyle}>
                  JUGAR <span className="group-hover:translate-x-2 transition-transform">→</span>
                </div>
              </Link>
            ))}

          {/* 13-14. Games with their own scene, unless a picture is uploaded. Their
              switches are next to the Pasapalabra ones. */}
          {SCENE_GAMES
            .filter(({ game }) => game !== todaysPuzzle && (visibleGames[game] || isAdmin))
            .map(sceneTile)}

        </div>
      </div>
    </div>
  );
};

export default RecreoHub;
