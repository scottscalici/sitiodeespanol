import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, updateDoc, arrayUnion, arrayRemove, increment, addDoc, collection } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { getCachedCollection } from '../utils/firestoreCache';
import { awardPoints } from '../utils/pointsHelper';
import { getChestConfig, DEFAULT_CHEST_CONFIG, pickRandomItem, checkCollectionCompletion, makeTokenId, getPointsUntilNextChest, isDailyChestClaimedToday, buildDailyChest, getTodayDateKey } from '../utils/chests';
import { isAccessoryActive } from '../utils/unlockableSeason';
import { TIME_BOOST_SECONDS } from '../utils/timeBoost';
import { PERK_KINDS } from '../utils/perkKinds';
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

export default function MisCofresPage() {
  const { currentUser, userData, refreshUserData } = useAuth();

  // The cosmetic (avatar_accessory), perk-token, and pet catalog items all
  // drop from chests the same way (rarity-pool + weight), so they share one
  // load and one pool-filter step — only the dupe-check/grant branch in
  // handleOpen differs by type. `collection_reward` items never enter a
  // pool at all (granted automatically on completion, never rolled).
  const [catalogItems, setCatalogItems] = useState([]);
  const [chestConfig, setChestConfig] = useState(DEFAULT_CHEST_CONFIG);
  const [opening, setOpening] = useState(null); // chest id currently being opened
  const [result, setResult] = useState(null); // { rarity, item?, isDupe?, points, kind?, collectionReward? }
  // `userData` only refreshes on a 30s poll (see AuthContext's no-live-
  // listener landmine) — without this, a chest card stays rendered (and
  // clickable) for up to 30s after it's already been opened and removed
  // server-side, and handleOpen never checked whether the chest was still
  // actually pending before re-rolling and re-granting another item. Track
  // locally-opened chest ids so the card disappears the instant it's
  // clicked, not whenever the next poll happens to land.
  const [openedIds, setOpenedIds] = useState(() => new Set());
  const [claimingDaily, setClaimingDaily] = useState(false);
  // The chest on stage, from the click until its prize is put away. `shaking`
  // is only for show: the prize is already being saved while it rattles.
  const [onStage, setOnStage] = useState(null); // that chest's rarity
  const [shaking, setShaking] = useState(false);

  useEffect(() => {
    getCachedCollection('unlockables')
      .then((items) =>
        setCatalogItems(items.filter((u) => u.type === 'avatar_accessory' || u.type === 'perk' || u.type === 'pet'))
      )
      .catch((err) => console.error('Error loading chest catalog:', err));
    getChestConfig()
      .then(setChestConfig)
      .catch((err) => console.error('Error loading chest config:', err));
  }, []);

  const pendingChests = (userData?.pendingChests || []).filter((c) => !openedIds.has(c.id));
  const ownedAccessoryIds = userData?.ownedAccessoryIds || [];
  const ownedPetIds = userData?.ownedPetIds || [];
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

  const handleOpen = async (chest) => {
    if (!currentUser?.uid || openedIds.has(chest.id)) return;
    setOpenedIds((prev) => new Set(prev).add(chest.id));
    setOpening(chest.id);
    try {
      const tierConfig = chestConfig.tiers.find((t) => t.id === chest.rarity) || chestConfig.tiers[chestConfig.tiers.length - 1];
      const basePoints = tierConfig?.points || 0;
      // isAccessoryActive excludes a seasonal item that's currently off —
      // either explicitly (an admin toggled it off) or automatically (its
      // seasonStart/seasonEnd window has passed) — from the drop pool. It
      // can still be WORN by anyone who already owns it, it just can't be
      // newly rolled while inactive.
      const pool = catalogItems.filter((a) => a.rarity === chest.rarity && isAccessoryActive(a));
      const userRef = doc(db, 'users', currentUser.uid);
      // Shared context for logChestAlertIfNeeded — only itemLabel/itemKind
      // differ per branch below.
      const alertCtx = {
        uid: currentUser.uid,
        studentName: `${userData?.firstName || ''} ${userData?.lastName || ''}`.trim(),
        course: userData?.course || '',
        section: userData?.section || '',
        rarity: chest.rarity,
      };

      // Everything below is folded into ONE updateDoc call per branch —
      // the chest's removal from pendingChests included — instead of
      // removing the chest as its own separate round trip up front. That
      // used to leave a real window where the chest was already gone
      // server-side but the actual item/perk/points grant was still a
      // separate write yet to happen: if that later write ever failed or
      // got interrupted (a network hiccup, the tab closing mid-sequence),
      // the chest vanished with nothing granted — exactly the "no item,
      // no chest" report this was built to rule out. A single updateDoc
      // call is atomic as one document write, so now it's all-or-nothing:
      // either the chest is gone AND the reward landed, or neither
      // happened and the chest is still sitting in pendingChests to retry.
      const payload = { pendingChests: arrayRemove(chest) };

      if (pool.length === 0) {
        // Nothing configured for this rarity yet — don't strand the chest,
        // just pay out its points with no item. countsTowardChest: false so
        // this payout can't re-trigger the chest threshold itself (see
        // pointsHelper.js's awardPoints for why).
        await updateDoc(userRef, payload);
        await awardPoints(currentUser.uid, basePoints, { countsTowardChest: false });
        logChestAlertIfNeeded(alertCtx);
        setResult({ rarity: chest.rarity, points: basePoints });
        return;
      }

      const picked = pickRandomItem(pool);

      if (picked.type === 'pet') {
        // A pet is a separate "show off" slot from the avatar itself — it
        // never layers onto the avatar circle the way an accessory does
        // (see StudentAvatar.jsx's petImageUrl handling). Ownership is a
        // plain membership list like ownedAccessoryIds, PLUS — as of Dec
        // 2026, mirroring accessoryCounts exactly — `petCounts`, so a dupe
        // pet pull is a real tradeable spare instead of just vanishing
        // (arrayUnion is still a no-op on ownedPetIds for a dupe, but
        // petCounts keeps incrementing regardless — same split as the
        // accessory branch below). See tradeMarket.js's header comment for
        // why pets and accessories are kept as two separate, non-mixing
        // duplicate economies rather than one shared pool.
        //
        // A pet CAN still be one of a collection's required pieces (Scott's
        // own call for Coquí: droppable as a pet, displayable as a pet, but
        // still counts toward completing Puerto Rico) — so a non-dupe pet
        // pull runs through checkCollectionCompletion exactly like a
        // non-dupe accessory pull does, just checked against ownedPetIds
        // instead of ownedAccessoryIds.
        const isDupePet = ownedPetIds.includes(picked.id);
        payload.ownedPetIds = arrayUnion(picked.id);
        payload[`petCounts.${picked.id}`] = increment(1);
        let collectionReward = null;
        if (!isDupePet) {
          const nextOwnedPetIds = [...ownedPetIds, picked.id];
          collectionReward = await checkCollectionCompletion(picked, ownedAccessoryIds, nextOwnedPetIds);
          if (collectionReward?.__rewardKind === 'accessory') {
            payload.ownedAccessoryIds = arrayUnion(collectionReward.id);
            payload[`accessoryCounts.${collectionReward.id}`] = increment(1);
          } else if (collectionReward?.__rewardKind === 'pet') {
            // The just-dropped pet itself already set payload.ownedPetIds
            // above — combine both ids into the SAME arrayUnion call so the
            // earlier one isn't clobbered by this reassignment.
            payload.ownedPetIds = arrayUnion(picked.id, collectionReward.id);
            payload[`petCounts.${collectionReward.id}`] = increment(1);
          } else if (collectionReward) {
            payload.ownedCollectionRewards = arrayUnion(collectionReward.id);
          }
          if (collectionReward) payload.passCards = increment(10);
        }
        await updateDoc(userRef, payload);
        await awardPoints(currentUser.uid, basePoints, { countsTowardChest: false });
        logChestAlertIfNeeded({ ...alertCtx, itemLabel: picked.label, itemKind: 'pet' });
        setResult({ rarity: chest.rarity, item: picked, kind: 'pet', isDupe: isDupePet, points: basePoints, collectionReward });
        return;
      }

      if (picked.type === 'perk' && picked.targetId === 'pass_card') {
        // Pass Card is the one perk kind that isn't a perkTokens entry — it's
        // a flat count (users.passCards, see src/utils/passCard.js), so a
        // chest pull increments it directly by the catalog item's own
        // passCardQty rather than pushing a token with nothing to track.
        const qty = Number(picked.passCardQty) || 1;
        payload.passCards = increment(qty);
        await updateDoc(userRef, payload);
        await awardPoints(currentUser.uid, basePoints, { countsTowardChest: false });
        logChestAlertIfNeeded({ ...alertCtx, itemLabel: picked.label, itemKind: 'pass_card' });
        setResult({ rarity: chest.rarity, item: picked, kind: 'pass_card', passCardQty: qty, points: basePoints });
        return;
      }

      if (picked.type === 'perk' && picked.targetId === 'time_boost') {
        // Same flat-counter shape as Pass Card above (users.timeBoosts, see
        // src/utils/timeBoost.js) — every boost is a fixed +30s with
        // nothing per-use to remember, so a plain increment is all this
        // needs rather than a perkTokens entry.
        const qty = Number(picked.timeBoostQty) || 1;
        payload.timeBoosts = increment(qty);
        await updateDoc(userRef, payload);
        await awardPoints(currentUser.uid, basePoints, { countsTowardChest: false });
        logChestAlertIfNeeded({ ...alertCtx, itemLabel: picked.label, itemKind: 'time_boost' });
        setResult({ rarity: chest.rarity, item: picked, kind: 'time_boost', timeBoostQty: qty, points: basePoints });
        return;
      }

      if (picked.type === 'perk') {
        // Perks stack — there's no "dupe" concept for a consumable token, a
        // second one is just another token to use later. Always a fresh
        // instance, snapshotting the catalog item's mechanic params at win
        // time so a later catalog edit never retroactively changes a token
        // a student already holds.
        //
        // tokenQty lets ONE chest pull grant several identical tokens at
        // once — e.g. a Legendary skip_segment pull granting 2 separate
        // skip-a-segment uses instead of 1, while an Epic pull still only
        // grants 1 (Scott's own tiering: "legendary gets 2, epic stays 1").
        // Defaults to 1 for every existing catalog doc that doesn't set it.
        const tokenQty = Number(picked.tokenQty) || 1;
        const newTokens = Array.from({ length: tokenQty }, () => ({
          id: makeTokenId(),
          kind: picked.targetId,
          wonAt: new Date().toISOString(),
          params: {
            tolerancePercent: picked.tolerancePercent,
            durationMinutes: picked.durationMinutes,
            multiplier: picked.multiplier,
            boostPercent: picked.boostPercent,
            // gate_reduction only — see perkRedemption.js's describeGateReduction
            // and Recuperacion.jsx for how these are read.
            reductionType: picked.reductionType,
            reductionAmount: picked.reductionAmount,
          },
        }));
        payload.perkTokens = arrayUnion(...newTokens);
        await updateDoc(userRef, payload);
        await awardPoints(currentUser.uid, basePoints, { countsTowardChest: false });
        logChestAlertIfNeeded({ ...alertCtx, itemLabel: picked.label, itemKind: 'perk' });
        setResult({ rarity: chest.rarity, item: picked, kind: 'perk', points: basePoints });
        return;
      }

      const isDupe = ownedAccessoryIds.includes(picked.id);

      // No more bonus points for a dupe pull — that compensated for a
      // duplicate being otherwise wasted, which stopped being true the
      // moment accessoryCounts/Trade Market shipped (a dupe is now real,
      // tradeable value on its own). Every accessory pull pays the tier's
      // own basePoints, dupe or not; see chests.js, dupeMultiplier removed
      // entirely rather than left as a dead config knob at 0.
      //
      // accessoryCounts tracks how many copies of each item a student has
      // ever won — separate from ownedAccessoryIds (a plain membership
      // list, left untouched for every existing unlock check) and only
      // consulted by the Trade Market (src/utils/tradeMarket.js): a "spare"
      // is anything beyond the first copy, tradeable because losing it
      // still leaves the student able to wear the item.
      // Surfaced in the reveal modal below when set — a student otherwise
      // had no way to know a pull just completed a set, since the grant
      // itself happens silently in the background.
      let collectionReward = null;
      if (isDupe) {
        payload[`accessoryCounts.${picked.id}`] = increment(1);
      } else {
        const nextOwnedIds = [...ownedAccessoryIds, picked.id];
        payload.ownedAccessoryIds = arrayUnion(picked.id);
        payload[`accessoryCounts.${picked.id}`] = increment(1);
        collectionReward = await checkCollectionCompletion(picked, nextOwnedIds, ownedPetIds);
        if (collectionReward?.__rewardKind === 'accessory') {
          // Granted exactly like any other accessory pull — wearable as a
          // normal corner-badge item, not locked to the background slot.
          // See chests.js's checkCollectionCompletion for why this reward
          // shape exists alongside the older background-only one.
          payload.ownedAccessoryIds = arrayUnion(picked.id, collectionReward.id);
          payload[`accessoryCounts.${collectionReward.id}`] = increment(1);
        } else if (collectionReward?.__rewardKind === 'pet') {
          // The accessory that completed the set is unrelated to
          // ownedPetIds, so this is a fresh grant, not a combine — see the
          // pet-branch's own version of this same reward check above for
          // why THAT one has to combine into a single arrayUnion call.
          payload.ownedPetIds = arrayUnion(collectionReward.id);
          payload[`petCounts.${collectionReward.id}`] = increment(1);
        } else if (collectionReward) {
          payload.ownedCollectionRewards = arrayUnion(collectionReward.id);
        }
        if (collectionReward) {
          // Flat starter bonus for completing ANY collection, on top of
          // whichever single reward item the set itself grants — Scott's own
          // call for now: "if they complete any collection, they just get 10
          // free passes," with per-collection admin control (a different
          // fixed quantity, or a guaranteed-rarity drop instead) deferred to
          // a later round.
          payload.passCards = increment(10);
        }
      }
      await updateDoc(userRef, payload);
      await awardPoints(currentUser.uid, basePoints, { countsTowardChest: false });
      logChestAlertIfNeeded({ ...alertCtx, itemLabel: picked.label, itemKind: 'accessory' });
      setResult({ rarity: chest.rarity, item: picked, isDupe, points: basePoints, collectionReward });
    } catch (error) {
      console.error('Error opening chest:', error);
    } finally {
      setOpening(null);
      // Pulls the real pendingChests (and every other field this just
      // wrote) so the stale 30s-poll copy doesn't un-hide this chest's
      // card later and invite a second real open on it.
      refreshUserData();
    }
  };

  const startOpening = (chest) => {
    if (opening) return;
    setOnStage(chest.rarity);
    setShaking(true);
    setTimeout(() => setShaking(false), window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : SHAKE_MS);
    handleOpen(chest);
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

        {pendingChests.length === 0 ? (
          <p className="text-slate-300 italic">
            No tienes cofres por abrir todavía — te faltan{' '}
            <span className="text-white font-black not-italic">{getPointsUntilNextChest(userData)}</span> puntos para
            el próximo. ¡Sigue ganando puntos!
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {pendingChests.map((chest) => {
              const style = styleForTier(chest.rarity);
              return (
                <button
                  key={chest.id}
                  type="button"
                  disabled={opening === chest.id}
                  onClick={() => startOpening(chest)}
                  className={`flex flex-col items-center gap-3 rounded-2xl p-5 border-2 bg-slate-950/85 hover:bg-slate-900 hover:-translate-y-1 transition-all disabled:opacity-50 overflow-hidden ${style.border}`}
                >
                  <Chest light={style.light} power={style.power} />
                  <span className="text-xs font-black uppercase tracking-widest">
                    {opening === chest.id ? 'Abriendo...' : tierLabel(chest.rarity)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {(shaking || opening || result) && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex flex-col items-center justify-center p-4 overflow-y-auto overflow-x-hidden"
          onClick={() => revealed && setResult(null)}
        >
          {revealed && <Rays light={stageLight.light} power={stageLight.power} />}
          <div className={`relative shrink-0 ${revealed ? 'mt-20 -mb-3' : 'chest-shaking'}`}>
            <Chest light={stageLight.light} power={stageLight.power} open={revealed} size={revealed ? 150 : 210} />
          </div>
          {!revealed && <p role="status" className="relative mt-6 text-sm font-black uppercase tracking-widest">Abriendo...</p>}
          {revealed && (
          <div
            className={`chest-prize relative bg-slate-800 border-2 ${stageLight.border} rounded-2xl p-6 sm:p-8 max-w-sm w-full text-center flex flex-col gap-4`}
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-xs font-black uppercase tracking-widest text-slate-400">
              Cofre {tierLabel(result.rarity)}
            </p>
            {result.kind === 'pass_card' ? (
              <>
                <span className="text-5xl block">🎫</span>
                <p className="text-xl font-black">+{result.passCardQty} Pases</p>
                <p className="text-sm text-slate-400">
                  Úsalos con el botón "Usar Pase" en una Ruta de Aprendizaje o en la práctica de una Recuperación.
                </p>
              </>
            ) : result.kind === 'time_boost' ? (
              <>
                <span className="text-5xl block">⏱️</span>
                <p className="text-xl font-black">+{result.timeBoostQty} Boost{result.timeBoostQty > 1 ? 's' : ''} de Tiempo</p>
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
                  {Number(result.item.tokenQty) > 1 && ` x${result.item.tokenQty}`}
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
            {result.collectionReward && (
              <div className="bg-amber-400/10 border border-amber-400/40 rounded-xl p-4 space-y-2">
                <p className="text-sm font-black uppercase tracking-widest text-amber-300">🎉 ¡Colección completa!</p>
                {result.collectionReward.imageUrl && (
                  <img
                    src={result.collectionReward.imageUrl}
                    alt={result.collectionReward.label}
                    className="w-16 h-16 object-contain mx-auto"
                  />
                )}
                <p className="text-sm text-white">
                  También ganaste: <span className="font-black">{result.collectionReward.label}</span>
                </p>
                <p className="text-sm text-purple-300 font-bold">🎫 +10 Pases</p>
                <Link to="/mi-pasaporte" className="text-xs underline text-amber-300">
                  Ver en Mi Pasaporte
                </Link>
              </div>
            )}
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
