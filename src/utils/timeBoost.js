import { doc, getDoc, updateDoc, increment } from 'firebase/firestore';
import { db } from '../firebase';

// Time Boosts are a flat countable resource (`users.timeBoosts`, a number),
// same shape as Pass Cards (see passCard.js) and for the same reason —
// nothing per-use worth remembering (every boost is a fixed +30 seconds),
// so a plain counter is all this needs. Spending one is self-serve/
// single-party (never peer-to-peer), so this mirrors passCard.js's plain
// read-then-write convention rather than a full `runTransaction` — a
// double-click race losing one extra boost is a low-stakes edge case.
//
// Deliberately only ever called from WorkoutEngine.jsx, which is never the
// component used for a live reassessment exam (ReassessmentEngine.jsx has
// its own separate question UI) — that's what keeps Time Boosts usable
// during a Learning Path/Practice Circle speed round and the
// Recuperaciones gate practice (both render WorkoutEngine with
// `isSpeedRound: true`), while structurally never reaching the actual
// graded reassessment attempt, per Scott's own rule: "the gatekeeping
// practices, not actual assessments ever." Same precedent as Pass Card.
export const TIME_BOOST_SECONDS = 30;

export const redeemTimeBoost = async (uid) => {
  const userRef = doc(db, 'users', uid);
  const snap = await getDoc(userRef);
  const current = snap.data()?.timeBoosts || 0;
  if (current <= 0) return { ok: false, reason: 'exhausted' };
  await updateDoc(userRef, { timeBoosts: increment(-1) });
  return { ok: true, remaining: current - 1 };
};
