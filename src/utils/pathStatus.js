import { classMeetings } from './classQuizzes';
import { shortDate } from './examFlights';
import { podsTeaching } from './examPath';

// A student's status for an exam, from their own place in its Learning Path and
// the checkpoints the teacher set. A checkpoint is { dia, podId }: that pod
// should be finished by the end of that class day. Paths are done in order, so a
// student's place is just the pod and segment they're on.

const segmentsIn = (pod) => (pod?.isBonus ? 0 : pod?.segments?.length || 0);

// Segments left until `podIndex` is finished.
const stepsLeft = (pods, podIndex, at) =>
  pods.slice(0, podIndex + 1).reduce((sum, pod, i) => {
    if (i < at.podIndex) return sum;
    return sum + Math.max(0, segmentsIn(pod) - (i === at.podIndex ? at.segmentIndex : 0));
  }, 0);

export const checkpointsOf = (config, path) =>
  (config?.path?.checkpoints || [])
    .map((c) => ({ dia: Number(c.dia), podId: c.podId, podIndex: (path?.pods || []).findIndex((p) => p.id === c.podId) }))
    .filter((c) => c.dia && c.podIndex >= 0)
    .sort((a, b) => a.dia - b.dia || a.podIndex - b.podIndex);

// The goals of a vocab path nobody set by hand: each section's pods are done by
// the class before that section's quiz. `quizzes` = [{ dia, segment }], the
// vocab quizzes up to the one being shown, so falling behind on an earlier
// section counts too. Grammar paths don't follow a pattern: no automatic goals.
export const vocabCheckpoints = (quizzes, path) =>
  quizzes.flatMap(({ dia, segment }) => {
    const last = podsTeaching(segment, path).pods.at(-1);
    return last === undefined ? [] : [{ dia: Number(dia) - 1, podId: path.pods[last].id }];
  });

const steps = (n) => (n === 1 ? 'Te falta 1 paso' : `Te faltan ${n} pasos`);

// { key, label, note } or null when the exam has no path or no checkpoints.
export const pathStatus = ({ config, path, node, calendar, section, today }) => {
  const checkpoints = checkpointsOf(config, path);
  if (!checkpoints.length) return null;
  const pods = path.pods;
  const at = { podIndex: node?.podIndex || 0, segmentIndex: node?.segmentIndex || 0 };
  if (!at.podIndex && !at.segmentIndex) return { key: 'check_in', label: 'Check-in abierto', note: 'Empieza hoy: tu ruta te espera' };

  const meetings = classMeetings(calendar, section);
  const dated = checkpoints.map((c) => ({
    ...c,
    date: meetings.filter((m) => Number(m.dia) === c.dia).at(-1)?.fecha || null,
    left: stepsLeft(pods, c.podIndex, at),
  }));
  if (dated.every((c) => !c.left)) return { key: 'ready', label: 'Listo para embarcar', note: '¡Ruta al día! Repasa cuando quieras' };
  // Due by the end of its day, so it only counts from the day after.
  const due = dated.filter((c) => c.date && c.date < today);
  const behind = Math.max(0, ...due.map((c) => c.left));
  if (behind) return { key: 'delayed', label: 'Con demora', note: `${steps(behind)} para ponerte al día` };
  const next = dated.find((c) => !due.includes(c));
  if (next && !next.left) return { key: 'early', label: 'Adelantado', note: '¡Vas por delante de la clase!' };
  return { key: 'on_time', label: 'A tiempo', note: next ? `${steps(next.left)}${next.date ? ` para el ${shortDate(next.date)}` : ''}` : '' };
};
