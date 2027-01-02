import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { getCachedDoc } from '../utils/firestoreCache';
import { getTitleForPoints, getAllEarnedBadges, isBadgeUpgrade, DEFAULT_TITLE_TIERS } from '../utils/gamification';
import { getPointsUntilNextChest } from '../utils/chests';
import BadgeIcon from './BadgeIcon';
import StudentAvatar from './StudentAvatar';
import TrophyCase from './TrophyCase';
import RewardCelebration from './RewardCelebration';
import ThemeUnlockToggle from './ThemeUnlockToggle';
import SeatPickPrompt from './SeatPickPrompt';
import { useActiveTheme } from '../context/ThemeContext';
import { sceneOf } from './temas/escenas';
import { parseHeaderGradientStyle } from '../utils/parseHeaderGradient';
import { getTextEffectStyle } from '../utils/textEffects';
import { darkenHex } from '../utils/color';
import { resolveOverrideMain } from '../utils/resolveOverrideColor';

// Pulled out to a plain top-level function (same reasoning as chests.js's
// pickRandomItem) — the purity rule flags a bare Date.now() call lexically
// inside a component body, even as a useState lazy initializer.
const getNow = () => Date.now();

// `last` = the last day this person may open; a student never goes past it.
const DaySelector = ({ day, onChange, last, className }) => {
  const go = (to) => onChange(Math.max(1, last ? Math.min(to, last) : to));
  // A mouse has the box's own little arrows.
  const arrow = (to, name, sign) => (
    <button
      type="button"
      aria-label={name}
      disabled={to < 1 || to > last}
      onClick={() => go(to)}
      className="flex h-11 w-14 items-center justify-center text-lg leading-none text-white active:bg-white/20 disabled:opacity-30 sm:w-11 sm:[@media(pointer:fine)]:hidden"
    >
      {sign}
    </button>
  );
  return (
    <div className={`${className} items-center bg-white/10 border border-white/20 shadow-sm rounded-xl backdrop-blur-sm`}>
      <span className="hidden sm:inline text-[10px] font-black uppercase tracking-wider text-slate-200">Ir al Día:</span>
      {arrow(Number(day) + 1, 'Día siguiente', '▲')}
      <input
        type="number"
        aria-label="Ir al día"
        min="1"
        max={last}
        value={day}
        onClick={(e) => e.target.select()}
        onChange={(e) => {
          const val = parseInt(e.target.value);
          if (val) go(val);
        }}
        className="w-14 bg-black/30 text-white border border-white/30 rounded-md px-1 py-1 font-bold text-center outline-none focus:ring-2 focus:ring-sky-400 transition-all"
      />
      {arrow(Number(day) - 1, 'Día anterior', '▼')}
    </div>
  );
};

const Header = ({
  liveDia,
  setLiveDia,
  maxAllowedDay,
  course,
  cal = [],
  isAdmin,
  onToggleCourse,
  previewSections = [],
  previewSectionId,
  onPreviewSection,
}) => {
  const { userData, currentUser } = useAuth();
  const { theme } = useActiveTheme() || {};
  const headerGradientClass = theme?.styles?.header || 'bg-gradient-to-r from-[#0f172a] via-[#1e3a8a] to-[#b91c1c]';
  const headerGradientStyle = sceneOf(theme)?.header || parseHeaderGradientStyle(headerGradientClass);
  const headingFont = theme?.styles?.fontHeading;
  const titleEffectStyle = getTextEffectStyle(theme, 'headerTitle');
  const faqColor = resolveOverrideMain(theme?.styles?.cardOverrides?.faq);
  const faqBorderColor = faqColor ? darkenHex(faqColor, 0.35) : null;
  // Built by hand (not a --tw-ring-color/--tw-shadow-color override) so the
  // ring and the shadow-lg glow land in one single inline boxShadow — mixing
  // an inline boxShadow with Tailwind's own ring/shadow CSS vars on the same
  // element would just have the inline one clobber the composed property
  // those utilities rely on, dropping whichever layer wasn't rebuilt here.
  const faqGlowStyle = faqColor
    ? { backgroundColor: faqColor, boxShadow: `0 10px 15px -3px ${faqColor}4d, 0 4px 6px -4px ${faqColor}4d, 0 0 0 2px ${faqBorderColor}` }
    : undefined;
  const totalPoints = userData?.total_points || 0;
  const weeklyPoints = userData?.weekly_points || 0;
  const monthlyPoints = userData?.monthly_points || 0;
  const streakCount = userData?.streak_count || 0;

  // Double-points countdown — purely a display tick; the real expiry is
  // enforced server-side by applyActiveMultiplier wherever points are
  // actually awarded (perkMultiplier.js). This just hides the badge once
  // its own window has passed, without waiting for the next point award to
  // clear the field. The interval only runs while a multiplier is actually
  // active, not for every student all the time.
  const multiplierExpiresAt = userData?.activeMultiplier?.expiresAt;
  const [nowTick, setNowTick] = useState(getNow);
  useEffect(() => {
    if (!multiplierExpiresAt) return;
    const id = setInterval(() => setNowTick(getNow()), 1000);
    return () => clearInterval(id);
  }, [multiplierExpiresAt]);
  const multiplierSecondsLeft = multiplierExpiresAt
    ? Math.max(0, Math.round((new Date(multiplierExpiresAt).getTime() - nowTick) / 1000))
    : 0;
  const multiplierActive = multiplierSecondsLeft > 0;
  const badgeText = course === 's2' ? 'ESPAÑOL II' : 'IB ESPAÑOL';

  // --- GAMIFICATION: title ladder + badges, computed from data we already have ---
  const [gamConfig, setGamConfig] = useState(null);
  const [learningPathsById, setLearningPathsById] = useState({});
  const [gamDataLoaded, setGamDataLoaded] = useState(false);
  const [showTrophyCase, setShowTrophyCase] = useState(false);
  const [celebrationQueue, setCelebrationQueue] = useState([]);

  useEffect(() => {
    const fetchGamificationData = async () => {
      try {
        // Only the paths THIS student has actual progress on, not a full
        // scan of every learning_paths doc ever built across both courses
        // (getPodBadgeAwards only ever looks at userData.progress's own
        // keys anyway, so a path with no progress entry contributes zero
        // badges either way — omitting it changes nothing). Header mounts
        // on nearly every page for every student, so the old blanket
        // getCachedCollection('learning_paths') call was paying for the
        // WHOLE collection, every 5-minute cache window, per student tab —
        // a real driver of the site's overall read volume. A handful of
        // per-doc getCachedDoc calls is both smaller (a student is rarely
        // on more than a few paths at once) and shared across any other
        // student who happens to be on the exact same path.
        const pathIds = Object.keys(userData?.progress || {});
        const [configData, paths] = await Promise.all([
          getCachedDoc('config', 'gamification'),
          Promise.all(pathIds.map((id) => getCachedDoc('learning_paths', id))),
        ]);
        if (configData) setGamConfig(configData);
        setLearningPathsById(
          Object.fromEntries(paths.filter(Boolean).map((p) => [p.id, p]))
        );
      } catch (error) {
        console.error('Error loading gamification data:', error);
      } finally {
        setGamDataLoaded(true);
      }
    };
    fetchGamificationData();
  }, [userData?.progress]);

  const titleTiers = gamConfig?.titleTiers?.length ? gamConfig.titleTiers : DEFAULT_TITLE_TIERS;
  const currentTitle = getTitleForPoints(totalPoints, titleTiers);
  const earnedBadges = getAllEarnedBadges(userData, learningPathsById, gamConfig);
  const featuredBadgeId = userData?.featuredBadgeId;
  const featuredBadge = earnedBadges.find((b) => b.id === featuredBadgeId) || earnedBadges[0] || null;

  // --- SURPRISE REWARD DETECTION ---
  // No "X points to next level" is shown anywhere on purpose — this popup is
  // the only way a student finds out, right when it happens (or the next
  // time they open the app, if it happened while they were away). The first
  // time this ever runs for a student it just records a baseline instead of
  // celebrating, so nothing already-earned floods them with popups.
  const badgeSignature = earnedBadges.map((b) => `${b.id}:${b.tier || '1'}`).sort().join(',');
  useEffect(() => {
    if (!gamDataLoaded || !currentUser?.uid || !userData) return;

    const currentBadgeMap = Object.fromEntries(earnedBadges.map((b) => [b.id, b.tier || true]));
    const seen = userData.rewardsSeen;

    if (!seen) {
      setDoc(doc(db, 'users', currentUser.uid), { rewardsSeen: { title: currentTitle, badges: currentBadgeMap } }, { merge: true }).catch(
        (err) => console.error('Error seeding rewardsSeen baseline:', err)
      );
      return;
    }

    const newCelebrations = [];
    if (currentTitle && seen.title !== currentTitle) {
      newCelebrations.push({ kind: 'title', title: currentTitle });
    }
    earnedBadges.forEach((badge) => {
      const currentVal = badge.tier || true;
      if (isBadgeUpgrade(seen.badges?.[badge.id], currentVal)) {
        newCelebrations.push({ kind: 'badge', badge, tier: badge.tier });
      }
    });

    if (newCelebrations.length > 0) {
      setCelebrationQueue((prev) => [...prev, ...newCelebrations]);
      setDoc(doc(db, 'users', currentUser.uid), { rewardsSeen: { title: currentTitle, badges: currentBadgeMap } }, { merge: true }).catch(
        (err) => console.error('Error updating rewardsSeen:', err)
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gamDataLoaded, currentTitle, badgeSignature]);

  const formatSpanishDate = (dateStr) => {
    if (!dateStr) return '';
    return new Date(dateStr + 'T00:00:00')
      .toLocaleDateString('es-ES', {
        day: 'numeric',
        month: 'long',
      })
      .toUpperCase();
  };

  let displayDate = 'FECHA TBD';

  const entryA = cal.find((c) => c.dia == liveDia && c.ciclo === 'A');
  const entryB = cal.find((c) => c.dia == liveDia && c.ciclo === 'B');

  if (entryA && entryB) {
    displayDate = `${formatSpanishDate(entryA.fecha)} / ${formatSpanishDate(
      entryB.fecha
    )}`;
  } else if (entryA) {
    displayDate = formatSpanishDate(entryA.fecha);
  } else if (entryB) {
    displayDate = formatSpanishDate(entryB.fecha);
  } else {
    const anyEntry = cal.find((c) => c.dia == liveDia);
    if (anyEntry) displayDate = formatSpanishDate(anyEntry.fecha);
  }

  return (
    <header
      className={`${headerGradientStyle ? '' : headerGradientClass} rounded-xl p-8 text-white shadow-lg flex flex-col gap-6`}
      style={headerGradientStyle || undefined}
    >
      <div className="flex justify-between items-center gap-4">
      <div className="flex flex-col gap-1">
        <h1
          className="text-5xl font-black tracking-tight uppercase text-white"
          style={{
            textShadow: '2px 2px 4px rgba(0,0,0,0.3)',
            fontFamily: headingFont ? 'var(--font-heading)' : undefined,
            ...titleEffectStyle,
          }}
        >
          Día {liveDia}
        </h1>
        <p className="text-sm opacity-90 tracking-widest font-bold uppercase">
          {displayDate}
        </p>
      </div>

      {/* On an upright phone, only this part of the right side shows. */}
      <DaySelector day={liveDia} onChange={setLiveDia} last={isAdmin ? undefined : maxAllowedDay} className="flex sm:hidden flex-col shrink-0" />

      <div className="hidden sm:flex flex-col items-end gap-3">

        {/* PREVIEW AS A STUDENT IN ONE OF THESE SECTIONS (admin only) */}
        {isAdmin && previewSections.length > 0 && (
          <div className="flex items-center gap-1.5 bg-white/10 border border-white/20 shadow-sm px-2 py-1.5 rounded-xl backdrop-blur-sm">
            <label className="text-[10px] font-black uppercase tracking-wider text-slate-200 px-1">👁️ Vista Previa:</label>
            {previewSections.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onPreviewSection?.(p.id)}
                className={`text-[10px] font-black px-2.5 py-1 rounded-lg transition-all ${
                  previewSectionId === p.id ? 'bg-white text-slate-900' : 'text-white/70 hover:bg-white/20'
                }`}
              >
                {p.id}
              </button>
            ))}
          </div>
        )}

        <DaySelector day={liveDia} onChange={setLiveDia} last={isAdmin ? undefined : maxAllowedDay} className="flex gap-3 px-4 py-1.5" />

        <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2 mt-1">
          {isAdmin && (
            <Link
              to="/admin-tele"
              title="La pantalla de la clase"
              className="text-[10px] font-black uppercase tracking-widest bg-white text-slate-900 hover:bg-slate-200 rounded-full px-3 py-1.5 shadow-sm transition-all"
            >
              📺 La Tele
            </Link>
          )}
          {isAdmin && (
            <Link
              to="/admin-daily-plan-hub"
              className="text-[10px] font-black uppercase tracking-widest text-white/70 hover:text-white border border-white/30 hover:border-white/60 rounded-full px-3 py-1.5 transition-all"
            >
              📋 Plan Hub
            </Link>
          )}
          <Link
            to="/preguntas-frecuentes"
            className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest bg-amber-400 hover:bg-amber-300 text-slate-900 px-3 py-1.5 rounded-full shadow-lg shadow-amber-500/30 ring-2 ring-amber-200/60 hover:scale-105 active:scale-95 transition-all"
            style={faqGlowStyle}
          >
            Preguntas Frecuentes
            <span className="bg-slate-900/15 px-1.5 py-0.5 rounded text-[9px]">FAQ</span>
          </Link>

          <span
            onClick={isAdmin ? onToggleCourse : undefined}
            title={isAdmin ? 'Cambiar de nivel' : ''}
            className={`text-[10px] font-black uppercase tracking-widest bg-white/20 px-4 py-1.5 rounded-full shadow-sm select-none ${
              isAdmin
                ? 'cursor-pointer hover:bg-white/30 hover:scale-105 active:scale-95 transition-all ring-1 ring-white/50'
                : ''
            }`}
          >
            {badgeText} {isAdmin && ' 🔄'}
          </span>

          <button
            onClick={() => signOut(auth)}
            className="text-[10px] font-bold uppercase tracking-widest opacity-60 hover:opacity-100 transition-opacity"
          >
            Cerrar Sesión ↗
          </button>
        </div>

      </div>
      </div>

      {/* PUNTOS: all-time is the headline number, weekly/monthly are secondary */}
      <div className="flex flex-wrap items-center gap-4 sm:gap-6 border-t border-white/10 pt-5">
        <div className="flex items-center gap-3">
          <span className="text-3xl">⭐</span>
          <div>
            <p className="text-3xl sm:text-4xl font-black leading-none">{totalPoints}</p>
            <p className="text-[9px] font-black uppercase tracking-widest text-white/60 mt-0.5">Puntos Totales</p>
          </div>
        </div>

        {/* AVATAR — links to the Avatar Builder, separate from the trophy case */}
        <Link
          to="/mi-avatar"
          title="Personalizar mi avatar"
          className="shrink-0 rounded-full ring-2 ring-white/20 hover:ring-white/50 transition-all"
        >
          <StudentAvatar avatarConfig={userData?.avatarConfig} uid={currentUser?.uid} size={40} />
        </Link>

        {/* PASSPORT — always visible, like Mercado below; not tied to any
            pending/unredeemed count, just a destination to check collection
            progress whenever */}
        <Link
          to="/mi-pasaporte"
          className="flex items-center gap-1.5 bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/40 rounded-xl px-3 py-2 transition-colors"
          title="Mi Pasaporte"
        >
          <img
            src="https://firebasestorage.googleapis.com/v0/b/senorplus-1926c.firebasestorage.app/o/site_assets%2Fpasaporte_icon_v2.png?alt=media&token=8d481bf3-5b8c-4d64-8c23-15a2dd733594"
            alt="Mi Pasaporte"
            className="w-9 h-9 object-contain"
          />
        </Link>

        {/* CHESTS — always visible now, Dec 2026 (used to hide entirely with
            none pending, which also meant a student with no chest yet had no
            way to see how close they were to one — Scott's own ask, since
            chests are still new enough that "some might not even realize
            what's going on"). Two states sharing the same icon+badge shape
            as every other header chip: a pending chest (unchanged pulsing
            amber "open me", count = how many waiting) always wins over the
            progress number, since that's the more actionable state; with
            none pending, a calmer badge shows getPointsUntilNextChest's own
            derivation instead — purely a display number, nothing written
            anywhere, so it already reflects the correct post-rollover
            remainder the instant userData refreshes (e.g. 5 left, earns 20,
            lands on 115 → shows 85 for the next one, never a confusing
            negative or a reset to 0). */}
        {(() => {
          const pendingCount = (userData?.pendingChests || []).length;
          const pointsLeft = getPointsUntilNextChest(userData);
          return (
            <Link
              to="/mis-cofres"
              className={`flex items-center gap-1.5 border rounded-xl px-3 py-2 transition-colors ${
                pendingCount > 0
                  ? 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/40 animate-pulse'
                  : 'bg-white/5 hover:bg-white/10 border-white/10'
              }`}
              title={pendingCount > 0 ? 'Abrir mis cofres' : `Te faltan ${pointsLeft} puntos para tu próximo cofre`}
            >
              <span className="text-xl leading-none">📦</span>
              {pendingCount > 0 ? (
                <span className="text-xs font-black">{pendingCount}</span>
              ) : (
                <span className="text-xs font-black">
                  {pointsLeft}
                  <span className="text-[9px] font-bold text-slate-400 ml-0.5">pts</span>
                </span>
              )}
            </Link>
          );
        })()}

        {/* TRADE MARKET — always visible (unlike chests/perks above, which
            hide when empty) since a student with zero spares of their own
            should still be able to browse and buy from classmates */}
        <Link
          to="/mercado"
          className="flex items-center gap-1.5 bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 rounded-xl px-3 py-2 transition-colors"
          title="Mercado de Intercambios"
        >
          <img
            src="https://firebasestorage.googleapis.com/v0/b/senorplus-1926c.firebasestorage.app/o/site_assets%2Fmercado_icon_v2.png?alt=media&token=4f2f43fd-0941-414c-97c7-d88c763ae856"
            alt="Mercado de Intercambios"
            className="w-9 h-9 object-contain"
          />
        </Link>

        {/* PERK TOKENS — only shown with at least one unredeemed token, same
            "don't crowd the header for nothing" convention as chests above */}
        {(userData?.perkTokens || []).length > 0 && (
          <Link
            to="/mis-recompensas"
            className="flex items-center gap-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 rounded-xl px-3 py-2 transition-colors"
            title="Ver mis recompensas"
          >
            <span className="text-xl leading-none">🎟️</span>
            <span className="text-xs font-black">{userData.perkTokens.length}</span>
          </Link>
        )}

        {/* DOUBLE-POINTS COUNTDOWN — only while a multiplier token is active */}
        {multiplierActive && (
          <div
            className="flex items-center gap-1.5 bg-sky-500/20 border border-sky-400/40 rounded-xl px-3 py-2"
            title="Bono de puntos x2 activo"
          >
            <span className="text-xl leading-none">⚡</span>
            <span className="text-xs font-black tabular-nums">
              {Math.floor(multiplierSecondsLeft / 60)}:{String(multiplierSecondsLeft % 60).padStart(2, '0')}
            </span>
          </div>
        )}

        {/* TITLE PILL + FEATURED BADGE — click opens the full trophy case */}
        <button
          onClick={() => setShowTrophyCase(true)}
          className="flex items-center gap-2.5 bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl pl-2 py-1.5 pr-4 transition-colors"
          title="Ver mi vitrina de trofeos"
        >
          <BadgeIcon icon={featuredBadge?.icon} tier={featuredBadge?.tier} size="sm" />
          <span className="text-xs font-black uppercase tracking-wider">{currentTitle}</span>
        </button>

        <div className="flex items-center gap-3 bg-orange-500/20 border border-orange-400/30 rounded-xl px-4 py-2">
          <span className="text-2xl">🔥</span>
          <div>
            <p className="text-xl font-black leading-none">{streakCount}</p>
            <p className="text-[9px] font-black uppercase tracking-widest text-white/60 mt-0.5">Racha</p>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-white/10 rounded-xl px-4 py-2">
          <span className="text-lg font-black">{weeklyPoints}</span>
          <span className="text-[9px] font-bold uppercase tracking-widest text-white/60">Esta Semana</span>
        </div>

        <div className="flex items-center gap-2 bg-white/10 rounded-xl px-4 py-2">
          <span className="text-lg font-black">{monthlyPoints}</span>
          <span className="text-[9px] font-bold uppercase tracking-widest text-white/60">Este Mes</span>
        </div>

        <ThemeUnlockToggle totalPoints={totalPoints} isLoggedIn={!!currentUser} />
      </div>

      {showTrophyCase && (
        <TrophyCase
          uid={currentUser?.uid}
          currentTitle={currentTitle}
          totalPoints={totalPoints}
          earnedBadges={earnedBadges}
          featuredBadgeId={featuredBadgeId}
          onClose={() => setShowTrophyCase(false)}
        />
      )}

      <RewardCelebration
        celebration={celebrationQueue[0]}
        onContinue={() => setCelebrationQueue((prev) => prev.slice(1))}
      />

      {userData?.seatPickGrant && currentUser?.uid && (
        <SeatPickPrompt grant={userData.seatPickGrant} uid={currentUser.uid} course={userData.course} section={userData.section} />
      )}
    </header>
  );
};

export default Header;