import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';

// Comida contra Cultura's PvZ-style loadout sidebar, Dec 2026 — Scott's
// own framing: "a screen that has 9 boxes... to fill in with plant
// options that we can use during the game... even as we build up [to],
// say, 50 different options, we're still [only] able to play 9 at a
// time," with slots 6-9 starting locked ("you get those slots by getting
// further into the game" — the actual unlock trigger is explicitly
// TBD/not designed yet, so this only ever READS/stores the unlocked
// count, it never increments it on its own). Persisted on the student's
// own `users/{uid}` doc — Scott's explicit choice over browser-local
// storage, since he wants the loadout to follow a student across
// devices, not reset per-browser.
export const TOTAL_LOADOUT_SLOTS = 9;
export const DEFAULT_UNLOCKED_SLOTS = 5;

// What a student who's never edited their loadout starts with — NOT the full
// roster (that's PLANT_CATALOG in MainScene.js, which the arsenal picker
// lists from). Keep this within DEFAULT_UNLOCKED_SLOTS: a kind sitting in a
// locked box can't be moved out of it.
const DEFAULT_KINDS = ['burrito', 'elote', 'mine', 'smasher'];

const buildDefaultLoadout = () => {
  const loadout = new Array(TOTAL_LOADOUT_SLOTS).fill(null);
  DEFAULT_KINDS.forEach((kind, i) => { loadout[i] = kind; });
  return loadout;
};

// Reads the student's saved loadout, applying sensible defaults for a
// student who's never touched this (no write happens here — a default is
// only ever persisted the first time the player actually changes a slot,
// via saveLoadout below). A missing/signed-out uid just returns the
// in-memory defaults with nothing to read or write, so the sidebar still
// renders something reasonable rather than crashing.
export const fetchLoadout = async (uid) => {
  if (!uid) return { unlockedSlots: DEFAULT_UNLOCKED_SLOTS, loadout: buildDefaultLoadout(), level: 1, isAdmin: false };
  const snap = await getDoc(doc(db, 'users', uid));
  const data = snap.data() || {};
  // Admins get every box, so a teacher can try the whole roster.
  const isAdmin = data.role === 'admin';
  const unlockedSlots = isAdmin
    ? TOTAL_LOADOUT_SLOTS
    : data.comidaCulturaUnlockedSlots ?? DEFAULT_UNLOCKED_SLOTS;
  const saved = Array.isArray(data.comidaCulturaLoadout) ? data.comidaCulturaLoadout : null;
  const loadout = saved
    ? Array.from({ length: TOTAL_LOADOUT_SLOTS }, (_, i) => saved[i] ?? null)
    : buildDefaultLoadout();
  return { unlockedSlots, loadout, level: data.comidaCulturaLevel || 1, isAdmin };
};

// Persists the WHOLE 9-entry array in one write — Firestore has no
// "patch array index N" primitive, and 9 entries is small enough that a
// full read-modify-write (the caller already holds the updated array in
// memory) is simpler than reaching for arrayUnion/arrayRemove tricks
// here. Same low-stakes, non-transactional convention as
// src/utils/passCard.js's redeemPassCard — a save failure (offline, etc.)
// never blocks what the student already sees on screen, it just risks
// not surviving to their next session.
export const saveLoadout = async (uid, loadout) => {
  if (!uid) return;
  await setDoc(doc(db, 'users', uid), { comidaCulturaLoadout: loadout }, { merge: true });
};

// The highest level the student has reached. Only written when they beat their
// highest one, so it's at most one write per new level.
export const saveLevel = async (uid, level) => {
  if (!uid) return;
  await setDoc(doc(db, 'users', uid), { comidaCulturaLevel: level }, { merge: true });
};
