# Schoology parent plan page

Brainstorm notes — Dec 17, 2026. **Status as of Dec 18: built** — see
CLAUDE.md's "Public Schoology parent page" bullet for the real
implementation (`src/student/PublicPlanPage.jsx`,
`src/utils/publicPlanData.js`, the `App.jsx` restructure, and the
`firestore.rules` changes). One thing still needed before Scott trusts
this fully: a real logged-in-vs-logged-out click-through in an
environment with live Firebase credentials — the sandbox this was built
in has neither, so only `eslint`/`vite build` plus a manual code
read-through could verify the routing restructure this round.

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
