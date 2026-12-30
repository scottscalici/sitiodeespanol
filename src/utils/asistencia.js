import { arrayRemove, arrayUnion, collection, doc, getDoc, getDocs, query, where, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import { getCachedDoc } from './firestoreCache';

// Who was absent. Never in `users`: classmates can read those profiles.
//   lesson_plan_notes/asistencia_<SECTION>  { days: { 'YYYY-MM-DD': [uid] } }, only for the teacher
//   studentData/<uid>/notas/faltas          { dates: ['YYYY-MM-DD'] }, that student's own copy
// Each absence gives one extra class on a lesson's homework (practicaSets.js).
const KIND = 'asistencia';
const key = (section) => String(section || '').trim().toUpperCase();
const recordRef = (section) => doc(db, 'lesson_plan_notes', `${KIND}_${key(section)}`);

export const fetchAttendance = async (section) => (await getDoc(recordRef(section))).data()?.days || {};

// Both records in one save. Every tap adds or takes away one name, so two quick taps (or
// two devices) never erase each other.
export const setAbsent = (section, fecha, uid, absent) => {
  const change = absent ? arrayUnion : arrayRemove;
  const batch = writeBatch(db);
  batch.set(recordRef(section), { kind: KIND, section: key(section), days: { [fecha]: change(uid) } }, { merge: true });
  batch.set(doc(db, 'studentData', uid, 'notas', 'faltas'), { dates: change(fecha) }, { merge: true });
  return batch.commit();
};

// { uid: [dates] } from one or more classes' `days`.
export const absencesOf = (...classes) => {
  const byUid = {};
  classes.forEach((days) => Object.entries(days || {}).forEach(([fecha, uids]) => uids.forEach((uid) => { (byUid[uid] ||= []).push(fecha); })));
  return byUid;
};
export const fetchAbsences = async () => {
  const found = await getDocs(query(collection(db, 'lesson_plan_notes'), where('kind', '==', KIND)));
  return absencesOf(...found.docs.map((d) => d.data().days));
};

// A student's own. If it can't be read the page still works; the points are worked out again
// from the dates each time, so nothing is lost.
export const fetchMyAbsences = async (uid) => {
  if (!uid) return [];
  try {
    return (await getCachedDoc(`studentData/${uid}/notas`, 'faltas'))?.dates || [];
  } catch (err) {
    console.error('Error reading absences:', err);
    return [];
  }
};
