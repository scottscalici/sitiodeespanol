// Shared "is this accessory currently obtainable" logic for seasonal
// unlockables (e.g. a Christmas tree, a Halloween pumpkin) — one
// implementation used by MisCofresPage.jsx's chest pool,
// AvatarBuilderPage.jsx's points-unlock list, and UnlockablesManager.jsx's
// own "ahora" indicator, so all three always agree.
//
// `active` is tri-state: `true` (forced on), `false` (forced off), or
// missing/undefined ("Automático" — follow `seasonStart`/`seasonEnd` if
// both are set, else just always on). A teacher overrides either
// direction for one year (end Halloween early, keep Christmas running a
// few extra days) by setting `active` explicitly in Unlockables Manager;
// switching it back to "Automático" there deletes the field entirely so
// next year's date window takes over again on its own, with nothing to
// remember to re-flip.
import { normalizeMD } from './monthDay';

// "MM-DD" of a given date (local calendar day) — matches how
// ThemeContext.jsx's temas start/end are authored and compared.
export const getTodayMD = (d = new Date()) => new Date(d).toLocaleDateString('en-CA').slice(5);

// Same MM-DD string-comparison approach as ThemeContext.jsx's
// resolveActiveTheme (same normalizeMD guard against an unpadded
// single-digit month/day — see monthDay.js), but also handles a window
// that wraps across New Year's (e.g. "12-01" to "01-06") — no tema has
// ever needed that, but a Christmas window spanning December into January
// is the common case here.
export const isInSeasonWindow = (seasonStart, seasonEnd, todayMD = getTodayMD()) => {
  if (!seasonStart || !seasonEnd) return true;
  const start = normalizeMD(seasonStart);
  const end = normalizeMD(seasonEnd);
  const today = normalizeMD(todayMD);
  if (start <= end) {
    return today >= start && today <= end;
  }
  return today >= start || today <= end;
};

export const isAccessoryActive = (item, todayMD = getTodayMD()) => {
  if (item.active === true) return true;
  // `activeWithMerge`: off on the live site, which doesn't know this field, and on as
  // soon as it has the code these items need. Switching one by hand clears it.
  if (item.active === false) return item.activeWithMerge === true;
  if (item.seasonStart && item.seasonEnd) {
    return isInSeasonWindow(item.seasonStart, item.seasonEnd, todayMD);
  }
  return true;
};
