import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getCachedCollection } from '../utils/firestoreCache';
import Passport from '../components/scenes/Passport';

// A passport with one page per collection: countries first, then holidays,
// whose stamps are cut differently. Which kind a collection is comes from
// `collectionCategory` on its REWARD doc ('country' default, 'holiday'),
// authored in ChestRewardsManager.jsx's "Es la recompensa de esta colección"
// section, so a new collection needs no code change here.
const ACCENTED = { espana: 'España', mexico: 'México', panama: 'Panamá', peru: 'Perú' };
const humanizeSlug = (slug) =>
  ACCENTED[slug] ||
  slug
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

export default function ColeccionesPage() {
  const { userData } = useAuth();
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
          name: humanizeSlug(slug),
          rewardLabel: reward?.label,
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
      .sort((a, b) => (a.category === 'holiday') - (b.category === 'holiday') || a.name.localeCompare(b.name));
  }, [items, userData]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-slate-400 font-bold uppercase tracking-widest">
        Cargando...
      </div>
    );
  }

  return (
    <div className="min-h-screen text-white font-sans relative">
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none"
        style={{ background: 'radial-gradient(ellipse at 50% 30%, rgba(255,214,150,.28), rgba(0,0,0,.5) 85%), repeating-linear-gradient(90deg, #5a3a22 0 3px, #7a5232 3px 118px, #6d4729 118px 121px, #83593a 121px 260px)' }}
      />
      <div className="relative z-10 px-4 py-5 overflow-x-clip">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-4 mb-5">
          <h1 className="text-2xl! sm:text-3xl! m-0! font-black! text-white! uppercase tracking-tight">Mi Pasaporte</h1>
          <Link to="/" className="text-sm font-bold text-[#f8e7c0] hover:text-white bg-black/40 rounded-full px-4 py-2">← Volver</Link>
        </div>
        {collections.length === 0 ? (
          <p className="text-center text-[#f8e7c0]">Todavía no hay colecciones.</p>
        ) : (
          <Passport student={{ ...userData }} collections={collections} />
        )}
      </div>
    </div>
  );
}
