import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import useStandings, { PERIODS } from '../hooks/useStandings';
import { formatMonthLabel, formatWeekLabel } from '../utils/pointsHelper';
import { lastSeen, saveSeen } from '../utils/lastSeen';
import AvatarPreviewModal from '../components/AvatarPreviewModal';
import StudentAvatar from '../components/StudentAvatar';
import OldStadium from '../components/scenes/OldStadium';
import Scoreboard from '../components/estadio/Scoreboard';
import Trophy from '../components/estadio/Trophy';

const STYLES = `
.trophy-new { animation: trophy-new .8s cubic-bezier(.3,1.4,.5,1) .3s both; }
@keyframes trophy-new { from { transform: translateY(-46px); opacity: 0; } to { transform: none; opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .trophy-new { animation: none; } }
`;
const points = (n) => `${n.toLocaleString('es')} puntos`;
const periodName = (w) => (w.period === 'weekly' ? `Semana del ${formatWeekLabel(w.key)}` : formatMonthLabel(w.key));
const idOf = (w) => `${w.period}-${w.key}`;
const WEEKS_SHOWN = 6;
const WIDE = window.matchMedia('(min-width: 1024px)');
const onWide = (redraw) => {
  WIDE.addEventListener('change', redraw);
  return () => WIDE.removeEventListener('change', redraw);
};

const Plaque = ({ children }) => (
  <div className="w-full rounded-sm bg-gradient-to-b from-[#f2d88a] to-[#c89b38] px-3 py-2 text-center text-[#3c2606] shadow-md ring-1 ring-[#7d5a14]">{children}</div>
);

// The winner's cup with its plaque, and who came second and third.
const Win = ({ win, fresh, avatars, onAvatar }) => {
  const [first, ...rest] = win.top;
  return (
    <li className="flex flex-col items-center">
      <div className={`flex flex-col items-center w-full ${fresh ? 'trophy-new' : ''}`}>
        <Trophy className={win.period === 'monthly' ? 'h-36' : 'h-28'} />
        <Plaque>
          <span className="block text-sm font-semibold">{periodName(win)}</span>
          <button type="button" onClick={() => onAvatar(first)} aria-label={`Ver el avatar de ${first.name}`} className="mx-auto flex max-w-full items-center justify-center gap-2 py-1 text-lg font-black leading-tight">
            <StudentAvatar avatarConfig={avatars[first.uid]} uid={first.uid} size={30} />
            <span className="min-w-0 break-words">{first.name}</span>
          </button>
          <span className="block font-semibold">{points(first.points)}</span>
        </Plaque>
      </div>
      {rest.length > 0 && (
        <ol start={2} className="m-0 w-full list-none p-0 pt-2 text-[#f3e3c8]">
          {rest.map((s, i) => (
            <li key={s.uid} className="flex items-center gap-2 py-0.5">
              <Trophy place={i + 1} className="h-7 shrink-0" />
              <span className="min-w-0 flex-1 break-words">{s.name}</span>
              <span className="font-bold">{s.points.toLocaleString('es')}</span>
            </li>
          ))}
        </ol>
      )}
    </li>
  );
};

const Records = ({ title, winners }) => {
  const best = winners.flatMap((w) => w.top.map((s) => ({ ...s, when: w }))).sort((a, b) => b.points - a.points).slice(0, 5);
  if (!best.length) return null;
  return (
    <div className="rounded-xl bg-black/25 p-5">
      <h3 className="mb-3! text-xl! font-black! text-[#f4cf5d]!">{title}</h3>
      <ol className="m-0 list-none space-y-3 p-0">
        {best.map((s) => (
          <li key={`${idOf(s.when)}${s.uid}`} className="flex items-baseline justify-between gap-3">
            <span className="min-w-0">
              <strong className="break-words">{s.name}</strong>
              <span className="block text-[#e0cba8]">{periodName(s.when)}</span>
            </span>
            <strong className="shrink-0 text-[#f4cf5d]">{s.points.toLocaleString('es')}</strong>
          </li>
        ))}
      </ol>
    </div>
  );
};

const topThree = (win) => win.top.map((s) => `${s.name} (${s.points.toLocaleString('es')})`).join(', ');

// One panel of the scoreboard: the week, the month or the year.
const Table = ({ period: { key, title }, rows, last, now, courseId, me, ...avatarProps }) => {
  const mine = rows.find((r) => r.uid === me);
  return (
    <section>
      <h2 className="text-xl! font-black! text-[#f4cf5d]! m-0!">{title}</h2>
      <p className="mb-3! text-[#cfe0c9]">{key === 'weekly' ? formatWeekLabel(now) : key === 'monthly' ? formatMonthLabel(now) : 'Todos los puntos'}</p>
      <Scoreboard
        id={`estadio:${courseId}:${key}`}
        rows={rows.slice(0, 10)}
        me={me}
        {...avatarProps}
        empty={
          <div className="rounded bg-black/25 px-4 py-8 text-center">
            <p className="text-4xl font-black">0 – 0</p>
            <p className="mt-2! text-lg font-bold">¡Saque inicial!</p>
            <p>Todavía nadie tiene puntos. Los primeros pueden ser tuyos.</p>
          </div>
        }
      />
      {mine?.place > 10 && (
        <p className="mt-3! rounded bg-[#f4cf5d] px-3 py-2.5 font-bold text-stone-950">
          Tú: puesto {mine.place}, con {points(mine.points)}. Solo tú ves esto.
        </p>
      )}
      {!rows.length && last && (
        <p className="mt-4!">
          Resultado final, {periodName(last).toLowerCase()}: <strong className="text-[#f4cf5d]">{topThree(last)}</strong>
        </p>
      )}
    </section>
  );
};

// The club: the scoreboard on the pitch, and under the stand, the trophy room
// (which is also where /salon-de-la-fama opens).
export default function EstadioPage() {
  const { courseId } = useParams();
  const { pathname } = useLocation();
  const { currentUser } = useAuth();
  const { loading, tables, streaks, winners, avatars, now } = useStandings(courseId);
  // Side by side when there's room for the three; otherwise one at a time.
  const wide = useSyncExternalStore(onWide, () => WIDE.matches);
  const [period, setPeriod] = useState('weekly');
  const [preview, setPreview] = useState(null);
  const [allWeeks, setAllWeeks] = useState(false);
  const [seenWins] = useState(() => lastSeen(`trofeos:${courseId}`));
  const room = useRef(null);
  const wantsRoom = pathname.startsWith('/salon-de-la-fama');

  useEffect(() => {
    if (!loading) saveSeen(`trofeos:${courseId}`, winners.map(idOf));
  }, [loading, winners, courseId]);
  useEffect(() => {
    if (!loading && wantsRoom) room.current?.scrollIntoView({ block: 'start' });
  }, [loading, wantsRoom]);

  if (loading) {
    return (
      <div className="relative min-h-screen bg-[#3a2115] text-white">
        <OldStadium />
        <p className="relative z-10 pt-28 text-center text-lg font-bold">Abriendo el estadio…</p>
      </div>
    );
  }

  const weeks = winners.filter((w) => w.period === 'weekly');
  const months = winners.filter((w) => w.period === 'monthly');
  const leader = tables.total[0];
  const isNew = (w) => Boolean(seenWins) && !seenWins.includes(idOf(w));
  const shared = { avatars, onAvatar: setPreview };

  return (
    <div className="relative min-h-screen font-sans text-white">
      <style>{STYLES}</style>
      <div aria-hidden="true" className="absolute inset-y-0 w-screen" style={{ left: 'calc(50% - 50vw)', background: 'repeating-linear-gradient(90deg, #00000022 0 3px, transparent 3px 120px), linear-gradient(#52301c, #2e190e)' }} />
      <OldStadium />
      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 pt-5 pb-16 text-left">
        <Link to="/" className="font-bold text-white [text-shadow:0_1px_4px_rgb(0_0_0/.6)]">← Volver al Dashboard</Link>

        <section className="mx-auto mt-8 max-w-xl lg:max-w-none">
          <div className="relative z-10 rounded-xl border-8 border-[#e9dfc4] bg-[#16382a] p-4 text-[#fbf3dc] shadow-2xl sm:p-6">
            <h1 className="text-center text-3xl! sm:text-4xl! font-black! tracking-tight! text-[#fbf3dc]! m-0! mb-4!">Marcador</h1>
            {!wide && (
              <div className="mb-4 grid grid-cols-3 gap-1.5">
                {PERIODS.map((p) => (
                  <button key={p.key} type="button" onClick={() => setPeriod(p.key)} aria-pressed={p.key === period} className={`min-h-11 rounded px-1 font-bold leading-tight ${p.key === period ? 'bg-[#fbf3dc] text-stone-950' : 'bg-black/25 hover:bg-black/40'}`}>
                    {p.label}
                  </button>
                ))}
              </div>
            )}
            <div className="grid gap-5 lg:grid-cols-3 xl:gap-7">
              {PERIODS.filter((p) => wide || p.key === period).map((p) => (
                <Table key={p.key} period={p} rows={tables[p.key]} last={winners.find((w) => w.period === p.key)} now={now[p.key]} courseId={courseId} me={currentUser?.uid} {...shared} />
              ))}
            </div>
          </div>
          <div aria-hidden="true" className="mx-auto flex w-3/5 justify-between">
            <span className="h-14 w-4 bg-[#d8ccab]" />
            <span className="h-14 w-4 bg-[#c4b792]" />
          </div>
        </section>

        <div ref={room} className="mx-auto mt-6 max-w-5xl scroll-mt-4 space-y-12">
          {streaks.length > 0 && (
            <section className="mx-auto max-w-xl rounded-xl bg-black/30 p-5">
              <h2 className="mb-3! text-xl! font-black! text-white!">Rachas más largas</h2>
              <ol className="m-0 list-none space-y-2 p-0">
                {streaks.map((s) => (
                  <li key={s.uid} className="flex items-center gap-3">
                    <button type="button" onClick={() => setPreview(s)} aria-label={`Ver el avatar de ${s.name}`} className="shrink-0 rounded-full p-1">
                      <StudentAvatar avatarConfig={avatars[s.uid]} uid={s.uid} size={32} />
                    </button>
                    <span className="min-w-0 flex-1 font-bold break-words">{s.name}</span>
                    <span className="font-bold text-[#f4cf5d]">{s.points} {s.points === 1 ? 'día' : 'días'}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section aria-label="Sala de trofeos">
            <h2 className="text-center text-3xl! sm:text-4xl! font-black! tracking-tight! text-[#f4cf5d]! m-0!">Sala de trofeos</h2>
            {!winners.length && !leader && <p className="py-8 text-center text-lg text-[#f3e3c8]">Las vitrinas están vacías. El primer trofeo llega al terminar la semana.</p>}
            {leader && (
              <div className="mx-auto mt-6 flex max-w-xs flex-col items-center">
                <Trophy className="h-48" />
                <Plaque>
                  <span className="block font-semibold">Líder del año</span>
                  <button type="button" onClick={() => setPreview(leader)} aria-label={`Ver el avatar de ${leader.name}`} className="mx-auto flex items-center gap-2 py-1 text-2xl font-black leading-tight">
                    <StudentAvatar avatarConfig={avatars[leader.uid]} uid={leader.uid} size={40} />
                    {leader.name}
                  </button>
                  <span className="block font-semibold">{points(leader.points)}</span>
                </Plaque>
              </div>
            )}
          </section>
          {[['Campeones del mes', months], ['Campeones de la semana', allWeeks ? weeks : weeks.slice(0, WEEKS_SHOWN)]].map(
            ([title, list]) =>
              list.length > 0 && (
                <section key={title}>
                  <h2 className="mb-5! text-2xl! font-black! text-white!">{title}</h2>
                  <ul className="m-0 grid list-none grid-cols-1 gap-x-8 gap-y-10 p-0 min-[430px]:grid-cols-2 md:grid-cols-3">
                    {list.map((w) => <Win key={idOf(w)} win={w} fresh={isNew(w)} {...shared} />)}
                  </ul>
                </section>
              )
          )}
          {!allWeeks && weeks.length > WEEKS_SHOWN && (
            <button type="button" onClick={() => setAllWeeks(true)} className="rounded-lg bg-[#fbf3dc] px-5 py-3 font-bold text-stone-950 hover:bg-white">
              Ver las {weeks.length} semanas
            </button>
          )}
          {winners.length > 0 && (
            <section>
              <h2 className="mb-5! text-2xl! font-black! text-white!">Récords del club</h2>
              <div className="grid gap-5 sm:grid-cols-2">
                <Records title="Mejor semana" winners={weeks} />
                <Records title="Mejor mes" winners={months} />
              </div>
            </section>
          )}
        </div>
      </div>
      {preview && <AvatarPreviewModal avatarConfig={avatars[preview.uid]} uid={preview.uid} name={preview.name} onClose={() => setPreview(null)} />}
    </div>
  );
}
