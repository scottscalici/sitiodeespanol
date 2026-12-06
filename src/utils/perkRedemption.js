import { doc, setDoc, updateDoc, arrayRemove } from 'firebase/firestore';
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
    getCachedCollection('recuperaciones'),
    getCachedCollection('practice_pods'),
  ]);
  const notYetPassed = ownDocs.filter((d) => d.uid === uid && !d.passed);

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
