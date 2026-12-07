import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { collection, doc, addDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { getCachedCollection, invalidateCollectionCache } from '../../utils/firestoreCache';
import { AVAILABLE_STYLES, DEFAULT_STYLE_ID, getDefaultOptionsForStyle } from '../../utils/avatarCatalog';
import StudentAvatar from '../../components/StudentAvatar';

// Points-gated unlocks only (`theme`, `avatar_style`) — the only two types
// still reachable via a plain totalPoints threshold rather than a chest
// drop. Everything chest-droppable (avatar_accessory, perk,
// collection_reward, the chest tier/odds config, and collections) lives in
// its own dedicated page now, ChestRewardsManager.jsx — split out on
// purpose so this page and that one each give a clear picture of their own
// unlock path, instead of one long intermixed list.
const TYPE_OPTIONS = [
  { value: 'theme', label: 'Tema (Clásico/Calma toggle)' },
  { value: 'avatar_style', label: 'Estilo de Avatar' },
];

// Every style other than the default one — the default is always free (see
// AvatarBuilderPage.jsx), so it's never a valid target for an unlockable.
// A dropdown here (rather than free text, like `targetId` otherwise is)
// avoids a typo'd style id silently never matching anything at unlock time.
const UNLOCKABLE_STYLE_OPTIONS = AVAILABLE_STYLES.filter((s) => s.id !== DEFAULT_STYLE_ID);

const BLANK_DRAFT = {
  label: '',
  type: 'theme',
  targetId: '',
  unlockPoints: 10000,
};

export default function UnlockablesManager() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState(BLANK_DRAFT);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');

  const load = async () => {
    try {
      const data = await getCachedCollection('unlockables');
      setItems(
        data
          .filter((i) => i.type === 'theme' || i.type === 'avatar_style')
          .sort((a, b) => (a.label || '').localeCompare(b.label || ''))
      );
    } catch (error) {
      console.error('Error loading unlockables:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async () => {
    if (!draft.label.trim() || !draft.targetId.trim() || !draft.unlockPoints) {
      setStatus('❌ Completa etiqueta, id y puntos.');
      return;
    }
    setSaving(true);
    setStatus('');
    try {
      await addDoc(collection(db, 'unlockables'), {
        label: draft.label.trim(),
        type: draft.type,
        targetId: draft.targetId.trim(),
        unlockPoints: Number(draft.unlockPoints),
      });
      invalidateCollectionCache('unlockables');
      setDraft(BLANK_DRAFT);
      setStatus('✅ Agregado.');
      await load();
    } catch (error) {
      console.error('Error adding unlockable:', error);
      setStatus('❌ Error al guardar.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdatePoints = async (item, newPoints) => {
    const value = Number(newPoints);
    if (!value || value === item.unlockPoints) return;
    try {
      await updateDoc(doc(db, 'unlockables', item.id), { unlockPoints: value });
      invalidateCollectionCache('unlockables');
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, unlockPoints: value } : i)));
    } catch (error) {
      console.error('Error updating unlockable:', error);
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`¿Eliminar "${item.label}"? Esto lo vuelve a bloquear para todos.`)) return;
    try {
      await deleteDoc(doc(db, 'unlockables', item.id));
      invalidateCollectionCache('unlockables');
      setItems((prev) => prev.filter((i) => i.id !== item.id));
    } catch (error) {
      console.error('Error deleting unlockable:', error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 font-bold uppercase tracking-widest">
        Cargando...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 flex items-start justify-center p-4 sm:p-8">
      <div className="max-w-3xl w-full space-y-6">
        <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl space-y-5">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-black text-white uppercase tracking-widest flex items-center gap-2">
              <span>🔓</span> Desbloqueables (Puntos)
            </h2>
            <div className="flex items-center gap-3">
              <Link
                to="/admin-secret-portal-chest-rewards"
                className="text-slate-400 hover:text-white text-xs font-bold border border-slate-700 px-3 py-1.5 rounded-lg"
              >
                Recompensas de Cofres →
              </Link>
              <Link
                to="/admin-daily-plan-hub"
                className="text-slate-400 hover:text-white text-xs font-bold border border-slate-700 px-3 py-1.5 rounded-lg"
              >
                ← Hub
              </Link>
            </div>
          </div>

          <p className="text-slate-400 text-xs">
            Solo "Tema" y "Estilo de Avatar" se desbloquean acumulando puntos totales (ej. el tema "Calma").
            Accesorios de avatar, poderes, y las colecciones son solo de cofres — administralos en "Recompensas de
            Cofres" en vez de aquí.
          </p>

          <div className="space-y-2">
            {items.length === 0 && <p className="text-slate-500 text-sm italic">Todavía no hay desbloqueables.</p>}
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center gap-3 bg-slate-900 border border-slate-700 rounded-lg p-3"
              >
                {item.type === 'avatar_style' && (
                  <div className="w-10 h-10 rounded-full overflow-hidden bg-slate-950 shrink-0">
                    <StudentAvatar
                      avatarConfig={{ style: item.targetId, options: getDefaultOptionsForStyle(item.targetId) }}
                      uid={`unlockable-preview-${item.id}`}
                      size={40}
                    />
                  </div>
                )}
                <div className="flex-1 min-w-[140px]">
                  <p className="text-white font-bold text-sm">{item.label}</p>
                  <p className="text-slate-500 text-[10px] font-mono uppercase">{item.type} · {item.targetId}</p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    defaultValue={item.unlockPoints}
                    onBlur={(e) => handleUpdatePoints(item, e.target.value)}
                    className="w-28 bg-slate-800 border border-slate-700 text-white rounded-md px-2 py-1.5 text-sm text-right font-bold focus:outline-none focus:border-indigo-500"
                  />
                  <span className="text-slate-500 text-[10px] font-bold uppercase">pts</span>
                </div>
                <button
                  onClick={() => handleDelete(item)}
                  className="text-rose-400 hover:text-rose-300 text-xs font-bold px-2"
                >
                  Eliminar
                </button>
              </div>
            ))}
          </div>

          <div className="border-t border-slate-700 pt-4 space-y-3">
            <p className="text-xs font-black text-indigo-400 uppercase tracking-widest">+ Nuevo Desbloqueable</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={draft.label}
                onChange={(e) => setDraft((d) => ({ ...d, label: e.target.value }))}
                placeholder="Etiqueta (ej. Tema Calma)"
                className="bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
              />
              <select
                value={draft.type}
                onChange={(e) => {
                  const type = e.target.value;
                  setDraft((d) => ({
                    ...d,
                    type,
                    targetId: type === 'avatar_style' ? UNLOCKABLE_STYLE_OPTIONS[0]?.id || '' : d.targetId,
                  }));
                }}
                className="bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
              >
                {TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {draft.type === 'avatar_style' ? (
                <select
                  value={draft.targetId}
                  onChange={(e) => setDraft((d) => ({ ...d, targetId: e.target.value }))}
                  className="bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                >
                  {UNLOCKABLE_STYLE_OPTIONS.map((style) => (
                    <option key={style.id} value={style.id}>
                      {style.label} ({style.id})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={draft.targetId}
                  onChange={(e) => setDraft((d) => ({ ...d, targetId: e.target.value }))}
                  placeholder="ID del objetivo (ej. calma)"
                  className="bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-indigo-500"
                />
              )}
              <input
                type="number"
                value={draft.unlockPoints}
                onChange={(e) => setDraft((d) => ({ ...d, unlockPoints: e.target.value }))}
                placeholder="Puntos para desbloquear"
                className="bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
              />
              {draft.type === 'avatar_style' && draft.targetId && (
                <div className="flex items-center gap-2 sm:col-span-2">
                  <div className="w-10 h-10 rounded-full overflow-hidden bg-slate-950 shrink-0">
                    <StudentAvatar
                      avatarConfig={{ style: draft.targetId, options: getDefaultOptionsForStyle(draft.targetId) }}
                      uid="unlockable-draft-preview"
                      size={40}
                    />
                  </div>
                  <span className="text-slate-500 text-[10px] font-bold uppercase">Vista previa</span>
                </div>
              )}
            </div>

            {status && (
              <p className={`text-xs font-bold ${status.includes('❌') ? 'text-rose-400' : 'text-emerald-400'}`}>{status}</p>
            )}

            <button
              onClick={handleAdd}
              disabled={saving}
              className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-black uppercase tracking-widest py-3 rounded-lg transition-colors shadow-lg"
            >
              {saving ? 'Guardando...' : 'Agregar Desbloqueable'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
