import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useActiveTheme } from '../../context/ThemeContext';
import useStandings from '../../hooks/useStandings';
import { resolveCardTheme } from '../../utils/resolveCardTheme';
import { resolveOverrideMain } from '../../utils/resolveOverrideColor';
import { formatWeekLabel } from '../../utils/pointsHelper';
import { CardCornerDecoration, CardOverlay } from '../CardDecorations';
import Scoreboard from './Scoreboard';

// The week's top three on an old scoreboard. The rest is in the stadium.
export default function StadiumCard({ course }) {
  const { currentUser } = useAuth();
  const { theme } = useActiveTheme() || {};
  const { overlay, cornerDecoration } = resolveCardTheme(theme, 'leaderboard');
  const paint = resolveOverrideMain(theme?.styles?.cardOverrides?.leaderboard);
  const { loading, tables, now, winners } = useStandings(course);
  const week = tables?.weekly || [];
  const last = winners?.find((w) => w.period === 'weekly');
  const mine = week.findIndex((r) => r.uid === currentUser?.uid);

  return (
    <div className="relative overflow-hidden rounded-2xl bg-[#16382a] p-1.5 text-[#fbf3dc] shadow-lg" style={{ border: `6px solid ${paint || '#e9dfc4'}` }}>
      <CardOverlay overlay={overlay} />
      <CardCornerDecoration decoration={cornerDecoration} />
      <div className="relative rounded-lg border-2 border-[#fbf3dc]/30 p-3">
        <h3 className="text-center text-2xl! font-black! tracking-tight! text-[#fbf3dc]! m-0!">Marcador</h3>
        <p className="mb-3! text-center text-[#cfe0c9]">Esta semana</p>
        {loading ? (
          <p className="py-6 text-center text-[#cfe0c9]">Subiendo los números…</p>
        ) : (
          <Scoreboard
            key={now.weekly}
            id={`marcador:${course}`}
            rows={week.slice(0, 3)}
            me={currentUser?.uid}
            empty={
              <div className="rounded bg-black/25 px-3 py-5 text-center">
                <p className="text-xl font-black">0 – 0</p>
                <p className="mt-1!">Saque inicial: los primeros puntos de la semana pueden ser tuyos.</p>
                {last && (
                  <p className="mt-3! text-[#cfe0c9]">
                    Ganó la semana del {formatWeekLabel(last.key)}: <strong className="text-[#f4cf5d]">{last.top[0].name}</strong>
                  </p>
                )}
              </div>
            }
          />
        )}
        {mine > 2 && (
          <p className="mt-3! rounded bg-[#f4cf5d] px-3 py-2 font-bold text-stone-950">
            Tú: puesto {mine + 1}, con {week[mine].points.toLocaleString('es')} puntos
          </p>
        )}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Link to={`/estadio/${course}`} className="rounded-lg bg-[#fbf3dc] px-2 py-3 text-center font-bold text-stone-950 hover:bg-white">Estadio</Link>
          <Link to={`/salon-de-la-fama/${course}`} className="rounded-lg px-2 py-3 text-center font-bold ring-2 ring-[#fbf3dc]/50 hover:bg-white/10">Trofeos</Link>
        </div>
      </div>
    </div>
  );
}
