import { arrayRemove, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';

// Comida con Cultura's arsenal and progress, kept on the student's own
// `users/{uid}` doc so they follow them across devices.
//
// There are always 9 boxes. Levels hand out one food at a time and the boxes
// fill themselves until there are more foods than boxes; only then does the
// student pick, and only then is a pick saved. Which foods a level has is
// MainScene.js's business (see PLANT_CATALOG).
export const TOTAL_LOADOUT_SLOTS = 9;

// `picks` is null for a student who has never chosen.
export const fetchLoadout = async (uid) => {
  if (!uid) return { picks: null, level: 1, isAdmin: false, chanclas: [] };
  const snap = await getDoc(doc(db, 'users', uid));
  const data = snap.data() || {};
  return {
    picks: Array.isArray(data.comidaCulturaLoadout) ? data.comidaCulturaLoadout : null,
    level: data.comidaCulturaLevel || 1,
    isAdmin: data.role === 'admin',
    chanclas: (data.perkTokens || []).filter((t) => t.kind === 'chancla'),
  };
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

// The highest level the student has reached (one past the last once they've
// beaten them all). Only written when they beat their highest one, so it's at
// most one write per new level.
export const saveLevel = async (uid, level) => {
  if (!uid) return;
  await setDoc(doc(db, 'users', uid), { comidaCulturaLevel: level }, { merge: true });
};

// La Chancla de Abuela only comes from chests: one `perkTokens` entry each.
export const spendChancla = (uid, token) => updateDoc(doc(db, 'users', uid), { perkTokens: arrayRemove(token) });
