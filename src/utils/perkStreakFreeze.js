// Shared by the same 4 point-award call sites as perkMultiplier.js (see that
// file's own comment). Called right after each site's own `bumpStreak(data)` —
// `bumpedFields` is exactly what that call returned. If it just reset the
// streak back to 1 (a real gap, not a brand-new streak starting from 0) and
// the student is holding an unredeemed streak_freeze token, this overrides it
// back to "continuing" instead and returns the exact token object to
// `arrayRemove` from `perkTokens` in that same write.
//
// Auto-insurance, not a manual "arm it" action — a student can't know in
// advance which day they'll miss, so the only point it can usefully apply is
// the moment the gap is first detected.
export const applyStreakFreeze = (data = {}, bumpedFields) => {
  const priorStreak = data.streak_count || 0;
  const wasReset = bumpedFields.streak_count === 1 && priorStreak > 1;
  if (!wasReset) return { streakFields: bumpedFields, tokenToRemove: null };

  const freezeToken = (data.perkTokens || []).find((t) => t.kind === 'streak_freeze');
  if (!freezeToken) return { streakFields: bumpedFields, tokenToRemove: null };

  return {
    streakFields: { streak_count: priorStreak + 1, last_active_date: bumpedFields.last_active_date },
    tokenToRemove: freezeToken,
  };
};
