import { Link } from 'react-router-dom';

// A prize that finished a collection brings its own reward and 10 passes.
const CollectionDone = ({ reward }) => (
  <div className="bg-amber-400/10 border border-amber-400/40 rounded-xl p-4 space-y-2">
    <p className="text-sm font-black uppercase tracking-widest text-amber-300">🎉 ¡Colección completa!</p>
    {reward.imageUrl && (
      <img
        src={reward.imageUrl}
        alt={reward.label}
        className="w-16 h-16 object-contain mx-auto"
      />
    )}
    <p className="text-sm text-white">
      También ganaste: <span className="font-black">{reward.label}</span>
    </p>
    <p className="text-sm text-purple-300 font-bold">🎫 +10 Pases</p>
    <Link to="/mi-pasaporte" className="text-xs underline text-amber-300">
      Ver en Mi Pasaporte
    </Link>
  </div>
);
export default CollectionDone;
