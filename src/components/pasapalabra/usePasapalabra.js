import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getCachedCollection } from '../../utils/firestoreCache';
import { fetchVisibility } from '../../utils/pasapalabraAccess';
import { useGameRun } from './useGameRun';

// What every Pasapalabra game needs around its own rules: the clue bank, the
// "is it open to students" check, and saving a finished run.
export function usePasapalabra(game) {
  const { userData } = useAuth();
  const [status, setStatus] = useState('loading'); // 'loading' | 'hidden' | 'error' | 'ready'
  const [clues, setClues] = useState([]);
  const run = useGameRun(game);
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

  return { status, clues, ...run };
}
