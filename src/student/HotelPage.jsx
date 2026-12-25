import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import PointsIndicator from '../components/PointsIndicator';
import { useGameRun } from '../components/pasapalabra/useGameRun';
import Edificio from '../games/hotel/Edificio';
import Puertas from '../games/hotel/Puertas';
import { PISOS, RAZONES, TOTAL } from '../games/hotel/puertas';
import Closed from '../games/sports/Closed';
import TopTen from '../games/sports/TopTen';
import useOpen from '../games/useOpen';
import { shuffled } from '../utils/tabu';

const GO = 'min-h-12 rounded-xl bg-[#ffd95a] px-6 py-2 text-lg font-black text-stone-900 hover:bg-[#ffe68c]';
const DARK = '0'.repeat(TOTAL);
const lit = (luces) => [...luces].filter((x) => x === '1').length;
const answer = ([, imperfecto, preterito, which]) => (which === 'i' ? imperfecto : preterito);
const full = (p) => p[0].replace('_', answer(p));

export default function HotelPage() {
  const status = useOpen('hotel');
  const { currentUser } = useAuth();
  const { saveRun, pointsFlash, ...run } = useGameRun('hotel');
  const uid = currentUser?.uid;
  const [luces, setLuces] = useState(null); // one 0 or 1 per door
  const [visit, setVisit] = useState(null); // { piso, doors: [index in the floor], flips }
  const [n, setN] = useState(0);
  const [opened, setOpened] = useState(null);
  const [good, setGood] = useState([]);
  const [missed, setMissed] = useState([]);
  const [over, setOver] = useState(false);
  const next = useRef(null);

  useEffect(() => {
    if (!uid) return;
    getDoc(doc(db, 'pasapalabra_scores', `hotel_${uid}`))
      .then((d) => setLuces(d.data()?.luces?.length === TOTAL ? d.data().luces : DARK))
      .catch((err) => {
        console.error('Error loading the hotel:', err);
        setLuces(DARK);
      });
  }, [uid]);
  useEffect(() => {
    if (opened !== null) next.current?.focus();
  }, [opened]);

  if (status !== 'ready' || !luces) return <Closed status={status === 'ready' ? 'loading' : status} />;

  // A floor starts with the windows still dark; once they're all lit, the whole floor again.
  const enter = (piso) => {
    const dark = PISOS[piso].puertas.map((_, i) => i).filter((i) => luces[piso * 10 + i] !== '1');
    const doors = dark.length ? dark : PISOS[piso].puertas.map((_, i) => i);
    // The last floor is a story, so it stays in order.
    setVisit({ piso, doors: piso === PISOS.length - 1 ? doors : shuffled(doors), flips: doors.map(() => Math.random() < 0.5) });
    setN(0);
    setOpened(null);
    setGood([]);
    setMissed([]);
    setOver(false);
  };
  const { piso } = visit || {};
  const i = visit?.doors[n];
  const puerta = visit && PISOS[piso].puertas[i];
  const forms = puerta && (visit.flips[n] ? [puerta[2], puerta[1]] : [puerta[1], puerta[2]]);
  const right = puerta && forms.indexOf(answer(puerta));

  const open = (k) => {
    if (opened !== null) return;
    setOpened(k);
    if (k === right) setGood([...good, i]);
    else setMissed([...missed, puerta]);
  };
  const go = () => {
    if (n + 1 < visit.doors.length) {
      setN(n + 1);
      setOpened(null);
      return;
    }
    const now = [...luces];
    const fresh = good.filter((x) => now[piso * 10 + x] !== '1');
    fresh.forEach((x) => { now[piso * 10 + x] = '1'; });
    const saved = now.join('');
    setLuces(saved);
    setOver(true);
    saveRun(lit(saved), fresh.length, { luces: saved });
  };

  const shown = visit && !over && opened !== null;
  const [before, after] = puerta ? puerta[0].split('_') : [];

  return (
    <div className="fixed inset-0 overflow-y-auto bg-[#141b30] px-4 text-left pt-5 pb-16 text-white">
      {pointsFlash && <PointsIndicator {...pointsFlash} />}
      <div className="mx-auto max-w-5xl">
        {visit ? <button type="button" onClick={() => setVisit(null)} className="mb-3 min-h-11 font-bold hover:underline">← El ascensor</button> : <Link to="/recreo" className="mb-3 inline-block py-2 font-bold text-white hover:underline">← El Recreo</Link>}
        {!visit ? (
          <div className="grid items-start gap-8 md:grid-cols-[1fr_1.1fr]">
            <div>
              <h1 className="text-4xl! font-black! tracking-tight! text-white! m-0!">Hotel Cien Puertas</h1>
              <p className="mt-2! mb-4! text-lg">Dos puertas y una sola lleva a una habitación. ¿Pretérito o imperfecto? Cada puerta que abres bien enciende una ventana.</p>
              <Edificio luces={luces} className="mx-auto w-full max-w-sm" />
              <p className="mt-3! text-center text-xl font-black">{lit(luces)} de {TOTAL} ventanas</p>
            </div>
            <ol className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Los pisos del hotel">
              {PISOS.map((p, k) => ({ p, k })).reverse().map(({ p, k }) => {
                const on = lit(luces.slice(k * 10, k * 10 + 10));
                return (
                  <li key={k}>
                    <button type="button" onClick={() => enter(k)} className="flex min-h-13 w-full items-center gap-4 rounded-xl bg-[#26324f] px-4 py-2 text-left text-white hover:bg-[#33426a]">
                      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg font-black ${on === 10 ? 'bg-[#ffd95a] text-stone-900' : 'ring-2 ring-[#ffd95a] ring-inset'}`}>{k + 1}</span>
                      <span className="flex-1 text-lg font-bold">{p.nombre}</span>
                      <span className="tabular-nums">{on} de 10</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        ) : over ? (
          <div className="mx-auto max-w-lg rounded-2xl bg-white p-6 text-stone-900">
            <h1 className="text-3xl! font-black! tracking-tight! text-stone-900! m-0!">{missed.length ? `${good.length} de ${visit.doors.length} puertas` : '¡Todas las puertas!'}</h1>
            <p className="mt-1! mb-4! text-lg">Piso {piso + 1}: {lit(luces.slice(piso * 10, piso * 10 + 10))} de 10 ventanas encendidas. En todo el hotel, {lit(luces)}.</p>
            {missed.length > 0 && (
              <>
                <h2 className="text-lg! font-black! text-stone-900! mb-1!">Para repasar</h2>
                <ul className="mt-0 mb-5 list-none space-y-3 p-0">{missed.map((p) => <li key={p[0]}><b>{full(p)}</b><span lang="en" className="block">{RAZONES[p[4]]}</span></li>)}</ul>
              </>
            )}
            <div className="flex flex-wrap gap-3">
              {missed.length > 0 ? <button type="button" onClick={() => enter(piso)} className={GO}>Abrir las que faltan</button> : piso < PISOS.length - 1 && <button type="button" onClick={() => enter(piso + 1)} className={GO}>Subir al piso {piso + 2}</button>}
              <button type="button" onClick={() => setVisit(null)} className="min-h-12 rounded-xl px-5 text-lg font-bold ring-2 ring-stone-900 hover:bg-stone-100">El ascensor</button>
            </div>
            <TopTen title="Más ventanas encendidas" rows={run.leaderboard} uid={run.uid} />
          </div>
        ) : (
          <div className="text-center">
            <p className="m-0! font-bold text-[#ffd95a]">Piso {piso + 1}, {PISOS[piso].nombre}. Puerta {n + 1} de {visit.doors.length}</p>
            <p className="mx-auto! my-5! max-w-3xl text-2xl font-black text-white sm:text-4xl">{before}<span className={`inline-block min-w-28 border-b-4 border-[#ffd95a] ${shown ? 'text-[#ffd95a]' : 'text-transparent'}`}>{shown ? answer(puerta) : '…'}</span>{after}</p>
            <Puertas key={`${piso}-${i}-${n}`} forms={forms} number={(piso + 1) * 100 + i + 1} opened={opened} right={right} room={i + piso} onOpen={open} />
            <div aria-live="polite" className="mx-auto mt-5 min-h-28 max-w-2xl">
              {shown && (
                <>
                  <p className="m-0! mb-3! text-lg"><b>{opened === right ? 'Bien. ' : 'Una pared. '}</b><span lang="en">{RAZONES[puerta[4]]}</span></p>
                  <button ref={next} type="button" onClick={go} className={GO}>{n + 1 < visit.doors.length ? 'Siguiente puerta' : 'Volver al pasillo'}</button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
