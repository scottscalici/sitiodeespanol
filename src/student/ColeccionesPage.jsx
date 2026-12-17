import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useActiveTheme } from '../context/ThemeContext';
import { parseHeaderGradientStyle } from '../utils/parseHeaderGradient';
import { getCachedCollection } from '../utils/firestoreCache';

// One page, two sections — country/cultural collections get the literal
// "passport stamp" treatment (a flag, a name, locked/in-progress/complete),
// holiday collections get their own section below styled as badges instead
// of stamps (a Christmas-tree stamp in a passport reads as a metaphor
// mismatch — a passport is countries you've visited, not seasons). Which
// section a collection lands in is `collectionCategory` on its REWARD doc
// (`'country'` default, `'holiday'` opts into the second section) —
// authored in ChestRewardsManager.jsx's "Es la recompensa de esta
// colección" checkbox section, not hardcoded here, so a future holiday or
// country collection just needs that one field set, no code change.
const humanizeSlug = (slug) =>
  slug
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

function CollectionCard({ collectionInfo, variant }) {
  const { label, imageUrl, ownedCount, totalCount, rewardOwned, hasReward, pieces } = collectionInfo;
  const complete = hasReward && rewardOwned;
  const started = ownedCount > 0;

  return (
    <div
      className={`relative rounded-2xl border-2 p-4 flex flex-col items-center gap-2 text-center transition-colors ${
        complete
          ? 'border-amber-400 bg-amber-400/10'
          : started
          ? 'border-white/20 bg-white/5'
          : 'border-white/10 bg-white/5'
      }`}
    >
      {complete && (
        <span className="absolute -top-2 -right-2 text-2xl" title="¡Colección completa!">
          {variant === 'passport' ? '🛂✅' : '✨'}
        </span>
      )}
      <div
        className={`w-16 h-16 rounded-full flex items-center justify-center bg-slate-950 border ${
          complete ? 'border-amber-400' : 'border-white/10'
        }`}
      >
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={label}
            className={`w-11 h-11 object-contain ${started ? '' : 'opacity-30 grayscale'}`}
          />
        ) : (
          <span className="text-2xl opacity-30">❓</span>
        )}
      </div>
      <p className={`text-sm font-black uppercase tracking-wide ${complete ? 'text-amber-300' : 'text-white'}`}>
        {label}
      </p>
      <p className="text-[11px] font-bold text-slate-400">
        {ownedCount}/{totalCount} piezas
        {!hasReward && <span className="block text-slate-600">(sin recompensa configurada todavía)</span>}
      </p>
      <div className="flex gap-1">
        {pieces.map((p) => (
          <span
            key={p.id}
            title={p.label}
            className={`w-2.5 h-2.5 rounded-full ${p.owned ? 'bg-emerald-400' : 'bg-white/15'}`}
          />
        ))}
      </div>
      {complete && <p className="text-[10px] font-black uppercase tracking-widest text-amber-400">Completo</p>}
    </div>
  );
}

export default function ColeccionesPage() {
  const { userData } = useAuth();
  const { theme } = useActiveTheme() || {};
  const pageBgClass = theme?.styles?.pageBackground || 'bg-slate-900';
  const pageBgStyle = parseHeaderGradientStyle(pageBgClass);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getCachedCollection('unlockables')
      .then((data) => {
        setItems(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Error loading collections:', err);
        setLoading(false);
      });
  }, []);

  const collections = useMemo(() => {
    const ownedAccessoryIds = userData?.ownedAccessoryIds || [];
    const ownedPetIds = userData?.ownedPetIds || [];
    const ownedCollectionRewards = userData?.ownedCollectionRewards || [];
    // A collection's pieces can be a mix of avatar_accessory and pet docs
    // (Puerto Rico's Coquí is a pet — droppable and displayable as one, but
    // still counts toward the set, per Scott's own call) — ownership has to
    // be checked against the right owned-ids list per piece's own type.
    const isPieceOwned = (p) => (p.type === 'pet' ? ownedPetIds.includes(p.id) : ownedAccessoryIds.includes(p.id));
    const map = {};
    items.forEach((item) => {
      if ((item.type === 'avatar_accessory' || item.type === 'pet') && item.collection) {
        map[item.collection] = map[item.collection] || { pieces: [], reward: null };
        map[item.collection].pieces.push(item);
      }
    });
    items.forEach((item) => {
      if ((item.type === 'avatar_accessory' || item.type === 'pet') && item.rewardForCollection) {
        const key = item.rewardForCollection;
        map[key] = map[key] || { pieces: [], reward: null };
        map[key].reward = { ...item, rewardKind: item.type === 'pet' ? 'pet' : 'accessory' };
      }
      if (item.type === 'collection_reward') {
        map[item.targetId] = map[item.targetId] || { pieces: [], reward: null };
        map[item.targetId].reward = { ...item, rewardKind: 'background' };
      }
    });

    return Object.entries(map)
      .map(([slug, data]) => {
        const { pieces, reward } = data;
        const ownedCount = pieces.filter(isPieceOwned).length;
        const rewardOwned = reward
          ? reward.rewardKind === 'accessory'
            ? ownedAccessoryIds.includes(reward.id)
            : reward.rewardKind === 'pet'
            ? ownedPetIds.includes(reward.id)
            : ownedCollectionRewards.includes(reward.id)
          : false;
        return {
          slug,
          label: reward?.label || humanizeSlug(slug),
          imageUrl: reward?.imageUrl || pieces[0]?.imageUrl || null,
          category: reward?.collectionCategory || 'country',
          hasReward: !!reward,
          rewardOwned,
          ownedCount,
          totalCount: pieces.length,
          pieces: [...pieces]
            .sort((a, b) => (a.label || '').localeCompare(b.label || ''))
            .map((p) => ({ ...p, owned: isPieceOwned(p) })),
        };
      })
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [items, userData]);

  const countries = collections.filter((c) => c.category !== 'holiday');
  const holidays = collections.filter((c) => c.category === 'holiday');

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-slate-400 font-bold uppercase tracking-widest">
        Cargando...
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen text-white font-sans relative ${pageBgStyle ? '' : pageBgClass}`}
      style={pageBgStyle || undefined}
    >
      <div className="w-full max-w-3xl mx-auto px-4 py-8 relative z-10">
        <Link
          to="/"
          className="text-indigo-400 font-bold mb-8 inline-flex items-center gap-2 hover:text-indigo-300 transition-colors group"
        >
          <span className="text-xl leading-none group-hover:-translate-x-1 transition-transform">←</span>
          Volver al Dashboard
        </Link>

        <h1 className="text-3xl sm:text-4xl font-black uppercase tracking-tighter mt-6 mb-2">Mi Pasaporte</h1>
        <p className="text-sm text-slate-400 mb-8">
          Reúne las 5 piezas de una colección abriendo cofres para ganar su recompensa.
        </p>

        <h2 className="text-lg font-black uppercase tracking-widest text-slate-200 mb-3 flex items-center gap-2">
          <img
            src="https://firebasestorage.googleapis.com/v0/b/senorplus-1926c.firebasestorage.app/o/site_assets%2Fpasaporte_icon.webp?alt=media&token=3afa1d40-349c-495d-93d5-5bcd7a62f5a3"
            alt=""
            className="w-6 h-6 rounded-sm object-cover"
          /> Pasaporte
        </h2>
        {countries.length === 0 ? (
          <p className="text-slate-500 italic text-sm mb-8">Todavía no hay colecciones de países.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-10">
            {countries.map((c) => (
              <CollectionCard key={c.slug} collectionInfo={c} variant="passport" />
            ))}
          </div>
        )}

        <h2 className="text-lg font-black uppercase tracking-widest text-slate-200 mb-3 flex items-center gap-2">
          <span>🎉</span> Festividades
        </h2>
        {holidays.length === 0 ? (
          <p className="text-slate-500 italic text-sm">Todavía no hay colecciones de festividades.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {holidays.map((c) => (
              <CollectionCard key={c.slug} collectionInfo={c} variant="holiday" />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
