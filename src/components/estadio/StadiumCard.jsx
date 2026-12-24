import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useActiveTheme } from '../../context/ThemeContext';
import useStandings, { PERIODS } from '../../hooks/useStandings';
import { resolveCardTheme } from '../../utils/resolveCardTheme';
import { resolveOverrideMain } from '../../utils/resolveOverrideColor';
import { formatWeekLabel } from '../../utils/pointsHelper';
import { CardCornerDecoration, CardOverlay } from '../CardDecorations';
import Scoreboard from './Scoreboard';

// The top three of the week, the month and the year on an old scoreboard, and the
// student's own place in each. The rest is in the stadium.
export default function StadiumCard({ course }) {
  const { currentUser } = useAuth();
  const { theme } = useActiveTheme() || {};
  const { overlay, cornerDecoration } = resolveCardTheme(theme, 'leaderboard');
  const paint = resolveOverrideMain(theme?.styles?.cardOverrides?.leaderboard);
  const { loading, tables, now, winners } = useStandings(course);
  const last = winners?.find((w) => w.period === 'weekly');

  return (
    <div className="relative overflow-hidden rounded-2xl bg-[#16382a] p-1.5 text-[#fbf3dc] shadow-lg" style={{ border: `6px solid ${paint || '#e9dfc4'}` }}>
      <CardOverlay overlay={overlay} />
      <CardCornerDecoration decoration={cornerDecoration} />
      <div className="relative rounded-lg border-2 border-[#fbf3dc]/30 p-3 text-left">
        <h3 className="text-center text-2xl! font-black! tracking-tight! text-[#fbf3dc]! m-0!">Marcador</h3>
        {loading ? (
          <p className="py-6 text-center text-[#cfe0c9]">Subiendo los números…</p>
        ) : (
          PERIODS.map(({ key, title }) => (
            <section key={key} className="mt-3 border-t-2 border-[#fbf3dc]/20 pt-2.5">
              <h4 className="text-lg! font-black! text-[#f4cf5d]! m-0! mb-2!">{title}</h4>
              <Scoreboard
                key={now[key]}
                id={`marcador:${course}${key === 'weekly' ? '' : `:${key}`}`}
                rows={tables[key].filter((r) => r.place <= 3 || r.uid === currentUser?.uid)}
                me={currentUser?.uid}
                empty={
                  <div className="rounded bg-black/25 px-3 py-3">
                    <p>{key === 'weekly' ? 'Saque inicial: los primeros puntos de la semana pueden ser tuyos.' : 'Todavía nadie tiene puntos.'}</p>
                    {key === 'weekly' && last && (
                      <p className="mt-2! text-[#cfe0c9]">
                        Ganó la semana del {formatWeekLabel(last.key)}: <strong className="text-[#f4cf5d]">{last.top[0].name}</strong>
                      </p>
                    )}
                  </div>
                }
              />
            </section>
          ))
        )}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Link to={`/estadio/${course}`} className="rounded-lg bg-[#fbf3dc] px-2 py-3 text-center font-bold text-stone-950 hover:bg-white">Estadio</Link>
          <Link to={`/salon-de-la-fama/${course}`} className="rounded-lg px-2 py-3 text-center font-bold ring-2 ring-[#fbf3dc]/50 hover:bg-white/10">Trofeos</Link>
        </div>
      </div>
    </div>
  );
}
