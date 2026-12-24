import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Phaser from 'phaser';
import MainScene, { GAME_WIDTH } from '../games/comidaContraCultura/MainScene';
import { useAuth } from '../context/AuthContext';
import { fetchVisibility } from '../utils/pasapalabraAccess';
import tacoArtUrl from '../games/comidaContraCultura/assets/doubletaco.svg';

// The canvas is GAME_WIDTH × 600 (970×600). The aspect-ratio/max-width
// Tailwind classes below need those as literal values, so keep them in sync.
const GAME_HEIGHT = 600;

// Comida con Cultura — El Recreo's tower-defense prototype (see
// docs/comida-contra-cultura.md). This page only hosts the Phaser canvas;
// every bit of actual game logic lives in MainScene.js. Phaser owns the
// canvas it's given entirely on its own render loop — React's only job is
// mounting it once and tearing it down on unmount, never re-rendering
// into it.
const Game = () => {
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
    <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center p-4">
      <div className="mb-3 grid w-full max-w-[970px] items-center justify-items-center gap-x-4 gap-y-1 sm:grid-cols-[1fr_auto_1fr]">
        <Link to="/recreo" className="text-indigo-300 font-bold inline-flex items-center gap-2 hover:text-indigo-200 transition-colors justify-self-start">
          <span className="text-xl leading-none">←</span> El Recreo
        </Link>
        <h1 className="text-white! text-2xl! m-0! font-black uppercase tracking-tight text-center">
          <img src={tacoArtUrl} alt="" className="inline-block w-10 h-10 mr-2 align-middle" />
          Comida con Cultura
        </h1>
        <p className="m-0 text-slate-300 text-sm font-medium text-center sm:col-span-3">
          Planta tu comida y detén a los monstruos antes de que lleguen a la casa de Abuela.
        </p>
      </div>

      {/* Phaser fits the canvas to this div, so its size is the game's size. The
          whole board has to fit on the screen (a Chromebook's is short): never
          wider than its height allows, 7.5rem being everything above and below
          it. On a sideways phone it takes the full height instead. 970/600 are
          GAME_WIDTH/GAME_HEIGHT; Tailwind needs them written out. */}
      <div ref={containerRef} className="w-full max-w-[min(970px,calc((100dvh-7.500rem)*970/600))] [@media(max-height:480px)]:max-w-[calc((100dvh-1rem)*970/600)] aspect-[970/600] rounded-xl overflow-hidden shadow-2xl border-2 border-slate-800" />
    </div>
  );
};

// Students can only play once the game's switch is on (see pasapalabraAccess.js).
export default function ComidaContraCultura() {
  const { userData } = useAuth();
  const isAdmin = userData?.role === 'admin';
  const [status, setStatus] = useState('loading'); // 'loading' | 'open' | 'hidden' | 'error'

  useEffect(() => {
    if (isAdmin) return;
    fetchVisibility()
      .then((visible) => setStatus(visible.comida_cultura ? 'open' : 'hidden'))
      .catch((err) => {
        console.error('Error checking if Comida con Cultura is open:', err);
        setStatus('error');
      });
  }, [isAdmin]);

  if (isAdmin || status === 'open') return <Game />;
  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center gap-6 p-6 text-center">
      <p role="status" className="m-0 text-xl font-black">
        {status === 'loading' ? 'Cargando...' : status === 'hidden' ? 'Comida con Cultura abre muy pronto.' : 'No se pudo abrir el juego. Vuelve a intentarlo.'}
      </p>
      {status !== 'loading' && <Link to="/recreo" className="rounded-xl bg-indigo-600 px-6 py-3 font-black text-white">Volver a El Recreo</Link>}
    </div>
  );
}
