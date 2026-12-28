import { seeded } from '../components/scenes/seeded';

export const SIDE = 4;
export const TABLA_SIZE = SIDE * SIDE;

export const FRAME = ['#b4234c', '#1f6f5c', '#24509a', '#c2571a']; // the cards' border colors

const range = [...Array(SIDE).keys()];
const LINES = {
  ...Object.fromEntries(range.map((r) => [`fila${r}`, range.map((c) => r * SIDE + c)])),
  ...Object.fromEntries(range.map((c) => [`columna${c}`, range.map((r) => r * SIDE + c)])),
  diagonal0: range.map((i) => i * SIDE + i),
  diagonal1: range.map((i) => i * SIDE + (SIDE - 1 - i)),
};

// The full rows, columns and diagonals of a tabla, as { name: [cells] }.
export const linesOf = (cells, hasBean) => Object.fromEntries(Object.entries(LINES).filter(([, line]) => line.every((i) => cells[i] && hasBean(cells[i].id))));

export const seedOf = (text) => [...text].reduce((hash, c) => (hash * 31 + c.charCodeAt(0)) >>> 0, 7);

// Deals the course's curiosidades, in class order, into tablas of 16. Each
// student gets their own arrangement, always the same one. A cell with no
// curiosidad yet is null.
export const dealTablas = (items, uid = '') => {
  const tablas = [];
  for (let start = 0; start < items.length; start += TABLA_SIZE) {
    const random = seeded(seedOf(`${uid}/${start}`));
    const slots = [...Array(TABLA_SIZE).keys()];
    for (let i = slots.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [slots[i], slots[j]] = [slots[j], slots[i]];
    }
    const cells = Array(TABLA_SIZE).fill(null);
    items.slice(start, start + TABLA_SIZE).forEach((item, i) => (cells[slots[i]] = item));
    tablas.push(cells);
  }
  return tablas;
};

// "Encanto 3 / Curiosidad 75 (Animales colombianos)" → "Animales colombianos"
export const shortTitle = (item) => {
  const title = item.title || item.titulo || 'Curiosidad';
  return title.match(/Curiosidad[^(]*\((.+)\)/)?.[1] || title.split(' / ')[0].split(': ')[0];
};
