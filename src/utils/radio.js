import { countryKey } from './countries';

const CAPITALS = {
  argentina: 'Buenos Aires', bolivia: 'La Paz', chile: 'Santiago', colombia: 'Bogotá', 'costa rica': 'San José', cuba: 'La Habana',
  ecuador: 'Quito', 'el salvador': 'San Salvador', espana: 'Madrid', 'estados unidos': 'Miami', guatemala: 'Guatemala',
  'guinea ecuatorial': 'Malabo', honduras: 'Tegucigalpa', mexico: 'México', nicaragua: 'Managua', panama: 'Panamá', paraguay: 'Asunción',
  peru: 'Lima', 'puerto rico': 'San Juan', 'republica dominicana': 'Santo Domingo', uruguay: 'Montevideo', venezuela: 'Caracas',
};
const COUNTRIES = Object.keys(CAPITALS);

// The station a clip comes from, and where it sits on the dial (0 to 1).
export const stationOf = (clip) => {
  const key = countryKey(clip?.pais);
  const at = COUNTRIES.indexOf(key);
  return { name: `Radio ${CAPITALS[key] || 'Mundo'}`, spot: at < 0 ? 0.68 : 0.6 + (at / COUNTRIES.length) * 0.16 };
};

// What a student has done of a clip: `mine` is progress.radio[id], as
// { contestadas: [question numbers, from 0], escuchada }. A clip without questions
// is tuned in once it has been heard to the end.
export const tuning = (clip, mine) => {
  const total = clip?.questions?.length || 0;
  const answered = (mine?.contestadas || []).filter((i) => i < total).length;
  return { total, answered, share: total ? answered / total : mine?.escuchada ? 1 : 0 };
};
