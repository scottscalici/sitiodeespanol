import { gradeQuestionCredit, questionReview } from './reassessmentData';

// The exams a student has finished on the site, newest first, from their own
// reassessment_attempts. One that the teacher reopened shows its last score but not its
// questions: they may be about to take it again.
export const finishedExams = (attempts) =>
  attempts
    .flatMap((a) => {
      const before = (a.history || []).filter((h) => h.status === 'finished' && h.score != null);
      const now = a.status === 'finished' ? a : before.at(-1);
      if (!now) return [];
      const reopened = now !== a;
      const questions = reopened ? [] : a.questions || [];
      return [
        {
          id: a.circleId,
          label: (a.evalLabel || 'Examen').trim(),
          score: Math.round(now.score ?? 0),
          finishedAt: now.finishedAt || '',
          oral: Boolean(now.oral),
          reopened,
          earlier: (reopened ? before.slice(0, -1) : before).map((h) => Math.round(h.score)),
          total: questions.length,
          missed: questions.flatMap((q, i) => {
            const typed = (a.answers?.[i] || '').trim();
            const { credit } = gradeQuestionCredit(q, typed, a.manualOverrides || {}, i);
            const { asked, answer } = questionReview(q);
            return credit === 1 ? [] : [{ asked: asked.replace(/_/g, ' '), answer, typed, half: credit === 0.5 }];
          }),
        },
      ];
    })
    .sort((a, b) => b.finishedAt.localeCompare(a.finishedAt));
