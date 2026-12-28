import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';

// The photos behind La Tele. They are the teacher's own and some belong to photo agencies, so
// they are never published: each is kept in a record only the teacher can read,
// `lesson_plan_notes/tele_foto_<id>` = { type, bytes }.
export const PLACES = [
  { id: 'barcelona', name: 'Barcelona, España', by: 'Stefano Politi Markovina / AWL Images', at: '50% 42%' },
  { id: 'buenosaires', name: 'Buenos Aires, Argentina', by: 'Arturo Peña Romano Medina / Getty Images', at: '50% 40%' },
  { id: 'zocalo', name: 'Ciudad de México, México', by: '', at: '50% 22%' },
];

const loaded = new Map();
// Each photo is read once, the first time it's needed.
export const photoOf = (id) => {
  if (!loaded.has(id)) {
    const photo = getDoc(doc(db, 'lesson_plan_notes', `tele_foto_${id}`)).then((snap) => {
      const { type, bytes } = snap.data() || {};
      return bytes ? URL.createObjectURL(new Blob([bytes.toUint8Array()], { type })) : null;
    });
    photo.catch(() => loaded.delete(id));
    loaded.set(id, photo);
  }
  return loaded.get(id);
};
