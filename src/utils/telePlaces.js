import { Bytes, arrayRemove, arrayUnion, deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { COUNTRIES, plain } from './lecturas';

// The photos behind La Tele. They are the teacher's own and some belong to photo agencies, so
// they are never published: each is kept in a record only the teacher can read,
// `lesson_plan_notes/tele_foto_<id>` = { type, bytes }. The list of them is `tele_fotos.list`,
// { id, name, country (a COUNTRIES code), by, at }, so a new one needs no change here.
const LIST = doc(db, 'lesson_plan_notes', 'tele_fotos');
const photoRef = (id) => doc(db, 'lesson_plan_notes', `tele_foto_${id}`);
const KIND = { kind: 'tele_fotos' };

export const fetchPlaces = async () => (await getDoc(LIST)).data()?.list || [];

const loaded = new Map();
// Each photo is read once, the first time it's needed.
export const photoOf = (id) => {
  if (!loaded.has(id)) {
    const photo = getDoc(photoRef(id)).then((snap) => {
      const { type, bytes } = snap.data() || {};
      return bytes ? URL.createObjectURL(new Blob([bytes.toUint8Array()], { type })) : null;
    });
    photo.catch(() => loaded.delete(id));
    loaded.set(id, photo);
  }
  return loaded.get(id);
};

// The countries in a destacado's own words: "EE. UU. / MÉXICO" -> US and MX.
const NAMES = [...Object.entries(COUNTRIES).filter(([code]) => code !== 'XX').map(([code, name]) => [plain(name), code]), ['republica dominicana', 'DO'], ['ee. uu.', 'US'], ['ee.uu.', 'US']];
const ANDES = ['PE', 'BO', 'CL', 'EC', 'CO', 'AR'];
export const countriesIn = (location) => {
  const text = plain(location);
  return text.includes('andes') ? ANDES : [...new Set(NAMES.filter(([name]) => text.includes(name)).map(([, code]) => code))];
};

// The photo for this moment: the one the teacher chose, or one of the destacado's country
// (`choice` empty), or any of them. With several to choose from, each activity gets another.
export const ANY = 'todas';
export const placeFor = (places, choice, location, turn) => {
  const chosen = places.find((p) => p.id === choice);
  if (chosen) return chosen;
  const countries = choice === ANY ? [] : countriesIn(location);
  const near = places.filter((p) => countries.includes(p.country));
  const from = near.length ? near : places;
  return from[turn % from.length];
};

// A record holds under 1 MB, so a photo is made smaller until it fits.
const WIDTH = 1920;
const MOST = 900 * 1024;
export const SMALL = 1200; // any narrower looks soft on the projector
export const shrink = async (file) => {
  const image = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  for (let width = Math.min(WIDTH, image.width), quality = 0.86; ; width = Math.round(width * 0.9), quality = 0.78) {
    canvas.width = width;
    canvas.height = Math.round((image.height * width) / image.width);
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', quality));
    if (blob && blob.size <= MOST) return { blob, width: image.width };
    if (!blob || width < 400) throw new Error('This photo could not be made smaller.');
  }
};

export const addPlace = async ({ blob, name, country, by }) => {
  const place = { id: `p${Date.now()}`, name, country, by, at: '50% 40%' };
  await setDoc(photoRef(place.id), { kind: 'tele_foto', type: blob.type, bytes: Bytes.fromUint8Array(new Uint8Array(await blob.arrayBuffer())), updatedAt: new Date().toISOString() });
  await setDoc(LIST, { ...KIND, list: arrayUnion(place) }, { merge: true });
  return place;
};
export const removePlace = async (place) => {
  await setDoc(LIST, { ...KIND, list: arrayRemove(place) }, { merge: true });
  await deleteDoc(photoRef(place.id));
};
