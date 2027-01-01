import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { saveRecording } from '../utils/oral';

// The recordings a student has made about one photo or passage, and handing them in.
export default function useEntrega({ foto, exam = false, saved, onSaved }) {
  const { currentUser, userData } = useAuth();
  const uid = currentUser && !currentUser.isAnonymous ? currentUser.uid : null;
  const [clips, setClips] = useState({});
  const [status, setStatus] = useState(null); // saving | error | saved
  const good = Object.fromEntries(Object.entries(clips).filter(([, c]) => c && !c.silent));
  const pending = Object.keys(good).length > 0 && status !== 'saved';
  useEffect(() => {
    if (!pending) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [pending]);

  const keep = (tramo) => (clip) => {
    setClips((c) => ({ ...c, [tramo]: clip }));
    if (clip) setStatus(null);
  };
  const send = async () => {
    setStatus('saving');
    try {
      onSaved(await saveRecording({ uid, nombre: `${userData?.firstName || ''} ${userData?.lastName || ''}`.trim() || userData?.email || '', foto: foto.id, examen: exam, clips: good, previous: saved }));
      setStatus('saved');
    } catch (err) {
      console.error('Error saving the recording:', err);
      setStatus('error');
    }
  };
  return { uid, clips, good, pending, status, keep, send };
}
