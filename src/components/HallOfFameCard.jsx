import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { getCachedCollection, getCachedQuery } from '../utils/firestoreCache';
import { formatWeekLabel, formatMonthLabel } from '../utils/pointsHelper';
import { useActiveTheme } from '../context/ThemeContext';
import { resolveCardTheme } from '../utils/resolveCardTheme';
import { resolveOverrideMain } from '../utils/resolveOverrideColor';
import { CardCornerDecoration, CardOverlay } from './CardDecorations';
import StudentAvatar from './StudentAvatar';
import AvatarPreviewModal from './AvatarPreviewModal';

const MEDALS = ['🥇', '🥈', '🥉'];

const HallOfFameCard = ({ course }) => {
  const navigate = useNavigate();
  const { theme } = useActiveTheme() || {};
  const themeColor = resolveOverrideMain(theme?.styles?.cardOverrides?.leaderboard);
  // Dark surface with a gradient-text heading, not resolveCardTheme's
  // gradient-fill background — only its decoration/overlay layers are used
  // here, same as the other dark tile cards. Same `leaderboard` key as
  // LeaderboardCard.jsx — both represent the same themeable concept.
  const cardTheme = resolveCardTheme(theme, 'leaderboard');
  const [lastWeek, setLastWeek] = useState(null);
  const [lastMonth, setLastMonth] = useState(null);
  const [allTimeLeader, setAllTimeLeader] = useState(null);
  const [avatarByUid, setAvatarByUid] = useState({});
  const [loading, setLoading] = useState(true);
  const [previewStudent, setPreviewStudent] = useState(null);
  const openPreview = (e, student) => {
    e.stopPropagation();
    setPreviewStudent(student);
  };

  useEffect(() => {
    if (!course) return;
    let cancelled = false;

    const fetchHallOfFame = async () => {
      setLoading(true);
      try {
        // 'users' is a scoped, per-course query (not a full collection
        // scan) since it grows across every course/section/year a teacher
        // has ever taught — see LeaderboardCard for the same pattern.
        // Cached per-course, so this reuses LeaderboardCard's fetch.
        const [allHistory, allUsers] = await Promise.all([
          getCachedCollection('leaderboard_history'),
          getCachedQuery(`users:course:${course}`, () =>
            getDocs(query(collection(db, 'users'), where('role', '==', 'student'), where('course', '==', course)))
          ),
        ]);

        const forCourse = allHistory.filter((h) => h.course === course);
        const weeklyDocs = forCourse.filter((h) => h.period === 'weekly');
        const monthlyDocs = forCourse.filter((h) => h.period === 'monthly');
        weeklyDocs.sort((a, b) => b.key.localeCompare(a.key));
        monthlyDocs.sort((a, b) => b.key.localeCompare(a.key));

        const leader = allUsers
          .filter((s) => !s.independent)
          .map((s) => {
            const lastInitial = s.lastName ? `${s.lastName.trim().charAt(0).toUpperCase()}.` : '';
            const name = [s.firstName, lastInitial].filter(Boolean).join(' ') || s.email || 'Estudiante';
            return { uid: s.id, name, points: s.total_points || s.current_path_points || 0, avatarConfig: s.avatarConfig || null };
          })
          .filter((s) => s.points > 0)
          .sort((a, b) => b.points - a.points)[0] || null;

        // A past week/month's top 3 (leaderboard_history) only stores
        // name+points, never avatarConfig — look up each uid's CURRENT
        // avatar here instead of freezing one into that snapshot, since an
        // avatar is an ongoing personalization, not a point-in-time record.
        const avatars = {};
        allUsers.forEach((s) => { avatars[s.id] = s.avatarConfig || null; });

        if (!cancelled) {
          setLastWeek(weeklyDocs[0] || null);
          setLastMonth(monthlyDocs[0] || null);
          setAllTimeLeader(leader);
          setAvatarByUid(avatars);
        }
      } catch (err) {
        console.error('Error loading hall of fame:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchHallOfFame();
    return () => { cancelled = true; };
  }, [course]);

  const hasContent = lastWeek || lastMonth || allTimeLeader;

  const goToFullPage = () => navigate(`/salon-de-la-fama/${course}`);

  return (
    <div
      role="link"
      tabIndex={0}
      aria-label="Salón de la Fama"
      className="relative overflow-hidden block bg-slate-900 border-2 border-slate-800 rounded-2xl p-5 shadow-lg hover:border-amber-500/50 transition-colors cursor-pointer"
      style={themeColor ? { borderColor: themeColor } : undefined}
      onClick={goToFullPage}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        goToFullPage();
      }}
    >
      <CardOverlay overlay={cardTheme.overlay} />
      <CardCornerDecoration decoration={cardTheme.cornerDecoration} />
      <div className="flex items-center justify-between mb-3">
        <h3
          className="font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-yellow-300 uppercase tracking-widest text-lg"
          style={themeColor ? { backgroundImage: `linear-gradient(to right, ${themeColor}, ${theme?.styles?.accent || themeColor})` } : undefined}
        >
          🏅 Salón de la Fama
        </h3>
        <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Ver todo →</span>
      </div>

      {loading ? (
        <p className="text-xs text-slate-500 italic text-center py-4">Cargando...</p>
      ) : !hasContent ? (
        <p className="text-xs text-slate-500 italic text-center py-4">
          Todavía no hay campeones. ¡Podrías ser el primero!
        </p>
      ) : (
        <div className="space-y-3">
          {allTimeLeader && (
            <div className="flex items-center gap-3 rounded-lg px-3 py-2 bg-amber-500/10 border border-amber-500/30">
              <span className="text-lg shrink-0">👑</span>
              <button
                type="button"
                onClick={(e) => openPreview(e, allTimeLeader)}
                className="shrink-0 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                aria-label={`Ver el avatar de ${allTimeLeader.name} más grande`}
              >
                <StudentAvatar avatarConfig={allTimeLeader.avatarConfig} uid={allTimeLeader.uid} size={24} />
              </button>
              <span className="flex-1 min-w-0 truncate text-xs font-bold text-amber-300">{allTimeLeader.name}</span>
              <span className="text-xs font-black text-amber-400 shrink-0">{allTimeLeader.points.toLocaleString()}</span>
            </div>
          )}

          {lastWeek && (
            <div>
              <p className="text-[9px] font-black uppercase tracking-widest text-slate-500 mb-1">
                Semana Pasada · {formatWeekLabel(lastWeek.key)}
              </p>
              <ul className="space-y-1">
                {lastWeek.top.map((s, i) => (
                  <li key={s.uid} className="flex items-center gap-2 text-xs">
                    <span className="w-4 text-center shrink-0">{MEDALS[i]}</span>
                    <button
                      type="button"
                      onClick={(e) => openPreview(e, { ...s, avatarConfig: avatarByUid[s.uid] })}
                      className="shrink-0 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      aria-label={`Ver el avatar de ${s.name} más grande`}
                    >
                      <StudentAvatar avatarConfig={avatarByUid[s.uid]} uid={s.uid} size={20} />
                    </button>
                    <span className="flex-1 min-w-0 truncate font-bold text-slate-200">{s.name}</span>
                    <span className="font-black text-slate-400 shrink-0">{s.points}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {lastMonth && (
            <div>
              <p className="text-[9px] font-black uppercase tracking-widest text-slate-500 mb-1">
                Mes Pasado · {formatMonthLabel(lastMonth.key)}
              </p>
              <ul className="space-y-1">
                {lastMonth.top.map((s, i) => (
                  <li key={s.uid} className="flex items-center gap-2 text-xs">
                    <span className="w-4 text-center shrink-0">{MEDALS[i]}</span>
                    <button
                      type="button"
                      onClick={(e) => openPreview(e, { ...s, avatarConfig: avatarByUid[s.uid] })}
                      className="shrink-0 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      aria-label={`Ver el avatar de ${s.name} más grande`}
                    >
                      <StudentAvatar avatarConfig={avatarByUid[s.uid]} uid={s.uid} size={20} />
                    </button>
                    <span className="flex-1 min-w-0 truncate font-bold text-slate-200">{s.name}</span>
                    <span className="font-black text-slate-400 shrink-0">{s.points}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {previewStudent && (
        <AvatarPreviewModal
          avatarConfig={previewStudent.avatarConfig}
          uid={previewStudent.uid}
          name={previewStudent.name}
          onClose={() => setPreviewStudent(null)}
        />
      )}
    </div>
  );
};

export default HallOfFameCard;
