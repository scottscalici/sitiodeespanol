import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, updateDoc, arrayUnion, addDoc, collection } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { getCachedCollection } from '../utils/firestoreCache';
import { awardPoints } from '../utils/pointsHelper';
import { getChestConfig, DEFAULT_CHEST_CONFIG, getPointsUntilNextChest, isDailyChestClaimedToday, buildDailyChest, getTodayDateKey } from '../utils/chests';
import { rollChests } from '../utils/openChests';
import ChestPile from '../components/chests/ChestPile';
import ChestPrize from '../components/chests/ChestPrize';
import { TreasureCave, Chest, Rays } from '../components/scenes/TreasureCave';

// Visual flourish by rarity RANK (array index), not a hardcoded id, since
// tiers are fully admin-configurable (UnlockablesManager.jsx) — rank 0 is
// whatever's currently rarest. The LAST tier (the guaranteed fallback) is
// always styled plain, however many tiers exist above it. `light` is the color
// shining out of that chest and `power` how brightly.
const RANK_STYLES = [
  { light: '#ffc53d', power: 1, border: 'border-amber-400' },
  { light: '#f05cf0', power: 0.8, border: 'border-fuchsia-400' },
  { light: '#9b7bff', power: 0.62, border: 'border-violet-400' },
  { light: '#45c1ff', power: 0.46, border: 'border-sky-400' },
];
const DEFAULT_STYLE = { light: '#ffe9c2', power: 0.22, border: 'border-white/20' };

const SHAKE_MS = 1100; // how long a chest rattles before it opens

// Teacher Alert Log (src/admin/managers/TeacherAlertLog.jsx) — a plain feed
// for spotting unusual account activity, not a gameplay mechanic. Only the
// two rarest tier IDs trigger it; like the song_ticket perk's own
// legendary-only gating, this intentionally keys off the tier's stable ID
// (config/chests' own id field), not its admin-editable label or rank, so
// relabeling/reordering tiers in UnlockablesManager never silently changes
// what gets logged.
const ALERT_RARITIES = new Set(['epic', 'legendary']);

// Fire-and-forget — a logging failure must never block or roll back the
// real reward grant, so this is never awaited and only ever console.errors.
function logChestAlertIfNeeded({ uid, studentName, course, section, rarity, itemLabel, itemKind }) {
  if (!ALERT_RARITIES.has(rarity)) return;
  addDoc(collection(db, 'chest_alerts'), {
    uid,
    studentName: studentName || uid,
    course: course || '',
    section: section || '',
    rarity,
    itemLabel: itemLabel || null,
    itemKind: itemKind || null,
    reviewed: false,
    createdAt: new Date().toISOString(),
  }).catch((err) => console.error('Error logging chest alert:', err));
}

// Everything that can come out of a chest. Asked for again when it came back empty, which is
// what Firestore answers without a connection.
async function loadCatalog() {
  const items = await getCachedCollection('unlockables');
  const all = items.length ? items : await getCachedCollection('unlockables', { force: true });
  return all.filter((u) => u.type === 'avatar_accessory' || u.type === 'perk' || u.type === 'pet');
}

export default function MisCofresPage() {
  const { currentUser, userData, refreshUserData } = useAuth();

  const [chestConfig, setChestConfig] = useState(DEFAULT_CHEST_CONFIG);
  const [opening, setOpening] = useState(false);
  const [result, setResult] = useState(null); // what came out, one per chest (rollChests)
  // `userData` only refreshes on a 30s poll (see AuthContext's no-live-
  // listener landmine) — without this, a chest card stays rendered (and
  // clickable) for up to 30s after it's already been opened and removed
  // server-side, and handleOpen never checked whether the chest was still
  // actually pending before re-rolling and re-granting another item. Track
  // locally-opened chest ids so the card disappears the instant it's
  // clicked, not whenever the next poll happens to land.
  const [openedIds, setOpenedIds] = useState(() => new Set());
  const [failed, setFailed] = useState(false);
  const [claimingDaily, setClaimingDaily] = useState(false);
  // The chest on stage, from the click until its prize is put away. `shaking`
  // is only for show: the prize is already being saved while it rattles.
  const [onStage, setOnStage] = useState(null); // that chest's rarity
  const [shaking, setShaking] = useState(false);

  useEffect(() => {
    loadCatalog().catch((err) => console.error('Error loading chest catalog:', err)); // ready before the first click
    getChestConfig()
      .then(setChestConfig)
      .catch((err) => console.error('Error loading chest config:', err));
  }, []);

  const pendingChests = (userData?.pendingChests || []).filter((c) => !openedIds.has(c.id));
  const dailyChestClaimedToday = isDailyChestClaimedToday(userData);

  const tierLabel = (rarityId) => chestConfig.tiers.find((t) => t.id === rarityId)?.label || rarityId;

  // Free daily login chest — entirely independent of the points-earned
  // chest system (chestPoints/chestDayKey are never touched here), so
  // claiming one never consumes or resets progress toward the next
  // points-earned chest. See buildDailyChest's own comment in chests.js.
  const handleClaimDaily = async () => {
    if (!currentUser?.uid || claimingDaily || dailyChestClaimedToday) return;
    setClaimingDaily(true);
    try {
      const chest = buildDailyChest(chestConfig.tiers, userData?.streak_count || 0);
      await updateDoc(doc(db, 'users', currentUser.uid), {
        pendingChests: arrayUnion(chest),
        dailyChestClaimKey: getTodayDateKey(),
      });
    } catch (error) {
      console.error('Error claiming daily chest:', error);
    } finally {
      setClaimingDaily(false);
      refreshUserData();
    }
  };
  const styleForTier = (rarityId) => {
    const idx = chestConfig.tiers.findIndex((t) => t.id === rarityId);
    if (idx === -1 || idx === chestConfig.tiers.length - 1) return DEFAULT_STYLE;
    return RANK_STYLES[idx] || RANK_STYLES[RANK_STYLES.length - 1];
  };

  // One chest or a pile. They leave the page before anything is awaited, because
  // userData only catches up on the next poll and a second click would roll them again.
  const handleOpen = async (picked) => {
    const chests = picked.filter((c) => !openedIds.has(c.id));
    if (!currentUser?.uid || !chests.length) return;
    const putBack = (list) => setOpenedIds((prev) => new Set([...prev].filter((id) => !list.some((c) => c.id === id))));
    setOpenedIds((prev) => new Set([...prev, ...chests.map((c) => c.id)]));
    setOpening(true);
    setFailed(false);
    try {
      let rolled;
      try {
        // Wait for the prizes here: a chest opened before they had loaded used to come out empty.
        rolled = await rollChests(chests, { tiers: (await getChestConfig()).tiers, catalog: await loadCatalog(), userData });
        await updateDoc(doc(db, 'users', currentUser.uid), rolled.payload);
      } catch (error) {
        // Nothing was saved, so the chests are still theirs.
        putBack(chests);
        setFailed(true);
        throw error;
      }
      const { results, points } = rolled;
      putBack(chests.filter((c) => !results.some((r) => r.id === c.id)));
      // The prizes are in now, whatever happens to the points or the log.
      setResult(results);
      results.forEach((r) =>
        logChestAlertIfNeeded({
          uid: currentUser.uid,
          studentName: `${userData?.firstName || ''} ${userData?.lastName || ''}`.trim(),
          course: userData?.course || '',
          section: userData?.section || '',
          rarity: r.rarity,
          itemLabel: r.item?.label,
          itemKind: r.kind,
        })
      );
      // countsTowardChest: false, or a chest's own points could earn more chests.
      await awardPoints(currentUser.uid, points, { countsTowardChest: false });
    } catch (error) {
      console.error('Error opening chests:', error);
    } finally {
      setOpening(false);
      refreshUserData();
    }
  };

  const startOpening = (chests) => {
    if (opening) return;
    const rarest = chestConfig.tiers.find((t) => chests.some((c) => c.rarity === t.id));
    setOnStage(rarest?.id || chests[0].rarity);
    setShaking(true);
    setTimeout(() => setShaking(false), window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : SHAKE_MS);
    handleOpen(chests);
  };
  const stageLight = styleForTier(onStage);
  const revealed = !!result && !shaking;

  return (
    <div className="min-h-screen text-white font-sans relative">
      <TreasureCave />
      <div className="w-full max-w-3xl mx-auto px-4 py-8 relative z-10">
        <Link
          to="/"
          className="text-indigo-400 font-bold mb-8 inline-flex items-center gap-2 hover:text-indigo-300 transition-colors group"
        >
          <span className="text-xl leading-none group-hover:-translate-x-1 transition-transform">←</span>
          Volver al Dashboard
        </Link>

        <h1 className="text-3xl! sm:text-4xl! font-black! text-white! uppercase tracking-tighter mt-6! mb-2!">Mis Cofres</h1>
        <p className="text-sm text-slate-200 mb-8!">
          Gana un cofre por cada 100 puntos que consigas en un día. Entre más larga tu racha 🔥, mayor la probabilidad
          de que sea un cofre de nivel más raro.
        </p>

        <div
          className={`mb-8 rounded-2xl p-5 border-2 flex items-center justify-between gap-4 ${
            dailyChestClaimedToday
              ? 'border-white/15 bg-slate-950/70'
              : 'border-emerald-400 bg-emerald-950'
          }`}
        >
          <div>
            <p className="text-sm font-black uppercase tracking-widest">🎁 Cofre Diario Gratis</p>
            <p className="text-xs text-slate-300">
              {dailyChestClaimedToday
                ? 'Ya reclamaste el de hoy — vuelve mañana por otro.'
                : 'Un cofre gratis cada día, sin importar tus puntos — no afecta el progreso hacia tu próximo cofre ganado.'}
            </p>
          </div>
          <button
            type="button"
            disabled={dailyChestClaimedToday || claimingDaily}
            onClick={handleClaimDaily}
            className="shrink-0 bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-300 text-slate-900 font-black uppercase tracking-widest text-xs px-4 py-2.5 rounded-xl transition-colors"
          >
            {dailyChestClaimedToday ? 'Reclamado' : claimingDaily ? 'Reclamando...' : 'Reclamar'}
          </button>
        </div>

        {failed && !shaking && <p role="alert" className="mb-4! rounded-xl bg-rose-950 p-4 font-bold ring-1 ring-rose-400">No se pudo abrir. Tus cofres siguen aquí: inténtalo otra vez.</p>}
        {pendingChests.length === 0 ? (
          <p className="text-slate-300 italic">
            No tienes cofres por abrir todavía — te faltan{' '}
            <span className="text-white font-black not-italic">{getPointsUntilNextChest(userData)}</span> puntos para
            el próximo. ¡Sigue ganando puntos!
          </p>
        ) : (
          <>
          {pendingChests.length > 1 && (
            <button
              type="button"
              disabled={opening}
              onClick={() => startOpening(pendingChests)}
              className="mb-4 min-h-12 w-full rounded-xl bg-amber-400 px-6 py-3 text-lg font-black text-slate-950 hover:bg-amber-300 disabled:opacity-50 sm:w-auto"
            >
              Abrir los {pendingChests.length} cofres
            </button>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {pendingChests.map((chest) => {
              const style = styleForTier(chest.rarity);
              return (
                <button
                  key={chest.id}
                  type="button"
                  disabled={opening}
                  onClick={() => startOpening([chest])}
                  className={`flex flex-col items-center gap-3 rounded-2xl p-5 border-2 bg-slate-950/85 hover:bg-slate-900 hover:-translate-y-1 transition-all disabled:opacity-50 overflow-hidden ${style.border}`}
                >
                  <Chest light={style.light} power={style.power} />
                  <span className="text-xs font-black uppercase tracking-widest">
                    {tierLabel(chest.rarity)}
                  </span>
                </button>
              );
            })}
          </div>
          </>
        )}
      </div>

      {(shaking || opening || result) && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex flex-col items-center justify-center p-4 overflow-y-auto overflow-x-hidden"
          onClick={() => revealed && setResult(null)}
        >
          {revealed && <Rays light={stageLight.light} power={stageLight.power} />}
          <div className={`relative shrink-0 ${revealed ? `${result.length > 1 ? 'mt-0' : 'mt-20'} -mb-3` : 'chest-shaking'}`}>
            <Chest light={stageLight.light} power={stageLight.power} open={revealed} size={revealed ? 150 : 210} />
          </div>
          {!revealed && <p role="status" className="relative mt-6 text-sm font-black uppercase tracking-widest">Abriendo...</p>}
          {revealed && (
          <div
            className={`chest-prize relative bg-slate-800 border-2 ${stageLight.border} rounded-2xl p-6 sm:p-8 ${result.length > 1 ? 'max-w-lg' : 'max-w-sm'} w-full text-center flex flex-col gap-4`}
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-xs font-black uppercase tracking-widest text-slate-400">
              {result.length === 1 ? `Cofre ${tierLabel(result[0].rarity)}` : `${result.length} cofres`}
            </p>
            {result.length === 1 ? <ChestPrize result={result[0]} /> : <ChestPile results={result} tiers={chestConfig.tiers} />}
            <button
              type="button"
              onClick={() => setResult(null)}
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-black uppercase tracking-widest px-6 py-3 rounded-xl transition-colors w-full"
            >
              Cerrar
            </button>
          </div>
          )}
        </div>
      )}
    </div>
  );
}
