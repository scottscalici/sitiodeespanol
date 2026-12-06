// Chest Rewards Redesign, Phase 2 — the duplicate-trading economy.
//
// Built on `users.accessoryCounts: { [itemId]: number }` (written by
// MisCofresPage.jsx's handleOpen alongside the existing ownedAccessoryIds/
// points logic) — the first place this app has ever tracked HOW MANY copies
// of an item a student owns, not just whether they own one. A "spare" of
// item X is `accessoryCounts[X] - 1`: the first copy is never spendable, so
// a student can never trade away their only one.
//
// Two mechanics, both Firestore transactions (same runTransaction pattern as
// pointsHelper.js's awardPoints) so a race between two students can never
// double-spend the same spare:
//   1. convertSparesToChest — self-serve, no partner: 5 spares of one tier
//      become 1 new chest of the next tier up (common→rare→mega→epic→
//      legendary, per config/chests' own tier order).
//   2. listItemForTrade / cancelListing / buyListing — peer-to-peer: a
//      student lists one of their own spares (escrowed immediately), and
//      any other student can buy it instantly by paying 5 of their own
//      spares at the tier just below — no seller-approval step, since
//      listing it IS the consent.
import {
  doc,
  collection,
  getDocs,
  runTransaction,
  increment,
  arrayUnion,
} from 'firebase/firestore';
import { db } from '../firebase';
import { checkCollectionCompletion } from './chests';

export const TRADE_QTY = 5;

// Given config/chests' own tiers array (rarest-first — see chests.js'
// DEFAULT_CHEST_CONFIG comment), the tier one step MORE rare (what 5 spares
// of `tierId` convert into) and one step LESS rare (what a listing at
// `tierId` is priced in). Both ends of the array have no such neighbor:
// the rarest tier (index 0) has nothing above it to trade up into, and the
// commonest tier (last index) has nothing below it to price a listing in —
// so a common-tier item can never be listed for trade, only spent as
// currency.
export function nextTierUp(tiers, tierId) {
  const idx = tiers.findIndex((t) => t.id === tierId);
  return idx > 0 ? tiers[idx - 1].id : null;
}
export function nextTierDown(tiers, tierId) {
  const idx = tiers.findIndex((t) => t.id === tierId);
  return idx !== -1 && idx < tiers.length - 1 ? tiers[idx + 1].id : null;
}

// Returns { [tierId]: [{ itemId, label, imageUrl, spareCount }] }, one entry
// per item the student has at least one SPARE of (count - 1 > 0), grouped
// by that item's own `rarity` from the unlockables catalog. Items with no
// `rarity` set (never chest-droppable at all — see CLAUDE.md) are skipped,
// same as they're skipped from every chest's own drop pool.
export function getSpareBreakdown(accessoryCounts = {}, catalogItems = []) {
  const byId = new Map(catalogItems.map((c) => [c.id, c]));
  const breakdown = {};
  for (const [itemId, count] of Object.entries(accessoryCounts)) {
    const spareCount = (count || 0) - 1;
    if (spareCount <= 0) continue;
    const item = byId.get(itemId);
    if (!item?.rarity) continue;
    (breakdown[item.rarity] = breakdown[item.rarity] || []).push({
      itemId,
      label: item.label,
      imageUrl: item.imageUrl,
      spareCount,
    });
  }
  return breakdown;
}

const sumQty = (chosenItems) => chosenItems.reduce((sum, c) => sum + c.qty, 0);

// chosenItems: [{ itemId, qty }], must sum to exactly TRADE_QTY and every
// itemId must be tagged `rarity === tier` in the catalog. Returns the new
// chest's rarity on success, throws with a student-facing message on
// failure (the caller is expected to catch and show it, same convention as
// perkRedemption.js's redeemNearMissPass returning { ok, ... } — here we
// throw instead since there's no "almost but not quite" case worth a soft
// failure, just a flat yes/no on whether the spend is valid right now).
export async function convertSparesToChest(uid, tier, chosenItems, tiers, catalogItems) {
  if (sumQty(chosenItems) !== TRADE_QTY) {
    throw new Error(`Debes elegir exactamente ${TRADE_QTY} duplicados.`);
  }
  const byId = new Map(catalogItems.map((c) => [c.id, c]));
  for (const { itemId } of chosenItems) {
    if (byId.get(itemId)?.rarity !== tier) {
      throw new Error('Uno de los artículos elegidos no es de ese nivel.');
    }
  }
  const nextTier = nextTierUp(tiers, tier);
  if (!nextTier) throw new Error('Este nivel no tiene un nivel superior al que subir.');

  const userRef = doc(db, 'users', uid);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef);
    const counts = snap.data()?.accessoryCounts || {};
    for (const { itemId, qty } of chosenItems) {
      if ((counts[itemId] || 0) - 1 < qty) {
        throw new Error('Ya no tienes suficientes duplicados de uno de esos artículos.');
      }
    }
    const updates = {};
    for (const { itemId, qty } of chosenItems) {
      updates[`accessoryCounts.${itemId}`] = increment(-qty);
    }
    const newChest = {
      id: `chest_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      rarity: nextTier,
      earnedAt: new Date().toISOString(),
    };
    updates.pendingChests = arrayUnion(newChest);
    tx.update(userRef, updates);
  });
  return nextTier;
}

// Escrows the spare immediately — accessoryCounts drops by 1 the moment
// it's listed, so the same copy can't also be spent via
// convertSparesToChest or listed a second time. Returns the new listing's
// Firestore id.
export async function listItemForTrade(uid, sellerName, itemId, tiers, catalogItems) {
  const item = catalogItems.find((c) => c.id === itemId);
  if (!item) throw new Error('Artículo no encontrado.');
  const priceTier = nextTierDown(tiers, item.rarity);
  if (!priceTier) throw new Error('Los artículos del nivel más común no se pueden poner en venta.');

  const userRef = doc(db, 'users', uid);
  const listingRef = doc(collection(db, 'trade_listings'));
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef);
    const count = snap.data()?.accessoryCounts?.[itemId] || 0;
    if (count - 1 < 1) throw new Error('Ya no tienes un duplicado de ese artículo.');
    tx.update(userRef, { [`accessoryCounts.${itemId}`]: increment(-1) });
    tx.set(listingRef, {
      sellerUid: uid,
      sellerName,
      itemId,
      itemLabel: item.label,
      itemImageUrl: item.imageUrl || '',
      tier: item.rarity,
      priceTier,
      priceQty: TRADE_QTY,
      status: 'open',
      createdAt: new Date().toISOString(),
      fulfilledAt: null,
      buyerUid: null,
      buyerName: null,
    });
  });
  return listingRef.id;
}

// Only the seller who created a still-open listing can cancel it. Restores
// the escrowed copy back to their own accessoryCounts.
export async function cancelListing(uid, listingId) {
  const listingRef = doc(db, 'trade_listings', listingId);
  const userRef = doc(db, 'users', uid);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(listingRef);
    const listing = snap.data();
    if (!listing || listing.status !== 'open') throw new Error('Esta oferta ya no está disponible.');
    if (listing.sellerUid !== uid) throw new Error('Solo quien puso el artículo en venta puede cancelarlo.');
    tx.update(userRef, { [`accessoryCounts.${listing.itemId}`]: increment(1) });
    tx.delete(listingRef);
  });
}

// offeredItems: [{ itemId, qty }] from the BUYER's own spares, must sum to
// the listing's own priceQty and every itemId must be tagged
// `rarity === listing.priceTier`. No seller-approval step — listing an item
// already was the seller's consent; this transaction's own atomicity (every
// read happens before any write, and the listing's status is re-checked
// fresh) is what stops two buyers from both landing the same listing.
export async function buyListing(uid, buyerName, listingId, offeredItems, catalogItems) {
  const listingRef = doc(db, 'trade_listings', listingId);
  const buyerRef = doc(db, 'users', uid);

  await runTransaction(db, async (tx) => {
    const listingSnap = await tx.get(listingRef);
    const listing = listingSnap.data();
    if (!listing || listing.status !== 'open') throw new Error('Esta oferta ya no está disponible.');
    if (listing.sellerUid === uid) throw new Error('No puedes comprar tu propia oferta.');
    if (sumQty(offeredItems) !== listing.priceQty) {
      throw new Error(`Debes ofrecer exactamente ${listing.priceQty} duplicados.`);
    }
    const byId = new Map(catalogItems.map((c) => [c.id, c]));
    for (const { itemId } of offeredItems) {
      if (byId.get(itemId)?.rarity !== listing.priceTier) {
        throw new Error('Uno de los artículos ofrecidos no es del nivel correcto.');
      }
    }

    const buyerSnap = await tx.get(buyerRef);
    const buyerData = buyerSnap.data() || {};
    const counts = buyerData.accessoryCounts || {};
    for (const { itemId, qty } of offeredItems) {
      if ((counts[itemId] || 0) - 1 < qty) {
        throw new Error('Ya no tienes suficientes duplicados de uno de los artículos ofrecidos.');
      }
    }

    const alreadyOwned = (buyerData.ownedAccessoryIds || []).includes(listing.itemId);

    // Not a transaction read (checkCollectionCompletion reads the cached
    // `unlockables` collection via a plain getDocs, never tx.get) — safe to
    // call here even though transaction writes are about to follow, since
    // Firestore's "no reads after writes" rule only applies to this
    // transaction's own tx.get calls, already all issued above.
    let collectionReward = null;
    if (!alreadyOwned) {
      const nextOwnedIds = [...(buyerData.ownedAccessoryIds || []), listing.itemId];
      const picked = byId.get(listing.itemId);
      collectionReward = picked ? await checkCollectionCompletion(picked, nextOwnedIds) : null;
    }

    const sellerRef = doc(db, 'users', listing.sellerUid);
    const buyerUpdates = {};
    const sellerUpdates = {};
    for (const { itemId, qty } of offeredItems) {
      buyerUpdates[`accessoryCounts.${itemId}`] = increment(-qty);
      sellerUpdates[`accessoryCounts.${itemId}`] = increment(qty);
    }
    buyerUpdates[`accessoryCounts.${listing.itemId}`] = increment(1);
    if (!alreadyOwned) buyerUpdates.ownedAccessoryIds = arrayUnion(listing.itemId);
    if (collectionReward) buyerUpdates.ownedCollectionRewards = arrayUnion(collectionReward.id);

    tx.update(buyerRef, buyerUpdates);
    tx.update(sellerRef, sellerUpdates);
    tx.update(listingRef, {
      status: 'fulfilled',
      buyerUid: uid,
      buyerName,
      fulfilledAt: new Date().toISOString(),
    });
  });
}

export async function fetchOpenListings() {
  const snap = await getDocs(collection(db, 'trade_listings'));
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((l) => l.status === 'open')
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}
