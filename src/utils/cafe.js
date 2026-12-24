// The menu. Sizes are the glass's (top width, bottom width, height); `foam` is
// [color, thickness], and `handle: false` is served in a plain glass.
export const COFFEES = [
  { id: 'espresso', name: 'Espresso', served: 'un espresso', size: [56, 42, 52], color: '#2b1408', foam: ['#b9783a', 6] },
  { id: 'solo', name: 'Café solo', served: 'un café solo', size: [72, 58, 58], color: '#32180b' },
  { id: 'cortado', name: 'Cortado', served: 'un cortado', size: [62, 48, 82], color: '#7d4b26', foam: ['#ecd0a6', 11], handle: false },
  { id: 'leche', name: 'Café con leche', served: 'un café con leche', size: [98, 72, 84], color: '#bd8857', foam: ['#f1dcb9', 9] },
  { id: 'americano', name: 'Americano', served: 'un americano', size: [94, 76, 90], color: '#43210f' },
  { id: 'capuchino', name: 'Capuchino', served: 'un capuchino', size: [108, 66, 78], color: '#a86f40', foam: ['#fbf3e3', 24], cocoa: true },
];
export const coffeeById = (id) => COFFEES.find((c) => c.id === id);
// The one a conversation serves until the student orders another.
export const houseCoffee = (id = '') => COFFEES[[...id].reduce((sum, c) => sum + c.charCodeAt(0), 0) % COFFEES.length].id;

// Every topic of a conversation, as { key, text }.
export const topicsOf = (raw = {}) => [
  ...['1', '2', '3'].flatMap((level) => (raw.preguntas?.[level] || []).map((text, i) => ({ key: `n${level}-${i}`, level, text }))),
  ...(raw.preguntas_apoyo || []).map((qa, i) => ({ key: `a-${i}`, text: qa.pregunta })),
];
