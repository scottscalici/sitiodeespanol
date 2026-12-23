import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getCachedCollection, invalidateCollectionCache } from '../../../utils/firestoreCache';
import { fetchEvaluacionOptions, fetchGateCircles, resolveCurrentEvalDia } from '../../../utils/evaluaciones';
import { fetchQuizCalendar, listMissedQuizzes } from '../../../utils/makeupQuizzes';
import MakeupQuizList from '../../../components/makeup/MakeupQuizList';
import {
  clearReassessmentAttempt,
  grantReassessmentOverride,
  endReassessmentNow,
  unlockReassessmentAccess,
  setReassessmentEnteredInGradebook,
} from '../../../utils/reassessmentData';
import { resetRecuperacionForRetake } from '../../../utils/recuperacionData';
import ReassessmentAnswersModal from './ReassessmentAnswersModal';

// Section columns, left to right — Scott's explicit choice (Dec 2026). Any
// student whose own `users.section` doesn't match one of these three falls
// into the 'otra' bucket below rather than being silently dropped.
const SECTION_ORDER = ['4A', '1B', '4B'];
const SECTION_LABELS = { '4A': '4A (S4)', '1B': '1B (S2)', '4B': '4B (S4)', otra: 'Otra sección' };

// Teacher-facing eligibility list: only who's PASSED the recuperación gate
// for a given quiz, grouped by the student's own section (see SECTION_ORDER
// above) and then by quiz, most recent quiz first — never the reflection
// text itself, which is private to the student. Also shows each passed
// student's reassessment status (finished/in progress), since a finished
// reassessment is a one-shot the student can't retake on their own —
// "🔄 Reiniciar" is the only way back in, and it resets the FULL process
// (reflection + gate practice + reassessment), not just the reassessment: a
// retake means doing all of it again, never a shortcut straight back to the
// quiz (see resetRecuperacionForRetake and clearReassessmentAttempt — both
// archive the prior record, never discard it).
export default function TeacherRecuperacionTab() {
  const [isLoading, setIsLoading] = useState(true);
  const [groupsBySection, setGroupsBySection] = useState({});
  const [missedQuizzes, setMissedQuizzes] = useState([]);
  const [resettingKey, setResettingKey] = useState(null);
  const [viewingAnswers, setViewingAnswers] = useState(null); // { attempt, studentName, evalLabel }

  // No setIsLoading(true) here on purpose: `isLoading` starts true (see
  // useState above) and this same function is also called from
  // handleReset below, where flashing the full-page loading screen again
  // for a single row's reset would be a jarring regression — see the
  // effect below, which is the only caller that cares about that flag.
  const load = async () => {
    try {
      const [podDocs, recupDocs, reassessmentDocs, s2Options, s4Options, userDocs] = await Promise.all([
        getCachedCollection('practice_pods'),
        getCachedCollection('recuperaciones'),
        getCachedCollection('reassessment_attempts', { force: true }),
        fetchEvaluacionOptions('s2'),
        fetchEvaluacionOptions('s4'),
        getCachedCollection('users', { force: true }),
      ]);
      const evalOptionsByCourse = { s2: s2Options, s4: s4Options };
      const [s2Circles, s4Circles, schedule] = await Promise.all([fetchGateCircles('s2'), fetchGateCircles('s4'), fetchQuizCalendar()]);
      setMissedQuizzes(
        listMissedQuizzes({ circles: [...s2Circles, ...s4Circles], students: userDocs, attempts: reassessmentDocs, schedule })
      );
      // doc id is already `${uid}__${circleId}` (see reassessmentData.js)
      const attemptsByKey = Object.fromEntries(reassessmentDocs.map((d) => [d.id, d]));
      const usersByUid = Object.fromEntries(userDocs.map((u) => [u.id, u]));

      // circleId -> { course, evalDia (live-resolved), evalLabel }
      const circleMeta = {};
      podDocs
        // A speaking-twin doc never gates a quiz — see the matching filter
        // in Recuperacion.jsx/ReassessmentConfigManager.jsx. Excluding it
        // from circleMeta means a passed recuperación tied to a speaking
        // circleId (if one still exists from before this was fixed) just
        // finds no meta below and is silently dropped, same as a deleted gate.
        .filter((d) => Array.isArray(d.pods) && d.mode !== 'speaking')
        .forEach((d) => {
          d.pods.forEach((pod) => {
            if (!pod.gateConfig || !pod.evalLink) return;
            const id = `${d.path_id}__${pod.id}`;
            circleMeta[id] = {
              course: d.course,
              evalLabel: pod.evalLink.label,
              evalDia: resolveCurrentEvalDia(evalOptionsByCourse[d.course] || [], pod.evalLink),
            };
          });
        });

      const passedDocs = recupDocs.filter((d) => d.passed);

      // Grouped by the STUDENT's own section (users.section), never the
      // pod's own `course` field — that field is informational-only (see
      // CLAUDE.md) and a shared path/circle can be assigned across courses,
      // so it says nothing about which section an individual student is
      // actually in. The pod's course is still used just above to resolve
      // evalDia against the right evaluaciones_master list.
      const bySection = {};
      passedDocs.forEach((d) => {
        const meta = circleMeta[d.circleId];
        if (!meta) return; // gate was since disabled/deleted — nothing to show
        const rawSection = (usersByUid[d.uid]?.section || '').trim().toUpperCase();
        const sectionKey = SECTION_ORDER.includes(rawSection) ? rawSection : 'otra';
        if (!bySection[sectionKey]) bySection[sectionKey] = {};
        const key = `${meta.evalDia}__${meta.evalLabel}`;
        if (!bySection[sectionKey][key]) {
          bySection[sectionKey][key] = { evalDia: meta.evalDia, evalLabel: meta.evalLabel, students: [] };
        }
        const attempt = attemptsByKey[`${d.uid}__${d.circleId}`];
        const overrideActive = attempt?.override?.openUntil && new Date(attempt.override.openUntil) > new Date();
        bySection[sectionKey][key].students.push({
          uid: d.uid,
          circleId: d.circleId,
          studentName: d.studentName || d.uid,
          lastName: usersByUid[d.uid]?.lastName || '',
          bestScore: d.bestScore,
          passedAt: d.passedAt,
          reassessment: attempt?.status
            ? {
                status: attempt.status,
                score: attempt.score,
                tabSwitchCount: (attempt.tabSwitchLog || []).length,
                enteredInGradebook: !!attempt.enteredInGradebook,
              }
            : null,
          overrideUntil: overrideActive ? attempt.override.openUntil : null,
          // Already-fetched in bulk above (getCachedCollection) — the full
          // attempt doc, questions/answers/history included, so the
          // answers-viewer modal below needs no extra Firestore read of its
          // own. Kept even when there's no CURRENT finished attempt, since
          // a teacher-cleared retake leaves the prior attempt in `history`.
          fullAttempt: attempt || null,
        });
      });

      // Finished-but-not-yet-entered-in-Schoology surfaces first within each
      // quiz group — that's the actual "am I caught up" question this tab
      // exists to answer — then alphabetically by last name within that.
      const needsEntry = (s) => s.reassessment?.status === 'finished' && !s.reassessment.enteredInGradebook;
      Object.values(bySection).forEach((groups) =>
        Object.values(groups).forEach((g) =>
          g.students.sort((a, b) => Number(needsEntry(b)) - Number(needsEntry(a)) || a.lastName.localeCompare(b.lastName))
        )
      );

      const sortGroups = (obj) => Object.values(obj).sort((a, b) => (b.evalDia || 0) - (a.evalDia || 0));
      setGroupsBySection(Object.fromEntries(Object.entries(bySection).map(([k, v]) => [k, sortGroups(v)])));
    } catch (err) {
      console.error('Error loading recuperación eligibility list:', err);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    // `load` is also called from handleReset below (so a reset refreshes
    // this same list without a full-page reload) — the lint rule flags any
    // shared loader called from an effect on principle, but there's no
    // actual re-render loop here: this only ever runs once, on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, []);

  const handleReset = async (uid, circleId) => {
    const key = `${uid}__${circleId}`;
    setResettingKey(key);
    try {
      // Both together, always — a retake is the full process over again,
      // never just a fresh reassessment on top of an already-passed gate.
      await Promise.all([resetRecuperacionForRetake(uid, circleId), clearReassessmentAttempt(uid, circleId)]);
      invalidateCollectionCache('reassessment_attempts');
      await load();
    } catch (err) {
      console.error('Error resetting reassessment attempt:', err);
    } finally {
      setResettingKey(null);
    }
  };

  // "They're meeting me outside class" — bypasses the A/B window check for
  // 20 minutes for this one student/quiz, never the gate-pass check. Does
  // NOT need a reassessment doc to already exist (see firestore.rules —
  // admin can create one too).
  const handleOpenNow = async (uid, circleId) => {
    const key = `${uid}__${circleId}`;
    setResettingKey(key);
    try {
      await grantReassessmentOverride(uid, circleId, 20);
      invalidateCollectionCache('reassessment_attempts');
      await load();
    } catch (err) {
      console.error('Error granting reassessment override:', err);
    } finally {
      setResettingKey(null);
    }
  };

  // Glitch recovery for an attempt stuck `in_progress` (crash, lost
  // connection) — distinct from handleReset above, which is for a
  // cleanly-FINISHED attempt and deliberately forces the whole gate redo.
  // None of these three touch the gate: they only ever grade, clear, or
  // unstick the reassessment itself.
  const handleEndNow = async (uid, circleId) => {
    const key = `${uid}__${circleId}`;
    setResettingKey(key);
    try {
      await endReassessmentNow(uid, circleId);
      invalidateCollectionCache('reassessment_attempts');
      await load();
    } catch (err) {
      console.error('Error ending reassessment now:', err);
    } finally {
      setResettingKey(null);
    }
  };

  const handleResetStuckAttempt = async (uid, circleId) => {
    const key = `${uid}__${circleId}`;
    setResettingKey(key);
    try {
      await clearReassessmentAttempt(uid, circleId);
      invalidateCollectionCache('reassessment_attempts');
      await load();
    } catch (err) {
      console.error('Error resetting stuck reassessment attempt:', err);
    } finally {
      setResettingKey(null);
    }
  };

  // Pure checklist bookkeeping — toggled locally first (so the checkbox
  // responds instantly) and written in the background; on failure it rolls
  // the local state back and leaves the error logged rather than silently
  // losing the click.
  const handleToggleEntered = async (uid, circleId, nextValue) => {
    setGroupsBySection((prev) => {
      const updateSection = (groups) =>
        groups.map((g) => ({
          ...g,
          students: g.students.map((s) =>
            s.uid === uid && s.circleId === circleId
              ? { ...s, reassessment: { ...s.reassessment, enteredInGradebook: nextValue } }
              : s
          ),
        }));
      return Object.fromEntries(Object.entries(prev).map(([k, v]) => [k, updateSection(v)]));
    });
    try {
      await setReassessmentEnteredInGradebook(uid, circleId, nextValue);
      invalidateCollectionCache('reassessment_attempts');
    } catch (err) {
      console.error('Error toggling enteredInGradebook:', err);
      await load();
    }
  };

  const handleUnlockOnly = async (uid, circleId) => {
    const key = `${uid}__${circleId}`;
    setResettingKey(key);
    try {
      await unlockReassessmentAccess(uid);
      await load();
    } catch (err) {
      console.error('Error unlocking reassessment access:', err);
    } finally {
      setResettingKey(null);
    }
  };

  const hasOtra = (groupsBySection.otra || []).length > 0;
  const columnsToShow = hasOtra ? [...SECTION_ORDER, 'otra'] : SECTION_ORDER;

  const renderSectionColumn = (label, groups) => (
    <div>
      <h3 className="text-sm font-black text-slate-300 uppercase tracking-widest mb-3 border-b border-slate-700 pb-2">{label}</h3>
      {groups.length === 0 && (
        <p className="text-slate-500 text-xs italic font-bold py-4">Nadie ha aprobado una recuperación todavía.</p>
      )}
      <div className="space-y-4">
        {groups.map((g) => (
          <div key={`${g.evalDia}__${g.evalLabel}`} className="bg-slate-900 border border-slate-700 rounded-xl p-4">
            <p className="text-[10px] font-black text-rose-400 uppercase tracking-widest mb-1">Día {g.evalDia ?? '?'}</p>
            <p className="font-bold text-white mb-2">{g.evalLabel}</p>
            <div className="space-y-1">
              {g.students.map((s, idx) => {
                const key = `${s.uid}__${s.circleId}`;
                return (
                  <div key={idx} className="text-xs bg-slate-800 rounded-lg px-3 py-2 flex flex-col gap-1.5">
                    <span className="font-bold text-slate-200">✓ {s.studentName}</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="inline-flex items-center gap-1 bg-slate-900 rounded px-1.5 py-0.5"
                        title="Mejor puntaje de la práctica (gate)"
                      >
                        <span className="text-[8px] font-black uppercase tracking-widest text-slate-500">Práctica</span>
                        <span className="text-emerald-400 font-black">{s.bestScore}%</span>
                      </span>
                      {s.reassessment?.status === 'in_progress' && (
                        <>
                          <span className="text-amber-400 font-black uppercase tracking-widest text-[10px]">⏳ En progreso</span>
                          {s.reassessment.tabSwitchCount > 0 && (
                            <span
                              className="text-rose-400 font-black text-[10px]"
                              title="Veces que salió de la pestaña/ventana durante el intento"
                            >
                              ⚠️ {s.reassessment.tabSwitchCount}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleEndNow(s.uid, s.circleId)}
                            disabled={resettingKey === key}
                            className="bg-emerald-700 hover:bg-emerald-600 text-white text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded disabled:opacity-50"
                            title="Califica con lo guardado hasta ahora y lo marca como terminado"
                          >
                            {resettingKey === key ? '...' : '✅ Finalizar Ahora'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResetStuckAttempt(s.uid, s.circleId)}
                            disabled={resettingKey === key}
                            className="bg-slate-700 hover:bg-slate-600 text-slate-200 text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded disabled:opacity-50"
                            title="Borra solo este intento atascado (no toca la recuperación) para que pueda empezar de nuevo"
                          >
                            {resettingKey === key ? '...' : '🛠️ Reiniciar Intento'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUnlockOnly(s.uid, s.circleId)}
                            disabled={resettingKey === key}
                            className="bg-slate-700 hover:bg-slate-600 text-slate-200 text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded disabled:opacity-50"
                            title="Solo quita el bloqueo del sitio, sin tocar el intento — para cuando el bloqueo se quedó pegado"
                          >
                            {resettingKey === key ? '...' : '🔓 Desbloquear'}
                          </button>
                        </>
                      )}
                      {s.reassessment?.status === 'finished' && (
                        <>
                          <span
                            className="inline-flex items-center gap-1 bg-slate-900 rounded px-1.5 py-0.5"
                            title="Puntaje de la reevaluación"
                          >
                            <span className="text-[8px] font-black uppercase tracking-widest text-slate-500">Reevaluación</span>
                            <span className="text-violet-400 font-black">🎯 {s.reassessment.score}%</span>
                          </span>
                          {s.reassessment.tabSwitchCount > 0 && (
                            <span
                              className="text-rose-400 font-black text-[10px]"
                              title="Veces que salió de la pestaña/ventana durante el intento"
                            >
                              ⚠️ {s.reassessment.tabSwitchCount}
                            </span>
                          )}
                          <label
                            className="flex items-center gap-1 text-[9px] font-black uppercase tracking-widest text-slate-300 cursor-pointer"
                            title="Marca que ya metiste este puntaje en Schoology"
                          >
                            <input
                              type="checkbox"
                              checked={s.reassessment.enteredInGradebook}
                              onChange={(e) => handleToggleEntered(s.uid, s.circleId, e.target.checked)}
                              className="accent-emerald-500"
                            />
                            {s.reassessment.enteredInGradebook ? '✅ En Schoology' : 'Entrar en Schoology'}
                          </label>
                          <button
                            type="button"
                            onClick={() => setViewingAnswers({ attempt: s.fullAttempt, studentName: s.studentName, evalLabel: g.evalLabel })}
                            className="bg-violet-900 hover:bg-violet-800 text-violet-200 text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded"
                            title="Ver las preguntas y respuestas reales de este intento"
                          >
                            👁️ Ver Respuestas
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReset(s.uid, s.circleId)}
                            disabled={resettingKey === key}
                            className="bg-slate-700 hover:bg-slate-600 text-slate-200 text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded disabled:opacity-50"
                            title="Reinicia todo el proceso: reflexión, práctica, y reevaluación"
                          >
                            {resettingKey === key ? '...' : '🔄 Reiniciar'}
                          </button>
                        </>
                      )}
                      {!s.reassessment && s.fullAttempt?.history?.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setViewingAnswers({ attempt: s.fullAttempt, studentName: s.studentName, evalLabel: g.evalLabel })}
                          className="bg-violet-900 hover:bg-violet-800 text-violet-200 text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded"
                          title="Ver intentos anteriores (reiniciado desde entonces)"
                        >
                          👁️ Ver Intentos Anteriores
                        </button>
                      )}
                      {!s.reassessment && (
                        s.overrideUntil ? (
                          <span className="text-violet-400 font-black uppercase tracking-widest text-[10px]" title="Puede empezar aunque esté fuera de su horario">
                            🔓 Abierto hasta {new Date(s.overrideUntil).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleOpenNow(s.uid, s.circleId)}
                            disabled={resettingKey === key}
                            className="bg-violet-700 hover:bg-violet-600 text-white text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded disabled:opacity-50"
                            title="Permite empezar la reevaluación ahora mismo, fuera de su horario normal (20 min)"
                          >
                            {resettingKey === key ? '...' : '🔓 Abrir Ahora'}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  if (isLoading) {
    return <div className="p-8 text-slate-400 font-bold uppercase tracking-widest animate-pulse">Cargando...</div>;
  }

  return (
    <main className="max-w-7xl mx-auto bg-slate-800 rounded-2xl border border-slate-700 p-6 shadow-xl flex flex-col gap-6">
      <MakeupQuizList
        rows={missedQuizzes}
        onChange={(row) => {
          invalidateCollectionCache('reassessment_attempts');
          setMissedQuizzes((prev) => prev.map((r) => (r.uid === row.uid && r.circleId === row.circleId ? row : r)));
        }}
      />
      <div className="mb-6 pb-4 border-b border-slate-700 flex justify-between items-start gap-4">
        <div>
          <h2 className="text-lg font-black text-white uppercase tracking-wider">📋 Recuperación — Elegibles</h2>
          <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mt-1">
            Estudiantes que completaron reflexión + práctica y están listos para repetir la evaluación en Schoology
          </p>
        </div>
        <Link
          to="/admin-reassessment-config"
          className="shrink-0 bg-violet-600 hover:bg-violet-500 text-white text-[10px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg"
        >
          🎲 Reevaluaciones
        </Link>
      </div>
      <div className={`grid grid-cols-1 ${hasOtra ? 'md:grid-cols-4' : 'md:grid-cols-3'} gap-8`}>
        {columnsToShow.map((section) => renderSectionColumn(SECTION_LABELS[section], groupsBySection[section] || []))}
      </div>
      {viewingAnswers && (
        <ReassessmentAnswersModal
          attempt={viewingAnswers.attempt}
          studentName={viewingAnswers.studentName}
          evalLabel={viewingAnswers.evalLabel}
          onClose={() => setViewingAnswers(null)}
          onOverrideApplied={load}
        />
      )}
    </main>
  );
}
