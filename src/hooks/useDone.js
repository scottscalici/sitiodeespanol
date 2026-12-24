import { useState } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { isAdminPreview } from '../utils/pointsHelper';

// Marks made since the site was opened, so the next page knows about them before
// the profile is read again (every 30 seconds).
const recent = {};

// What a student has done of one kind, saved on their own profile as
// progress[field][id]. For things that only leave a mark (a postcard read, a
// note practiced): no points and no grade. `mark` shows at once and saves in the
// background with one small write; the teacher previewing sees it but saves nothing.
export default function useDone(field) {
  const { userData } = useAuth();
  const key = `${userData?.uid}/${field}`;
  const [, redraw] = useState(0);
  const done = { ...userData?.progress?.[field], ...recent[key] };
  const mark = (id, value) => {
    recent[key] = { ...recent[key], [id]: value };
    redraw((n) => n + 1);
    if (!userData?.uid || isAdminPreview(userData)) return;
    setDoc(doc(db, 'users', userData.uid), { progress: { [field]: { [id]: value } } }, { merge: true }).catch((err) =>
      console.error(`Error saving ${field}/${id}:`, err)
    );
  };
  return { done, mark };
}
