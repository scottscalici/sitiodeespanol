// What drifts slowly behind each scene (snow, petals, paper), drawn here so it looks the same
// on every computer. The same pieces float on La Tele before and after class.
const art = (box, body) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="${box}">${body}</svg>`)}`;

const nieve = art('0 0 40 40', `<g stroke="#fff" stroke-width="2.6" stroke-linecap="round" fill="none">${[0, 60, 120].map((a) => `<g transform="rotate(${a} 20 20)"><path d="M20 3v34M15 7l5 5 5-5M15 33l5-5 5 5"/></g>`).join('')}</g>`);
const bolita = art('0 0 20 20', '<circle cx="10" cy="10" r="6" fill="#fff" opacity=".9"/>');
const papel = (color, turn) => art('0 0 20 20', `<rect x="4" y="7" width="12" height="6" rx="1" fill="${color}" transform="rotate(${turn} 10 10)"/>`);
const serpentina = (color) => art('0 0 40 40', `<path d="M8 4c12 3 12 9 0 12s-12 9 0 12 14 7 6 11" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round"/>`);
const petalo = (color, edge, turn) => art('0 0 30 30', `<path transform="rotate(${turn} 15 15)" d="M15 3c8 5 9 16 0 24C6 19 7 8 15 3Z" fill="${color}"/><path transform="rotate(${turn} 15 15)" d="M15 8v14" stroke="${edge}" stroke-width="1.6"/>`);
const corazon = (color) => art('0 0 30 30', `<path d="M15 27C0 17 1 5 8 4c4-.5 6 2 7 4 1-2 3-4.500 7-4 7 1 8 13-7 23Z" fill="${color}"/>`);
const trebol = (color) => art('0 0 40 40', `<path d="M20 20c1 8 2 12 6 17" stroke="#145c33" stroke-width="3" fill="none"/>${[0, 120, 240].map((a) => `<path transform="rotate(${a} 20 20)" d="M20 20C8 16 7 5 13 4c4-.5 7 2 7 5 0-3 3-5.500 7-5 6 1 5 12-7 16Z" fill="${color}"/>`).join('')}`);
const vela = art('0 0 30 30', '<circle cx="15" cy="15" r="13" fill="#ffc35a" opacity=".2"/><path d="M15 5c5 6 6 9 6 12a6 6 0 0 1-12 0c0-3 1-6 6-12Z" fill="#ffb43c"/><path d="M15 13c2 3 3 4 3 6a3 3 0 0 1-6 0c0-2 1-3 3-6Z" fill="#fff0b8"/>');
const nube = art('0 0 64 40', '<path d="M14 34a10 10 0 0 1 1-20 14 14 0 0 1 27-3 12 12 0 0 1 8 23Z" fill="#fff" opacity=".85"/>');
const avion = (color) => art('0 0 40 40', `<path d="M37 5 3 19l11 5Z" fill="${color}"/><path d="M37 5 14 24l2 11 6-7 7 4Z" fill="${color}" opacity=".75"/>`);
const hoja = (color) => art('0 0 30 30', `<path d="M5 25C3 11 13 4 26 4c1 13-7 22-21 21Z" fill="${color}"/><path d="M5 25 20 10" stroke="#fff" stroke-opacity=".5" stroke-width="1.600"/>`);
const murcielago = art('0 0 64 40', '<path d="M32 14l3-7 3 6C46 8 56 8 62 16c-8 0-10 4-11 9-6-5-12-2-19 9-7-11-13-14-19-9-1-5-3-9-11-9C8 8 18 8 26 13l3-6Z" fill="#150a22"/>');
const fantasma = art('0 0 40 48', '<path d="M6 44V20a14 14 0 0 1 28 0v24l-5-5-4 5-5-5-5 5-4-5Z" fill="#fff" opacity=".85"/><circle cx="15" cy="20" r="2.600" fill="#2b0d4a"/><circle cx="25" cy="20" r="2.600" fill="#2b0d4a"/><ellipse cx="20" cy="27" rx="2.600" ry="3.600" fill="#2b0d4a"/>');
const pluma = (color, edge, turn) => art('0 0 40 40', `<g transform="rotate(${turn} 20 20)"><path d="M20 3c9 7 10 20 0 30-10-10-9-23 0-30Z" fill="${color}"/><path d="M20 8v30" stroke="${edge}" stroke-width="2"/></g>`);

const some = (url, count, speed, sizeRange, more) => ({ url, count, speed, sizeRange, ...more });
const SLOW = { fixedSpeed: true };

export const COPOS = {
  muertos: [some(petalo('#f58a1f', '#c45f0c', 30), 9, 0.45, [12, 24], SLOW), some(petalo('#ffc24a', '#d98a1c', 110), 8, 0.6, [10, 20], SLOW)],
  navidad: [some(nieve, 8, 0.5, [12, 22]), some(bolita, 16, 0.4, [5, 11])],
  halloween: [some(murcielago, 7, 1.1, [22, 40], { direction: 'left', ...SLOW }), some(fantasma, 3, 0.35, [26, 42], { direction: 'up', ...SLOW })],
  raza: [some(pluma('#1f9e8f', '#0c5a52', 25), 5, 0.35, [18, 32], SLOW), some(pluma('#e5397f', '#8f1f4c', 110), 5, 0.45, [18, 32], SLOW), some(pluma('#f7c52b', '#b8831c', 70), 4, 0.4, [18, 30], SLOW)],
  independencia: [some(papel('#18a0d8', 20), 5, 0.5, [12, 20]), some(papel('#ffffff', 70), 5, 0.6, [12, 20]), some(papel('#d6252e', 130), 5, 0.5, [12, 20]), some(papel('#1f9e5f', 40), 4, 0.55, [12, 20])],
  gracias: [some(hoja('#d9542c'), 7, 0.45, [16, 30], SLOW), some(hoja('#f0a93c'), 7, 0.55, [14, 26], SLOW)],
  maleta: [some(nube, 3, 0.15, [70, 120], { direction: 'right', ...SLOW }), some(avion('#ffffff'), 2, 0.5, [26, 40], { direction: 'right', ...SLOW })],
  tomatazo: [some(art('0 0 30 30', '<circle cx="15" cy="17" r="11" fill="#d6302a"/><path d="M15 7c-5-3-8 0-8 2 4-1 6 0 8 3 2-3 4-4 8-3 0-2-3-5-8-2Z" fill="#3f8a3a"/>'), 9, 0.9, [18, 32], SLOW)],
  memoria: [some(petalo('#d6403a', '#9c2424', 30), 7, 0.3, [10, 18], SLOW)],
  cancha: [some(papel('#e63946', 20), 5, 0.5, [10, 18]), some(papel('#ffffff', 80), 5, 0.6, [10, 18]), some(papel('#f7c52b', 130), 5, 0.5, [10, 18])],
  selva: [some(hoja('#7dbb4a'), 6, 0.4, [14, 26], SLOW), some(art('0 0 20 20', '<circle cx="10" cy="10" r="9" fill="#f2ff9a" opacity=".25"/><circle cx="10" cy="10" r="4" fill="#f6ffb8"/>'), 12, 0.25, [10, 20], { direction: 'up', ...SLOW })],
  mar: [some(art('0 0 30 30', '<circle cx="15" cy="15" r="12" fill="#fff" opacity=".15"/><circle cx="15" cy="15" r="12" fill="none" stroke="#fff" stroke-width="2" opacity=".7"/><path d="M8 11c1-3 3-5 6-5" stroke="#fff" stroke-width="2.500" fill="none" stroke-linecap="round"/>'), 18, 0.7, [10, 30], { direction: 'up', ...SLOW })],
  nieve: [some(nieve, 12, 0.8, [12, 26]), some(bolita, 26, 0.7, [5, 12])],
  leones: [some(papel('#5cc0f5', 20), 6, 0.5, [10, 18]), some(papel('#ffffff', 80), 6, 0.6, [10, 18]), some(papel('#b0b7bc', 130), 5, 0.5, [10, 18]), some(bolita, 12, 0.6, [4, 9])],
  partido: [some(papel('#f7c52b', 20), 6, 0.5, [10, 18]), some(papel('#ffffff', 80), 6, 0.6, [10, 18]), some(papel('#3fae6a', 130), 5, 0.5, [10, 18])],
  medallas: [some(papel('#f7cf52', 20), 6, 0.5, [10, 18]), some(papel('#d6252e', 80), 5, 0.6, [10, 18]), some(papel('#2c5fc2', 130), 5, 0.5, [10, 18])],
  tiburones: [some(corazon('#ffffff'), 6, 0.35, [12, 22], { direction: 'up', ...SLOW }), some(corazon('#e0407c'), 6, 0.45, [10, 20], { direction: 'up', ...SLOW })],
  regreso: [some(hoja('#e8742c'), 6, 0.45, [14, 26], SLOW), some(hoja('#f0a92c'), 6, 0.55, [14, 24], SLOW), some(avion('#ffffff'), 2, 0.6, [26, 38], { direction: 'right', ...SLOW })],
  invierno: [some(nieve, 9, 0.6, [12, 24]), some(bolita, 18, 0.5, [5, 11])],
  candelaria: [some(vela, 12, 0.35, [16, 34], { direction: 'up', ...SLOW })],
  carnaval: [some(papel('#f7d14a', 20), 6, 0.5, [12, 20]), some(papel('#36c9b5', 70), 6, 0.6, [12, 20]), some(papel('#ff6fae', 130), 6, 0.5, [12, 20]), some(serpentina('#ffb347'), 3, 0.3, [22, 36]), some(serpentina('#8fd0ff'), 3, 0.3, [22, 36])],
  amistad: [some(corazon('#e5395f'), 6, 0.4, [12, 26], { direction: 'up', ...SLOW }), some(corazon('#ff8fab'), 7, 0.55, [10, 22], { direction: 'up', ...SLOW })],
  'san-patricio': [some(trebol('#3fae5c'), 7, 0.35, [16, 30], SLOW), some(trebol('#8bd67f'), 7, 0.45, [12, 24], SLOW)],
  alfombra: [some(petalo('#f2c230', '#c98b12', 30), 6, 0.4, [12, 22], SLOW), some(petalo('#b04fc4', '#7a2f8c', 110), 6, 0.5, [12, 22], SLOW)],
  jacarandas: [some(petalo('#a98be8', '#7d5cc9', 20), 9, 0.5, [12, 24], SLOW), some(petalo('#c9b3f5', '#9a7ce0', 100), 9, 0.65, [10, 20], SLOW)],
  feria: [some(nube, 4, 0.16, [70, 130], { direction: 'right', ...SLOW })],
  libros: [some(petalo('#d8273c', '#8f1426', 30), 8, 0.4, [12, 24], SLOW), some(petalo('#f0687a', '#c23a50', 120), 6, 0.55, [10, 20], SLOW)],
  'cinco-mayo': [some(hoja('#3f9d57'), 7, 0.4, [14, 24], SLOW), some(papel('#f2c230', 40), 6, 0.5, [10, 18], SLOW), some(papel('#e5397f', 100), 6, 0.5, [10, 18], SLOW)],
  'fin-de-curso': [some(avion('#ffffff'), 3, 0.5, [26, 42], { direction: 'right', ...SLOW }), some(nube, 3, 0.15, [70, 120], { direction: 'right', ...SLOW })],
};
