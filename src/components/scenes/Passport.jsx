import { useEffect, useState } from 'react';
import StudentAvatar from '../StudentAvatar';

const PAGE_W = 390;
const PAGE_H = 560;

const STYLES = `
.pp-book { transform-style: preserve-3d; transition: transform .9s cubic-bezier(.4,.1,.2,1); }
.pp-sheet { position: absolute; top: 0; left: 50%; width: 50%; height: 100%; transform-origin: left center; transform-style: preserve-3d; transition: transform .9s cubic-bezier(.4,.1,.2,1); }
.pp-face { position: absolute; inset: 0; backface-visibility: hidden; -webkit-backface-visibility: hidden; overflow: hidden; }
.pp-paper { background-color: #fbf4e2; color: #3b2f22; }
.pp-land { animation: pp-land .5s cubic-bezier(.5,0,.8,.4) .75s both; }
.pp-thud { animation: pp-thud .3s ease-out 1.24s; }
.pp-ink { animation: pp-ink .7s ease-out 1.24s both; }
@keyframes pp-land { from { transform: rotate(-32deg) scale(3.4); opacity: 0; } 55% { opacity: 1; } to { transform: rotate(-12deg) scale(1); opacity: 1; } }
@keyframes pp-thud { 0%, 100% { transform: none; } 25% { transform: translate(3px, 5px); } 60% { transform: translate(-2px, -2px); } }
@keyframes pp-ink { from { transform: scale(.7); opacity: .55; } to { transform: scale(1.7); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .pp-book, .pp-sheet { transition: none; } .pp-land, .pp-thud, .pp-ink { animation: none; } .pp-land { transform: rotate(-12deg); } .pp-ink { opacity: 0; } }
`;

const INKS = ['#b4232f', '#1d4ed8', '#0f766e', '#7c2d8f', '#c2410c'];

// The dip of the page into the spine.
const Fold = ({ side }) => (
  <div aria-hidden="true" className="absolute inset-y-0 w-10 pointer-events-none" style={{ [side === 'left' ? 'right' : 'left']: 0, background: `linear-gradient(to ${side}, rgba(90,60,25,.32), rgba(90,60,25,0))` }} />
);

// The fine engraved lines printed on real passport paper.
const Engraving = ({ tint }) => (
  <svg aria-hidden="true" className="absolute inset-0 w-full h-full opacity-[.16]" viewBox="0 0 390 560" preserveAspectRatio="none" fill="none" stroke={tint}>
    {Array.from({ length: 15 }, (_, i) => <path key={i} d={`M-20 ${i * 42 - 20}C60 ${i * 42 - 62} 130 ${i * 42 + 26} 200 ${i * 42 - 16}S340 ${i * 42 - 60} 410 ${i * 42 - 10}`} />)}
    {Array.from({ length: 10 }, (_, i) => <ellipse key={i} cx="195" cy="280" rx="150" ry="50" transform={`rotate(${i * 18} 195 280)`} />)}
  </svg>
);

const Cover = () => (
  <div className="pp-face rounded-r-2xl flex flex-col items-center justify-between py-14 text-[#f2cf7a]" style={{ background: 'linear-gradient(100deg, #3f0d18 0%, #7a1a2c 9%, #6b1526 60%, #54101d 100%)', boxShadow: 'inset 0 0 0 2px rgba(242,207,122,.25)' }}>
    <p className="text-lg! font-black tracking-[.28em] uppercase">Sitio de Español</p>
    <svg viewBox="0 0 200 200" className="w-44 h-44" fill="none" stroke="#f2cf7a" strokeWidth="4" aria-hidden="true">
      <circle cx="100" cy="100" r="78" /><ellipse cx="100" cy="100" rx="36" ry="78" /><path d="M22 100H178M34 60H166M34 140H166" />
      <path fill="#f2cf7a" stroke="none" d="M100 52L111 87 146 87 118 108 128 143 100 122 72 143 82 108 54 87 89 87Z" />
    </svg>
    <p className="text-3xl! font-black tracking-[.2em] uppercase">Pasaporte</p>
  </div>
);

const clean = (text) => (text || '').normalize('NFD').replace(/[^A-Za-z ]/g, '').toUpperCase().trim().replace(/ +/g, '<');

const Identity = ({ student, stats }) => {
  const rows = [['Apellido', student.lastName], ['Nombre', student.firstName], ['Clase', student.section], ['Sellos', `${stats.stamps} de ${stats.total}`], ['Piezas', `${stats.pieces} de ${stats.allPieces}`]];
  return (
    <div className="pp-face pp-paper rounded-l-2xl p-6 flex flex-col text-left">
      <Engraving tint="#7a1a2c" />
      <Fold side="left" />
      <p className="relative text-xs! font-black uppercase tracking-[.25em] text-[#7a1a2c]">Pasaporte de viajero</p>
      <div className="relative flex gap-5 mt-5">
        <div className="shrink-0 rounded-lg border-2 border-[#7a1a2c]/40 bg-white p-2 h-fit"><StudentAvatar avatarConfig={student.avatarConfig} uid={student.uid} size={104} /></div>
        <dl className="space-y-2.5 min-w-0">
          {rows.filter(([, value]) => value).map(([name, value]) => (
            <div key={name}><dt className="text-[10px] font-bold uppercase tracking-widest text-[#8a7455]">{name}</dt><dd className="text-base font-black break-words leading-tight">{value}</dd></div>
          ))}
        </dl>
      </div>
      <p className="relative mt-auto! text-sm! leading-snug">Reúne las 5 piezas de una colección para ganar su sello y su recompensa. Las piezas salen de los cofres.</p>
      <p aria-hidden="true" className="relative mt-4! font-mono text-[13px]! leading-tight tracking-wider text-[#5b4a35] overflow-hidden whitespace-nowrap">
        {`P<SDE<${clean(student.lastName)}<<${clean(student.firstName)}`.padEnd(40, '<')}
      </p>
    </div>
  );
};

const Stamp = ({ collection, ink, landing }) => (
  <div className={landing ? 'pp-land' : ''} style={landing ? undefined : { transform: 'rotate(-12deg)' }}>
    <svg viewBox="0 0 200 200" className="w-40 h-40" style={{ color: ink }} role="img" aria-label={`Sello de ${collection.name}`}>
      <defs><path id={`pp-arc-${collection.slug}`} d="M30 100A70 70 0 0 1 170 100" /><path id={`pp-arc2-${collection.slug}`} d="M22 100A78 78 0 0 0 178 100" /></defs>
      {collection.category === 'holiday' ? (
        <path fill="none" stroke="currentColor" strokeWidth="6" strokeLinejoin="round" d={`${Array.from({ length: 32 }, (_, i) => { const r = i % 2 ? 86 : 97; const a = (i * Math.PI) / 16; return `${i ? 'L' : 'M'}${(100 + r * Math.cos(a)).toFixed(1)} ${(100 + r * Math.sin(a)).toFixed(1)}`; }).join('')}Z`} />
      ) : <circle cx="100" cy="100" r="94" fill="none" stroke="currentColor" strokeWidth="6" />}
      <circle cx="100" cy="100" r="54" fill="none" stroke="currentColor" strokeWidth="3" />
      <g fill="currentColor" fontWeight="900" textAnchor="middle" letterSpacing="3">
        <text fontSize="18"><textPath href={`#pp-arc-${collection.slug}`} startOffset="50%">{collection.name.toUpperCase()}</textPath></text>
        <text fontSize="16" dy="4"><textPath href={`#pp-arc2-${collection.slug}`} startOffset="50%">COMPLETO</textPath></text>
      </g>
      {collection.imageUrl && <image href={collection.imageUrl} x="62" y="62" width="76" height="76" />}
    </svg>
  </div>
);

const CollectionPage = ({ collection, side, ink, visible }) => {
  const missing = collection.totalCount - collection.ownedCount;
  const landing = visible && collection.rewardOwned;
  return (
    <div className={`pp-face pp-paper p-6 flex flex-col text-left ${side === 'left' ? 'rounded-l-2xl' : 'rounded-r-2xl'}`}>
      <Engraving tint={ink} />
      <Fold side={side} />
      <div className={`relative flex-1 flex flex-col ${landing ? 'pp-thud' : ''}`}>
        <p className="text-[11px]! font-bold uppercase tracking-[.25em] text-[#8a7455]">{collection.category === 'holiday' ? 'Festividad' : 'País'}</p>
        <h2 className="text-3xl! font-black! m-0! leading-tight!" style={{ color: ink }}>{collection.name}</h2>
        <ul className="grid grid-cols-3 gap-3 mt-4">
          {collection.pieces.map((piece) => (
            <li key={piece.id} className={`rounded-xl p-2 flex flex-col items-center gap-1 text-center border-2 ${piece.owned ? 'bg-white border-[#e2cfa6] shadow-sm' : 'border-dashed border-[#cdb88e] bg-[#f3e8cd]'}`}>
              {piece.imageUrl && <img src={piece.imageUrl} alt="" className={`w-14 h-14 object-contain ${piece.owned ? '' : 'grayscale brightness-0 opacity-15'}`} />}
              <span className={`text-[11px] font-bold leading-tight ${piece.owned ? '' : 'text-[#8a7455]'}`}>{piece.label}{!piece.owned && <span className="sr-only"> (te falta)</span>}</span>
            </li>
          ))}
        </ul>
        <div className="flex-1 flex items-center justify-center relative min-h-44">
          {collection.rewardOwned ? (
            <>
              {landing && <span aria-hidden="true" className="pp-ink absolute w-36 h-36 rounded-full border-8" style={{ borderColor: ink }} />}
              {(landing || !visible) && <Stamp collection={collection} ink={ink} landing={landing} />}
            </>
          ) : (
            <div className="w-36 h-36 rounded-full border-4 border-dashed border-[#cdb88e] flex items-center justify-center text-center text-xs font-bold text-[#8a7455] p-4">
              {!collection.hasReward ? 'Sello en camino' : missing > 0 ? `${missing === 1 ? 'Falta 1 pieza' : `Faltan ${missing} piezas`} para el sello` : 'Listo para el sello'}
            </div>
          )}
        </div>
        {collection.rewardLabel && <p className="text-center text-xs! font-bold text-[#8a7455]">Recompensa: {collection.rewardLabel}</p>}
      </div>
    </div>
  );
};

const BlankPage = () => <div className="pp-face pp-paper rounded-l-2xl flex items-center justify-center"><Engraving tint="#7a1a2c" /><p className="relative text-sm! font-bold text-[#8a7455]">Más destinos muy pronto</p></div>;

const useBookSize = () => {
  const measure = () => {
    const spread = window.innerWidth >= 880;
    return { spread, scale: Math.min(1, (window.innerWidth - 32) / (spread ? PAGE_W * 2 : PAGE_W), Math.max(0.62, (window.innerHeight - 236) / PAGE_H)) };
  };
  const [size, setSize] = useState(measure);
  useEffect(() => {
    const onResize = () => setSize(measure());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return size;
};

// The passport itself: a cover, the student's own page, then one page per
// collection. Two pages show side by side when there's room, one on a phone.
export default function Passport({ student, collections }) {
  const { spread, scale } = useBookSize();
  const [face, setFace] = useState(0); // 0 cover, 1 student, 2+ collections

  const faces = [<Cover key="cover" />, null, ...collections];
  if (faces.length % 2) faces.push('blank');
  const sheets = faces.length / 2;
  // In a spread, the left page (odd) decides what's open.
  const turned = Math.ceil(face / 2);
  const isVisible = (f) => (spread ? Math.ceil(f / 2) === turned : f === face);
  const last = faces.length - 1;
  const go = (to) => setFace(Math.max(0, Math.min(last, to)));
  const forward = () => go(spread ? (turned + 1) * 2 - 1 : face + 1);
  const back = () => go(spread ? Math.max(0, turned * 2 - 3) : face - 1);
  const atEnd = spread ? turned >= sheets : face >= last;

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight' && !atEnd) forward();
      if (e.key === 'ArrowLeft' && face > 0) back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const stats = {
    stamps: collections.filter((c) => c.rewardOwned).length,
    total: collections.length,
    pieces: collections.reduce((sum, c) => sum + c.ownedCount, 0),
    allPieces: collections.reduce((sum, c) => sum + c.totalCount, 0),
  };
  const renderFace = (f, side) => {
    if (f === 0) return <Cover />;
    if (f === 1) return <Identity student={student} stats={stats} />;
    if (faces[f] === 'blank') return <BlankPage />;
    return <CollectionPage collection={faces[f]} side={side} ink={INKS[(f - 2) % INKS.length]} visible={isVisible(f)} />;
  };

  // Which half of the open book is in view: centered when open flat, slid over
  // when it's closed or when only one page fits.
  const shift = spread ? (turned === 0 ? -25 : turned === sheets ? 25 : 0) : face % 2 ? 25 : -25;
  const arrow = 'w-12 h-12 rounded-full bg-[#7a1a2c] hover:bg-[#95233a] disabled:opacity-30 text-[#f2cf7a] text-2xl font-black shadow-lg transition-colors';

  return (
    <div className="flex flex-col items-center">
      <style>{STYLES}</style>
      <div className="relative mx-auto" style={{ width: (spread ? PAGE_W * 2 : PAGE_W) * scale, height: PAGE_H * scale, perspective: 2200 }}>
        <div style={{ position: 'absolute', top: 0, left: '50%', width: PAGE_W * 2, height: PAGE_H, marginLeft: -PAGE_W, transform: `scale(${scale})`, transformOrigin: 'top center', transformStyle: 'preserve-3d', clipPath: spread ? undefined : `inset(-40px ${PAGE_W / 2 - 8}px)` }}>
          <div className="pp-book relative w-full h-full" style={{ transform: `translateX(${shift}%)` }}>
            {Array.from({ length: sheets }, (_, i) => {
              const isTurned = i < turned;
              return (
                <div key={i} className="pp-sheet" style={{ transform: `translateZ(${isTurned ? i : sheets - i}px) rotateY(${isTurned ? -180 : 0}deg)` }}>
                  <div className="absolute inset-0" inert={!isVisible(i * 2)} style={{ backfaceVisibility: 'hidden' }}>{renderFace(i * 2, 'right')}</div>
                  <div className="absolute inset-0" inert={!isVisible(i * 2 + 1)} style={{ transform: 'rotateY(180deg)', backfaceVisibility: 'hidden' }}>{renderFace(i * 2 + 1, 'left')}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-5 mt-5">
        <button type="button" className={arrow} onClick={back} disabled={face === 0} aria-label="Página anterior">‹</button>
        <button type="button" onClick={() => go(face === 0 ? 1 : 0)} className="text-xs font-black uppercase tracking-widest text-[#f8e7c0] hover:text-white">
          {face === 0 ? 'Abrir pasaporte' : 'Cerrar'}
        </button>
        <button type="button" className={arrow} onClick={forward} disabled={atEnd} aria-label="Página siguiente">›</button>
      </div>
      <nav aria-label="Colecciones" className="flex flex-wrap justify-center gap-2 mt-5 max-w-3xl">
        {collections.map((c, i) => (
          <button
            key={c.slug}
            type="button"
            onClick={() => go(i + 2)}
            aria-current={isVisible(i + 2) ? 'page' : undefined}
            className={`text-xs font-bold px-3 py-1.5 rounded-full border transition-colors ${isVisible(i + 2) ? 'bg-[#f2cf7a] border-[#f2cf7a] text-[#3f0d18]' : 'bg-black/40 border-[#f2cf7a]/40 text-[#f8e7c0] hover:bg-black/60'}`}
          >
            {c.name} {c.rewardOwned ? '✓' : `${c.ownedCount}/${c.totalCount}`}
          </button>
        ))}
      </nav>
    </div>
  );
}
