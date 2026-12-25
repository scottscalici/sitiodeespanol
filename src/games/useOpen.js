import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { fetchVisibility } from '../utils/pasapalabraAccess';

// Whether this person may play a game with a switch: 'loading' | 'ready' | 'hidden' | 'error'.
export default function useOpen(game) {
  const { userData } = useAuth();
  const isAdmin = userData?.role === 'admin';
  const [status, setStatus] = useState('loading');
  useEffect(() => {
    if (isAdmin) return;
    fetchVisibility()
      .then((visible) => setStatus(visible[game] ? 'ready' : 'hidden'))
      .catch((err) => {
        console.error('Error loading the game:', err);
        setStatus('error');
      });
  }, [game, isAdmin]);
  return isAdmin ? 'ready' : status;
}
