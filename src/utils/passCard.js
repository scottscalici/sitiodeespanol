import { doc, getDoc, updateDoc, increment } from 'firebase/firestore';
import { db } from '../firebase';

// Pass Cards are a flat countable resource (`users.passCards`, a number),
// not an array of individually-won tokens like the rest of `perkTokens` —
// there's nothing per-use worth remembering (no tolerance %, no duration),
// so a plain counter is all this needs. Spending one is a self-serve,
// single-party action (never peer-to-peer like the Trade Market), so this
// mirrors perkRedemption.js's plain read-then-write convention rather than
// a full `runTransaction` — a double-click race losing one extra pass card
// is a low-stakes edge case, not worth the added complexity here.
//
// Deliberately only ever called from WorkoutEngine.jsx, which is never the
// component used for a live reassessment exam (ReassessmentEngine.jsx has
// its own separate question UI) — that's what keeps Pass Cards usable
// during Learning Path segments, Practice Hub circles, and the
// Recuperaciones gate practice (all three render WorkoutEngine), while
// never reaching the actual graded reassessment attempt, per Scott's own
// rule: "the gatekeeping practices, not actual assessments ever."
export const redeemPassCard = async (uid) => {
  const userRef = doc(db, 'users', uid);
  const snap = await getDoc(userRef);
  const current = snap.data()?.passCards || 0;
  if (current <= 0) return { ok: false, reason: 'exhausted' };
  await updateDoc(userRef, { passCards: increment(-1) });
  return { ok: true, remaining: current - 1 };
};
