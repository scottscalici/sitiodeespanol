import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import Phaser from 'phaser';
import MainScene, { SIDEBAR_WIDTH } from '../games/comidaContraCultura/MainScene';
import { useAuth } from '../context/AuthContext';
import tacoArtUrl from '../games/comidaContraCultura/assets/doubletaco.svg';

// 970×600 — the original 800×600 field plus the Loadout sidebar's own
// SIDEBAR_WIDTH (170). Hardcoded here (not computed inline) because the
// aspect-ratio/max-width Tailwind classes below need a literal, static
// value to scan — keep this in sync with SIDEBAR_WIDTH if that ever
// changes.
const GAME_WIDTH = 800 + SIDEBAR_WIDTH;
const GAME_HEIGHT = 600;

// Comida contra Cultura — El Recreo's tower-defense prototype (see
// docs/comida-contra-cultura.md). This page only hosts the Phaser canvas;
// every bit of actual game logic lives in MainScene.js. Phaser owns the
// canvas it's given entirely on its own render loop — React's only job is
// mounting it once and tearing it down on unmount, never re-rendering
// into it.
const ComidaContraCultura = () => {
  const containerRef = useRef(null);
  const gameRef = useRef(null);
  const { currentUser } = useAuth();

  useEffect(() => {
    if (gameRef.current) return;
    gameRef.current = new Phaser.Game({
      type: Phaser.AUTO,
      width: GAME_WIDTH,
      height: GAME_HEIGHT,
      parent: containerRef.current,
      backgroundColor: '#1e293b',
      render: { mipmapFilter: 'LINEAR_MIPMAP_LINEAR' }, // smooth shrinking — see art.js
      // FIT scales the canvas to whatever size the parent div actually is
      // (see the responsive container below) while keeping the same
      // aspect ratio and internal game coordinates — so a phone screen
      // shrinks the whole game to fit instead of overflowing sideways or
      // getting cropped. CENTER_BOTH keeps it centered inside the (now
      // possibly letterboxed) parent.
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: GAME_WIDTH,
        height: GAME_HEIGHT,
      },
      physics: {
        default: 'arcade',
        arcade: { debug: false },
      },
      // Not auto-started via a plain `scene: [...]` array — the Loadout
      // sidebar (see MainScene.js) needs the logged-in student's uid at
      // scene-init time, to load their saved loadout, which that config
      // shape has no way to pass. Adding the scene manually with
      // autoStart + init data is the standard Phaser pattern for this.
    });
    gameRef.current.scene.add('MainScene', MainScene, true, { uid: currentUser?.uid || null });

    return () => {
      gameRef.current?.destroy(true);
      gameRef.current = null;
    };
  }, [currentUser]);

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center py-10 px-4">
      <Link to="/recreo" className="text-indigo-400 font-bold mb-6 inline-flex items-center gap-2 hover:text-indigo-300 transition-colors self-start md:self-center">
        <span className="text-xl leading-none">←</span> Volver a El Recreo
      </Link>

      <h1 className="text-3xl md:text-4xl font-black uppercase tracking-tight mb-2 text-center">
        <img src={tacoArtUrl} alt="" className="inline-block w-12 h-12 mr-2 align-middle" />
        Comida contra Cultura
      </h1>
      <p className="text-slate-400 text-sm font-medium mb-6 text-center max-w-lg">
        Prototipo — arma tu arsenal, planta tu comida y detén al Chupacabras antes de que llegue a la casa de Abuela.
      </p>

      {/* w-full + max-w + a fixed aspect-ratio is what actually makes FIT
          scaling work on a phone — Phaser scales the canvas to match
          WHATEVER SIZE THIS DIV IS, so without an explicit responsive
          size here it would just stay at its native GAME_WIDTH x
          GAME_HEIGHT regardless of the scale config above. 970/600 must
          stay in sync with GAME_WIDTH/GAME_HEIGHT above — Tailwind needs
          a literal class string, not a computed one, to pick this up. */}
      <div ref={containerRef} className="w-full max-w-[970px] aspect-[970/600] rounded-xl overflow-hidden shadow-2xl border-2 border-slate-800" />
    </div>
  );
};

export default ComidaContraCultura;
