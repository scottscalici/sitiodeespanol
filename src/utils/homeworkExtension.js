import { arrayRemove, doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { isOpenOn } from './formatDueDate';

// "Extensión de Tarea", an epic/legendary chest prize: one more class day for
// one piece of homework. Kept on the student's profile as
//   homeworkExtensions: { [extensionKey]: { titulo, tipo, dia, usedAt } }
// and applied by moving the homework's due day before anything reads it, so the
// date shown, the late penalty and archiving all follow without knowing about it.
const extensionKey = (course, task) => `${course}_${task.id}`;

// Nothing is due on a midterm, so an extra day skips it.
const MIDTERM_DIA = 39;
export const extendedDia = (dayDue) => (Number(dayDue) + 1 === MIDTERM_DIA ? MIDTERM_DIA + 1 : Number(dayDue) + 1);

export const withExtensions = (tasks, extensions, course) =>
  (tasks || []).map((task) =>
    extensions?.[extensionKey(course, task)] ? { ...task, day_due: extendedDia(task.day_due), extended: true } : task
  );

// Assigned, not past due, and not extended before.
export const extendableTasks = (tasks, extensions, course, liveDia, fechaByDia) =>
  (tasks || []).filter((t) => isOpenOn(t, liveDia, fechaByDia) && !extensions?.[extensionKey(course, t)]);

export const extendHomework = (uid, token, course, task) => {
  const usedAt = new Date().toISOString();
  return updateDoc(doc(db, 'users', uid), {
    perkTokens: arrayRemove(token),
    [`homeworkExtensions.${extensionKey(course, task)}`]: {
      titulo: (task.titulo || '').trim(),
      tipo: task.tipo || '',
      dia: extendedDia(task.day_due),
      usedAt,
    },
    // Lets the teacher's list find who used one without reading every student.
    lastHomeworkExtensionAt: usedAt,
  });
};
