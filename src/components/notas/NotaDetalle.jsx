import { useState } from 'react';
import { Link } from 'react-router-dom';
import { shortDate } from '../../utils/examFlights';
import { practiceHref } from '../../utils/warmupBreakdown';
import { worthText } from '../../utils/practicaSets';
import Segments from '../practicas/Segments';

const one = (n) => (Math.round(n * 10) / 10).toString();
const MISSING = { background: 'repeating-linear-gradient(135deg, #f3c9c4 0 5px, #fae5e2 5px 10px)' };
// Each category keeps its color in the bar and in the list, whatever the course. Checked so
// that neighbors also look different to color-blind eyes in both courses' order; no reds,
// because the missing points are pink.
const COLORS = { evaluaciones: '#257de0', dominio: '#0a8a3a', practico: '#6a4ce2', clase: '#c47f00', practica: '#0d97a8' };
const LINK = 'inline-block py-2 text-sm font-bold text-sky-800 underline underline-offset-4';

// One category as long as what it's worth, filled as far as the student got: the striped
// ends are the points missing, so the biggest one is where to look first. The colored edge
// below says which category it is even at 0%.
const Bar = ({ categories }) => (
  <div aria-hidden="true" className="flex h-9 gap-1">
    {categories.filter((c) => c.share > 0).map((c) => (
      <div key={c.key} className="h-full overflow-hidden rounded-sm" style={{ width: `${c.share}%`, borderBottom: `6px solid ${COLORS[c.key]}`, ...MISSING }}>
        <div className="h-full" style={{ background: COLORS[c.key], width: `${Math.min(100, c.percent)}%` }} />
      </div>
    ))}
  </div>
);

const itemScore = (i) => (i.percent === null ? i.note : i.max > 100 || i.segments ? `${one(i.earned)} de ${i.max}` : `${one(i.percent)}%`);

const Item = ({ i, links }) => (
  <li className="border-t border-[#ddd3bb] py-2.5">
  <div className="flex items-center justify-between gap-3">
    <div className="min-w-0">
      <p className="m-0! font-bold text-slate-900 break-words">{i.title}</p>
      <p className="m-0! text-sm text-slate-600">
        {i.fecha && shortDate(i.fecha)}
        {i.note && i.percent !== null && ` · ${i.note}`}
      </p>
      {links && i.href && <Link to={i.href} className={LINK}>{i.action}</Link>}
    </div>
    <div className="shrink-0 text-right">
      <p className={`m-0! font-black ${i.counts ? 'text-slate-900' : 'text-slate-500'}`}>{itemScore(i)}</p>
      {i.counts && i.loses >= 0.05 && <p className="m-0! text-sm font-bold text-[#a8324a]">−{one(i.loses)}</p>}
    </div>
  </div>
  {i.segments && <div className="mt-2 rounded-lg bg-white/70 p-3 text-slate-900"><Segments segments={i.segments} from="/mi-nota" links={links} /></div>}
  </li>
);

const Category = ({ c, links }) => {
  const [open, setOpen] = useState(false);
  const panel = `nota-${c.key}`;
  const items = [...c.items].sort((a, b) => (b.loses || 0) - (a.loses || 0) || (b.fecha || '').localeCompare(a.fecha || ''));
  return (
    <li className="border-t-2 border-[#1f2937]/70 py-3">
      <button type="button" aria-expanded={open} aria-controls={panel} disabled={!items.length} onClick={() => setOpen(!open)} className="flex w-full items-center justify-between gap-3 py-1 text-left enabled:cursor-pointer">
        <span className="min-w-0">
          <span className="block text-lg font-black leading-tight text-slate-900">
            <span aria-hidden="true" className="mr-2 inline-block h-3.5 w-3.5 rounded-sm align-baseline" style={{ background: COLORS[c.key] }} />
            {c.name}
          </span>
          <span className="block text-sm text-slate-600">
            {c.percent === null ? (items.length ? 'Todavía no cuenta nada' : 'Todavía no hay notas') : `${one(c.percent)}%`} · {c.weight}% de la nota
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-3">
          {c.percent !== null && (
            <span className="text-right">
              <span className="block font-black text-slate-900">{one(c.gives)} de {one(c.share)}</span>
              <span className={`block text-sm font-bold ${c.loses >= 0.05 ? 'text-[#a8324a]' : 'text-[#1f5a46]'}`}>{c.loses >= 0.05 ? `−${one(c.loses)}` : 'Completo'}</span>
            </span>
          )}
          {items.length > 0 && <span aria-hidden="true" className={`text-xl text-slate-600 transition-transform motion-reduce:transition-none ${open ? 'rotate-90' : ''}`}>›</span>}
        </span>
      </button>
      {open && <ul id={panel} className="m-0! mt-2! list-none! p-0!">{items.map((i) => <Item key={i.id} i={i} links={links} />)}</ul>}
    </li>
  );
};

// One warm-up is worth very little, so classwork goes together: twenty small ones can be
// the most points missing.
const CLASSWORK = {
  calentamiento: { title: 'Calentamientos', href: '/calentamientos' },
  practica: { title: 'Prácticas de clase', href: '/practicas' },
  curiosidad: { title: 'Curiosidades', href: '/curiosidades' },
};
// A lesson's homework goes segment by segment, so each line opens the one to do.
const pieces = (i) =>
  i.segments
    ? i.segments.map((s) => ({ ...s, href: practiceHref(s.id), action: s.status === 'mejorar' ? 'Mejorar' : 'Hacer', drops: s.toWinNext < s.toWin, text: s.late && worthText(s) }))
    : [i];
// What could still go up: first two things that will be worth less from the next class, then the most
// points. Something from a book's own site has no link.
const whereToStart = (categories) => {
  const items = categories.flatMap((c) => c.items).flatMap(pieces).filter((i) => i.counts && i.href && i.wins > 0);
  const classwork = Object.entries(CLASSWORK).map(([kind, place]) => ({
    id: kind,
    ...place,
    action: 'Ver cuáles',
    wins: items.filter((i) => i.kind === kind).reduce((n, i) => n + i.wins, 0),
  }));
  const best = [...items.filter((i) => !i.kind), ...classwork].filter((i) => i.wins >= 0.05).sort((a, b) => b.wins - a.wins);
  const urgent = best.filter((i) => i.drops).slice(0, 2);
  return [...urgent, ...best.filter((i) => !urgent.includes(i))].slice(0, 4);
};

// The whole grade: what each category gives and takes away. The student's page and the
// Gradebook show this same thing; only the student's has links, because from the teacher's
// account they would open the teacher's own work.
export default function NotaDetalle({ grade, links = true }) {
  const { categories } = grade;
  const empty = categories.filter((c) => c.percent === null);
  const start = whereToStart(categories);

  const missing = grade.missing.length > 0 && (
    <section className="mb-6 rounded-lg bg-[#fdeceb] p-4 text-left ring-1 ring-[#e5a8a2]">
      <h2 className="m-0! text-lg! font-black! text-slate-900!">Todavía te {grade.missing.length === 1 ? 'falta' : 'faltan'}</h2>
      <ul className="m-0! mt-1! list-none! p-0!">
        {grade.missing.map((i) => <li key={i.id} className="py-1"><span className="font-bold text-slate-900">{i.title}</span> <span className="text-sm text-slate-700">({shortDate(i.fecha)})</span></li>)}
      </ul>
      <p className="mb-0! mt-1! text-sm text-slate-700">La clase ya hizo esto y tú no. Habla con tu profe para ponerte al día.</p>
    </section>
  );

  if (grade.percent === null) return <>{missing}<p className="m-0! text-slate-700">Todavía no hay notas en este periodo.</p></>;
  return (
    <div className="text-left">
      {missing}
      <Bar categories={categories} />
      <p className="mt-2! mb-0! text-sm text-slate-700">Cada color es una categoría. La parte rayada son los puntos que faltan.</p>

      {start.length > 0 && (
        <section className="mt-6 rounded-lg bg-[#fff8e1] p-4 ring-1 ring-[#e3cf94]">
          <h2 className="m-0! text-lg! font-black! text-slate-900!">Por dónde empezar</h2>
          <ul className="m-0! mt-1! list-none! p-0!">
            {start.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-3 py-1.5">
                <span className="min-w-0">
                  <span className="block font-bold text-slate-900 break-words">{i.title}</span>
                  <span className="block text-sm text-slate-700">Aquí tu nota puede subir {one(i.wins)}</span>
                  {i.text && <span className="block text-sm text-slate-700">{i.text}</span>}
                  {!i.text && i.worth < 1 && <span className="block text-sm text-slate-700">Ya pasó la fecha: lo que hagas hoy vale el {Math.round(i.worth * 100)}%</span>}
                </span>
                {links
                  ? <Link to={i.href} className="shrink-0 rounded-lg bg-[#1f5a46] px-4 py-3 text-sm font-bold text-white hover:bg-[#174534]">{i.action}</Link>
                  : <span className="shrink-0 rounded-lg border-2 border-dashed border-[#1f5a46] px-4 py-2.5 text-sm font-bold text-[#1f5a46]">{i.action}</span>}
              </li>
            ))}
          </ul>
          {!links && <p className="mb-0! mt-2! text-sm text-slate-700">Así lo ve el estudiante. Los botones solo funcionan en su página.</p>}
        </section>
      )}

      <ul className="m-0! mt-6! list-none! p-0!">
        {[...categories].sort((a, b) => b.weight - a.weight).map((c) => <Category key={c.key} c={c} links={links} />)}
      </ul>
      {empty.length > 0 && (
        <p className="mb-0! mt-2! text-sm text-slate-700">
          Por ahora {empty.map((c) => c.name).join(' y ')} no {empty.length > 1 ? 'cuentan' : 'cuenta'}. Las demás categorías valen un poco más hasta que {empty.length > 1 ? 'tengan' : 'tenga'} notas.
        </p>
      )}
    </div>
  );
}
