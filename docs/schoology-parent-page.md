# Schoology parent plan page

Brainstorm notes — Dec 17, 2026. Not started. Check existing site code
before building anything.

## Context

- District wants parents to see class info in Schoology. Plan: ONE page
  on the site, embedded once in each Schoology course.

## Requirements

- Public, no login, nothing private. Plain and simple outline, not fancy.
- Pulls from the same data as the daily plan page: warm-up, curiosidad,
  games, what we did.
- Shows today at the top, then earlier days. Loads only the last few
  days. A "See more" button loads older days, to keep Firestore reads
  low.
- Translate only the section headers to English (calentamiento →
  Warm-up, evaluaciones → Assessment, etc.). Leave the content as is.
- Live only. No PDFs.
