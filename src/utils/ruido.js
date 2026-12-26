// The rules of the noise meter: what each moment of noise does to the cat.
// No browser and no React here, so they can be tested with invented noise.
export const STRIKES = 3;
// What the cat has to say about each strike, on the projector and on students' screens.
export const GLARES = ['', 'Strike 1 de 3. No está enojado. Está decepcionado.', 'Strike 2 de 3. Ya se lo está tomando personal.', 'Strike 3 de 3. Ponchados. El gato ya habló.'];
const WINDOW = 3; // seconds looked back on
const STARTS = 0.7; // this much of the window has to be loud before anything counts,
const KEEPS = 0.4; // and this much keeps it going, so a pause between words is no escape
const GLARE = 6; // seconds of staring after a strike
const EASE = 4; // seconds in each stage on the way back to sleep after that

export const fresh = () => ({ recent: [], sustained: false, heat: 0, since: Infinity, strikes: 0 });

// `hold`: seconds of noise that make a strike. `cooldown`: seconds after one when nothing counts.
export function tick(s, loud, seconds, { hold, cooldown }) {
  const since = s.since + seconds;
  if (since < cooldown) return { ...s, since };

  const recent = [...s.recent, [loud, seconds]];
  let total = recent.reduce((sum, [, t]) => sum + t, 0);
  while (total - recent[0][1] >= WINDOW) total -= recent.shift()[1];
  const noisy = recent.reduce((sum, [on, t]) => sum + (on ? t : 0), 0);
  const sustained = noisy / WINDOW >= (s.sustained ? KEEPS : STARTS);

  let { heat } = s;
  // The seconds it took to be sure were noise too.
  if (loud && sustained) heat = s.sustained ? heat + seconds : Math.max(heat + seconds, noisy);
  else if (!loud && !sustained) heat = Math.max(0, heat - seconds);
  if (heat < hold) return { ...s, since, recent, sustained, heat };
  return { ...fresh(), since: 0, strikes: Math.min(STRIKES, s.strikes + 1) };
}

// 0 asleep, 1 stirring, 2 one eye open, 3 calling a strike.
export function stageOf(s, { hold, cooldown }) {
  if (s.since < cooldown) return s.since < GLARE ? 3 : s.since < GLARE + EASE ? 2 : s.since < GLARE + 2 * EASE ? 1 : 0;
  return s.heat >= (hold * 2) / 3 ? 2 : s.heat >= hold / 3 ? 1 : 0;
}

// What the meter calls 0 and 1.
export const QUIET_DB = -58; // an empty classroom
export const LOUD_DB = -12; // everybody shouting

export const MIN_LIMIT = 0.15;
export const MAX_LIMIT = 0.95;
// The limit goes just above the noise of a class working the way the teacher likes it.
export function limitFrom(levels) {
  const sorted = [...levels].sort((a, b) => a - b);
  const usual = sorted[Math.floor(sorted.length * 0.9)] ?? 0;
  return Math.round(Math.min(MAX_LIMIT, Math.max(MIN_LIMIT, usual + 0.06)) * 100) / 100;
}

// The limit while music plays: the class gets the same room for noise as without it, on top of
// the music. `music` is the loudest the music got while the class was quiet; 0 is no music.
export function limitWithMusic(limit, music) {
  if (!music) return limit;
  const power = (level) => 10 ** ((QUIET_DB + level * (LOUD_DB - QUIET_DB)) / 10);
  const both = (10 * Math.log10(power(limit) + power(music)) - QUIET_DB) / (LOUD_DB - QUIET_DB);
  return Math.min(MAX_LIMIT, Math.max(both, music + 0.06));
}
export const TOO_LOUD = 0.75; // music that hides the class from the microphone

// What to check when the microphone doesn't work, by the hook's status.
export const PROBLEMS = {
  denied: 'El navegador no dio permiso para usar el micrófono. Tócalo en el candado, junto a la dirección, y vuelve a intentarlo.',
  none: 'No encontré un micrófono en esta computadora.',
  busy: 'Otro programa está usando el micrófono. Ciérralo y vuelve a intentarlo.',
  lost: 'Se perdió el micrófono. Revisa que esté conectado y vuelve a empezar.',
  error: 'No pude usar el micrófono. Vuelve a cargar la página e inténtalo otra vez.',
  muted: 'El micrófono está encendido, pero no se oye nada. Revisa que no esté en silencio.',
};
