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
  regreso: escena(() => import('./Regreso'), ['rgba(14,48,86,.95)', 'rgba(28,98,160,.92) 55%', 'rgba(36,124,120,.92)', 'rgba(247,197,43,.75)'], { tipo: 'banderines', colores: ['#f7c52b', '#d6303a', '#2f7fd0', '#2fa35a'] }),
  raza: escena(() => import('./PueblosDeAmerica'), ['rgba(70,20,36,.95)', 'rgba(150,50,40,.92) 55%', 'rgba(190,104,24,.92)', 'rgba(247,197,43,.7)'], { tipo: 'pompones' }),
  halloween: escena(() => import('./NocheDeMiedo'), ['rgba(18,8,34,.95)', 'rgba(70,24,98,.9) 55%', 'rgba(176,72,14,.9)', 'rgba(245,138,31,.7)'], { tipo: 'calabazas' }),
  muertos: escena(() => import('./DiaDeMuertos'), ['rgba(32,13,64,.95)', 'rgba(122,28,92,.9) 55%', 'rgba(196,88,22,.9)', 'rgba(255,194,74,.7)'], { tipo: 'papel', colores: ['#f58a1f', '#e5397f', '#8e44ad', '#1f9e8f', '#f2c230'] }),
  navidad: escena(() => import('./FiestasDeDiciembre'), ['rgba(112,16,28,.95)', 'rgba(150,28,36,.92) 45%', 'rgba(14,84,58,.93)', 'rgba(247,210,110,.75)'], { tipo: 'luces' }),
  independencia: escena(() => import('./Independencia'), ['rgba(16,32,80,.95)', 'rgba(82,42,120,.92) 55%', 'rgba(176,60,96,.92)', 'rgba(247,197,43,.7)'], { tipo: 'papel', colores: ['#18a0d8', '#ffffff', '#c8102e', '#0f7a4a', '#f7c52b'] }),
  gracias: { ...escena(() => import('./Gracias'), ['rgba(64,30,40,.95)', 'rgba(132,52,34,.92) 55%', 'rgba(178,98,36,.92)', 'rgba(255,217,143,.7)'], { tipo: 'hojas' }), conImagen: true },
  maleta: escena(() => import('./Maleta'), ['rgba(12,76,120,.95)', 'rgba(20,122,160,.92) 55%', 'rgba(208,92,56,.92)', 'rgba(255,255,255,.75)'], { tipo: 'banderines', colores: ['#ffd84d', '#ff7f5c', '#36c9b5', '#ffffff'] }),
  tomatazo: escena(() => import('./Tomatazo'), ['rgba(124,16,26,.95)', 'rgba(186,32,38,.93) 55%', 'rgba(200,84,32,.93)', 'rgba(255,255,255,.75)'], { tipo: 'banderines', colores: ['#d6252e', '#f7c52b', '#d6252e', '#ffffff'] }),
  memoria: escena(() => import('./Memoria'), ['rgba(26,44,84,.95)', 'rgba(52,76,122,.93) 55%', 'rgba(132,44,54,.93)', 'rgba(255,255,255,.6)'], { tipo: 'banderines', colores: ['#b8323a', '#ffffff', '#2c4a86'] }),
  cancha: escena(() => import('./Cancha'), ['rgba(10,26,58,.95)', 'rgba(24,72,128,.92) 55%', 'rgba(168,36,50,.92)', 'rgba(255,255,255,.65)'], { tipo: 'banderines', colores: ['#e63946', '#ffffff', '#2f7fd0', '#f7c52b'] }),
  selva: escena(() => import('./Selva'), ['rgba(10,58,44,.95)', 'rgba(28,104,70,.93) 55%', 'rgba(92,122,40,.93)', 'rgba(242,230,160,.65)'], { tipo: 'hojas', colores: ['#3a9a5c', '#7dbb4a', '#1f6b45', '#b5cf5a'] }),
  mar: escena(() => import('./BajoElMar'), ['rgba(8,58,100,.94)', 'rgba(14,104,148,.9) 55%', 'rgba(20,130,140,.9)', 'rgba(190,234,245,.7)'], { tipo: 'ninguno' }),
  nieve: escena(() => import('./DiaDeNieve'), ['rgba(20,58,104,.94)', 'rgba(40,104,156,.9) 55%', 'rgba(80,140,176,.92)', 'rgba(255,255,255,.75)'], { tipo: 'carambanos' }),
  leones: escena(() => import('./Leones'), ['rgba(6,18,32,.96)', 'rgba(8,62,104,.94) 55%', 'rgba(0,98,154,.94)', 'rgba(201,211,218,.75)'], { tipo: 'banderines', colores: ['#0a86cc', '#ffffff', '#15191f', '#b0b7bc'] }),
  partido: escena(() => import('./GranPartido'), ['rgba(10,22,52,.95)', 'rgba(22,62,118,.92) 55%', 'rgba(20,104,62,.92)', 'rgba(247,197,43,.7)'], { tipo: 'banderines', colores: ['#f7c52b', '#1f8a4b', '#ffffff', '#1c3f94'] }),
  medallas: escena(() => import('./Medallas'), ['rgba(16,48,104,.95)', 'rgba(28,92,164,.92) 55%', 'rgba(176,72,48,.92)', 'rgba(247,207,82,.75)'], { tipo: 'banderines', colores: ['#f7cf52', '#d6252e', '#2c5fc2', '#1f9e5f', '#ffffff'] }),
  tiburones: { ...escena(() => import('./Tiburones'), ['rgba(150,36,92,.94)', 'rgba(196,64,122,.92) 55%', 'rgba(132,52,122,.93)', 'rgba(255,255,255,.7)'], { tipo: 'corazones', colores: ['#ff6fa3', '#ffffff', '#e0407c', '#ffd1e0'] }), conImagen: true },
  // Only the sky: no strip, and the header stays the theme's own.
  calma: { Cielo: lazy(() => import('./Calma').then((m) => ({ default: m.Cielo }))), adorno: { tipo: 'ninguno' } },
  'fin-de-curso': escena(() => import('./FinDeCurso'), ['rgba(40,26,96,.94)', 'rgba(150,44,104,.9) 55%', 'rgba(206,88,40,.9)', 'rgba(255,224,150,.65)'], { tipo: 'banderines', colores: ['#ffd25a', '#ff7f5c', '#5ad1c4', '#fff4dc'] }),
};

export const sceneOf = (theme) => ESCENAS[theme?.styles?.scene] || null;

// The year being celebrated: the next one while it's still December.
export const newYear = (now = new Date()) => String(now.getFullYear() + (now.getMonth() > 5 ? 1 : 0));
