import { deleteField } from 'firebase/firestore';

// Shared by every point-award call site (awardPoints() plus the 3 engines that
// bypass it with their own inline writes — see pointsHelper.js's own comment on
// awardPoints for why there are 4, not 1). Doubling (or whatever multiplier is
// active) has to happen here, before ANY of total/weekly/monthly/daily points or
// the chest counter are computed, so it's a genuine multiplier on everything
// downstream rather than a display trick on just one number.
//
// `data` is the user doc already in scope at each call site (same `data` passed
// to bumpStreak/computeChestAward). Returns the points to actually award, plus
// `clearMultiplier` — true once `expiresAt` has passed, so the caller can merge
// `{ activeMultiplier: deleteField() }` into the same write it's already doing,
// rather than leaving a stale expired object sitting on the user doc forever.
export const applyActiveMultiplier = (data = {}, rawPoints) => {
  const active = data.activeMultiplier;
  if (!active?.expiresAt) return { points: rawPoints, clearMultiplier: false };

  const stillActive = new Date(active.expiresAt).getTime() > Date.now();
  if (!stillActive) return { points: rawPoints, clearMultiplier: true };

  return { points: rawPoints * (active.multiplier || 1), clearMultiplier: false };
};

// Activating a new double-points token always just (re)sets a fresh window —
// never stacks into a higher multiplier and never extends past its own
// duration, even if one is already running. Matches Scott's explicit call:
// students can use two back to back, but it's never 4x.
export const buildMultiplierGrant = (multiplier, durationMinutes) => ({
  multiplier,
  expiresAt: new Date(Date.now() + durationMinutes * 60000).toISOString(),
});

export const multiplierFieldUpdate = (clearMultiplier) =>
  clearMultiplier ? { activeMultiplier: deleteField() } : {};
