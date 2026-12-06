import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, getDocs, doc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';

// Review queue for song_submissions — the one perk that keeps a manual
// approval step (every other redeemable perk is fully automated). No
// pending-count badge anywhere in adminLinks.js for this, matching the same
// precedent as the existing reading-cards grading queue.
const SongTicketQueue = () => {
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);

  useEffect(() => {
    getDocs(collection(db, 'song_submissions'))
      .then((snap) => setSubmissions(snap.docs.map((d) => ({ id: d.id, ...d.data() }))))
      .catch((err) => console.error('Error loading song submissions:', err))
      .finally(() => setLoading(false));
  }, []);

  const handleDecide = async (id, status) => {
    setSavingId(id);
    try {
      await updateDoc(doc(db, 'song_submissions', id), { status });
      setSubmissions((prev) => prev.map((s) => (s.id === id ? { ...s, status } : s)));
    } catch (err) {
      console.error('Error updating song submission:', err);
    } finally {
      setSavingId(null);
    }
  };

  if (loading) {
    return <div className="p-8 text-slate-400 font-bold uppercase tracking-widest animate-pulse">Cargando...</div>;
  }

  const pending = submissions.filter((s) => s.status === 'pending');
  const decided = submissions.filter((s) => s.status !== 'pending');

  const Row = ({ s }) => (
    <div className="p-4 flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm font-bold text-slate-800 truncate">{s.title} — {s.artist}</p>
        <p className="text-xs text-slate-500">
          {s.studentName}
          {s.link && (
            <> · <a href={s.link} target="_blank" rel="noopener noreferrer" className="underline">enlace</a></>
          )}
        </p>
      </div>
      {s.status === 'pending' ? (
        <div className="flex gap-2 shrink-0">
          <button
            type="button"
            disabled={savingId === s.id}
            onClick={() => handleDecide(s.id, 'approved')}
            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black uppercase tracking-widest rounded-lg transition-colors"
          >
            Aprobar
          </button>
          <button
            type="button"
            disabled={savingId === s.id}
            onClick={() => handleDecide(s.id, 'rejected')}
            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-black uppercase tracking-widest rounded-lg transition-colors"
          >
            Rechazar
          </button>
        </div>
      ) : (
        <span className={`text-xs font-black uppercase tracking-widest shrink-0 ${s.status === 'approved' ? 'text-emerald-600' : 'text-rose-500'}`}>
          {s.status === 'approved' ? '✅ Aprobada' : '❌ Rechazada'}
        </span>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-8">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-black text-slate-800 tracking-tight">Boletos de Canción</h1>
          <Link to="/admin-daily-plan-hub" className="text-slate-500 hover:text-slate-700 text-xs font-bold border border-slate-300 px-3 py-1.5 rounded-lg shrink-0">
            ← Hub
          </Link>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 divide-y divide-slate-100">
          {pending.length === 0 ? (
            <p className="p-4 text-sm text-slate-400 italic">No hay boletos pendientes.</p>
          ) : (
            pending.map((s) => <Row key={s.id} s={s} />)
          )}
        </div>

        {decided.length > 0 && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 divide-y divide-slate-100 opacity-70">
            {decided.map((s) => <Row key={s.id} s={s} />)}
          </div>
        )}
      </div>
    </div>
  );
};

export default SongTicketQueue;
