import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';

// Every game drawing from the Pasapalabra clue bank. Each one stays hidden from
// students (tile and page) until its switch in Pasapalabra — Banco de Pistas is
// on; admins always see them all.
export const PASAPALABRA_GAMES = {
  silla_azul: { name: 'La Silla Azul', path: '/juegos/silla-azul', flag: 'sillaAzulVisible', blurb: 'Elige tu letra. Dos fallos y se acabó — ¿cuánto puedes aguantar?' },
  una_de_cuatro: { name: 'Una de Cuatro', path: '/juegos/una-de-cuatro', flag: 'unaDeCuatroVisible', blurb: 'Un tema, un minuto y cuatro opciones. ¿Cuántas aciertas?' },
  palabras_cruzadas: { name: 'Palabras Cruzadas', path: '/juegos/palabras-cruzadas', flag: 'palabrasCruzadasVisible', blurb: 'Las palabras están partidas en dos. Lee la pista y une las mitades.' },
  rosco: { name: 'El Rosco', path: '/juegos/rosco', flag: 'roscoVisible', blurb: 'Una pista por letra, de la A a la Z. Si no sabes, ¡pasapalabra!' },
};

// Everything in El Recreo with an on/off switch.
export const SWITCHED_GAMES = {
  ...PASAPALABRA_GAMES,
  misterio: { name: 'Palabra misteriosa', path: '/juegos/misterio', flag: 'misterioVisible' },
  colada: { name: 'La Letra Colada', path: '/juegos/colada', flag: 'coladaVisible' },
  comida_cultura: { name: 'Comida con Cultura', path: '/recreo/comida-cultura', flag: 'comidaCulturaVisible' },
  beisbol: { name: 'Béisbol', path: '/juegos/beisbol', flag: 'beisbolVisible' },
  penales: { name: 'Penales', path: '/juegos/penales', flag: 'penalesVisible' },
  ruleta: { name: 'La Ruleta', path: '/juegos/ruleta', flag: 'ruletaVisible' },
  chasqui: { name: 'El Chasqui', path: '/juegos/chasqui', flag: 'chasquiVisible' },
  hotel: { name: 'Hotel Cien Puertas', path: '/juegos/hotel', flag: 'hotelVisible' },
};

const REF = () => doc(db, 'config', 'pasapalabra');

export const fetchVisibility = async () => {
  const saved = (await getDoc(REF())).data() || {};
  return Object.fromEntries(Object.entries(SWITCHED_GAMES).map(([game, { flag }]) => [game, saved[flag] === true]));
};

export const setGameVisible = (game, visible) => setDoc(REF(), { [SWITCHED_GAMES[game].flag]: visible }, { merge: true });
