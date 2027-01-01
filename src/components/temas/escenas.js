import { lazy } from 'react';

// Themes with a drawn scene of their own, by the `styles.scene` saved on the theme. The
// drawings download only on the days that need them. `header` is how the page's header sits
// on that sky.
const part = (name) => lazy(() => import('./AnoNuevo').then((m) => ({ default: m[name] })));

const ESCENAS = {
  'ano-nuevo': {
    Cielo: part('Cielo'),
    Banda: part('Plaza'),
    header: { background: 'linear-gradient(100deg, rgba(10,15,42,.9), rgba(24,32,92,.72) 55%, rgba(112,36,62,.78))', border: '1px solid rgba(245,196,81,.55)' },
  },
};

export const sceneOf = (theme) => ESCENAS[theme?.styles?.scene] || null;

// The year being celebrated: the next one while it's still December.
export const newYear = (now = new Date()) => String(now.getFullYear() + (now.getMonth() > 5 ? 1 : 0));
