import { useState } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { getCachedCollection } from '../../utils/firestoreCache';
import { awardPoints } from '../../utils/pointsHelper';

const POINTS_PER_CORRECT = 2;

// Saves a finished run of a game in El Recreo: points for the right answers, the
// student's best score, and the all-time top ten.
export function useGameRun(game) {
  const { currentUser, userData } = useAuth();
  const [run, setRun] = useState({ personalBest: 0, leaderboard: [] });
  const [pointsFlash, setPointsFlash] = useState(null);

  // `correct` differs from the score where the score isn't one per right answer.
  // `extra` is anything else the game keeps about this student.
  const saveRun = async (score, correct = score, extra = {}) => {
    if (!currentUser) return;
    try {
      const points = correct * POINTS_PER_CORRECT;
      if (points > 0) {
        await awardPoints(currentUser.uid, points);
        setPointsFlash({ amount: points });
      }
      const ref = doc(db, 'pasapalabra_scores', `${game}_${currentUser.uid}`);
      const personalBest = Math.max((await getDoc(ref)).data()?.personalBest || 0, score);
      await setDoc(
        ref,
        {
          game,
          uid: currentUser.uid,
          name: userData?.firstName ? `${userData.firstName} ${userData.lastName}` : 'Jugador',
          personalBest,
          lastPlayedAt: new Date().toISOString(),
          ...extra,
        },
        { merge: true }
      );
      // One small doc per student and game, so sorting here saves an index.
      const all = await getCachedCollection('pasapalabra_scores', { force: true });
      const leaderboard = all
        .filter((s) => s.game === game)
        .sort((a, b) => (b.personalBest || 0) - (a.personalBest || 0))
        .slice(0, 10);
      setRun({ personalBest, leaderboard });
    } catch (err) {
      console.error('Error saving the game score:', err);
    }
  };

  return { uid: currentUser?.uid, saveRun, pointsFlash, ...run };
}
