import { useEffect, useState } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { getCachedCollection } from '../../utils/firestoreCache';
import { fetchVisibility } from '../../utils/pasapalabraAccess';
import { awardPoints } from '../../utils/pointsHelper';

const POINTS_PER_CORRECT = 2;

// What every Pasapalabra game needs around its own rules: the clue bank, the
// "is it open to students" check, and saving a finished run.
export function usePasapalabra(game) {
  const { currentUser, userData } = useAuth();
  const [status, setStatus] = useState('loading'); // 'loading' | 'hidden' | 'error' | 'ready'
  const [clues, setClues] = useState([]);
  const [run, setRun] = useState({ personalBest: 0, leaderboard: [] });
  const [pointsFlash, setPointsFlash] = useState(null);
  const isAdmin = userData?.role === 'admin';

  useEffect(() => {
    Promise.all([isAdmin || fetchVisibility().then((visible) => visible[game]), getCachedCollection('pasapalabra_clues')])
      .then(([open, bank]) => {
        setClues(bank);
        setStatus(open ? 'ready' : 'hidden');
      })
      .catch((err) => {
        console.error('Error loading Pasapalabra clue bank:', err);
        setStatus('error');
      });
  }, [game, isAdmin]);

  const saveRun = async (score) => {
    if (!currentUser) return;
    try {
      const points = score * POINTS_PER_CORRECT;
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
      console.error('Error saving Pasapalabra score:', err);
    }
  };

  return { status, clues, uid: currentUser?.uid, saveRun, pointsFlash, ...run };
}
