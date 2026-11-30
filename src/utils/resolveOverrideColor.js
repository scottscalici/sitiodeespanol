// `styles.cardOverrides[cardKey]` has two valid shapes: the original plain
// hex string every existing theme still uses, or (since the main+accent+
// intensity redesign) an object `{ main, accent, intensity? }`. Any card
// that reads `cardOverrides` directly — rather than through
// resolveCardTheme's already-resolved `style` object — needs to handle
// both, or an object value flows into a raw CSS-color context (e.g.
// Destacado.jsx's `getContrastTextClass(themeOverride)`) and throws, which
// (per this app's no-error-boundary landmine) blanks the whole page.
export const resolveOverrideMain = (override) =>
  (override && typeof override === 'object' ? override.main : override) || undefined;

export const resolveOverrideAccent = (override) =>
  (override && typeof override === 'object' ? override.accent : undefined) || undefined;
