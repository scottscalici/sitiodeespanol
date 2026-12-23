import { doc, setDoc, updateDoc, arrayRemove, getDocs, collection, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { fetchRecuperacionDoc } from './recuperacionData';
import { getCachedCollection, invalidateCollectionCache } from './firestoreCache';

// Near-miss pass targets `recuperaciones` (the Phase-A gate quiz), NOT
// `reassessment_attempts` — the real reassessment exam has no pass/fail
// concept at all in this app (its score is hand-entered into Schoology by
// the teacher); `recuperaciones.passed` is the only real pass/fail boolean
// in the system, so that's what "turns a near-miss into a pass" actually
// means here. Fully automated — no teacher review, unlike a song ticket.
//
// `token` is the full perkTokens entry (so its exact object can be
// arrayRemove'd) — `token.params.tolerancePercent` is a flat percentage-point
// gap, matching "need an 80, get a 70, that's within 10".
export const redeemNearMissPass = async (uid, token, circleId) => {
  const existing = await fetchRecuperacionDoc(uid, circleId);
  if (!existing) return { ok: false, reason: 'no_attempt' };
  if (existing.passed) return { ok: false, reason: 'already_passed' };

  // practice_pods only — recuperación/reassessment circles are a Practice
  // Hub concept, never a graded Dominio (learning_paths) one (confirmed by
  // Recuperacion.jsx's own circle-building pass, which only ever reads
  // practice_pods).
  const practicePods = await getCachedCollection('practice_pods');
  let passThreshold = null;
  for (const path of practicePods) {
    const match = (path.pods || []).find((pod) => `${path.path_id}__${pod.id}` === circleId);
    if (match?.gateConfig?.passThreshold != null) {
      passThreshold = match.gateConfig.passThreshold;
      break;
    }
  }
  if (passThreshold == null) return { ok: false, reason: 'no_gate_config' };

  const tolerance = token?.params?.tolerancePercent ?? 10;
  if (existing.bestScore < passThreshold - tolerance) {
    return { ok: false, reason: 'not_close_enough', bestScore: existing.bestScore, passThreshold };
  }

  const now = new Date().toISOString();
  await setDoc(doc(db, 'recuperaciones', `${uid}__${circleId}`), {
    passed: true,
    passedAt: now,
    attempts: [...(existing.attempts || []), { score: existing.bestScore, passed: true, timestamp: now, viaPerk: true }],
    updated_at: now,
  }, { merge: true });
  invalidateCollectionCache('recuperaciones');

  await updateDoc(doc(db, 'users', uid), { perkTokens: arrayRemove(token) });
  return { ok: true };
};

// Lists the student's own not-yet-passed recuperaciones that a near-miss
// pass with this tolerance would actually be able to flip right now —
// so the rewards page only ever shows circles where tapping "usar pase"
// will visibly succeed, never a dead end.
export const listEligibleNearMissCircles = async (uid, tolerancePercent) => {
  const [ownDocs, practicePods] = await Promise.all([
    getDocs(query(collection(db, 'recuperaciones'), where('uid', '==', uid))),
    getCachedCollection('practice_pods'),
  ]);
  const notYetPassed = ownDocs.docs.map((d) => d.data()).filter((d) => !d.passed);

  const results = [];
  for (const rec of notYetPassed) {
    let passThreshold = null;
    let evalLabel = rec.evalLabel;
    for (const path of practicePods) {
      const match = (path.pods || []).find((pod) => `${path.path_id}__${pod.id}` === rec.circleId);
      if (match?.gateConfig?.passThreshold != null) {
        passThreshold = match.gateConfig.passThreshold;
        break;
      }
    }
    if (passThreshold == null) continue;
    if (rec.bestScore >= passThreshold - tolerancePercent) {
      results.push({ circleId: rec.circleId, evalLabel, bestScore: rec.bestScore, passThreshold });
    }
  }
  return results;
};

// Gate Reductions shrink the recuperación gate's own practice-question
// count up front, rather than faking a passing score after the fact — that's
// near_miss_pass's job, a distinct mechanism from this one. A `flat`/
// `percent` reduction never needs a server write at all — Recuperacion.jsx
// computes the reduced total_questions client-side for that one attempt and
// only consumes the token (arrayRemove) the moment the student actually
// starts that attempt with it applied, so a token is never silently wasted
// by navigating away before using it. Only `bypass` (legendary-only — skips
// practice entirely) needs a real write, since there's no attempt to play at
// all: this mirrors redeemNearMissPass's own write shape, minus the
// tolerance/bestScore check (a bypass doesn't care how close a prior attempt
// was, or whether one even exists).
export const applyGateBypass = async (uid, circleId, token) => {
  const existing = await fetchRecuperacionDoc(uid, circleId);
  if (existing?.passed) return { ok: false, reason: 'already_passed' };

  const now = new Date().toISOString();
  const updated = {
    attempts: [...(existing?.attempts || []), { score: 100, passed: true, timestamp: now, viaPerk: true, viaGateBypass: true }],
    bestScore: Math.max(existing?.bestScore || 0, 100),
    passed: true,
    passedAt: now,
    updated_at: now,
  };
  await setDoc(doc(db, 'recuperaciones', `${uid}__${circleId}`), updated, { merge: true });
  invalidateCollectionCache('recuperaciones');

  await updateDoc(doc(db, 'users', uid), { perkTokens: arrayRemove(token) });
  return { ok: true, doc: { ...existing, ...updated } };
};

// Shared wording for a gate_reduction token's effect, read by both
// Recuperacion.jsx (where it's actually spent) and MisRecompensasPage.jsx
// (where it's just listed, read-only, same convention as skip_segment).
export const describeGateReduction = (params) => {
  if (!params) return 'Reducción de Práctica';
  if (params.reductionType === 'bypass') return '🏆 Salta la práctica por completo — aprueba al instante';
  if (params.reductionType === 'percent') return `➗ Reduce las preguntas a la mitad`;
  return `➖ Reduce las preguntas en ${params.reductionAmount ?? 0}`;
};

// Skip-a-segment is built inline in StudentLearningPath.jsx, where `pods`,
// `selectedTask`, `fechaByDia`, and `buildGradedProgressNode` are already in
// scope from the same component's normal segment-completion path — this is
// just the shared piece: the exact pointer-advance math `onComplete` already
// does, decoupled so both call sites compute it identically. Deliberately
// mirrors `onComplete`'s own `newPodIdx`/`newSegIdx` step so a skip is
// indistinguishable from a real 100% completion to every downstream reader
// (completion %, highest_pod_reached, badge triggers) — none of which store
// anything per-segment, they all just read this same pointer.
export const nextSegmentPointer = (pods, podIndex, segmentIndex) => {
  const pod = pods[podIndex];
  if (segmentIndex < (pod?.segments?.length || 0) - 1) {
    return { newPodIdx: podIndex, newSegIdx: segmentIndex + 1 };
  }
  return { newPodIdx: podIndex + 1, newSegIdx: 0 };
};
