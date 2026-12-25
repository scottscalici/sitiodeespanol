// The carriage of the typewriter under the sheet: a ruler of words. The pointer is where the
// text is, the green stretch is the length asked for, and the bell rings on reaching it.
export default function Carro({ palabras, min, max }) {
  const end = max * 1.15;
  const x = (n) => 30 + (Math.min(n, end) / end) * 540;
  const step = max <= 200 ? 20 : max <= 400 ? 50 : 100;
  const inside = palabras >= min && palabras <= max;
  const text = palabras < min ? `Te faltan ${min - palabras} para el mínimo` : inside ? 'Tienes la extensión que se pide' : `Te pasaste por ${palabras - max}`;
  return (
    <div className="rounded-b-2xl bg-[#1f2a2e] px-4 pt-2 pb-3 text-white">
      <svg viewBox="0 0 640 58" aria-hidden="true" className="block w-full">
        <style>{`.carro { transition: transform .4s cubic-bezier(.3,1.3,.5,1); } .timbre { transform-origin: 612px 14px; animation: timbre .5s ease-in-out 3; } @keyframes timbre { 25% { transform: rotate(14deg); } 75% { transform: rotate(-14deg); } } @media (prefers-reduced-motion: reduce) { .carro { transition: none; } .timbre { animation: none; } }`}</style>
        <rect x="0" y="16" width="584" height="16" rx="8" fill="#0d1416" /><rect x="0" y="18" width="584" height="4" rx="2" fill="#3a4a50" />
        <rect x={x(min)} y="16" width={x(max) - x(min)} height="16" fill="#2f9e6e" />
        {Array.from({ length: Math.floor(end / step) + 1 }, (_, i) => i * step).map((n) => (
          <g key={n}><path d={`M${x(n)} 34v6`} stroke="#cbd5d1" strokeWidth="2" /><text x={x(n)} y="54" textAnchor="middle" fontSize="13" fill="#cbd5d1">{n}</text></g>
        ))}
        <g className="carro" style={{ transform: `translateX(${x(palabras) - 30}px)` }}><path d="M30 34L20 8h20Z" fill="#f3b33d" /></g>
        <g key={inside ? 'on' : 'off'} className={inside ? 'timbre' : ''}><path d="M598 28c4-4 4-8 4-13a10 10 0 0 1 20 0c0 5 0 9 4 13Z" fill={inside ? '#f3b33d' : '#5b6a70'} /><circle cx="612" cy="32" r="4" fill={inside ? '#f3b33d' : '#5b6a70'} /></g>
      </svg>
      <p className="m-0! mt-1! flex flex-wrap justify-between gap-x-4 text-left">
        <b className="tabular-nums">{palabras} {palabras === 1 ? 'palabra' : 'palabras'}</b>
        <span className="text-[#cbd5d1]">{text} ({min} a {max})</span>
      </p>
    </div>
  );
}
