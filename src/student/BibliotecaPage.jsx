import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { collection, getDocs, query, where } from 'firebase/firestore';
import Cover from '../components/biblioteca/Cover';
import OpenBook from '../components/biblioteca/OpenBook';
import { Library } from '../components/scenes/Library';
import { seeded } from '../components/scenes/seeded';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase';
import useClassDays from '../hooks/useClassDays';
import useDone from '../hooks/useDone';
import { longDate } from '../utils/examFlights';
import { getCachedDoc, getCachedQuery } from '../utils/firestoreCache';
import { COUNTRIES, SHELVES, fetchIndex, plain, refreshIndex, saveIbOpen } from '../utils/lecturas';

const ON_SHELF = 6; // the row shows this many; the rest are one click away
const LEVELS = { 2: 'más fácil', 3: 'más difícil' };
const SCROLL = 'biblioteca:y';
const BUTTON = 'inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg px-4 py-2 font-bold';

const Plank = () => <span aria-hidden="true" className="block h-3.5 w-full" style={{ background: 'linear-gradient(#a87443, #8a5a30 35%, #5f3b1d)', boxShadow: '0 8px 10px -4px rgba(0,0,0,.6)' }} />;

// Books standing on a board that runs the whole width, however they wrap.
function Row({ books, onOpen, from, single = false }) {
  return (
    <ul className={`m-0! list-none p-0! ${single ? 'flex snap-x overflow-x-auto lg:grid lg:grid-cols-6 lg:overflow-visible' : 'grid grid-cols-2 gap-y-6 sm:grid-cols-4 lg:grid-cols-6'}`}>
      {books.map((book) => {
        const inside = (
          <span className="block px-1.5 pt-3 transition-transform duration-200 group-hover:-translate-y-2 group-focus-visible:-translate-y-2 motion-reduce:transition-none sm:px-2">
            <Cover title={book.title} shelf={book.shelf} note={book.note} ribbon={book.done} />
          </span>
        );
        const props = { className: 'group block w-full cursor-pointer border-0 bg-transparent p-0 text-left' };
        const label = `${book.title}. ${book.note}${book.done ? '. Ya la leíste' : ''}`;
        return (
          <li key={book.key} className={`flex flex-col justify-end ${single ? 'w-[42vw] max-w-44 shrink-0 snap-start lg:w-auto lg:max-w-none' : ''}`}>
            {book.to ? (
              <Link to={book.to} state={{ from }} aria-label={label} {...props}>{inside}</Link>
            ) : (
              <button type="button" onClick={() => onOpen(book)} aria-label={label} {...props}>{inside}</button>
            )}
            <Plank />
          </li>
        );
      })}
    </ul>
  );
}

function Shelf({ name, books, all, children, ...row }) {
  return (
    <section>
      <div className="mb-1 flex flex-wrap items-end justify-between gap-x-4">
        <h2 className="m-0! text-2xl! font-black! tracking-tight! text-[#ffe9b8]!">{name}</h2>
        {all && <Link to={all.to} className="inline-flex min-h-11 items-center font-bold text-[#ffd98a] underline underline-offset-4 hover:text-white">Ver los {all.count}</Link>}
      </div>
      {children}
      <Row books={books} {...row} />
    </section>
  );
}

// Every reading there is, to choose freely, plus the ones this student's class has
// had. A ribbon marks the ones read. No points and no grade.
export default function BibliotecaPage() {
  const { userData } = useAuth();
  const isAdmin = userData?.role === 'admin';
  const { course, days, today, ready } = useClassDays();
  const { done } = useDone('lecturas');
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const [index, setIndex] = useState(undefined); // undefined: loading. null: there isn't one
  const [assigned, setAssigned] = useState(null);
  const [cards, setCards] = useState([]);
  const [open, setOpen] = useState(null);
  const [working, setWorking] = useState(false);
  const back = useRef(location.state?.again);

  useEffect(() => {
    let gone = false;
    (async () => {
      let found = await fetchIndex().catch(() => null);
      if (!gone && found) setIndex(found);
      if (isAdmin) found = await refreshIndex(found);
      if (!gone) setIndex(found || null);
    })().catch((err) => {
      console.error('Error loading the library:', err);
      if (!gone) setIndex((now) => now || null);
    });
    return () => {
      gone = true;
    };
  }, [isAdmin]);

  useEffect(() => {
    if (!course) return;
    getCachedDoc('curriculum_tracks', 'lecturas_master')
      .then((master) => setAssigned(master?.[course] || {}))
      .catch((err) => console.error('Error loading the assigned readings:', err));
    getCachedQuery(`reading_cards:course:${course}`, () => getDocs(query(collection(db, 'reading_cards'), where('course', '==', course))))
      .then(setCards)
      .catch((err) => console.error('Error loading the reading cards:', err));
  }, [course]);

  useEffect(() => {
    if (!index || !back.current) return;
    back.current = false;
    window.scrollTo(0, Number(sessionStorage.getItem(SCROLL)) || 0);
  }, [index]);
  useEffect(() => () => sessionStorage.setItem(SCROLL, String(window.scrollY)), []);

  const topics = useMemo(
    () =>
      (index?.topics || []).map((t) => ({
        key: Object.values(t.l)[0],
        title: t.t,
        shelf: t.s,
        country: t.p,
        note: COUNTRIES[t.p] || COUNTRIES.XX,
        words: plain(`${t.t} ${COUNTRIES[t.p] || ''}`),
        levels: t.l,
        done: Object.values(t.l).some((id) => done[id]),
        pages: Object.entries(t.l).map(([n, id]) => ({ to: `/lectura/${id}`, label: `Nivel ${n}`, note: LEVELS[n] || '', done: !!done[id] })),
      })),
    [index, done]
  );

  // The exams, one booklet each, with their texts inside.
  const exams = useMemo(() => {
    const byExam = new Map();
    (index?.ib || []).forEach((text) => byExam.set(text.m, [...(byExam.get(text.m) || []), text]));
    return [...byExam].map(([name, texts]) => {
      const [, level, model] = name.match(/Nivel (Medio|Superior) \((Modelo \d+)\)/) || [];
      return {
        key: name,
        title: model || name,
        shelf: 'ib',
        note: level ? `Nivel ${level.toLowerCase()}` : 'Examen IB',
        done: texts.every((t) => done[t.id]),
        pages: texts.map((t) => ({ to: `/lectura/${t.id}`, label: `Texto ${t.x}: ${t.t}`, note: '', done: !!done[t.id] })),
      };
    });
  }, [index, done]);

  // What this class has had, newest first.
  const classBooks = useMemo(() => {
    const byId = new Map();
    topics.forEach((b) => Object.values(b.levels).forEach((id) => byId.set(id, b)));
    (index?.ib || []).forEach((t) => byId.set(t.id, { title: t.t, shelf: 'ib' }));
    const had = Object.entries(assigned || {}).flatMap(([dia, ids]) =>
      [ids || []].flat().map((id) => ({ id, fecha: days.get(Number(dia)), to: `/lectura/${id}`, title: byId.get(id)?.title || 'Lectura', shelf: byId.get(id)?.shelf || 'clase', done: !!done[id] }))
    );
    const own = cards
      .filter((c) => !c.excused)
      .map((c) => ({ id: c.id, fecha: days.get(Number(c.dia)), to: `/lectura/tarjeta/${c.id}`, title: c.title, shelf: 'clase', done: !!userData?.progress?.readingCards?.[c.id]?.completed }));
    return [...had, ...own]
      .filter((b) => b.fecha)
      .sort((a, b) => b.fecha.localeCompare(a.fecha))
      .map((b) => ({ ...b, key: b.id, note: longDate(b.fecha).replace(/^\S+,?\s/, '') }));
  }, [assigned, cards, days, done, index, topics, userData]);

  const shelf = SHELVES.find((s) => s.id === params.get('estante'));
  const search = params.get('q') || '';
  const country = params.get('pais') || '';
  const change = (next) => {
    const now = { estante: shelf?.id, q: search, pais: country, ...next };
    setParams(Object.fromEntries(Object.entries(now).filter(([, v]) => v)), { replace: true });
  };
  const looking = search.trim() || country || shelf;
  const wanted = plain(search).split(/\s+/);
  const found = looking ? topics.filter((b) => (!shelf || b.shelf === shelf.id) && (!country || b.country === country) && wanted.every((w) => b.words.includes(w))) : [];

  // Every day each shelf has other books on it, the unread ones first.
  const shown = useMemo(() => {
    const random = seeded(Number(today.replaceAll('-', '')) || 1);
    const order = new Map(topics.map((b) => [b.key, random() + (b.done ? 1 : 0)]));
    return SHELVES.map((s) => {
      const books = topics.filter((b) => b.shelf === s.id);
      return { ...s, count: books.length, books: [...books].sort((a, b) => order.get(a.key) - order.get(b.key)).slice(0, ON_SHELF) };
    }).filter((s) => s.count);
  }, [topics, today]);

  const surprise = () => {
    const pool = looking && found.length ? found : topics;
    const unread = pool.filter((b) => !b.done);
    const from = unread.length ? unread : pool;
    setOpen(from[Math.floor(Math.random() * from.length)]);
  };
  const read = topics.filter((b) => b.done).length;
  const from = `/biblioteca${location.search}`;
  const row = { onOpen: setOpen, from };
  const seesExams = course === 's4' && exams.length > 0 && (isAdmin || index?.ibOpen);

  return (
    <div className="relative min-h-screen pb-24">
      <Library warmth={0.45} />
      <div className="relative z-10 mx-auto max-w-5xl px-4 pt-6 text-left text-[#fbeed0]">
        <Link to="/" className="inline-flex min-h-11 items-center rounded-lg bg-[#1c120a] px-4 font-bold text-[#fbeed0] hover:underline">← Volver al Dashboard</Link>
        <header className="mt-4 rounded-2xl p-5 shadow-2xl sm:p-7" style={{ background: 'linear-gradient(#6d4526, #4e2f17)', boxShadow: 'inset 0 0 0 3px #8a5a30, inset 0 0 0 5px #3a2210, 0 14px 30px rgba(0,0,0,.5)' }}>
          <h1 className="font-serif! m-0! text-4xl! font-black! tracking-tight! text-[#ffe9b8]! sm:text-5xl!">Biblioteca</h1>
          <p className="mt-1! text-lg">
            {topics.length ? `${topics.length} temas del mundo hispano, cada uno en dos niveles.` : 'Lecturas del mundo hispano.'}
            {read > 0 && ` Has leído ${read}.`}
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
            <input
              type="search"
              value={search}
              onChange={(e) => change({ q: e.target.value })}
              placeholder="Busca un tema: Shakira, volcán, tacos…"
              aria-label="Buscar un tema"
              className="min-h-11 min-w-0 rounded-lg border-0 bg-[#fdf8ea] px-4 text-lg text-stone-900 placeholder:text-stone-600"
            />
            <select value={country} onChange={(e) => change({ pais: e.target.value })} aria-label="País" className="min-h-11 rounded-lg border-0 bg-[#fdf8ea] px-3 text-lg text-stone-900">
              <option value="">Todos los países</option>
              {Object.entries(COUNTRIES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
            <button type="button" onClick={surprise} disabled={!topics.length} className={`${BUTTON} bg-[#ffd27a] text-stone-900 hover:bg-[#ffe1a3]`}>Un libro al azar</button>
          </div>
        </header>

        <div className="mt-8 space-y-10">
          {index === undefined || !ready ? (
            <p className="text-xl">Encendiendo las lámparas…</p>
          ) : index === null ? (
            <p className="text-xl font-bold">La biblioteca abre muy pronto.</p>
          ) : looking ? (
            <section>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
                <h2 className="m-0! text-2xl! font-black! tracking-tight! text-[#ffe9b8]!">
                  {shelf ? shelf.name : country ? COUNTRIES[country] : 'Resultados'}: {found.length}
                </h2>
                <Link to="/biblioteca" replace className={`${BUTTON} bg-[#1c120a] text-[#fbeed0] hover:underline`}>Ver todos los estantes</Link>
              </div>
              {found.length ? <Row books={found} {...row} /> : <p className="text-lg">No hay ningún libro así. Prueba con otra palabra o con otro país.</p>}
            </section>
          ) : (
            <>
              {classBooks.length > 0 && <Shelf name="Con tu clase" books={classBooks} {...row} />}
              {shown.map((s) => (
                <Shelf key={s.id} name={s.name} books={s.books} all={s.count > ON_SHELF && { to: `/biblioteca?estante=${s.id}`, count: s.count }} single {...row} />
              ))}
              {seesExams && (
                <Shelf name="Exámenes de práctica del IB" books={exams} {...row}>
                  {isAdmin && (
                    <label className="mb-2 flex min-h-11 w-fit cursor-pointer items-center gap-3 rounded-lg bg-[#1c120a] px-4 font-bold">
                      <input
                        type="checkbox"
                        className="h-5 w-5"
                        checked={!!index.ibOpen}
                        onChange={(e) => {
                          const ibOpen = e.target.checked;
                          setIndex((now) => ({ ...now, ibOpen }));
                          saveIbOpen(ibOpen).catch((err) => console.error('Error saving:', err));
                        }}
                      />
                      Los estudiantes de Español 4 ven este estante
                    </label>
                  )}
                </Shelf>
              )}
              {isAdmin && (
                <p className="text-base">
                  Solo tú ves esto: {index.count} textos en total.{' '}
                  <button
                    type="button"
                    disabled={working}
                    className="cursor-pointer font-bold text-[#ffd98a] underline underline-offset-4"
                    onClick={() => {
                      setWorking(true);
                      refreshIndex(index, { force: true }).then(setIndex).catch((err) => console.error('Error refreshing:', err)).finally(() => setWorking(false));
                    }}
                  >
                    {working ? 'Ordenando los libros…' : 'Actualizar los títulos'}
                  </button>
                </p>
              )}
            </>
          )}
        </div>
      </div>
      {open && <OpenBook key={open.key} book={open} from={from} onClose={() => setOpen(null)} />}
    </div>
  );
}
