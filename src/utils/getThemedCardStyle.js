// Inline style for a "solid gradient CTA card" (Calentamiento, Evaluación,
// Lectura, and the Dashboard's inline conversación/video/música/vocabulario/
// tareas cards) when a seasonal theme overrides its color. Returns undefined
// when there's no override, so the component's own default Tailwind gradient
// classes show through untouched.
//
// Double-quoting the url() wrapper matters here: an SVG data URI (the theme-
// importer skill's bgTexture output, and now corner decorations/overlays)
// always uses single quotes for its own attributes — `url('${x}')` would
// terminate at the SVG's first internal quote, silently truncating the
// style and dropping the whole property (confirmed via React's inline-style
// assignment, not just a theoretical CSS-parsing concern).

const DEFAULT_INTENSITY = 0.4;

const clampIntensity = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : DEFAULT_INTENSITY;
};

// `main` dominates the card (~80%+) with `accent` only glowing in near the
// top-right corner, like a highlight — never the old even 2-stop diagonal
// (a 50/50 split). `intensity` (0 = subtle, 1 = bold) only controls how far
// that corner glow reaches: it's the percent of the radial gradient's own
// radius where `accent` finishes fading into `main`, so even at its
// boldest the glow stays a corner effect rather than a wash across the
// whole card. With no accent at all, this is just a flat `main` fill —
// still expressed as a (flat) gradient so it composes the same way with a
// texture layer below.
const buildGradient = (main, accent, intensity) => {
  if (!accent) return `linear-gradient(135deg, ${main}, ${main})`;
  const creepStop = 15 + clampIntensity(intensity) * 35; // 15%-50%
  return `radial-gradient(circle at 100% 0%, ${accent}, ${main} ${creepStop}%)`;
};

export const getThemedCardStyle = (main, accent, textureUrl, intensity) => {
  if (!main) return undefined;
  const gradient = buildGradient(main, accent, intensity);
  if (!textureUrl) return { background: gradient };
  return {
    backgroundImage: `url("${textureUrl}"), ${gradient}`,
    backgroundRepeat: 'no-repeat, no-repeat',
    backgroundPosition: 'bottom right 10px, 0 0',
    backgroundSize: '70px, auto',
    backgroundBlendMode: 'soft-light, normal',
  };
};
