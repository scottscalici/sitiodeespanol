import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import useDone from '../hooks/useDone';
import useTablas from '../hooks/useTablas';
import { longDate } from '../utils/examFlights';
import { FRAME, linesOf, shortTitle } from '../utils/loteria';
import { claimPrizes, hasPrizes } from '../utils/loteriaPrizes';
import Bean from '../components/loteria/Bean';
import LoteriaCard from '../components/loteria/LoteriaCard';
import { PrizeList, PrizeWon } from '../components/loteria/Prizes';
import Kermes from '../components/scenes/Kermes';

const STYLES = `
.bean-landing { animation: bean .5s cubic-bezier(.5,0,.8,.5) both; }
.loteria-call { animation: loteria-call .6s cubic-bezier(.2,1.5,.4,1) .5s both; }
.loteria-paper { position: absolute; top: -8%; width: 12px; height: 16px; opacity: 0; animation: loteria-paper 2.4s linear .5s 1 both; }
@keyframes bean { from { transform: translateY(-70px) rotate(80deg); opacity: 0; } 70% { transform: none; opacity: 1; } 85% { transform: translateY(-6px) rotate(-8deg); } to { transform: none; } }
@keyframes loteria-call { from { transform: scale(.3) rotate(-10deg); opacity: 0; } to { transform: rotate(-2deg); opacity: 1; } }
@keyframes loteria-paper { 0% { opacity: 1; transform: none; } 80% { opacity: 1; } 100% { opacity: 0; transform: translateY(620px) rotate(500deg); } }
@media (prefers-reduced-motion: reduce) { .bean-landing, .loteria-call { animation: none; } .loteria-call { transform: rotate(-2deg); } .loteria-paper { display: none; } }
`;
const BUTTON = 'inline-block rounded-xl px-6 py-3.5 text-center font-black';

// The student's lotería: today's curiosidad, and a tabla of the ones their class
// has had. A bean means done, whatever the score.
export default function LoteriaPage() {
  const { userData, refreshUserData } = useAuth();
  const { today, all, had, owed, placed, tablas, started, latest, hasBean, placeBean, loaded: dealt } = useTablas();
  // The beans each tabla had the last time it was seen, so only new ones land.
  const seen = useDone('tablas');
  const [fresh, setFresh] = useState(false); // the profile was read again: a quiz may have just ended
  const [openId, setOpenId] = useState(null);
  const [tabla, setTabla] = useState(null);
  const [news, setNews] = useState({ beans: [], lines: [] });
  const [prizes, setPrizes] = useState([]);
  const claiming = useRef(false);
  const top = useRef(null);

  useEffect(() => {
    Promise.resolve(refreshUserData()).finally(() => setFresh(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = tabla ?? latest;
  const cells = tablas[current] || [];
  const inTabla = cells.filter((c) => c?.fecha);
  const withBean = inTabla.filter((c) => hasBean(c.id)).map((c) => c.id);
  const lines = linesOf(cells, hasBean);
  const loaded = dealt && fresh;

  const todays = had.filter((item) => item.fecha === today);
  const featured = had.find((i) => i.id === openId) || todays.find((i) => !hasBean(i.id)) || todays[0] || null;

  // Compares the tabla with how it looked last time. The first visit ever only
  // takes note, so nobody gets a party for rows from September.
  const beanKey = withBean.join();
  useEffect(() => {
    if (!loaded || !cells.length) return;
    const before = seen.done[current] || (Object.keys(seen.done).length ? [] : withBean);
    if (seen.done[current]?.join() === beanKey) return;
    const oldLines = linesOf(cells, (id) => before.includes(id));
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNews({ beans: withBean.filter((id) => !before.includes(id)), lines: Object.keys(lines).filter((name) => !oldLines[name]) });
    seen.mark(current, withBean);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, current, beanKey]);

  // Prizes are given by themselves as soon as the page knows about them. If saving
  // fails they stay owed, for the next visit.
  const owedKey = owed.map((o) => `${o.tabla}${o.line}${o.full}`).join();
  useEffect(() => {
    if (!loaded || !owedKey || claiming.current) return;
    claiming.current = true;
    claimPrizes(userData, all, owed, placed)
      .then(async (given) => {
        setPrizes((now) => [...now, ...given]);
        await refreshUserData();
        claiming.current = false;
      })
      .catch((err) => console.error('Error giving the lotería prizes:', err));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, owedKey]);

  const newCells = new Set(news.lines.flatMap((name) => lines[name] || []));
  const lineCells = new Set(Object.values(lines).flat());

  const open = (id) => {
    setOpenId(id);
    top.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen relative font-sans text-white">
      <style>{STYLES}</style>
      <Kermes />
      <div className="relative z-10 mx-auto w-full max-w-4xl px-4 pt-24 pb-16 text-left space-y-12">
        <div className="flex items-center justify-between gap-4">
          <Link to="/" className="font-bold text-rose-100 hover:text-white">← Volver al Dashboard</Link>
        </div>

        {prizes.length > 0 && <PrizeWon prizes={prizes} section={userData?.section} />}

        <section ref={top} className="scroll-mt-4">
          {!loaded ? (
            <p className="text-lg text-rose-100">Barajando las cartas…</p>
          ) : featured ? (
            <div className="grid items-center gap-6 md:grid-cols-[minmax(0,20rem)_1fr] md:gap-10">
              <div className="relative mx-auto aspect-[3/4] w-full max-w-[18rem] md:max-w-none">
                <LoteriaCard key={featured.id} item={featured} big>
                  {hasBean(featured.id) && <Bean landing={news.beans.includes(featured.id)} className="absolute bottom-24 right-8 w-24" style={{ rotate: '-14deg' }} />}
                </LoteriaCard>
              </div>
              <div>
                <p className="text-lg font-bold text-amber-200">{featured.fecha === today ? 'La carta de hoy' : `De tu clase del ${longDate(featured.fecha)}`}</p>
                <h1 className="text-3xl! sm:text-4xl! font-black! tracking-tight! leading-tight! text-white! m-0! break-words">{shortTitle(featured)}</h1>
                {featured.student_note && <p className="mt-3! text-lg leading-relaxed text-rose-50 whitespace-pre-line">{featured.student_note}</p>}
                <div className="mt-6 flex flex-wrap items-center gap-4">
                  {featured.questions?.length > 0 ? (
                    <Link to={`/curiosidad-quiz/${featured.id}`} className={`${BUTTON} ${hasBean(featured.id) ? 'text-white ring-2 ring-white/60 hover:bg-white/10' : 'bg-amber-300 text-stone-950 hover:bg-amber-200'}`}>
                      {hasBean(featured.id) ? 'Jugar otra vez' : 'Ponte a prueba'}
                    </Link>
                  ) : (
                    !hasBean(featured.id) && (
                      <button type="button" onClick={() => placeBean(featured.id)} className={`${BUTTON} bg-amber-300 text-stone-950 hover:bg-amber-200`}>
                        Ya la vi: poner un frijol
                      </button>
                    )
                  )}
                  {hasBean(featured.id) && <p className="font-bold text-amber-200">Ya tiene su frijol</p>}
                </div>
              </div>
            </div>
          ) : (
            <div>
              <h1 className="text-3xl! sm:text-4xl! font-black! tracking-tight! text-white! m-0!">Hoy no hay carta nueva</h1>
              <p className="mt-2! text-lg text-rose-100">{had.some((i) => !hasBean(i.id)) ? 'Toca una carta sin frijol en tu tabla y juega con ella.' : had.length ? 'Tu tabla está al día. Puedes repetir la que quieras.' : 'Tu tabla se llena con las curiosidades de tu clase.'}</p>
            </div>
          )}
        </section>

        {loaded && cells.length > 0 && (
          <section aria-label="Mi tabla" className="mx-auto max-w-2xl">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
              <div>
                <h2 className="text-2xl! font-black! text-white! m-0!">Mi tabla</h2>
                <p className="text-rose-100">
                  {withBean.length} de {inTabla.length} con frijol. Cuatro en línea y ¡lotería!
                </p>
              </div>
              {started > 1 && (
                <div className="flex gap-2">
                  {Array.from({ length: started }, (_, i) => (
                    <button key={i} type="button" onClick={() => { setNews({ beans: [], lines: [] }); setTabla(i); }} aria-pressed={i === current} className={`min-h-11 rounded-lg px-4 font-bold ${i === current ? 'bg-white text-stone-900' : 'bg-white/15 hover:bg-white/25'}`}>
                      Tabla {i + 1}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="relative rounded-2xl bg-[#f3d9a4] p-2 shadow-2xl sm:p-4">
              <ul className="m-0 grid list-none grid-cols-4 gap-1.5 p-0 sm:gap-3">
                {cells.map((item, i) => {
                  if (!item?.fecha) {
                    return (
                      <li key={i} className="aspect-[3/4] rounded-md" aria-hidden="true" style={{ background: `repeating-linear-gradient(45deg, #ffffff30 0 6px, transparent 6px 12px), ${FRAME[i % FRAME.length]}`, opacity: 0.45 }} />
                    );
                  }
                  const bean = hasBean(item.id);
                  return (
                    <li key={item.id} className="aspect-[3/4]">
                      <button type="button" onClick={() => open(item.id)} aria-label={`${shortTitle(item)}${bean ? ', con frijol' : ', sin frijol'}`} data-line={lineCells.has(i) || undefined} className="block h-full w-full rounded-md transition-transform hover:-translate-y-0.5" style={{ boxShadow: newCells.has(i) ? '0 0 0 4px #b4234c, 0 0 0 7px #ffd34d' : item.fecha === today && !bean ? '0 0 0 4px #ffb300' : undefined }}>
                        <LoteriaCard item={item}>
                          {bean && <Bean landing={news.beans.includes(item.id)} className="absolute left-1/2 top-[38%] w-3/5 max-w-20" style={{ marginLeft: '-30%', rotate: `${((item.dia * 37) % 60) - 30}deg` }} />}
                        </LoteriaCard>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {news.lines.length > 0 && (
                <>
                  <p role="status" className="loteria-call absolute -top-12 left-1/2 m-0 -ml-28 w-56 rounded-xl bg-[#b4234c] py-2 text-center text-4xl font-black text-[#ffe08a] shadow-xl ring-4 ring-[#ffe08a] pointer-events-none">¡Lotería!</p>
                  <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none">
                    {Array.from({ length: 16 }, (_, i) => (
                      <span key={i} className="loteria-paper" style={{ left: `${(i * 37) % 100}%`, background: FRAME[i % FRAME.length], animationDelay: `${0.5 + (i % 5) * 0.18}s` }} />
                    ))}
                  </div>
                </>
              )}
            </div>
            {hasPrizes(current) && <PrizeList won={userData?.progress?.loteria?.[current]} section={userData?.section} />}
          </section>
        )}
      </div>
    </div>
  );
}
