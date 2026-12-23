import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';

// The words a student has recently gotten wrong in Learning Paths, practice
// circles and recuperación practice: `users.missedWords`, newest first, as
//   { w: Spanish word or infinitive, en, t: tense (verbs only), d: 'YYYY-MM-DD' }
// The teacher's "Quién necesita ayuda" page adds them up by class.
const KEEP = 40;

export const missedKey = ({ w, t }) => `${w}|${t || ''}`;

// Whole sentences and matching pages are left out: neither says which word was
// the problem.
export const missedFromQuestions = (questions, missedIds) => {
  const today = new Date().toLocaleDateString('en-CA');
  return questions
    .filter((q) => missedIds.has(q.id) && q.type !== 'matching' && q._pointCategory !== 'sentence')
    .map((q) =>
      q.isVerb
        ? { w: q.infinitive, en: q.infinitiveEnglish || '', t: q.tense || q.topic.split(': ')[1] || '', d: today }
        : { w: q.correctAnswer.split(', ')[0], en: q.engTrans || '', d: today }
    )
    .filter((entry) => entry.w);
};

export const saveMissedWords = async (uid, entries) => {
  if (!uid || !entries.length) return;
  try {
    const ref = doc(db, 'users', uid);
    const before = (await getDoc(ref)).data()?.missedWords || [];
    const newest = new Map([...before].reverse().concat(entries).map((e) => [missedKey(e), e]));
    const sorted = [...newest.values()].sort((a, b) => b.d.localeCompare(a.d));
    await updateDoc(ref, { missedWords: sorted.slice(0, KEEP) });
  } catch (err) {
    console.error('Error saving missed words:', err);
  }
};
