import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent)
  || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1); // an iPad says it's a Mac

const ShareIcon = () => (
  <svg viewBox="0 0 24 24" className="inline-block h-6 w-6 align-text-bottom" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3v12M8 7l4-4 4 4M7 11H5v10h14V11h-2" />
  </svg>
);

const APPLE_STEPS = [
  <>Abre esta página en <b>Safari</b>.</>,
  <>Toca <b>Compartir</b> (Share) <ShareIcon />. Si no lo ves, toca primero <b>⋯</b>.</>,
  <>Baja y toca <b>Agregar a Inicio</b> (Add to Home Screen).</>,
  <>Toca <b>Agregar</b> (Add) y abre el juego desde su icono.</>,
];
const OTHER_STEPS = [
  <>Abre esta página en <b>Chrome</b>.</>,
  <>Toca el menú <b>⋮</b>, arriba a la derecha.</>,
  <>Elige <b>Instalar</b> o <b>Agregar a la pantalla principal</b> (Install / Add to Home screen).</>,
  <>Abre el juego desde su icono.</>,
];

// /comida/ in an ordinary browser tab: how to put the game on the Home Screen.
// Opened from that icon, the same address is the game itself.
export default function InstallPage() {
  const [offer, setOffer] = useState(() => window.comidaInstall || null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onOffer = () => setOffer(window.comidaInstall);
    const onInstalled = () => setInstalled(true);
    window.addEventListener('comida-install', onOffer);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('comida-install', onOffer);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  // Chrome's offer works once, whatever the answer.
  const install = () => {
    offer.prompt();
    window.comidaInstall = null;
    setOffer(null);
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-slate-950 p-6 text-white">
      <img src="/comida/icon-180.png" alt="" className="h-28 w-28 rounded-3xl shadow-2xl" />
      <div className="text-center">
        <h1 className="m-0! text-3xl! font-black text-white!">Comida con Cultura</h1>
        <p className="m-0 mt-2 text-lg text-slate-300">Pon el juego en tu pantalla de inicio, como una aplicación.</p>
      </div>
      {installed ? (
        <p role="status" className="m-0 max-w-md text-center text-xl font-black text-emerald-300">¡Listo! Ábrelo desde su icono.</p>
      ) : offer ? (
        <button type="button" onClick={install} className="min-h-12 rounded-xl bg-amber-400 px-8 py-3 text-lg font-black text-slate-950">Instalar</button>
      ) : (
        <ol className="m-0 flex w-full max-w-md list-none flex-col gap-3 p-0 text-left text-lg">
          {(isApple() ? APPLE_STEPS : OTHER_STEPS).map((step, i) => (
            <li key={i} className="flex items-start gap-3 rounded-xl bg-slate-800 p-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-400 font-black text-slate-950">{i + 1}</span>
              <span className="pt-0.5">{step}</span>
            </li>
          ))}
        </ol>
      )}
      <p className="m-0 max-w-md text-center text-slate-300">La primera vez, entra con tu cuenta de siempre. Tu progreso es el mismo.</p>
      <Link to="/recreo/comida-cultura" className="p-3 font-bold text-indigo-300">Jugar aquí sin instalar</Link>
    </div>
  );
}
