import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { fetchVisibility } from '../../utils/pasapalabraAccess';
import { isAdminPreview } from '../../utils/pointsHelper';

// What the two weekly puzzles (Palabra misteriosa, La Letra Colada) share on a
// student's page.

// `keeps`: whether this visit is saved at all. `send(uid, progress)` saves everything done
// so far, not only the newest answer, so only the latest save matters.
export const useSaves = (send, preview) => {
  const { currentUser, userData, refreshUserData } = useAuth();
  const [unsaved, setUnsaved] = useState(false);
  const [flash, setFlash] = useState(null);
  const last = useRef(0);
  const keeps = !preview && !!currentUser && !currentUser.isAnonymous && !isAdminPreview(userData);

  const save = async (progress) => {
    if (!keeps) return;
    const turn = ++last.current;
    try {
      const points = await send(currentUser.uid, progress);
      if (points) setFlash({ amount: points });
      if (turn === last.current) setUnsaved(false);
      refreshUserData();
    } catch (err) {
      console.error('Error saving the weekly puzzle:', err);
      if (turn === last.current) setUnsaved(true);
    }
  };
  return { keeps, save, unsaved, flash, userData };
};

// The game's public settings, for a list of its puzzles; `problem` says why there are none.
export const useWeeklySettings = (game, fetchSettings) => {
  const { userData } = useAuth();
  const isAdmin = userData?.role === 'admin';
  const [settings, setSettings] = useState(null);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    Promise.all([fetchSettings(), isAdmin || fetchVisibility().then((games) => games[game])]).then(
      ([loaded, visible]) => {
        if (visible) setSettings(loaded);
        else setProblem('Este juego todavía no está disponible. ¡Vuelve pronto!');
      },
      (err) => {
        console.error('Error loading the weekly puzzles:', err);
        setProblem('No se pudo cargar la lista. Revisa tu conexión y vuelve a intentarlo.');
      }
    );
  }, [game, fetchSettings, isAdmin]);

  return { settings, problem, userData };
};
