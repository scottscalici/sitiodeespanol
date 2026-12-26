import { doc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { getCachedDoc } from './firestoreCache';
import { sectionKey } from './classQuizzes';
import { isReassessmentWindowOpen, mergeScheduleBlocks } from './classSchedule';

// The cat's warning on students' screens. Each class has one record, `config/gato_<section>`,
// holding only its last strike: { strikes, at }. `config` is readable without a login, so
// nothing about a student, and nothing the teacher typed, ever goes in it.
export const warningRef = (section) => doc(db, 'config', `gato_${sectionKey(section)}`);
export const sendWarning = (section, strikes) => setDoc(warningRef(section), { strikes, at: new Date().toISOString() });

export const dateKey = (now = new Date()) => now.toLocaleDateString('en-CA');

// 'A' or 'B' on a day with class, null on any other.
export const cycleOf = async (today) => {
  const year = await getCachedDoc('config', 'academic_year_2026_2027');
  const day = (year?.map || []).find((d) => d.fecha === today);
  return (day?.dia != null && day.ciclo) || null;
};
export const blocksOf = async (today) => {
  const [usual, changed] = await Promise.all([getCachedDoc('config', 'class_schedule'), getCachedDoc('schedule_overrides', today)]);
  return mergeScheduleBlocks(usual?.blocks, changed?.blocks);
};
export const inClass = (section, blocks, cycle, now = new Date()) => isReassessmentWindowOpen(section, blocks, cycle, now).open;

// Every section, the one that has class now or in the next few minutes, and when each class of today ends.
const SOON = 15 * 60 * 1000;
export const findClasses = async () => {
  const today = dateKey();
  const [cycle, blocks] = await Promise.all([cycleOf(today), blocksOf(today)]);
  const sections = blocks.map((b) => sectionKey(b.section)).filter(Boolean);
  const meets = (at) => sections.find((s) => inClass(s, blocks, cycle, new Date(at)));
  const now = meets(Date.now()) || meets(Date.now() + SOON) || '';
  const end = blocks.find((b) => now && sectionKey(b.section) === now)?.end;
  return { sections, now, endsAt: end ? new Date(`${today}T${end}:00`).getTime() : null };
};

const FRESH = 2 * 60 * 1000; // older than this, it was a bad connection catching up
const JUST_NOW = 15 * 1000; // for a page opened, or reloaded, right after a strike
export const isFresh = (warning, opening, now = Date.now()) => Math.abs(now - Date.parse(warning?.at)) < (opening ? JUST_NOW : FRESH);
