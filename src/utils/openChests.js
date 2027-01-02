import { arrayRemove, arrayUnion, increment } from 'firebase/firestore';
import { checkCollectionCompletion, makeTokenId, pickRandomItem } from './chests';
import { isAccessoryActive } from './unlockableSeason';

// Perks that are a plain number on the profile instead of tokens.
const COUNTERS = {
  pass_card: { field: 'passCards', qty: 'passCardQty' },
  time_boost: { field: 'timeBoosts', qty: 'timeBoostQty' },
};
// The numbers each power-up works with. Only the ones an item has are kept: Firestore refuses
// a whole save over one undefined value, and until Dec 2026 no chest could give a token.
const PARAMS = ['tolerancePercent', 'durationMinutes', 'multiplier', 'boostPercent', 'reductionType', 'reductionAmount'];
const paramsOf = (item) => Object.fromEntries(PARAMS.filter((k) => item[k] !== undefined).map((k) => [k, item[k]]));
const PASSES_PER_COLLECTION = 10;

// Rolls one chest or many and says what to save. `payload` is ONE updateDoc for all of
// them, the chests' own removal included, so either the chests are gone and every prize is
// in, or nothing happened and they are still there. Never split it: a chest removed in its
// own write was lost with its prize when the connection dropped.
// A chest with no prize to give is left out of `results` and stays the student's; if that's
// all of them, this fails.
// A copy of something the student already has (or just got from an earlier chest in the same
// pile) is a duplicate, which the market takes. A token keeps the numbers the item had when
// it was won, so changing the catalog later doesn't change it.
export const rollChests = async (chests, { tiers, catalog, userData }) => {
  const accessories = new Set(userData?.ownedAccessoryIds || []);
  const pets = new Set(userData?.ownedPetIds || []);
  const unions = { ownedAccessoryIds: [], ownedPetIds: [], ownedCollectionRewards: [], perkTokens: [] };
  const counts = {};
  const add = (field, n) => {
    counts[field] = (counts[field] || 0) + n;
  };
  const own = (id, isPet) => {
    (isPet ? pets : accessories).add(id);
    unions[isPet ? 'ownedPetIds' : 'ownedAccessoryIds'].push(id);
    add(`${isPet ? 'petCounts' : 'accessoryCounts'}.${id}`, 1);
  };

  const results = [];
  for (const chest of chests) {
    const tier = tiers.find((t) => t.id === chest.rarity) || tiers[tiers.length - 1];
    const result = { id: chest.id, rarity: chest.rarity, points: tier?.points || 0 };
    // A seasonal item out of season can't come out.
    const pool = catalog.filter((a) => a.rarity === chest.rarity && isAccessoryActive(a));
    if (!pool.length) continue; // it stays closed
    results.push(result);
    const item = pickRandomItem(pool);
    result.item = item;

    if (item.type === 'perk') {
      const counter = COUNTERS[item.targetId];
      if (counter) {
        result.kind = item.targetId;
        result.qty = Number(item[counter.qty]) || 1;
        add(counter.field, result.qty);
      } else {
        result.kind = 'perk';
        result.qty = Number(item.tokenQty) || 1;
        for (let n = 0; n < result.qty; n += 1) {
          unions.perkTokens.push({ id: makeTokenId(), kind: item.targetId, wonAt: new Date().toISOString(), params: paramsOf(item) });
        }
      }
      continue;
    }

    const isPet = item.type === 'pet';
    result.kind = isPet ? 'pet' : 'accessory';
    result.isDupe = (isPet ? pets : accessories).has(item.id);
    if (isPet || !result.isDupe) own(item.id, isPet);
    else add(`accessoryCounts.${item.id}`, 1);
    if (result.isDupe) continue;
    // A collection can mix accessories and pets, so both lists are checked.
    const reward = await checkCollectionCompletion(item, [...accessories], [...pets]);
    if (!reward) continue;
    result.collectionReward = reward;
    if (reward.__rewardKind === 'accessory' || reward.__rewardKind === 'pet') own(reward.id, reward.__rewardKind === 'pet');
    else unions.ownedCollectionRewards.push(reward.id);
    add('passCards', PASSES_PER_COLLECTION);
  }

  if (!results.length) throw new Error('No prizes to give');
  const opened = new Set(results.map((r) => r.id));
  const payload = { pendingChests: arrayRemove(...chests.filter((c) => opened.has(c.id))) };
  Object.entries(unions).forEach(([field, list]) => {
    if (list.length) payload[field] = arrayUnion(...list);
  });
  Object.entries(counts).forEach(([field, n]) => {
    payload[field] = increment(n);
  });
  return { payload, results, points: results.reduce((sum, r) => sum + r.points, 0) };
};

// What came out of a pile, the same prizes together, the rarest first.
export const groupPrizes = (results, tiers) => {
  const rank = (id) => (tiers.findIndex((t) => t.id === id) + 1 || tiers.length) - 1;
  const groups = new Map();
  for (const r of results) {
    const key = r.item.id;
    const group = groups.get(key) || { ...r, key, times: 0, total: 0, isNew: false };
    group.times += 1;
    group.total += r.qty || 1;
    group.isNew ||= r.isDupe === false;
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => rank(a.rarity) - rank(b.rarity) || b.isNew - a.isNew);
};
