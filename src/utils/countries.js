// Three colors that say each country at a glance, taken from its flag. Enough
// for a small nod on a record or a stamp, without drawing the flag itself.
const COLORS = {
  argentina: ['#6cace4', '#ffffff', '#6cace4'],
  bolivia: ['#d52b1e', '#f9e300', '#007934'],
  chile: ['#0039a6', '#ffffff', '#d52b1e'],
  colombia: ['#fcd116', '#003893', '#ce1126'],
  'costa rica': ['#002b7f', '#ffffff', '#ce1126'],
  cuba: ['#002a8f', '#ffffff', '#cf142b'],
  ecuador: ['#ffdd00', '#034ea2', '#ed1c24'],
  'el salvador': ['#0047ab', '#ffffff', '#0047ab'],
  espana: ['#aa151b', '#f1bf00', '#aa151b'],
  'estados unidos': ['#3c3b6e', '#ffffff', '#b22234'],
  guatemala: ['#4997d0', '#ffffff', '#4997d0'],
  'guinea ecuatorial': ['#3e9a00', '#ffffff', '#e32118'],
  honduras: ['#00bce4', '#ffffff', '#00bce4'],
  mexico: ['#006847', '#ffffff', '#ce1126'],
  nicaragua: ['#0067c6', '#ffffff', '#0067c6'],
  panama: ['#005293', '#ffffff', '#d21034'],
  paraguay: ['#d52b1e', '#ffffff', '#0038a8'],
  peru: ['#d91023', '#ffffff', '#d91023'],
  'puerto rico': ['#0050f0', '#ffffff', '#ed0000'],
  'republica dominicana': ['#002d62', '#ffffff', '#ce1126'],
  uruguay: ['#0038a8', '#ffffff', '#fcd116'],
  venezuela: ['#ffcc00', '#00247d', '#cf142b'],
};
const ALSO = { 'ee. uu.': 'estados unidos', 'ee.uu.': 'estados unidos', 'los andes': 'peru' };
const plain = (text) => (text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

// "🇪🇸 ESPAÑA / EE.UU." -> "España"; the first country named, written normally.
export const mainCountry = (place) => {
  const first = (place || '').replace(/[^\p{L}\p{M}.\s/'-]/gu, '').split('/')[0].trim();
  if (first !== first.toUpperCase() || /^EE/.test(first)) return first;
  return first.toLowerCase().replace(/(^|\s)(\p{L})/gu, (m, gap, letter) => gap + letter.toUpperCase());
};
// "🇪🇸 ESPAÑA / EE.UU." -> "espana", the key other lists of countries use.
export const countryKey = (place) => {
  const name = plain(mainCountry(place));
  return ALSO[name] || name;
};
export const countryColors = (place) => COLORS[countryKey(place)] || null;
