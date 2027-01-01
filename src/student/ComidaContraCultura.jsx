import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Phaser from 'phaser';
import MainScene, { GAME_WIDTH } from '../games/comidaContraCultura/MainScene';
import { useAuth } from '../context/AuthContext';
import { fetchVisibility } from '../utils/pasapalabraAccess';
import InstallPage from '../components/comida/InstallPage';
import Locked from '../components/comida/Locked';
import { entryPoints } from '../games/comidaContraCultura/levels';
import tacoArtUrl from '../games/comidaContraCultura/assets/doubletaco.svg';

// The canvas is GAME_WIDTH × 600 (970×600). The aspect-ratio/max-width
// Tailwind classes below need those as literal values, so keep them in sync.
const GAME_HEIGHT = 600;

// Opened from its Home Screen icon (/comida/), the game is the whole screen. An
// iPhone can't be told to turn an app sideways, so on a phone held upright the
// board is drawn turned, and holding the phone sideways makes it straight.
const TURNED = '(orientation: portrait) and (max-width: 600px)';
const APP_CSS = `
.comida-app { position: fixed; inset: 0; z-index: 60; background: #020617; overflow: hidden; touch-action: none; overscroll-behavior: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;
  padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); }
.comida-app-room { position: relative; width: 100%; height: 100%; container-type: size; }
.comida-app-board { position: absolute; left: 50%; top: 50%; aspect-ratio: ${GAME_WIDTH} / ${GAME_HEIGHT}; width: min(100cqw, 100cqh * ${GAME_WIDTH} / ${GAME_HEIGHT}); transform: translate(-50%, -50%); }
.comida-app-board canvas { display: block; width: 100%; height: 100%; }
@media ${TURNED} { .comida-app-board { width: min(100cqh, 100cqw * ${GAME_WIDTH} / ${GAME_HEIGHT}); transform: translate(-50%, -50%) rotate(90deg); } }
`;
const openedFromIcon = () => window.navigator.standalone === true
  || window.matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)').matches;

// Phaser reads a tap as if the board were straight; on a turned board, across the
// game is down the screen.
const followTurnedBoard = (game) => {
  const { input, scale } = game;
  const plain = input.transformPointer.bind(input);
  input.transformPointer = (pointer, pageX, pageY, wasMove) => {
    if (!window.matchMedia(TURNED).matches) { plain(pointer, pageX, pageY, wasMove); return; }
    const box = scale.canvas.getBoundingClientRect();
    pointer.prevPosition.copy(pointer.position);
    pointer.position.set((pageY - box.top) / box.height * GAME_WIDTH, (box.right - pageX) / box.width * GAME_HEIGHT);
  };
};

// Comida con Cultura — El Recreo's tower-defense prototype (see
// docs/comida-contra-cultura.md). This page only hosts the Phaser canvas;
// every bit of actual game logic lives in MainScene.js. Phaser owns the
// canvas it's given entirely on its own render loop — React's only job is
// mounting it once and tearing it down on unmount, never re-rendering
// into it.
const Game = ({ app = false }) => {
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
        // From the icon, APP_CSS sizes the board instead (Phaser can't fit a turned one).
        mode: app ? Phaser.Scale.NONE : Phaser.Scale.FIT,
        autoCenter: app ? Phaser.Scale.NO_CENTER : Phaser.Scale.CENTER_BOTH,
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
    if (app) {
      const game = gameRef.current;
      if (game.isBooted) followTurnedBoard(game);
      else game.events.once('ready', () => followTurnedBoard(game));
    }

    return () => {
      gameRef.current?.destroy(true);
      gameRef.current = null;
    };
  }, [currentUser, app]);

  if (app) {
    return (
      <div className="comida-app">
        <style>{APP_CSS}</style>
        <div className="comida-app-room"><div ref={containerRef} className="comida-app-board" /></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center p-4">
      <div className="mb-3 grid w-full max-w-[970px] grid-cols-2 items-center justify-items-center gap-x-4 gap-y-1 sm:grid-cols-[1fr_auto_1fr]">
        <Link to="/recreo" className="text-indigo-300 font-bold inline-flex items-center gap-2 hover:text-indigo-200 transition-colors justify-self-start">
          <span className="text-xl leading-none">←</span> El Recreo
        </Link>
        {/* A full page load on purpose: the icon and its name are in that page's own HTML. */}
        <a href="/comida/" className="text-indigo-300 font-bold hover:text-indigo-200 transition-colors justify-self-end sm:order-last">📲 Instalar</a>
        <h1 className="text-white! text-2xl! m-0! font-black uppercase tracking-tight text-center col-span-2 sm:col-span-1">
          <img src={tacoArtUrl} alt="" className="inline-block w-10 h-10 mr-2 align-middle" />
          Comida con Cultura
        </h1>
        <p className="m-0 text-slate-300 text-sm font-medium text-center col-span-2 sm:order-last sm:col-span-3">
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

// Students can only play once the game's switch is on (see pasapalabraAccess.js) and
// they have their course's points.
// `app` is /comida/, the address of the Home Screen icon.
export default function ComidaContraCultura({ app = false }) {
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

  const points = userData?.total_points || 0;
  if (!isAdmin && userData && status === 'open' && points < entryPoints(userData.course)) return <Locked points={points} needed={entryPoints(userData.course)} />;
  if (isAdmin || (userData && status === 'open')) {
    if (!app) return <Game />;
    return openedFromIcon() ? <Game app /> : <InstallPage />;
  }
  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center gap-6 p-6 text-center">
      <p role="status" className="m-0 text-xl font-black">
        {status === 'loading' ? 'Cargando...' : status === 'hidden' ? 'Comida con Cultura abre muy pronto.' : 'No se pudo abrir el juego. Vuelve a intentarlo.'}
      </p>
      {app && status !== 'loading' && <a href="/comida/" className="rounded-xl bg-indigo-600 px-6 py-3 font-black text-white">Volver a intentar</a>}
      {!app && status !== 'loading' && <Link to="/recreo" className="rounded-xl bg-indigo-600 px-6 py-3 font-black text-white">Volver a El Recreo</Link>}
    </div>
  );
}
