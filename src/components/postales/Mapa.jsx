import { useEffect, useRef, useState } from 'react';
import mapa from '../../data/mapaPostales.json';
import { byCountry } from '../../utils/postales';
import { COUNTRIES } from '../../utils/lecturas';

const CODES = Object.keys(COUNTRIES).filter((code) => code !== 'XX');
const INK = { brick: '#bf4f38', gold: '#e2a72a', teal: '#23877d', blue: '#3d5a98', plum: '#8a4579' };
// No two neighbors share a color.
const COLOR = {
  US: INK.blue, MX: INK.teal, GT: INK.gold, SV: INK.plum, HN: INK.brick, NI: INK.blue, CR: INK.gold, PA: INK.teal, CU: INK.brick, DO: INK.gold, PR: INK.plum,
  CO: INK.gold, VE: INK.brick, EC: INK.plum, PE: INK.teal, BO: INK.gold, CL: INK.brick, AR: INK.blue, PY: INK.plum, UY: INK.gold, ES: INK.brick, GQ: INK.teal,
};
// The close-ups, over open sea: Central America and the Caribbean, Spain, Equatorial Guinea.
const INSETS = [['centro', 14, 566, 366, 252], ['espana', 664, 242, 222, 170], ['guinea', 754, 430, 132, 132]];
const STYLES = '.mapa-pais { transition: fill 1.2s ease-out .25s; } @media (prefers-reduced-motion: reduce) { .mapa-pais { transition: none; } }';

const Lands = ({ part, painted, picked, onPick }) => (
  <>
    <path d={mapa[part].rest} fill="#d9cdb0" />
    {Object.entries(mapa[part].paths).map(([code, d]) => (
      <path
        key={code}
        d={d}
        className="mapa-pais cursor-pointer"
        onClick={() => onPick(code)}
        fill={painted.has(code) ? COLOR[code] : '#fbf6e8'}
        stroke={picked === code ? '#1c1917' : '#8d8267'}
        strokeWidth={picked === code ? 3 : 1}
        strokeLinejoin="round"
      />
    ))}
  </>
);

// The Spanish-speaking world on a paper map. Reading a postcard paints its country, and the
// paint only goes on once the map is on the screen, so the student sees it happen.
// The drawing is decoration: the list of countries under it does the same and more.
export default function Mapa({ had, done, renderCard }) {
  const [picked, setPicked] = useState(null);
  const paper = useRef(null);
  const cards = useRef(null);
  const countries = byCountry(had, done);
  const read = CODES.filter((code) => countries[code]?.read);
  const [visible, setVisible] = useState(false);
  const [painted, setPainted] = useState(() => new Set(read));
  const waiting = read.filter((code) => !painted.has(code)).join();

  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.4 });
    watcher.observe(paper.current);
    return () => watcher.disconnect();
  }, []);
  useEffect(() => {
    if (!visible || !waiting) return undefined;
    const timer = setTimeout(() => setPainted((old) => new Set([...old, ...waiting.split(',')])), 350);
    return () => clearTimeout(timer);
  }, [visible, waiting]);

  // On a phone the cards open far below the country that was tapped.
  useEffect(() => {
    if (picked) cards.current?.scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [picked]);

  const pick = (code) => setPicked(code === picked ? null : code);
  const chosen = picked && (countries[picked]?.all || []);

  return (
    <>
      <style>{STYLES}</style>
      <div className="grid gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:items-start">
        <svg ref={paper} viewBox="0 0 900 1000" aria-hidden="true" className="block h-auto w-full rounded-sm bg-[#b7d2dd] shadow-xl ring-8 ring-[#fdfbf5]">
          <Lands part="america" painted={painted} picked={picked} onPick={pick} />
          {INSETS.map(([part, x, y, w, h]) => (
            <g key={part}>
              <rect x={x} y={y} width={w} height={h} fill="#a5c6d3" />
              <Lands part={part} painted={painted} picked={picked} onPick={pick} />
              <rect x={x} y={y} width={w} height={h} fill="none" stroke="#fdfbf5" strokeWidth="5" />
            </g>
          ))}
        </svg>
        <ul className="grid list-none grid-cols-2 gap-x-4 gap-y-1 p-0 m-0">
          {CODES.map((code) => {
            const { all = [], read: count = 0 } = countries[code] || {};
            return (
              <li key={code}>
                <button
                  type="button"
                  disabled={!all.length}
                  aria-pressed={picked === code}
                  onClick={() => pick(code)}
                  className="flex min-h-11 w-full items-center gap-2.5 rounded-md px-2 py-1 text-left leading-tight hover:enabled:bg-white/10 aria-pressed:bg-white/20"
                >
                  <span aria-hidden="true" className="h-4 w-4 shrink-0 rounded-full ring-2 ring-[#fdfbf5]" style={{ background: count ? COLOR[code] : 'transparent' }} />
                  <span className="min-w-0">
                    <span className={`block break-words ${all.length ? 'font-bold' : ''}`}>{COUNTRIES[code]}</span>
                    <span className="block text-sm text-sky-100">{!all.length ? 'Sin postales' : `${count} de ${all.length} ${all.length === 1 ? 'leída' : 'leídas'}`}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <div aria-live="polite">
        {chosen && (
          <div ref={cards} className="mt-7 scroll-my-4">
            <h3 className="mb-3! text-xl! font-black! text-white!">{COUNTRIES[picked]}</h3>
            {chosen.length ? (
              <ul className="grid list-none grid-cols-2 gap-5 p-0 m-0 sm:grid-cols-3 lg:grid-cols-4">{chosen.map((item) => <li key={item.id}>{renderCard(item)}</li>)}</ul>
            ) : (
              <p className="text-sky-100">Todavía no ha llegado una postal de aquí.</p>
            )}
          </div>
        )}
      </div>
    </>
  );
}
