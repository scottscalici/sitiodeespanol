import VideoPicture from '../video/VideoPicture';

const INKS = [
  { paper: '#f3e3bd', ink: '#8c1c13', dark: '#2a1410' },
  { paper: '#0f3d4c', ink: '#ffcf56', dark: '#fdf3d6' },
  { paper: '#d9532c', ink: '#fff1cf', dark: '#2b0f0a' },
  { paper: '#1e1b3a', ink: '#ff8fa3', dark: '#f6ecff' },
  { paper: '#e9b83a', ink: '#5b1322', dark: '#26130a' },
  { paper: '#214a34', ink: '#f7d774', dark: '#f6f0dc' },
];
const hash = (text) => [...String(text)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);

// A film poster made from the video's own picture and title. Without a picture, the
// spotlight and the title are the poster.
export default function Poster({ film }) {
  const { paper, ink, dark } = INKS[hash(film.id) % INKS.length];
  const size = film.title.length > 46 ? 'text-[clamp(15px,2.5dvh,18px)]' : film.title.length > 22 ? 'text-[clamp(17px,3dvh,22px)]' : 'text-[clamp(21px,4dvh,30px)]';
  return (
    <span className="relative flex h-full w-full flex-col overflow-hidden text-left" style={{ background: paper }}>
      <span className="relative block h-[56%] shrink-0 overflow-hidden" style={{ background: `radial-gradient(circle at 50% 62%, ${ink}, ${paper} 68%)` }}>
        <VideoPicture pictures={film.pictures} className="absolute inset-0 h-full w-full object-cover">
          <svg viewBox="0 0 100 80" aria-hidden="true" className="absolute inset-0 h-full w-full">
            <g transform="translate(22 20)"><rect y="14" width="56" height="34" rx="3" fill={dark} /><path d="M0 14l54-9 1 8-54 9z" fill={dark} /><path d="M8 13l7 7M22 11l7 7M36 8l7 7" stroke={paper} strokeWidth="4" /></g>
          </svg>
        </VideoPicture>
      </span>
      <span className="flex min-h-0 flex-1 flex-col justify-between p-[6%]" style={{ borderTop: `4px solid ${ink}` }}>
        <span lang="es" className={`block leading-[1.05] font-black tracking-tight break-words hyphens-auto uppercase ${size}`} style={{ color: ink }}>{film.title}</span>
        <span className="block text-[13px] leading-tight font-bold" style={{ color: dark }}>{film.when}</span>
      </span>
    </span>
  );
}
