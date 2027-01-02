import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { getCachedCollection, getCachedDoc, invalidateDocCache } from '../../utils/firestoreCache';
import {
  AVAILABLE_STYLES,
  SLOT_DISPLAY_ORDER,
  SLOT_LABELS,
  getDefaultOptionsForStyle,
  getSlotPosition,
} from '../../utils/avatarCatalog';
import StudentAvatar from '../../components/StudentAvatar';

const PREVIEW_SIZE = 280;

// Shown as the draggable marker whenever no real accessory is tagged into
// the active slot yet (today, that's every slot except 'hat') — just
// something to drag and see the position of. Only {x,y,scale} is ever
// saved, never which image previewed it, so this is purely visual.
const PLACEHOLDER_IMG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><circle cx="50" cy="50" r="46" fill="orange" fill-opacity="0.85" stroke="white" stroke-width="4"/></svg>'
  );

// Dedicated tool for setting where each of the four worn accessory slots
// (hat/earrings/glasses/facial_hair) sits on each of the 12 avatar styles —
// drag the marker directly on a live preview, adjust scale with the
// stepper, save. Writes config/avatar_slot_positions, the singleton doc
// StudentAvatar.jsx reads (via getSlotPosition) to actually position a
// student's equipped slot accessories. See CLAUDE.md for the full system.
export default function AvatarSlotPositionManager() {
  const [styleId, setStyleId] = useState(AVAILABLE_STYLES[0].id);
  const [slot, setSlot] = useState(SLOT_DISPLAY_ORDER[0]);
  const [positions, setPositions] = useState(null); // the whole config/avatar_slot_positions doc
  const [previewItems, setPreviewItems] = useState([]); // real unlockables tagged to the active slot
  const [previewItemId, setPreviewItemId] = useState(null); // which one previews in the drag tool, or null = placeholder
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');

  const containerRef = useRef(null);
  const dragRef = useRef(null); // { startX, startY, startPos: {x,y} }

  useEffect(() => {
    getCachedDoc('config', 'avatar_slot_positions')
      .then((d) => setPositions(d || {}))
      .catch((err) => console.error('Error loading avatar_slot_positions:', err));
    getCachedCollection('unlockables')
      .then((items) => setPreviewItems(items.filter((i) => i.type === 'avatar_accessory' && i.accessorySlot)))
      .catch((err) => console.error('Error loading unlockables:', err));
  }, []);

  const slotItems = useMemo(() => previewItems.filter((i) => i.accessorySlot === slot), [previewItems, slot]);
  const previewImageUrl = useMemo(
    () => slotItems.find((i) => i.id === previewItemId)?.imageUrl || PLACEHOLDER_IMG,
    [slotItems, previewItemId]
  );

  const [draft, setDraft] = useState(() => getSlotPosition(positions, styleId, slot));
  // Re-seed the draft whenever the active style/slot changes, or the moment
  // config/avatar_slot_positions finishes its async load (positions goes
  // from null to an object) — without that second trigger, the very first
  // style/slot combination shown on mount would be stuck on the generic
  // fallback even after a real saved position loads in. Deliberately NOT
  // on every keystroke/drag — this effect only re-runs when one of its own
  // three deps actually changes identity, never while dragging.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDraft(getSlotPosition(positions, styleId, slot));
  }, [styleId, slot, positions]);

  const clamp = (v, min, max) => Math.min(Math.max(v, min), max);

  const handlePointerMove = (e) => {
    const drag = dragRef.current;
    if (!drag || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const dx = ((e.clientX - drag.startX) / rect.width) * 100;
    const dy = ((e.clientY - drag.startY) / rect.height) * 100;
    setDraft((prev) => ({ ...prev, x: clamp(drag.startPos.x + dx, 0, 100), y: clamp(drag.startPos.y + dy, 0, 100) }));
  };

  const stopDrag = () => {
    dragRef.current = null;
    document.removeEventListener('pointermove', handlePointerMove);
    document.removeEventListener('pointerup', stopDrag);
  };

  const startDrag = (e) => {
    e.preventDefault();
    dragRef.current = { startX: e.clientX, startY: e.clientY, startPos: { x: draft.x, y: draft.y } };
    document.addEventListener('pointermove', handlePointerMove);
    document.addEventListener('pointerup', stopDrag);
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus('');
    try {
      // Spread the style's EXISTING other-slot entries first — merge:true
      // on a nested object key replaces that whole key wholesale, so
      // without this a save here would silently wipe out the style's
      // already-saved positions for the other 3 slots.
      const nextStyleEntry = { ...(positions?.[styleId] || {}), [slot]: draft };
      await setDoc(doc(db, 'config', 'avatar_slot_positions'), { [styleId]: nextStyleEntry }, { merge: true });
      invalidateDocCache('config', 'avatar_slot_positions');
      setPositions((prev) => ({ ...(prev || {}), [styleId]: nextStyleEntry }));
      setStatus('✅ Guardado');
    } catch (error) {
      console.error('Error saving avatar slot position:', error);
      setStatus('❌ Error al guardar.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-start justify-center p-4 sm:p-8">
      <div className="max-w-4xl w-full space-y-6">
        <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl space-y-5">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-black text-white uppercase tracking-widest flex items-center gap-2">
              <span>📐</span> Posición de Accesorios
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
            Dónde se dibuja cada accesorio de "zona" (sombrero, aretes, lentes, vello facial) sobre cada estilo de
            avatar — arrastra el marcador directamente sobre la vista previa y ajusta el tamaño. Esto NO afecta el
            accesorio de esquina de siempre, que sigue exactamente igual.
          </p>
        </div>

        <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl space-y-5">
          <div>
            <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Estilo</h3>
            <div className="flex flex-wrap gap-2">
              {AVAILABLE_STYLES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStyleId(s.id)}
                  className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition-colors ${
                    styleId === s.id
                      ? 'border-amber-400 bg-amber-400/10 text-amber-300'
                      : 'border-slate-700 text-slate-400 hover:text-white'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Zona</h3>
            <div className="flex flex-wrap gap-2">
              {SLOT_DISPLAY_ORDER.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSlot(id)}
                  className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition-colors ${
                    slot === id
                      ? 'border-amber-400 bg-amber-400/10 text-amber-300'
                      : 'border-slate-700 text-slate-400 hover:text-white'
                  }`}
                >
                  {SLOT_LABELS[id]}
                </button>
              ))}
            </div>
          </div>

          {slotItems.length > 0 && (
            <div>
              <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-2">
                Probar con (solo para esta vista previa)
              </h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewItemId(null)}
                  className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition-colors ${
                    !previewItemId ? 'border-amber-400 bg-amber-400/10 text-amber-300' : 'border-slate-700 text-slate-400'
                  }`}
                >
                  Marcador genérico
                </button>
                {slotItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPreviewItemId(item.id)}
                    className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition-colors ${
                      previewItemId === item.id
                        ? 'border-amber-400 bg-amber-400/10 text-amber-300'
                        : 'border-slate-700 text-slate-400'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-6 items-start">
            <div
              ref={containerRef}
              className="relative m-8 rounded-2xl bg-slate-900 border border-slate-700 shrink-0"
              style={{ width: PREVIEW_SIZE, height: PREVIEW_SIZE, touchAction: 'none' }}
            >
              <StudentAvatar
                avatarConfig={{ style: styleId, options: getDefaultOptionsForStyle(styleId) }}
                uid="slot-position-preview"
                size={PREVIEW_SIZE}
              />
              {/* The other ear moves along, as a mirror image, and only shows. */}
              {(draft.both ? [100 - draft.x, draft.x] : [draft.x]).map((x, i, all) => (
                <img
                  key={all.length - i}
                  src={previewImageUrl}
                  alt=""
                  onPointerDown={i === all.length - 1 ? startDrag : undefined}
                  className={`absolute max-w-none select-none ${i === all.length - 1 ? 'cursor-move' : 'pointer-events-none'}`}
                  draggable={false}
                  style={{
                    width: PREVIEW_SIZE * (draft.scale / 100),
                    height: PREVIEW_SIZE * (draft.scale / 100),
                    left: `${x}%`,
                    top: `${draft.y}%`,
                    transform: `translate(-50%, -50%) rotate(${draft.rotate || 0}deg)`,
                  }}
                />
              ))}
            </div>

            <div className="space-y-3 w-full">
              <div>
                <label className="text-xs font-black uppercase tracking-widest text-slate-400 block mb-1">
                  Tamaño ({draft.scale}%)
                </label>
                <input
                  type="range"
                  min={5}
                  max={110}
                  value={draft.scale}
                  onChange={(e) => setDraft((prev) => ({ ...prev, scale: Number(e.target.value) }))}
                  className="w-full"
                />
              </div>
              <div>
                <label htmlFor="slot-tilt" className="text-xs font-black uppercase tracking-widest text-slate-400 block mb-1">
                  Inclinación ({draft.rotate || 0}°)
                </label>
                <input
                  id="slot-tilt"
                  type="range"
                  min={-45}
                  max={45}
                  value={draft.rotate || 0}
                  onChange={(e) => setDraft((prev) => ({ ...prev, rotate: Number(e.target.value) }))}
                  className="w-full"
                />
              </div>
              {slot === 'earrings' && (
                <label className="flex items-center gap-2 text-sm font-bold text-white">
                  <input type="checkbox" checked={!!draft.both} onChange={(e) => setDraft((prev) => ({ ...prev, both: e.target.checked }))} />
                  Ponerlo en las dos orejas
                </label>
              )}
              <p className="text-xs text-slate-500">
                x: {Math.round(draft.x)}%, y: {Math.round(draft.y)}%
              </p>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-black uppercase tracking-widest px-5 py-2.5 rounded-xl transition-colors"
              >
                {saving ? 'Guardando...' : 'Guardar posición'}
              </button>
              {status && (
                <p className={`text-sm font-bold ${status.includes('❌') ? 'text-rose-400' : 'text-emerald-400'}`}>
                  {status}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
