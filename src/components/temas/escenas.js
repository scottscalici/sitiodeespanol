import { lazy } from 'react';

// Themes with a drawn scene of their own, by the `styles.scene` saved on the theme. Each has
// its own file, downloaded only on the days that need it: `Cielo` is what's behind the page
// and `Banda` the strip under the header, with something to play with (never points, never
// saved). `header` is how the page's header sits on that sky, and `adorno` what hangs along
// the top, here and on La Tele. What drifts in the air is in copos.js.
const escena = (load, header, adorno) => ({
  Cielo: lazy(() => load().then((m) => ({ default: m.Cielo }))),
  Banda: lazy(() => load().then((m) => ({ default: m.Banda }))),
  header: { background: `linear-gradient(100deg, ${header.slice(0, 3).join(', ')})`, border: `1px solid ${header[3]}` },
  adorno,
});

const ESCENAS = {
  'ano-nuevo': escena(() => import('./AnoNuevo'), ['rgba(10,15,42,.9)', 'rgba(24,32,92,.72) 55%', 'rgba(112,36,62,.78)', 'rgba(245,196,81,.55)'], { tipo: 'luces' }),
  invierno: escena(() => import('./Invierno'), ['rgba(13,44,84,.94)', 'rgba(28,86,140,.9) 55%', 'rgba(40,120,160,.9)', 'rgba(223,241,255,.7)'], { tipo: 'carambanos' }),
  candelaria: escena(() => import('./Candelaria'), ['rgba(31,24,66,.94)', 'rgba(94,40,58,.9) 55%', 'rgba(160,82,24,.9)', 'rgba(255,195,90,.6)'], { tipo: 'papel', colores: ['#f2b53c', '#fff3d6', '#e0702f', '#9fc5e8'] }),
  carnaval: escena(() => import('./Carnaval'), ['rgba(58,16,92,.94)', 'rgba(150,24,110,.9) 55%', 'rgba(190,76,20,.9)', 'rgba(247,209,74,.7)'], { tipo: 'banderines' }),
  amistad: escena(() => import('./Amistad'), ['rgba(122,20,58,.95)', 'rgba(176,36,84,.92) 55%', 'rgba(196,72,92,.92)', 'rgba(255,255,255,.6)'], { tipo: 'corazones' }),
  'san-patricio': escena(() => import('./SanPatricio'), ['rgba(8,56,34,.95)', 'rgba(16,94,56,.92) 55%', 'rgba(52,122,48,.92)', 'rgba(214,240,160,.6)'], { tipo: 'treboles' }),
  fallas: escena(() => import('./Fallas'), ['rgba(30,10,34,.93)', 'rgba(104,24,36,.86) 55%', 'rgba(176,70,16,.88)', 'rgba(255,183,64,.65)'], { tipo: 'banderines', colores: ['#f7b52b', '#d6252e', '#f4f0e4'] }),
  alfombra: escena(() => import('./Alfombra'), ['rgba(50,22,84,.95)', 'rgba(98,36,112,.92) 55%', 'rgba(150,84,20,.92)', 'rgba(242,194,48,.65)'], { tipo: 'papel', colores: ['#7a3fb0', '#f4ecff', '#a565cc', '#f2c230'] }),
  jacarandas: escena(() => import('./Jacarandas'), ['rgba(64,42,120,.94)', 'rgba(104,76,176,.92) 55%', 'rgba(152,82,150,.92)', 'rgba(255,255,255,.55)'], { tipo: 'papel', colores: ['#a98be8', '#ffffff', '#f2a7c8', '#8fd0c0'] }),
  feria: escena(() => import('./Feria'), ['rgba(128,14,30,.95)', 'rgba(184,28,40,.93) 55%', 'rgba(150,20,60,.93)', 'rgba(255,255,255,.7)'], { tipo: 'farolillos' }),
  libros: escena(() => import('./Libros'), ['rgba(64,14,28,.95)', 'rgba(132,24,44,.93) 55%', 'rgba(120,60,24,.93)', 'rgba(245,214,150,.65)'], { tipo: 'banderines', colores: ['#f2c230', '#c8102e', '#f2c230', '#c8102e'] }),
  'cinco-mayo': escena(() => import('./CincoDeMayo'), ['rgba(8,74,52,.95)', 'rgba(20,112,78,.92) 50%', 'rgba(162,28,48,.92)', 'rgba(255,255,255,.65)'], { tipo: 'papel' }),
  'fin-de-curso': escena(() => import('./FinDeCurso'), ['rgba(40,26,96,.94)', 'rgba(150,44,104,.9) 55%', 'rgba(206,88,40,.9)', 'rgba(255,224,150,.65)'], { tipo: 'banderines', colores: ['#ffd25a', '#ff7f5c', '#5ad1c4', '#fff4dc'] }),
};

export const sceneOf = (theme) => ESCENAS[theme?.styles?.scene] || null;

// The year being celebrated: the next one while it's still December.
export const newYear = (now = new Date()) => String(now.getFullYear() + (now.getMonth() > 5 ? 1 : 0));
