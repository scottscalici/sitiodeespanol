import { Link } from 'react-router-dom';

const MESSAGES = {
  loading: 'Abriendo el estadio...',
  hidden: 'El estadio abre muy pronto.',
  error: 'No se pudo abrir el juego. Revisa tu conexión y vuelve a intentarlo.',
};

// Instead of the game, while it loads or when it can't be played.
export default function Closed({ status }) {
  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center gap-6 bg-[#0b3c49] p-6 text-center text-white">
      <p role="status" className="m-0 text-xl font-black">{MESSAGES[status]}</p>
      {status !== 'loading' && <Link to="/recreo" className="rounded-xl bg-[#f0553f] px-6 py-3 font-black text-white">Volver a El Recreo</Link>}
    </div>
  );
}
