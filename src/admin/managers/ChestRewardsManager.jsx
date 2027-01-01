import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  setDoc,
  getDocs,
  query,
  where,
  writeBatch,
  arrayUnion,
  arrayRemove,
  increment,
} from 'firebase/firestore';
import { db } from '../../firebase';
import { getCachedCollection, invalidateCollectionCache, invalidateDocCache } from '../../utils/firestoreCache';
import ImageUploadField from '../shared/ImageUploadField';
import { getChestConfig, DEFAULT_CHEST_CONFIG } from '../../utils/chests';
import { isAccessoryActive } from '../../utils/unlockableSeason';
import { SLOT_IDS } from '../../utils/avatarCatalog';
import { normalizeMD } from '../../utils/monthDay';
import { MULTI_TOKEN_KINDS } from '../../utils/perkKinds';

// Every place a saved avatar keeps its own copy of an item's picture: the
// field with the item's id, and the field with the picture next to it.
const AVATAR_IMAGE_FIELDS = [
  ['avatarConfig.accessoryId', 'avatarConfig.accessoryImageUrl'],
  ['avatarConfig.petId', 'avatarConfig.petImageUrl'],
  ['avatarConfig.backgroundId', 'avatarConfig.backgroundImageUrl'],
  ...SLOT_IDS.map((slot) => [
    `avatarConfig.slotAccessories.${slot}.id`,
    `avatarConfig.slotAccessories.${slot}.imageUrl`,
  ]),
];

const imageLoads = (url) =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = url;
  });

// Avatars show the picture that was saved with them, so a replaced picture
// has to be handed to everyone already wearing the item. Reads only those
// people. The picture must load first: the address box saves on every key
// press, and half an address would leave avatars with a broken image.
const updateWornImages = async (itemId, newUrl) => {
  if (!newUrl || !(await imageLoads(newUrl))) return;
  await Promise.all(
    AVATAR_IMAGE_FIELDS.map(async ([idField, imageField]) => {
      const wearers = await getDocs(query(collection(db, 'users'), where(idField, '==', itemId)));
      await Promise.all(wearers.docs.map((d) => updateDoc(d.ref, { [imageField]: newUrl })));
    })
  );
};

// Dedicated home for everything chest-droppable — avatar_accessory, pet, perk,
// the chest tier/odds config, and cultural/holiday collections (pieces +
// completion reward). Split out of UnlockablesManager.jsx on purpose: that
// page still owns `theme`/`avatar_style` (points-gated unlocks, nothing to
// do with chests), but mixing those in with the actual chest economy made
// it hard to get a clear picture of "what drops at what rarity, and what
// does completing a set actually pay out." This page is that picture.

const PERK_KIND_OPTIONS = [
  { value: 'pass_card', label: 'Pase (revela respuesta)' },
  { value: 'near_miss_pass', label: 'Pase de Casi-Aprobado' },
  { value: 'grade_bump', label: 'Bono de Nota (Ruta de Aprendizaje)' },
  { value: 'skip_segment', label: 'Saltar un Segmento' },
  { value: 'double_points', label: 'Bono de Puntos x2' },
  { value: 'streak_freeze', label: 'Congelar Racha' },
  { value: 'song_ticket', label: 'Boleto de Canción' },
  { value: 'time_boost', label: 'Boost de Tiempo (+30s)' },
  { value: 'gate_reduction', label: 'Reducción de Práctica (Recuperación)' },
  { value: 'homework_extension', label: 'Extensión de Tarea (+1 clase)' },
  { value: 'chancla', label: 'La Chancla de Abuela (Comida con Cultura)' },
];

// gate_reduction's own 3 shapes — distinct from near_miss_pass (which fakes
// a passing SCORE after an attempt): this instead shrinks the gate's own
// required practice-question count up front, or (bypass) skips the practice
// entirely. See Recuperacion.jsx/perkRedemption.js for how each is read.
const GATE_REDUCTION_TYPE_OPTIONS = [
  { value: 'flat', label: 'Resta un número fijo de preguntas' },
  { value: 'percent', label: 'Reduce un porcentaje (ej. a la mitad)' },
  { value: 'bypass', label: 'Salta la práctica por completo' },
];

// Real now (Dec 2026) — 'corner' stays the original single badge
// (accessoryImageUrl, untouched); the other four are independently worn at
// once, layered on top per-style via config/avatar_slot_positions, set
// visually in AvatarSlotPositionManager.jsx ("Posición de Accesorios").
const ACCESSORY_SLOT_OPTIONS = [
  { value: 'corner', label: 'Esquina (como siempre)' },
  { value: 'hat', label: 'Sombrero' },
  { value: 'earrings', label: 'Aretes' },
  { value: 'glasses', label: 'Lentes' },
  { value: 'facial_hair', label: 'Vello facial' },
];

const BLANK_DRAFT = {
  label: '',
  type: 'avatar_accessory', // 'avatar_accessory' | 'perk'
  targetId: '',
  imageUrl: '',
  rarity: '',
  seasonStart: '',
  seasonEnd: '',
  weight: 1,
  collection: '',
  isCollectionReward: false,
  collectionCategory: 'country', // 'country' | 'holiday' — only meaningful when isCollectionReward
  accessorySlot: 'corner',
  canUseAsBackground: false,
  tolerancePercent: 10,
  durationMinutes: 15,
  multiplier: 2,
  passCardQty: 1,
  tokenQty: 1,
  boostPercent: 10,
  timeBoostQty: 1,
  gateReductionType: 'flat',
  gateReductionAmount: 5,
};

const inputClass =
  'bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500';

export default function ChestRewardsManager() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState(BLANK_DRAFT);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');

  const [chestConfig, setChestConfig] = useState(DEFAULT_CHEST_CONFIG);
  const [chestSaving, setChestSaving] = useState(false);
  const [chestStatus, setChestStatus] = useState('');

  // Which existing item (by id) currently has its image-replace control
  // expanded — collapsed by default so the item list doesn't show a full
  // upload/pick/remove control on every row at once.
  const [editingImageId, setEditingImageId] = useState(null);
  // id of the item currently mid-conversion to pet — disables its button
  // for the (one-time, several-seconds) duration of the migration below.
  const [convertingId, setConvertingId] = useState(null);

  const load = async () => {
    try {
      const data = await getCachedCollection('unlockables');
      setItems(data.filter((i) => ['avatar_accessory', 'perk', 'pet', 'collection_reward'].includes(i.type)));
    } catch (error) {
      console.error('Error loading chest items:', error);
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

  // --- Chest tier config (moved verbatim from UnlockablesManager.jsx) ---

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

  // --- Per-item editing ---

  const handleUpdateRarity = async (item, newRarity) => {
    if (!newRarity || newRarity === item.rarity) return;
    try {
      await updateDoc(doc(db, 'unlockables', item.id), { rarity: newRarity });
      invalidateCollectionCache('unlockables');
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, rarity: newRarity } : i)));
    } catch (error) {
      console.error('Error updating rarity:', error);
    }
  };

  // Re-tag an existing piece into a different (or no) collection. Clearing
  // it back to blank just makes it a standalone droppable item again.
  const handleUpdateCollection = async (item, newCollection) => {
    const trimmed = newCollection.trim();
    if (trimmed === (item.collection || '')) return;
    try {
      await updateDoc(doc(db, 'unlockables', item.id), { collection: trimmed || deleteField() });
      invalidateCollectionCache('unlockables');
      setItems((prev) =>
        prev.map((i) => {
          if (i.id !== item.id) return i;
          if (!trimmed) {
            const copy = { ...i };
            delete copy.collection;
            return copy;
          }
          return { ...i, collection: trimmed };
        })
      );
    } catch (error) {
      console.error('Error updating collection tag:', error);
    }
  };

  // Generic inline editor for a perk's own mechanic field (tolerancePercent,
  // durationMinutes, multiplier, passCardQty) — mirrors handleUpdateRarity's
  // shape. Previously these were only ever set once at creation time; a
  // teacher who wanted to tweak e.g. near_miss_pass's tolerance later had no
  // way to do it short of deleting and recreating the doc.
  const handleUpdatePerkParam = async (item, field, rawValue) => {
    const value = Number(rawValue);
    if (!Number.isFinite(value) || value === item[field]) return;
    try {
      await updateDoc(doc(db, 'unlockables', item.id), { [field]: value });
      invalidateCollectionCache('unlockables');
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, [field]: value } : i)));
    } catch (error) {
      console.error(`Error updating ${field}:`, error);
    }
  };

  // Replaces an existing item's artwork IN PLACE — same doc id, so a
  // student who already owns it (or already has it counting toward a
  // collection) keeps that ownership; only the image changes. This was
  // the alternative Scott asked for instead of delete-and-recreate, which
  // orphans anyone who'd already collected the old piece (a collection's
  // required-pieces list is computed live from whatever currently carries
  // its `collection` tag — see checkCollectionCompletion).
  const handleUpdateImage = async (item, newUrl) => {
    try {
      await updateDoc(doc(db, 'unlockables', item.id), { imageUrl: newUrl });
      invalidateCollectionCache('unlockables');
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, imageUrl: newUrl } : i)));
      await updateWornImages(item.id, newUrl);
    } catch (error) {
      console.error('Error updating image:', error);
    }
  };

  const handleUpdateAccessorySlot = async (item, newSlot) => {
    if (!newSlot || newSlot === (item.accessorySlot || 'corner')) return;
    try {
      await updateDoc(doc(db, 'unlockables', item.id), { accessorySlot: newSlot });
      invalidateCollectionCache('unlockables');
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, accessorySlot: newSlot } : i)));
    } catch (error) {
      console.error('Error updating accessory slot:', error);
    }
  };

  // Independent of accessorySlot — a flag is "corner" slot AND background-
  // eligible at once; a hat might be neither. Either checkbox can be true
  // on its own, both, or neither, since Fondo and the worn-accessory spot
  // are separate avatarConfig fields a student picks independently (see
  // AvatarBuilderPage.jsx).
  const handleUpdateBackgroundEligible = async (item, checked) => {
    try {
      await updateDoc(doc(db, 'unlockables', item.id), { canUseAsBackground: checked });
      invalidateCollectionCache('unlockables');
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, canUseAsBackground: checked } : i)));
    } catch (error) {
      console.error('Error updating background eligibility:', error);
    }
  };

  // Self-service version of the Loro/Dragón/Grifo/Coquí migrations that
  // CLAUDE.md documents as having needed a one-off admin-SDK script each
  // time, run with Scott watching to approve it — this is that same
  // migration, but as a button here instead, so it no longer needs a dev
  // session: Scott clicking it himself in his own browser is the human in
  // the loop the old script-based approach required.
  //
  // Flips `type` to 'pet' and, for every student who already owns this
  // item as an accessory, moves that ownership over: ownedAccessoryIds →
  // ownedPetIds, accessoryCounts → petCounts (spares carry over, not just
  // the first copy), and — if it's currently equipped in the avatar's
  // corner slot — unequips it from there, auto-equipping it as the
  // student's pet only if they don't already have one chosen (never
  // clobbers a pet they already picked). The item's own `collection` tag
  // (if any) is left untouched, since a pet can already count toward a
  // collection the same way an accessory can (see chests.js's
  // checkCollectionCompletion) — only ownership/equip state moves.
  //
  // User-doc writes happen in batches BEFORE the catalog doc's own type
  // flips, so a failure partway through never leaves the item already
  // reading as a pet with some students' ownership still unmigrated.
  const handleConvertToPet = async (item) => {
    if (item.type !== 'avatar_accessory' || convertingId) return;
    if (
      !window.confirm(
        `¿Convertir "${item.label}" en mascota?\n\nEsto migrará a cualquier estudiante que ya la tenga de Accesorios a Mascotas (incluyendo duplicados) y la quitará de cualquier avatar donde esté puesta en la esquina. Si la colección/rareza siguen aplicando, se mantienen igual.\n\nEsta acción revisa a TODOS los estudiantes y puede tardar unos segundos.`
      )
    ) {
      return;
    }
    setConvertingId(item.id);
    setStatus('');
    try {
      const usersSnap = await getDocs(collection(db, 'users'));
      const affected = usersSnap.docs.filter((d) => {
        const u = d.data();
        return (u.ownedAccessoryIds || []).includes(item.id) || u.avatarConfig?.accessoryId === item.id;
      });

      // Firestore batches cap at 500 writes — chunked defensively, though a
      // single classroom's roster is nowhere near that.
      for (let i = 0; i < affected.length; i += 400) {
        const batch = writeBatch(db);
        affected.slice(i, i + 400).forEach((docSnap) => {
          const u = docSnap.data();
          const spareCount = u.accessoryCounts?.[item.id] || 0;
          const payload = {
            ownedAccessoryIds: arrayRemove(item.id),
            ownedPetIds: arrayUnion(item.id),
            [`accessoryCounts.${item.id}`]: deleteField(),
          };
          if (spareCount > 0) payload[`petCounts.${item.id}`] = increment(spareCount);
          if (u.avatarConfig?.accessoryId === item.id) {
            payload['avatarConfig.accessoryId'] = null;
            payload['avatarConfig.accessoryImageUrl'] = null;
            if (!u.avatarConfig?.petId) {
              payload['avatarConfig.petId'] = item.id;
              payload['avatarConfig.petImageUrl'] = item.imageUrl;
            }
          }
          batch.update(docSnap.ref, payload);
        });
        await batch.commit();
      }

      await updateDoc(doc(db, 'unlockables', item.id), {
        type: 'pet',
        accessorySlot: deleteField(),
        canUseAsBackground: deleteField(),
      });
      invalidateCollectionCache('unlockables');
      await load();
      setStatus(`✅ "${item.label}" ahora es una mascota — ${affected.length} estudiante(s) migrado(s).`);
    } catch (error) {
      console.error('Error converting item to pet:', error);
      setStatus('❌ Error al convertir en mascota. Revisa la consola.');
    } finally {
      setConvertingId(null);
    }
  };

  const handleUpdateActive = async (item, newActive) => {
    try {
      await updateDoc(doc(db, 'unlockables', item.id), { active: newActive, activeWithMerge: deleteField() });
      invalidateCollectionCache('unlockables');
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, active: newActive, activeWithMerge: false } : i)));
    } catch (error) {
      console.error('Error updating active state:', error);
    }
  };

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
      console.error('Error updating active mode:', error);
    }
  };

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
      console.error('Error updating season window:', error);
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`¿Eliminar "${item.label}"? Esto lo vuelve a bloquear para todos.`)) return;
    try {
      await deleteDoc(doc(db, 'unlockables', item.id));
      invalidateCollectionCache('unlockables');
      setItems((prev) => prev.filter((i) => i.id !== item.id));
    } catch (error) {
      console.error('Error deleting item:', error);
    }
  };

  const existingCollections = [...new Set(items.filter((i) => i.collection).map((i) => i.collection))];

  const handleAdd = async () => {
    if (!draft.label.trim() || !draft.targetId.trim()) {
      setStatus('❌ Completa etiqueta e id.');
      return;
    }
    if ((draft.type === 'avatar_accessory' || draft.type === 'pet') && !draft.imageUrl.trim()) {
      setStatus('❌ Necesita una imagen.');
      return;
    }
    setSaving(true);
    setStatus('');
    try {
      const seasonStart = normalizeMD(draft.seasonStart.trim());
      const seasonEnd = normalizeMD(draft.seasonEnd.trim());
      const hasSeason = !!(seasonStart && seasonEnd);
      // A collection-reward item is never itself chest-droppable — no
      // rarity/weight/season, and it's tagged `rewardForCollection` instead
      // of `collection` so it's never counted as one of the pieces a
      // student needs to complete that same set. See chests.js's
      // checkCollectionCompletion for how this is read at grant time.
      await addDoc(collection(db, 'unlockables'), {
        label: draft.label.trim(),
        type: draft.type,
        targetId: draft.targetId.trim(),
        imageUrl: draft.imageUrl.trim(),
        // Slot/background-eligibility apply to every avatar_accessory
        // regardless of whether it's also a collection reward — a flag
        // reward is just as background-eligible as a plain droppable one.
        ...(draft.type === 'avatar_accessory'
          ? { accessorySlot: draft.accessorySlot, canUseAsBackground: draft.canUseAsBackground }
          : {}),
        ...((draft.type === 'avatar_accessory' || draft.type === 'pet') && draft.isCollectionReward
          ? { rewardForCollection: draft.collection.trim(), collectionCategory: draft.collectionCategory }
          : {
              rarity: draft.rarity || chestConfig.tiers[chestConfig.tiers.length - 1]?.id,
              weight: Number(draft.weight) || 1,
              ...((draft.type === 'avatar_accessory' || draft.type === 'pet') && draft.collection.trim()
                ? { collection: draft.collection.trim() }
                : {}),
              ...(draft.type === 'avatar_accessory' || draft.type === 'pet'
                ? hasSeason
                  ? { seasonStart, seasonEnd }
                  : { active: true }
                : {}),
              ...(draft.type === 'perk' && draft.targetId === 'near_miss_pass'
                ? { tolerancePercent: Number(draft.tolerancePercent) || 10 }
                : {}),
              ...(draft.type === 'perk' && draft.targetId === 'grade_bump'
                ? { boostPercent: Number(draft.boostPercent) || 10 }
                : {}),
              ...(draft.type === 'perk' && draft.targetId === 'double_points'
                ? { durationMinutes: Number(draft.durationMinutes) || 15, multiplier: Number(draft.multiplier) || 2 }
                : {}),
              ...(draft.type === 'perk' && draft.targetId === 'pass_card'
                ? { passCardQty: Math.max(1, Number(draft.passCardQty) || 1) }
                : {}),
              ...(draft.type === 'perk' && MULTI_TOKEN_KINDS.includes(draft.targetId)
                ? { tokenQty: Math.max(1, Number(draft.tokenQty) || 1) }
                : {}),
              ...(draft.type === 'perk' && draft.targetId === 'time_boost'
                ? { timeBoostQty: Math.max(1, Number(draft.timeBoostQty) || 1) }
                : {}),
              ...(draft.type === 'perk' && draft.targetId === 'gate_reduction'
                ? {
                    reductionType: draft.gateReductionType,
                    ...(draft.gateReductionType !== 'bypass'
                      ? { reductionAmount: Math.max(1, Number(draft.gateReductionAmount) || 1) }
                      : {}),
                  }
                : {}),
            }),
      });
      invalidateCollectionCache('unlockables');
      setDraft(BLANK_DRAFT);
      setStatus('✅ Agregado.');
      await load();
    } catch (error) {
      console.error('Error adding item:', error);
      setStatus('❌ Error al guardar.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 font-bold uppercase tracking-widest">
        Cargando...
      </div>
    );
  }

  // Items used to render in whatever arbitrary order Firestore returned
  // them — with 70+ catalog docs and no grouping, a newly-added item was
  // genuinely hard to find by eye (this is also how a mislabeled duplicate
  // can go unnoticed: it doesn't sit next to the real item it was meant to
  // match). Sort by type first (so avatar_accessory/pet/perk cluster
  // together), then alphabetically by label within each type.
  const TYPE_SORT_ORDER = { avatar_accessory: 0, pet: 1, perk: 2 };
  const byTypeThenLabel = (a, b) => {
    const ta = TYPE_SORT_ORDER[a.type] ?? 99;
    const tb = TYPE_SORT_ORDER[b.type] ?? 99;
    if (ta !== tb) return ta - tb;
    return (a.label || '').localeCompare(b.label || '', 'es');
  };

  // Group everything into: collections (pieces + their reward, found via
  // either the new rewardForCollection field or the older collection_reward
  // type), and standalone items (no collection either way).
  const collectionsMap = {};
  items.forEach((item) => {
    if ((item.type === 'avatar_accessory' || item.type === 'perk' || item.type === 'pet') && item.collection) {
      collectionsMap[item.collection] = collectionsMap[item.collection] || { pieces: [], reward: null };
      collectionsMap[item.collection].pieces.push(item);
    }
  });
  items.forEach((item) => {
    if ((item.type === 'avatar_accessory' || item.type === 'pet') && item.rewardForCollection) {
      const key = item.rewardForCollection;
      collectionsMap[key] = collectionsMap[key] || { pieces: [], reward: null };
      collectionsMap[key].reward = { ...item, __kind: item.type === 'pet' ? 'pet' : 'accessory' };
    }
    if (item.type === 'collection_reward') {
      collectionsMap[item.targetId] = collectionsMap[item.targetId] || { pieces: [], reward: null };
      collectionsMap[item.targetId].reward = { ...item, __kind: 'background' };
    }
  });
  const collectionSlugs = Object.keys(collectionsMap).sort();
  collectionSlugs.forEach((slug) => collectionsMap[slug].pieces.sort(byTypeThenLabel));
  const standaloneItems = items
    .filter((i) => (i.type === 'avatar_accessory' || i.type === 'perk' || i.type === 'pet') && !i.collection && !i.rewardForCollection)
    .sort(byTypeThenLabel);

  const renderRarityDropdown = (item) => (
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
  );

  const renderItemRow = (item) => (
    <div key={item.id}>
    <div className="flex flex-wrap items-center gap-3 bg-slate-900 border border-slate-700 rounded-lg p-3">
      {item.imageUrl && (
        <img src={item.imageUrl} alt="" className="w-10 h-10 object-contain rounded-md bg-slate-950 shrink-0" />
      )}
      <div className="flex-1 min-w-[140px]">
        <p className="text-white font-bold text-sm">{item.label}</p>
        <p className="text-slate-500 text-[10px] font-mono uppercase">{item.type} · {item.targetId}</p>
      </div>
      {(item.type === 'avatar_accessory' || item.type === 'pet') && (
        <button
          type="button"
          onClick={() => setEditingImageId((prev) => (prev === item.id ? null : item.id))}
          title="Reemplazar la imagen de este ítem (quien ya lo tenga lo conserva, y los avatares que lo llevan muestran la nueva imagen)"
          className="text-sky-400 hover:text-sky-300 text-[10px] font-black uppercase tracking-widest px-2 shrink-0"
        >
          🖼️ {editingImageId === item.id ? 'Cerrar' : 'Reemplazar imagen'}
        </button>
      )}
      {renderRarityDropdown(item)}
      <input
        type="text"
        list="existing-collections"
        defaultValue={item.collection || ''}
        onBlur={(e) => handleUpdateCollection(item, e.target.value)}
        placeholder="Colección"
        title="Colección (deja en blanco para un ítem suelto)"
        className="w-28 bg-slate-800 border border-slate-700 text-white rounded-md px-2 py-1.5 text-xs font-mono focus:outline-none focus:border-indigo-500"
      />
      {item.type === 'perk' && (
        <span className="flex items-center gap-1.5 text-slate-500 text-[10px] font-mono">
          peso {item.weight ?? 1}
          {item.targetId === 'near_miss_pass' && (
            <>
              · tolerancia
              <input
                type="number"
                defaultValue={item.tolerancePercent ?? 10}
                onBlur={(e) => handleUpdatePerkParam(item, 'tolerancePercent', e.target.value)}
                className="w-12 bg-slate-800 border border-slate-700 text-white rounded px-1 py-0.5 text-[10px] focus:outline-none focus:border-indigo-500"
              />
            </>
          )}
          {item.targetId === 'double_points' && (
            <>
              · x
              <input
                type="number"
                step="0.1"
                defaultValue={item.multiplier ?? 2}
                onBlur={(e) => handleUpdatePerkParam(item, 'multiplier', e.target.value)}
                className="w-12 bg-slate-800 border border-slate-700 text-white rounded px-1 py-0.5 text-[10px] focus:outline-none focus:border-indigo-500"
              />
              /
              <input
                type="number"
                defaultValue={item.durationMinutes ?? 15}
                onBlur={(e) => handleUpdatePerkParam(item, 'durationMinutes', e.target.value)}
                className="w-12 bg-slate-800 border border-slate-700 text-white rounded px-1 py-0.5 text-[10px] focus:outline-none focus:border-indigo-500"
              />
              min
            </>
          )}
          {item.targetId === 'pass_card' && (
            <>
              · cantidad
              <input
                type="number"
                min="1"
                defaultValue={item.passCardQty ?? 1}
                onBlur={(e) => handleUpdatePerkParam(item, 'passCardQty', e.target.value)}
                className="w-12 bg-slate-800 border border-slate-700 text-white rounded px-1 py-0.5 text-[10px] focus:outline-none focus:border-indigo-500"
              />
            </>
          )}
          {MULTI_TOKEN_KINDS.includes(item.targetId) && (
            <>
              · otorga
              <input
                type="number"
                min="1"
                defaultValue={item.tokenQty ?? 1}
                onBlur={(e) => handleUpdatePerkParam(item, 'tokenQty', e.target.value)}
                className="w-12 bg-slate-800 border border-slate-700 text-white rounded px-1 py-0.5 text-[10px] focus:outline-none focus:border-indigo-500"
              />
            </>
          )}
          {item.targetId === 'time_boost' && (
            <>
              · otorga
              <input
                type="number"
                min="1"
                defaultValue={item.timeBoostQty ?? 1}
                onBlur={(e) => handleUpdatePerkParam(item, 'timeBoostQty', e.target.value)}
                className="w-12 bg-slate-800 border border-slate-700 text-white rounded px-1 py-0.5 text-[10px] focus:outline-none focus:border-indigo-500"
              />
            </>
          )}
          {item.targetId === 'grade_bump' && (
            <>
              · bono
              <input
                type="number"
                defaultValue={item.boostPercent ?? 10}
                onBlur={(e) => handleUpdatePerkParam(item, 'boostPercent', e.target.value)}
                className="w-12 bg-slate-800 border border-slate-700 text-white rounded px-1 py-0.5 text-[10px] focus:outline-none focus:border-indigo-500"
              />
              %
            </>
          )}
          {item.targetId === 'gate_reduction' && item.reductionType !== 'bypass' && (
            <>
              · {item.reductionType === 'percent' ? '%' : 'preguntas'}
              <input
                type="number"
                min="1"
                defaultValue={item.reductionAmount ?? 5}
                onBlur={(e) => handleUpdatePerkParam(item, 'reductionAmount', e.target.value)}
                className="w-12 bg-slate-800 border border-slate-700 text-white rounded px-1 py-0.5 text-[10px] focus:outline-none focus:border-indigo-500"
              />
            </>
          )}
          {item.targetId === 'gate_reduction' && item.reductionType === 'bypass' && (
            <span className="text-amber-400">· salta la práctica por completo</span>
          )}
        </span>
      )}
      {item.type === 'avatar_accessory' && (
        <>
          <select
            value={item.accessorySlot || 'corner'}
            onChange={(e) => handleUpdateAccessorySlot(item, e.target.value)}
            title="Dónde se dibuja este accesorio — la posición exacta por estilo se ajusta en Posición de Accesorios"
            className="bg-slate-800 border border-slate-700 text-white rounded-md px-2 py-1.5 text-xs focus:outline-none focus:border-indigo-500"
          >
            {ACCESSORY_SLOT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-sky-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={!!item.canUseAsBackground}
              onChange={(e) => handleUpdateBackgroundEligible(item, e.target.checked)}
              className="accent-sky-500"
            />
            Puede ser fondo
          </label>
          <button
            type="button"
            onClick={() => handleConvertToPet(item)}
            disabled={convertingId === item.id}
            title="Convierte este accesorio en mascota — migra a cualquier estudiante que ya lo tenga"
            className="text-emerald-400 hover:text-emerald-300 disabled:opacity-50 text-[10px] font-black uppercase tracking-widest px-2 shrink-0"
          >
            {convertingId === item.id ? 'Convirtiendo...' : '🐾 Convertir en Mascota'}
          </button>
        </>
      )}
      {(item.type === 'avatar_accessory' || item.type === 'pet') && (
        <>
          <div className="flex items-center gap-1 text-[10px] text-slate-400">
            <input
              type="text"
              defaultValue={item.seasonStart || ''}
              onBlur={(e) => handleUpdateSeason(item, 'seasonStart', e.target.value)}
              placeholder="Inicio MM-DD"
              className="w-20 bg-slate-800 border border-slate-700 text-white rounded-md px-1.5 py-1 font-mono focus:outline-none focus:border-indigo-500"
            />
            <span>–</span>
            <input
              type="text"
              defaultValue={item.seasonEnd || ''}
              onBlur={(e) => handleUpdateSeason(item, 'seasonEnd', e.target.value)}
              placeholder="Fin MM-DD"
              className="w-20 bg-slate-800 border border-slate-700 text-white rounded-md px-1.5 py-1 font-mono focus:outline-none focus:border-indigo-500"
            />
          </div>
          {item.seasonStart && item.seasonEnd ? (
            <select
              value={item.active === true ? 'true' : item.active === false ? 'false' : 'auto'}
              onChange={(e) => handleUpdateActiveMode(item, e.target.value)}
              className="bg-slate-800 border border-slate-700 text-white rounded-md px-2 py-1.5 text-xs focus:outline-none focus:border-indigo-500"
            >
              <option value="auto">Automático ({isAccessoryActive(item) ? 'activo' : 'inactivo'})</option>
              <option value="true">Activo</option>
              <option value="false">Inactivo</option>
            </select>
          ) : (
            <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-slate-400 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isAccessoryActive(item)}
                onChange={(e) => handleUpdateActive(item, e.target.checked)}
                className="accent-indigo-500"
              />
              Activo
            </label>
          )}
        </>
      )}
      {item.type === 'perk' && (
        <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-slate-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={isAccessoryActive(item)}
            onChange={(e) => handleUpdateActive(item, e.target.checked)}
            className="accent-indigo-500"
          />
          Sale en cofres
        </label>
      )}
      <button onClick={() => handleDelete(item)} className="text-rose-400 hover:text-rose-300 text-xs font-bold px-2">
        Eliminar
      </button>
    </div>
    {editingImageId === item.id && (
      <div className="mt-2 bg-slate-800 border border-sky-700 rounded-lg p-3">
        <ImageUploadField
          value={item.imageUrl}
          onChange={(url) => handleUpdateImage(item, url)}
          folder={item.type === 'pet' ? 'pets' : 'avatar_accessories'}
          placeholder={item.type === 'pet' ? 'https://... (imagen de la mascota)' : 'https://... (imagen del accesorio)'}
          inputClassName="flex-1 bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
        />
      </div>
    )}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-950 flex items-start justify-center p-4 sm:p-8">
      <div className="max-w-4xl w-full space-y-6">
        <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl space-y-5">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-black text-white uppercase tracking-widest flex items-center gap-2">
              <span>🎁</span> Recompensas de Cofres
            </h2>
            <div className="flex items-center gap-3">
              <Link
                to="/admin-secret-portal-unlockables"
                className="text-slate-400 hover:text-white text-xs font-bold border border-slate-700 px-3 py-1.5 rounded-lg"
              >
                Temas/Estilos →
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
            Todo lo que puede caer de un cofre — accesorios de avatar, mascotas, poderes, y las colecciones culturales/de
            temporada — vive aquí, separado de Temas/Estilos (esos se desbloquean con puntos, no con cofres).
            Cada ítem con una "Colección" se agrupa con sus compañeros de set más abajo; su recompensa de
            completar el set se muestra junto a ellos.
          </p>
          {status && (
            <p className={`text-xs font-bold ${status.includes('❌') ? 'text-rose-400' : 'text-emerald-400'}`}>
              {status}
            </p>
          )}
        </div>

        {collectionSlugs.length > 0 && (
          <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl space-y-4">
            <h3 className="text-lg font-black text-white uppercase tracking-widest">Colecciones</h3>
            {collectionSlugs.map((slug) => {
              const { pieces, reward } = collectionsMap[slug];
              return (
                <div key={slug} className="bg-slate-900/60 border border-slate-700 rounded-xl p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-indigo-300 font-black uppercase tracking-widest text-sm">{slug}</p>
                    <span className="text-slate-500 text-[10px] font-mono">{pieces.length} pieza(s)</span>
                  </div>
                  <div className="space-y-2">{pieces.map(renderItemRow)}</div>
                  <div className="pt-2 border-t border-slate-700">
                    {reward ? (
                      <div>
                      <div className="flex flex-wrap items-center gap-3 bg-emerald-950/40 border border-emerald-800 rounded-lg p-3">
                        {reward.imageUrl && (
                          <img src={reward.imageUrl} alt="" className="w-10 h-10 object-contain rounded-md bg-slate-950 shrink-0" />
                        )}
                        <div className="flex-1 min-w-[140px]">
                          <p className="text-emerald-300 font-bold text-sm">🏆 {reward.label}</p>
                          <p className="text-emerald-600 text-[10px] font-mono uppercase">
                            recompensa al completar ·{' '}
                            {reward.__kind === 'background'
                              ? 'fondo de avatar'
                              : reward.__kind === 'pet'
                              ? 'mascota'
                              : 'accesorio normal'}
                            {reward.collectionCategory && ` · ${reward.collectionCategory === 'holiday' ? 'Festividades' : 'Pasaporte'}`}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setEditingImageId((prev) => (prev === reward.id ? null : reward.id))}
                          title="Reemplazar la imagen de esta recompensa (los avatares que la llevan muestran la nueva imagen)"
                          className="text-sky-400 hover:text-sky-300 text-[10px] font-black uppercase tracking-widest px-2 shrink-0"
                        >
                          🖼️ {editingImageId === reward.id ? 'Cerrar' : 'Reemplazar imagen'}
                        </button>
                        <button onClick={() => handleDelete(reward)} className="text-rose-400 hover:text-rose-300 text-xs font-bold px-2">
                          Eliminar
                        </button>
                      </div>
                      {editingImageId === reward.id && (
                        <div className="mt-2 bg-slate-800 border border-sky-700 rounded-lg p-3">
                          <ImageUploadField
                            value={reward.imageUrl}
                            onChange={(url) => handleUpdateImage(reward, url)}
                            folder={reward.__kind === 'pet' ? 'pets' : 'avatar_accessories'}
                            placeholder="https://... (imagen de la recompensa)"
                            inputClassName="flex-1 bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                          />
                        </div>
                      )}
                      </div>
                    ) : (
                      <p className="text-amber-400 text-xs font-bold">
                        ⚠️ Sin recompensa de completar — agrega un accesorio o mascota abajo marcado "Es la
                        recompensa de esta colección".
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl space-y-3">
          <h3 className="text-lg font-black text-white uppercase tracking-widest">Ítems Sueltos</h3>
          {standaloneItems.length === 0 ? (
            <p className="text-slate-500 text-sm italic">No hay ítems sueltos.</p>
          ) : (
            <div className="space-y-2">{standaloneItems.map(renderItemRow)}</div>
          )}
        </div>

        <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl space-y-3">
          <p className="text-xs font-black text-indigo-400 uppercase tracking-widest">+ Nuevo Ítem</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={draft.label}
              onChange={(e) => setDraft((d) => ({ ...d, label: e.target.value }))}
              placeholder="Etiqueta (ej. Corona de Reyes)"
              className={inputClass}
            />
            <select
              value={draft.type}
              onChange={(e) => {
                const type = e.target.value;
                setDraft((d) => ({ ...d, type, targetId: type === 'perk' ? PERK_KIND_OPTIONS[0]?.value || '' : '' }));
              }}
              className={inputClass}
            >
              <option value="avatar_accessory">Accesorio de Avatar</option>
              <option value="pet">Mascota</option>
              <option value="perk">Poder / Power-Up</option>
            </select>
            {draft.type === 'perk' ? (
              <select
                value={draft.targetId}
                onChange={(e) => setDraft((d) => ({ ...d, targetId: e.target.value }))}
                className={inputClass}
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
                placeholder="ID (ej. corona_reyes)"
                className={`${inputClass} font-mono`}
              />
            )}
            {(draft.type === 'avatar_accessory' || draft.type === 'pet') && (
              <div className="sm:col-span-2">
                <ImageUploadField
                  value={draft.imageUrl}
                  onChange={(url) => setDraft((d) => ({ ...d, imageUrl: url }))}
                  folder={draft.type === 'pet' ? 'pets' : 'avatar_accessories'}
                  placeholder={draft.type === 'pet' ? 'https://... (imagen de la mascota)' : 'https://... (imagen del accesorio)'}
                  inputClassName={`flex-1 ${inputClass}`}
                />
              </div>
            )}
            {(draft.type === 'avatar_accessory' || draft.type === 'pet') && (
              <label className="flex items-center gap-2 sm:col-span-2 text-xs font-bold uppercase text-amber-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={draft.isCollectionReward}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      isCollectionReward: e.target.checked,
                      // Scott's standing call for an avatar_accessory reward:
                      // every one should be earnable as a background option,
                      // never auto-applied — pre-check it here so a new
                      // reward starts right rather than relying on the admin
                      // to remember the separate "Puede usarse como fondo"
                      // box below. Still freely uncheckable per item. A pet
                      // reward has no background slot at all, so this is a
                      // no-op for that type (canUseAsBackground is never
                      // read/written for 'pet' elsewhere in this file).
                      canUseAsBackground: e.target.checked ? true : d.canUseAsBackground,
                    }))
                  }
                  className="accent-amber-500"
                />
                Es la recompensa de esta colección (no cae de cofres por su cuenta)
              </label>
            )}
            {(draft.type === 'avatar_accessory' || draft.type === 'pet') && draft.isCollectionReward && (
              <select
                value={draft.collectionCategory}
                onChange={(e) => setDraft((d) => ({ ...d, collectionCategory: e.target.value }))}
                className={inputClass}
                title="Decide en qué sección de Mi Pasaporte aparece esta colección"
              >
                <option value="country">País (sección Pasaporte)</option>
                <option value="holiday">Festividad (sección Festividades)</option>
              </select>
            )}
            {draft.type === 'avatar_accessory' && (
              <>
                <select
                  value={draft.accessorySlot}
                  onChange={(e) => setDraft((d) => ({ ...d, accessorySlot: e.target.value }))}
                  className={inputClass}
                  title="Dónde se dibuja este accesorio — la posición exacta por estilo se ajusta en Posición de Accesorios"
                >
                  {ACCESSORY_SLOT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-2 sm:col-span-2 text-xs font-bold uppercase text-sky-400 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={draft.canUseAsBackground}
                    onChange={(e) => setDraft((d) => ({ ...d, canUseAsBackground: e.target.checked }))}
                    className="accent-sky-500"
                  />
                  Puede usarse como fondo de avatar
                </label>
              </>
            )}
            <input
              type="text"
              list="existing-collections"
              value={draft.collection}
              onChange={(e) => setDraft((d) => ({ ...d, collection: e.target.value }))}
              placeholder={draft.isCollectionReward ? 'Colección que recompensa (ej. navidad)' : 'Colección (opcional)'}
              className={`${inputClass} font-mono`}
            />
            <datalist id="existing-collections">
              {existingCollections.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            {!draft.isCollectionReward && (
              <>
                <select
                  value={draft.rarity || chestConfig.tiers[chestConfig.tiers.length - 1]?.id || ''}
                  onChange={(e) => setDraft((d) => ({ ...d, rarity: e.target.value }))}
                  className={inputClass}
                >
                  {chestConfig.tiers.map((tier) => (
                    <option key={tier.id} value={tier.id}>
                      Rareza: {tier.label}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  value={draft.weight}
                  onChange={(e) => setDraft((d) => ({ ...d, weight: e.target.value }))}
                  placeholder="Peso (odds dentro del nivel)"
                  className={inputClass}
                />
                {(draft.type === 'avatar_accessory' || draft.type === 'pet') && (
                  <>
                    <input
                      type="text"
                      value={draft.seasonStart}
                      onChange={(e) => setDraft((d) => ({ ...d, seasonStart: e.target.value }))}
                      placeholder="Inicio temporada MM-DD (opcional)"
                      className={`${inputClass} font-mono`}
                    />
                    <input
                      type="text"
                      value={draft.seasonEnd}
                      onChange={(e) => setDraft((d) => ({ ...d, seasonEnd: e.target.value }))}
                      placeholder="Fin temporada MM-DD (opcional)"
                      className={`${inputClass} font-mono`}
                    />
                  </>
                )}
                {draft.type === 'perk' && draft.targetId === 'pass_card' && (
                  <input
                    type="number"
                    min="1"
                    value={draft.passCardQty}
                    onChange={(e) => setDraft((d) => ({ ...d, passCardQty: e.target.value }))}
                    placeholder="Cuántos pases otorga este cofre (ej. 1, 3, 10, 25)"
                    className={inputClass}
                  />
                )}
                {draft.type === 'perk' && MULTI_TOKEN_KINDS.includes(draft.targetId) && (
                  <input
                    type="number"
                    min="1"
                    value={draft.tokenQty}
                    onChange={(e) => setDraft((d) => ({ ...d, tokenQty: e.target.value }))}
                    placeholder="Cuántos otorga este cofre (ej. 1, 2)"
                    className={inputClass}
                  />
                )}
                {draft.type === 'perk' && draft.targetId === 'time_boost' && (
                  <input
                    type="number"
                    min="1"
                    value={draft.timeBoostQty}
                    onChange={(e) => setDraft((d) => ({ ...d, timeBoostQty: e.target.value }))}
                    placeholder="Cuántos boosts de tiempo otorga este cofre (ej. 1, 3, 10, 20)"
                    className={inputClass}
                  />
                )}
                {draft.type === 'perk' && draft.targetId === 'gate_reduction' && (
                  <>
                    <select
                      value={draft.gateReductionType}
                      onChange={(e) => setDraft((d) => ({ ...d, gateReductionType: e.target.value }))}
                      className={inputClass}
                    >
                      {GATE_REDUCTION_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    {draft.gateReductionType !== 'bypass' && (
                      <input
                        type="number"
                        min="1"
                        value={draft.gateReductionAmount}
                        onChange={(e) => setDraft((d) => ({ ...d, gateReductionAmount: e.target.value }))}
                        placeholder={draft.gateReductionType === 'percent' ? 'Porcentaje a reducir (ej. 50)' : 'Preguntas a restar (ej. 5)'}
                        className={inputClass}
                      />
                    )}
                  </>
                )}
                {draft.type === 'perk' && draft.targetId === 'near_miss_pass' && (
                  <input
                    type="number"
                    value={draft.tolerancePercent}
                    onChange={(e) => setDraft((d) => ({ ...d, tolerancePercent: e.target.value }))}
                    placeholder="Tolerancia (puntos bajo el umbral)"
                    className={inputClass}
                  />
                )}
                {draft.type === 'perk' && draft.targetId === 'grade_bump' && (
                  <input
                    type="number"
                    value={draft.boostPercent}
                    onChange={(e) => setDraft((d) => ({ ...d, boostPercent: e.target.value }))}
                    placeholder="Bono (puntos % sobre la nota del segmento)"
                    className={inputClass}
                  />
                )}
                {draft.type === 'perk' && draft.targetId === 'double_points' && (
                  <>
                    <input
                      type="number"
                      value={draft.durationMinutes}
                      onChange={(e) => setDraft((d) => ({ ...d, durationMinutes: e.target.value }))}
                      placeholder="Duración (minutos)"
                      className={inputClass}
                    />
                    <input
                      type="number"
                      value={draft.multiplier}
                      onChange={(e) => setDraft((d) => ({ ...d, multiplier: e.target.value }))}
                      placeholder="Multiplicador (ej. 2)"
                      className={inputClass}
                    />
                  </>
                )}
              </>
            )}
          </div>

          {status && <p className={`text-xs font-bold ${status.includes('❌') ? 'text-rose-400' : 'text-emerald-400'}`}>{status}</p>}

          <button
            onClick={handleAdd}
            disabled={saving}
            className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-black uppercase tracking-widest py-3 rounded-lg transition-colors shadow-lg"
          >
            {saving ? 'Guardando...' : 'Agregar Ítem'}
          </button>
        </div>

        <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl space-y-5">
          <h2 className="text-xl font-black text-white uppercase tracking-widest flex items-center gap-2">
            <span>📦</span> Configuración de Cofres
          </h2>
          <p className="text-slate-400 text-xs">
            Cada 100 puntos que un estudiante gana en un día le dan un cofre. El nivel se sortea al momento de
            ganarlo: cada nivel (menos el último, el nivel por defecto) tiene su propia probabilidad —{' '}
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

          <button type="button" onClick={addTier} className="text-indigo-400 hover:text-indigo-300 text-xs font-bold">
            + Agregar Nivel
          </button>

          <div className="border-t border-slate-700 pt-4 flex flex-wrap items-center gap-4">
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
