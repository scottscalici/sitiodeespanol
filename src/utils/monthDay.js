// Zero-pads a free-typed "MM-DD" string (e.g. "11-9" -> "11-09") so every
// comparison against it is a safe lexicographic one. Two places compare
// these strings directly (ThemeContext.jsx's resolveActiveTheme,
// unlockableSeason.js's isInSeasonWindow) — both read start/end dates
// straight from a plain text admin field (FormTemas.jsx / UnlockablesManager.jsx),
// with nothing enforcing the leading zero on a single-digit month or day.
// An unpadded value doesn't just shift a window's boundary by a day — it can
// make the whole window never match at all, or make it match dates far
// outside the intended range, since e.g. "11-30" sorts BEFORE "11-9" as
// plain strings ('3' < '9'). Confirmed live: a tema's end date stored as
// "11-9" instead of "11-09" made it active again on day 30 of that month.
export const normalizeMD = (md) => {
  if (typeof md !== 'string') return md;
  const [m, d] = md.split('-');
  if (!m || !d) return md;
  return `${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
};
