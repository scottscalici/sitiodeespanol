// Darkens a #rgb/#rrggbb hex color by `amount` (0-1 fraction of each channel
// to remove), for deriving a border/ring shade from a single theme-picked
// fill color instead of asking a teacher to pick two coordinated colors.
export const darkenHex = (hex, amount = 0.35) => {
  if (!hex) return hex;
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (full.length !== 6) return hex;
  const channel = (i) => {
    const value = parseInt(full.slice(i, i + 2), 16);
    if (Number.isNaN(value)) return '00';
    return Math.max(0, Math.round(value * (1 - amount))).toString(16).padStart(2, '0');
  };
  return `#${channel(0)}${channel(2)}${channel(4)}`;
};

// Black or white, whichever reads better on a color.
export const inkOn = (hex, dark = '#1c1917') => {
  const clean = (hex || '').replace('#', '');
  const full = clean.length === 3 ? [...clean].map((c) => c + c).join('') : clean;
  if (!/^[\da-f]{6}$/i.test(full)) return dark;
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(full.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.2 ? dark : '#ffffff';
};
