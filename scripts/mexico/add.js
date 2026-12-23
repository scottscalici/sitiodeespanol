// Adds the México collection and the two power-ups that came with it
// (Extensión de Tarea, La Chancla de Abuela) to the shared `unlockables`.
// Prints what it would do; writes only with --yes. Ids are fixed, so running it
// twice changes nothing new.
//
// México can be won on the live site right away. The power-ups are saved with
// `active: false`, because the published site must know them first: tick "Sale
// en cofres" in Recompensas de Cofres once it does.
import { randomUUID } from 'crypto';
import { cert, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';

const BUCKET = 'senorplus-1926c.firebasestorage.app';
const accessory = (slug, label, rarity) => ({
  id: `unlockable_avatar_mexico_${slug}`,
  file: slug,
  data: { label, type: 'avatar_accessory', targetId: `mexico_${slug}`, collection: 'mexico', rarity, weight: 1, active: true, accessorySlot: 'corner', canUseAsBackground: false },
});
const perk = (kind, label, rarity, tokenQty) => ({
  id: `unlockable_perk_${kind}_${rarity}`,
  data: { label, type: 'perk', targetId: kind, imageUrl: '', rarity, weight: 1, tokenQty, active: false },
});

export const ITEMS = [
  accessory('tamal', 'Tamal', 'common'),
  accessory('nopal', 'Nopal', 'common'),
  accessory('pinata', 'Piñata', 'common'),
  accessory('calavera', 'Calavera de Azúcar', 'rare'),
  { id: 'unlockable_pet_ajolote', file: 'ajolote', data: { label: 'Ajolote', type: 'pet', targetId: 'ajolote', collection: 'mexico', rarity: 'mega', weight: 1, active: true } },
  {
    id: 'unlockable_avatar_bandera_mexico',
    file: 'bandera',
    data: { label: 'Bandera de México', type: 'avatar_accessory', targetId: 'bandera_mexico', rewardForCollection: 'mexico', collectionCategory: 'country', accessorySlot: 'corner', canUseAsBackground: true },
  },
  perk('homework_extension', 'Extensión de Tarea', 'epic', 1),
  perk('homework_extension', 'Extensión de Tarea', 'legendary', 2),
  perk('chancla', 'La Chancla de Abuela', 'rare', 1),
  perk('chancla', 'La Chancla de Abuela', 'mega', 2),
  perk('chancla', 'La Chancla de Abuela', 'epic', 3),
];

const write = process.argv.includes('--yes');
ITEMS.forEach(({ id, data }) => console.log(id, JSON.stringify(data)));
if (write) {
  initializeApp({ credential: cert(JSON.parse(process.env.FIRESTORE_SERVICE_ACCOUNT)), storageBucket: BUCKET });
  const db = getFirestore();
  for (const { id, file, data } of ITEMS) {
    const ref = db.doc(`unlockables/${id}`);
    if ((await ref.get()).exists) {
      console.log('already there, left alone:', id);
      continue;
    }
    const item = { ...data };
    if (file) {
      const path = `${data.type === 'pet' ? 'pets' : 'avatar_accessories'}/mexico_${file}.svg`;
      const token = randomUUID();
      await getStorage().bucket().upload(new URL(`./${file}.svg`, import.meta.url).pathname, {
        destination: path,
        metadata: { contentType: 'image/svg+xml', metadata: { firebaseStorageDownloadTokens: token } },
      });
      item.imageUrl = `https://firebasestorage.googleapis.com/v0/b/${BUCKET}/o/${encodeURIComponent(path)}?alt=media&token=${token}`;
    }
    await ref.set(item);
    console.log('added', id);
  }
}
