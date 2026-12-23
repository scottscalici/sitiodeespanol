import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PASAPALABRA_GAMES, fetchVisibility, setGameVisible } from '../../utils/pasapalabraAccess';

// Which Pasapalabra games students can see in El Recreo.
export default function PasapalabraSwitches() {
  const [visible, setVisible] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetchVisibility().then(setVisible, () => setFailed(true));
  }, []);

  const toggle = async (game, on) => {
    setFailed(false);
    try {
      await setGameVisible(game, on);
      setVisible((v) => ({ ...v, [game]: on }));
    } catch (err) {
      console.error('Error saving Pasapalabra visibility:', err);
      setFailed(true);
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 mb-6">
      <h2 className="text-lg font-black text-slate-800 mb-1!">Juegos en El Recreo</h2>
      <p className="text-xs text-slate-500 mb-4">Marca los juegos que los estudiantes pueden ver. Tú siempre los ves todos.</p>
      {failed && <p className="text-sm font-bold text-rose-600 mb-3">No se pudo cargar o guardar. Intenta de nuevo.</p>}
      {visible && (
        <div className="flex flex-wrap gap-3">
          {Object.entries(PASAPALABRA_GAMES).map(([game, { name, path }]) => (
            <div key={game} className="flex items-center gap-3 border border-slate-200 rounded-lg px-3 py-2">
              <label className="flex items-center gap-2 text-sm font-bold text-slate-700 cursor-pointer">
                <input type="checkbox" checked={visible[game]} onChange={(e) => toggle(game, e.target.checked)} className="accent-indigo-600" />
                {name}
              </label>
              <Link to={path} className="text-xs font-bold text-indigo-600 underline">Probar</Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
