# "Preview as student" mode (fully working)

Brainstorm notes — Dec 17, 2026. Not started. Check existing site code
before building anything — `Dashboard.jsx`'s `PREVIEW_SECTIONS` preview
and `users.adminPlayMode` (Scott's own account earning real points)
already exist as of Dec 2026; this note is about going further, a real
per-class pretend-student account.

## Goal

- Stay logged in as admin. Click a "Preview as student" button and pick a
  class.
- Behind it: one pretend student per class. Everything done in preview
  saves to that pretend student: quizzes, points, chests, grades.
- Keep pretend students OFF all leaderboards and rankings.
- Add a "Reset test student" button to wipe their data.

## Why

- Run the whole flow end to end (take a quiz, earn points, export a
  grade). Scott will test the Schoology import himself with dummy grades
  on an unpublished assignment, then delete it.
