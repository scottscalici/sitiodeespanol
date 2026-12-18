# Quizzes on the site + Schoology grade export

Brainstorm notes — Dec 17, 2026. Status as of Dec 18: the CSV-export and
bonus-points pieces below are built; see CLAUDE.md's "On-site quizzes"
section for the real implementation. This file stays as the original
planning note plus a status line per item — check CLAUDE.md for how
something actually works, not this file.

- **CSV export — already satisfied this, turned out nothing new was
  needed.** `TeacherGradebook.jsx`'s existing "📤 Exportar CSV" button
  already uses a stable `[Evaluación] <evalLabel>` column-naming
  convention (same pattern as the `[Dominio]` columns) — re-exporting
  never regenerates a random name, so a re-import already lands on the
  same Schoology assignment every time, by design.
- **Whether Schoology's import can create a new assignment/category on
  its own** — still untested; only Scott can test this against a real
  Schoology course (see `docs/preview-as-student.md` — he's planning to
  test it there with dummy grades on an unpublished assignment).
- **Quiz bonus points (built, Dec 18)** — a global, admin-editable
  score→points scale (`config/quiz_points`), paid out through the real
  `awardPoints()` chokepoint when a quiz (`/examen`) finishes. Resolved:
  pays out ONCE per circle ever, never again on a teacher-reset retake
  (Scott's explicit call) — see CLAUDE.md for the full mechanism.

## Context

- Moving quizzes from Schoology to the site next semester (testing over
  winter break).

## Export requirements

- Grading is what bogs Scott down, so the export has to be basically one
  button: "Export for Schoology" produces a CSV ready for the Schoology
  gradebook import (Schoology then syncs to PowerSchool).
- Assignment names in the export must stay exactly the same every time,
  so re-imports update the same Schoology assignment (existing scores
  stay, new ones get added) instead of creating a duplicate.
- Still to test: whether the Schoology import can create a new
  assignment (and category) on its own, or whether Scott has to create it
  in Schoology first.

## Quiz points (separate from the grade)

- Just a bonus for rankings, not the real grade.
- Draft scale: 50% → 1 pt, 70% → 15, 80% → 25, 90% → 40, 100% → 50. Still
  deciding, so make it adjustable in settings.
- Also decide whether retakes earn points again.
