import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { useActiveTheme } from '../context/ThemeContext';
import { parseHeaderGradientStyle } from '../utils/parseHeaderGradient';
import { getCachedCollection } from '../utils/firestoreCache';
import {
  DEFAULT_STYLE_ID,
  AVAILABLE_STYLES,
  QUICK_LOOK_PRESETS,
  SLOT_IDS,
  SLOT_DISPLAY_ORDER,
  SLOT_LABELS,
  getStyleFeatures,
  getDefaultOptionsForStyle,
  applyQuickLook,
} from '../utils/avatarCatalog';
import StudentAvatar from '../components/StudentAvatar';

export default function AvatarBuilderPage() {
  const { currentUser, userData } = useAuth();
  const { theme } = useActiveTheme() || {};
  // Deliberately NOT theme?.styles?.pageBackground — every button/text/border
  // color on this page (bg-white/10, text-slate-300, border-white/10, …) is
  // hardcoded assuming a dark backdrop. A light theme's pageBackground (e.g.
  // Calma's pale blue) made the whole page unreadable, not just decorative —
  // confirmed live: a student with Calma active (by date, or by their own
  // manual theme choice, which persists independently of the date window)
  // saw every control at near-zero contrast. Same "a themed surface this
  // page's own styling can't support opts out of it" convention already
  // used by Curiosidad.jsx/Estructura.jsx for their paper backgrounds.
  const pageBgClass = 'bg-slate-900';
  const pageBgStyle = parseHeaderGradientStyle(pageBgClass);

  const [styleId, setStyleId] = useState(DEFAULT_STYLE_ID);
  const [options, setOptions] = useState(() => getDefaultOptionsForStyle(DEFAULT_STYLE_ID));
  const [accessory, setAccessory] = useState(null); // the chosen unlockables doc, or null for "none"
  // Independently-worn slot accessories (hat/earrings/glasses/facial_hair,
  // Dec 2026) — fully separate from `accessory` above (which is always the
  // 'corner' slot, untouched by this). `{ [slot]: unlockablesDoc | null }`.
  const [slotAccessories, setSlotAccessories] = useState({});
  const [background, setBackground] = useState(null); // the chosen collection_reward doc, or null for "none"
  const [pet, setPet] = useState(null); // the chosen `type: 'pet'` doc, or null for "none"
  const [unlockableItems, setUnlockableItems] = useState([]);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');

  const totalPoints = userData?.total_points || userData?.current_path_points || 0;
  const ownedAccessoryIds = useMemo(() => userData?.ownedAccessoryIds || [], [userData]);
  const ownedCollectionRewards = useMemo(() => userData?.ownedCollectionRewards || [], [userData]);
  const ownedPetIds = useMemo(() => userData?.ownedPetIds || [], [userData]);

  const accessories = useMemo(() => unlockableItems.filter((u) => u.type === 'avatar_accessory'), [unlockableItems]);
  // The original single-accessory grid below is now 'corner'-only — an item
  // tagged into one of the four new slots (SLOT_IDS) is picked from its own
  // section further down instead, never shown (or pickable) twice.
  const cornerAccessories = useMemo(
    () => accessories.filter((a) => (a.accessorySlot || 'corner') === 'corner'),
    [accessories]
  );
  // Only ever an already-owned reward/item, never points-gated — a locked
  // preview wouldn't mean anything here. Two independent sources: the
  // original `collection_reward` type (background-only, Puerto Rico's
  // flag) and, as of Dec 2026, any plain `avatar_accessory` explicitly
  // tagged `canUseAsBackground` (e.g. Spain's flag, which is otherwise a
  // normal worn accessory) — a student can pick the SAME owned item as a
  // background, a worn accessory, or both at once, since those are two
  // independent avatarConfig fields. See ChestRewardsManager.jsx's
  // "Puede usarse como fondo" checkbox for how an item opts into this.
  const ownedBackgrounds = useMemo(
    () =>
      unlockableItems.filter(
        (u) =>
          (u.type === 'collection_reward' && ownedCollectionRewards.includes(u.id)) ||
          (u.type === 'avatar_accessory' && u.canUseAsBackground && ownedAccessoryIds.includes(u.id))
      ),
    [unlockableItems, ownedCollectionRewards, ownedAccessoryIds]
  );
  // Pets are chest-only, same ownership shape as accessories (a plain
  // membership list, `ownedPetIds`) — see MisCofresPage.jsx's handleOpen.
  const ownedPets = useMemo(
    () => unlockableItems.filter((u) => u.type === 'pet' && ownedPetIds.includes(u.id)),
    [unlockableItems, ownedPetIds]
  );
  // A style's unlock entry (`unlockables`, `type: 'avatar_style'`,
  // `targetId` matching a style id in AVAILABLE_STYLES) — the default
  // style is always free regardless of whether one exists for it.
  const styleUnlocks = useMemo(() => unlockableItems.filter((u) => u.type === 'avatar_style'), [unlockableItems]);
  const unlockEntryForStyle = (id) => styleUnlocks.find((u) => u.targetId === id);
  const isStyleUnlocked = (id) => id === DEFAULT_STYLE_ID || totalPoints >= (unlockEntryForStyle(id)?.unlockPoints ?? Infinity);

  // Seed the draft from whatever's already saved, once userData arrives —
  // never re-seed after that, so a student's in-progress edits aren't
  // clobbered by the next onSnapshot tick (e.g. a points change elsewhere).
  const [seeded, setSeeded] = useState(false);
  useEffect(() => {
    if (seeded || !userData) return;
    const saved = userData.avatarConfig;
    const savedStyle = saved?.style || DEFAULT_STYLE_ID;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStyleId(savedStyle);
    if (saved?.options) setOptions({ ...getDefaultOptionsForStyle(savedStyle), ...saved.options });
    setSeeded(true);
  }, [userData, seeded]);

  useEffect(() => {
    getCachedCollection('unlockables')
      .then(setUnlockableItems)
      .catch((err) => console.error('Error loading unlockables:', err));
  }, []);

  // Switching style resets the draft to that style's own default look —
  // the previous style's option keys (hair, baseColor, ...) don't map onto
  // a different style's feature set at all.
  const selectStyle = (id) => {
    if (!isStyleUnlocked(id) || id === styleId) return;
    setStyleId(id);
    setOptions(getDefaultOptionsForStyle(id));
  };

  // Resolve the saved accessoryId against the live catalog once both are
  // available, so a reload shows the previously-chosen accessory selected.
  useEffect(() => {
    const savedId = userData?.avatarConfig?.accessoryId;
    if (!savedId || accessory) return;
    const match = cornerAccessories.find((a) => a.id === savedId);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (match) setAccessory(match);
  }, [cornerAccessories, userData, accessory]);

  // Same resolve-on-load, once per slot, for the new slotAccessories map.
  useEffect(() => {
    const saved = userData?.avatarConfig?.slotAccessories;
    if (!saved || accessories.length === 0) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSlotAccessories((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const slot of SLOT_IDS) {
        if (next[slot] || !saved[slot]?.id) continue;
        const match = accessories.find((a) => a.id === saved[slot].id);
        if (match) {
          next[slot] = match;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [accessories, userData]);

  // Same resolve-on-load as accessoryId, just for the background.
  useEffect(() => {
    const savedId = userData?.avatarConfig?.backgroundId;
    if (!savedId || background) return;
    const match = ownedBackgrounds.find((b) => b.id === savedId);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (match) setBackground(match);
  }, [ownedBackgrounds, userData, background]);

  // Same resolve-on-load as accessoryId/backgroundId, just for the pet.
  useEffect(() => {
    const savedId = userData?.avatarConfig?.petId;
    if (!savedId || pet) return;
    const match = ownedPets.find((p) => p.id === savedId);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (match) setPet(match);
  }, [ownedPets, userData, pet]);

  // { [slot]: {id, imageUrl} }, only for slots that actually have something
  // equipped — mirrors the shape StudentAvatar.jsx reads directly.
  const slotAccessoriesPayload = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(slotAccessories)
          .filter(([, item]) => item)
          .map(([slot, item]) => [slot, { id: item.id, imageUrl: item.imageUrl }])
      ),
    [slotAccessories]
  );

  const draftConfig = useMemo(
    () => ({
      style: styleId,
      options,
      accessoryImageUrl: accessory?.imageUrl || null,
      backgroundImageUrl: background?.imageUrl || null,
      petImageUrl: pet?.imageUrl || null,
      slotAccessories: slotAccessoriesPayload,
    }),
    [styleId, options, accessory, background, pet, slotAccessoriesPayload]
  );

  const styleFeatures = getStyleFeatures(styleId);

  const applyPreset = (presetId) => setOptions((prev) => applyQuickLook(presetId, prev, styleId));

  const cycle = (featureKey, direction) => {
    const feature = styleFeatures.find((f) => f.key === featureKey);
    if (!feature) return;
    setOptions((prev) => {
      const list = feature.options;
      const currentIdx = Math.max(0, list.indexOf(prev[featureKey]));
      const nextIdx = (currentIdx + direction + list.length) % list.length;
      return { ...prev, [featureKey]: list[nextIdx] };
    });
  };

  const handleSave = async () => {
    if (!currentUser?.uid) return;
    setSaving(true);
    setStatus('');
    try {
      await setDoc(
        doc(db, 'users', currentUser.uid),
        {
          avatarConfig: {
            style: styleId,
            options,
            accessoryId: accessory?.id || null,
            accessoryImageUrl: accessory?.imageUrl || null,
            backgroundId: background?.id || null,
            backgroundImageUrl: background?.imageUrl || null,
            petId: pet?.id || null,
            petImageUrl: pet?.imageUrl || null,
            slotAccessories: slotAccessoriesPayload,
          },
        },
        { merge: true }
      );
      setStatus('✅ Guardado');
    } catch (error) {
      console.error('Error saving avatar:', error);
      setStatus('❌ Error al guardar.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={`min-h-screen text-white font-sans relative ${pageBgStyle ? '' : pageBgClass}`}
      style={pageBgStyle || undefined}
    >
      {theme?.styles?.bgTexture && (
        <div
          className="fixed inset-0 pointer-events-none z-[1]"
          style={{ backgroundImage: `url("${theme.styles.bgTexture}")`, backgroundRepeat: 'repeat', opacity: 0.06 }}
        />
      )}

      <div className="w-full max-w-4xl mx-auto px-4 py-8 relative z-10">
        <Link
          to="/"
          className="text-indigo-400 font-bold mb-8 inline-flex items-center gap-2 hover:text-indigo-300 transition-colors group"
        >
          <span className="text-xl leading-none group-hover:-translate-x-1 transition-transform">←</span>
          Volver al Dashboard
        </Link>

        <h1 className="text-white! text-3xl sm:text-4xl font-black uppercase tracking-tighter mt-6 mb-8">Mi Avatar</h1>

        {AVAILABLE_STYLES.length > 1 && (
          <div className="mb-8">
            <h2 className="text-xs font-black uppercase tracking-widest text-slate-300 mb-3">Estilo</h2>
            <div className="flex flex-wrap gap-3">
              {AVAILABLE_STYLES.map((style) => {
                const unlocked = isStyleUnlocked(style.id);
                const selected = styleId === style.id;
                const unlockEntry = unlockEntryForStyle(style.id);
                return (
                  <button
                    key={style.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => selectStyle(style.id)}
                    title={
                      unlocked
                        ? style.label
                        : unlockEntry
                        ? `Se desbloquea a los ${unlockEntry.unlockPoints.toLocaleString('es-ES')} puntos`
                        : 'Todavía no configurado'
                    }
                    className={`flex flex-col items-center gap-1.5 rounded-xl border-2 px-3 py-2.5 transition-colors ${
                      selected
                        ? 'border-amber-400 bg-amber-400/10'
                        : unlocked
                        ? 'border-white/20 bg-white/5 hover:border-white/40'
                        : 'border-white/10 bg-white/5 cursor-not-allowed'
                    }`}
                  >
                    <div className={`w-14 h-14 rounded-full overflow-hidden ${unlocked ? '' : 'opacity-30 grayscale'}`}>
                      <StudentAvatar
                        avatarConfig={{ style: style.id, options: getDefaultOptionsForStyle(style.id) }}
                        uid={`style-preview-${style.id}`}
                        size={56}
                      />
                    </div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-300">{style.label}</span>
                    {!unlocked && (
                      <span className="text-[9px] font-bold text-slate-400">
                        {unlockEntry ? `🔒 ${unlockEntry.unlockPoints.toLocaleString('es-ES')}` : '🔒 ?'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid sm:grid-cols-[auto_1fr] gap-8 items-start">
          <div className="flex flex-col items-center gap-3">
            <StudentAvatar avatarConfig={draftConfig} uid={currentUser?.uid} size={180} />
            <p className="text-xs text-slate-400">⭐ {totalPoints.toLocaleString('es-ES')} puntos</p>
          </div>

          <div className="space-y-3 w-full">
            <div>
              <h2 className="text-xs font-black uppercase tracking-widest text-slate-300 mb-2">Miradas Rápidas</h2>
              <div className="flex flex-wrap gap-2">
                {QUICK_LOOK_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id)}
                    className="text-[10px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg border border-white/20 bg-white/5 hover:border-white/40 hover:bg-white/10 transition-colors"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
            {styleFeatures.map((feature) => (
              <div key={feature.key}>
                <div className="flex items-center justify-between gap-3 bg-white/5 border border-white/10 rounded-xl px-4 py-2.5">
                  <span className="text-xs font-black uppercase tracking-widest text-slate-300">{feature.label}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => cycle(feature.key, -1)}
                      className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 font-black transition-colors"
                    >
                      ‹
                    </button>
                    {feature.kind === 'color' ? (
                      <span
                        className="w-6 h-6 rounded-full border border-white/30 shrink-0"
                        style={{ backgroundColor: `#${options[feature.key]}` }}
                      />
                    ) : (
                      <span className="text-[10px] font-mono text-slate-400 w-16 text-center truncate">
                        {options[feature.key] === 'none' ? 'Ninguno' : options[feature.key]}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => cycle(feature.key, 1)}
                      className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 font-black transition-colors"
                    >
                      ›
                    </button>
                  </div>
                </div>
                {/* backgroundColor is forced transparent at render time
                    whenever a reward background is active (see
                    StudentAvatar.jsx/avatarCatalog.js) — the swatch above
                    still shows whatever the student last picked (it keeps
                    applying the moment the reward background is removed),
                    so without this note it would look like cycling it does
                    nothing while a Fondo item is selected. */}
                {feature.key === 'backgroundColor' && background && (
                  <p className="text-[10px] text-slate-500 italic px-1 mt-1">
                    El fondo de tu cofre está activo, así que este color no se ve por ahora.
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="mt-8">
          <h2 className="text-xs font-black uppercase tracking-widest text-slate-300 mb-3">Accesorios</h2>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setAccessory(null)}
              className={`w-16 h-16 rounded-xl border-2 flex items-center justify-center text-[10px] font-black uppercase text-center transition-colors ${
                !accessory ? 'border-amber-400 bg-amber-400/10 text-amber-300' : 'border-white/20 bg-white/5 text-slate-400'
              }`}
            >
              Ninguno
            </button>
            {cornerAccessories.map((item) => {
              // Chest-only, no points-threshold path at all — a student
              // unlocks an accessory exclusively by winning it from a chest
              // (ownedAccessoryIds). This used to also accept totalPoints
              // >= unlockPoints, but that's deliberately gone now: every
              // item is meant to feel earned through a chest drop, not
              // grindable past with enough points (see CLAUDE.md).
              const unlocked = ownedAccessoryIds.includes(item.id);
              const selected = accessory?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => setAccessory(item)}
                  title={unlocked ? item.label : 'Consíguelo abriendo un cofre'}
                  className={`relative w-16 h-16 rounded-xl border-2 flex items-center justify-center overflow-hidden transition-colors ${
                    selected
                      ? 'border-amber-400 bg-amber-400/10'
                      : unlocked
                      ? 'border-white/20 bg-white/5 hover:border-white/40'
                      : 'border-white/10 bg-white/5 cursor-not-allowed'
                  }`}
                >
                  <img
                    src={item.imageUrl}
                    alt={item.label}
                    className={`w-10 h-10 object-contain ${unlocked ? '' : 'opacity-30 grayscale'}`}
                  />
                  {!unlocked && (
                    <span className="absolute inset-x-0 bottom-0 bg-black/70 text-[8px] font-bold py-0.5">
                      🔒 Cofre
                    </span>
                  )}
                </button>
              );
            })}
            {cornerAccessories.length === 0 && (
              <p className="text-xs text-slate-500 italic">Todavía no hay accesorios disponibles.</p>
            )}
          </div>
        </div>

        {/* Independently-worn slot accessories (hat/earrings/glasses/facial
            hair, Dec 2026) — a student can equip one per slot, all at once,
            alongside the corner accessory above. Each section only renders
            once at least one owned item is actually tagged for that slot
            (same "only show if non-empty" convention as Fondo/Mascota below)
            — today only the Santa hat is tagged 'hat', so most of these
            stay hidden until more items are retagged via Chest Rewards. */}
        {SLOT_DISPLAY_ORDER.map((slot) => {
          const slotItems = accessories.filter((a) => a.accessorySlot === slot && ownedAccessoryIds.includes(a.id));
          if (slotItems.length === 0) return null;
          const current = slotAccessories[slot] || null;
          return (
            <div className="mt-8" key={slot}>
              <h2 className="text-xs font-black uppercase tracking-widest text-slate-300 mb-3">
                {SLOT_LABELS[slot]}
              </h2>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setSlotAccessories((prev) => ({ ...prev, [slot]: null }))}
                  className={`w-16 h-16 rounded-xl border-2 flex items-center justify-center text-[10px] font-black uppercase text-center transition-colors ${
                    !current ? 'border-amber-400 bg-amber-400/10 text-amber-300' : 'border-white/20 bg-white/5 text-slate-400'
                  }`}
                >
                  Ninguno
                </button>
                {slotItems.map((item) => {
                  const selected = current?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSlotAccessories((prev) => ({ ...prev, [slot]: item }))}
                      title={item.label}
                      className={`w-16 h-16 rounded-xl border-2 flex items-center justify-center overflow-hidden transition-colors ${
                        selected ? 'border-amber-400 bg-amber-400/10' : 'border-white/20 bg-white/5 hover:border-white/40'
                      }`}
                    >
                      <img src={item.imageUrl} alt={item.label} className="w-10 h-10 object-contain" />
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

        {ownedBackgrounds.length > 0 && (
          <div className="mt-8">
            <h2 className="text-xs font-black uppercase tracking-widest text-slate-300 mb-3">Fondo</h2>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setBackground(null)}
                className={`w-16 h-16 rounded-xl border-2 flex items-center justify-center text-[10px] font-black uppercase text-center transition-colors ${
                  !background ? 'border-amber-400 bg-amber-400/10 text-amber-300' : 'border-white/20 bg-white/5 text-slate-400'
                }`}
              >
                Ninguno
              </button>
              {ownedBackgrounds.map((item) => {
                const selected = background?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setBackground(item)}
                    title={item.label}
                    className={`relative w-16 h-16 rounded-xl border-2 overflow-hidden transition-colors ${
                      selected ? 'border-amber-400' : 'border-white/20 hover:border-white/40'
                    }`}
                    style={{ backgroundImage: `url(${item.imageUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' }}
                  />
                );
              })}
            </div>
          </div>
        )}

        {ownedPets.length > 0 && (
          <div className="mt-8">
            <h2 className="text-xs font-black uppercase tracking-widest text-slate-300 mb-3">Mascota</h2>
            <p className="text-[11px] text-slate-500 mb-3">
              Tu mascota te acompaña como un personaje aparte, no se dibuja encima del avatar.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setPet(null)}
                className={`w-16 h-16 rounded-xl border-2 flex items-center justify-center text-[10px] font-black uppercase text-center transition-colors ${
                  !pet ? 'border-amber-400 bg-amber-400/10 text-amber-300' : 'border-white/20 bg-white/5 text-slate-400'
                }`}
              >
                Ninguna
              </button>
              {ownedPets.map((item) => {
                const selected = pet?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPet(item)}
                    title={item.label}
                    className={`w-16 h-16 rounded-xl border-2 bg-slate-800 flex items-center justify-center transition-colors ${
                      selected ? 'border-amber-400' : 'border-white/20 hover:border-white/40'
                    }`}
                  >
                    <img src={item.imageUrl} alt={item.label} className="w-10 h-10 object-contain" />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-8 flex items-center gap-4">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-black uppercase tracking-widest px-6 py-3 rounded-xl transition-colors shadow-lg"
          >
            {saving ? 'Guardando...' : 'Guardar'}
          </button>
          {status && (
            <p className={`text-sm font-bold ${status.includes('❌') ? 'text-rose-400' : 'text-emerald-400'}`}>{status}</p>
          )}
        </div>
      </div>
    </div>
  );
}
