import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { collection, doc, addDoc, updateDoc, deleteDoc, deleteField, setDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { getCachedCollection, invalidateCollectionCache, invalidateDocCache } from '../../utils/firestoreCache';
import ImageUploadField from '../shared/ImageUploadField';
import { getChestConfig, DEFAULT_CHEST_CONFIG } from '../../utils/chests';
import { isAccessoryActive } from '../../utils/unlockableSeason';
import { normalizeMD } from '../../utils/monthDay';
import { AVAILABLE_STYLES, DEFAULT_STYLE_ID, getDefaultOptionsForStyle } from '../../utils/avatarCatalog';
import StudentAvatar from '../../components/StudentAvatar';

// Generic points-gated rewards (the Calma theme toggle in Header.jsx via
// ThemeUnlockToggle.jsx, avatar accessories, and avatar styles in
// AvatarBuilderPage.jsx) — kept as one small collection so a future
// unlockable (another theme, a badge, whatever) is just a new row here,
// with no new admin page or code needed. `imageUrl` only applies to the
// `avatar_accessory` type — an `avatar_style` behaves like `theme` (a
// plain points threshold, no image/rarity/season).
const TYPE_OPTIONS = [
  { value: 'theme', label: 'Tema (Clásico/Calma toggle)' },
  { value: 'avatar_accessory', label: 'Accesorio de Avatar (imagen personalizada)' },
  { value: 'avatar_style', label: 'Estilo de Avatar' },
  { value: 'perk', label: 'Poder / Power-Up (de cofres)' },
  { value: 'collection_reward', label: 'Recompensa de Colección (fondo de bandera)' },
];

// Every style other than the default one — the default is always free (see
// AvatarBuilderPage.jsx), so it's never a valid target for an unlockable.
// A dropdown here (rather than free text, like `targetId` otherwise is)
// avoids a typo'd style id silently never matching anything at unlock time.
const UNLOCKABLE_STYLE_OPTIONS = AVAILABLE_STYLES.filter((s) => s.id !== DEFAULT_STYLE_ID);

// A perk's `targetId` is one of these 5 fixed mechanic kinds — same
// dropdown-not-free-text reasoning as avatar styles, since a typo'd kind
// would silently never match the redemption code that checks for it.
const PERK_KIND_OPTIONS = [
  { value: 'near_miss_pass', label: 'Pase de Casi-Aprobado' },
  { value: 'skip_segment', label: 'Saltar un Segmento' },
  { value: 'double_points', label: 'Bono de Puntos x2' },
  { value: 'streak_freeze', label: 'Congelar Racha' },
  { value: 'song_ticket', label: 'Boleto de Canción' },
];

const BLANK_DRAFT = {
  label: '',
  type: 'theme',
  targetId: '',
  unlockPoints: 10000,
  imageUrl: '',
  rarity: '',
  seasonStart: '',
  seasonEnd: '',
  weight: 1,
  collection: '',
  tolerancePercent: 10,
  durationMinutes: 15,
  multiplier: 2,
};

export default function UnlockablesManager() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState(BLANK_DRAFT);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');

  // Chest tier configuration (src/utils/chests.js) — tiers are ordered
  // rarest-first, the LAST one is the guaranteed fallback. Driving the
  // avatar-accessory rarity dropdown below from this same live list (not a
  // hardcoded common/rare pair) means adding a tier here immediately makes
  // it choosable for accessories too, no code change needed.
  const [chestConfig, setChestConfig] = useState(DEFAULT_CHEST_CONFIG);
  const [chestSaving, setChestSaving] = useState(false);
  const [chestStatus, setChestStatus] = useState('');

  const load = async () => {
    try {
      const data = await getCachedCollection('unlockables');
      setItems(data.sort((a, b) => (a.label || '').localeCompare(b.label || '')));
    } catch (error) {
      console.error('Error loading unlockables:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    getChestConfig()
      .then(setChestConfig)
      .catch((err) => console.error('Error loading chest config:', err));
  }, []);

  const updateTierField = (idx, field, value) => {
    setChestConfig((prev) => ({
      ...prev,
      tiers: prev.tiers.map((t, i) => (i === idx ? { ...t, [field]: value } : t)),
    }));
  };

  const moveTier = (idx, direction) => {
    setChestConfig((prev) => {
      const tiers = [...prev.tiers];
      const newIdx = idx + direction;
      if (newIdx < 0 || newIdx >= tiers.length) return prev;
      [tiers[idx], tiers[newIdx]] = [tiers[newIdx], tiers[idx]];
      return { ...prev, tiers };
    });
  };

  const addTier = () => {
    setChestConfig((prev) => {
      const tiers = [...prev.tiers];
      tiers.splice(tiers.length - 1, 0, {
        id: `tier_${Date.now()}`,
        label: 'Nuevo Nivel',
        ratePerStreakDay: 0,
        cap: 0,
        points: 50,
      });
      return { ...prev, tiers };
    });
  };

  const removeTier = (idx) => {
    setChestConfig((prev) => (prev.tiers.length <= 1 ? prev : { ...prev, tiers: prev.tiers.filter((_, i) => i !== idx) }));
  };

  const handleSaveChestConfig = async () => {
    setChestSaving(true);
    setChestStatus('');
    try {
      const cleaned = {
        tiers: chestConfig.tiers.map((t, i) => ({
          id: t.id,
          label: t.label,
          points: Number(t.points) || 0,
          ...(i < chestConfig.tiers.length - 1
            ? { ratePerStreakDay: Number(t.ratePerStreakDay) || 0, cap: Number(t.cap) || 0 }
            : {}),
        })),
        dupeMultiplier: Number(chestConfig.dupeMultiplier) || 2,
      };
      await setDoc(doc(db, 'config', 'chests'), cleaned);
      invalidateDocCache('config', 'chests');
      setChestConfig(cleaned);
      setChestStatus('✅ Guardado');
    } catch (error) {
      console.error('Error saving chest config:', error);
      setChestStatus('❌ Error al guardar.');
    } finally {
      setChestSaving(false);
    }
  };

  // Existing collection tags, for a lightweight suggestion list so adding a
  // 2nd/3rd piece to a pack doesn't risk a typo'd re-spelling of its name.
  const existingCollections = [...new Set(items.filter((i) => i.collection).map((i) => i.collection))];

  // Only `theme` and `avatar_style` still unlock via a points threshold —
  // every droppable item (avatar_accessory, perk) is chest-only now, by
  // deliberate policy change: items are meant to feel earned through a
  // chest drop, never grindable past with enough points. collection_reward
  // was never points-unlockable either way (auto-granted on completion).
  const needsUnlockPoints = draft.type === 'theme' || draft.type === 'avatar_style';

  const handleAdd = async () => {
    if (!draft.label.trim() || !draft.targetId.trim() || (needsUnlockPoints && !draft.unlockPoints)) {
      setStatus('❌ Completa etiqueta, id y puntos.');
      return;
    }
    if (draft.type === 'avatar_accessory' && !draft.imageUrl.trim()) {
      setStatus('❌ Un accesorio de avatar necesita una imagen.');
      return;
    }
    if (draft.type === 'collection_reward' && !draft.imageUrl.trim()) {
      setStatus('❌ Una recompensa de colección necesita una imagen (la bandera).');
      return;
    }
    setSaving(true);
    setStatus('');
    try {
      const seasonStart = normalizeMD(draft.seasonStart.trim());
      const seasonEnd = normalizeMD(draft.seasonEnd.trim());
      const hasSeason = !!(seasonStart && seasonEnd);
      await addDoc(collection(db, 'unlockables'), {
        label: draft.label.trim(),
        type: draft.type,
        targetId: draft.targetId.trim(),
        imageUrl: draft.imageUrl.trim(),
        ...(needsUnlockPoints ? { unlockPoints: Number(draft.unlockPoints) } : {}),
        ...(draft.type === 'avatar_accessory'
          ? {
              rarity: draft.rarity || chestConfig.tiers[chestConfig.tiers.length - 1]?.id,
              weight: Number(draft.weight) || 1,
              ...(draft.collection.trim() ? { collection: draft.collection.trim() } : {}),
              // A season window starts in "Automático" (no `active` field at
              // all) so it's governed by the date range from day one —
              // otherwise it would need a manual flip before the schedule
              // ever took effect. No window = the old always-on behavior.
              ...(hasSeason ? { seasonStart, seasonEnd } : { active: true }),
            }
          : {}),
        ...(draft.type === 'perk'
          ? {
              rarity: draft.rarity || chestConfig.tiers[chestConfig.tiers.length - 1]?.id,
              weight: Number(draft.weight) || 1,
              ...(draft.targetId === 'near_miss_pass' ? { tolerancePercent: Number(draft.tolerancePercent) || 10 } : {}),
              ...(draft.targetId === 'double_points'
                ? { durationMinutes: Number(draft.durationMinutes) || 15, multiplier: Number(draft.multiplier) || 2 }
                : {}),
            }
          : {}),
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

  // Lets a teacher re-tag an existing accessory into a different chest tier
  // after the fact — rarity used to only be set once, at creation.
  const handleUpdateRarity = async (item, newRarity) => {
    if (!newRarity || newRarity === item.rarity) return;
    try {
      await updateDoc(doc(db, 'unlockables', item.id), { rarity: newRarity });
      invalidateCollectionCache('unlockables');
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, rarity: newRarity } : i)));
    } catch (error) {
      console.error('Error updating unlockable rarity:', error);
    }
  };

  // `active: false` pulls an accessory out of circulation for NEW unlocks
  // (chest drops in MisCofresPage.jsx, the points-threshold list in
  // AvatarBuilderPage.jsx) without touching students who already own it via
  // `ownedAccessoryIds` — built for seasonal items (a Halloween pumpkin that
  // should stop being obtainable once the season's over, then come back
  // next year). Used directly only for an item with NO season window (a
  // plain on/off switch); one WITH a window goes through
  // handleUpdateActiveMode below instead, since it has a third state.
  const handleUpdateActive = async (item, newActive) => {
    try {
      await updateDoc(doc(db, 'unlockables', item.id), { active: newActive });
      invalidateCollectionCache('unlockables');
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, active: newActive } : i)));
    } catch (error) {
      console.error('Error updating unlockable active state:', error);
    }
  };

  // For an item with a seasonStart/seasonEnd window, `active` is tri-state:
  // 'auto' deletes the field entirely so the date range decides on its own
  // every year; 'true'/'false' pins it one way for this year only, as an
  // override a teacher can lift later by switching back to Automático.
  const handleUpdateActiveMode = async (item, mode) => {
    try {
      if (mode === 'auto') {
        await updateDoc(doc(db, 'unlockables', item.id), { active: deleteField() });
        invalidateCollectionCache('unlockables');
        setItems((prev) =>
          prev.map((i) => {
            if (i.id !== item.id) return i;
            const copy = { ...i };
            delete copy.active;
            return copy;
          })
        );
      } else {
        const newActive = mode === 'true';
        await updateDoc(doc(db, 'unlockables', item.id), { active: newActive });
        invalidateCollectionCache('unlockables');
        setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, active: newActive } : i)));
      }
    } catch (error) {
      console.error('Error updating unlockable active mode:', error);
    }
  };

  // Blank clears the window entirely (back to a plain always-on item);
  // both fields need a value before the date range does anything, so a
  // half-filled pair is left stored as-is rather than guessed at.
  const handleUpdateSeason = async (item, field, value) => {
    const trimmed = normalizeMD(value.trim());
    if (trimmed === (item[field] || '')) return;
    try {
      await updateDoc(doc(db, 'unlockables', item.id), { [field]: trimmed || deleteField() });
      invalidateCollectionCache('unlockables');
      setItems((prev) =>
        prev.map((i) => {
          if (i.id !== item.id) return i;
          if (!trimmed) {
            const copy = { ...i };
            delete copy[field];
            return copy;
          }
          return { ...i, [field]: trimmed };
        })
      );
    } catch (error) {
      console.error('Error updating unlockable season window:', error);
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
            <span>🔓</span> Desbloqueables
          </h2>
          <Link
            to="/admin-daily-plan-hub"
            className="text-slate-400 hover:text-white text-xs font-bold border border-slate-700 px-3 py-1.5 rounded-lg"
          >
            ← Hub
          </Link>
        </div>

        <p className="text-slate-400 text-xs">
          Dos caminos de desbloqueo, según el tipo: "Tema" y "Estilo de Avatar" se desbloquean con puntos totales (ej.
          el tema "Calma"); "Accesorio de Avatar" y "Poder / Power-Up" son solo de cofres — ningún estudiante puede
          conseguirlos acumulando puntos, solo abriendo el cofre correcto. Agrega una fila nueva para cada recompensa
          futura — no requiere código nuevo. Un accesorio de avatar puede llevar un rango de fechas
          (MM-DD) para que se active y desactive solo cada año — deja "Automático" para que las fechas decidan, o
          elige Activo/Inactivo para anular el calendario solo esta vez.
        </p>

        <div className="space-y-2">
          {items.length === 0 && <p className="text-slate-500 text-sm italic">Todavía no hay desbloqueables.</p>}
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center gap-3 bg-slate-900 border border-slate-700 rounded-lg p-3"
            >
              {item.imageUrl && (
                <img src={item.imageUrl} alt="" className="w-10 h-10 object-contain rounded-md bg-slate-950 shrink-0" />
              )}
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
              {(item.type === 'avatar_accessory' || item.type === 'perk') && (
                <select
                  value={item.rarity || chestConfig.tiers[chestConfig.tiers.length - 1]?.id || ''}
                  onChange={(e) => handleUpdateRarity(item, e.target.value)}
                  className="bg-slate-800 border border-slate-700 text-white rounded-md px-2 py-1.5 text-xs focus:outline-none focus:border-indigo-500"
                >
                  {chestConfig.tiers.map((tier) => (
                    <option key={tier.id} value={tier.id}>
                      {tier.label}
                    </option>
                  ))}
                </select>
              )}
              {item.type === 'perk' && (
                <span className="text-slate-500 text-[10px] font-mono">
                  peso {item.weight ?? 1}
                  {item.targetId === 'near_miss_pass' && ` · tolerancia ${item.tolerancePercent ?? 10}`}
                  {item.targetId === 'double_points' && ` · x${item.multiplier ?? 2} / ${item.durationMinutes ?? 15}min`}
                </span>
              )}
              {item.type === 'avatar_accessory' && (
                <span className="text-slate-500 text-[10px] font-mono">
                  peso {item.weight ?? 1}{item.collection ? ` · ${item.collection}` : ''}
                </span>
              )}
              {(item.type === 'theme' || item.type === 'avatar_style') && (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    defaultValue={item.unlockPoints}
                    onBlur={(e) => handleUpdatePoints(item, e.target.value)}
                    className="w-28 bg-slate-800 border border-slate-700 text-white rounded-md px-2 py-1.5 text-sm text-right font-bold focus:outline-none focus:border-indigo-500"
                  />
                  <span className="text-slate-500 text-[10px] font-bold uppercase">pts</span>
                </div>
              )}
              {item.type === 'avatar_accessory' && (
                <div className="flex items-center gap-1 text-[10px] text-slate-400">
                  <input
                    type="text"
                    defaultValue={item.seasonStart || ''}
                    onBlur={(e) => handleUpdateSeason(item, 'seasonStart', e.target.value)}
                    placeholder="Inicio MM-DD"
                    title="Inicio de temporada (MM-DD)"
                    className="w-20 bg-slate-800 border border-slate-700 text-white rounded-md px-1.5 py-1 font-mono focus:outline-none focus:border-indigo-500"
                  />
                  <span>–</span>
                  <input
                    type="text"
                    defaultValue={item.seasonEnd || ''}
                    onBlur={(e) => handleUpdateSeason(item, 'seasonEnd', e.target.value)}
                    placeholder="Fin MM-DD"
                    title="Fin de temporada (MM-DD)"
                    className="w-20 bg-slate-800 border border-slate-700 text-white rounded-md px-1.5 py-1 font-mono focus:outline-none focus:border-indigo-500"
                  />
                </div>
              )}
              {item.type === 'avatar_accessory' &&
                (item.seasonStart && item.seasonEnd ? (
                  <div className="flex items-center gap-1.5">
                    <select
                      value={item.active === true ? 'true' : item.active === false ? 'false' : 'auto'}
                      onChange={(e) => handleUpdateActiveMode(item, e.target.value)}
                      className="bg-slate-800 border border-slate-700 text-white rounded-md px-2 py-1.5 text-xs focus:outline-none focus:border-indigo-500"
                    >
                      <option value="auto">Automático (fechas)</option>
                      <option value="true">Activo</option>
                      <option value="false">Inactivo</option>
                    </select>
                    {item.active === undefined && (
                      <span
                        className={`text-[9px] font-black uppercase tracking-widest ${
                          isAccessoryActive(item) ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      >
                        ahora: {isAccessoryActive(item) ? 'activo' : 'inactivo'}
                      </span>
                    )}
                  </div>
                ) : (
                  <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-slate-400 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={item.active !== false}
                      onChange={(e) => handleUpdateActive(item, e.target.checked)}
                      className="accent-indigo-500"
                    />
                    Activo
                  </label>
                ))}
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
                  // Switching into avatar_style or perk needs a valid
                  // dropdown value right away rather than whatever free text
                  // was typed for a different type.
                  targetId: type === 'avatar_style'
                    ? UNLOCKABLE_STYLE_OPTIONS[0]?.id || ''
                    : type === 'perk'
                      ? PERK_KIND_OPTIONS[0]?.value || ''
                      : d.targetId,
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
            ) : draft.type === 'perk' ? (
              <select
                value={draft.targetId}
                onChange={(e) => setDraft((d) => ({ ...d, targetId: e.target.value }))}
                className="bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
              >
                {PERK_KIND_OPTIONS.map((kind) => (
                  <option key={kind.value} value={kind.value}>
                    {kind.label}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={draft.targetId}
                onChange={(e) => setDraft((d) => ({ ...d, targetId: e.target.value }))}
                placeholder={draft.type === 'collection_reward' ? 'Slug de la colección (ej. paraguay)' : 'ID del objetivo (ej. calma)'}
                className="bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-indigo-500"
              />
            )}
            {needsUnlockPoints && (
              <input
                type="number"
                value={draft.unlockPoints}
                onChange={(e) => setDraft((d) => ({ ...d, unlockPoints: e.target.value }))}
                placeholder="Puntos para desbloquear"
                className="bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
              />
            )}
            {draft.type === 'avatar_accessory' && (
              <>
                <div className="sm:col-span-2">
                  <ImageUploadField
                    value={draft.imageUrl}
                    onChange={(url) => setDraft((d) => ({ ...d, imageUrl: url }))}
                    folder="avatar_accessories"
                    placeholder="https://... (imagen del accesorio)"
                    inputClassName="flex-1 bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <select
                  value={draft.rarity || chestConfig.tiers[chestConfig.tiers.length - 1]?.id || ''}
                  onChange={(e) => setDraft((d) => ({ ...d, rarity: e.target.value }))}
                  className="bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                >
                  {chestConfig.tiers.map((tier) => (
                    <option key={tier.id} value={tier.id}>
                      Rareza (cofres): {tier.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={draft.seasonStart}
                  onChange={(e) => setDraft((d) => ({ ...d, seasonStart: e.target.value }))}
                  placeholder="Inicio temporada MM-DD (opcional)"
                  className="bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-indigo-500"
                />
                <input
                  type="text"
                  value={draft.seasonEnd}
                  onChange={(e) => setDraft((d) => ({ ...d, seasonEnd: e.target.value }))}
                  placeholder="Fin temporada MM-DD (opcional)"
                  className="bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-indigo-500"
                />
                <input
                  type="number"
                  value={draft.weight}
                  onChange={(e) => setDraft((d) => ({ ...d, weight: e.target.value }))}
                  placeholder="Peso (odds dentro del nivel, por defecto 1)"
                  className="bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
                <input
                  type="text"
                  list="existing-collections"
                  value={draft.collection}
                  onChange={(e) => setDraft((d) => ({ ...d, collection: e.target.value }))}
                  placeholder="Colección (opcional, ej. paraguay)"
                  className="bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-indigo-500"
                />
                <datalist id="existing-collections">
                  {existingCollections.map((c) => <option key={c} value={c} />)}
                </datalist>
              </>
            )}
            {draft.type === 'perk' && (
              <>
                <select
                  value={draft.rarity || chestConfig.tiers[chestConfig.tiers.length - 1]?.id || ''}
                  onChange={(e) => setDraft((d) => ({ ...d, rarity: e.target.value }))}
                  className="bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                >
                  {chestConfig.tiers.map((tier) => (
                    <option key={tier.id} value={tier.id}>
                      Rareza (cofres): {tier.label}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  value={draft.weight}
                  onChange={(e) => setDraft((d) => ({ ...d, weight: e.target.value }))}
                  placeholder="Peso (odds dentro del nivel, por defecto 1)"
                  className="bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
                {draft.targetId === 'near_miss_pass' && (
                  <input
                    type="number"
                    value={draft.tolerancePercent}
                    onChange={(e) => setDraft((d) => ({ ...d, tolerancePercent: e.target.value }))}
                    placeholder="Tolerancia (puntos bajo el umbral)"
                    className="bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                )}
                {draft.targetId === 'double_points' && (
                  <>
                    <input
                      type="number"
                      value={draft.durationMinutes}
                      onChange={(e) => setDraft((d) => ({ ...d, durationMinutes: e.target.value }))}
                      placeholder="Duración (minutos)"
                      className="bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                    />
                    <input
                      type="number"
                      value={draft.multiplier}
                      onChange={(e) => setDraft((d) => ({ ...d, multiplier: e.target.value }))}
                      placeholder="Multiplicador (ej. 2)"
                      className="bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                    />
                  </>
                )}
              </>
            )}
            {draft.type === 'collection_reward' && (
              <div className="sm:col-span-2">
                <ImageUploadField
                  value={draft.imageUrl}
                  onChange={(url) => setDraft((d) => ({ ...d, imageUrl: url }))}
                  folder="collection_rewards"
                  placeholder="https://... (imagen de la bandera)"
                  inputClassName="flex-1 bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
            )}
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

      <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl space-y-5">
        <h2 className="text-xl font-black text-white uppercase tracking-widest flex items-center gap-2">
          <span>📦</span> Configuración de Cofres
        </h2>
        <p className="text-slate-400 text-xs">
          Cada 100 puntos que un estudiante gana en un día le dan un cofre. El nivel se sorteia al momento de ganarlo:
          cada nivel (menos el último, el nivel por defecto) tiene su propia probabilidad —{' '}
          <span className="font-mono">mín(tope, racha × tasa)</span> — así que una racha más larga mejora las
          probabilidades de niveles más raros. El orden de la lista importa: de más raro (arriba) a más común
          (abajo) — el último nivel es el que cae cuando ningún otro nivel se sorteó.
        </p>

        <div className="space-y-2">
          {chestConfig.tiers.map((tier, idx) => {
            const isLast = idx === chestConfig.tiers.length - 1;
            return (
              <div key={tier.id} className="bg-slate-900 border border-slate-700 rounded-lg p-3 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    defaultValue={tier.label}
                    onBlur={(e) => updateTierField(idx, 'label', e.target.value)}
                    className="flex-1 min-w-[100px] bg-slate-800 border border-slate-700 text-white rounded-md px-2 py-1.5 text-sm font-bold focus:outline-none focus:border-indigo-500"
                  />
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveTier(idx, -1)}
                      disabled={idx === 0}
                      title="Subir (más raro)"
                      className="w-7 h-7 bg-slate-700 hover:bg-slate-600 disabled:opacity-30 text-white rounded-md text-xs font-black"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => moveTier(idx, 1)}
                      disabled={isLast}
                      title="Bajar (más común)"
                      className="w-7 h-7 bg-slate-700 hover:bg-slate-600 disabled:opacity-30 text-white rounded-md text-xs font-black"
                    >
                      ↓
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeTier(idx)}
                    disabled={chestConfig.tiers.length <= 1}
                    className="text-rose-400 hover:text-rose-300 disabled:opacity-30 text-xs font-bold px-2"
                  >
                    Eliminar
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {isLast ? (
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                      Nivel por defecto — sin probabilidad propia
                    </span>
                  ) : (
                    <>
                      <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-slate-400">
                        Tasa/racha
                        <input
                          type="number"
                          step="0.01"
                          defaultValue={(tier.ratePerStreakDay || 0) * 100}
                          onBlur={(e) => updateTierField(idx, 'ratePerStreakDay', Number(e.target.value) / 100)}
                          className="w-20 bg-slate-800 border border-slate-700 text-white rounded-md px-2 py-1 text-sm text-right focus:outline-none focus:border-indigo-500"
                        />
                        <span>% / día</span>
                      </label>
                      <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-slate-400">
                        Tope
                        <input
                          type="number"
                          step="1"
                          defaultValue={(tier.cap || 0) * 100}
                          onBlur={(e) => updateTierField(idx, 'cap', Number(e.target.value) / 100)}
                          className="w-16 bg-slate-800 border border-slate-700 text-white rounded-md px-2 py-1 text-sm text-right focus:outline-none focus:border-indigo-500"
                        />
                        <span>%</span>
                      </label>
                    </>
                  )}
                  <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-slate-400 ml-auto">
                    Puntos al abrir
                    <input
                      type="number"
                      defaultValue={tier.points}
                      onBlur={(e) => updateTierField(idx, 'points', Number(e.target.value))}
                      className="w-20 bg-slate-800 border border-slate-700 text-white rounded-md px-2 py-1 text-sm text-right font-bold focus:outline-none focus:border-indigo-500"
                    />
                  </label>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={addTier}
          className="text-indigo-400 hover:text-indigo-300 text-xs font-bold"
        >
          + Agregar Nivel
        </button>

        <div className="border-t border-slate-700 pt-4 flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-xs font-bold uppercase text-slate-400">
            Multiplicador si ya lo tiene
            <input
              type="number"
              step="0.1"
              defaultValue={chestConfig.dupeMultiplier}
              onBlur={(e) => setChestConfig((prev) => ({ ...prev, dupeMultiplier: Number(e.target.value) }))}
              className="w-20 bg-slate-900 border border-slate-700 text-white rounded-md px-2 py-1.5 text-sm text-right font-bold focus:outline-none focus:border-indigo-500"
            />
            <span>×</span>
          </label>
          {chestStatus && (
            <p className={`text-xs font-bold ${chestStatus.includes('❌') ? 'text-rose-400' : 'text-emerald-400'}`}>
              {chestStatus}
            </p>
          )}
          <button
            onClick={handleSaveChestConfig}
            disabled={chestSaving}
            className="ml-auto bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-black uppercase tracking-widest py-2.5 px-6 rounded-lg transition-colors shadow-lg"
          >
            {chestSaving ? 'Guardando...' : 'Guardar Configuración'}
          </button>
        </div>
      </div>
      </div>
    </div>
  );
}
