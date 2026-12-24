// One shape for every song. Older ones were saved another way: the player links
// in `video` / `spotify`, and the lyrics as { texto, respuestas } with numbered
// blanks ([[1]]) instead of the word in brackets. Everything that opens a song
// goes through here, so none of them shows up empty.

export const toArray = (value) => {
  if (Array.isArray(value)) return value;
  if (value === null || value === undefined || value === '') return [];
  if (typeof value === 'string') return value.split(',').map((v) => v.trim()).filter(Boolean);
  return [value];
};

export const getYouTubeId = (url) =>
  (typeof url === 'string' && url.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:embed\/|v\/|shorts\/|.*[?&]v=))([\w-]{11})/i)?.[1]) || null;
// Real track ids have 22 characters; a few old songs carry a made-up one.
export const getSpotifyId = (url) => (typeof url === 'string' && url.match(/track\/([a-zA-Z0-9]{22})(?![a-zA-Z0-9])/)?.[1]) || null;

const lyricsText = (letras) => {
  if (typeof letras === 'string') return letras;
  if (typeof letras?.texto !== 'string') return '';
  const answers = toArray(letras.respuestas);
  return letras.texto.replace(/(?:\d+\)\s*)?(?:_+\s*)?\[\[(\d+)\]\]_*|\[([^[\]]*)\]/g, (match, number, note) => {
    // Some also had the number typed in front, as in "25)_[[25]]".
    if (!number) return `(${note})`; // "[Coro]" is a label, not a blank
    const answer = String(answers[number - 1] ?? '').trim();
    const [, word, after] = answer.match(/^(.*?)([.,;:!?…]*)$/);
    return word ? `[${word}]${after}` : '____';
  });
};

// A picture's page on GitHub ("…/blob/…") is not the picture.
const pictureUrl = (url) => (typeof url === 'string' ? url.replace(/^https:\/\/github\.com\/([^/]+\/[^/]+)\/blob\//, 'https://raw.githubusercontent.com/$1/') : '');

export const normalizeSong = (data) => {
  const oldVideo = data.video?.type === 'youtube' && data.video.id ? `https://www.youtube.com/watch?v=${data.video.id}` : '';
  const oldTrack = getSpotifyId(data.spotify);
  return {
    ...data,
    course: toArray(data.course),
    imagen: pictureUrl(data.imagen),
    dias: toArray(data.dias).map(Number).filter((d) => !Number.isNaN(d)),
    youtube_url: data.youtube_url || oldVideo,
    spotify_url: data.spotify_url || (oldTrack ? `https://open.spotify.com/track/${oldTrack}` : ''),
    letras: lyricsText(data.letras),
    questions: Array.isArray(data.questions) ? data.questions : [],
  };
};

const PALETTES = [
  ['#c8402f', '#f2c14e'],
  ['#176d78', '#f4a259'],
  ['#3d348b', '#f7b801'],
  ['#24734a', '#f3e3b3'],
  ['#a83a66', '#f6d1c1'],
  ['#14213d', '#e76f51'],
  ['#8a3a12', '#8fd0c4'],
  ['#4a2545', '#ef9fa9'],
];
// The two colors of a song's record, always the same ones for the same song.
export const songColors = (song) => {
  const hash = [...`${song.titulo || ''}${song.artista || ''}`].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  return PALETTES[hash % PALETTES.length];
};
