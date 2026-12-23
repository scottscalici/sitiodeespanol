// How much of an exam's own part of the Learning Path a student has finished.
// Nothing links an exam to a path, so this finds the path segments that teach
// the same words (or the same verbs in the same tense) as the exam's practice
// circle. It counts work done; it says nothing about a grade.

const conceptIds = (segment) => (segment?.introduced_concepts || []).flatMap((c) => (c.verbIds?.length ? c.verbIds : [c.id]));
const tensesOf = (segment) => (segment?.targetTenses?.length ? segment.targetTenses : [segment?.targetTense || 'ALL']);
const isVerbSegment = (segment) => (segment?.introduced_concepts || []).some((c) => c.tenses || c.isGroup);

const teachesTheSame = (segment, wanted, circleSegment) => {
  const ids = conceptIds(segment);
  // Only sentences: goes by the tense and person it was labeled with, if any.
  if (!ids.length) {
    return (
      isVerbSegment(circleSegment) &&
      !tensesOf(segment).includes('ALL') &&
      tensesOf(segment).some((t) => tensesOf(circleSegment).includes(t)) &&
      [segment.targetSubject || 'any', circleSegment.targetSubject || 'any'].some((s, i, both) => s === 'any' || s === both[1 - i])
    );
  }
  if (ids.filter((id) => wanted.has(id)).length * 2 < ids.length) return false;
  if (!isVerbSegment(circleSegment)) return true;
  const tenses = tensesOf(circleSegment);
  return tensesOf(segment).some((t) => tenses.includes(t));
};

// `paths` = [{ pathId, path }]. Returns the path covering most of the exam as
// { pathId, title, done, total, percent }, or null when none does.
export const examReadiness = (circleSegment, paths, progress) => {
  const wanted = new Set(conceptIds(circleSegment));
  if (!wanted.size) return null;
  let best = null;
  paths.forEach(({ pathId, path }) => {
    const at = progress?.[pathId] || {};
    let done = 0;
    let total = 0;
    (path?.pods || []).forEach((pod, podIndex) => {
      if (pod.isBonus) return;
      (pod.segments || []).forEach((segment, segmentIndex) => {
        if (!teachesTheSame(segment, wanted, circleSegment)) return;
        total += 1;
        if (podIndex < (at.podIndex || 0) || (podIndex === (at.podIndex || 0) && segmentIndex < (at.segmentIndex || 0))) done += 1;
      });
    });
    if (total && (!best || total > best.total)) best = { pathId, title: path.title || '', done, total, percent: Math.round((done / total) * 100) };
  });
  return best;
};
