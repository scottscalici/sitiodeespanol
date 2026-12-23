import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, getDocs, query, orderBy, doc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { getChestConfig, DEFAULT_CHEST_CONFIG } from '../../utils/chests';
import SiteErrorList from './SiteErrorList';
import HomeworkExtensionList from './HomeworkExtensionList';

// Logs every time a student opens an Epic or Legendary chest (see
// MisCofresPage.jsx's logChestAlertIfNeeded) — a plain feed for spotting
// unusual account activity, not a gameplay/reward mechanic. No pending-count
// badge in adminLinks.js, same precedent as SongTicketQueue.

const ITEM_KIND_EMOJI = {
  accessory: '👒',
  pet: '🐾',
  perk: '🎟️',
  pass_card: '🎫',
  time_boost: '⏱️',
};

const formatWhen = (iso) => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' });
  } catch {
    return iso;
  }
};

const TeacherAlertLog = () => {
  const [alerts, setAlerts] = useState([]);
  const [chestConfig, setChestConfig] = useState(DEFAULT_CHEST_CONFIG);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);

  useEffect(() => {
    Promise.all([
      getDocs(query(collection(db, 'chest_alerts'), orderBy('createdAt', 'desc'))),
      getChestConfig(),
    ])
      .then(([snap, config]) => {
        setAlerts(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setChestConfig(config);
      })
      .catch((err) => console.error('Error loading chest alerts:', err))
      .finally(() => setLoading(false));
  }, []);

  const tierLabel = (rarityId) => chestConfig.tiers.find((t) => t.id === rarityId)?.label || rarityId;

  const handleToggleReviewed = async (alert) => {
    setSavingId(alert.id);
    try {
      await updateDoc(doc(db, 'chest_alerts', alert.id), { reviewed: !alert.reviewed });
      setAlerts((prev) => prev.map((a) => (a.id === alert.id ? { ...a, reviewed: !a.reviewed } : a)));
    } catch (err) {
      console.error('Error updating chest alert:', err);
    } finally {
      setSavingId(null);
    }
  };

  if (loading) {
    return <div className="p-8 text-slate-400 font-bold uppercase tracking-widest animate-pulse">Cargando...</div>;
  }

  const unreviewed = alerts.filter((a) => !a.reviewed);
  const reviewed = alerts.filter((a) => a.reviewed);

  const Row = ({ a }) => (
    <div className="p-4 flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm font-bold text-slate-800 truncate">
          {a.studentName || a.uid}{' '}
          {(a.section || a.course) && (
            <span className="text-xs font-normal text-slate-400">
              {[a.section, a.course].filter(Boolean).join(' · ')}
            </span>
          )}
        </p>
        <p className="text-xs text-slate-500">
          Cofre {tierLabel(a.rarity)}
          {a.itemLabel && (
            <>
              {' — '}
              {ITEM_KIND_EMOJI[a.itemKind] || ''} {a.itemLabel}
            </>
          )}
          {' · '}
          {formatWhen(a.createdAt)}
        </p>
      </div>
      <button
        type="button"
        disabled={savingId === a.id}
        onClick={() => handleToggleReviewed(a)}
        className={`shrink-0 px-3 py-1.5 text-xs font-black uppercase tracking-widest rounded-lg transition-colors disabled:opacity-50 ${
          a.reviewed
            ? 'bg-slate-100 text-slate-500 hover:bg-slate-200'
            : 'bg-amber-500 hover:bg-amber-600 text-white'
        }`}
      >
        {a.reviewed ? 'Marcar sin revisar' : 'Marcar revisado'}
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-8">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-black text-slate-800 tracking-tight">Registro de Alertas</h1>
          <Link
            to="/admin-daily-plan-hub"
            className="text-slate-500 hover:text-slate-700 text-xs font-bold border border-slate-300 px-3 py-1.5 rounded-lg shrink-0"
          >
            ← Hub
          </Link>
        </div>
        <SiteErrorList />
        <HomeworkExtensionList />
        <h2 className="text-lg font-black text-slate-800 mb-1!">Cofres Épicos y Legendarios</h2>
        <p className="text-sm text-slate-500">
          Se registra automáticamente cada vez que un estudiante abre un cofre Épico o Legendario — útil para detectar
          actividad inusual en una cuenta.
        </p>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 divide-y divide-slate-100">
          {unreviewed.length === 0 ? (
            <p className="p-4 text-sm text-slate-400 italic">No hay alertas sin revisar.</p>
          ) : (
            unreviewed.map((a) => <Row key={a.id} a={a} />)
          )}
        </div>

        {reviewed.length > 0 && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 divide-y divide-slate-100 opacity-70">
            {reviewed.map((a) => <Row key={a.id} a={a} />)}
          </div>
        )}
      </div>
    </div>
  );
};

export default TeacherAlertLog;
