// Each shelf's cloth and the gold drawing stamped on its covers.
const CLOTH = {
  musica: ['#7a2340', '#8f2d4a', '#66203a'],
  arte: ['#5a3270', '#6b3d84', '#4b2a60'],
  comida: ['#9a4a1c', '#ab5722', '#833d15'],
  fiestas: ['#a3283a', '#8e1f30', '#b43747'],
  deportes: ['#1f6242', '#28744f', '#185137'],
  lugares: ['#1f4f82', '#295f98', '#1a426e'],
  naturaleza: ['#3f6420', '#4c7528', '#34531a'],
  historia: ['#5b4326', '#6b5030', '#4b371f'],
  libros: ['#1d5a5c', '#266b6d', '#17494b'],
  vida: ['#3a3f7d', '#474d91', '#303469'],
  otras: ['#4a4a52', '#57575f', '#3d3d45'],
};
const STAMP = {
  musica: 'M18 36V13l18-4v22M18 36a5 4 0 11-10 0 5 4 0 0110 0zM36 31a5 4 0 11-10 0 5 4 0 0110 0zM18 20l18-4',
  arte: 'M24 7C13 7 6 15 6 24s8 17 17 17c4 0 4-3 3-5-1-3 1-5 4-5h5c4 0 7-3 7-8C42 13 34 7 24 7zM15 20h.1M22 14h.1M31 15h.1M14 29h.1',
  comida: 'M7 24h34c0 9-7 15-17 15S7 33 7 24zM12 42h24M17 18c-3-4 3-5 0-10M25 18c-3-4 3-5 0-10M33 18c-3-4 3-5 0-10',
  fiestas: 'M4 9h40M8 9v26l5-4 5 4 6-4 6 4 5-4 5 4V9M24 14l2 5 5 .4-4 3.300 1.200 5L24 25l-4.200 2.700 1.200-5-4-3.300 5-.4z',
  deportes: 'M24 7a17 17 0 100 34 17 17 0 000-34zM13 11c6 7 6 19 0 26M35 11c-6 7-6 19 0 26',
  lugares: 'M6 41h36M9 41V21h30v20M14 21a10 10 0 0120 0M24 11V6M20 41V31a4 4 0 018 0v10',
  naturaleza: 'M10 39C8 20 20 8 40 8c1 20-10 31-26 28M10 39c4-9 11-16 20-21',
  historia: 'M8 41h32M8 13L24 6l16 7zM12 17v20M20 17v20M28 17v20M36 17v20M9 37h30',
  libros: 'M39 7C23 8 13 18 11 37M39 7c1 13-7 22-24 21M9 42l2-5M22 16l3 7',
  vida: 'M17 20a6 6 0 100-12 6 6 0 000 12zM6 38c0-9 5-14 11-14s11 5 11 14M33 22a5 5 0 100-10 5 5 0 000 10zM31 26c7-1 11 4 11 12',
  otras: 'M24 7l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z',
  ib: 'M12 6h18l7 7v29H12zM30 6v7h7M18 21h13M18 27h13M18 33h8',
  clase: 'M6 40V14l18-7 18 7v26M6 40h36M18 40V28h12v12M14 20h.1M24 18h.1M34 20h.1',
};

const hash = (text) => [...text].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);

// A cloth-bound cover, front on. `ribbon`: this student has read it.
export default function Cover({ title, shelf, note, ribbon, big = false }) {
  const paper = shelf === 'ib';
  const cloth = CLOTH[shelf] || CLOTH.otras;
  const size = big ? 'text-2xl' : title.length > 44 ? 'text-sm' : title.length > 26 ? 'text-[15px]' : 'text-[17px]';
  return (
    <span
      className={`relative flex aspect-[3/4] w-full flex-col overflow-hidden rounded-r-md rounded-l-[3px] p-2 text-center ${paper ? 'text-stone-900' : 'text-[#fbe9b7]'}`}
      style={{ background: paper ? '#efe7d3' : cloth[hash(title) % cloth.length], boxShadow: 'inset 7px 0 6px -4px rgba(0,0,0,.45), inset 9px 0 0 -8px rgba(255,255,255,.35)' }}
    >
      <span className={`flex min-h-0 flex-1 flex-col items-center justify-between rounded-sm border py-2 pr-1 pl-2 ${paper ? 'border-stone-400' : 'border-[#e2bd62]/70'}`}>
        <svg viewBox="0 0 48 48" aria-hidden="true" className={big ? 'h-14 w-14' : 'h-8 w-8'} fill="none" stroke={paper ? '#7a2340' : '#e2bd62'} strokeWidth="2.600" strokeLinecap="round" strokeLinejoin="round">
          <path d={STAMP[shelf] || STAMP.otras} />
        </svg>
        <span lang="es" className={`w-full font-serif leading-tight font-bold break-words hyphens-auto ${size}`}>{title}</span>
        <span className={`leading-tight ${big ? 'text-base' : 'text-xs'} ${paper ? 'text-stone-700' : 'text-[#f3dc9f]'}`}>{note}</span>
      </span>
      {ribbon && (
        <svg viewBox="0 0 16 34" aria-hidden="true" className={`absolute top-0 right-3 drop-shadow ${big ? 'h-14' : 'h-9'}`}><path d="M0 0h16v34l-8-7-8 7z" fill="#e23d4b" /></svg>
      )}
    </span>
  );
}
