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
const getTodayDateKey = (d = new Date()) => new Date(d).toLocaleDateString('en-CA');

export const CHEST_POINTS_THRESHOLD = 100;

// Falls back to this if `config/chests` is missing entirely (not yet
// configured, or someone deleted it) — same "still works, just at a
// sensible default" posture as ThemeUnlockToggle's DEFAULT_CALMA_UNLOCK_POINTS.
// Order matters: rolled rarest-first (see rollChestTier below), so this
// array is sorted legendary → epic → mega → rare → common (matching the
// common game-rarity convention Common/Rare/Epic/Legendary, with Mega
// — not a standard rarity word — slotted in just below Epic). The LAST
// tier is the guaranteed fallback and doesn't need its own `chance` — it's
// just whatever's left once nothing rarer hit.
//
// `chance` is a FLAT probability, the same for every student on every
// pull — a brand-new student's very first chest has exactly the same odds
// at a legendary as a 60-day-streak veteran's. This used to scale with
// streak length (`ratePerStreakDay` × days, capped at what `chance` is
// now), on the idea that a longer streak should buy better odds — removed
// per Scott's explicit call once points stopped coming from chests at all
// (items are the only reward now, so there's no reason newer/shorter-streak
// students should pull worse odds than anyone else).
export const DEFAULT_CHEST_CONFIG = {
  tiers: [
    { id: 'legendary', label: 'Legendaria', chance: 0.05, points: 500 },
    { id: 'epic', label: 'Épico', chance: 0.15, points: 300 },
    { id: 'mega', label: 'Mega', chance: 0.3, points: 150 },
    { id: 'rare', label: 'Rara', chance: 0.6, points: 60 },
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

// Cascades through `tiers` rarest-first: each tier's chance is its own flat
// `chance` (same for everyone, no streak factored in — see
// DEFAULT_CHEST_CONFIG's comment above), independently rolled (not a single
// cumulative draw) — the first one that hits wins. The LAST tier in the
// array is the guaranteed fallback if nothing rarer hit, so it's returned
// even with no `chance` of its own (a tier list of length 1 always just
// returns that one tier).
export function rollChestTier(tiers) {
  for (let i = 0; i < tiers.length - 1; i++) {
    if (Math.random() < (tiers[i].chance ?? 0)) return tiers[i].id;
  }
  return tiers[tiers.length - 1].id;
}

// `existingData` is the user doc as read just before this save (same `data`
// every one of this helper's 4 call sites already has in scope for
// weekKey/monthKey/bumpStreak). `pointsEarned` is the points this single
// save is awarding. Returns an object meant to be spread/merged into the
// same payload every caller already builds for weekly/monthly/daily points
// — `pendingChests` is only present at all when at least one new chest was
// actually earned, since `arrayUnion()` with zero items isn't valid.
//
// No longer takes a streak argument — chest rarity odds are flat now (see
// rollChestTier), so a caller's own bumped streak count plays no role here.
//
// Async (reads `config/chests`, cached) — every one of the 4 call sites is
// already inside an async function, so this just needs an `await` added at
// each one.
export async function computeChestAward(existingData = {}, pointsEarned) {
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
      rarity: rollChestTier(tiers),
      earnedAt: new Date().toISOString(),
    }));
    fields.pendingChests = arrayUnion(...newChests);
  }
  return fields;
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

// Given a just-granted avatar_accessory with a `collection` tag, checks
// whether the student now owns every piece tagged with that same
// `collection` value and, if so, returns the matching `collection_reward`
// item (never written here — the caller decides what to do with it). Pure
// lookup, no Firestore writes, so it's safe to call speculatively on every
// cosmetic grant regardless of whether that item is part of a collection.
// Same "plain top-level function, not inline in a component" reasoning as
// pickRandomItem's own comment above — the impure-function purity rule flags
// Date.now()/Math.random() lexically inside a component body even when only
// ever reached from an event handler.
export function makeTokenId() {
  return `tok_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function checkCollectionCompletion(picked, ownedAccessoryIdsAfterGrant) {
  if (!picked?.collection) return null;
  const allUnlockables = await getCachedCollection('unlockables');
  const pieces = allUnlockables.filter(
    (u) => u.type === 'avatar_accessory' && u.collection === picked.collection
  );
  const allOwned = pieces.length > 0 && pieces.every((p) => ownedAccessoryIdsAfterGrant.includes(p.id));
  if (!allOwned) return null;
  return allUnlockables.find((u) => u.type === 'collection_reward' && u.targetId === picked.collection) || null;
}
