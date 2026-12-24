import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import useClassDays from '../hooks/useClassDays';
import useDone from '../hooks/useDone';
import { fetchBundle, pictureOf } from '../utils/bundles';
import { shortDate } from '../utils/examFlights';
import { mainCountry } from '../utils/countries';
import { Pigeonholes, PostOfficeWall } from '../components/scenes/PostOffice';
import Postcard from '../components/postales/Postcard';
import Postmark from '../components/postales/Postmark';

const UNREAD_SHOWN = 6;

const SmallCard = ({ item, read, tilt = 0, onOpen }) => (
  <button
    type="button"
    onClick={onOpen}
    className="block w-full rounded-md bg-[#fdfbf5] p-2 text-left text-stone-900 shadow-lg outline-offset-4 transition-transform hover:-translate-y-1"
    style={{ rotate: `${tilt}deg`, contentVisibility: 'auto', containIntrinsicSize: 'auto 190px' }}
  >
    <span className="relative block aspect-[4/3] overflow-hidden rounded-sm bg-stone-200">
      <img src={pictureOf(item)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
      {read && <Postmark place={item.location} fecha={item.fecha} className="absolute right-1 top-1 w-20 rounded-full bg-white/75" />}
    </span>
    <span className="block pt-2 font-black leading-tight break-words">{item.titulo || mainCountry(item.location)}</span>
    <span className="block text-sm text-stone-600">{shortDate(item.fecha)}</span>
  </button>
);

// Every postcard the class has had. The ones a student has read are their
// collection; the rest can still be read.
export default function PostalesPage() {
  const { course, days, today, ready } = useClassDays();
  const { done, mark } = useDone('postales');
  const [items, setItems] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const top = useRef(null);

  useEffect(() => {
    fetchBundle('destacado_diario')
      .then(setItems)
      .catch((err) => {
        console.error('Error loading the postcards:', err);
        setItems([]);
      });
  }, []);

  const had = useMemo(
    () =>
      (items || [])
        .filter((i) => days.has(Number(i.dia)) && (!i.course || [i.course].flat().includes(course)))
        .map((i) => ({ ...i, fecha: days.get(Number(i.dia)) }))
        .sort((a, b) => b.fecha.localeCompare(a.fecha)),
    [items, days, course]
  );
  const read = had.filter((i) => done[i.id]);
  const unread = had.filter((i) => !done[i.id]);
  // What's on the counter: the one picked, today's, or else one still to read.
  // Not picked again when it gets read, or it would leave as soon as it's turned.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const first = useMemo(() => had.find((i) => i.fecha === today) || had.find((i) => !done[i.id]) || had[0], [had, today]);
  const shown = had.find((i) => i.id === openId) || first;
  const isToday = had[0]?.fecha === today;

  const open = (id) => {
    setOpenId(id);
    top.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen relative font-sans text-white">
      <PostOfficeWall />
      <Pigeonholes />
      <div className="relative z-10 mx-auto w-full max-w-4xl px-4 pt-5 pb-40 text-left space-y-10">
        <Link to="/" className="font-bold text-sky-100 hover:text-white">← Volver al Dashboard</Link>
        <section ref={top} className="scroll-mt-4">
          <h1 className="text-3xl! sm:text-4xl! font-black! tracking-tight! text-white! leading-tight! m-0!">Mis postales</h1>
          <p className="mb-5! text-lg text-sky-100">
            {!ready || items === null
              ? 'Buscando el correo…'
              : !had.length
                ? 'Todavía no hay postales. La primera llega el primer día de clase.'
                : !isToday && !openId
                  ? 'Hoy no hay postal nueva. Aquí tienes otra para leer.'
                  : `${read.length} de ${had.length} leídas`}
          </p>
          {shown && (
            <div className="mx-auto max-w-2xl">
              <Postcard key={shown.id} item={shown} fecha={shown.fecha} read={Boolean(done[shown.id])} onRead={() => mark(shown.id, new Date().toISOString())} />
            </div>
          )}
        </section>

        {read.length > 0 && (
          <section>
            <h2 className="text-2xl! font-black! text-white! mb-4!">Tu colección</h2>
            <ul className="grid list-none grid-cols-2 gap-5 p-0 m-0 sm:grid-cols-3 lg:grid-cols-4">
              {read.map((item) => (
                <li key={item.id}><SmallCard item={item} read tilt={((Number(item.dia) * 7) % 5) - 2} onOpen={() => open(item.id)} /></li>
              ))}
            </ul>
          </section>
        )}
        {unread.length > 0 && (
          <section>
            <h2 className="text-2xl! font-black! text-white! m-0!">Por leer</h2>
            <p className="mb-4! text-sky-100">Voltea una postal para ponerle su sello y guardarla en tu colección.</p>
            <ul className="grid list-none grid-cols-2 gap-5 p-0 m-0 sm:grid-cols-3">
              {(showAll ? unread : unread.slice(0, UNREAD_SHOWN)).map((item) => (
                <li key={item.id}><SmallCard item={item} onOpen={() => open(item.id)} /></li>
              ))}
            </ul>
            {!showAll && unread.length > UNREAD_SHOWN && (
              <button type="button" onClick={() => setShowAll(true)} className="mt-5 rounded-lg bg-white px-5 py-3 font-bold text-stone-900 hover:bg-sky-100">
                Ver las {unread.length}
              </button>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
