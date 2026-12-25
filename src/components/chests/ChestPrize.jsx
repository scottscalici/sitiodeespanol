import { Link } from 'react-router-dom';
import { PERK_KINDS } from '../../utils/perkKinds';
import { TIME_BOOST_SECONDS } from '../../utils/timeBoost';
import CollectionDone from './CollectionDone';

// What came out of one chest (see utils/openChests.js).
export default function ChestPrize({ result }) {
  return (
    <>
      {result.kind === 'pass_card' ? (
        <>
          <span className="text-5xl block">🎫</span>
          <p className="text-xl font-black">+{result.qty} Pases</p>
          <p className="text-sm text-slate-400">
            Úsalos con el botón "Usar Pase" en una Ruta de Aprendizaje o en la práctica de una Recuperación.
          </p>
        </>
      ) : result.kind === 'time_boost' ? (
        <>
          <span className="text-5xl block">⏱️</span>
          <p className="text-xl font-black">+{result.qty} Boost{result.qty > 1 ? 's' : ''} de Tiempo</p>
          <p className="text-sm text-slate-400">
            Cada uno añade {TIME_BOOST_SECONDS} segundos al reloj durante un reto de velocidad — úsalos con el
            botón junto al cronómetro en una Ruta de Aprendizaje o en la práctica de una Recuperación.
          </p>
        </>
      ) : result.kind === 'perk' ? (
        <>
          <span className="text-5xl block">{PERK_KINDS[result.item.targetId]?.emoji || '🎟️'}</span>
          <p className="text-xl font-black">
            ¡Nuevo poder! {result.item.label}
            {result.qty > 1 && ` x${result.qty}`}
          </p>
          <p className="text-sm text-slate-400">Revísalo en "Mis Recompensas" para usarlo cuando quieras.</p>
        </>
      ) : result.kind === 'pet' ? (
        <>
          <img src={result.item.imageUrl} alt={result.item.label} className="w-24 h-24 object-contain mx-auto" />
          {!result.isDupe ? (
            <p className="text-xl font-black">¡Nueva mascota! {result.item.label}</p>
          ) : (
            <p className="text-sm text-slate-400">
              Ya tenías a "{result.item.label}" como mascota — este es un duplicado que puedes usar en el{' '}
              <Link to="/mercado" className="underline text-sky-400">Mercado de Intercambios</Link>.
            </p>
          )}
          <p className="text-xs text-slate-500">
            Elige tu mascota activa en "Mi Avatar" — te acompaña a tu lado, no sobre el avatar.
          </p>
        </>
      ) : (
        <>
          {result.item && (
            <img src={result.item.imageUrl} alt={result.item.label} className="w-24 h-24 object-contain mx-auto" />
          )}
          {result.item && !result.isDupe && <p className="text-xl font-black">¡Nuevo! {result.item.label}</p>}
          {result.item && result.isDupe && (
            <p className="text-sm text-slate-400">
              Ya tenías "{result.item.label}" — este es un duplicado que puedes usar en el{' '}
              <Link to="/mercado" className="underline text-sky-400">Mercado de Intercambios</Link>.
            </p>
          )}
          {!result.item && <p className="text-sm text-slate-400">Bono de cofre.</p>}
        </>
      )}
      {result.collectionReward && <CollectionDone reward={result.collectionReward} />}
    </>
  );
}
