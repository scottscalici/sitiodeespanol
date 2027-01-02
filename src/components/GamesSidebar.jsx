import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useActiveTheme } from '../context/ThemeContext';
import { resolveCardTheme } from '../utils/resolveCardTheme';
import { resolveOverrideMain } from '../utils/resolveOverrideColor';
import { loadGoogleFont } from '../utils/loadGoogleFont';
import ColadaTile from './arcade/ColadaTile';
import MisterioTile from './arcade/MisterioTile';
import { CardCornerDecoration, CardOverlay } from './CardDecorations';
import useTodaysPuzzle from './semanal/useTodaysPuzzle';

const PUZZLE_ART = { misterio: MisterioTile, colada: ColadaTile };

const GamesSidebar = () => {
  const { theme } = useActiveTheme() || {};
  const themeColor = resolveOverrideMain(theme?.styles?.cardOverrides?.recreo);
  // Dark surface, not resolveCardTheme's gradient-fill background — only its
  // decoration/overlay layers are used here, same as the other dark tile
  // cards. The marquee itself stays a fixed arcade red regardless of the
  // active theme, the same "always X color" convention as the Video card's
  // curtains and the Tareas sticky note's paper.
  const cardTheme = resolveCardTheme(theme, 'recreo');
  const puzzle = useTodaysPuzzle();
  const Art = PUZZLE_ART[puzzle?.game];

  useEffect(() => {
    loadGoogleFont('Press Start 2P', [400]);
  }, []);

  return (
    <div className="space-y-4">
      {/* 🎮 THE PORTAL TO EL RECREO — an arcade cabinet (showing Señordle, or the weekly puzzle on the day it opens) */}
      <Link
        to="/recreo"
        className="recreo-cab group relative block overflow-hidden rounded-2xl p-6 shadow-xl border-2 border-slate-800 hover:shadow-indigo-500/20 transition-shadow duration-300"
        style={{ background: 'linear-gradient(180deg, #0f172a 0%, #1e1b2e 100%)', ...(themeColor ? { borderColor: themeColor } : {}) }}
      >
        <style>{`
          .recreo-cab .cab-bulb { width: 5px; height: 5px; border-radius: 999px; background: #581c1c; transition: background 0.2s ease; }
          .recreo-cab:hover .cab-bulb { animation: recreoCabTwinkle 1s ease-in-out infinite; }
          .recreo-cab .cab-bulb:nth-child(odd) { animation-delay: 0.3s; }
          @keyframes recreoCabTwinkle { 0%, 100% { background: #581c1c; } 50% { background: #fde047; box-shadow: 0 0 6px 1px #fde047; } }

          .recreo-cab .cab-coin { }
          .recreo-cab:hover .cab-coin { animation: recreoCabBlink 1.1s steps(1) infinite; }
          @keyframes recreoCabBlink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0.25; } }
        `}</style>

        <CardOverlay overlay={cardTheme.overlay} />
        <CardCornerDecoration decoration={cardTheme.cornerDecoration} />

        <div className="relative z-10">
          {/* marquee: bulbs+badge, joystick+title, subtitle, bulbs */}
          <div
            className="relative rounded-t-[10px] border border-red-800 border-b-0 px-3 pt-[10px] pb-2"
            style={{ background: 'linear-gradient(180deg, #7f1d1d, #450a0a)' }}
          >
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex gap-[5px]"><div className="cab-bulb" /><div className="cab-bulb" /><div className="cab-bulb" /><div className="cab-bulb" /></div>
              <span className="bg-red-500 text-white text-[8px] font-black px-[7px] py-[3px] rounded uppercase tracking-wide shrink-0 animate-pulse shadow-[0_0_10px_rgba(239,68,68,0.5)]">
                Abierto
              </span>
              <div className="flex gap-[5px]"><div className="cab-bulb" /><div className="cab-bulb" /><div className="cab-bulb" /><div className="cab-bulb" /></div>
            </div>

            <div className="flex items-center justify-center gap-2">
              <span className="text-lg shrink-0">🕹️</span>
              <div
                className="text-[14px] tracking-wide"
                style={{ fontFamily: "'Press Start 2P', monospace", color: '#fde047', textShadow: '0 0 8px rgba(253,224,71,0.6)' }}
              >
                EL RECREO
              </div>
            </div>

            <p className="text-center text-rose-300 text-[9px] font-bold uppercase tracking-wider mt-1">
              {puzzle ? `Hoy · ${puzzle.name}` : 'Señordle, Eslabones y más...'}
            </p>

            <div className="flex justify-between mt-2">
              <div className="flex gap-[5px]"><div className="cab-bulb" /><div className="cab-bulb" /><div className="cab-bulb" /><div className="cab-bulb" /></div>
              <div className="flex gap-[5px]"><div className="cab-bulb" /><div className="cab-bulb" /><div className="cab-bulb" /><div className="cab-bulb" /></div>
            </div>
          </div>

          {/* bezel + screen */}
          <div className="relative bg-zinc-900 p-4 shadow-[inset_0_2px_10px_rgba(0,0,0,0.6)]">
            <div
              className="relative h-[140px] rounded-md overflow-hidden bg-[#030014]"
              style={{ boxShadow: 'inset 0 0 30px rgba(0,0,0,0.8)' }}
            >
              {Art && <div className="absolute inset-0"><Art /></div>}
              <div
                className="absolute inset-0"
                style={{ background: 'repeating-linear-gradient(0deg, rgba(255,255,255,0.05) 0px, rgba(255,255,255,0.05) 1px, transparent 1px, transparent 3px)' }}
              />
              {/* off-state: dim glass reflection, fades out on hover */}
              <div
                className="absolute inset-0 opacity-100 group-hover:opacity-0 transition-opacity duration-500"
                style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.08), rgba(0,0,0,0) 60%)' }}
              />
              {/* on-state: glow wash, fades in on hover */}
              <div
                className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                style={{ background: `radial-gradient(ellipse at center, ${themeColor ? `${themeColor}59` : 'rgba(99,102,241,0.35)'}, rgba(0,0,0,0) 70%)` }}
              />

              <div className={`absolute inset-0 flex flex-col items-center gap-2.5 ${Art ? 'justify-end' : 'justify-center'}`}>
                {!Art && (
                  <div className="flex gap-1.5">
                    {['S', 'E', 'Ñ', 'O', 'R'].map((letter, i) => (
                      <div
                        key={letter}
                        className={`w-[26px] h-[26px] flex items-center justify-center rounded font-black text-sm transition-transform duration-300 group-hover:-translate-y-1
                          ${i === 0 ? 'bg-emerald-500 text-white shadow-[0_0_10px_rgba(16,185,129,0.5)]'
                            : i === 2 ? 'bg-amber-400 text-white shadow-[0_0_10px_rgba(251,191,36,0.5)]'
                            : 'bg-zinc-800 border-2 border-zinc-600 text-zinc-300'}`}
                        style={{ transitionDelay: `${i * 50}ms` }}
                      >
                        {letter}
                      </div>
                    ))}
                  </div>
                )}
                <div
                  className={`text-[9px] tracking-wide ${Art ? 'w-full bg-[#030014] py-2 text-center' : ''}`}
                  style={{ fontFamily: "'Press Start 2P', monospace", color: '#f87171' }}
                >
                  <span className="cab-coin">▸ ENTRAR AL RECREO ↗</span>
                </div>
              </div>
            </div>
          </div>

          {/* control panel */}
          <div className="relative flex items-center justify-between px-5 py-3.5 bg-gradient-to-b from-zinc-800 to-zinc-900 rounded-b-[10px] shadow-[inset_0_2px_4px_rgba(0,0,0,0.5)]">
            <div className="flex gap-2">
              <div className="w-[22px] h-[22px] rounded-full shadow-[0_2px_3px_rgba(0,0,0,0.4)]" style={{ background: 'radial-gradient(circle at 35% 30%, #fde047, #a16207 85%)' }} />
              <div className="w-[22px] h-[22px] rounded-full shadow-[0_2px_3px_rgba(0,0,0,0.4)]" style={{ background: 'radial-gradient(circle at 35% 30%, #4ade80, #166534 85%)' }} />
              <div className="w-[22px] h-[22px] rounded-full shadow-[0_2px_3px_rgba(0,0,0,0.4)]" style={{ background: 'radial-gradient(circle at 35% 30%, #60a5fa, #1e40af 85%)' }} />
            </div>
            <div className="w-7 h-2 rounded-sm bg-black shadow-[inset_0_1px_2px_rgba(0,0,0,0.8),0_1px_0_rgba(255,255,255,0.05)]" />
          </div>
        </div>
      </Link>
    </div>
  );
};

export default GamesSidebar;
