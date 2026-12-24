// Which Learning Path goes with an exam, when the teacher hasn't chosen one: the
// path whose segments teach the same words (or the same verbs in the same tense)
// as the exam's practice circle.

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

// The pods of `path` that teach what the circle asks, as indexes, and how many
// of their segments do.
export const podsTeaching = (circleSegment, path) => {
  const wanted = new Set(conceptIds(circleSegment));
  if (!wanted.size) return { pods: [], total: 0 };
  let total = 0;
  const pods = (path?.pods || []).flatMap((pod, i) => {
    const matches = pod.isBonus ? 0 : (pod.segments || []).filter((s) => teachesTheSame(s, wanted, circleSegment)).length;
    total += matches;
    return matches ? [i] : [];
  });
  return { pods, total };
};

// `paths` = [{ pathId, path }]. The one covering most of the exam, or null.
export const guessPath = (circleSegment, paths) =>
  paths
    .map((p) => ({ ...p, total: podsTeaching(circleSegment, p.path).total }))
    .filter((p) => p.total)
    .sort((a, b) => b.total - a.total)[0] || null;
