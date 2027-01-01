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

const some = (url, count, speed, sizeRange, more) => ({ url, count, speed, sizeRange, ...more });
const SLOW = { fixedSpeed: true };

export const COPOS = {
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
