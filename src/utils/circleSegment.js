// A practice circle plays as one segment. Some were built in parts instead
// (usted + ustedes, nosotros + vosotros), and only the first part was ever
// shown. This joins the parts: each verb keeps the tense and the person of its
// own part (`only`), and `parts` says how many questions each part gets.
const canJoin = (s) =>
  s.introduced_concepts?.length > 0 &&
  s.targetTense &&
  s.targetTense !== 'ALL' &&
  !s.targetTenses?.length;

export const circleSegment = (pod) => {
  const segments = pod?.segments || [];
  const [first] = segments;
  if (segments.length < 2 || !segments.every(canJoin)) return first;

  const questionMix = {};
  segments.forEach((s) =>
    Object.entries(s.questionMix || {}).forEach(([type, count]) => {
      questionMix[type] = (questionMix[type] || 0) + Number(count || 0);
    })
  );
  return {
    ...first,
    total_questions: segments.reduce((sum, s) => sum + Number(s.total_questions || 0), 0),
    questionMix,
    targetTense: segments.every((s) => s.targetTense === first.targetTense) ? first.targetTense : 'ALL',
    targetSubject: 'any',
    parts: segments.map((s) => Number(s.total_questions || 0)),
    introduced_concepts: segments.flatMap((s, part) =>
      s.introduced_concepts.map((c) => ({ ...c, only: { part, tense: s.targetTense, subject: s.targetSubject || 'any' } }))
    ),
    pinned_sentences: segments.flatMap((s) => s.pinned_sentences || []),
  };
};

// Circles made only of sentences with one verb to conjugate can be practiced
// two ways: the full sentence (put it in order, then conjugate) or just the
// verb. A `conjugateOnly` circle has just the verb, because its sentences can
// go in more than one order, unless it says `alsoOrder`.
const isVerbSentence = (s) => /^(?!.*\[\[.*\[\[).*\[\[[^\]|]+\|[^\]]+\]\]/.test(s.label || '');

export const hasTwoWays = (segment) =>
  !segment.speakingOnly &&
  !segment.isSpeedRound &&
  !segment.introduced_concepts?.length &&
  segment.pinned_sentences?.length > 0 &&
  segment.pinned_sentences.every(isVerbSentence) &&
  (!segment.conjugateOnly || !!segment.alsoOrder);
