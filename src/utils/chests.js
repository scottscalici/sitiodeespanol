// Daily-points-driven chest awards. Every full 100 points a student earns
// on a single calendar day grants one chest (so a 350-point day earns 3,
// not 1) — each chest's tier is rolled at the moment it's earned, not when
// it's opened.
//
// Deliberately NOT built on `daily_points` (shown to students as "📅 Hoy" in
// StudentLearningPath.jsx) even though that field also resets daily now —
// it did NOT when this was first written (every writer just accumulated it
// forever, same as total_points; fixed afterward, see pointsHelper.js's own
// comment on awardPoints). Keeping a separate chestPoints/chestDayKey pair
// means the chest threshold stays decoupled from a field whose job is
// purely display — if daily_points' reset logic or purpose ever changes
// again, chests aren't along for the ride.
import { arrayUnion } from 'firebase/firestore';
import { getCachedDoc, getCachedCollection } from './firestoreCache';

// Duplicated from pointsHelper.js's own getTodayDateKey (not imported, to
// avoid a circular import — pointsHelper.js itself calls into this file).
// Same local-calendar-date logic, see pointsHelper.js for why not toISOString().
// Exported so other callers (the daily free chest below) share the exact
// same day-boundary definition rather than risking a second, subtly
// different one.
export const getTodayDateKey = (d = new Date()) => new Date(d).toLocaleDateString('en-CA');

export const CHEST_POINTS_THRESHOLD = 100;

// "Points until your next chest" — a student's own `chestPoints` keeps
// growing past 100 all day (see computeChestAward below, which never resets
// it to a remainder), so this is purely a DISPLAY derivation, computed fresh
// from whatever's on `userData` rather than a field written anywhere. A
// stale `chestDayKey` (yesterday's, or missing for a student who's never
// earned chest points yet) is treated as 0 points so far today — same
// day-boundary check computeChestAward itself does. Scott's own example:
// 5 points left, earns 20 → chestPoints lands on 115 → 15 rolls over toward
// the NEXT chest → this returns 85, not a confusing "-15" or a reset to 0.
export const getPointsUntilNextChest = (userData) => {
  const today = getTodayDateKey();
  const pointsToday = userData?.chestDayKey === today ? (userData?.chestPoints || 0) : 0;
  const remainder = pointsToday % CHEST_POINTS_THRESHOLD;
  return remainder === 0 ? CHEST_POINTS_THRESHOLD : CHEST_POINTS_THRESHOLD - remainder;
};

// Falls back to this if `config/chests` is missing entirely (not yet
// configured, or someone deleted it) — same "still works, just at a
// sensible default" posture as ThemeUnlockToggle's DEFAULT_CALMA_UNLOCK_POINTS.
// Order matters: rolled rarest-first (see rollChestTier below), so this
// array is sorted legendary → epic → mega → rare → common (matching the
// common game-rarity convention Common/Rare/Epic/Legendary, with Mega
// — not a standard rarity word — slotted in just below Epic). The LAST
// tier is the guaranteed fallback and doesn't need `ratePerStreakDay`/
// `cap` — it's just whatever's left once nothing rarer hit.
export const DEFAULT_CHEST_CONFIG = {
  tiers: [
    { id: 'legendary', label: 'Legendaria', ratePerStreakDay: 0.0005, cap: 0.05, points: 500 },
    { id: 'epic', label: 'Épico', ratePerStreakDay: 0.002, cap: 0.15, points: 300 },
    { id: 'mega', label: 'Mega', ratePerStreakDay: 0.01, cap: 0.3, points: 150 },
    { id: 'rare', label: 'Rara', ratePerStreakDay: 0.05, cap: 0.6, points: 60 },
    { id: 'common', label: 'Común', points: 20 },
  ],
};

// Admin-editable via UnlockablesManager.jsx's "Configuración de Cofres"
// section — a teacher can add/remove/reorder tiers (e.g. a future
// "legendary") with zero code changes, since every reader of this config
// (chest rolling here, the accessory-rarity dropdown, MisCofresPage's
// reveal UI) treats the tier list as fully dynamic, not a fixed enum.
export async function getChestConfig() {
  const stored = await getCachedDoc('config', 'chests');
  if (!stored?.tiers?.length) return DEFAULT_CHEST_CONFIG;
  return { tiers: stored.tiers };
}

// Cascades through `tiers` rarest-first: each tier's chance is
// `min(cap, streak × ratePerStreakDay)`, independently rolled (not a single
// cumulative draw) — the first one that hits wins. The LAST tier in the
// array is the guaranteed fallback if nothing rarer hit, so it's returned
// even with no chance fields of its own (a tier list of length 1 always
// just returns that one tier).
export function rollChestTier(tiers, streakCount) {
  const streak = Math.max(0, streakCount || 0);
  for (let i = 0; i < tiers.length - 1; i++) {
    const tier = tiers[i];
    const chance = Math.min(tier.cap ?? 1, streak * (tier.ratePerStreakDay || 0));
    if (Math.random() < chance) return tier.id;
  }
  return tiers[tiers.length - 1].id;
}

// `existingData` is the user doc as read just before this save (same `data`
// every one of this helper's 4 call sites already has in scope for
// weekKey/monthKey/bumpStreak). `pointsEarned` is the points this single
// save is awarding. `streakCount` should be the ALREADY-BUMPED streak (i.e.
// `bumpStreak(existingData).streak_count`), so a chest earned on the save
// that extends a streak rolls its odds against the new streak length, not
// the stale one. Returns an object meant to be spread/merged into the same
// payload every caller already builds for weekly/monthly/daily points —
// `pendingChests` is only present at all when at least one new chest was
// actually earned, since `arrayUnion()` with zero items isn't valid.
//
// Async (reads `config/chests`, cached) — every one of the 4 call sites is
// already inside an async function, so this just needs an `await` added at
// each one.
export async function computeChestAward(existingData = {}, pointsEarned, streakCount) {
  const today = getTodayDateKey();
  const priorToday = existingData.chestDayKey === today ? (existingData.chestPoints || 0) : 0;
  const newToday = priorToday + Math.max(0, pointsEarned || 0);

  const chestsBefore = Math.floor(priorToday / CHEST_POINTS_THRESHOLD);
  const chestsAfter = Math.floor(newToday / CHEST_POINTS_THRESHOLD);
  const chestsToGrant = chestsAfter - chestsBefore;

  const fields = { chestPoints: newToday, chestDayKey: today };
  if (chestsToGrant > 0) {
    const { tiers } = await getChestConfig();
    const newChests = Array.from({ length: chestsToGrant }, (_, i) => ({
      id: `chest_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 8)}`,
      rarity: rollChestTier(tiers, streakCount),
      earnedAt: new Date().toISOString(),
    }));
    fields.pendingChests = arrayUnion(...newChests);
  }
  return fields;
}

// A free daily login chest — Scott's own ask: a student can claim one
// chest per calendar day for free, entirely independent of the
// points-earned chest system above. Deliberately tracked on its own field
// (`dailyChestClaimKey`, parallel to `chestDayKey`) rather than touching
// `chestPoints`/`chestDayKey` at all, so claiming a daily chest never
// consumes or resets progress toward the next points-earned chest — his
// own worked example: claim the free daily chest, then earn 105 points,
// which still earns a SECOND (points-earned) chest at the usual 100-point
// threshold, leaving 95 more points needed for a third, exactly as if the
// daily chest had never happened. Rolled with the same `rollChestTier`
// odds (keyed off the student's current streak) as any other chest, for
// consistency — "free" means no points cost, not worse odds. Granted
// straight into the normal `pendingChests` array, so opening it reuses
// the exact same `handleOpen` flow (collection-completion checks, Trade
// Market eligibility, `chest_alerts` logging if it happens to roll
// Epic/Legendary) with nothing special-cased for it after this point.
export function isDailyChestClaimedToday(userData) {
  return userData?.dailyChestClaimKey === getTodayDateKey();
}

export function buildDailyChest(tiers, streakCount) {
  return {
    id: `chest_daily_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    rarity: rollChestTier(tiers, streakCount),
    earnedAt: new Date().toISOString(),
  };
}

// Pulled out to a plain top-level function (same pattern as
// ConectoresEngine.jsx's `shuffle`) rather than inlining `Math.random()`
// inside a component's event handler — the newer eslint-react-hooks
// "purity" rule flags a bare Math.random() call lexically inside a
// component function body, even one that's actually only ever reached from
// an onClick handler, not render itself.
//
// Weighted, not uniform — an item's chance is its own `weight` (default 1,
// so every item authored before this field existed keeps exactly the same
// odds it always had) divided by the pool's total weight. A seasonal item
// getting a temporary boost (e.g. the Santa hat during its window) is just
// an admin raising its `weight` number, no code change.
export function pickRandomItem(array) {
  const totalWeight = array.reduce((sum, item) => sum + (item.weight ?? 1), 0);
  let r = Math.random() * totalWeight;
  for (const item of array) {
    r -= item.weight ?? 1;
    if (r <= 0) return item;
  }
  return array[array.length - 1]; // floating-point fallback, should be unreachable
}

// Same "plain top-level function, not inline in a component" reasoning as
// pickRandomItem's own comment above — the impure-function purity rule flags
// Date.now()/Math.random() lexically inside a component body even when only
// ever reached from an event handler.
export function makeTokenId() {
  return `tok_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

// Given a just-granted avatar_accessory OR pet with a `collection` tag,
// checks whether the student now owns every piece tagged with that same
// `collection` value and, if so, returns the matching reward item (never
// written here — the caller decides what to do with it). Pure lookup, no
// Firestore writes, so it's safe to call speculatively on every cosmetic
// grant regardless of whether that item is part of a collection.
//
// A collection's pieces can be a MIX of avatar_accessory and pet type docs
// (e.g. Puerto Rico's Coquí piece is a `pet` so it can also be displayed as
// one, per Scott's own call: "if they receive this item from a drop, it is
// a pet... and still count as getting part of the collection done") — so
// ownership has to be checked against the right owned-ids list per piece,
// never just one array. `ownedPetIdsAfterGrant` defaults to `[]` for call
// sites that only ever grant accessories (Trade Market never trades pets),
// where it's effectively a no-op unless a collection happens to include a
// pet piece.
//
// Three reward shapes coexist: the original `collection_reward` type
// (background-only, granted into `ownedCollectionRewards` — Puerto Rico's
// flag), a plain `avatar_accessory` tagged `rewardForCollection` instead
// of `collection` (granted exactly like any other accessory pull, into
// `ownedAccessoryIds` — used by Navidad/Reyes Magos/Spain), and — Dec
// 2026, Scott's call — a `pet` tagged `rewardForCollection` the same way
// (granted into `ownedPetIds`/`petCounts` exactly like a chest-won pet,
// for a collection whose prize should BE a pet rather than a wearable).
// `__rewardKind` on the returned object tells the caller which grant path
// to use. A reward item's own doc never carries the `collection` tag its
// set's pieces share, so it's never mistaken for one of the pieces
// required to complete the set.
export async function checkCollectionCompletion(picked, ownedAccessoryIdsAfterGrant, ownedPetIdsAfterGrant = []) {
  if (!picked?.collection) return null;
  const allUnlockables = await getCachedCollection('unlockables');
  const pieces = allUnlockables.filter(
    (u) => (u.type === 'avatar_accessory' || u.type === 'pet') && u.collection === picked.collection
  );
  const allOwned = pieces.length > 0 && pieces.every((p) =>
    p.type === 'pet' ? ownedPetIdsAfterGrant.includes(p.id) : ownedAccessoryIdsAfterGrant.includes(p.id)
  );
  if (!allOwned) return null;
  const accessoryReward = allUnlockables.find(
    (u) => u.type === 'avatar_accessory' && u.rewardForCollection === picked.collection
  );
  if (accessoryReward) return { ...accessoryReward, __rewardKind: 'accessory' };
  const petReward = allUnlockables.find(
    (u) => u.type === 'pet' && u.rewardForCollection === picked.collection
  );
  if (petReward) return { ...petReward, __rewardKind: 'pet' };
  const backgroundReward = allUnlockables.find(
    (u) => u.type === 'collection_reward' && u.targetId === picked.collection
  );
  return backgroundReward ? { ...backgroundReward, __rewardKind: 'background' } : null;
}
