import { arrayRemove, doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';

// "Extensión de Tarea", an epic/legendary chest prize: one more class day for
// one piece of homework. Kept on the student's profile as
//   homeworkExtensions: { [extensionKey]: { titulo, tipo, dia, usedAt } }
// and applied by moving the homework's due day before anything reads it, so the
// date shown, the late penalty and archiving all follow without knowing about it.
const extensionKey = (course, task) => `${course}_${task.id}`;

export const withExtensions = (tasks, extensions, course) =>
  (tasks || []).map((task) =>
    extensions?.[extensionKey(course, task)] ? { ...task, day_due: Number(task.day_due) + 1, extended: true } : task
  );

// Assigned, not past due, and not extended before.
export const extendableTasks = (tasks, extensions, course, liveDia) =>
  (tasks || []).filter(
    (t) =>
      Number(t.day_assigned) <= Number(liveDia) &&
      Number(t.day_due) >= Number(liveDia) &&
      !extensions?.[extensionKey(course, t)]
  );

export const extendHomework = (uid, token, course, task) => {
  const usedAt = new Date().toISOString();
  return updateDoc(doc(db, 'users', uid), {
    perkTokens: arrayRemove(token),
    [`homeworkExtensions.${extensionKey(course, task)}`]: {
      titulo: (task.titulo || '').trim(),
      tipo: task.tipo || '',
      dia: Number(task.day_due) + 1,
      usedAt,
    },
    // Lets the teacher's list find who used one without reading every student.
    lastHomeworkExtensionAt: usedAt,
  });
};
