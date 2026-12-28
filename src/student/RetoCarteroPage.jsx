import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import useDone from '../hooks/useDone';
import useReto from '../hooks/useReto';
import { useCountdown } from '../components/pasapalabra/useCountdown';
import { Pigeonholes, PostOfficeWall } from '../components/scenes/PostOffice';
import Buzones, { AIRMAIL } from '../components/postales/Buzones';
import Entrega from '../components/postales/Entrega';
import { fetchBundle } from '../utils/bundles';
import { LETTERS, PRIZES, SECONDS, makeLetters, newSeed, pastRetos, prizeFor, prizeText, saveReto } from '../utils/cartero';
import { longDate } from '../utils/examFlights';
import { isAdminPreview } from '../utils/pointsHelper';
import { arrivedOn } from '../utils/postales';

const SENDING = 420; // ms a letter takes to go into its mailbox
const TRIAL_CARDS = 20; // the teacher can try it any day, with the newest postcards
const BUTTON = 'min-h-12 rounded-lg px-6 py-3 text-lg font-bold';
const MAIN = `${BUTTON} bg-white text-stone-900 hover:bg-sky-100`;
const OTHER = `${BUTTON} inline-flex items-center text-white ring-2 ring-white/60 hover:bg-white/10`;

export default function RetoCarteroPage() {
  const { currentUser, userData, refreshUserData } = useAuth();
  const { course, days, dates, today, ready, open, next, saved } = useReto();
  const { done } = useDone('postales');
  const [items, setItems] = useState(null);
  const [failed, setFailed] = useState(false);
  const [game, setGame] = useState(null); // { letters, from, forPrize, month }
  const [answers, setAnswers] = useState([]);
  const [sent, setSent] = useState(null); // the letter on its way: { option }, null without an answer
  const [result, setResult] = useState(null); // 'saving' | 'error' | what was saved

  useEffect(() => {
    fetchBundle('destacado_diario').then(setItems, (err) => {
      console.error('Error loading the postcards:', err);
      setFailed(true);
    });
  }, []);

  const isTeacher = userData?.role === 'admin';
  const { cards, past } = useMemo(() => {
    const had = (items || [])
      .filter((i) => !i.course || [i.course].flat().includes(course))
      .map((i) => ({ ...i, fecha: arrivedOn(i, days, today) }))
      .filter((i) => i.fecha)
      .sort((a, b) => b.fecha.localeCompare(a.fecha));
    const trial = isTeacher ? had.slice(0, TRIAL_CARDS) : [];
    return {
      cards: open ? had.filter((i) => i.fecha > open.after && i.fecha <= open.opens) : trial,
      past: pastRetos(had, [...dates.values()].sort(), today, open),
    };
  }, [items, course, days, dates, today, open, isTeacher]);
  const unread = cards.filter((i) => !done[i.id]).length;
  const keeps = Boolean(open && !saved && currentUser && !currentUser.isAnonymous && !isAdminPreview(userData));

  const total = game?.letters.length || 0;
  const letter = game?.letters[answers.length];
  const [left, setLeft] = useCountdown(Boolean(letter) && !sent, () => setSent({ option: null }));

  const start = (from, forPrize = false) => {
    const letters = makeLetters(from, items, forPrize ? `${currentUser.uid}/${open.month}` : newSeed());
    setGame({ letters, from, forPrize, month: open?.month });
    setAnswers([]);
    setSent(null);
    setResult(null);
    setLeft(SECONDS[letters[0].kind]);
    window.scrollTo(0, 0);
  };
  const pick = useCallback((option) => setSent((before) => before || { option }), []);

  const save = async (right) => {
    setResult('saving');
    try {
      setResult(await saveReto(currentUser.uid, game.month, right));
      refreshUserData();
    } catch (err) {
      console.error('Error saving the reto:', err);
      setResult('error');
    }
  };
  const rightIn = (given) => given.filter((a, i) => a === game.letters[i].answer).length;

  useEffect(() => {
    if (!sent) return undefined;
    const id = setTimeout(() => {
      const given = [...answers, sent.option];
      setAnswers(given);
      setSent(null);
      if (given.length < total) setLeft(SECONDS[game.letters[given.length].kind]);
      else {
        window.scrollTo(0, 0);
        if (game.forPrize) save(rightIn(given));
      }
    }, SENDING);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per letter sent
  }, [sent]);

  const body = () => {
    if (failed) return <p className="text-lg">No se pudieron cargar las postales. Revisa tu conexión y vuelve a intentarlo.</p>;
    if (!ready || !items) return <p className="text-lg text-sky-100">Buscando el correo…</p>;

    if (letter) return <Buzones letter={letter} number={answers.length + 1} total={total} left={left} seconds={SECONDS[letter.kind]} sent={sent} onPick={pick} />;

    if (game) {
      const right = rightIn(answers);
      const won = prizeText(prizeFor(right));
      return (
        <div className="space-y-6">
          <div aria-live="polite">
            <h1 className="m-0! text-3xl! font-black! leading-tight! text-white! sm:text-4xl!">Entregaste {right} de {total} cartas</h1>
            {!game.forPrize && <p className="text-lg text-sky-100">Esta vez era para practicar, sin premio.</p>}
            {result === 'saving' && <p className="text-lg text-sky-100">Guardando…</p>}
            {result?.at && (
              <p className="text-lg">
                {prizeText(result) ? (
                  <>
                    Ganaste <strong>{prizeText(result)}</strong>. Úsalos en tus rutas y en la práctica de recuperación.{' '}
                    <Link to="/mis-recompensas" className="inline-flex min-h-11 items-center font-bold underline underline-offset-4">Ver mis recompensas</Link>
                  </>
                ) : (
                  `Con ${PRIZES.at(-1).from} cartas ya hay premio. Lee tus postales y prueba otra vez el próximo mes.`
                )}
              </p>
            )}
            {result === 'error' && (
              <div role="alert" className="mt-3 flex flex-wrap items-center gap-3 rounded-lg bg-rose-700 px-4 py-3 font-bold">
                No se guardó{won ? ' tu premio' : ''}. Revisa tu conexión y no cierres esta página.
                <button type="button" onClick={() => save(right)} className="min-h-11 rounded-lg bg-white px-4 text-rose-800">Guardar otra vez</button>
              </div>
            )}
          </div>
          <Entrega letters={game.letters} answers={answers} />
          <div className="flex flex-wrap gap-3">
            {!['saving', 'error'].includes(result) && <button type="button" onClick={() => start(game.from)} className={MAIN}>Jugar otra vez, sin premio</button>}
            <Link to="/postales" className={OTHER}>Mis postales</Link>
          </div>
        </div>
      );
    }

    if (cards.length < LETTERS)
      return (
        <div>
          <h1 className="m-0! text-3xl! font-black! text-white!">El reto del cartero</h1>
          <p className="text-lg text-sky-100">{next ? `El próximo reto abre el ${longDate(next.opens)}. Mientras tanto, lee tus postales.` : 'Ahora no hay ningún reto abierto.'}</p>
        </div>
      );

    return (
      <div className="overflow-hidden rounded-lg bg-[#fdfbf5] text-stone-900 shadow-xl">
        <div aria-hidden="true" className="h-3" style={{ background: AIRMAIL }} />
        <div className="space-y-5 p-6 sm:p-9">
          <div>
            <h1 className="m-0! text-3xl! font-black! leading-tight! text-stone-900! sm:text-4xl!">El reto del cartero{open && ` de ${open.name}`}</h1>
            <p className="mt-2! text-lg">
              Entrega {LETTERS} cartas. Cada una tiene una pregunta sobre {open ? 'las postales del mes' : 'las últimas postales'}, y tú eliges el buzón correcto. Tienes entre {SECONDS.pais} y {SECONDS.dato} segundos para cada carta.
            </p>
          </div>
          {!open && <p className="rounded bg-amber-100 p-3">Prueba del profesor: los estudiantes no ven esto hasta el {next ? longDate(next.opens) : 'próximo año'}, y no se guarda nada.</p>}
          {saved ? (
            <p className="text-lg">Ya jugaste: entregaste <strong>{saved.right} de {LETTERS}</strong>{prizeText(saved) && <> y ganaste <strong>{prizeText(saved)}</strong></>}. Puedes jugar otra vez para practicar, sin premio.</p>
          ) : (
            <>
              <dl className="m-0 max-w-md text-lg">
                {[...PRIZES].reverse().map((p, i, all) => (
                  <div key={p.from} className="flex justify-between gap-4 border-b border-stone-300 py-2">
                    <dt>{p.from === LETTERS ? `Las ${LETTERS} cartas` : `${p.from} o ${all[i + 1].from - 1} cartas`}</dt>
                    <dd className="m-0 text-right font-bold">{prizeText(p)}</dd>
                  </div>
                ))}
              </dl>
              <p>Solo el primer intento gana premio. No cuenta para tu nota.{open && ` Puedes jugar hasta el ${longDate(open.closes)}.`}</p>
              {unread > 0 && (
                <p className="rounded bg-sky-100 p-3">
                  Te {unread === 1 ? 'falta 1 postal' : `faltan ${unread} postales`} por leer. Las preguntas salen de ahí.{' '}
                  <Link to="/postales" className="inline-flex min-h-11 items-center font-bold text-[#1e3a8a] underline underline-offset-4">Leerlas primero</Link>
                </p>
              )}
            </>
          )}
          <button type="button" onClick={() => start(cards, keeps)} className={`${BUTTON} bg-[#1e3a8a] text-white hover:bg-[#172c69]`}>{saved ? 'Jugar otra vez' : 'Empezar'}</button>
        </div>
      </div>
    );
  };

  return (
    <div className="relative min-h-screen font-sans text-white">
      <PostOfficeWall />
      <Pigeonholes />
      <div className="relative z-10 mx-auto w-full max-w-3xl space-y-5 px-4 pt-5 pb-40 text-left">
        {!letter && <Link to="/postales" className="inline-flex min-h-11 items-center font-bold text-sky-100 hover:text-white">← Mis postales</Link>}
        {body()}
        {!game && past.length > 0 && (
          <section className="pt-5">
            <h2 className="m-0! text-2xl! font-black! text-white!">Otros meses</h2>
            <p className="mb-4! text-sky-100">Para practicar, sin premio.</p>
            <ul className="m-0 list-none space-y-3 p-0">
              {past.map(({ name, cards: from }) => (
                <li key={name}>
                  <button type="button" onClick={() => start(from)} className="flex min-h-14 w-full items-center justify-between gap-4 rounded-lg bg-[#fdfbf5] px-5 py-3 text-left text-stone-900 shadow-lg hover:bg-white">
                    <span className="text-lg font-black first-letter:uppercase">{name}</span>
                    <span className="shrink-0 text-stone-600">{from.length} postales</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
