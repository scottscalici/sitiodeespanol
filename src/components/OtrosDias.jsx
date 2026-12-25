import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { useActiveTheme } from '../context/ThemeContext';
import useClassClips from '../hooks/useClassClips';
import { resolveCardTheme } from '../utils/resolveCardTheme';
import { CardCornerDecoration, CardOverlay } from './CardDecorations';
import Cup from './cafe/Cup';
import Radio from './radio/Radio';

const SHOWN = 3;
const LINK = 'block py-3 text-left leading-snug font-bold text-sky-800 underline underline-offset-4 hover:text-sky-950';

const Art = ({ children }) => <svg viewBox="0 0 80 64" aria-hidden="true" className="h-full w-full">{children}</svg>;
const Disc = () => (
  <Art>
    <circle cx="40" cy="32" r="29" fill="#17120f" />
    {[24, 20, 16].map((r) => <circle key={r} cx="40" cy="32" r={r} fill="none" stroke="#fff" strokeOpacity=".2" />)}
    <circle cx="40" cy="32" r="10" fill="#f2c14e" />
    <circle cx="40" cy="32" r="2" fill="#17120f" />
  </Art>
);
const Curtain = () => (
  <Art>
    <rect x="6" y="8" width="68" height="48" rx="3" fill="#7f1d1d" />
    {[6, 23, 40, 57].map((x) => <rect key={x} x={x} y="8" width="8.500" height="48" fill="#a32424" />)}
    <path d="M40 10v46" stroke="#5c1212" strokeWidth="2" />
    <path d="M4 6h72v6c-6 6-12 6-18 0-6 6-12 6-18 0-6 6-12 6-18 0-6 6-12 6-18 0z" fill="#d9a441" />
  </Art>
);
const Board = () => (
  <Art>
    <rect x="6" y="7" width="68" height="46" rx="4" fill="#94a3b8" />
    <rect x="10" y="11" width="60" height="38" rx="2" fill="#fff" />
    <path d="M18 22c12-5 20 5 34-1M18 32c8-3 14 2 22 0" fill="none" stroke="#dbe3ec" strokeWidth="4" strokeLinecap="round" />
    <rect x="22" y="52" width="36" height="5" rx="2.500" fill="#334155" />
  </Art>
);
const Book = () => (
  <Art>
    <path d="M18 10a5 5 0 015-5h38v46H23a5 5 0 00-5 5z" fill="#1f5f8b" />
    <path d="M18 56a5 5 0 015-5h38v8H23a4 4 0 01-5-3z" fill="#f4ecd8" stroke="#1f5f8b" strokeWidth="2" />
    <path d="M29 17h22M29 24h14" stroke="#f2c14e" strokeWidth="3" strokeLinecap="round" />
  </Art>
);
const Postcards = () => (
  <Art>
    <rect x="13" y="12" width="52" height="36" rx="2" fill="#d6cbb4" transform="rotate(-7 39 30)" />
    <rect x="14" y="15" width="52" height="36" rx="2" fill="#fffaf0" stroke="#c9bb9c" transform="rotate(4 40 33)" />
    <rect x="52" y="20" width="9" height="11" fill="#c2415a" transform="rotate(4 40 33)" />
    <path d="M22 26h20M22 33h20M22 40h13" stroke="#a89b80" strokeWidth="2" transform="rotate(4 40 33)" />
  </Art>
);
const Tabla = () => (
  <Art>
    <rect x="17" y="5" width="46" height="54" rx="3" fill="#b3224a" />
    {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => <rect key={n} x={21 + (n % 3) * 13.3} y={9 + Math.floor(n / 3) * 16} width="11.400" height="14" rx="1" fill="#fff8e6" />)}
    {[[26.7, 16], [40, 32], [53.3, 32]].map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx="4" ry="2.800" fill="#8a4b2a" transform={`rotate(-25 ${x} ${y})`} />)}
  </Art>
);

const Papel = () => (
  <Art>
    <path d="M2 7Q40 13 78 7" fill="none" stroke="#7a6a58" strokeWidth="1.500" />
    <path fillRule="evenodd" d="M16 10H64V54l-4 5l-4 -5l-4 5l-4 -5l-4 5l-4 -5l-4 5l-4 -5l-4 5l-4 -5l-4 5l-4 -5zM40 20l5 8l-5 8l-5 -8zM26 20l3 4l-3 4l-3 -4zM54 20l3 4l-3 4l-3 -4zM26 38l3 4l-3 4l-3 -4zM54 38l3 4l-3 4l-3 -4zM40 41l3 4l-3 4l-3 -4z" fill="#d6246e" />
  </Art>
);

const Hoja = () => (
  <Art>
    <path d="M24 6h32v26H24Z" fill="#fffdf6" stroke="#9aa8a3" /><path d="M29 13h22M29 19h22M29 25h13" stroke="#9aa8a3" strokeWidth="2" />
    <rect x="10" y="30" width="60" height="7" rx="3.500" fill="#1f2a2e" /><path d="M16 37h48l6 19H10Z" fill="#1f7a54" /><path d="M19 43h42M17 49h46" stroke="#f4ead0" strokeWidth="3" strokeDasharray="3 4" />
  </Art>
);

const Earlier = ({ to, title, dia }) => (
  <Link to={to} className={LINK}>{title} <span className="font-normal whitespace-nowrap">(Día {dia})</span></Link>
);

// What today doesn't have, folded away at the end of the day's cards: a page for the
// ones that keep everything, or the last few links for the ones that don't.
// `today` says which cards are showing; `earlier` holds the lists, newest first.
export default function OtrosDias({ dia, today, earlier }) {
  const { theme } = useActiveTheme() || {};
  const { style, overlay, cornerDecoration, headingColor, textColor } = resolveCardTheme(theme, 'recursos');
  const { mine, past } = useClassClips();
  const [open, setOpen] = useState(false);
  const panel = useId();

  const rows = [
    { key: 'practica', name: 'prácticas', art: <Papel />, line: 'Hoy no hay práctica', to: '/practicas', link: 'Mis prácticas' },
    { key: 'conversacion', name: 'conversaciones', art: <Cup closed className="h-full w-full -translate-y-2 scale-150" />, line: 'El café está cerrado hoy', to: '/conversaciones', link: 'Conversaciones anteriores' },
    { key: 'musica', name: 'música', art: <Disc />, line: 'Hoy no hay canción nueva', to: '/musica', link: 'Tienda de Discos' },
    past.length > 0 && !mine.some((c) => Number(c.dia) === Number(dia)) && { key: 'audio', name: 'audios', art: <Radio off className="h-full w-full" />, line: 'La radio está apagada', to: '/radio', link: 'Audios anteriores' },
    { key: 'video', name: 'videos', art: <Curtain />, line: 'Hoy no hay función', to: '/cine', link: 'Entrar al cine' },
    { key: 'oraciones', name: 'oraciones', art: <Board />, line: 'La pizarra está limpia', list: earlier.oraciones },
    // Always here: the library is for any day.
    { key: 'biblioteca', name: 'lecturas', art: <Book />, line: today.lectura ? 'Hay muchas lecturas más' : 'Hoy no hay lectura', to: '/biblioteca', link: 'Ir a la Biblioteca' },
    { key: 'escribir', name: 'textos', art: <Hoja />, line: 'La máquina de escribir está libre', to: '/escribir', link: 'Escribir algo' },
    { key: 'curiosidad', name: 'curiosidades', art: <Tabla />, line: 'Hoy no hay carta nueva', to: '/curiosidades', link: 'Mi tabla de lotería' },
    { key: 'destacado', name: 'postales', art: <Postcards />, line: 'Hoy no llegó ninguna postal', to: '/postales', link: 'Mis postales' },
  ].filter((r) => r && !today[r.key] && (r.to || r.list.length));
  if (!rows.length) return null;

  const names = rows.map((r) => r.name);
  const all = names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names.at(-1)}` : names[0];

  return (
    <section className="overflow-hidden rounded-2xl bg-white text-left shadow-xl">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={panel}
        className="relative flex w-full cursor-pointer items-center justify-between gap-4 overflow-hidden bg-gradient-to-br from-teal-700 to-slate-900 p-5 text-left transition-all hover:brightness-110"
        style={style}
      >
        <CardOverlay overlay={overlay} />
        <CardCornerDecoration decoration={cornerDecoration} />
        <span className="relative min-w-0">
          <span className="block text-xl font-black text-white" style={{ color: headingColor }}>De otros días</span>
          <span className="block text-white/85" style={{ color: textColor }}>{all[0].toUpperCase() + all.slice(1)}</span>
        </span>
        <svg viewBox="0 0 24 24" aria-hidden="true" className={`relative h-7 w-7 shrink-0 text-white transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}>
          <path d="M5 9l7 7 7-7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div id={panel} hidden={!open}>
        {open && (
          <ul className="m-0! grid list-none gap-x-6 gap-y-5 p-5! sm:grid-cols-2">
            {rows.map((r) => (
              <li key={r.key} className="flex items-start gap-4">
                <div className="mt-1 flex h-16 w-20 shrink-0 items-center justify-center">{r.art}</div>
                <div className="min-w-0">
                  <p className="m-0! text-slate-700">{r.line}</p>
                  {r.to ? (
                    <Link to={r.to} className={LINK}>{r.link}</Link>
                  ) : (
                    <div className="flex flex-col items-start divide-y divide-slate-200">
                      {r.list.slice(0, SHOWN).map((e) => <Earlier key={e.to} {...e} />)}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
