// La Ruleta, as pure functions. A round is { frase, dichas: [letters], bote: money of this round }.
export const LETRAS = [...'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'];
export const VOCALES = new Set('AEIOU');
export const PRECIO_VOCAL = 200;
export const PREMIO_MINIMO = 500;
export const FRASES_POR_PARTIDA = 3;
export const VIDAS = 4;
export const GAJOS = [
  { v: 200 }, { v: 450 }, { v: 300 }, { que: 'pierde', texto: 'PIERDE TURNO' }, { v: 600 }, { v: 250 }, { v: 1000 }, { v: 350 },
  { v: 500 }, { que: 'quiebra', texto: 'QUIEBRA' }, { v: 400 }, { v: 300 }, { v: 750 }, { v: 250 }, { v: 550 }, { v: 400 },
];
export const plain = (s) => [...s.normalize('NFC').toUpperCase()].map((c) => (c === 'Ñ' ? c : c.normalize('NFD')[0])).join('');
const isLetter = (c) => /[A-ZÑ]/.test(c);
// How many times a letter is in the phrase.
export const count = (frase, letra) => [...plain(frase)].filter((c) => c === letra).length;
// Each word as [{ c, shown }]: accents show with their letter, signs show from the start.
export const board = (frase, dichas) =>
  frase.toUpperCase().split(' ').map((w) => [...w].map((c) => ({ c, letter: isLetter(plain(c)), shown: !isLetter(plain(c)) || dichas.includes(plain(c)) })));
export const isComplete = (frase, dichas) => board(frase, dichas).flat().every((x) => x.shown);
export const consonantsLeft = (frase, dichas) => [...plain(frase)].some((c) => isLetter(c) && !VOCALES.has(c) && !dichas.includes(c));
// Typed without a tilde on the ñ it still counts: the point is the phrase.
const words = (s) => plain(s).replace(/Ñ/g, 'N').replace(/[^A-ZÑ ]/g, ' ').replace(/\s+/g, ' ').trim();
export const isSolved = (frase, answer) => words(frase) === words(answer);
export const prize = (bote) => Math.max(bote, PREMIO_MINIMO);

// Where the wheel has to stop so that wedge i is on top, a few turns further on.
export const turnTo = (turn, i, wobble) => {
  const step = 360 / GAJOS.length;
  const target = (((-i * step + wobble * step * 0.35) % 360) + 360) % 360;
  return turn - (((turn % 360) + 360) % 360) + 360 * 5 + target;
};
