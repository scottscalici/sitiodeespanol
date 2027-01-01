import { Link } from 'react-router-dom';
import Foto from './Foto';

// Hand-drawn, so no two rings look alike.
const RINGS = [
  'M52 5C20 3 3 16 4 34c1 20 24 29 50 28 27-1 44-13 42-32C94 11 72 3 44 8',
  'M46 6C18 7 2 20 5 38c3 17 27 25 52 23 25-2 41-15 39-31C94 13 70 2 38 9',
  'M56 4C26 1 5 13 3 32c-2 19 20 30 48 30s46-10 46-29C97 14 78 5 50 6',
];
export const Ring = ({ n = 0 }) => (
  <svg viewBox="0 0 100 66" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-1 h-[calc(100%-0.5rem)] w-[calc(100%-0.5rem)] overflow-visible">
    <path d={RINGS[n % RINGS.length]} fill="none" stroke="#e5291b" strokeWidth="5" strokeLinecap="round" vectorEffect="non-scaling-stroke" opacity=".92" />
  </svg>
);

const Holes = () => (
  <span aria-hidden="true" className="flex h-5 items-center justify-between px-1.5">
    {Array.from({ length: 9 }, (_, i) => <span key={i} className="h-2.5 w-[5%] rounded-[2px] bg-[#eceae3]" />)}
  </span>
);

// A theme's photos as a photographer's contact sheet: one roll of film, and a red ring
// around each photo the student has already talked about.
export default function ContactSheet({ fotos, name, mine, base, search = '' }) {
  return (
    <ul className="m-0! grid list-none! grid-cols-2 gap-y-3 p-0! sm:grid-cols-3 lg:grid-cols-4">
      {fotos.map((f, i) => {
        const record = mine?.get(f.id);
        return (
          <li key={f.id} className="bg-[#14110f]">
            <Link to={`${base}/${f.id}${search}`} className="group block focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-[#f5c518]">
              <Holes />
              <span className="relative mx-1.5 block aspect-3/2 overflow-hidden rounded-sm bg-stone-700">
                <Foto small foto={f} className="h-full w-full object-cover transition-[filter] group-hover:brightness-110" />
                {record && <Ring n={i} />}
              </span>
              <span className="flex items-baseline justify-between px-2 pt-1 text-sm font-bold text-[#f0a63c]">
                <span>{i + 1}<span className="ml-2 hidden font-normal uppercase tracking-wide sm:inline" aria-hidden="true">{name}</span></span>
                {record && <span className="text-white">{record.revision ? 'Con comentario' : 'Entregada'}</span>}
              </span>
              <Holes />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
