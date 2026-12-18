import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { getArcadeTileImages, ARCADE_TILE_FALLBACK_IMAGES } from '../utils/arcadeTiles';
import { useActiveTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { parseHeaderGradientStyle } from '../utils/parseHeaderGradient';

const RecreoHub = () => {
  const [tileImages, setTileImages] = useState({});
  // Defaults to hidden until the flag loads, so students never see a flash
  // of the tile before config/pasapalabra comes back — see SillaAzulPage.jsx
  // for the matching gate on the game's own route.
  const [sillaAzulVisible, setSillaAzulVisible] = useState(false);
  const { userData } = useAuth();
  const { theme } = useActiveTheme();
  const pageBgClass = theme?.styles?.pageBackground || 'bg-slate-900';
  const pageBgStyle = parseHeaderGradientStyle(pageBgClass);

  useEffect(() => {
    getArcadeTileImages()
      .then(setTileImages)
      .catch((err) => console.error('Error loading arcade tile images:', err));
    getDoc(doc(db, 'config', 'pasapalabra'))
      .then((snap) => setSillaAzulVisible(snap.exists() ? snap.data().sillaAzulVisible !== false : true))
      .catch((err) => console.error('Error loading Pasapalabra visibility flag:', err));
  }, []);

  const showSillaAzul = sillaAzulVisible || userData?.role === 'admin';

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
            <h2 className="text-3xl font-black uppercase tracking-tight mb-2 group-hover:text-emerald-400 transition-colors">Señordle</h2>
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
            <h2 className="text-3xl font-black uppercase tracking-tight mb-2 group-hover:text-cyan-400 transition-colors">Eslabones</h2>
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
            <h2 className="text-3xl font-black uppercase tracking-tight mb-2 group-hover:text-fuchsia-400 transition-colors">Atando Cabos</h2>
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
            <h2 className="text-3xl font-black uppercase tracking-tight mb-2 group-hover:text-rose-400 transition-colors">Tico Talk</h2>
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
            <h2 className="text-3xl font-black uppercase tracking-tight mb-2 group-hover:text-indigo-400 transition-colors">Impostor</h2>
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
            <h2 className="text-3xl font-black uppercase tracking-tight mb-2 group-hover:text-teal-400 transition-colors">Sílabas</h2>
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
            <h2 className="text-3xl font-black uppercase tracking-tight mb-2 group-hover:text-orange-400 transition-colors">Ráfaga</h2>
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
            <h2 className="text-3xl font-black uppercase tracking-tight mb-2 group-hover:text-amber-400 transition-colors">¡Zas!</h2>
            <p className="text-slate-400 text-sm font-medium mb-8">Encuentra la palabra antes que tu compañero. Compite en vivo con toda la clase.</p>
            <div className="text-amber-500 font-black uppercase text-xs tracking-widest flex items-center gap-2" style={monoLabelStyle}>
              JUGAR <span className="group-hover:translate-x-2 transition-transform">→</span>
            </div>
          </Link>

          {/* 9. LA SILLA AZUL — hidden from students until config/pasapalabra
              .sillaAzulVisible is true (admins always see it, for testing) */}
          {showSillaAzul && (
            <Link to="/juegos/silla-azul" className="group relative bg-slate-800 border-2 border-slate-700 rounded-2xl p-6 hover:border-sky-500 transition-all duration-300 hover:shadow-[0_0_30px_rgba(14,165,233,0.3)] hover:-translate-y-2 overflow-hidden">
              <div className="absolute top-4 right-4 z-20 bg-sky-500/20 text-sky-400 text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest border border-sky-500/50" style={monoLabelStyle}>
                {sillaAzulVisible ? 'Nuevo' : 'Solo admin'}
              </div>
              <div className="w-full h-48 mb-6 flex items-center justify-center overflow-hidden rounded-xl" style={archedTileStyle}>
                {imageFor('silla_azul') ? (
                  <img
                    src={imageFor('silla_azul')}
                    alt="La Silla Azul"
                    className="w-full h-full object-contain group-hover:scale-110 transition-transform duration-500"
                  />
                ) : (
                  <span className="text-7xl group-hover:scale-110 transition-transform duration-500">🪑</span>
                )}
              </div>
              <h2 className="text-3xl font-black uppercase tracking-tight mb-2 group-hover:text-sky-400 transition-colors">La Silla Azul</h2>
              <p className="text-slate-400 text-sm font-medium mb-8">Elige tu letra. Dos fallos y se acabó — ¿cuánto puedes aguantar?</p>
              <div className="text-sky-500 font-black uppercase text-xs tracking-widest flex items-center gap-2" style={monoLabelStyle}>
                JUGAR <span className="group-hover:translate-x-2 transition-transform">→</span>
              </div>
            </Link>
          )}

          {/* 10. UNA DE CUATRO — coming soon teaser only, no route/game built
              yet (see CLAUDE.md's Pasapalabra section). A plain div, not a
              Link, so there's nothing to click through to a dead page. */}
          <div className="relative bg-slate-800 border-2 border-slate-700 rounded-2xl p-6 overflow-hidden opacity-70">
            <div className="absolute top-4 right-4 z-20 bg-slate-700 text-slate-300 text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest border border-slate-600" style={monoLabelStyle}>
              Próximamente
            </div>
            <div className="w-full h-48 mb-6 flex items-center justify-center overflow-hidden rounded-xl" style={archedTileStyle}>
              {imageFor('una_de_cuatro') ? (
                <img
                  src={imageFor('una_de_cuatro')}
                  alt="Una de Cuatro"
                  className="w-full h-full object-contain grayscale-[30%]"
                />
              ) : (
                <span className="text-7xl">🃏</span>
              )}
            </div>
            <h2 className="text-3xl font-black uppercase tracking-tight mb-2 text-slate-300">Una de Cuatro</h2>
            <p className="text-slate-500 text-sm font-medium mb-8">Elige la respuesta correcta entre cuatro opciones. ¡Muy pronto!</p>
          </div>

          {/* 11. COMIDA CONTRA CULTURA — tower-defense prototype, mechanics
              only, no art/levels yet (see docs/comida-contra-cultura.md).
              Emoji fallback like La Silla Azul's, since there's no uploaded
              tile image for this one yet. */}
          <Link to="/recreo/comida-cultura" className="group relative bg-slate-800 border-2 border-slate-700 rounded-2xl p-6 hover:border-lime-500 transition-all duration-300 hover:shadow-[0_0_30px_rgba(132,204,22,0.3)] hover:-translate-y-2 overflow-hidden">
            <div className="absolute top-4 right-4 z-20 bg-lime-500/20 text-lime-400 text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest border border-lime-500/50" style={monoLabelStyle}>
              Prototipo
            </div>
            <div className="w-full h-48 mb-6 flex items-center justify-center overflow-hidden rounded-xl" style={archedTileStyle}>
              {imageFor('comida_cultura') ? (
                <img
                  src={imageFor('comida_cultura')}
                  alt="Comida contra Cultura"
                  className="w-full h-full object-contain group-hover:scale-110 transition-transform duration-500"
                />
              ) : (
                <span className="text-7xl group-hover:scale-110 transition-transform duration-500">🌮</span>
              )}
            </div>
            <h2 className="text-3xl font-black uppercase tracking-tight mb-2 group-hover:text-lime-400 transition-colors">Comida contra Cultura</h2>
            <p className="text-slate-400 text-sm font-medium mb-8">Defiende la cultura con comida. Un prototipo de torre de defensa — solo mecánica por ahora.</p>
            <div className="text-lime-500 font-black uppercase text-xs tracking-widest flex items-center gap-2" style={monoLabelStyle}>
              JUGAR <span className="group-hover:translate-x-2 transition-transform">→</span>
            </div>
          </Link>

        </div>
      </div>
    </div>
  );
};

export default RecreoHub;
