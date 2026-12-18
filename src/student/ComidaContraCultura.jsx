import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import Phaser from 'phaser';
import MainScene from '../games/comidaContraCultura/MainScene';

const GAME_WIDTH = 800;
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

  useEffect(() => {
    if (gameRef.current) return;
    gameRef.current = new Phaser.Game({
      type: Phaser.AUTO,
      width: GAME_WIDTH,
      height: GAME_HEIGHT,
      parent: containerRef.current,
      backgroundColor: '#1e293b',
      // FIT scales the canvas to whatever size the parent div actually is
      // (see the responsive container below) while keeping the 4:3
      // aspect ratio and the same internal game coordinates — so a phone
      // screen shrinks the whole game to fit instead of overflowing
      // sideways or getting cropped. CENTER_BOTH keeps it centered inside
      // the (now possibly letterboxed) parent.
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
      scene: [MainScene],
    });

    return () => {
      gameRef.current?.destroy(true);
      gameRef.current = null;
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center py-10 px-4">
      <Link to="/recreo" className="text-indigo-400 font-bold mb-6 inline-flex items-center gap-2 hover:text-indigo-300 transition-colors self-start md:self-center">
        <span className="text-xl leading-none">←</span> Volver a El Recreo
      </Link>

      <h1 className="text-3xl md:text-4xl font-black uppercase tracking-tight mb-2 text-center">
        🌮 Comida contra Cultura
      </h1>
      <p className="text-slate-400 text-sm font-medium mb-6 text-center max-w-lg">
        Prototipo — solo mecánica, sin arte todavía. El taco dispara solo; detén al Chupacabras antes de que llegue.
      </p>

      {/* w-full + max-w + a fixed 4:3 aspect-ratio is what actually makes
          FIT scaling work on a phone — Phaser scales the canvas to match
          WHATEVER SIZE THIS DIV IS, so without an explicit responsive
          size here it would just stay at its native 800x600 regardless of
          the scale config above. */}
      <div ref={containerRef} className="w-full max-w-[800px] aspect-[4/3] rounded-xl overflow-hidden shadow-2xl border-2 border-slate-800" />
    </div>
  );
};

export default ComidaContraCultura;
