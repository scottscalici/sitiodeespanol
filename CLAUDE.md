# Sitio de Español — Project Notes

Scott Scalici's classroom site for two Spanish courses: **s2** (Spanish II)
and **s4** (Spanish 4 / IB). Students belong to a section (`1B`, `4A`,
`4B`) which implies both a course and a cycle (`A`/`B`). React 19 + Vite +
Firebase (Firestore) + Tailwind v4 + react-router-dom v7. No TypeScript.

This file is for facts that would otherwise have to be rediscovered every
session — architecture, gotchas, and decisions already made on purpose.
It is not a changelog; keep it to things that actually bite again, and
prune/update entries once they're stale rather than letting them pile up.

## Branch & preview workflow

- `claude/theme-system-v2` is the single active branch carrying everything
  — Scott previews from here, not from per-feature branches or GitHub PR
  previews. He's explicitly said he wants one preview location, not several,
  so don't create a separate feature branch for a change unless asked.
- Push there when done; don't open a PR unless explicitly asked.
- **Never merge `claude/theme-system-v2` into `main` unless Scott
  specifically tells you to do it right then** — even if everything's
  verified/shipped-looking, main is what actually deploys, and he merges
  it himself on his own schedule (e.g. he's mentioned his deployments
  reset on a cycle, so a merge that isn't time-sensitive can just sit on
  the preview branch for a few days with no urgency).
  Each live deploy costs him money, so don't offer or ask to push live either;
  the same goes for the scheduler and Life Bricks.

## This repository is public

Never write a student's name, email, score or anything else about a student in
the code, this file or a commit message. Describe the case without the person.

## Before every commit

1. `git stash` → `npx eslint <changed files>` → compare against the same
   lint run with the stash applied. The codebase has pre-existing lint
   errors (stale ones, not yours to fix in passing) — the stash-diff is
   how you confirm you introduced zero *new* ones rather than chasing an
   unrelated baseline.
2. `npx vite build` — must come back clean.
3. Only then commit + push.

## Student passwords

District email blocks Firebase's reset emails, so the Gradebook's 🔑 Reset button sets a new password through
the Firebase function `adminResetPassword` (`functions/index.js`), which only answers the teacher's own account
and must never log the password. **Editing the file changes nothing by itself**: this sandbox isn't allowed to
publish functions, so Scott pastes it into Google Cloud (Cloud Run → `adminresetpassword` → Source).

## Landmine: two copies of Tailwind run on the live site

`index.html` loads Tailwind 3 from `cdn.tailwindcss.com` (for the header colors
typed into a theme) on top of the site's own Tailwind 4, and version 3 wins
wherever they disagree. Moving, turning and resizing used to happen twice
(`-translate-x-1/2` pushed the Learning Path mountain off the screen), and
gradients lost their first and last colors (white card corners, invisible
titles), so the script right after it settles both; keep it. This sandbox can't
reach that address, so a page tested here looks different from Scott's. Before
trusting a screenshot, serve the script from the npm package `tailwindcss-cdn`
(`package/tailwindcss.js`) in its place.

## A page that breaks (used to be a blank screen)

`ErrorBoundary.jsx` (around everything in `main.jsx`, and around the pages in
`App.jsx`, reset on navigation) shows what to do and saves the error to
`users/{uid}.lastSiteError`; the list is at the top of Registro de Alertas. The
usual cause: an admin editor reads a Firestore field assuming it's always an
array/string (`.join`, `.includes`, `.match`, `.replace`) when an older or
hand-entered doc stored it as a bare number or a comma-separated string.

When debugging one: suspect a type mismatch on a
directly-rendered field before suspecting routing/auth/data-existence.
When writing a new admin editor that reads Firestore docs directly,
normalize array-shaped fields on load (see `MusicaEditor.jsx`'s `toArray`
helper) rather than assuming the data was always saved in the current
expected shape.

## Landmine: Firestore read costs — don't reintroduce a live listener on `users/{uid}`

`AuthContext.jsx` used to keep a permanent `onSnapshot` subscription on a
student's own `users/{uid}` doc, "so points/progress pills update in real
time with no reload needed." That billed a Firestore read for **every
single write to that doc, from anything** — and that doc gets written very
often (every `awardPoints()` call — see `pointsHelper.js`, invoked from
~15 different student engines — plus streaks, chests, and more). This was
the single biggest driver of a real, noticeable monthly Firestore bill.

Fixed by replacing the listener with a one-time `getDoc` on login plus a
30-second poll while `document.visibilityState === 'visible'`. A page that
needs the freshest data right after it knows it just wrote something can
call `refreshUserData()` (exposed from `useAuth()`) instead of waiting for
the next poll tick. **Don't add a live `onSnapshot` back onto this doc** —
if something needs faster-than-30s updates, that's a real tradeoff to
re-raise, not a bug to silently "fix."

**A total must never be counted from a plain `getDoc()`** (Dec 26, 2026). Offline, with an autosave
still waiting to be sent, `getDoc()` answers with a profile holding only that autosave; adding to it and
saving put two students' totals back near zero. Anything that adds to a student's numbers goes through
`awardPoints()` or `saveToProfile()` (`pointsHelper.js`), which read the real profile or fail, and the
page then shows "Guardar otra vez". `AuthContext` reads with `getDocFromServer` for the same reason.

A second, related gotcha this surfaced: **a prop passed into
`WorkoutEngine` that's rebuilt as a new array/object on every render of its
parent will re-trigger its whole question-generation effect** (that
effect's dependency array includes `history`) — including the live
per-concept vocab/verb refetch — even when nothing the student is actually
doing has changed. `StudentLearningPath.jsx` hit this for real: its
`history`/`sentenceHistory` props (every earlier segment's words/sentences
in the path) used to be built inline on every render, so ANY unrelated
re-render of that page while a workout was open — e.g. the AuthContext
poll above firing — silently re-ran the full refetch. Fixed by memoizing
that computation (and the `pods` derivation feeding it) with `useMemo`,
keyed on the path's own pods array and the active segment. If this code is
touched again, keep anything passed into `WorkoutEngine` referentially
stable across unrelated re-renders.

A third, fixed gotcha from the same root cause (Dec 2026): **`MisCofresPage.jsx`'s
chest-open button wasn't idempotent, and the stale 30s-poll `userData` let a
student trigger it more than once on the same already-opened chest.**
`handleOpen` unconditionally rolls an item and grants it (points, ownership,
collection-completion check — a real write, never a preview) every time
it's called, with no check for whether the clicked chest is still actually
present in the server's `pendingChests`. Since `userData` (and the
`pendingChests` array this page renders from) only refreshes on the 30s
poll above, the just-opened chest's card stayed on screen and clickable for
up to 30 seconds after the real `arrayRemove` already fired — clicking it
again just no-op'd the now-absent `arrayRemove`, then rolled and granted a
SECOND real item anyway. Reported as a student seeing a different item on
each repeated click, sometimes ending up owning more than one item from a
single chest, and once ending up with neither an item nor a chest left at
all (a race between a fast repeat-click and the chest already having been
consumed, against a UI that never reflected either state change). Fixed
with a local `openedIds` Set: added to synchronously the instant a chest's
button is clicked (before any `await`), filtering that chest out of the
rendered grid immediately rather than waiting on `userData` to catch up,
plus an explicit `refreshUserData()` in `handleOpen`'s `finally` so the
real server state lands as soon as the write settles instead of waiting out
the rest of the 30s window. Same shape of bug could exist anywhere else a
button's visibility/enabled-state is gated on `userData` without either
locally hiding it on click or calling `refreshUserData()` afterward — worth
checking if something similar is ever reported elsewhere.

**Opening chests is one function now** (`rollChests`, `utils/openChests.js`), for one chest or a whole
pile ("Abrir los 42 cofres"). It returns ONE `updateDoc` payload with the chests' removal and every prize
together, so it's all or nothing. It used to be two writes, and a student could lose the chest without
getting the prize: never split it. A chest with no prize to give stays closed (Jan 2, 2027): one clicked before the
catalog had loaded used to be spent for nothing ("Bono de cofre"). Points go last, in their own call.
Until Dec 25, 2026 no student ever won a power-up token: the token copied fields its item didn't have,
and Firestore refuses a whole save over one `undefined`. Only copy fields that exist (`paramsOf`), here
and anywhere else a record is built from a catalog item.

## Fixed landmine: WorkoutEngine's finishing score over-penalized retries, Dec 2026

`WorkoutEngine.jsx` (Learning Path / Practice Circle segments) is a
retry-until-correct engine — a wrong answer doesn't lock the student out,
it marks the question wrong and re-appends a fresh copy of it onto the END
of the queue to be answered again later (`handleCheck`'s `setQuestions(prev
=> [...prev, {...currentQ, id: currentQ.id + '_retry_' + Date.now()}])`).
The score shown at completion (`handleNext`'s finishing branch) used to be
`Math.round((initialCount / (initialCount + retries)) * 100)`, where
`retries` was a plain counter bumped once per wrong SUBMISSION — not once
per distinct question missed. That over-penalized hard: a `matching`
question's every mismatched pair click bumped it once each (a student
normally solves these by a bit of trial and error, never perceived as
"getting a question wrong"), and retrying the SAME hard question 3-4 times
before finally landing it bumped it once per failed attempt, not once for
the whole ordeal. A student reported missing 1 of 15 and seeing a score in
the 70s, then missing 2 and seeing ~71% — barely moving — which is exactly
what this formula produces once a handful of wrong submissions (matching
misclicks, or several failed retries on one question) pile up under a
numerator that never reflects "how many of the 15 you actually got wrong."

Fixed by tracking `missedIds` (a `Set` of distinct ORIGINAL question ids,
via a new `markMissed(id)` helper) instead of a raw submission counter —
every wrong-answer branch (general wrong, `sentence_builder_complex`'s
build/conjugate phases, `multi_cloze`, and the `matching` mismatch effect)
calls `markMissed(currentQ.id)` alongside what used to be `setRetries(...)`.
`markMissed` strips a retried/opt-out copy's `_retry_<ts>`/`_rep1_<ts>` id
suffix back to the original base id first, so missing the same question
on a 2nd or 3rd retry only ever counts once. The finishing score is now
`Math.round(((initialCount - missedIds.size) / initialCount) * 100)` —
missing 1 of 15 now genuinely scores ~93%, not something in the 70s. The
old `retries` counter was removed entirely (it had no other reader).

**Left deliberately untouched**: `handleTimeUp` (the `isSpeedRound`
boss-battle timeout path) already used a different, already-correct
formula — `attempts / initialCount`, where `attempts` is "how many of the
original questions were completed correctly before time ran out." That
one measures partial progress under a ticking clock and was never the bug;
reusing it for the normal finishing case wouldn't work anyway, since
`attempts` is guaranteed to equal `initialCount` by the time every
question has eventually been answered correctly (which is required to
reach `handleNext`'s finishing branch at all) — it would always show 100%.

## Landmine: Firestore rules (`firestore.rules`)

- **Editing the file changes nothing by itself.** Scott publishes it by hand in
  Firebase (Firestore → Rules). Never assume the live rules match the repo.
- **Rules add up.** The last rule lets anyone signed in read any collection, so
  a stricter rule above it does nothing unless the collection is also listed in
  `isPrivate()`. Any new collection about students goes in that list.
- **Students can only save where a rule says so.** A new student feature that
  writes to a new collection works for Scott (admin) and silently fails for
  every student. Trades, song tickets, table picks, Silla Azul scores and the
  chest log were all broken this way until Dec 2026.
- A student's query must filter on their own `uid`; a full
  `getCachedCollection()` of a private collection is refused.
- Buying in the Trade Market writes on the seller's profile, which the rules
  allow only because `buyListing` sets `lastTradeId`. Keep it.
- **Four other apps share this database**: the meeting scheduler
  (`spanish-school` repo), Life Bricks, the staff calendar and `uaispe`. All of
  them read `config` without a login. The scheduler saves each meeting as
  `bookings` (private) plus `booking_slots` (public, only the time), and the
  rules check the exact fields: add a field to its form and to
  `isValidBooking()` together.

## Shared systems

- **Pages load on demand.** Every page except Login and Dashboard is `React.lazy`
  in `App.jsx`; keep new ones that way (the first download went from 4 MB to
  0.8 MB). `StudentAvatar.jsx` is a light wrapper that loads
  `StudentAvatarArt.jsx`, because the avatar catalog alone is 1.4 MB.
- **Exam questions**: everything draws through `src/utils/examQuestions.js`
  (exam, retake, admin preview, and "Próximos exámenes", which prepares every
  exam's fixed set at once and never replaces a saved one). Always pass the
  circle's own `textbook`: every book has a "3.4", and without it an exam draws
  words from all of them.
- **New chest perks: `homework_extension` and `chancla`** (`perkKinds.js` has every
  perk's name and picture). An extension is `users.homeworkExtensions[course_taskId]`;
  `withExtensions()` moves `day_due` +1 before anything reads the homework, so any
  new page showing due dates must go through it. The teacher sees who used one in
  Registro de Alertas. La Chancla is thrown inside Comida con Cultura
  (`throwChancla`), beats everything on the board, underground or flying, and is
  never earned any other way. A chest can give several (`tokenQty`).
- **`scripts/mexico/add.js`** holds the México collection (art included) and those
  two perks. The database is shared with the live site, so the perks are saved
  with `active: false` plus `activeWithMerge: true` (Jan 1, 2027): off on the live site, on by themselves once it has this code. Run
  on Dec 23, 2026 with his OK, so México is already live.
- **Pasapalabra games**: La Silla Azul, Una de Cuatro, Palabras Cruzadas and El
  Rosco. Rules are pure functions in `pasapalabraGame.js`; the shared look, clue
  loading, saving and countdown are in `src/components/pasapalabra/`. Each game is
  hidden from students until its switch is on (Pasapalabra — Banco de Pistas →
  `config/pasapalabra`); the list of games is `pasapalabraAccess.js`. Comida con Cultura
  has a switch there too (on since Jan 1, 2027, so it opens when he merges; the live site's older copy of the game has no
  switch). The chest's Chancla opens with it too. In Una de Cuatro only the right answer is swapped
  after each question (`replaceAnswer`): the other three words must stay where they are.
- **Palabra misteriosa** (working title "Miércoles Misterioso"; Scott's brief, Dec 27, 2026, all four steps done): a
  weekly puzzle, the same for Spanish 2 and 4, whose answers' first letters spell a word. Made at `/admin-misterio`; students solve it at
  `/juegos/misterio` (newest open one) or `/juegos/misterio/{date}`; `/juegos/misterio/archivo` lists every open one. The El Recreo tile
  shows the dates, and nothing has to be opened by hand: a puzzle opens by its date. Its switch (with the Pasapalabra
  ones) is on since Jan 1, 2027, so it opens when he merges. **Points (his numbers, Jan 1, 2027): 4 per clue,
  2 once it has shown a letter, 20 for the word. Unlimited tries, and on purpose no bonus for being early** (it would make students pass the word
  around, and knowing it helps with clues that are hard for everybody). Each different wrong answer shows one more letter of that clue, from the second on: the first never
  shows, because those spell the word. Rules are pure functions in `utils/misterio.js`, saving in `misterioData.js`. A puzzle is `misterio_puzzles/{date it opens}` with its own copy of the clues, so the bank can change freely. Dates are
  Michigan's (`today()`, `opensAt()`), never class days. `config/misterio` holds the settings and the list of dates and can be read without
  a login: never a word or clue there. Students may only `get` a puzzle that is already open (a rule, by the server's clock), so never list
  that collection on a student page. Progress is `progress.misterio[date]`: which rows are solved, which showed a letter and how many there are, never what was typed, because classmates
  can read profiles. That mark also means "paid": `saveSolved()` gives `awardPoints()` a function instead of a number, which saves the points
  and the mark together, so nothing pays twice. Do the same in any new game that pays once. Never merge an empty map into a profile:
  Firestore replaces what was there. The word can be a phrase (REYES MAGOS): one row per
  letter, accepted with or without the space, and nothing on the page hints that it is two words (his call). The Dec 30, 2026 puzzle is Scott's own: keep it; Jan 6, 2027 is the first on a school day.
- **La Letra Colada** (working title "Lunes: La Letra Colada"; Scott's brief, Dec 27, 2026, all five steps done): a puzzle is
  one letter and five pairs where the second word is the first plus that letter (año / baño). `/admin-colada` (JSON import, pair
  check, queue), `/juegos/colada` (newest) and `/juegos/colada/{id}`, and `/juegos/colada/archivo`. Its words also go to
  `pasapalabra_clues` as `empieza` clues, chosen by the teacher (`checkBank`, on import or with "Al banco" on a saved puzzle), never the
  same answer with the same clue twice. "Buscar parejas" (`findPairs`) finds new pairs in that bank. Rules in `utils/colada.js`, saving in `coladaData.js`; dates, opening and hiding work like the mystery
  word's, and its code is reused. **The queue is just dates**: every save (`saveAll`) works them out again for the puzzles that haven't
  opened, from the list of opening days, so nothing has to run on the day. Open puzzles never move. `config/colada` is public: only ids
  and dates, never a letter. **Points (his numbers, doubled Jan 1, 2027): 4 per word, a hint makes the next word of that pair pay 2, 20 for finishing even with
  hints. A total can never go down.** Answers are exact here, unlike the mystery word: ANO is not AÑO, and no typo is forgiven. **At most one pair per puzzle may start with the new letter**
  (ala / pala): when most do, students stop reading the second clue (Scott, Dec 27, 2026). Its switch is
  on since Jan 1, 2027, so it opens when he merges. Progress is `progress.colada[id]`: words solved and hints
  used, where a hint is `true` until a word has paid for it and then `false`. What both weekly games share on a student's page is in
  `components/semanal/`. On the day a puzzle opens (by its date, `useTodaysPuzzle`), its picture replaces Señordle on the
  Dashboard's El Recreo card and it goes first in El Recreo.
- **Béisbol** (`/juegos/beisbol`, solo; Dec 24, 2026): no Phaser, just drawings moved by
  the browser. Rules are pure functions in `games/beisbol/rules.js`, questions in
  `games/sports/questions.js`, drawings in `art.jsx`, movement in `Field.jsx`. Pitches get harder by help
  given: sencillo reads Spanish, doble chooses it, triple reads a Spanish definition
  (`definiciones.nivel2[0]`), jonrón types it. The quicker a right answer, the slower the
  pitch; then the space bar (or ¡BATEA!) swings. **The odds are Scott's own** (`CHANCES`):
  right answer 60% well timed, 25% badly timed; wrong answer 1% (an error) or 0%; perfect
  timing only gives a chance at an extra base. On defense (`PITCHES`, `defend`) the student
  picks how hard a question to pitch, the four choices are the four bases, and a wrong answer
  puts the Ballena on first; harder pitches get more outs, and a right typed answer is never
  hit. Both teams play three real outs, every batter starts 1-1, and the Ballenas stop at
  five runs an inning. Chapters come from `vocab_master` up to the class's own day. The numbers
  were tuned by simulating thousands of games, so simulate again after changing them. Hidden until its switch is on; the scores
  live in `pasapalabra_scores`, so no rules change. Next, if asked: more teams, and a class
  version on the projector with the same rules.
- **Penales** (`/juegos/penales`, solo; Dec 24, 2026): a penalty shootout, five kicks
  each, against four teams that get harder. Scott's design: hold the arrows for one of nine
  places and press the space bar when the marker is in the green (too soon is weak, too late
  sails over); a slow answer makes the marker faster. To save, a clue in Spanish says where
  the kick goes. Skill decides, not dice: only the goalkeeper's guess is random. Rules are in
  `games/penales/rules.js`, tuned by simulation so that good hands without Spanish lose: keep
  the green small after a wrong answer, however hard the question. `useAim.js` also takes
  WASD, because many keyboards can't send two arrows and the space bar at once. Hidden until
  its switch is on. Questions, chapter picker and buttons are shared with Béisbol, in
  `games/sports/`.
- **La Ruleta, El Chasqui and Hotel Cien Puertas** (`/juegos/ruleta|chasqui|hotel`, `games/<name>/`; Dec 25, 2026),
  rebuilt from the old `imagenes` repo: wheel of fortune (alone, or teams on one screen, which saves nothing), por vs.
  para, and pretérito vs. imperfecto. El Chasqui's and the hotel's switches are on since Jan 1, 2027 (they open
  with the merge); La Ruleta's is off. Scores in `pasapalabra_scores`. The hotel also
  keeps which windows are lit there (`luces`, one digit per door, in the order of `pisos.js`: don't reorder it), and a
  window pays only once. Every sentence must allow just one answer, and every floor mixes both tenses.
- **La siesta del gato** (`/admin-ruido`, teacher only, for the projector; rebuilt Dec 26, 2026, Scott's spec): too much
  noise for too long wakes the cat, and that's a strike for the whole class, never for a student. Three strikes show the
  extra task he typed. Rules are pure functions in `utils/ruido.js`, tested with invented coughs, laughs and dropped books:
  test again after changing a number. The volume never leaves the browser; settings and strikes are in localStorage. Keep
  it dry and funny, for high school. Each strike also shows for ten seconds on that class's own screens
  (`ruido/GatoAviso.jsx`, on every page; `utils/gatoAviso.js`), from `config/gato_<section>`: `{ strikes, at }`. That record
  can be read without a login, so never put the extra task or anything typed in it. Students' pages listen to it only during their own class time
  (calendar + Horario de Clases), never show it in an exam, and never listen to anything that changes more often than a
  strike. The class in session is chosen by itself. To try it at any hour: preview a section on the Dashboard in a second tab.
  **It opens in "Solo medir"** (`ruido/Medir.jsx`; Scott, Dec 26, 2026): a couple of weeks of only listening, by activity (Trabajo,
  Hablar, Presento yo, Examen), with nothing for students, until there's enough to give each activity its own limit. That's the
  next step: replay the saved `levels` through `tick()` and choose limits that catch his `marks` and leave the "bien" stretches alone.
  Volume only, in `ruido_medidas` (shape in `utils/ruidoMedidas.js`). **Music** (he plays it a lot, same computer, external
  speakers): a button marks it. Measured time with music is a stretch of its own (`music: true`) and also keeps `clean`, the readings
  after the browser took away what the computer plays (`echoCancellation`). Whether that works in his room is unknown: compare `clean`
  with `levels` before trusting it. With strikes on, the cat hears the music alone for five seconds and `limitWithMusic()` raises the limit. The strikes are behind "Usar el gato con strikes", per browser. The meter's
  clock is a worker, so it keeps up in a hidden tab, and it ignores sounds under 200 Hz: changing that makes older measurements useless.
- **La Tele** (`/admin-tele`, teacher only, for the projector all class long; Dec 28, 2026, Scott's design): a smart-TV home screen.
  The day's activities are apps drawn like the home page's own cards (`tele/Arte.jsx`), the one in front pops out like on a Roku, and a
  tap opens it in a big window (`tele/Pantallas.jsx`; opening a later one moves the class on to it, one already done just opens). It finds the class, its day and its activities by
  itself, from the lesson plan's own data (`computeLessonPlanDay`) and `sectionQuizzes()`. **Only the start of class runs on a clock, on
  purpose**: Prueba comes to the front at the section's `quizStartTime` and lasts its own `timeLimitSeconds`, then Calentamiento, Repaso
  and Curiosidad get 10 minutes each; the rest wait for him, because how long they take changes every day.
  That clock is never shown, except the countdown to the exam (his call). Logic is pure functions of a
  clock `t` in `utils/tele.js`, so looking at another class or day just moves that clock. His changes are saved per course and día in
  `lesson_plan_notes.tele`; what he did last (`laTele`) stays in that browser. **Repaso** (`utils/teleErrores.js`) adds up what that
  section got wrong in the day's own work. It comes right after the calentamiento (his call); opened again later it also has the práctica's mistakes. Never a name, only mistakes two or more students made, and something typed only when three
  typed the same. Exam mistakes stay out, because the other section may not have taken it yet. The photos are
  Scott's own picks, some from photo agencies, so they are never put in the repo or in Storage: each is in
  `lesson_plan_notes/tele_foto_<id>`, which only he can read, and `tele_fotos.list` has their names and countries (`utils/telePlaces.js`); he adds more in Plan.
  The one on screen is of the destacado's country (its `location`), when there is one.
  The destacado isn't a task (his call): it's a postcard beside the row and never takes a turn (`isAside`).
- **Themes with a scene, and themes on La Tele** (Scott's ask, Jan 1, 2027): every theme but `classic` has one. `styles.scene`
  names one in `components/temas/escenas.js`, downloaded only on its days: `Cielo` (behind the page), `Banda` (the strip under the header, each
  with its own little thing to play with), the header's look and what hangs along the top (`Guirnalda.jsx`, also on La Tele). It replaces the
  floating particles (`copos.js` has the scene's own; `conImagen: true` keeps a picture Scott uploaded), the hero banner and `bgTexture`, which stay on
  the theme for older code. A strip of things to tap is usually just `Tarjetas` with a list. Shared pieces are in
  `piezas.jsx`; only the sides of a `Cielo` show, so draw what matters near the edges. Nothing in them is saved or
  gives points. **Don't write that week's mystery word** (Carnaval, Las Fallas, Puebla, Verano...) in a scene or in `tele`; that's also why there
  is no Reyes theme on Jan 6, 2027. Fireworks are `fuegos({...})`, confetti and petals `confeti({...})`. La Tele takes the theme of the date on
  screen (`tele/Tema.jsx`): any theme's particles float before and after class, and an optional `tele` field adds `saludo`, `despedida`,
  `dichos` and `marca` (twelve of them instead of the bar). During class it stays calm, and in an exam nothing moves. Try any theme on any day
  with `?previewThemeId=<id>`. Dates move each year (Carnaval and Semana Santa follow Easter). The database is shared, so a theme also shows on
  live. The themes as they were before are in `lesson_plan_notes/respaldo_temas_2027_01` and `_01b`.
  **Leones de Detroit** (`leones`, Jan 15 to 31, 2027, for the playoffs): if they lose, its end date moves up to that day. Our own lion and helmet, never the
  team's logo. Snow day, Super Bowl and Juegos Olímpicos have no dates on purpose: type them when needed. Calma has only a still sky.
  `classic`'s card and header colors are deep on purpose (Jan 1, 2027), so white text on them can be read; the older, brighter
  ones are in `lesson_plan_notes/respaldo_tema_classic_2027_01`.
- **Quién necesita ayuda** (`/admin-ayuda`, logic in `classHelp.js`): last 30 days
  per section, counted on that section's own A/B class days. Words come from
  `users.missedWords` (written by `WorkoutEngine` at the end of a workout, no part
  in the score), exam answers and calentamiento errors. It counts students, not
  mistakes.
- **Public Schoology parent page, Dec 2026.** Scott wanted one page,
  embeddable per-course directly inside Schoology (where parents already
  live), summarizing what happened in class — no login, nothing fancy.
  This required a real architectural change first: **`App.jsx` used to
  gate the ENTIRE app behind `if (!user) return <Login/>`, evaluated
  BEFORE `BrowserRouter` even mounted** — there was no way for any route
  to be unauthenticated at all. Fixed by moving that whole gated render
  (the giant existing `<Routes>` tree, `ThemeProvider`,
  `ReassessmentLockGuard`, the guest-session banner — everything) into a
  new `AuthenticatedApp({ loading, user, role })` component, and giving
  `App()` itself a tiny top-level `<Routes>` with exactly two entries: the
  new public page, and `<Route path="/*" element={<AuthenticatedApp .../>} />`
  for literally everything else. **Every existing route's behavior is
  unchanged** — React Router v6 resolves an absolute (leading-`/`) path
  against the FULL current URL regardless of nesting depth (only a
  relative path gets prefixed by its parent's matched segment), and every
  route in `AuthenticatedApp`'s own `<Routes>` was already written with
  absolute paths, so nesting it under the wildcard `/*` changed nothing
  about how any of them match. Verified via `eslint`+`vite build` (both
  clean) and a careful manual read-through of the restructured file — a
  real logged-in-vs-logged-out browser click-through could NOT be done
  this round, since this sandbox has neither real Firebase credentials
  nor network access to Google's APIs (confirmed via a real attempt: a
  `Firebase: Error (auth/invalid-api-key)` crash before anything could
  even render) — worth a real manual check in an environment with live
  credentials before trusting this blind.
  - **The new route**: `/plan-publico/:course` (`src/student/PublicPlanPage.jsx`,
    `course` is `'s2'`|`'s4'`), one URL per course to embed in each
    Schoology course separately. Shows today's día first, then earlier
    days going backward, 5 at a time, with a "See more" button revealing 5
    more (bounded at día 1) — pure client-side reveal over data already in
    memory, not a new Firestore read per click (see below for why that's
    fine here). Section headers are translated to English
    (`SECTION_LABELS_EN`: Warm-up, Fun Fact, Grammar/Structures,
    Activities, Today's Highlight, Announcements, Homework, Assessment);
    the actual content inside each section stays in Spanish, per Scott's
    own instruction. Deliberately plain styling — no theme system, no
    particles/fonts/accent colors, just slate/white Tailwind defaults,
    since this is meant to look like a simple announcement page, not the
    themed student site.
  - **A real security tradeoff, confirmed with Scott before touching
    `firestore.rules`**: every collection the public page reads was,
    before this, gated by the rules file's catch-all
    (`allow read: if isLoggedIn();`). Firestore security rules can't scope
    a collection's read access to "only documents from the last few
    days" — there's no per-document date check practical here — so making
    these collections readable by the public page necessarily means the
    ENTIRE collection becomes directly queryable by anyone with the
    site's Firebase config (itself unavoidably public in any Firebase web
    app's JS bundle) via the Firestore SDK directly, not just through
    whatever the page's own UI chooses to display. Confirmed this
    tradeoff explicitly before making the change, since none of this
    content is student-private (it's class material normally
    said/projected out loud anyway) — new `allow read: if true;` blocks
    added to `firestore.rules` for exactly: `musica`, `curiosidades`,
    `destacado_diario`, `calentamientos`, `videos`, `conversaciones`,
    `culture`, `lecturas`, `anuncios`, `curriculum_tracks`. **Deliberately
    NOT extended to `practice_cards`, `dailyVocabWarmups`,
    `sentence_sets`, `audio_clips`, or any `juego_*` game collection** —
    those hold real question-and-answer content (and today's game-word
    answers) nobody was asked about exposing, so the public page simply
    has no Práctica/Oraciones/Audio section at all; it isn't fetched.
  - **`src/utils/publicPlanData.js`** — deliberately NOT a reuse of
    `useLessonPlanData.js`'s `useRawLessonPlanData` (the admin Lesson Plan
    page's data source), specifically because that hook ALSO fetches the
    collections just above that were intentionally excluded. A fresh,
    narrower `fetchPublicPlanRaw()` fetches only the approved collections
    in one batch (same shared Firestore cache, `getCachedCollection`/
    `getCachedDoc`/`getCachedBucketedCollection`), and a pure
    `computePublicPlanDay(raw, course, day)` mirrors
    `computeLessonPlanDay`'s per-día filtering logic but trims every
    section's OUTPUT to what's safe for an anonymous reader — titles,
    counts, and labels only, never a question's prompt/answer, never
    `curiosidades.teacher_notes` (explicitly teacher-only; `student_note`
    is the field meant for this), never a calentamiento's actual word
    list (just a count). **On "keeping Firestore reads low"**: because
    `fetchPublicPlanRaw()` (like the admin hook it mirrors) fetches each
    collection ONCE regardless of how many days get displayed or how many
    times "See more" is clicked, the real per-visitor read cost is already
    flat — one read of each of the ~9 approved collections per page load,
    not a read-per-day. "See more" revealing additional days is client-side
    filtering over data already in memory, never a second Firestore round
    trip — this satisfies the spirit of "keep reads low" even though it
    isn't literally server-side date-range pagination.

- **Comida con Cultura (named Comida contra Cultura until Dec 23, 2026; files,
  route and saved fields keep the old name) — tower-defense prototype, Dec 2026.** El
  Recreo's first Phaser-based game (see `docs/comida-contra-cultura.md`
  for the full brainstorm/premise — food defends culture against Latin
  American folklore monsters, per-country levels, hybrid points+chest
  unlocks). This round built ONLY the first-step mechanics prototype
  Scott asked for: one lane, placeholder shapes, no art, no Firestore
  content yet. `src/games/comidaContraCultura/MainScene.js` is a plain
  Phaser 3 arcade-physics scene — a static square (the taco) auto-fires a
  projectile every 800ms whenever a monster is on the lane, a circle (the
  Chupacabras) spawns every 2.5s from the right edge and walks left,
  losing HP per hit and dying at 0; the run ends (tap-to-restart) the
  moment a monster reaches the taco. `src/student/ComidaContraCultura.jsx`
  is a thin React wrapper — it only mounts `new Phaser.Game({...})` into a
  ref'd div on mount and calls `game.destroy(true)` on unmount; Phaser
  owns the canvas and its own render loop entirely from there, React never
  re-renders into it. Routed at `/recreo/comida-cultura`, tiled in
  `RecreoHub.jsx` (emoji 🌮 fallback, "Prototipo" badge, same pattern as
  every other game tile there).
  **The `phaser` npm dependency is lazy-loaded, not a plain static
  import** — `App.jsx`'s route wraps `React.lazy(() =>
  import('./student/ComidaContraCultura'))` in a `<Suspense>`, because
  Phaser alone adds roughly 1.2MB (minified) to whatever chunk imports it;
  without the lazy split, every single visitor to the ENTIRE SITE would
  download that extra megabyte on every page load, for a game most of
  them never open. Confirmed via a real before/after `vite build`: the
  main bundle went from ~3.97MB back down to its original size once this
  was lazy, with Phaser living in its own separate `ComidaContraCultura-*.js`
  chunk fetched only on navigating to that route. **If a future game/
  feature pulls in another sizeable third-party library, check the build
  output size before and after — this is the pattern to reach for if it
  grows the main bundle meaningfully, not just for Phaser specifically.**
  **Explicitly NOT built this round** (all still open, per the brainstorm
  doc): sprite art/animation (still bare colored shapes), per-country
  levels, the food roster beyond "one taco," the points-unlock-a-country
  mechanic, and chest-droppable rare foods. This is deliberately just
  "does the core shoot/take-damage loop feel right," nothing past that.
  **Fixed landmine, Dec 20: monsters and projectiles never actually
  moved.** Both `spawnMonster()` and `fireProjectile()` called
  `body.setVelocityX(...)` BEFORE adding the object to its Arcade Physics
  Group (`this.monsters.add(monster)`/`this.projectiles.add(projectile)`)
  — `Group.add()` resets a body's velocity back to 0 as part of hooking
  the child in, so the velocity set beforehand was silently wiped
  immediately after. Every monster froze at its off-screen spawn point
  forever, and every projectile froze right next to the taco, stacking
  invisibly on top of each other — reported as "I just see one small
  circle next to the taco, nothing moves, no enemy ever shows up."
  Verified by running the actual scene code in a real headless browser
  (this sandbox can't log into the live site or the Netlify-protected
  preview deploy, so a standalone Phaser test harness was built instead,
  outside the app) — confirmed `monster.body.velocity.x` read back as 0
  right after `group.add()` before the fix, and persisted + animated
  correctly after. Fix: add to the group FIRST, then call
  `setVelocityX(...)` — same ordering in both functions now.
  **Added, Dec 20: escalating waves.** The fixed-difficulty monster (30
  HP, spawning every 2.5s) made the taco trivially out-damage it forever
  with no real challenge — reported as "too easy... just defeating the
  chupacabras on repeat." A wave timer (`WAVE_DURATION_MS = 20000`) ramps
  monster HP, monster speed, and spawn interval every 20s, each capped
  (`MAX_MONSTER_HP`/`MAX_MONSTER_SPEED`/`MIN_SPAWN_INTERVAL_MS`) so it
  settles into a tough-but-survivable ceiling rather than escalating
  without bound — eventually multiple monsters queue up faster than the
  taco can kill them, giving the run a real end state. A brief "¡Oleada
  N!" banner (a tween fading out, no art) announces each step up; the
  game-over screen now also shows which wave the run reached.
  **Deliberately kept as hardcoded constants in `MainScene.js`, not a
  Firestore-backed config + admin editor** — confirmed with Scott: the
  real shape of "a wave" (which fields matter, whether a future
  per-country level wants its own curve) isn't settled enough yet to be
  worth externalizing; revisit once per-country levels are actually being
  built, since that's when each one most plausibly wants its own tuned
  curve.
  **Added, Dec 20: start button + Pesos currency loop (first slice of a
  larger brainstorm).** Scott's full ask was much bigger — a start button,
  an eventual pre-battle food-picker (moot right now, only the taco
  exists), a "Pesos" currency mirroring Plants vs. Zombies' sun (Abuela
  periodically throwing pesos onto the field as collectibles), a shop/menu
  of plantable foods priced in pesos with a per-plant currency-spawn-rate
  knob, and a "piggy bank" plant that passively generates extra pesos
  (mirroring PvZ's sunflower). Given the scope jump, asked Scott to pick a
  build order via `AskUserQuestion` rather than guessing — he chose
  **"Currency loop first"**: ship the start button + Pesos collectible
  loop with the taco staying exactly as-is (always present, free,
  auto-firing, nothing bought/placed yet), and hold the actual shop/
  placement rework for a later round. Built this round: `create()` no
  longer starts `spawnTimer`/`fireTimer`/`waveTimer` directly — it instead
  renders a start overlay (title, subtitle, "▶ Comenzar Batalla" button)
  via `createStartOverlay()`; nothing spawns, fires, or drops a peso until
  that button is clicked, which destroys the overlay and calls
  `startBattle()` (now the thing that creates those three timers, plus two
  new ones). `this.piggyBank` is a static pink square fixture at
  `TACO_X + 70` (no physics body — purely a peso source for now, not yet
  bought/placed) and a static "👵 Abuela" text label sits at `ABUELA_X`
  (650) — both are permanent fixtures this round, since there's no shop to
  buy them from yet. `this.abuelaTimer` (every `ABUELA_DROP_INTERVAL_MS`,
  7000) and `this.piggyBankTimer` (every `PIGGY_BANK_INTERVAL_MS`, 9000)
  each call a shared `spawnPeso(x)` — a tweened, interactive gold coin
  that bounces in from above, pays `PESO_VALUE` (10) into `this.pesos` on
  tap (tracked via a `collected` flag so a double-tap can't double-pay),
  shows a floating "+10" popup, and despawns via a `PESO_LIFETIME_MS`
  (6000) delayed call if never collected. A `this.pesosText` HUD line
  ("💰 Pesos: N") sits under the existing Derrotados/Oleada lines;
  `endGame()` now also tears down both new timers and shows a final
  "💰 Pesos reunidos: N" line. Verified the same way as the physics fix and
  wave escalation above (a standalone Playwright harness, since neither the
  real app — no Firebase credentials here — nor the Netlify preview — its
  branch-deploy visitor-access login wall can't be reached from this
  sandbox — can be driven directly): confirmed zero gameplay timers exist
  before the start click, all five timers exist right after, pesos stay at
  0 until a coin is actually tapped, and tapping the piggy bank's coin then
  Abuela's coin correctly compounds to 20. **Explicitly NOT built this
  round, per the chosen build order**: the shop/menu UI, any real cost to
  place a food, reworking the taco or piggy bank into something bought and
  placed rather than a free fixture, and the pre-battle food-picker screen
  — all still open, pick up once this slice is confirmed working on the
  Netlify preview.
  **Corrected, Dec 20, same day: the economy generator is the elote
  (corn), not a piggy bank.** Scott remembered the original brainstorm
  correctly on reflection — corn is a big enough part of the economy
  that it made sense as the sunflower-equivalent, not an alcancía. Renamed
  `this.piggyBank`/`PIGGY_BANK_X`/`PIGGY_BANK_INTERVAL_MS`/
  `piggyBankTimer` to their `elote`/`ELOTE_X`/`ELOTE_GROW_INTERVAL_MS`/
  `eloteTimer` equivalents, recolored the fixture from pink to a
  corn-yellow (`0xeab308`), and added a "🌽 Elote" text label above it
  (matching the "👵 Abuela" label's own treatment — previously only
  Abuela had one). Also fixed the peso animation direction per Scott's
  note that it read wrong: a peso was always tweening in from above and
  settling downward (`Bounce.Out`), which fit Abuela (she's tossing it
  in) but not a plant that should visibly grow its currency upward.
  `spawnPeso(x, { rising })` now takes an options object — `rising: true`
  (used only by the elote's timer callback) starts the coin near the
  plant's own position and tweens it upward with `Sine.Out`; the default
  (`rising: false`, still what Abuela's callback uses) keeps the original
  fall-from-above/`Bounce.Out` behavior unchanged. The "+10" collection
  popup, previously hardcoded to spawn at the falling coin's start
  position, now reads the coin's actual position at collection time
  (captured just before `destroy()`, since reading `.y` after destroying
  a Phaser game object is unsafe) so it lands in the right place for a
  risen coin too. Verified via the same standalone Playwright harness —
  confirmed both timers exist after start, sampled the elote's coin
  settling at `LANE_Y - 70` (above the plant, net upward motion from its
  `LANE_Y + 4` start) versus Abuela's at `LANE_Y - 40` (net downward
  motion from its `LANE_Y - 90` start), and confirmed the risen coin is
  still tappable and still pays into `pesos` correctly. Lint and
  `vite build` both clean.
  **Added, Dec 20, same day: a first real planting/shop system.** Scott's
  next ask was "find a way to start planting additional plants" — too
  open-ended to just guess at (does this need a real multi-lane grid?
  what's actually plantable with only two foods existing?), so asked via
  `AskUserQuestion` before building: he confirmed **both tacos and elotes
  should be plantable**, and the layout **stays a single lane** with a
  few fixed slots added to it, not a bigger multi-lane rework. Built:
  `SLOT_XS` (originally `[220, 290, 360, 430, 500]`, five fixed positions —
  see below for the same-day change to nine), positions along the
  lane past the original free taco/elote. `createPlantSlots()` (called
  from `startBattle()`, not `create()`, so nothing is tappable underneath
  the start overlay) renders each as a hollow outlined square with a "+"
  — `setInteractive()` + `pointerdown` opens `openPlantMenu(slot)`, which
  shows two small buttons above it ("🌮 $`TACO_COST`" / "🌽 $`ELOTE_COST`",
  50/75 — a first guess, not tuned with Scott yet). Only one menu is ever
  open at a time (`this.activePlantMenu`, cleared by `closePlantMenu()`
  whenever a different slot opens, a purchase commits, or the game ends).
  `tryPlant(slot, kind, cost)` either deducts the cost and calls
  `plantTaco(x)`/`plantElote(x)` (each a straight copy of the free
  fixture's own setup — a new rectangle + its own independent timer,
  pushed onto a new `this.extraTimers` array so `endGame()` can tear them
  all down) — or, if `this.pesos < cost`, calls `flashInsufficientFunds(x)`
  (a brief fading "¡No alcanza!" text) and leaves the slot empty to retry.
  `fireProjectile(x = TACO_X)` picked up an `x` parameter so a planted
  taco's own timer can fire from its own position without touching the
  original free taco's unchanged call site. Verified via the same
  Playwright harness: confirmed slots don't exist before start, exist
  (5, at the right x's) right after, tapping an empty slot opens a
  4-item menu, attempting to buy with 0 pesos correctly flashes and
  deducts nothing, and — after granting pesos directly in the test for
  determinism rather than waiting out real coin timers — both a taco
  purchase (100→50 pesos, 1 extra timer) and an elote purchase in a
  second slot (50→0, blocked for real since 50 < 75, then re-verified
  with 200 pesos: 200→75 after both, 2 extra timers) worked exactly as
  designed; a screenshot confirmed both planted fixtures render
  correctly alongside the original free ones and the remaining empty
  slots. **Explicitly NOT built this round**: any food beyond the
  existing two (so the "shop" is really just "more of what you already
  have" for now), the pre-battle food-picker (still moot without a
  third food), per-slot cost scaling, and any cap on how many of each
  type can be planted. Lint and `vite build` both clean.
  **Added, Dec 20, same day: 9 slots per row (Scott's correction mid-build,
  itself corrected again right after) and plants fight back.** Scott's
  follow-up in the same turn: "9 slots per row" (still one row/lane for
  now — "per row" just acknowledges a future multi-row possibility, not
  something built) — `SLOT_XS` first became `[210, 275, 340, 405, 470,
  535, 600, 665, 730]` (9 entries, spacing tightened from 70 to 65 to fit
  the 800px-wide canvas without the last slot clipping off the right
  edge). **Corrected again right after**: "we're already starting with
  2, so there's showing me 7 after that... those should take up 2 of the
  9 slots" — the free taco and free elote aren't extra fixtures bolted on
  top of 9 purchasable slots, they're the first 2 of 9 total lane
  positions. New `LANE_SPACING` (65) constant ties the whole lane
  together on one grid: `ELOTE_X = TACO_X + LANE_SPACING` (145, was
  `TACO_X + 70`) and `SLOT_XS` shrank to 7 entries continuing the same
  grid, `[210, 275, 340, 405, 470, 535, 600]` — taco (80) → elote (145) →
  7 empty slots, all 65px apart, 9 positions total. Verified via the same
  Playwright harness: confirmed `taco.x === 80`, `elote.x === 145`, and
  `plantSlots` is exactly those 7 x's; a screenshot confirmed the visual
  layout reads as one continuous row. Lint and `vite build` both clean.
  Separately, Scott asked for "the
  chupacabra [to] destroy the plants along the way before it actually
  gets to Abuela's house" — read directly from that wording (no
  `AskUserQuestion` this time, since the phrasing itself settled the
  design) as a two-tier system: PLANTED defenses (the `SLOT_XS` items)
  are destructible speed bumps; the original free taco/elote, and the
  existing `MONSTER_REACH_X` "a monster reaches the taco = game over"
  loss condition, stay completely untouched and permanent. New constants
  `PLANT_MAX_HP` (30), `PLANT_ATTACK_DAMAGE` (10),
  `PLANT_ATTACK_INTERVAL_MS` (700 — roughly 3 hits to destroy a planted
  item), `PLANT_CONTACT_MARGIN` (45, the same margin `MONSTER_REACH_X`
  uses for the taco) — a first guess, not tuned/confirmed with Scott,
  same "hardcoded until the shape settles" posture as every other
  economy/difficulty constant on this page. `this.plants` (new array,
  reset in `create()`) is what a monster can actually stop and eat —
  `plantTaco(slot)`/`plantElote(slot)` (reworked to take the `slot`
  object, not just its `x`, so a destroyed plant can find its own slot
  again) each push `{x, hp: PLANT_MAX_HP, rect, label, productionTimer,
  slot}`. A new `buildSlotPlaceholder(slot)` helper (factored out of
  `createPlantSlots()`) draws one slot's empty "+" square — reused by
  the new `destroyPlant(plant)` to reopen a slot once its plant is eaten
  (removes the fixture/label/income timer, drops it from `this.plants`,
  no refund — same as PvZ never refunding an eaten plant). Combat itself
  lives in `update(time, delta)`, run every frame: a monster with no
  `attackingPlant` checks whether it's now within `PLANT_CONTACT_MARGIN`
  of a live plant at or ahead of its own x (closest one wins if somehow
  more than one qualifies) and, if so, stops (`setVelocityX(0)`) and
  starts attacking; one already attacking ticks `monster.attackCooldown`
  down by `delta` (plain per-monster number decremented in the update
  loop, not a Phaser `TimerEvent` — avoids any per-monster-pair timer
  object to create/track/clean up) and, each time it hits 0, deals
  `PLANT_ATTACK_DAMAGE` and resets the cooldown; at 0 HP the plant is
  destroyed and the monster resumes walking at `monster.speed` (now
  stored ON the monster at spawn time, read back here rather than
  re-asking `currentMonsterSpeed()`, so a monster resuming after a fight
  always gets back ITS OWN spawn-time speed even if a later wave has
  since escalated the speed newly-spawned monsters get). The loss check
  (`monster.x <= MONSTER_REACH_X`) only ever runs for a monster with no
  `attackingPlant`, so it's structurally unaffected by any of this —
  a monster can only ever reach it after clearing every planted defense
  in its path. Verified via a new Playwright harness: teleported a
  (projectile-immune, to isolate the mechanic from the already-verified
  shooting mechanic) test monster next to a freshly-planted taco,
  confirmed it stopped (velocity 0) and `attackingPlant` was set;
  waited ~2.5s (3× `PLANT_ATTACK_INTERVAL_MS`) and confirmed the plant
  was destroyed, the monster resumed walking at its own stored speed,
  and the slot's placeholder/plus-sign were restored and re-clickable;
  separately confirmed a clear-path monster still correctly triggers
  `endGame()` at the original, permanent taco. Lint and `vite build`
  both clean.
  **Added, Dec 20, same day: a starting peso cushion, Abuela throws from
  her own house, and staged monster damage.** Three more of Scott's asks
  from the same conversation. (1) New `STARTING_PESOS` (50) constant —
  `startBattle()` now sets `this.pesos = STARTING_PESOS` (and updates the
  HUD text) the instant the battle starts, so there's something to plant
  immediately rather than waiting out the first real Abuela/elote drop —
  Scott's own framing: "we should start with the 50 pesos for free, and
  then we can plant whatever we need to." (2) Abuela's peso throw — read
  his own framing directly ("we are protecting her house... Abuela
  [should be] flinging them from the far left side of the game board,
  and they might land...all over...the main part of the game board,"
  the same unpredictable landing PvZ's own falling sun has) as: her peso
  should travel in from her own position at the far left rather than
  always dropping from directly above one fixed spot. `ABUELA_X` (650)
  became `ABUELA_HOUSE_X` (46, her own position, label moved there too,
  left-aligned via `setOrigin(0, 0.5)` so it doesn't clip the canvas
  edge) plus `ABUELA_TOSS_LANDING_MIN_X`/`MAX_X` (170/740). `spawnPeso`
  grew a `startX` option (defaults to the landing `x`, so the elote's own
  rising coin is completely unaffected — no horizontal travel at all) —
  Abuela's own timer now calls `spawnPeso(Phaser.Math.Between(MIN_X,
  MAX_X), { startX: ABUELA_HOUSE_X })`, and the coin's existing fall
  tween (`Bounce.Out`) grew an `x` target alongside its `y` one, so it
  now travels horizontally AND falls at the same time. (3) Staged
  monster damage, PvZ-zombie-style ("their arm falls off, then the
  other... stronger ones lose a cone first... we need to have that with
  these two. So right now we can practice it with the circle") — read as
  "there's only one enemy type to actually try this on right now, so
  build the concept on it" (the 2nd "stronger, cone-head" enemy type is
  explicitly future work, logged under "Planned ideas" below). The
  monster switched from a plain `this.add.circle(...)` to
  `this.add.graphics()` with an EXPLICIT Arcade circle body
  (`monster.body.setCircle(MONSTER_RADIUS, -MONSTER_RADIUS,
  -MONSTER_RADIUS)`, set once at spawn and never touched again — Graphics
  objects have no inherent bounding box the way a Shape/Sprite does, so
  without this the body would default to 0×0 and every hit/contact check
  would silently stop working) — collision/contact distance stay fixed
  throughout the fight regardless of which damage stage is showing, only
  the VISUAL changes. New `drawMonsterDamage(monster)` redraws a pie
  slice (`beginPath()`/`moveTo(0,0)`/`arc(...)`/`closePath()`/
  `fillPath()`) sized off `MONSTER_DAMAGE_STAGES` (an ordered array of
  `{minFraction, arcDegrees, color}` — full circle/red above ~2/3 of the
  monster's own max HP, a half circle/darker red between ~1/3 and ~2/3, a
  small sliver/near-black red below that), keyed off FRACTION of the
  monster's own `maxHp` (captured at spawn) rather than a fixed hit
  count, since HP itself scales up with later waves — "roughly a third
  of my health gone" looks the same at any wave. Uses `>=`, not `>`, at
  each threshold — a base-wave 3-hit-kill monster's HP lands EXACTLY on
  the 2/3 and 1/3 boundaries after its 1st/2nd hits (10 damage out of 30
  HP, even thirds), and `>=` is what keeps that first hit still reading
  as "full," matching Scott's own description ("after it gets hit twice,
  it turns into a half circle") instead of flipping a hit early on the
  tie. Called once at spawn (full circle) and again from `handleHit()`
  every time a hit doesn't kill it. Verified via a standalone Playwright
  harness: confirmed the starting-pesos value, confirmed Abuela's coin
  lands at a different random x on different runs (not a fixed 650) and
  that it travels from the far left, and — holding a test monster still
  so only hit-count mattered, since the earlier plant-combat test run
  had already shown a moving, unblocked monster can reach the taco and
  end the game before scripted hits land — confirmed it stays a full
  circle after 1 hit, becomes a visibly half circle (screenshot
  confirmed) after 2, and dies on hit 3 exactly as before; also
  reconfirmed the existing overlap/shooting mechanic and the
  plant-combat mechanic above both still work against the new Graphics-
  based monster object. Lint and `vite build` both clean.
  **Added, Dec 20, same day: an actual way to WIN a level.** He'd asked
  for an end to the level with no signal on the mechanism (survive N
  waves? a kill-count target? a time limit?), so this was put to him
  directly via `AskUserQuestion` rather than guessed — he chose **a
  kill-count target**. New `KILL_TARGET` (50, a first guess, not tuned
  with Scott — same "hardcoded until the shape settles" posture as every
  other economy/difficulty constant on this page). `handleHit()`'s kill
  branch now checks `this.killCount >= KILL_TARGET` and calls a new
  `winGame()`. Both endings (`endGame()`/`winGame()`) now share one
  `stopGameplay()` helper (the timer-teardown/`closePlantMenu()`/
  `physics.pause()` block that used to live only in `endGame()`) —
  `stopGameplay()` returns `false` and does nothing if `this.gameOver`
  is already `true`, so whichever outcome reaches it FIRST is the one
  that actually shows an overlay, guarding the edge case where a kill
  crossing `KILL_TARGET` and a monster reaching the taco could otherwise
  land in the same tick. `winGame()` mirrors `endGame()`'s layout exactly
  (same kill/wave/pesos stats, same tap-to-restart) with its own copy
  reading "¡Ganaste! Protegiste la casa de Abuela." in green rather than
  the defeat message in white/red. Verified via a standalone Playwright
  harness: forced `killCount` to 49 and let a single real kill (through
  the actual `handleHit()` overlap path, not a direct `winGame()` call)
  push it to 50, confirmed the victory overlay renders and every
  gameplay timer is actually gone afterward (no further monster spawns
  observed over several seconds); separately reconfirmed a clear-path
  monster still independently triggers the unrelated DEFEAT ending. Lint
  and `vite build` both clean.
  **Added, Dec 20, same day: the free taco/elote are gone — true empty
  start.** Scott's correction: "I shouldn't have any plants to start the
  game - 9 empty slots, but I have 50 pesos and Abuela will toss some
  coin but I start with 0 foods planted." Up to this point `create()`
  had always spawned a free, permanent, indestructible taco at
  `LANE_START_X` (renamed from `TACO_X` — it's now purely a positional
  anchor, not tied to any actual rendered fixture) and a free elote one
  `LANE_SPACING` over, with only the remaining 7 of the 9 lane positions
  ever purchasable. Both fixtures, and their own always-on
  `fireTimer`/`eloteTimer` (the free taco auto-firing, the free elote
  auto-growing pesos, both independent of anything the player actually
  planted), are removed entirely from `create()`/`startBattle()`/
  `stopGameplay()`. `SLOT_XS` is now `Array.from({length: 9}, (_, i) =>
  LANE_START_X + i * LANE_SPACING)` — ALL 9 positions, not 2 fixtures +
  7 slots — so `createPlantSlots()` (unchanged code, just a longer input
  array) renders 9 empty "+" placeholders the instant the battle starts,
  nothing pre-planted anywhere. **The loss condition needed zero code
  changes** — `MONSTER_REACH_X` was always just "how close an
  unobstructed monster gets to a fixed x," independent of whether a
  fixture actually sat there; a monster that finds slot 1 (at
  `LANE_START_X`) empty now just walks through it like any other
  unoccupied slot, same as it already did for slots 2-9, rather than
  being stopped by a now-nonexistent permanent fixture. `fireProjectile`
  lost its `x = TACO_X` default (dead code now — every call site passes
  a planted item's own `slot.x` explicitly; there's no free/default taco
  position left to fall back to). The already-built starting 50 pesos is
  what keeps this playable rather than a true cold start — enough to
  plant one taco (or most of an elote) the instant the battle begins.
  Verified via a standalone Playwright harness: confirmed all 9 slots
  exist and are empty right after start (`plants.length === 0`, no
  `this.taco`/`this.elote` at all, `pesos === 50`), confirmed an
  unblocked monster still correctly triggers `endGame()` when NOTHING is
  planted anywhere (not even slot 1), and confirmed planting a taco into
  slot 1 (the former free-taco position) works identically to any other
  slot — it fires on its own timer, and a monster correctly stops there
  (`attackingPlant` set, velocity 0) instead of walking through. Lint and
  `vite build` both clean.
  **Added, Dec 20, same day: scripted level pacing + a "clear the field"
  win condition, replacing the old endless-escalation + flat-kill-count
  design entirely.** Scott's feedback: the level was technically winnable
  but didn't feel like a real level, just an endless clock that got
  faster forever — his own framing for what it should be instead: "it's
  not normally like just a steady stream and things get faster and stay
  that way. It's usually the wave... a very slow start... one at a
  time... just keeps building... 2 at a time, then 3... the wave comes...
  maybe 15 at a time... typically 2 waves, in the middle and at the end...
  in between it's just a steady stream... once the field is cleared, you
  pass the level." He explicitly said the old 50-kill number itself never
  mattered — only the pacing model did. The old `advanceWave()` (a
  repeating 20-second timer escalating spawn rate/HP/speed forever) and
  `KILL_TARGET = 50` are both gone, replaced by a new `LEVEL_SCHEDULE`
  constant: an ordered array of stages, each `'steady'` (a fixed spawn
  interval — used for the slow start, the calm stretch between the two
  waves, AND the waves themselves, since a wave is just a steady stage
  with a short interval and a big count) or `'build'` (used once, linearly
  ramping the interval down across its own count, for the "it keeps
  building" stretch toward the first wave — Scott's wording implied only
  ONE ramp-up period, not a second one between the waves). Current
  schedule: 5 monsters trickling in slowly, then 8 more ramping from a 3s
  to a 1.2s interval, then a 10-monster "¡Oleada 1!" wave at 350ms apart,
  then a 10-monster calm stretch back at a slower steady pace, then a
  15-monster "¡Oleada Final!" wave at 280ms apart. Monster HP/speed still
  scale off `this.wave` (unchanged formulas), but that tier now only
  steps up twice — right as each of the two LABELED stages begins — not
  on a repeating clock; a separate `this.bigWaveNumber` (also only bumped
  at the two labeled stages) drives the player-facing "¡Oleada N!" banner/
  HUD text, kept deliberately distinct from the internal difficulty tier.
  A single repeating `this.time.addEvent({loop:true, delay})` spawn timer
  can't represent a continuously-ramping `'build'` stage's per-spawn-
  varying delay, so spawning is now a self-rescheduling chain of one-shot
  `this.time.delayedCall()` calls (`scheduleNextSpawn()`), each spawn
  re-invoking the next one with whatever delay the CURRENT stage calls
  for at that moment. **Win condition, replacing the flat kill-count**:
  the level is won once every stage's monsters have been spawned AND the
  battlefield is actually empty (`checkLevelCleared()`) — matching "once
  the field is cleared, you pass the level" directly rather than any
  fixed kill total. Checked both after every kill in `handleHit()` (the
  normal case) and once more right when the schedule itself runs dry
  (`scheduleNextSpawn()`'s own fallback branch), covering the edge case
  where the field already happened to be clear at that exact instant.
  Numbers (monster counts, intervals, HP/speed tiers) are a first guess,
  not tuned with Scott yet — same "hardcoded until the shape settles"
  posture as every other economy/difficulty constant on this page; no
  admin UI for any of this yet, same as the escalation system it
  replaces. Verified via a standalone Playwright harness (same approach
  as every other round — neither the real app, with no Firebase
  credentials here, nor the Netlify branch-deploy preview, whose
  visitor-access login wall can't be reached from this sandbox, can be
  driven directly): confirmed the schedule's state right after pressing
  start, confirmed a real spawn lands within the slow start's ~3.2s
  window (proving the self-rescheduling chain runs off Phaser's real
  clock, not just when called directly), confirmed jumping to each
  labeled stage correctly bumps `wave`/`bigWaveNumber` and updates the
  banner/HUD text right as that stage begins, confirmed the level does
  NOT end when the schedule runs dry while a monster is still alive, and
  confirmed defeating that last monster through the real `handleHit()`
  path (not a direct `winGame()` call) is what actually triggers the
  victory screen, reading "¡Ganaste!... llegaste a la oleada 2" exactly
  as expected. Separately reconfirmed the existing plant-combat mechanic,
  staged monster-damage visuals, and the unrelated loss condition (an
  unobstructed monster reaching Abuela's house) all still work unaffected
  by this restructuring. Lint and `vite build` both clean.
  **Tuned, Dec 20, same day, after a real playtest: wave spacing.** Scott's
  feedback: "the first wave was a little too much it seemed like they all
  spawned almost instantly - which might be okay with multiple rows." Root
  cause: a labeled wave's `intervalMs` was short enough that consecutive
  spawns landed closer together (in pixels) than one monster's own ~52px
  diameter, given how slowly monsters walk — the original Oleada 1 (350ms
  at ~63px/s by that wave) left only ~22px between spawns. Confirmed via a
  Playwright harness sampling live monster x-positions mid-wave at real
  intervals — a first doubling attempt still landed under one diameter
  apart, so both intervals were pushed further: Oleada 1 350→850ms (~54px
  apart), Oleada Final 280→650ms (~45-48px apart, still the tighter/more
  intense of the two). Re-verified the full existing test suite (schedule
  state, slow-start timing, both wave-counter bumps, the
  schedule-exhausted-but-field-not-clear edge case, the real win trigger,
  plant combat, staged damage, loss condition) all still pass unchanged.
  Scott's own "might be okay with multiple rows" aside is logged, not
  acted on — today's game is still single-lane; revisit this spacing once
  multiple lanes actually exist (see `docs/comida-contra-cultura.md`'s own
  note on this). Lint and `vite build` both clean.
  **Tuned, Dec 21: monster speed slowed to match "the original."** Scott's
  ask: "the speed of the game be more similar to the original - about 5
  seconds per slot/plant." `BASE_MONSTER_SPEED` 55→**13px/s**
  (`LANE_SPACING` is 65px, so `65/5s = 13`, exact), `SPEED_INCREMENT_PER_WAVE`
  8→2, `MAX_MONSTER_SPEED` 140→33 — same relative escalation shape as
  before, just scaled down to the new baseline. **This broke the invariant
  the wave-spacing fix right above depended on** — that fix's two labeled-
  wave intervals were computed from the OLD, 4x-faster speed (gap in
  pixels = `intervalMs × speed`); leaving them unchanged at the new speed
  would have shrunk the approved ~54px/~46px gaps back to a near-overlap
  that, unlike before, never resolves on its own (two monsters at the SAME
  speed stay the same distance apart forever) — reintroducing the exact
  clumping bug just fixed, worse. Recomputed both intervals to hit the
  SAME approved gaps at the new speeds: Oleada 1 850→3600ms (54px @
  15px/s), Oleada Final 650→2700ms (46px @ 17px/s). The slow-start/
  build-up/steady-stretch stages were untouched — those were always about
  real time to prepare, not a pixel-gap target. Verified via Playwright:
  confirmed a wave-1 monster travels ~65px (one slot) in exactly 5.0s of
  real time, re-confirmed both labeled waves settle back to their approved
  spacing at the new speed, and re-ran the full existing suite (schedule
  state, wave-counter bumps, the schedule-exhausted-but-field-not-clear
  edge case, the real win trigger, plant combat, staged damage, loss
  condition) — all still pass unchanged. Lint and `vite build` both clean.
  **Added, Dec 21, same conversation: first two "stolen" PvZ plant types
  — Chile Explosivo + Molcajete.** Scott, weighing whether the next step
  should be multiple lanes or more food items: "there's those little
  mines that explode once a zombie lands on it after it's charged...
  and then there's also that one little slime blob that smashes the
  other zombies. But it takes a while for you to be able to plant
  another one... I'd kind of like to steal those ideas." Confirmed via
  `AskUserQuestion`: food items first (the single lane already has real
  depth; multi-lane is a bigger rework better justified once there's more
  content), and the two reskins — Chile Explosivo for the Potato Mine,
  Molcajete for the Squash — approved as proposed. Both are a NEW shape
  of plant, tracked in a new `this.traps` array separate from
  `this.plants`: a taco/elote is a permanent fixture with an HP pool a
  monster eats through; a trap instead triggers ONCE on contact and is
  immediately consumed, no HP pool at all. **Chile Explosivo** ($25):
  plants unarmed (dim, faded label, a monster walks straight over it with
  zero effect), arms after `MINE_ARM_DELAY_MS` (3.5s, turns bright red),
  then detonates on the next contact for splash damage
  (`MINE_DAMAGE`=999, a guaranteed kill) to every monster within
  `MINE_EXPLOSION_RADIUS` (70px) of its own position, not just whichever
  one triggered it. **Molcajete** ($50): no arm delay, one-shot kills
  (same 999-damage logic) the single monster that reaches it, no splash
  — but planting one starts a shared `SMASHER_RECHARGE_MS` (25s) cooldown
  blocking another Molcajete ANYWHERE on the lane (not per-slot), matching
  his own framing and PvZ's own Squash (recharge starts on planting, not
  on the smash). The plant menu's Molcajete button shows a live greyed-out
  countdown instead of its price while on cooldown. A real correctness
  issue was caught and fixed before shipping: `triggerMine()`'s splash can
  destroy several monsters in one `update()` pass, which would otherwise
  mutate the live Arcade Physics group array mid-iteration — fixed via
  `.slice()` snapshots (both in `update()`'s own monster loop and inside
  `triggerMine()`'s splash loop) plus an `!monster.active` guard so an
  already-destroyed monster is never processed twice in the same pass.
  `handleHit()`'s kill/survive logic was factored into a shared
  `damageMonster()` so both traps deal damage through the same path a
  projectile hit already used. Verified via Playwright: an unarmed mine
  does nothing even with a monster sitting right on it; it arms exactly
  on schedule and detonates the instant something is in contact; an
  isolated 3-monster splash-radius test confirmed on-mine and
  within-radius monsters both die in one tick while an out-of-radius one
  survives; the Molcajete's cost/cooldown/no-splash/single-kill behavior
  all confirmed independently. Re-ran the full regression suite (schedule
  state, both wave-counter bumps, the real win trigger, plant combat,
  staged damage, loss condition) — all still pass; one pre-existing
  Playwright test needed its own hardcoded taco-button click coordinate
  updated after the 4-button plant menu shifted every button's position
  (a stale test coordinate, not a game bug). Lint and `vite build` both
  clean. Explicitly not built this round: multiple lanes, any further
  plant types, or any visual polish beyond a colored square + emoji label.
  **Added, Dec 21, same conversation: Chile Explosivo buy-cooldown.**
  Scott's immediate follow-up: "we can't just buy the peppers whenever we
  want... even though they're cheap, they take a while to respawn. And
  the Molcajete even more so." The Molcajete already had this
  (`SMASHER_RECHARGE_MS`, 25s); the mine never did. Looked up real PvZ
  numbers rather than guessing — Potato Mine arms ~15s and sits in the
  cheap "Fast" recharge tier (~7.5s between buys); Squash has no arm
  delay but a "Slow" ~30s recharge, roughly a 4x gap — and kept that same
  ~4x-shorter ratio against the Molcajete's 25s rather than porting the
  literal seconds (our game already runs faster than real PvZ
  throughout). New `MINE_RECHARGE_MS` (7s) + `this.mineRechargeUntil`,
  mirroring `smasherRechargeUntil` exactly: starts on PURCHASE (not on
  detonation, not tied to the separate `MINE_ARM_DELAY_MS`), the mine's
  plant-menu button gets the same greyed-out countdown treatment, and
  `tryPlant()` blocks a purchase during cooldown with the same
  "¡Recargando!" flash, checked before the funds check. Verified via
  Playwright: cost deducts and cooldown starts on first buy; an
  immediate 2nd attempt in a different slot is blocked (greyed button, no
  charge, no 2nd trap); taco/elote purchases are unaffected; a 2nd mine
  buys normally once the cooldown expires. Full regression suite (schedule
  state, plant combat, loss condition, mine splash-radius, Molcajete
  cost/cooldown/no-splash) all still pass. Lint and `vite build` clean.
  **Renamed to Burrito + rebalanced as a deliberately weak basic weapon,
  Dec 21, same conversation.** Scott's own framing: "our weapon right now,
  the taco, I actually want that to be a burrito. That's going to be a
  kind of our basic weapon... it should cost me 100 pesos." The taco
  (`TACO_COST = 50`) is now the Burrito (`BURRITO_COST = 100`) —
  `plantTaco` renamed to `plantBurrito` throughout, with every "taco"
  reference in the file's CURRENT-state comments updated to match (a few
  comments describing the OLD, pre-rework design — e.g. the long-gone
  free/permanent taco fixture — were deliberately left alone, since
  they're historical narrative, not live documentation). Its projectile
  is now a "bean" — `PROJECTILE_DAMAGE` dropped from 10 to 3, and the
  projectile's own color changed from a plain yellow dot (`0xfde047`) to
  a brown one (`0x78350f`). The damage number isn't arbitrary: Scott's own
  spec was "5 hits with the bean equals a half circle now is remaining,
  and then 5 more cleans it up" — i.e. a 10-hit kill at `BASE_MONSTER_HP`
  (30), with the existing thirds-based `MONSTER_DAMAGE_STAGES` (unchanged)
  landing the half-circle stage across hits 4-6, so "after 5 hits" is
  genuinely showing a half circle, and the monster dies exactly on the
  10th hit. Also added a small "🌯" label above a planted burrito
  (mirroring the elote's own label) — the burrito fixture had no emoji
  label at all before this, unlike every other planted item. Since this
  is a flat damage number rather than a fraction of the monster's own
  (wave-scaling) maxHp, the burrito only stays a true 10-hit kill at wave
  1 — it gets proportionally weaker at higher waves, same as every other
  weapon here, which fits Scott's own "weak hits, but they work for now"
  framing (a cheap starting weapon meant to need backup later, not a
  bug). Verified via Playwright: the plant menu shows "🌯 $100" (not the
  old taco label/cost), planting one correctly deducts 100 pesos and
  registers under `plantBurrito` (no `plantTaco` left on the scene), a
  bean-fired monster reads exactly 50% HP (the half-circle stage) after 5
  hits and is destroyed after 10, and the fired projectile's color is the
  new brown. Full regression suite (mine/Molcajete buy-cooldowns, splash
  radius, smash, plant combat) re-run and still passes unaffected — the
  shared `tryPlant()`/`openPlantMenu()` plumbing those traps rely on
  needed no changes beyond the renamed `kind` string. Lint and
  `vite build` clean.
  **Fixed landmine, Dec 21, same conversation: the final slot gave zero
  distance before "reached Abuela's house."** Scott's report: "as soon as
  the chupacabra got to my final slot, it said that it arrived at
  grandma's house... the final slot should still be part of my defense.
  It shouldn't arrive to grandma's house until after it passes that
  slot." Root cause: `MONSTER_REACH_X` (the loss line) used to be
  `LANE_START_X + 45` (125) — the SAME threshold `PLANT_CONTACT_MARGIN`
  uses to start a fight at slot 1 (`LANE_START_X`, 80), a leftover from
  the pre-"empty start" era when slot 1 held a permanent, non-destructible
  taco and reaching that x WAS reaching the house. Once slot 1 became an
  ordinary destructible plant, the overlap broke two ways: a monster stops
  to fight AT x≤125 and doesn't move again until the plant dies, so the
  instant the final plant died, the monster resumed walking from that
  SAME x (still ≤125) and the loss check fired the same frame — zero
  travel between "cleared the last defense" and "game over"; and with
  slot 1 left empty, the loss line at 125 sits to the RIGHT of (before)
  slot 1's own marker at 80, ending the game before the monster even
  visually reached the last slot. Fixed by decoupling `MONSTER_REACH_X`
  from the plant-combat margin entirely and tying it to Abuela's own
  position instead: `ABUELA_HOUSE_X + 20` (66), comfortably below
  `LANE_START_X` (80) so slot 1 always finishes its fight first.
  `PLANT_CONTACT_MARGIN` (45) itself is untouched — only the separate
  loss-condition constant moved. Verified via Playwright: planting a
  burrito at slot 1 and forcing its HP to 0 no longer ends the game on
  that same frame; the monster genuinely crosses x=80 (slot 1's marker)
  before the new 66 threshold fires; and with slot 1 left empty, the
  monster now visibly passes x=80 before losing instead of ending at the
  old x=125. Lint and `vite build` both clean.
  **Fixed landmine, Dec 21, same conversation: opening pacing had no
  space between monsters at all.** Scott's report, with a screenshot
  showing four Chupacabras already touching seconds into a fresh run:
  "the pacing in the beginning should be slower to give us time to build
  up our defense. It's coming out right away. There's not even a space
  in between each chupacabras." Root cause: the same Dec 21 speed retune
  that slowed `BASE_MONSTER_SPEED` 55→13px/s explicitly left
  `LEVEL_SCHEDULE`'s slow-start/build-up/steady-stretch stages untouched,
  reasoning they were "about real time to prepare, not a pixel-gap
  target" — but a stage's gap in pixels is always `intervalMs × speed`,
  labeled wave or not, so that reasoning was wrong. At the new, slower
  speed the slow start's old 3200ms interval produced only a ~42px gap —
  under the monster's own 52px diameter — so monsters stacked from the
  very first spawn; the build-up stage (ramping down to 1200ms) and the
  post-Oleada-1 steady stretch (1600ms) were both worse. Fixed by
  recomputing all three the same way the two labeled waves already were,
  but aiming for a visibly generous gap (not just "doesn't overlap"),
  since the point of these stretches is giving the player real time to
  earn pesos and plant: slow start 3200→10000ms (~130px gap, ~2.5
  diameters), build-up 3000/1200→8500/4600ms (ramping ~110px→~60px),
  post-Oleada-1 steady stretch 1600→5000ms (~75px). The two labeled waves
  themselves (Oleada 1, Oleada Final) were untouched — already correctly
  retuned for the new speed in the prior round. Verified via Playwright
  driving the real engine in real wall-clock time (spawn timers and
  monster movement both run off Phaser's own clock/Arcade Physics, which
  don't advance from a manually-called `scene.update()`): confirmed an
  exact 130px gap at the start of the slow start, confirmed the early
  build-up ramp lands around 103-110px as intended, and confirmed no gap
  sampled across either stretch ever drops below the 52px monster
  diameter. Lint and `vite build` both clean.
  **Tuned down, Dec 21, same conversation, after a real playtest: the fix
  above overcorrected into feeling too slow.** Scott's report: "it takes
  20 seconds before a single zombie shows up... the next one showed up
  probably 30 seconds later, and then another one 30 seconds later...
  starts off really slow" (his own counted timings ran a bit higher than
  the code's actual numbers — likely just estimating by feel while
  playing, not a literal stopwatch — but the direction was clear). The
  prior fix deliberately erred generous (~130px, ~2.5 diameters) to make
  sure the clumping bug couldn't recur, but hadn't actually been played
  through before shipping. Cut the two untimed stages roughly in half,
  landing just above the 52px diameter floor instead of ~2.5 diameters
  over it: slow start 10000→5000ms (~65px gap, 5 monsters in ~25s instead
  of ~50s), build-up 8500/4600→6000/4150ms (ramping ~78px down to ~54px —
  its end now lands almost exactly on Oleada 1's own ~54px gap, a
  smoother hand-off into the wave). Oleada 1/the post-Oleada-1 steady
  stretch/Oleada Final are unchanged — the report was specifically about
  the opening. Verified via Playwright reading back the REAL elapsed time
  of each spawn against the live engine (not just the schedule's own
  configured numbers): the first monster now lands at ~5.6s (down from
  ~10.7s), with the rest landing roughly every 5-6s through the sampled
  stretch, and the minimum gap sampled anywhere was still a clean 65px —
  comfortably above the 52px diameter, so the earlier clumping fix holds.
  Lint and `vite build` both clean.
  **A follow-up playtest report right after this ("18 zombies in 3:20
  before the first wave," "3 minutes between waves") didn't match what
  the schedule actually produces** — verified against the live engine
  (lane kept artificially clear so nothing ends the run early): the real
  numbers are 13 monsters by ~66s, a ~50s gap between the two waves (not
  ~3 minutes), and the whole 48-monster level finishes by ~193s. Reported
  monster COUNTS tracked closely (Oleada Final's "about 15, all at once"
  matched exactly); reported elapsed TIME for the quieter stretches ran
  ~3x longer than the clock — read as ordinary time-perception bias
  during less-eventful stretches, not a code bug, since nothing in
  `scheduleNextSpawn()` could produce an actual 3x slowdown and the
  measured numbers matched `LEVEL_SCHEDULE`'s own configured intervals
  exactly. Reported the hard numbers back rather than guessing another
  retune; Scott's reply ("pace is too fast") is logged as
  open/unconfirmed-in-detail, since he asked to move to the loadout
  sidebar first — revisit once he names which specific stretch should
  slow down.
  **Added, Dec 21, same conversation: the 9-box PvZ-style Loadout
  sidebar**, per Scott's own ask ("a screen that has 9 boxes... to fill
  in with plant options... even as we build up [to] 50 different
  options, we're still only able to play 9 at a time... 5 options [to
  start], the other 4... locked... you get those slots by getting
  further into the game") — this is the "Planned ideas" loadout system
  logged earlier in this file, now greenlit. Three architectural calls
  confirmed via `AskUserQuestion` before writing code: **an
  always-visible left sidebar** (not a one-time pre-battle screen);
  **persisted on the student's own Firestore account** (not browser
  localStorage, so it follows them across devices); **the actual unlock
  trigger is explicitly deferred** ("beating certain levels - tbd
  later") — only the persisted `unlockedSlots` count (defaults to 5 of
  9) and its UI are built this round, nothing increments it yet. A real
  layout change: the canvas widened 800×600→970×600
  (`SIDEBAR_WIDTH = 170`, exported from `MainScene.js`), with every
  existing x position in the file (lane background, HUD, Abuela's
  house/toss range, the 9 lane slots, the loss threshold, monster
  spawn/projectile-despawn x, the start/win/lose overlays, the wave
  banner) shifted by that same constant — the field itself is unchanged,
  just moved right to make room; the overlay rectangles deliberately
  kept their original 800px width (re-centered) rather than widening, so
  the sidebar stays visible/clickable through every phase of a run.
  **A real bug caught and fixed as part of this**: `endGame()`/
  `winGame()` used to register "tap to restart" on the GLOBAL input
  manager, which would have let a sidebar click during the always-
  interactive game-over screen accidentally restart the run — fixed by
  scoping the restart listener to the overlay rectangle's own bounds
  instead, in both methods. `PLANT_CATALOG` (new shared table, keyed by
  `kind`) replaces a 4-entry array that used to live hardcoded inline in
  `openPlantMenu()` — both the in-battle menu
  (`getAvailablePlantOptions()`) and the sidebar read from this one
  table now, and the in-battle menu only ever offers whatever's
  currently assigned in the player's own loadout (an empty loadout shows
  "Elige tu arsenal primero" instead of a blank menu). New
  `src/utils/comidaCulturaLoadout.js` (`fetchLoadout`/`saveLoadout`) —
  same low-stakes, non-transactional read-modify-write convention as
  `passCard.js`. `ComidaContraCultura.jsx` no longer auto-starts the
  scene via a plain `scene: [MainScene]` array (no way to pass init
  data) — it now calls `game.scene.add('MainScene', MainScene, true,
  {uid: currentUser?.uid})`, and both restart call sites explicitly
  re-pass `{uid: this.uid}` rather than relying on Phaser to carry init
  data through a bare `restart()`. Verified via a standalone Playwright
  harness (adapted to stub `fetchLoadout`/`saveLoadout` in-memory, since
  the stripped-down test harness can't resolve a real
  `firebase/firestore` import): default loadout/lock state, a locked
  box being a no-op, the picker correctly excluding kinds already used
  in another box (proving one-kind-per-box), clearing a slot updating
  both the sidebar and the real in-battle menu output, that state
  surviving a full `scene.restart({uid})`, the shifted lane-slot
  x-positions, and the game-over overlay restart-scoping fix (a sidebar
  click during game-over opens its picker without restarting). Lint
  (stash-diff, zero new errors) and `vite build` both clean. Explicitly
  NOT built this round: any mechanism that actually unlocks slots 6-9,
  a "levels" concept for that to hook into, or any roster bigger than
  the existing 4 plant kinds.
  **Re-spec'd, Dec 21, same conversation: the opening pacing, to an
  exact spec this time rather than another guess from a verbal
  description.** Scott: "let's slow down the opening section some more -
  maybe 20 seconds before they start to spawn - then one every 10
  seconds? until after maybe 5 chupacabras, then every 5 seconds, first
  wave has 5 right away (just while there is only one row)." Built
  literally: a genuine 20s upfront pause (new `initialDelayMs` field on a
  `LEVEL_SCHEDULE` stage, used only for that stage's own first spawn —
  needed a small code change in `scheduleNextSpawn()`, since a stage
  previously only had one flat `intervalMs` for every gap), then 5
  monsters 10s apart, then 8 at a flat 5s (count carried over unchanged,
  since none was given), then Oleada 1 itself redefined as "5 right
  away" — count dropped from 10 to 5, interval dropped to 200ms, a real
  deliberate CLUSTER (the opposite of every earlier anti-clumping fix
  here) that Scott explicitly called acceptable "just while there is
  only one row" — read as: a future multi-lane layout would spread a
  wave across lanes instead of stacking it in one. The post-Oleada-1
  steady stretch and Oleada Final are unchanged — the spec only covered
  the opening through the first wave. Verified via Playwright (lane kept
  clear so nothing ends the run early) through the end of Oleada 1:
  first spawn at 20.18s, then 30.11/40.16/50.09/60.24s; 8 more ~5s apart
  through 95.28s; Oleada 1's banner/wave-counter firing right as it
  begins, with its 5 monsters landing at 100.39-101.26s (~0.2s apart) —
  an exact match. Lint and `vite build` both clean.
  **Re-tuned, Dec 21, same conversation: the peso economy.** Scott: "our
  currency in the game is 50 suns and 50 every sunflower produces each
  time. I'm running on the same economy, but with reduced income because
  I'm only doing 10 per peso for toss and from elote as well. So we
  either need to make things cheaper or up the value of the pesos." The
  4 plant/trap costs were already effectively priced against a
  ~50-per-collection economy, so raising `PESO_VALUE` (both Abuela's
  toss and the elote's grown peso share this one constant) 10→50 is the
  single-constant fix, rather than lowering 4 separate costs.
  `STARTING_PESOS` scaled the same 5x, 50→250, so the free head start
  still buys the same ~5 collections' worth it always did. Verified via
  Playwright: `startBattle()` grants 250, one collected peso adds 50.
  Lint and `vite build` both clean.
  **Walked back, same conversation: "still start with 50 pesos."** The
  flat 50 is what Scott wants kept, not a ratio to `PESO_VALUE` —
  reverted `STARTING_PESOS` 250→50 (`PESO_VALUE`'s 10→50 raise stays).
  A run now opens with one peso collection's worth of head start, not
  five. Verified via Playwright; lint and `vite build` both clean.
  **5-lane multi-lane rework, Dec 21, 2026.** After a playtest, Scott
  reasoned through why pacing still felt too fast even after two prior
  retunes: "it's also being on one row... in the other game, you have to
  actually worry about 5 rows. It's harder to fill up your rows and
  protect each row" — a single lane funnels every spawn into one track,
  where PvZ's 5 lanes spread that pressure out. Confirmed via
  `AskUserQuestion` before building anything this size: 5 lanes matching
  the original, one full pass rather than a smallest-slice increment. The
  existing 9-position `SLOT_XS` grid is reused as columns, repeated at 5
  new row y's (`LANE_COUNT = 5`, `LANE_YS = [140, 240, 340, 440, 540]`,
  fitting the existing 600px canvas with no resize). `createPlantSlots()`
  now builds all 45 slots (9×5), each remembering its own `lane`; a
  monster gets one random lane at spawn (`monster.lane`, fixed for life).
  Two real correctness fixes were required beyond a mechanical
  `LANE_Y`→`LANE_YS[lane]` substitution: `update()`'s plant/trap
  contact-check filter and `triggerMine()`'s splash-damage loop both
  gained a `.lane ===` match — without it a monster could fight/be
  splashed by something in a different lane whenever the x happened to
  coincide. Projectile-vs-monster collision needed no lane check at all —
  Arcade Physics' own overlap naturally lane-isolates, since lanes are
  100px apart and both bodies are far too small to bridge that gap. The
  loss condition (`MONSTER_REACH_X`) stayed a pure x-threshold, unchanged
  and correct as-is — lane-agnostic by nature, matching "reaching the
  house on any row." Abuela's toss now also lands in a random lane
  alongside its existing random x; an elote's own rising peso ties to its
  own planted lane. Verified via the standalone Playwright harness: 45
  slots across 5 distinct y-rows; 20 spawned monsters landed across all 5
  lanes with y always matching lane; a planted burrito in lane 0 engaged
  only a same-lane test monster, not an identical one in lane 1 at the
  same x; an armed mine's splash killed only a same-lane monster, leaving
  a same-x different-lane monster untouched; a monster reaching the house
  in the bottom lane (not the original single lane) still correctly
  ends the run; Loadout sidebar/`getAvailablePlantOptions()` reconfirmed
  unaffected. Lint (zero new errors) and `vite build` both clean.
  **Not built this round**: further pacing-number retuning (the lane
  spread itself was meant to address "too fast" — revisit only if Scott
  raises it again after trying 5 lanes) and any per-lane visual
  distinction beyond the plain background strips.
  **Arsenal locked in once battle starts + Abuela's toss now a real lob
  arc, same conversation.** Two asks after trying 5 lanes: (1) the
  Loadout sidebar's box click used to stay live for the whole match,
  letting a player swap/clear a plant kind mid-run — fixed with a new
  `this.battleStarted` flag (`false` in `create()`, `true` at the top of
  `startBattle()`): `onLoadoutBoxClick()` now no-ops once battle has
  started, and `startBattle()` also `disableInteractive()`s every loadout
  box's frame so it stops showing a hand cursor too. This also satisfies
  "the vaciar option should only show prematch" as a side effect, since
  the whole picker (Vaciar included) never opens mid-battle. (2) Abuela's
  peso toss used to tween x/y together over one `Bounce.Out` tween,
  reading as a diagonal slide, not a toss. `spawnPeso()`'s non-`rising`
  branch (Abuela's; the elote's `rising: true` branch is untouched) now
  does a genuine lob arc — x tweens independently across the full flight
  while y rises to a peak (`Math.min(startY, endY) - 50`) then drops to
  the landing height via two chained tweens (`this.tweens.chain()`), plus
  a "pop" scale-in on spawn and a brief scaleX squish mid-flight (mimicking
  a spinning coin, since a plain circle has nothing else to rotate).
  Verified via Playwright: pre-match box click still opens the picker with
  Vaciar offered; post-`startBattle()` the same click is a confirmed no-op
  with input disabled; a sampled toss shows y genuinely dipping to the
  peak before rising to the landing height, scaleX popping/wobbling while
  scaleY stays flat, settling to 1 after landing; the elote's own rising
  peso reconfirmed completely unaffected. Lint and `vite build` both
  clean.
  **Select-then-place planting, PvZ-seed-packet style, same
  conversation.** Scott: "I click on the sidebar to add an item... I
  select what item I'm putting... and then which spot on my grid." The
  old flow was backwards from real PvZ — tapping an empty grid slot
  opened a popup listing every assigned kind, and only then did you pick
  one. Reworked: tap a Loadout sidebar box to ARM its kind
  (`this.selectedPlantKind`), then tap an empty slot to plant it there.
  `onLoadoutBoxClick()` branches on `this.battleStarted` — pre-match it
  still opens the arsenal-EDIT picker (Vaciar included, unchanged);
  mid-battle it arms that box's kind instead (tapping the same box again
  disarms, a different filled box switches cleanly, an empty box no-ops).
  The whole `openPlantMenu()`/`closePlantMenu()`/`getAvailablePlantOptions()`
  popup machinery was deleted outright — a new `onSlotClick(slot)` either
  flashes a hint ("Elige un alimento en tu Arsenal") with nothing armed,
  or calls the existing `tryPlant()` straight through, which now
  auto-disarms the selection on a SUCCESSFUL plant (PvZ's "seed packet
  clears once used"). `renderLoadoutSidebar()` (now ticking every frame
  while `battleStarted`) swaps a box's label from its plant name
  (pre-match) to its live cost or a dimmed recharge countdown
  (mid-battle) — the price/cooldown info the old popup used to show,
  relocated to the sidebar — and gives the armed box a gold ring. A new
  `updateSlotHighlights()` recolors every empty slot's outline to the
  armed kind's own color so the board shows where it can land.
  Verified via Playwright: no-selection slot clicks are inert; arming/
  disarming/switching between sidebar boxes all behave correctly with no
  stacking; arming then clicking an empty slot plants, deducts cost, and
  auto-disarms; a mine's real recharge cooldown correctly blocks a 2nd
  attempt with the sidebar showing a live ticking countdown; pre-match
  arsenal editing (picker + Vaciar) reconfirmed unaffected. Lint and
  `vite build` both clean.
  **Burrito buy-cooldown + a peso-economy correction, same conversation.**
  Scott: "I can't find that sweet spot... too easy... not sure if it's
  because I can get the burrito so quickly." The burrito had NO recharge
  at all — only its cost gated stacking. Added `BURRITO_RECHARGE_MS =
  7000` (same "Fast" PvZ tier `MINE_RECHARGE_MS` already uses, since
  burrito is our Peashooter analog), a new `burritoRechargeUntil`
  tracker set in `plantBurrito()`, and a shared `rechargeUntilFor(kind)`
  helper (returns `null` for a non-gated kind like elote) backing both
  `tryPlant()`'s check and the sidebar's countdown label — replacing 3
  near-identical inline checks. Elote deliberately left untouched (the
  report was specifically about the burrito). Mid-reply Scott caught a
  second issue himself: "I think it is the fact that I said it was 50
  every sun. It's actually 25" — the earlier `PESO_VALUE` 10→50 retune
  was driven by his own (mistaken) framing that a PvZ sunflower produces
  50 sun; it actually costs 50 to plant but only produces 25. Reverted
  `PESO_VALUE` 50→25 (costs and `STARTING_PESOS` untouched), which
  roughly doubles how many real collections each plant takes to afford —
  the same direction as the recharge fix, both aimed at "too easy, too
  fast." Verified via Playwright: a collected peso now adds 25, not 50;
  planting a burrito starts a real cooldown that blocks a 2nd attempt
  with a live ticking sidebar countdown; waiting out the full window
  lets a 2nd burrito succeed (confirming a blocked attempt leaves the
  selection still armed, no re-tap needed); elote reconfirmed to have no
  recharge gate at all. Lint and `vite build` both clean.
  **Mesa (table) + El Cucuy, Dec 21, 2026.** Scott: "a table to serve as
  a rock that temporarily blocks the path; costs same as in pvz ; also a
  new enemy el cucuy that will have horns? same as chupacabra but with
  horns that gives it an extra 5 hp." Mesa is a 5th `PLANT_CATALOG` item
  (Wall-nut reskinned, cost 50 to match PvZ exactly) — no attack/income
  of its own, just `TABLE_MAX_HP` (300, ~10x `PLANT_MAX_HP`) so it soaks
  up far more hits before a monster eats through it; `plantTable()` pushes
  into `this.plants` with `productionTimer: null`, which required
  `destroyPlant()`'s `plant.productionTimer.remove()` to become guarded
  (`if (plant.productionTimer)`) since a Mesa has none. No buy-cooldown —
  Scott's ask only named a cost. El Cucuy is a per-spawn variant of the
  same Chupacabras (not a new monster shape) — `CUCUY_CHANCE_PERCENT`
  (30, a guess) independently rolled on every spawn grants `+5` HP
  (`CUCUY_HP_BONUS`) and a pair of drawn-on horns via a new
  `drawHorn(monster, centerAngleDeg)` helper (small filled triangles,
  `HORN_COLOR` near-black, called from `drawMonsterDamage()` after the
  body's own pie-slice fill so they stay visible through every damage
  stage) at ±125°/-55° off the top of the head. This also gives the
  staged-damage-visuals system (previously noted as having only one
  enemy type to "practice" on) a second type to actually show variety on.
  Verified via Playwright: Mesa costs 50/has 300 HP, registers with no
  production timer, and took only 30 of 300 HP across 3 real attack
  cycles (confirmed outlasting a normal 30-HP plant by far); 200 forced
  spawns all got exactly `baseHp` or `baseHp + 5` correctly by variant,
  split close to the configured 30%; a screenshot confirmed horns render
  on the horned monster and are absent on the plain one, and Mesa renders
  as a gray blocker tile alongside the other fixtures. Lint and
  `vite build` both clean.
  **First real art + tween-only fire animation (burrito), Dec 21, 2026.**
  Scott iterated through several AI-generated burrito-character concepts
  in chat, asking for feedback on legibility at real in-game size each
  round (verified by actually downscaling each candidate to the real 50×50
  sprite footprint rather than eyeballing the full-size image, and, once
  he asked whether a blocky test render was "what it would actually look
  like in the game," by loading the art into a real isolated Phaser
  instance matching the real game's config and screenshotting it — the
  blockiness was an artifact of that diagnostic's own nearest-neighbor
  upscaling, not of Phaser's real antialiased rendering). Once he approved
  a final candidate he asked what it'd take to get it on the site, then
  said **"start with the tween-only version on the burrito"** — squash-
  and-stretch via tweens on one static image, the cheap option vs. true
  multi-frame sprite-sheet animation (blocked on Scott producing several
  consistent drawn poses). The approved art was cropped to its real
  alpha-transparent content bbox (confirmed genuine per-pixel transparency
  first) and saved as `src/games/comidaContraCultura/assets/burrito.png` —
  **the first bundled static image asset anywhere in this codebase**
  (every other image on the site is a Firebase Storage URL in Firestore,
  not a Vite-bundled file), imported the standard way
  (`import burritoArtUrl from './assets/burrito.png'`). `MainScene.js`
  gained its first-ever `preload()` (`this.load.image('burrito',
  burritoArtUrl)`) — every other visual in the game is still a plain
  shape/emoji and loads nothing. `plantBurrito(slot)` swapped its
  placeholder rectangle+emoji-label for a real
  `this.add.sprite(...).setDisplaySize(50, 50)`, stashing
  `baseScaleX`/`baseScaleY`/`baseX` for the animation to reference.
  `fireProjectile(x, lane, sourceSprite)` picked up an optional 3rd
  param — when passed, it calls a new `playFireAnim(sprite)`: a 3-tween
  `this.tweens.chain()` (anticipation squash → release punch/stretch →
  springy `Back.Out` recover), achieved on the one static image with zero
  extra art frames. Verified via Playwright: the texture loaded as the
  real asset (237×256, not a missing-texture placeholder); the planted
  object is now a genuine `Sprite` (not `Rectangle`) at the correct 50×50
  display size; and, forcing a monster "present" to isolate the
  sprite/animation from the already-verified targeting logic, sampled the
  sprite's scale/x across the real tween-chain timeline in real wall-clock
  time — confirmed the full squash→stretch→recover arc plays and lands
  back at the exact original scale/position once it finishes. Screenshots
  confirmed smooth, legible rendering at real in-game size in the actual
  battle scene. Lint and `vite build` both clean — the new PNG resolves
  as its own separate hashed asset (83.01 kB) with no main-bundle bloat.
  Explicitly not built this round: art/animation for anything else (every
  other plant/trap/the monster itself stay plain shapes/emoji), true
  sprite-sheet animation, or any timing/feel tuning beyond a first guess.
  **Seven new foods + a real lawn, Dec 22, 2026.** Taco Doble (Repeater),
  Piragua (Snow Pea), Salsa Picante (Jalapeño), Nopal (Spikeweed), Fajitas
  (Torchwood), Limón (Starfruit), Quesadilla (Chomper) — numbers and
  mechanics are in a table in the doc.
  Facts that matter when touching this again: (1) a food is one
  `PLANT_CATALOG` row (`cost`/`rechargeMs`/`plant` method name) plus that
  method; recharges live in one `this.rechargeUntil[kind]` map, replacing the
  old per-food `*RechargeUntil` fields. (2) `art.js` turns
  every PNG/SVG in the game's `assets/` folder into a texture named after its
  file, so new art is just a file (`piragua.png` in, `piragua.svg` out); only
  the bean, ice, juice and lawn are still drawn in code there. Keep its
  `no-inline` query (Phaser refuses Vite's data URIs) and the game config's
  `mipmapFilter` (without it, shrunken art goes jagged); non-square art needs a
  row in its `OWN_SIZE`. Field positions are measured from `FIELD_X` (170), not
  `SIDEBAR_WIDTH` (100) — Abuela's house sits between them. Monsters are now
  sprites with one drawing per damage stage (`cucuy`, `cucuy-hurt`,
  `cucuy-weak`); their physics circle is set once in texture pixels, so never
  tween a monster's scale. (3) The slot boxes and "+"
  signs are gone: slots are invisible until a food is armed. Fade the
  placeholder's FILL alpha, never the object's own `alpha` (0 makes Phaser
  stop sending it clicks). (4) Set monster velocity only through
  `applyMonsterVelocity()`, which accounts for both eating and the Piragua's
  chill. (5) `destroyPlant()` must free EVERY monster eating that plant — it
  used to free only one, and the other then destroyed it a second time and
  stacked a duplicate slot. (6) The nine arsenal boxes fill
  themselves through level 1-9; `this.picking` turns on the picker only when a
  level has more foods than boxes, and only those picks are saved.
  (7) The lawn is exactly 9x5, ending at x 802; `assets/yard.svg` draws all the
  scenery around it (patio wall, gates, sidewalk, street, sky). Anything the
  player must click or read, like Abuela's coins, has to stay on the lawn.
  (8) A monster is one `MONSTER_KINDS` row plus its art (`<kind>`, `-hurt`,
  `-weak`, `-arm`), its behavior in `updateMonsterPower()`, and a place in
  `MONSTER_ORDER` (`levels.js`). All damage must go through `damageMonster()`, and
  anything that aims must use `reachableMonsters()`: a tunnelling Ciguapa and a
  flying Duende are `untouchable`.
  (9) **Levels and foods are pure rules in `levels.js`** (Scott's design, Jan 1, 2027). The game teaches no Spanish: it's the
  reward for learning it, so it should be fun before it's hard, and it opens at 10,000 ranking points, 8,000 in Spanish 4 (`entryPoints`).
  Eleven worlds of three steps, 1-1 to 11-3, saved in `users.comidaCulturaLevel` as a plain number, 1 to 34 (34 = all beaten). Each world
  adds one monster to the Chupacabras. Every food after the Burrito and the Elote needs two keys, a world beaten AND points (`foodKeys`), and
  comes along to any level, old ones too; replaying earns nothing. Keep the Chile first, the Mesa before world 7 and the Nopal before world 11.
  A world opens only with the food of the one before, both keys (`furthestLevel`; his call): without the points nobody moves on, they replay.
  One row in 1-1, three in the rest of world 1, then five (`lanesFor`); use `this.lanes`, never `LANE_COUNT`, for where
  things can happen. An admin gets what each world could have at most.
  **Matched to the original PvZ's values, same day.** Costs, recharges,
  firing rate, income, arming/chewing times and durability now equal the real
  game's, unscaled, because monsters already walk at its ~5s per square —
  table and sources in the doc. Shared recharge tiers are
  `FAST_`/`SLOW_`/`VERY_SLOW_RECHARGE_MS`. **Economy and `STAGES` are
  coupled**: slowing income without slowing spawns took a test bot from 10/10
  wins to 0/16, and stretching the spawn waits x1.5 (shipped) brought it to 17/20. Tougher
  monsters count too: a few cost the bot half its wins until waits grew again.
  Change one, re-check the others.

- **`/comida/` is Comida con Cultura's own Home Screen app**: install steps in a browser
  tab, the full-screen game when opened from its icon. A phone reads the icon and name from
  the page's HTML, so `vite.config.js` writes `dist/comida/index.html`, a copy of `index.html`
  with those lines changed; the build stops if one of them is no longer there. Link to it with
  a plain `<a>`, never `<Link>`. An iPhone can't be turned from code, so on an upright phone
  the board is drawn sideways and `followTurnedBoard` corrects the taps.

- **On-site quizzes — the reassessment engine doubles as the real exam,
  Dec 2026.** Scott runs real quizzes in Schoology today, with this site's
  reassessment system only ever serving as the *retake*. Rather than build
  a second engine, `src/student/ReassessmentEngine.jsx` now takes a
  `requireGatePass` prop (default `true`) that makes its
  `recupDoc.passed` check conditional — everything else (config sourcing
  from `reassessment_configs`, question generation, the class-schedule
  window, the timer, the two-strike tab-switch lockout, grading) is
  identical either way, since a quiz really is just a reassessment attempt
  with the gate check skipped. Two routes share the one component:
  `/reevaluacion/:circleId` (unchanged, `requireGatePass` defaults `true`)
  and the new `/examen/:circleId` (`requireGatePass={false}`) — the cold
  first attempt, reached straight from inside the existing Evaluación card
  (`src/components/Evaluacion.jsx` — see Phase 2 below; an earlier,
  short-lived standalone `ExamenDeHoyCard.jsx` was deleted once this was
  folded in), not through Recuperación at all. User-facing copy (`Shell`'s
  title/back-link, "Comenzar/Enviar
  ___", the loading/not-configured/auto-ended messages) is parameterized
  off `requireGatePass` too — a student taking the quiz cold never heard
  the word "reevaluación" (that's specifically the retake), so the UI
  calls it "Examen" throughout on that route instead. Spanish gender
  agreement matters here: "reevaluación" is feminine, "examen" is
  masculine, so this is full conditional phrases/sentences
  (`elLaNoun`/`estaEsteNoun`/`tuNoun`), never a bare noun spliced into one
  fixed-gender template. A second real attempt (the actual retake, once recuperación's gate
  is passed) still needs a **teacher** to manually reset via
  `TeacherRecuperacionTab.jsx`'s existing "🔄 Reiniciar" — deliberately not
  automated, matching that button's existing not-self-service design.
  - **`fetchGateCircles(course)`** (`src/utils/evaluaciones.js`) — the
    `practice_pods` scan (every pod with both `gateConfig` and `evalLink`,
    skipping `mode === 'speaking'` twins) extracted out of
    `Recuperacion.jsx`'s own `load()` so the same scan backs THREE
    consumers now instead of silently drifting into three copies:
    Recuperación's own list, `Evaluacion.jsx`'s quiz-discovery check (Phase
    2 below), and the Gradebook's evaluación columns below.
  - **Fixed a real regression this surfaced**: `ReassessmentLockGuard.jsx`
    (the site-wide redirect-back-into-the-exam while
    `userData.activeReassessment` is set) used to hardcode
    `/reevaluacion/${circleId}` as the bounce-back target. A student locked
    into the gate-free `/examen` quiz who tried to navigate away would have
    been bounced to `/reevaluacion` instead — which requires the
    recuperación gate they haven't necessarily passed, since the quiz IS
    their first attempt — stranding them on a `gate_locked` screen instead
    of back in their in-progress exam. Fixed by having the lock itself
    remember which route it was opened under: `activeReassessment.path`
    (`'/examen'` or `'/reevaluacion'`, set by `startReassessmentAttempt`/
    `reassertActiveReassessmentLock` in `reassessmentData.js`, defaulting to
    `'/reevaluacion'` for a lock written before this field existed), which
    the guard now reads instead of a hardcoded path.
  - **`AccentToolbar`** (`src/components/AccentToolbar.jsx`) — a row of
    á/é/í/ó/ú/ñ/ü/¿/¡ buttons (Schoology's lockdown browser has the same
    thing, for a student who forgot to switch keyboard layout mid-quiz),
    plus a static hint line for the OS keyboard-layout-switch shortcut.
    Purely presentational — it only knows the clicked character, not which
    input is "active"; `ReassessmentEngine.jsx` owns an `activeInputRef`
    (set by each question input's `onFocus`) and the actual
    splice-at-cursor-and-restore logic (`handleInsertAccent`), the same
    `selectionStart`/`selectionEnd` technique `GramaticaSequencer.jsx`'s
    `applyFormat` toolbar already uses. `onMouseDown`'s `preventDefault()`
    on every toolbar button is load-bearing — without it, clicking a button
    steals focus from the text input first, making the cursor position
    meaningless by the time the click handler runs. Scoped to the quiz/
    reassessment engine only for now, not retrofitted onto
    `WorkoutEngine.jsx`'s other typed-answer contexts.
  - **Gradebook evaluación columns** (`TeacherGradebook.jsx`) —
    reassessment/quiz scores never flowed into the automated Schoology CSV
    export before this (only a manual `enteredInGradebook` checklist flag);
    now one `[Evaluación] <label>` column per circle `fetchGateCircles`
    returns, pulled from `reassessment_attempts` via a
    `"${uid}__${circleId}"` lookup map — whichever attempt is currently
    `finished` on that doc (the original quiz, or a later reassessment
    retake after a teacher reset) is what exports, since both land in the
    exact same `score` field.
  - **Phase 2 — scheduled start, curated questions, one-at-a-time flow,
    Dec 2026.** Scott's follow-up ask: the quiz should behave like a real
    synchronized exam (a precise per-section start time with only a
    couple minutes' grace), every student should see the identical
    question SET (only shuffled into a different order — a quiz is
    curated, unlike a reevaluación's genuinely random pool draw), the time
    limit should derive from "~30 seconds per question," and the quiz
    itself should show one question at a time (Enter to advance, a back
    button, an explicit confirm step before the real submit) instead of
    the all-at-once layout a reevaluación retake keeps using. Researched a
    live Schoology API integration first (its
    [REST API](https://developers.schoology.com/api-documentation/rest-api-v1/)
    is OAuth 1.0a with a consumer secret, which can't live in this
    client-side Firebase SPA, and whether a plain teacher account can even
    self-generate a key isn't settled by Schoology's own docs) — decided
    not to build it this round; the Gradebook's CSV export (above) stays
    the delivery mechanism.
    - **When `/examen` opens (Dec 23, 2026).** Only if today's calendar día is
      that evaluación's día AND the section's exam window is open; before this,
      knowing the address was enough during any class. It never runs past the
      end of class, a date exception moves the exam start along with class, and
      a teacher's "Abrir Ahora" still bypasses it. **Admins always get a
      practice run** of `/examen` and `/reevaluacion` (any day or time, nothing
      saved, no points). "Guardar configuración" must stay a merge write: it
      used to erase `curatedQuestions`. Scott wants it automatic, so there's no
      per-quiz on/off switch.
    - **Narrow quiz start window**: two new fields per section row in
      `config/class_schedule`'s `blocks` — `quizStartTime` (`"HH:MM"`) and
      `quizGraceMinutes` — edited on the same Horario de Clases page
      (`ClassScheduleManager.jsx`) right alongside the existing
      `start`/`end`. New `isQuizStartWindowOpen(section, blocks,
      todaysCiclo, now)` in `classSchedule.js`, parallel to
      `isReassessmentWindowOpen` but computed from this pair instead —
      used ONLY by the quiz check below; `/reevaluacion` keeps using the
      wider `isReassessmentWindowOpen` untouched.
    - **The Evaluación card is an airport departures board** and the only place
      a student starts today's exam (Scott's steer: not a separate card). It shows
      today's exams plus the next two, on purpose nothing else: Scott asked for the
      clock, the día number, the progress bar and past scores to go (scores are in
      Calendario). Dates are pure functions in `examFlights.js`; loading is in
      `components/evaluacion/useExamBoard.js`. The clock ticks in the browser: only
      on the day of an exam does it read again (the student's own attempt every 30s
      until finished, the bell schedule every 5 min, an oral result every 2 min),
      so don't add reads to that timer. "Estudiar" opens
      `/practice-hub?circulo=<circleId>`. "Ver tarjeta" (admin) rehearses exam day
      on screen only.
    - **Status before exam day** (`pathStatus.js`) compares the student's place in the
      quiz's Learning Path with goals. Scott's rule: every two pods of a vocab path are
      one section, done by the class before that section's quiz. Vocab quizzes get those
      goals automatically (`vocabCheckpoints()`, by matching words, so they follow a moved
      quiz), earlier sections included. Grammar paths vary, so a grammar quiz has a status
      only if goals are saved with it: `path: { pathId, checkpoints: [{ dia, podId }] }`,
      which also replaces a vocab quiz's automatic ones. The path must be assigned in
      Tareas; without a chosen one the card uses the assigned path that teaches the same
      words (`examPath.js`).
    - **Oral quizzes** (`classQuizzes.js`). Spanish 4 vocab quizzes from Jan 4, 2027
      are oral unless `delivery: 'written'`; anything else is written unless
      `delivery: 'oral'`. Only absent fields use the default. The teacher answers
      per class on the card: "Class passed" writes a finished attempt of 100 with
      `oral: true` for every student without a grade (absent ones too, no ranking
      points, both Scott's call) and never touches an existing one; "Class didn't
      pass" gives the class a written quiz at its next meeting. The answer is
      `class_quizzes/{circleId}__{SECTION}` and stores "after" which date, not the
      date itself, so a snow day moves the quiz. Undo works until a student starts.
      Everything asking "which quizzes are on this date?" must use
      `sectionQuizzes()`/`writtenQuizzesOn()`, never the evaluaciones list alone.
    - **Two written quizzes on one day** open one after the other: the second waits
      until the student finishes the first, and stays open until class ends.
    - **Spanish 2 verb quizzes** (Scott's numbers, Dec 25, 2026): 10 questions, half regular
      and half irregular, except Subjuntivo 1 and 2 (15), 3 (20) and Imperfecto de subjuntivo (20). Vocab is always 10. Two
      tenses on one quiz: 5 and 5. In perfect tenses "irregular" means the participle. Answers
      are right or wrong, no half points for *haber*.
    - **Two versions of every exam** (`examVersions.js`, Scott's idea, Dec 25, 2026), because
      4A and 1B take it on different days and see the answers when they finish: `curatedQuestions`
      is A (4A), `curatedQuestionsB` is B (1B, 4B). Late, on a día's second date or after a reset,
      a student gets the other one (`attempt.version` says which). `drawTwinSet` makes B question
      by question: same tense, person and
      irregularity (recoger ↔ dirigir), or a noun for a noun; when the verb group has no other verb
      of that kind it borrows one from the whole library. The 🔄 button does the same. Vocab versions
      may share many questions (Scott's fine with it: just having two discourages sharing). Saving A for the
      first time makes B too; read either through `examVersion()`, never the fields directly.
    - **Extra credit**: `bonus: true` on a `groups` row (a box in the editor) and on its saved
      questions. It comes last, adds to the score and isn't in the total, so 8 + 2 extras
      reaches 125%. Mandatos (nosotros y vosotros) uses it; *irse* (vámonos) is always one.
    - **`format: 'matching'`** (vocab only) changes `/examen` alone; retakes are
      always typed. A matching question's answer is the English prompt.
    - **Curated, same-set question pools** — `reassessment_configs` gained
      `curatedQuestions` (a fixed, fully-resolved array, same shape
      `reassessment_attempts.questions` already freezes per-attempt) and
      `secondsPerQuestion` (default 30). `ReassessmentConfigManager.jsx`'s
      existing "🎲 Vista previa" mechanism — which already rolls a real
      candidate set via the three generators and displays it WITH correct
      answers — was extended rather than replaced: each previewed question
      gets a "✕" remove button to prune it, a "🔒 Guardar Conjunto Curado"
      button writes the pruned set to `curatedQuestions`, and a "🗑️ Borrar
      Curado" button (shown only when one exists) clears it via
      `deleteField()` so the circle falls back to random draw. A
      "⏱ Calcular según preguntas" button sets `timeLimitMinutes =
      Math.ceil(totalQuestions * secondsPerQuestion / 60)` as a one-click
      suggestion — not a live auto-recompute, so it never fights a
      manually-typed override afterward. `groups`/`sentenceBlocks`/
      `vocabBlocks` (the pool definition) are completely untouched and
      still drive `/reevaluacion`'s random draw regardless of whether a
      curated set exists — curation is a second, optional, **quiz-only**
      field. `ReassessmentEngine.jsx`'s `handleStart`: when
      `!requireGatePass && config.curatedQuestions?.length`, skip the
      three generator calls entirely and use
      `[...config.curatedQuestions].sort(() => Math.random() - 0.5)`
      instead — every student gets the identical set, just shuffled.
      `/reevaluacion` (`requireGatePass === true`) always uses the random
      generators regardless of whether a curated set exists for that
      circle.
    - **One question at a time, quiz-only** — `ReassessmentEngine.jsx`'s
      `in_progress` phase now branches on `requireGatePass`: `true`
      (`/reevaluacion`) renders every question at once exactly as before;
      `false` (`/examen`) shows only `questions[currentQuestionIndex]`
      with a "Pregunta X de N" line, a "← Anterior" button (disabled at
      index 0 — `answers[idx]` already persists whatever was typed, so
      going back never loses it), and the input's `onKeyDown` advancing
      via `goNext()` on Enter. `goNext()` on the last question does NOT
      submit directly — it opens a confirm modal ("¿Seguro que quieres
      enviar?" / "Revisar de nuevo" / "Sí, enviar") mirroring the existing
      `showStrikeWarning` modal's visual pattern; "Sí, enviar" is the one
      dedicated extra click before a real `handleSubmit()` call. The
      per-question card rendering (prompt + translation + input, varying
      by `q.type`) was factored into one shared `renderQuestionCard`
      helper used by both the one-at-a-time and the unchanged all-at-once
      branch, so the verb/`sentence_recall`/`vocab_recall` display logic
      isn't duplicated.
    - **Editing a saved curated set without losing it, Dec 2026** — the
      preview panel's "✕ Quitar"/"🔒 Guardar Conjunto Curado" buttons were
      the only edit path at first, meaning the only way to change ONE bad
      question in an otherwise-good set was "🎲 Vista previa (nuevo
      sorteo)", which re-rolls EVERYTHING. Fixed with two additions in
      `ReassessmentConfigManager.jsx`: "✏️ Editar Conjunto Curado" (shown
      only when a curated set already exists) loads the saved
      `curatedQuestions` straight into the editable preview panel instead
      of a fresh random draw; a per-question "🔄" button
      (`handleRerollPreviewQuestion`) regenerates just that ONE slot,
      reusing whatever the question itself already carries (`tense` +
      `allowedVerbs` for a verb question, `topic` for sentence/vocab —
      `topic` is just the original block's own tag/section) rather than
      needing to remember which configured row produced it — this is also
      why it works on a previously-saved set loaded back in, not only a
      freshly-generated preview. Draws a small batch (6) and picks
      whichever candidate doesn't already match another question's
      identity (`palabra+tense+rawSubject` / `sentenceId` / `vocabId`) in
      the current set, so a reroll doesn't just hand back a duplicate.
    - **Quiz bonus ranking points, Dec 2026** — separate from the real
      grade entirely, a small bonus to a student's ranking points for
      taking the quiz ON THE SITE. New singleton `config/quiz_points`:
      `{ scale: [{minPercent, points}], updatedAt }`, edited via a global
      (not per-circle) "⚙️ Puntos de Bono por Examen" panel at the top of
      `ReassessmentConfigManager.jsx` — Scott's own draft scale is the
      fallback default (`src/utils/quizPoints.js`'s
      `DEFAULT_QUIZ_POINT_SCALE`: 50%→1, 70%→15, 80%→25, 90%→40, 100%→50;
      below the lowest tier → 0). `computeQuizBonusPoints(score, scale)`
      picks the highest tier the score actually clears. Awarded in
      `ReassessmentEngine.jsx`'s `handleSubmit`, through the real
      `awardPoints()` chokepoint (not a hand-rolled increment — see the
      "4 places, not 1" landmine elsewhere in this file for why that
      matters: `awardPoints` is what wires into weekly/monthly/streak/
      chest math for free), and **only for a quiz (`!requireGatePass`) —
      never `/reevaluacion`**, which stays exactly as point-less as every
      other reassessment-system mechanic always has been.
      **Pays out once per circle, ever — confirmed with Scott**: a
      teacher-reset retake (the existing "🔄 Reiniciar") can still improve
      the real GRADE, but the ranking points were already paid the first
      time, no re-grinding. Tracked by a new `quizPointsAwarded` bool on
      `reassessment_attempts/{uid}__{circleId}`
      (`reassessmentData.js`'s `markQuizPointsAwarded`) — `handleSubmit`
      checks `attempt?.quizPointsAwarded` before awarding, and
      `clearReassessmentAttempt`'s merge payload deliberately never
      touches this field, so it survives a reset untouched and reads
      `true` again on the retaken attempt with no separate "has this
      student finished this circle before" lookup needed. **Known gap,
      not yet addressed**: `TeacherRecuperacionTab.jsx`'s "🛠️ Reiniciar
      Intento" glitch-recovery path (`endReassessmentNow`, forcing a stuck
      `in_progress` attempt to finish) does NOT award this bonus — only
      the student's own `handleSubmit`/`handleAutoSubmitForIntegrity` path
      does, since that's the only place with access to the
      `attempt?.quizPointsAwarded` check already loaded in state. A
      student whose quiz gets force-finished this way currently never
      gets the bonus points for that attempt at all, even though the quiz
      genuinely finished — worth fixing if it ever comes up for real.

- **Make-up quizzes** (`src/utils/makeupQuizzes.js`, `src/components/makeup/`).
  A student who never started an on-site quiz their section took sees an English
  pop-up and a bar on the Dashboard, and can notify the teacher with a note. The
  teacher gets a count on every page (`MakeupAlerts`; names only after a click,
  because of the projector) and the full list in the Gradebook's Recuperación
  tab, and opens it for 20 minutes through the existing `override.openUntil`.
  State is `makeup: { status, note, requestedAt }` on the student's own
  `reassessment_attempts` doc, so no rules change was needed. A quiz only counts
  as missed once somebody in that section started it at `/examen`, which stamps
  `examSection` and writes a `quiz_sessions/{circleId}__{section}` record (a
  student can't read a classmate's attempt, so their page checks that); without that, a quiz given on paper would tell a whole class
  they missed it. The older "Abrir Ahora" button only lists students who passed
  the recuperación gate, so it can't open a make-up.
- **Page scenes** (`src/components/scenes/`): Ruta de Aprendizaje's mountain,
  the exam's night sky, Recuperación's tile mended with gold, Mis Cofres' cave,
  Mi Pasaporte's book, the readings' lantern library. They are decoration only
  and replace the theme's page background on those pages: `aria-hidden`, behind
  the content (`relative z-10`), animated with transform/opacity only, and still
  under `prefers-reduced-motion`. Stars and lanterns light for ANSWERED, never
  for right, so keep them free of grading. In Mis Cofres the prize is already
  saved while the chest rattles; the rattle must never delay or repeat
  `handleOpen`. `GoldTile` needs one `<TileWall />` on the page (it holds the
  drawing). Page titles need Tailwind's `!` (`text-xl! m-0!`), because
  `index.css` styles `h1` globally, and full-width scenes need `fixed` or
  `w-screen`, because `#root` is a 1126px column.
  The mountain draws only the 600px slices near the window.
- **Música is a record shop** (`MusicaEngine.jsx`, `src/components/musica/`).
  Scott's rule: the page marks what a class did that day. Nothing on it has to be
  completed; lyrics and questions are optional extras for someone absent or eager,
  and a song's record is each student's automatically once their own class day comes
  (from the song's `dias` and the section's dates), never as a reward for finishing.
  The turntable moves only when YouTube or Spotify reports that the song is playing;
  the players must work without that signal too. Read songs through `normalizeSong()`
  (`src/utils/songs.js`): older docs keep links in `video`/`spotify` and lyrics as
  `{ texto, respuestas }`. Saving one in the editor converts it. `pais` is optional.
  `useClassDays()` says which días the student's own section has had (for the teacher,
  the section previewed on the Dashboard); use it for anything a class "has done".
  Covers are the song's own `imagen`, as a cardboard sleeve with title and artist over it;
  drawn ones are only the fallback. `normalizeSong()` also turns a GitHub "blob" link into the real picture.
- **Destacado del Día is a postcard** (`src/components/postales/`), and `/postales` is
  the student's stack. Turning one over the first time marks it read in
  `progress.postales[id]`. The front shows the item's `titulo` (all 160 have one; a new
  item without it falls back to its country). A postcard with
  `extra: 'YYYY-MM-DD'` is for a weekend or a day off: the same for every section, on the home page until the next class day
  (`utils/postales.js`), and it never needs to be a class día. **Tu mapa** there (`Mapa.jsx`) paints a country once one of
  its postcards is read; its shapes are `data/mapaPostales.json` (Natural Earth, public domain). Marks like this one, which give no points
  or grade, go through `useDone(field)`: one small write, seen at once by every page.
  `fetchBundle()` (`src/utils/bundles.js`) reads the one-document collections.
- **El reto del cartero** (`/postales/reto`, `utils/cartero.js`; Dec 28, 2026, his idea): ten questions a month about that
  month's postcards. No grade and no points on purpose, only passes and time boosts (`PRIZES`), and only for the first try, saved with
  its prize as `progress.cartero['YYYY-MM']`. Nothing to open by hand: it opens the month's last Saturday and closes on a Sunday, once
  the section has had two classes; the first is January 2027, and the last one covers May and June. Right or wrong is shown only at the
  end, because leaving halfway brings the same ten questions back. Each postcard's own question is `reto: { q, a, no: [3], pais? }` on
  the item (edited in Destacado Manager; all 160 have one); without it the game still asks its country or word.
  `pais: false` = never ask the country (tamales, béisbol...). The teacher can try it any day.
  Months that are over, from the first day of school, stay under "Otros meses" for practice, never with a prize (`pastRetos`; a month with
  fewer than ten postcards joins the next). Past weekends got postcards too (Sept 5 on), so every month has enough. **Scott wants curiosidades in it later.**
- **Curiosidades lotería** (`/curiosidades`, `loteria.js`): 16 curiosidades to a tabla, in
  class order, arranged differently (but always the same) for each student. A bean means
  done, never the score. The home card's ticket shows the student's real tabla (`useTablas`), in the card's color. One without questions gets its bean by hand, saved in
  `progress.frijoles`: never write it to `progress.curiosidades`, which counts for the
  grade. `progress.tablas` remembers the beans already seen, so only new lines celebrate.
  Prizes (`loteriaPrizes.js`, Scott's idea, Dec 24, 2026), once per tabla: first lotería, a
  common chest; the first of the section, a rare one instead; a full tabla, 5 Pass Cards.
  They start with Tabla 3, because the class had already filled the first two. The
  section's first goes by when the beans were placed (`completedAt`), worked out from
  classmates' profiles, not by who opened the page first. Won prizes are in
  `progress.loteria[tabla]`. The page gives them by itself; the home ticket only announces.
- **Curiosidades with several readings** (días 46, 52, 54; Dec 26, 2026): `readings: [{ id, title, img, text }]` on the
  curiosidad and `reading: '<id>'` on each question; the text shows beside its own questions instead of `student_note`.
  `credito` and `fuente` on one show the photographer under its picture: keep them, a free photo's license needs it.
  A reading can have `video` instead of a picture (Drive or YouTube; `CuriosidadReading.jsx`). Edited in the 🧩 questions window. **A `cur-NN` id is last year's number, not the día.** Scott's own Schoology versions
  of 37, 41-44, 46-48, 50-61, 65-71 and 74-80 are in, and a few of his old
  facts were reworded because they were wrong: don't put the old wording back. Día 65 is two records, `cur-65` (Spanish 2)
  and `cur-65-s4` (harder, Spanish 4); a null día on one course keeps it out of that course.
- **Checking is free in a curiosidad** (Scott, Dec 28, 2026): in ordering, matching, fill-in-the-blank and
  pick-several-pictures questions, only the final answer counts. In all the others a right second try is worth
  half (his call too), and those that allowed one answer now allow two (`onSecondTry`). Students aren't told any of this
  on the page (his call). The gradebook counts completion only, so this changes just the percent and the points
  (`FREE_TO_CHECK` in `CuriosidadQuizEngine.jsx`).
- **Home page: a card only shows on a day that has one** (Scott, Dec 24, 2026). Evaluación,
  calentamiento, grammar and vocabulary always show, vocabulary right under grammar. The rest
  hide, and `OtrosDias.jsx` ("De otros días", folded, last on the main strip) links to what
  the class already had, always to a page that keeps it all. A new daily card needs a row
  there, with `today` telling it when to hide. Sentences are kept in `/pizarras`: each set
  is a whiteboard (`Pizarra.jsx`, also the day's own page, bigger, for the projector). A past
  one says "SAVE", and only the teacher can tap a blank for its answer.
- **La Biblioteca** (`/biblioteca`, `components/biblioteca/`, `utils/lecturas.js`): the 378
  cultural topics (two levels each) and 25 IB practice exams already in `lecturas`.
  **Student pages must never read the whole `lecturas` collection** (831 documents, one
  billed read each): the library reads its catalog, `config/lecturas_index`, which the
  teacher's own visit rebuilds when the number of readings changes, and
  `LecturaEditorPage` after each save. A reading's optional `tema` (a `SHELVES` id) and
  `pais` (a `COUNTRIES` code) choose its shelf; the first 378 are in
  `src/data/lecturasTemas.json`. The IB shelf is for Spanish 4 and hidden until the teacher
  ticks its box (`ibOpen`), because Scott may use those as tests.
- **El Cine** (`/cine`, `components/cine/`): a hallway of posters, newest first; a poster
  opens its room. It has the videos the class already had plus the clips sent there from
  the TicoTalk page. `utils/videos.js` recognizes every kind of link, and `ScreenPlayer`
  plays it.
- **YouTube is blocked for students at school** (Dec 2026), so new videos should be Google
  Drive links shared with "anyone with the link". Drive's player tells the page nothing
  (no autoplay, no "ended"): a tap on it counts as playing. `youtubeWorks()`
  (`playerScripts.js`) says whether this network lets YouTube through.
- **TicoTalk** (`/recreo/ticotalk`) shows what the teacher marked at `/admin-ticotalk`
  (`config/ticotalk.clips`, one document: don't move clips into `videos`, which the
  Dashboard reads whole) plus anything new in Scott's Google Sheet. Each clip has its own
  "TicoTalk" and "Cine" setting. One point per clip per day, after 8 seconds.
- **Stadium** (`/estadio/:course`, and `/salon-de-la-fama/:course` opens the same page at
  its trophies): leaderboard and hall of fame in one, from `useStandings(course)`. Top
  three of the week, month and year on the home card, top ten on the page (all three at once,
  Scott's request); a student's own place shows only to them.
  Numbers flip only if they changed since this browser last showed them (`lastSeen.js`).
- **The market** (`/mercado`, `components/mercado/`): each open offer is a stall. Offers are
  read by status (`fetchOpenListings`, `fetchMySales`), never the whole collection. What a
  student was already told ("se vendió", a stall opening) is kept in `lastSeen.js`.
- **Grammar keeps its own look.** Scott tried a print-shop version (Dec 24, 2026: wood type,
  drawers, pages that print) and had it removed as change for its own sake. The home card
  stays the dictionary entries, with thumb tabs on its edge (Hoy, Otros días, Índice: his pick, Dec 26, 2026).
- **How a day's grammar reaches the card** (`gramaticaDictionaryEntries.js`, `grammarPages.js`):
  each line of `gramatica_master` goes under the topic it names ("Imperfecto: ...") or the topic
  of the linked note it shares most words with. `recursos` is only a hint, because the sequencer
  never takes old topics off it. A topic's heading opens its main page (`mainPageFor`). The same
  entries make `/gramatica/dias` (every class so far). "Practica este tema" under a note comes
  from `config/grammar_practice` (`{ noteId: [{ type: 'circulo'|'ruta', course, id, label }] }`,
  the 🎯 button in Grammar Notes Manager), not from the note, so re-uploading a note can't lose it.
  A row of the guide may be a category or one note's id, so a category split only to color it by
  chapter isn't needed: that is why the subjunctive uses are one category, "Subjuntivo (usos)".
- **Práctica cards when a concept is introduced** (Scott, Dec 25, 2026): 8 simple questions
  on what was just covered, one slightly harder at the end ("Un pequeño reto"), old vocabulary only,
  explanations in English. They are meant to make students feel good about understanding it, so
  keep them easy. Worth 5 points, like a calentamiento (the default for new cards; a saved card
  without `gradeWeight` still counts 1). A card with a día that a student never does is a 0.
- **Mis prácticas** (`/practicas`, `utils/practicas.js`, `components/practicas/`): every Práctica
  card as papel picado; right answers make the cuts, only a 100 gets the figure in the middle. It
  lists what lowers the average most and quotes the student's own wrong answers, never the right
  ones, because fixing and resubmitting raises the grade. `?pregunta=<n>` opens a card at that
  question. The Promedio badge opens `PromedioModal`, which splits the average by kind of work.
  `PracticeCardEngine` must call `refreshUserData()` after Enviar: without it a second Enviar
  within 30 seconds paid the points twice or saved a lower grade.
- **Conversación café** (`components/cafe/`, `useCoffee.js`, in `ActivityPage` and its
  projector view): opening a conversation serves one coffee; it goes down over three minutes
  and tapping another topic refills it. In a timed one the cup follows the page's own clock.
  Scott asked for just coffees: no table of food, no bill, and nothing is saved (only the
  student's usual, in their browser). `/conversaciones` lists the ones the class has had;
  undated ones (the IB oral passages) are not listed there.
- **Tabú: describe la palabra** (`/tabu`, `utils/tabu.js`, `components/tabu/`; Scott, Dec 25, 2026): the student
  makes the clue. Every word has a sentence starter, four helper words with English, and what not to say.
  Sophomores always see that help, all year in the same format; seniors see the word alone, with a "Ver ayuda"
  button he can turn off (their vocab quizzes are oral). Any word may be chosen or passed; partners don't split the
  words. Cards are in `tabu_sets/<vocab bundle id>` (`_mas` = the book's words without a section), one read per
  chapter, separate from `vocabulary`, so a new word there needs a card added by hand on the section's page.
  `/admin-tabu` opens chapters (`config/tabu.open`) and assigns a section to a día, which creates a
  `conversaciones` doc with `tabu: { set, section }` and `rubrica: true`: the rubric only comes with an assigned
  one. Never create those docs for unassigned sections, because every student visit reads that collection whole.
  `fetchTabuIndex` leaves out the "referencias" sections (Scott's call: set phrases don't work); their cards stay saved.
  The older Tabú inside the vocabulary page (read clues, say the word) stays.
- **Self-evaluation after a conversation** (`utils/selfEvaluation.js`, `cafe/SelfEvaluation.jsx`):
  Scott's speaking rubric at the end of a conversation's page. **Every conversation from día 36 (January 2027) on has it by
  itself, both courses** (his rule, Dec 29, 2026: it's how a conversation becomes an Español Práctico grade); `rubrica` true or false
  (the "Con rúbrica" box in Conversación Manager) wins. Next school year, change `EVERY_ONE_FROM_DIA` to 1. Not handed in = no grade, never a zero. Handing it in is a 100 whatever the answers (his rule:
  be honest, speak without fear), so never score the letters or rank one level over another.
  **Spanish 4 gets his IB rubrics** (`data/speakingRubrics.js`, word for word, Dec 29, 2026), one for HL and one for SL, by
  `users.ibLevel` (`'hl'`|`'sl'`, the buttons in Roster); a senior without it says which. Tabú keeps the general one. 
  Saved in `conversacion_notes` as `{uid}_{id}__rubrica` with `kind: 'rubrica'`, private to the
  student and the teacher, and apart from the notes, which overwrite their own record. The
  Gradebook and its CSV get an `[Español Práctico] <título>` column once the day has come.
- **Oral del IB: habla de una foto** (`/oral`, `utils/oral.js`, `components/oral/`; Dec 25, 2026), a contact sheet per IB theme. There are
  two sets, and they must never mix. **Practice, for students** (`oral_practica`): 50 free Flickr photos (CC BY, so the credit under each one must stay;
  files in Storage), and since Dec 31, 2026 his own old ones, 76 topic cards (`ficha-*`, his questions and vocabulary) and 167 photos former students sent him (`ronda-*`).
  Those aren't free, so never put them in Storage: they are records that need a login (`foto_{id}`, plus one `mini_{tema}` for the contact sheet). **The real exam's 99 photos (`/admin-oral/fotos`, teacher only;
  Scott, Dec 30, 2026): students must never see them or their questions ahead of time.** They are in `lesson_plan_notes/oral_fotos` and
  `oral_foto_<id>`, which only he can read: never in Storage (public), another collection or this repo, and check a new practice question against
  theirs before saving it. `/oral/examen` is the whole oral (`Simulacro.jsx`; his spec, Jan 1, 2027): prepare, present (3–4 min), questions about the photo or passage (4–5), and a new theme (5–6; in SL never the photo's own), each with its clock, and the student moves on alone; every other photo or passage has a clock set by hand (`Reloj.jsx`), with the real times as a note. `/admin-oral` plays the recordings, grades them with the IB rubric
  (`data/oralRubric.json`) and assigns a practice theme to a día (a `conversaciones` doc with `externalLink`; with a día it has the
  self-evaluation rubric too, `canHaveRubric`). Recordings are never a grade.
  **HL students also get book passages** (Jan 1, 2027; `components/oral/Pasajes.jsx`): 31 from *Marina* and *Como agua para chocolate*, in one
  document, `oral_practica/pasajes`; the answers are apart, in `lesson_plan_notes/oral_pasajes`, so only he can read them. Only `ibLevel: 'hl'` and
  the teacher see them, with 20 minutes to prepare instead of 15 and their own rubric rows (`mensajePasaje`). `/admin-oral` → "Elegir fotos y
  pasajes para un día" (`PlanDia.jsx`) saves the exact ones for a día as a `conversaciones` doc with `oral: { fotos, pasajes }`, opened at
  `/oral?plan=<id>`. Only practice photos may ever be listed there.
  **Student recordings go in `conversacion_notes`, never in Storage**, where every file is public. A document
  holds under 1 MB, so the sound is in separate pieces (`kind: 'oral_audio'`): any new query on that collection
  must filter by `kind`, or it downloads everybody's audio. `useRecorder` is reusable anywhere.
- **Escribir** (`/escribir`, `utils/escritura.js`, `components/escritura/`; Dec 25, 2026): ten guided paragraphs for
  Spanish 2 and fifteen IB Paper 1 tasks for Spanish 4 (choosing the text type is part of the task), plus a timed
  practice exam. Tasks are in `escritura/_bundle`; what students write is in `conversacion_notes` with
  `kind: 'escrito'`, private to them and the teacher. `/admin-escritos` is where he taps a sentence to leave a note,
  and where he assigns a task (it becomes an "Escribir" tarea with a link). Never a grade. A long paste is counted and
  shown to the teacher, and the page tells the student so.
- **Listening clips are a radio** (`/radio`, `components/radio/`, `utils/radio.js`, from
  `audio_clips`). The needle's distance from the station is how many questions were tried,
  right or wrong (`progress.radio[id].contestadas`); a clip without questions tunes in when
  heard to the end (`escuchada`). No points, no grade, and never any effect on the sound.
  `pais` picks the station's capital.
  Most clips are scripts the browser's Spanish voice reads (`useVoice.js`), all in one document,
  `audio_guiones/_bundle`; `fetchClips()` (`utils/clips.js`) joins them with the recordings in
  `audio_clips`. The text only opens once the questions are answered. The teacher moves them between
  días in Audio Manager.
- **Las cintas del IB** (`/radio/ib`, Dec 25, 2026): 19 real IB listening tests, stored in pieces in
  `ib_audio_partes` because every file in Storage is public. A student sees only the ones the teacher ticks
  (`ib_audio/_bundle.abiertas`, empty at first), because he may use them as tests.
- **Mis calentamientos** (`/calentamientos`, `utils/taller.js`, `components/taller/Tool.jsx`):
  every calentamiento the class has had, as tools on a workshop wall. Iron = done, red-hot =
  started, chalk outline = not done. Each group of tenses has its own tool, chosen from the
  questions' tenses, never the title. It reads the Dashboard's own cached query, so keep the
  same cache key. The fire follows how many are done, not the grades. Excused ones say
  "Opcional" and only count once done.
  "Para reparar" there (`utils/repairs.js`) is the verbs missed three times or more, from
  `progress.warmups[id].errors`: right answers mend the tool, saved as
  `progress.reparados[verb]` (a date; two newer misses break it again). Practice only.
- **Mis rutas** (`/rutas`, `components/rutas/Peak.jsx`): every assigned Learning Path as a
  mountain; its kind comes from `contentType`, the camp from the live percent.
- **Mi nota** (`/mi-nota`, `utils/notas.js`, `notasData.js`, `components/notas/`; Scott, Dec 29, 2026): the class grade so far, with the
  points each category gives and is missing. Weights are in `data/gradeWeights.js`, shared with the FAQ. `gradeFor()` is the only place it
  is worked out; in the Gradebook, a student's name or Nota opens the same thing, "Por dónde empezar" included. Inside a category points are added up (quiz 100,
  lesson exam 500), and an empty category's weight goes to the others. When a quiz was retaken, the higher score counts (his call). **Late rutas (his rule, Dec 29, 2026): 10% less per day, never under 50%, and never started = 0.** The rate is saved with each point when
  it's done, so changing a tarea's `latePenaltyPerDay` never changes work already done; "Por dónde empezar" counts only what can still be won (`wins`). **Two rutas can be a choice** (his call, Jan 1, 2027): each
  tarea has the other's path id in `orPath`, and together they are ONE grade, the better of the two (`pathGrade()`, ignoring a typed one that is lower), under the first tarea's name. It counts the current
  quarter; with no dates typed for it, everything since the last one ended. **Imported grades** (Gradebook → Importar notas: VHL, KWL, or
  Schoology's own export for quizzes given there) are never saved in `users`, which classmates can read: the real one is
  `lesson_plan_notes/nota_<course>_<category>_<title>` (teacher only), and each student's copy is `studentData/<uid>/notas/importadas`,
  rewritten in the same save. Same title = same grade, so importing again updates it. VHL's Lesson Grade already leaves the exam out, and
  its blanks are "no grade", not zeros. A blank in a quiz, exam or práctica the
  class has is saved as `'falta'` (`MISSING`): not in the grade, but Mi nota says it's still missing (his call). Names learned from a Schoology file are in `lesson_plan_notes/notas_nombres`. Students see it
  when `config/notas.visible` is true (on since Jan 1, 2027, so it opens with the merge). His Schoology gradebook (Dec 29, 2026) averages the
  percent of every grade equally: no category weights, and a lesson exam counts like one quiz, so its numbers won't match these. **PowerSchool, the official
  grade, works exactly like `gradeFor()`** (same weights, points added up, no score = not counted): checked against every 4A grade of both
  quarters. **Every song on the calendar is a grade** (Español Práctico; his rule, Dec 29, 2026): a 100 for the whole class once its day has
  come (`songGrade()`), worked out and never saved. Only the exceptions are: tapping the song's column in the Gradebook saves them as a note
  with `songId`, and the site's own grade wins over the same song in a Schoology file.
- **Export to Schoology** (Gradebook → 📤, `utils/exportarNotas.js`, `components/ExportarNotas.jsx`; his plan, Dec 30, 2026): the site has every
  grade, Schoology only carries them, and PowerSchool puts the weights (he never set any in Schoology). One class and one quarter per file, built from
  `gradeFor()` so it always equals Mi nota; what doesn't count yet is blank, never 0. Trabajo de Clase and Práctica are one grade each per quarter
  ("Práctica Q3"). Next to a VHL/KWL grade, Práctica is worth its real points instead of 100, or PowerSchool would count it too much. He matches each
  column to a Schoology grade by hand, so names needn't be exact. **What is in Schoology is only what he says** (`schoologyTasks`; the 📋 checklist, `PendienteSchoology.jsx`, his ask, Jan 1, 2027): he marks each grade
  once it's there, or presses "Ya lo subí" after uploading a file; downloading marks nothing. Marks are `lesson_plan_notes/en_schoology_<course>_<section>`,
  with `_hl` and `_sl` for 4B, which is two courses there. A grade never marked is compared with `schoology` on its note: what Schoology's own file had,
  kept apart from `scores` so a correction made here shows as changed and importing Schoology's old number again can't undo it. Rutas not due yet and the
  quarter's own grades don't count as pending until they close. Schoology's import fills in and changes grades but can't create them.
- **Práctica de cada lección** (`utils/practicaSets.js`; Scott, Dec 29, 2026): his own homework in place of VHL/KWL, and the only thing
  in the Práctica category once those are gone. A segment is a practice card with `countsAs: 'practica'` and `lesson: 'Práctica de lección 3'`
  (never a día); any other card is a class práctica ("Práctica rápida", an index card).
  **Both count in Práctica** (his call, Dec 30, 2026); only class prácticas dated before Jan 1, 2027 stay in Trabajo de Clase (`PRACTICA_FROM`), which is
  now just calentamientos and curiosidades. A tarea of type Práctica picks one or more of them (`segments`, the checkboxes
  in Tareas) and gives them their dates; several tareas on one day are fine, and a segment belongs to only one. **A lesson is ONE grade: points
  earned out of the points possible so far** (10 a big segment, 5 a short one, or the card's own `points`), counted in the quarter each segment
  is due, so a lesson can be "(Q2)" and "(Q3)". A segment counts as soon as it's turned in, whatever its score, or once it's late. **His late rule: full value until the class after the due date starts, then 10% less with each class (not
  each day, as the rutas do), never under 50%, closed on the quarter's last day, never done = 0. One extra class per absence**, by itself, from
  attendance (`extendDays` adds more by hand, in classes). Each segment saves `credit`, what its grade counts for, next to `grade`,
  and `steps`, when each point was earned: credit is worked out again from them, so an absence written down later gives points back.
  Pages read all this through `segmentsFor()` and `lessonGroups()`, with `fetchLateRules(section)` for the class's dates. Students see
  Sin hacer / Para mejorar / Listo (`practicas/Segments.jsx`) in `/practicas?leccion=` and Mi nota, and "Te faltan N prácticas" on the
  Tareas note. In the Gradebook, the lesson's column title says who is missing what, and a student's cell gives an exception for one tarea
  (`progress.practiceSets['<course>_<tarea id>'].teacherOverride`). If VHL has the same title, the higher one counts. Write new activities
  inspired by the types VHL and KWL have, never their exercises.
  **Two big activities per vocabulary section, one per class** (his call: about 25 words every two classes, so short daily ones can't keep
  up): part 1 recognizes the words, part 2 produces them, with the same pictures, and every word of the section is in one of them.
  **Review goes backwards only** (his rule): 3.1 has only 3.1 words, 3.2 is mostly 3.2 but brings back every 3.1 word, and so on; never a word
  from a later section, not even in an explanation. Best is one question that uses both lists ("Compras una mesita de noche. Toca el cuarto").
  **Part 1 opens with four very easy questions about one picture**, two choices each, no new words needed (his style, Dec 30, 2026).
  **Grammar follows his calendar (`gramatica_master`), not the book** (Dec 30, 2026): lección 3 only conjugates the present subjunctive (días 39–48);
  its uses start on día 49, with lección 4's vocabulary. So a lección 3 activity never asks a student to choose between subjunctive and indicative.
  Grammar activities are short (10–11 questions, 5 points): `practica_s2_leccion3_g1` to `_g5`, with words from sections already assigned by then. Stem changes (días 45–47)
  count in lección 4. Check every form against `verbs` before saving.
  Descubre 2, lección 3 (`practica_s2_leccion3_1`, `_1b`, up to `_4b`) is the model: pictures are our own drawings (SVG saved as WebP in Storage,
  `practice_cards/leccion3/`), with one possible answer each, and tap areas about 40px or more on a phone.
  Spanish 4 has the same for Unit 3 (`practica_s4_unidad3_4` to `_6b`, plus `_g1` to `_g3` on adverbial clauses; lesson `Práctica de Unidad 3`),
  pictures in `practice_cards/unidad3/`. A card only reaches students once a Práctica tarea has it.
  It shows in Tareas and, like a class práctica, in the main panel, as a spiral notebook (`HomeworkCard`, one per lesson; both take the theme's `practicaCard` color): from the day it's
  given until it's done or due, never on a midterm day.
- **Midterms are día 39** (2026–27; Scott, Dec 30, 2026, the numbering his whole building uses): 1B Jan 12, 4B Jan 14, 4A Jan 15, nobody on the 13th. Nothing is
  planned that day except "Examen del semestre" in Evaluaciones, which also hides the calentamiento card. Día 38 is Jan 11 for A and **Jan 19 for B, after día 39**:
  días aren't always in date order, so compare dates, not numbers (`isOpenOn()`). A calendar day may have `sections: ['1B']`, for one class only: read it through
  `meetsOn()`, `classMeetings()` or `classDatesFor()`.
- **Asistencia** (`/admin-asistencia`, `utils/asistencia.js`; Scott, Dec 30, 2026): the seating chart, tap whoever is absent. Its only use is the extra
  class on lesson prácticas, never on rutas (his call). Kept in `lesson_plan_notes/asistencia_<SECTION>` and each student's `studentData/<uid>/notas/faltas`,
  never in `users`, which classmates can read. Any page using `segmentsFor()` for one student must pass the `absences`.
- **Mis exámenes** (`/mis-examenes`, `utils/myExams.js`): the student's own finished exams as
  boarding passes. An exam the teacher reopened shows its score but never its questions.
- **Calentamiento forge** (`ForgeScene.jsx`, `forgeArt.jsx`,
  `ForgeCardDecorations.jsx`): the fire behind the calentamiento page, driven
  only by `heat` (pages moved past / total pages, never correct answers) and
  `flamesFrom` (the verbs-to-vocab change). It has no part in grading, points
  or saving. Pass `paused` while a modal covers the page, and give page content
  `relative z-10`. Flames stand in rows between the two halves of the coal bed;
  each moving `<svg>` is a layer that costs frames on slow computers, so
  re-check speed before adding more. "Forjado" lands only when
  `saveState` is `'saved'`. On the Dashboard card, a theme's own picture for
  `calentamiento` replaces the forge picture (Scott's call).
  A day with vocab but no verb set is recorded in `progress.warmups` under
  `vocabOnlyWarmupId(course, dia)`; it lights the card but is not part of the
  average or gradebook, which only count verb sets. A day's vocab list can
  repeat a word; `CalentamientoEngine` drops repeats on load, since a repeat
  used to leave the matching page impossible to finish.
- **Dashboard daily-plan card redesigns — Tareas sticky note, Oraciones
  whiteboard, Video movie theatre, El Recreo arcade cabinet**
  (`src/student/Dashboard.jsx` for the first three; the fourth is the
  standalone `src/components/GamesSidebar.jsx`, not part of the daily-plan
  grid): all four replaced a plainer themed-gradient card with a novelty
  physical object, built in that order across sessions and all hooked into
  the theme system the same way the cards they replaced were
  (`cardTheme('tareas'|'oraciones'|'video'|'recreo')`/`themeImage(...)`,
  unchanged keys — only the content inside each themed card frame changed).
  Reusable patterns worth knowing about before building a fifth card like
  this:
  - **The "reveal, then a separate commit" state machine** (Oraciones,
    Video): a card whose real content is hidden behind a hover-triggered
    animation (chalk wipe, curtain-open) can't just be a single `<Link>`,
    because touch devices have no hover — tapping a link just navigates
    immediately, skipping the reveal entirely. Both cards instead track
    revealed-state in React (not CSS `:hover`), with an `onMouseEnter`/
    `onFocus` that sets it true and an `onClick` that checks it:
    not-yet-revealed → `e.preventDefault()` + reveal only; already
    revealed → let the click/`Link` navigate normally. A mouse's hover
    fires before any click lands, so a mouse user's first click still
    opens it immediately — touch has no hover, so its first tap only
    reveals and a second tap commits. The Video card layers a second
    dimension on top (which of several videos is "active"), but the same
    revealed-then-commit shape still gates the final navigation.
  - **Merging multiple same-day items onto one card** (Oraciones,
    Video): previously undocumented territory in this codebase — every
    other multi-item Dashboard case either rendered N full separate
    cards (Video, before this redesign) or silently kept only the first
    match (Oraciones's `sentenceSetTitle`, before this redesign — a real,
    if minor, pre-existing bug this project fixed in passing). The
    established shape now: gather every match into an array, render one
    shared "default" view plus a per-item list of small secondary links
    (ticket pile / merged titles) that each independently re-point the
    shared view and link to their own item.
  - **When the reveal-then-commit machine is overkill** (El Recreo): that
    state machine exists specifically because Oraciones/Video hide content
    that DIFFERS by what's behind the hover (which sentence set, which
    video) — a touch tap skipping straight to navigation would skip
    picking the right one. El Recreo's arcade-cabinet hover (bulbs
    twinkle, screen powers on, tiles lift) is pure decorative polish on a
    card that always links to the same `/recreo` route regardless — so it
    stays a single plain `<Link>` with Tailwind `group`/`group-hover:`
    classes (plus one scoped `<style>` block for the twinkle/blink
    `@keyframes`, same inline-`<style>`-in-the-component convention as
    Oraciones/Video), no revealed-state, no `onClick` gating. Reach for
    the state machine only when the hover genuinely decides WHERE a tap
    goes next, not just how it looks getting there.
- **Question-type engine** (`src/shared/questionTypes/`): a pluggable
  catalog — `matching`, `imageSelect`, `dropdownCloze`, `wordBankCloze`,
  `lineBankCloze`, `textCloze`, `multipleChoice`, `write`, `listen`,
  `ordering`, `hotspot`, `trueFalse`, `openEnded`. Every consumer
  (Curiosidades, Practice Cards, Música's comprehension questions, etc.)
  dispatches purely on `question.type`, never imports a type's internals
  directly. Each module exports `{Renderer, Editor, getItemCount,
  emptyQuestion, finalizeQuestion, reconstructQuestion, gradeState,
  TYPE_LABEL}`. `Renderer` has two modes: `'retry'` (grades as you go,
  locks on correct) and `'deferred'` (whole-card submit-at-the-end, no
  locking). Full contract is documented at the top of
  `src/shared/questionTypes/index.js`.
- **Lesson plan section order**: single source of truth is
  `src/utils/lessonPlanSections.js` (`SECTION_DEFS`), shared by
  `LessonPlanPage.jsx` (daily view) and `LessonPlanFormalPage.jsx` (print
  view). Don't hardcode section ordering independently in either page —
  edit `SECTION_DEFS` and both pick it up.
- **Destacado del Día body text**: the real field is
  `d.content?.spanish || d.body_es`. `d.spanish` does not exist on real
  docs — looks plausible, silently renders nothing.
- **Admin Hub links** (`src/admin/MasterDashboard/components/adminLinks.js`):
  `ADMIN_SECTIONS` (the grid) and `DEFAULT_FAVORITES` (starred shortcuts).
  **Editing `DEFAULT_FAVORITES` in code never changes what an existing
  user already sees** — favorites are overridden per-browser by
  `localStorage['adminHubFavorites']` the first time a user visits. A code
  change only affects someone with no saved localStorage yet. Tell Scott
  he needs to re-star manually after a favorites change.
- **Pod/segment generation** (`src/utils/podGenerator.js`): vocab
  word-introduction segments are sized `Math.round(wordCount / 5)` (not
  `/4` — changed deliberately). `generateSectionPods` returns
  `[introPod, bossPod]`. Sentence-to-word pinning
  (`distributeSentencesToSegments`) is a **two-pass match**: exact
  whole-phrase match across every concept first, fuzzy substring fallback
  second. Don't collapse this to a single pass — a short word (e.g.
  "idioma") can lose its own exact-matching sentence to a longer phrase
  that merely contains it ("idioma oficial") if fuzzy matching runs before
  every word has had a shot at an exact match.
- **Vocab Vault bulk import** (`src/admin/MasterDashboard/components/VocabVault.jsx`,
  route `/admin-secret-portal-vocabvault`): the Importer tab takes a
  **pasted JSON array**, not pipe-delimited lines like Sentence Manager.
  One object per word:
  ```json
  {
    "palabra": "brindar", "traduccion": "to toast (drink)",
    "definiciones": { "nivel1": [...], "nivel2": [...], "nivel3": [...] },
    "usage_tags": ["tema:celebraciones"],
    "alt_answers": [],
    "metadata": { "textbook": "Descubre 1", "secciones": ["9.1"],
      "tipo": "verbo", "evaluacion": true, "ib_tags": [...] }
  }
  ```
  `secciones` is an array of `"<chapter>.<subsection>"` strings (e.g.
  `"9.1"`); `"<chapter>.referencias"` marks a non-quizzed reference
  section. Omit `id`/`lastUpdated` (auto-generated). **No validation on
  bulk import** — a missing `palabra`/`textbook` still silently writes a
  malformed-id doc, and re-pasting an existing `textbook`+`palabra` pair
  **silently overwrites it** (`setDoc`, no existence check — unlike the
  single-word editor, which asks to confirm). The legacy
  `/admin-secret-portal-vocab` "Vocab Uploader" writes the same
  `vocabulary` collection but expects an entirely different
  nested-by-section wrapper shape and is stale/unmaintained — always use
  Vocab Vault, not that one.
- **Vocab Vault → Learning Path requires a manual sync step**: Learning
  Path's vocab lookup reads the *published* `vocab_bundles` collection,
  not `vocabulary` live — after bulk-importing new words, click Vocab
  Vault's "🚀 Sync Chapter Bundles" button (`publishChapters`) or the new
  words won't show up in the Pod Builder/Generator at all.
- **Textbook name must match exactly, not just whitespace-tolerantly**:
  canonical names live in `src/utils/textbookAccess.js`'s
  `TEXTBOOK_ORDER` (`['Descubre 1', 'Descubre 2', 'Descubre 3',
  'Reporteros 4']`). Only a few call sites (`podGenerator.js`'s
  `sentenceTaggedForSection`, `textbookAccess.js`'s own helpers) are
  whitespace/case-tolerant — `FormLearningPath.jsx`'s book dropdown,
  Baking Station's bake logic, and `publishChapters`'s bundle grouping
  all do **exact or only-trim string matching**. Typing a new spelling of
  an existing book (e.g. "Reporteros4" instead of "Reporteros 4") creates
  an invisible second "book" in several of those places — always copy the
  existing name from `TEXTBOOK_ORDER` or Vocab Vault's own Library tab
  dropdown, never retype it from memory. **A rename also breaks every
  `vocab_bundles` doc id already built from the old spelling**:
  `publishChapters`'s doc id is `${book.replace(/\s+/g,'_').toLowerCase()}_ch${chap}`,
  so a retag changes the id on the next Sync, orphaning the old one (fixed
  to rewrite-then-prune so a failed/slow sync never leaves the collection
  empty — see `VocabVault.jsx`'s `publishChapters`) AND leaving any day
  already scheduled in `curriculum_tracks/vocab_master` (via Vocab
  Sequencer) pointing at the now-dead old id — nothing re-syncs that
  independently. `VocabSequencer.jsx`'s "🔧 Reparar IDs Obsoletos" button
  fixes it by matching old→new ids with underscores stripped (so a rename
  that only changed spacing still resolves) and re-saving those days.
- **Learning Path / Practice Circle content types** (`contentType`:
  `vocab`/`grammar`/`verb`, set at the path level): segment shape is
  identical across all three (`id, total_questions, questionMix,
  isSpeedRound, timeLimit, targetTense, introduced_concepts,
  pinned_sentences, reviewMode, masteryThreshold, speakingOnly` —
  `FormLearningPath.jsx`'s `makeDefaultSegment`/`sanitizeSegment`); only
  what goes *into* `introduced_concepts` differs. `grammar` segments
  always have `introduced_concepts: []` and drive everything off
  `pinned_sentences` (self-contained snapshot sentences with `[[blank]]`
  markup, never live-linked to `sentence_bank`). **The path-level
  `contentType` is informational, not an enforced switch** — the actual
  per-segment behavior is whatever `WorkoutEngine.jsx`'s own
  `isGrammarTurn` check sees (`introduced_concepts.length === 0` → grammar
  turn, pulls from `pinned_sentences`; non-empty → verb/vocab turn, live
  re-fetches by `id`). A path declared `contentType: 'grammar'` can still
  have a "Formación" pod whose segments are genuinely `verb`-shaped
  (`targetTense` set to a real tense, `introduced_concepts` pointing at
  real `verbs` doc ids) sitting next to a "Usos"/adjectival pod that's
  pure `pinned_sentences` — `s2_imperfecto_subjuntivo` does this, and so do
  `s2_participios_pasados`/`s2_futuro` (built the same way on purpose: Pod
  1 = real conjugation drill via `verbs`, Pod 2 = hand-authored sentences).
  Don't assume a `grammar`-typed path must have `introduced_concepts: []`
  on every segment — check the segment itself. `vocab` segments'
  `introduced_concepts` carry `{id, label, tags, fullData:{palabra,
  traduccion, metadata,...}}`. `verb` segments carry `{id, label, tags,
  tenses:[...], isGroup, verbIds?, fullData}` where `id` **must match a
  real doc id in the `verbs` collection** — at runtime `WorkoutEngine.jsx`
  re-fetches that verb live from Firestore and uses *its* `tenses` data;
  whatever `fullData` you hand-author is only a fallback. If the targeted
  tense/subject cell is empty on the live doc, that verb silently
  contributes zero questions — no error shown. **`vocab` concepts do the
  same live re-fetch** (`WorkoutEngine.jsx:313-315`,
  `getCachedDoc('vocabulary', c.id)`) — editing a word's `palabra`,
  `traduccion`, or `metadata` (e.g. a textbook-name retag) after a path is
  already built and assigned is safe and transparent to students, as long
  as the word's doc id doesn't change; the pod never replays a frozen
  snapshot. (`grammar`'s `pinned_sentences` are the one real exception —
  those are genuinely frozen snapshots, never live-linked.) `targetTense` (verb-only,
  single value, not a list — e.g. `imperativo_afirmativo`,
  `imperativo_negativo`, `presente`, `ALL`) picks which tense a `verb`
  segment draws from; there's no way to mix two tenses in one segment, so
  "affirmative + negative commands mixed" needs two segments in one pod.
  `questionMix.recall` is the typed-answer "conjugate" count (same feel
  as Calentamiento, but graded by `checkAnswerLeniently` in
  `src/utils/checkAnswer.js` — accent-insensitive, unlike Calentamiento's
  strict `handleCheckVerbs`); `questionMix.sentence` is the oraciones
  count instead — don't conflate the two when a request is "type the
  answer" (`recall`) vs. "sentence" (`sentence`). **`questionMix.recall`
  is dead weight on a `grammar` segment specifically** — `introduced_concepts`
  is always `[]` there, so `WorkoutEngine.jsx`'s `isGrammarTurn` check
  (`concepts.length === 0`) is always true and every draw becomes a
  grammar turn regardless of what the mix asked for; only
  `questionMix.sentence`/`total_questions` actually matter. A
  `pinned_sentences` entry's markup also picks a genuinely different
  question mechanic, not just cosmetic: `[[respuesta]]` (single blank)
  is a 50/50 coin-flip between click-an-option MC and
  drag-the-word-tiles reconstruction — the student never types anything
  either way. `[[forma|infinitivo]]` (verb blank) is a **build-then-type
  hybrid** instead — arrange word tiles (including the bare infinitive
  as one tile) into the sentence, THEN type the actual conjugated answer
  as free text, graded leniently. Reach for `[[forma|infinitivo]]`
  whenever the point is drilling a specific conjugation (as every
  subjuntivo/mandatos/por-para sentence pod does), not `[[respuesta]]`.
- **Extra words in a sentence to put in order** (Scott, Jan 1, 2027; `extraTilesFor` in `WorkoutEngine.jsx`): none for Spanish 2, two for
  Spanish 4, in Rutas, circles and the recuperación practice. It goes by the class practicing (the `course` prop), not the path's own course.
  So a sentence that is about choosing a word (por / para) must be one blank, never tiles: give its segment `questionMix: { mc }` and the sentence
  `fullData: { mcOptions: ['por', 'para'], showEnglish: true }`, which puts the English above it. `s2-por-para` and `posesivos` (ruta and circle) work this way;
  `relativos_que_quien` too, without the English. After a comma both *quien* and *que* are right, so those never offer *que*.
  **In every grammar ruta the verb comes first, the full sentence last** (his rule, Jan 2, 2027): `conjugateOnly: true` on a segment of verb
  sentences means typing only the verb, English above; the final section (the Repaso, or the last segment) leaves it out, so students put the
  sentence in order and conjugate. Si clauses never do, because they can go in two orders. Verb sentences ignore `questionMix.mc`.
  **A circle made only of verb sentences asks first** (his idea, Jan 2, 2027; `hasTwoWays` in `circleSegment.js`): just the verb, or the full sentence.
  A `conjugateOnly` circle doesn't ask (a si clause can go first or last) unless its segment has `alsoOrder: true`, like recíprocos.
- **Verb labels per tense** (`utils/verbPatterns.js`, Dec 24, 2026): `tensePatterns(verb, tense)`
  gives what a verb practices in a tense AND the persons that show it (`{ gar: ['yo'] }` for
  llegar in the pretérito). They are worked out from the saved forms, never stored; only a
  teacher's change in the Verb Editor is saved (`tenseTags[tense]`, replaces the automatic
  list). `freq` on each verb is how common it is: 1 very, 2 common, 3 less. In the
  Calentamiento builder, "Construir por concepto" (`ConceptPicker.jsx`) makes blocks with
  `pattern` and `mix`, which `generateVerbQuestions` draws from the WHOLE library, so a new
  verb is included by itself. Exams, retakes, circles and paths don't use this: they keep
  their verb groups, and circles and paths keep their own copy of the verbs. Affirmative
  nosotros for ir is taught as *vamos* / *vámonos*, never *vayamos* (Scott's call).
- **Informal (tú) commands in verb data**: `imperativo_afirmativo` /
  `imperativo_negativo` are real tense slots on a verb doc
  (`src/utils/verbTenses.js`), each a per-subject map including `tú`, and
  `VerbEditor.jsx` already has editable cells for them — but **there's no
  auto-deriver for the informal ones** (only formal usted/ustedes, via
  `VerbAudit.jsx`'s `deriveFormalCommands`, and only on manual run). If a
  verb's `tú` command cells look empty, they were never hand-entered —
  that's expected, not a bug.
- **Binary-contrast grammar pods** (por/para, ser/estar, etc.): mix both
  sides of the contrast into *every* segment's `pinned_sentences` pool,
  never "all-por in pod 1, all-para in pod 2" — a segment that's 100% one
  answer lets a student ace it by picking the same option every time
  without discriminating anything. Learned the hard way building the
  por/para Learning Path; fixed by pairing each rule with its natural
  contrast (movement-por ↔ destination-para, duration-por ↔ deadline-para,
  etc.) within the same segment.
- **A `grammar` segment's `pinned_sentences` pool can and often should be
  bigger than its `total_questions`, but know what that actually buys
  you**: `WorkoutEngine.jsx` draws each question independently at
  random from the pool every single attempt — there's no `vocab`-style
  `fullCoverage` guarantee here (that only kicks in for vocab/verb
  concepts when `total_questions === concepts.length`), and no "show
  unseen ones first" or "don't repeat a passed one" memory across
  attempts. A pool of 18 with `total_questions: 10` just lowers the odds
  of seeing an identical set twice in a row — it's probabilistic
  variety, not deterministic rotation. Separately, "spiral review" in
  this engine means `sentenceHistory`/`reviewMode` pulling sentences in
  from **earlier pods already completed in the same path**
  (`StudentLearningPath.jsx`, right where it builds `sentenceHistory` by
  walking every prior segment) — it has nothing to do with the leftover,
  unused sentences in a segment's own pool. Built the subjuntivo-de-cláusulas-sustantivas
  path on this basis: several segments in the same pod (e.g. 3 segments
  of "Emoción") deliberately share the exact same pinned_sentences pool
  verbatim rather than each needing fresh content — repeated exposure
  with variation, no extra authoring.
- **Practice Circle generator** (`src/admin/FormLearningPath/CircleGeneratorModal.jsx`)
  writes straight to Firestore (pod + its `reassessment_configs` doc,
  atomically) — unlike `VocabPodGeneratorModal.jsx`, which only returns
  pods for the surrounding form to save later. Auto-generates a Path ID
  (`${course}_${slugifyTextbook}_cap${chapter}`) when none is set yet.
- **A Practice Hub circle plays as ONE segment.** Only the first one used to be read,
  so circles built in parts (usted + ustedes, nosotros + vosotros) silently lost the rest.
  `utils/circleSegment.js` now joins the parts: each verb carries `only: { part, tense,
  subject }` and each part keeps its own number of questions. It joins only when every
  part has verbs and a single `targetTense`; for anything else, still build one segment
  (`targetTenses` + `targetTenseCounts`). Ud. and Uds. alone can't be asked for in one
  segment, so día 38's circle (`mandatos_formales_practica`) lists its verbs as
  `<verbo>__formal` with only those two forms: the ids match no verb on purpose, so those
  copies are used as they are and don't follow corrections in the Verb Editor.
- **Landmine: a `practice_pods` doc's top-level `mode` field is a
  completely separate switch from `segment.speakingOnly`, and only
  `PracticeHub.jsx` reads it.** `segment.speakingOnly` (documented in the
  practice_pods/learning_paths schema above) controls how
  `WorkoutEngine.jsx` RENDERS a segment's questions once a circle is
  already open. But which TAB a circle shows up in on the Practice Hub
  page is decided entirely by `PracticeHub.jsx`'s own `d.mode === 'speaking'`
  check on the practice_pods DOCUMENT itself (`mode: 'speaking'` → the
  🗣️ Hablar tab only; anything else, including the field being absent →
  every other tab, "Por Capítulo"/"Por Evaluación"). These two flags have
  to be set together by hand when building a speaking-twin circle — there
  is no generator or admin UI that sets `mode` automatically, and nothing
  in the shared schema doc above even mentions it, so it's easy to build
  a `_hablar` doc with `speakingOnly: true` on every segment (correct, the
  circle plays as pure speaking once opened) and forget the sibling
  top-level `mode: 'speaking'` (missing, so Practice Hub treats it as an
  ordinary typing circle). The visible symptom is exactly this double
  bug at once: the speaking twin shows up a SECOND time in the normal
  tabs right alongside its typing twin ("doubled up" circles, same
  title appearing twice), while the Hablar tab shows neither. This bit
  three `_hablar` docs in a row across sessions before being caught —
  `s4_reporteros4_cap5_hablar`, `s4_reporteros4_cap6_hablar`, and
  `s2_descubre2_cap5_hablar` — all fixed with a one-field merge write.
  When building any future speaking-twin practice_pods doc, set BOTH
  `mode: 'speaking'` on the document AND `speakingOnly: true` on every
  one of its segments — neither one implies the other.
- **A speaking-twin circle never gates a quiz, Dec 2026 — Scott's call.**
  A `_hablar` doc was sometimes cloned from its typing sibling WITH
  `gateConfig`/`evalLink` still attached, since cloning a pod copies
  everything including those fields unless hand-stripped — the symptom was
  a student/teacher/admin seeing the exact same quiz-linked circle listed
  TWICE wherever gate-enabled circles are surfaced (same evalDia/evalLabel/
  title, since both twins point at the same quiz). Fixed as a code-level
  filter, not a data cleanup: `podDocs.filter((d) => ... && d.mode !== 'speaking')`
  is now applied independently in all three places that build a gate-circle
  list — `Recuperacion.jsx` (student's own recuperación picker),
  `TeacherRecuperacionTab.jsx` (teacher's passed-students-by-quiz view), and
  `ReassessmentConfigManager.jsx` (admin's "elige una evaluación" picker) —
  kept in sync by hand, no shared helper between them yet. A speaking twin
  that still carries a stray `gateConfig`/`evalLink` in Firestore is
  harmless now (deliberately left in place rather than bulk-stripped from
  every doc) — it's simply never surfaced or reachable through any of the
  three UIs above. Don't add gate/evalLink controls that a speaking-twin
  doc can reach without also applying this same filter.
- **Evaluación día resolution** (`src/utils/evaluaciones.js`,
  `resolveCurrentEvalDia`): plain exact-label-string match against a live,
  *never cached* list from `fetchEvaluacionOptions(course)`. If a día
  looks wrong or duplicated somewhere, it is almost always a data-entry
  mistake (a practice circle linked to the wrong quiz) — check the actual
  `evalLink` on the pod before assuming a caching or matching bug.
- **Reassessment Config verb-group subject targeting**
  (`src/admin/MasterDashboard/components/ReassessmentConfigManager.jsx`,
  `src/utils/verbQuestionGenerator.js`'s `getRandomSubject`): each verb
  group row has a `targetSubject` ('any' or one grammatical person —
  `tú`, `nosotros`, `él_ella_ud`, `ellos_ellas_uds`, `vosotros`, `yo`),
  now exposed as a dropdown next to the tense selector — added because a
  tense like `imperativo_afirmativo` has both `tú` and `nosotros`/formal
  forms populated per verb, and "any" draws from all of them.
  **`WorkoutEngine.jsx`'s Learning Path/Circle verb segments got the same
  capability right after**: `segment.targetSubject` ('any' or one
  person), a matching dropdown in `PathBuilder.jsx` next to Verb Tense,
  and the actual filter in the subject-draw step
  (`WorkoutEngine.jsx`, right where `availableSubjects` is computed) — a
  verb missing the requested subject for that tense just contributes no
  question for that pick, same silent-skip as an empty tense. Two
  independent implementations of the same idea (reassessment's
  `getRandomSubject` vs. Learning Path's inline filter) — if this drifts
  or needs a third subject-aware spot, keep both in sync by hand, there's
  no shared helper between them yet. That third spot already bit once:
  `ReassessmentEngine.jsx`'s `handleStart` rebuilds its own blocks from
  the saved config and had `targetSubject` hardcoded to `'any'` instead
  of reading `r.targetSubject` — so a teacher's "restrict to tú" choice
  saved correctly and even showed right in the admin's own Preview, but
  silently never applied to the actual student-facing reevaluación.
  Fixed, but a reminder this config is read from more than one place.
- **Learning Path archiving is gated behind a per-tarea opt-in flag,
  not automatic**: `src/utils/learningPathProgress.js`'s
  `isPastEffectiveDueDate(task, ...)` checks `task.enforceDueDate` FIRST
  and returns `false` immediately if it's missing/falsy — the due date
  (`task.day_due`, resolved through the academic calendar) is never even
  looked at. `task` here is a Dominio entry in
  `curriculum_tracks/tareas_master.s2`/`.s4` (edited in
  `TareasSequencer.jsx`), a different doc from `learning_paths` entirely
  — `learning_paths`/`path_id`/pods play no role in archiving at all.
  `TareasSequencer.jsx`'s `handleCreateTask` only sets
  `enforceDueDate: true` on tasks created after that feature shipped;
  older tareas were never migrated, so they silently never archive no
  matter how overdue. A "🔄 Migrar Tareas Antiguas" button now exists in
  Tareas Sequencer to backfill the flag (+ a default
  `latePenaltyPerDay: 10`) onto any Dominio tarea missing it, staged in
  local state same as every other edit there — still needs "Guardar
  Cambios" after. **This flag also gates late-grading penalties**
  (`TeacherGradebook.jsx`, `StudentLearningPath.jsx`), not just
  archiving — turning it on for an already-overdue tarea can
  retroactively start penalizing it, worth a gradebook glance after a
  migration. The "📦 Rutas Archivadas" dashboard card only shows paths
  overdue **30 days or less** (`isArchivedAndVisible` in
  `learningPathProgress.js`, the single source of truth also used by
  `Dashboard.jsx`'s check for whether to render that card's header at
  all) — a path beyond that is still graded correctly and still
  reachable by its direct link, it just drops off the dashboard so the
  list doesn't grow forever.
- **A `learning_paths`/`practice_pods` doc's own `course` field is
  informational, never an access filter — assigning across courses is
  supported by design, not a loophole.** `TareasSequencer.jsx`'s Dominio
  path-picker explicitly groups the dropdown into "Esta clase" and "Otra
  clase" optgroups (with a code comment calling out "assigning S2
  content as an S4 tarea on purpose") and only shows a non-blocking
  warning when you pick a cross-course one. `StudentLearningPath.jsx`
  fetches a path by `path_id` alone with no comparison to the student's
  own course at all — once a `path_id` is in a student's assigned list,
  the path's own `course` tag plays no role in whether it loads. Safe to
  build one shared path (no course suffix in the title) and assign it to
  tareas in both s2 and s4 sections, same as the subjuntivo-de-cláusulas-sustantivas
  path. **Done again, Dec 2026**: rather than author a parallel s4 past-subjunctive
  path from scratch, `s2_imperfecto_subjuntivo` (already solid, IB-appropriate
  content) was assigned as-is to s4 too, via a new `tareas_master.s4` entry
  (`t37-01`, `path_id: 's2_imperfecto_subjuntivo'`) — before reaching for a
  big new-content build for a second course, check whether an existing path
  is actually good enough to just share.
- **Theme floating-particle species** (`src/components/ThemeParticles.jsx`,
  canvas-based): each species is `{ char, color, direction, speed, count,
  sizeRange }` for an emoji, or `{ url, direction, speed, count,
  sizeRange }` to float an uploaded image instead — `url` wins if both
  are set. `direction` is `'down'` (default), `'up'`, `'left'`, or
  `'right'` — whichever pair ISN'T a species' main axis gets the small
  per-particle wobble on the other axis (up/down wobble horizontally,
  left/right wobble vertically). A single-species fallback lives at `effectConfig` on the tema
  doc (editable via plain admin controls, including an image-upload
  field, in `FormTemas.jsx`'s "Efecto de Partículas"); multiple species
  at once is `styles.animatedLayer.particles` (an array of the same
  shape), JSON-paste-box only, no dedicated UI. An image species skips
  drawing for a frame rather than falling back to the emoji while it's
  still loading — never a flash-then-swap. Size normally adds to speed
  (`speed + size/20`, a cheap depth cue) — this puts a floor under how
  slow a large particle can ever look, since a low `speed` barely
  registers next to the size term. `fixedSpeed: true` on a species opts
  it out of that boost so `speed` is taken literally; exposed in
  `FormTemas.jsx` as the "Velocidad exacta (ignora tamaño)" checkbox next
  to Velocidad (its number input is `step="any"`, not `"0.1"`, so it
  actually accepts sub-0.1 values like 0.001), and settable per-species
  in the JSON paste-box too. The per-particle cross-axis wobble is
  scaled to `min(speed, 1)` for the same reason — it's a fixed ±1/tick
  accent meant to be small next to the main-axis speed, which used to
  always be true thanks to the old size floor; at a `fixedSpeed` value
  well below 1, an unscaled wobble would swamp the set direction
  entirely (a "left" species visibly just drifting up/down with no real
  leftward motion).
- **Calentamiento vocab is review of old words, never quiz prep** (Scott, Dec 25, 2026).
  New words come in only after their quiz, so don't use it to judge whether a class is
  ready for a quiz.
- **Calentamiento grading** (`src/student/CalentamientoEngine.jsx`,
  `handleCheckVerbs`): plain `.trim().toLowerCase()` string match against
  `forma`, with `/|;,` as alternate-answer separators. No cross-validation
  against Verb Vault — whoever authors the JSON is fully responsible for
  `forma` being correct. Negative tú commands pre-fill "No " into the
  input (locked against edit/delete) — `forma` for those must itself start
  with `"no "` (e.g. `"no lo toques"`) since the full typed string is what
  gets compared.
- **Calentamiento verb page: Enter does double duty, Dec 2026** (Scott's
  ask, to let a student keep both hands on the keyboard). Each verb
  input's `onKeyDown` now also handles `Enter`: the first Enter on a page
  calls `handleCheckVerbs` (same as clicking "Revisar Bloque"); a second
  Enter, with nothing edited in between, instead closes any open feedback
  modal and advances (same as "Siguiente"). Tracked by `justCheckedModule`
  (the 1-based page number last checked with no edit since) — every verb
  input's `onChange` clears it back to `null`, so editing an answer after
  checking always forces a fresh re-check before Enter will advance again.
  This matters for real: the final grade reads whatever's in `verbResults`
  at finish time, which a keystroke alone never updates, only an actual
  check does — letting Enter skip straight to "advance" after an unchecked
  edit would silently grade the student on a stale, already-superseded
  answer.
- **Calentamiento vocab matching now accepts either side first, Dec 2026.**
  Used to require clicking the Spanish card before the English one —
  clicking English first silently did nothing (the old `selectedSpanishCard`
  state had no English-side equivalent, so `handleMatchAttempt` just
  compared the English click against `null` and always "failed" without
  even showing the usual "Incorrecto" feedback). Replaced with a single
  `selectedCard: { side: 'es'|'en', card }` state: a first tap on either
  column selects it (re-tapping the SAME column just changes the
  selection, no penalty), and a tap on the OPPOSITE column attempts the
  match. Both columns now also show the same sky/amber highlight style
  while selected (only the Spanish side used to visually confirm its own
  selection before this).

## Planned ideas — noted, not started (don't build without confirming first)

- **Monthly escape room** (Dec 24, 2026: Scott likes it, not ready yet; don't start or
  bring it up until he does). One template, five locks where understanding the Spanish is
  the puzzle: a note saying where things are, verb forms whose letters spell a word,
  commands to follow, a voicemail with numbers, and objects matching the chapter's words.
  Each month changes only the story, the room picture, and the chapter and tense, with the
  locks filled in from the word and verb lists for him to check. Proposed, not confirmed:
  teams of 2 to 4 on one Chromebook (or alone if absent), about 20 minutes, different codes
  per team, hints that cost time, a teacher view, a few points once, no grade. First room:
  the Reyes Magos' lost gifts. Also floated: La Cocina de Abuela (cook what customers order
  in Spanish, harder through grammar) and word or verb shields on Comida con Cultura's
  monsters. **Scott plans to make one for the midterm by mid-January 2027, and that one may
  become the template**, so start from his, not from this list.
- **Pasapalabra clue bank — more themes Scott wants eventually** (Dec 2026,
  after building out `escritores`, the five continent/environment animal
  themes, `navidad`, and `deportistas` in one session): he explicitly said
  he likes all of these and wants them remembered, not just the one
  (`deportistas`) built that session. Not scoped/confirmed beyond the name
  — bring back a sample batch for his OK before writing, same as every
  other theme pack in this collection.
  - **personajes históricos** — historical/political figures (Bolívar, San
    Martín, Che Guevara, etc.), parallel in spirit to `escritores`/
    `artistas`/`músicos`/`deportistas`.
  - **día de los muertos** — ofrenda, calavera, cempasúchil, papel picado,
    catrina, etc. — a second seasonal/holiday pack alongside `navidad`.
  - **semana santa** — Holy Week vocab/traditions, big across Spain and
    Latin America.
  - **halloween** — if wanted alongside the other two holiday packs.
  - **geografía física** — volcán, catarata, desierto, cordillera, istmo,
    península, etc. — landform vocab that currently just lives inside the
    big general `naturaleza` bucket with no dedicated pack of its own.
  - **instrumentos musicales** — guitarra, tambor, maracas, etc. Distinct
    from `músicos` (which is artist/band names, not instrument vocab).
  - **bailes** — salsa, flamenco, tango, merengue, cumbia, etc. (dance
    styles — also distinct from `músicos`).
  - **monumentos y lugares famosos** — Machu Picchu, la Alhambra, Chichén
    Itzá, la Sagrada Familia, etc.
  - **plantas y flores** — flora, possibly split by region the same way
    the animal themes were (e.g. a flora-amazónica-style pack), mirroring
    `animales amazónicos`/`animales de américa latina`/`animales de
    áfrica`/`animales polares`/`animales de asia`.
  - **insectos** — currently thin/folded into the generic `animales`
    bucket with no dedicated pack.
- **Resolved: "Bandera de la Hispanidad" as a background.** Scott confirmed
  (Dec 2026) he already self-serviced this via the existing `canUseAsBackground`
  checkbox in `ChestRewardsManager.jsx` — no code change needed, same path
  Spain's flag already uses (see that field's own note under `unlockables`
  below). No longer an open item.
- **Design a color scheme for an upcoming `temas` theme**: Scott wants a
  proposed palette/color-scheme option (or a few to choose from) for a
  class theme page — which occasion/season wasn't specified yet, confirm
  before designing. Would ultimately become a `temas` doc (see that
  collection's shape above) with a `start`/`end` MM-DD window.
- **"Señor+ Reward System Master Plan"** — a large roadmap Scott dropped in
  one shot (~10 pieces), explicitly logged only, nothing built yet. Pick one
  piece at a time and confirm scope before touching code. Two clarifications
  already resolved (don't re-ask these specifically):
  - **Still exactly 5 tiers** (common, rare, mega, epic, legendary) — an
    earlier draft of the plan also said "Uncommon," which Scott confirmed
    was a misspeak, not a real 6th tier. `config/chests` stays as-is.
  - **Resolved: Trade Market direction — built, Dec 2026.** Scott's final
    call, after confirming the self-serve 5-spares-for-next-tier trade-up
    (`convertSparesToChest`) was already live and should stay: add a
    same-tier 1-for-1 duplicate swap as an **additional** way to pay for any
    existing listing, not a replacement for the regular 5-spares-at-the-tier-
    below price — a buyer can satisfy a listing either way. New export
    `SAME_TIER_SWAP_QTY = 1` in `tradeMarket.js`; `buyListing` now accepts
    either payment shape, branching on whether the buyer's offered qty is
    `SAME_TIER_SWAP_QTY` (checked against `listing.tier`) or the listing's
    normal `priceQty`/`priceTier`. This also folded in the old bottom-tier
    2-for-1 special case — `BOTTOM_TIER_SAME_QTY` changed from `2` to `1`,
    since at the commonest tier (no tier below to price in) the "regular"
    price and the new universal same-tier-swap price are now identical
    rules, not two different ones. `TradeMarketPage.jsx` shows a second
    "Intercambiar" button + its own spare-qty picker on every listing where
    `tier !== priceTier` (skipped at the bottom tier, where a second button
    would be redundant with the regular one). No seller action needed — an
    existing listing is unaffected either way.
  Pieces still fully unbuilt, unscoped, and NOT confirmed beyond the plan's
  own wording (read back with Scott before designing any of these — several
  conflict with or extend already-shipped mechanics and need their own
  scoping pass, not a guess from this summary):
  - **Resolved: how a collection's completion reward gets granted, for
    now.** Scott's call: a collection's reward should just be granted "as if
    it's any other item they can see in their accessories" for the time
    being — a normal wearable corner-badge, not locked into the
    background-only `collection_reward` slot — with a real wearable/
    background/"sidekick" pet choice staying an open design question for
    later (he floated Puerto Rico's Coquí as a possible first pet, not
    decided). Implemented in `chests.js`'s `checkCollectionCompletion`: a
    collection's reward can now be a plain `type: 'avatar_accessory'` doc
    tagged `rewardForCollection: '<slug>'` instead of `collection: '<slug>'`
    (so it's never counted as one of the pieces needed to complete the set)
    and carrying **no** `rarity`/`weight`/season fields (so it can never be
    separately chest-rolled — same "no rarity = unreachable via chest"
    convention documented under `unlockables` below). The function returns
    `{ ...doc, __rewardKind: 'accessory' }` for this shape; `MisCofresPage.jsx`
    grants it exactly like a normal accessory pull
    (`ownedAccessoryIds`/`accessoryCounts`), not into
    `ownedCollectionRewards`. The OLDER `collection_reward` type/background
    path still works untouched (`__rewardKind: 'background'`) — Puerto
    Rico's flag was NOT migrated, still grants a background exactly as
    before. Don't build the pet/"sidekick" mechanism without a separate
    scoping pass — it's explicitly a later step, not this one.
    **Update, Dec 2026 — Scott clarified he does NOT want auto-applied
    backgrounds, but DOES want every collection reward earnable as a
    background option** (not corner-badge-only): every `rewardForCollection`
    doc should also carry `canUseAsBackground: true` so it shows up in
    `AvatarBuilderPage.jsx`'s Fondo picker alongside being a normal worn
    accessory — a student still has to pick it there themselves, nothing
    auto-switches. `ChestRewardsManager.jsx`'s "Es la recompensa de esta
    colección" checkbox now pre-checks "Puede usarse como fondo" the moment
    it's ticked (still freely uncheckable); Navidad's Gorro and Reyes
    Magos's Estrella Real were back-patched with `canUseAsBackground: true`
    to match (Spain's banner already had it; Puerto Rico's flag doesn't need
    it, already background-only via the older `collection_reward` path).
    Also confirmed as already-true, not a gap: a reward doc is NEVER
    chest-droppable regardless of reward shape, since it never carries a
    `rarity` field — `pickRandomItem`'s pool filter naturally excludes it.
  - **Collection-completion bonus: +10 Pass Cards, Dec 2026.** Alongside
    whichever single reward item a collection grants, completing ANY
    collection now also adds `increment(10)` to `users.passCards` (in
    `MisCofresPage.jsx`'s `handleOpen`, right after the existing
    reward-shape branch) — Scott's own call to start simple ("if they
    complete any collection, they just get 10 free passes") rather than
    per-collection admin-configurable quantities/guaranteed-rarity drops,
    which he's explicitly deferred to a later, more granular pass. See the
    Pass Card entry under "Planned ideas" above for what a Pass Card
    actually does and where it's spent. Surfaced in the chest-open reveal
    modal's existing "🎉 ¡Colección completa!" panel as a "🎫 +10 Pases"
    line, and as a read-only count on `/mis-recompensas`.
  - **Holiday Collections — Navidad AND Reyes Magos are both fully built**,
    3-1-1 pool + reward, using the mechanism above. `collection: 'navidad'`:
    commons `unlockable_avatar_christmas_tree`, `unlockable_avatar_gift`,
    `unlockable_avatar_snowman`; rare `unlockable_avatar_reno` (Reindeer);
    mega `unlockable_avatar_papa_noel` (Santa Claus) — all seasonal
    (`seasonStart: '11-15'`, `seasonEnd: '01-06'`). Reward:
    `unlockable_avatar_santa_hat` (Gorro de Papá Noel, the item that used to
    be a standalone droppable common — retagged: `rarity`/`weight`/season
    stripped, `rewardForCollection: 'navidad'` added). `collection:
    'reyes_magos'`: commons `unlockable_avatar_camello` (Camel),
    `unlockable_avatar_vela` (Candle), `unlockable_avatar_zapato` (a shoe
    left out for gifts, per the tradition); rare `unlockable_avatar_vasija_oro`
    (a jar of gold, one of the three gifts); mega `unlockable_avatar_rey_mago`
    (🤴, standing in for a wise king — no "three kings" emoji exists); same
    seasonal window as Navidad. Reward: new `unlockable_avatar_estrella_real`
    (🌟 "glowing star" — deliberately a different emoji/codepoint from the
    plain ⭐ generic "Estrella" standalone item, so the two don't look
    identical in a chest reveal).
  - **Cultural Collections roster**: Spain, Mexico, Costa Rica, Argentina,
    Puerto Rico, Guatemala, Honduras, Colombia. **Puerto Rico, Spain, and
    Colombia now have their full 3-1-1 droppable pools AND a working
    reward.** Puerto Rico's set:
    commons El Morro, Piragua, Tostones; rare Máscara de Vejigante; **mega
    is `unlockable_pet_coqui` (Dec 2026) — a `type: pet` doc, not an
    `avatar_accessory` like every other piece in this collection** (see the
    `pet`/`collection` notes under `unlockables` below for why a pet piece
    needed real code changes to count toward a set at all). Reward: Bandera
    de Puerto Rico (`unlockable_collection_puerto_rico`, the older
    `collection_reward` background-type path — Puerto Rico was never
    migrated to `rewardForCollection`, see that field's own note). Spain's
    set: commons
    `unlockable_avatar_paella`, `unlockable_avatar_guitarra_espanola`,
    `unlockable_avatar_toro` (ox emoji standing in for a bull — no bull
    emoji exists); rare `unlockable_avatar_flamenco` (Bailaora de Flamenco);
    mega `unlockable_avatar_jamon_iberico`. Reward:
    `unlockable_avatar_bandera_espana` (the item that used to be a
    standalone droppable common — retagged the same way as Santa Hat above:
    `rarity`/`weight` stripped, `rewardForCollection: 'espana'` added).
    **Colombia built, Dec 2026 — the first collection to use a PET as its
    reward**, confirming the pet-reward mechanism documented under
    "Companion Pets" below. `collection: 'colombia'`: commons
    `unlockable_avatar_colombia_cafe` (Café Colombiano ☕),
    `unlockable_avatar_colombia_arepa` (Arepa 🫓),
    `unlockable_avatar_colombia_acordeon` (Acordeón Vallenato 🪗); rare
    `unlockable_avatar_colombia_esmeralda` (Esmeralda Colombiana 💎); mega
    `unlockable_avatar_colombia_mascara_carnaval` (Máscara del Carnaval de
    Barranquilla — the 🎭 performing-arts-masks emoji standing in for an
    actual carnival mask, same "closest available emoji" convention as
    Spain's bull-standing-in-for-ox). Reward: `unlockable_pet_mariposa`
    (Mariposa 🦋, `type: 'pet'` tagged `rewardForCollection: 'colombia'`)
    — Colombia's real-world butterfly biodiversity plus the "mariposas
    amarillas" motif from *Cien años de soledad* made this an obvious fit
    once Scott asked for a pet-shaped reward to be possible at all. All 6
    pieces are full-color OpenMoji art (same convention as the other
    collections' commons), uploaded directly to Storage
    (`avatar_accessories/colombia_*.svg` / `pets/colombia_mariposa.svg`)
    via firebase-admin, same manual-download-token technique as every
    other directly-seeded icon in this file.
    Mexico, Costa Rica, Argentina, Guatemala, Honduras still need authoring
    from scratch — nothing built yet for any of them.
  - **New dedicated admin page: `src/admin/managers/ChestRewardsManager.jsx`**,
    route `/admin-secret-portal-chest-rewards`. Built because Scott
    explicitly asked for "just the chest item reward system" separated out
    — everything chest-droppable (`avatar_accessory`, `perk`,
    `collection_reward`, the `config/chests` tier/odds editor, and
    collections grouped with their pieces + reward side by side) lives
    here now; `UnlockablesManager.jsx` (`/admin-secret-portal-unlockables`)
    was trimmed down to ONLY `theme`/`avatar_style` (the two still
    points-gated, nothing to do with chests). The two pages cross-link to
    each other. A collection's pieces list shows each piece's rarity
    (switchable inline, same dropdown as before) and collection tag
    (editable inline too, via a small text input — clearing it back to
    blank makes a piece a standalone item again); the reward slot shows
    which kind it is (`fondo de avatar` vs `accesorio normal`) and warns in
    amber if a collection has pieces but no reward doc yet. The "+ Nuevo
    Ítem" form's "Es la recompensa de esta colección" checkbox is the only
    way to author a new `rewardForCollection`-shaped item — ticking it
    hides rarity/weight/season (a reward is never separately droppable) and
    repurposes the "Colección" field to mean "which collection this
    rewards" instead of "which collection this belongs to."
  - **Companion Pets — the mechanism is built, no pet content authored yet.**
    A brand-new `unlockables` type, `pet`, chest-droppable exactly like
    `avatar_accessory` (`rarity`/`weight`/`collection`/season fields, same
    pool-filter in `MisCofresPage.jsx`'s `handleOpen`) but with its own
    ownership list, `users.ownedPetIds` (plain membership array, no
    `accessoryCounts`/Trade Market integration — nobody's asked for pet
    trading). Students pick an equipped pet (or none) in `AvatarBuilderPage.jsx`'s
    new "Mascota" section, saved as `avatarConfig.petId`/`petImageUrl`
    (denormalized snapshot, same convention as `accessoryImageUrl`/
    `backgroundImageUrl`). **Critically, `StudentAvatar.jsx` renders a pet as
    a sibling element docked just past the avatar circle's bottom-right
    edge, NOT layered inside the circle like `accessoryImageUrl`** — this is
    the whole point of the feature, per Scott's own words: a worn accessory
    sits ON the avatar, a pet is "a separate thing they get to show off
    that's not actually on their avatar... not the bottom right corner"
    (where accessories already render). Required restructuring
    `StudentAvatar.jsx`'s markup so the circular, `overflow-hidden` avatar
    is now an INNER div with the pet as an outer sibling (previously
    everything lived inside the clipped circle) — `className` moved to the
    new outer wrapper, though no call site was actually passing one, so this
    was a safe, non-visible-elsewhere change. `ChestRewardsManager.jsx`'s
    "+ Nuevo Ítem" form has a "Mascota" type option (uploads to a new
    `pets/` Storage folder, not `avatar_accessories/`) — treated identically
    to `avatar_accessory` for every other field. **Update, Dec 2026 — this
    note is stale: pets are now authored** (Fénix, Gato, Perro, and Coquí —
    see the full roster + rarities under `unlockables` below; Coquí is the
    Puerto Rico pet this note originally said Scott wasn't sure about yet).
    Longer-term, Scott's own vision is richer than "equip one pet image" — a collection's
    reward might someday BE a pet instead of a plain accessory, and the
    wearable/background/pet choice for a reward item in general is still
    explicitly open (see the resolved-for-now reward note above) — this
    round only builds the pet AS A CHEST-DROPPABLE, EQUIPPABLE THING on its
    own, not any deeper tie-in to collections or reward-granting.
    **Resolved, Dec 2026 — a collection's reward CAN now be a pet.** Scott's
    ask: "I'd like a pet to be able to be awarded [as a collection reward]."
    A third reward shape alongside the existing accessory/background ones:
    a `type: 'pet'` doc tagged `rewardForCollection` (same convention as an
    `avatar_accessory` reward — no `rarity`/`weight`/`collection`, never
    itself chest-droppable), granted into `ownedPetIds`/`petCounts` exactly
    like a chest-won pet. `chests.js`'s `checkCollectionCompletion` checks
    this shape third (after accessory, before the older background type)
    and returns `__rewardKind: 'pet'`; `MisCofresPage.jsx`'s two grant
    branches and `tradeMarket.js`'s `buyListing` all got a matching
    `__rewardKind === 'pet'` case (mirroring the accessory branch's shape —
    combine into the SAME `arrayUnion` call when the just-granted/just-
    bought item is ALSO a pet, since reassigning the same payload key would
    otherwise clobber the earlier grant). `ChestRewardsManager.jsx`'s "Es la
    recompensa de esta colección" checkbox + the category select now show
    for `draft.type === 'pet'` too (not just `avatar_accessory`) —
    `accessorySlot`/`canUseAsBackground` stay accessory-only, since a pet
    has no corner-badge slot or background use. `ColeccionesPage.jsx` (Mi
    Pasaporte) checks `ownedPetIds` for a pet-shaped reward's completion
    state the same way. No pet-shaped reward has actually been authored
    yet — this is the mechanism, not new content.
  - **"Mi Pasaporte" built — a new student-facing page showing collection
    progress across ALL cultural/holiday sets in one place.** New
    `src/student/ColeccionesPage.jsx`, route `/mi-pasaporte`, linked from a
    new always-visible 🛂 icon in `Header.jsx` (same "always shown, not
    notification-gated" convention as the 🔄 Mercado icon next to it, since
    checking progress isn't tied to any pending count). Two sections on one
    page, not two separate pages or a hardcoded list — which section a
    collection lands in is **data-driven**, not hardcoded: a new field,
    `collectionCategory` (`'country'` default | `'holiday'`), lives on the
    collection's REWARD doc (`rewardForCollection`/`collection_reward`
    type, never on the 5 droppable pieces themselves) and is set via a
    dropdown in `ChestRewardsManager.jsx`'s "Es la recompensa de esta
    colección" checkbox section — a future collection just needs that one
    field, no code change, to land in the right section. Backfilled onto
    the 4 existing reward docs: `puerto_rico`/`espana` → `'country'`,
    `navidad`/`reyes_magos` → `'holiday'`. A collection's display label AND
    stamp image are **derived from its own reward doc's `label`/`imageUrl`**
    (e.g. Spain's stamp is literally "Bandera de España" repurposed) rather
    than a separately-authored "collection display name" field — this
    avoids a second place to maintain a name/image per collection, at the
    cost of a collection with no reward yet falling back to a humanized
    slug (`"reyes_magos"` → `"Reyes Magos"`) and a blank/placeholder stamp
    image. Per-collection card shows the stamp (full-color once ≥1 piece
    owned, grayscale/dim at zero), a small dot row (one per piece, green if
    owned) for an at-a-glance sense of what's missing, and an amber "🛂✅
    Completo"/"✨ Completo" ribbon once the reward itself is owned
    (`ownedAccessoryIds` for an accessory-shaped reward, `ownedCollectionRewards`
    for the older background-shaped one — mirrors `checkCollectionCompletion`'s
    own two-reward-shape logic in `chests.js`, read directly from
    `userData` here rather than re-deriving through that function, since
    this page needs it for every collection at once, not one grant event at
    a time). **Resolved**: `MisCofresPage.jsx`'s chest-open reveal modal now
    announces a collection completion in the moment it happens — `handleOpen`
    carries the `collectionReward` result through into `setResult` (it used
    to be discarded immediately after the grant write), and the modal shows
    an amber "🎉 ¡Colección completa!" panel with the reward's own
    image/label plus a link straight to `/mi-pasaporte`, right alongside the
    normal "¡Nuevo! {item}" reveal for the piece that was actually pulled.
  - **"Points until next chest" indicator — built, Dec 2026.** Scott's own
    ask: chests are new enough that "some might not even realize what's
    going on" — a live countdown makes the mechanic visible without having
    to explain it in class. Pure display derivation, nothing new written
    anywhere: `chests.js`'s new `getPointsUntilNextChest(userData)` reads
    the SAME `chestPoints`/`chestDayKey` pair `computeChestAward` already
    writes (treating a stale/missing `chestDayKey` as 0 points today, same
    day-boundary check `computeChestAward` itself does) and returns
    `100 - (chestPoints % 100)` (or `100` flat on an exact multiple, i.e.
    "a full chest away," never a confusing `0`). Correctly reflects a
    roll-over the moment `userData` refreshes — 5 points left, earns 20,
    lands on 115 → shows 85 for the next one, not a reset or a negative.
    `Header.jsx`'s 📦 badge is now **always visible** (it used to hide
    entirely with zero chests pending, which was itself part of the
    visibility problem) — a pending chest still wins and shows the existing
    pulsing "open me" treatment (count of how many waiting), but with none
    pending it shows this number instead, in a calmer non-pulsing style so
    it doesn't read as "chests you have." `MisCofresPage.jsx`'s own empty
    state (shown whenever `pendingChests.length === 0`) states the same
    number inline, so the one page that actually explains chests at all
    also carries live progress instead of just the static "sigue ganando
    puntos" line it had before.
  - **Resolved: Teacher Alert Log — built, Dec 2026.** New collection
    `chest_alerts` + `src/admin/managers/TeacherAlertLog.jsx`
    (`/admin-alert-log`, linked from the admin hub next to Boletos de
    Canción). Logged by a new `logChestAlertIfNeeded` helper in
    `MisCofresPage.jsx`, called (never awaited — a logging failure must
    never block or roll back the real reward grant) right before every one
    of `handleOpen`'s 6 `setResult` branches (no-item bonus, pet, pass_card,
    time_boost, perk, accessory), gated on `ALERT_RARITIES = new
    Set(['epic','legendary'])` — keyed off the tier's stable `config/chests`
    id, same convention as `song_ticket`'s legendary-only gating, so
    relabeling/reordering tiers in UnlockablesManager never silently changes
    what gets logged. Doc shape: `{ uid, studentName, course, section,
    rarity, itemLabel, itemKind, reviewed: false, createdAt }`. The admin
    page is a plain reverse-chronological feed (unreviewed on top, same
    pending/decided-split convention as `SongTicketQueue.jsx`) with a
    per-row "Marcar revisado" toggle — no auto-escalation, no email/push,
    just a log a teacher checks when they want to. No pending-count badge
    in `adminLinks.js`, same precedent as the song-ticket queue.
  - **Tiered Grade Bumps — built, Dec 2026.** The one piece that touches
    real grades, not just cosmetics/consumables — Learning Path segment
    `masteryThreshold` ONLY, never Recuperaciones' gate `passThreshold`
    (that's `near_miss_pass`'s job, a separate mechanic, see its own entry
    above). **Final percent-per-tier scheme matches `near_miss_pass`'s own
    tiers exactly, not the earlier 5/10/15/25 draft**: Rare 10%, Mega 15%,
    Epic 20%, Legendary 25% (Scott's own framing: "same percent boosts per
    tier of the practice gate before a reassessment"). Both open design
    questions from the earlier draft are now resolved: **one-time-use**
    (same `perkTokens`/`arrayRemove` shape as `skip_segment`, not a session
    window like `double_points` — there's nothing to leave "armed," it only
    ever applies to the exact segment attempt that just failed), and
    **no special Schoology handling** — a bumped pass is written through the
    exact same `podIndex`/`segmentIndex` pointer-advance a real pass would
    produce, and since a Dominio path's percent-complete is purely derived
    from that pointer (`learningPathProgress.js`'s `getUnitSummary`, no
    per-segment score stored anywhere), it's structurally indistinguishable
    from a natural pass to every downstream reader, Schoology export
    included — nothing extra to flag or store.
    New perk kind `grade_bump`, catalog docs carry `boostPercent` (same
    conditional-field convention in `ChestRewardsManager.jsx` as
    `tolerancePercent`/`durationMinutes`+`multiplier`, both at creation and
    via `handleUpdatePerkParam`). Redemption lives entirely in
    `StudentLearningPath.jsx` (NOT `WorkoutEngine.jsx` — `masteryThreshold`'s
    pass/fail check happens in `onComplete`, one level up): a new
    `lastFailedAttempt` state (`{segId, score, masteryThreshold}`, in-memory
    only, set on a failing `onComplete` branch and cleared on a pass) feeds
    `gradeBumpEligible` (token held + the failed segment's own score plus
    the token's `boostPercent` would actually clear its `masteryThreshold`)
    — only then does a "📈 Usar Bono de Nota (+N%)" button appear right on
    the failure's own feedback modal. `handleUseGradeBump` mirrors
    `handleSkipSegment`'s exact write shape (`nextSegmentPointer` +
    `buildGradedProgressNode` + a merge-write advancing the pointer,
    `perkTokens: arrayRemove(token)`) — no points re-awarded (the original
    failed attempt already paid its practice points once).
  - **Pass Card — built, Dec 2026.** Note the naming collision this replaced:
    an EARLIER draft of this plan used "Pass Cards" to mean new drop
    sources/quantities for the existing `skip_segment` perk (whole-segment
    auto-complete) — Scott confirmed the 1 Rare / 3 Mega / 10 Epic / 25
    Legendary scheme is for the NEW mechanic below, and `skip_segment` is
    "a whole different thing" he wants earnable from Epic or Legendary only.
    **Also discovered while wiring this: despite all five perk mechanics
    being fully coded (`perkRedemption.js`, `perkMultiplier.js`,
    `perkStreakFreeze.js`, the perk branch in `MisCofresPage.jsx`'s
    `handleOpen`), the live `unlockables` collection had ZERO `type: 'perk'`
    docs before this round** — every `perk` example in this file up to now
    was illustrative JSON, never actually written to Firestore, so
    `near_miss_pass`/`double_points`/`streak_freeze`/`song_ticket` have
    never actually been chest-droppable in production (nothing to drop from
    an empty pool). `skip_segment` is in the same boat — the "currently
    Legendary-only" phrasing in earlier drafts of this file described
    aspirational intent, not a real catalog doc. Fixed only for what this
    round covers: 4 real `pass_card` docs (rare/mega/epic/legendary ×
    1/3/10/25) and 2 real `skip_segment` docs (epic, legendary) were created
    directly in Firestore. **Update, Dec 2026 — backfilled the remaining
    four on Scott's go-ahead**: `near_miss_pass` (rare, `tolerancePercent:
    10`), `double_points` (4 separate tiered docs — see "Point Multipliers
    by chest tier" above for the final Rare/Mega/Epic/Legendary scheme),
    `streak_freeze` (rare, pure insurance with no academic upside, so kept
    at a modest tier rather than something rarer), `song_ticket`
    (**legendary-only** per Scott's correction, not the common tier this
    session first guessed — see its own entry above for what a legendary
    pull specifically means). `streak_freeze`'s rarity was this session's
    own judgment call, not something Scott specified — freely re-tagged via
    `ChestRewardsManager.jsx`'s inline rarity dropdown, same as any item.
    All 6 perk kinds now have a real catalog doc and are genuinely
    chest-droppable for the first time. **Also built: inline editors for a
    perk's own mechanic fields** (`tolerancePercent`, `durationMinutes`+
    `multiplier`, `passCardQty`), not just rarity — these used to be
    create-only, so adjusting e.g. `near_miss_pass`'s tolerance meant
    deleting and recreating the doc. `handleUpdatePerkParam(item, field,
    rawValue)` mirrors `handleUpdateRarity`'s shape generically across all
    three fields. **Also built: in-place image replacement** — a "🖼️
    Reemplazar imagen" toggle on every `avatar_accessory`/`pet` row (and on
    a collection's reward item, shown in its own separate block) expands an
    `ImageUploadField` bound to `handleUpdateImage(item, newUrl)`, which just
    updates `imageUrl` on the SAME doc id. It also updates the copy of the
    picture saved inside the avatar of everyone wearing the item
    (`updateWornImages`); before that, replaced art kept showing the old picture
    everywhere but `/mi-avatar`, which reads the catalog. This is the answer to "can I
    replace an item in a collection without deleting it" — swapping the
    artwork this way never orphans a student who already pulled/owns that
    piece (unlike delete-and-recreate, where a collection's required-pieces
    list is computed live from whatever currently carries its `collection`
    tag, so deleting a piece silently drops anyone who'd already collected
    it from counting toward the set). Deleting and recreating is still the
    only path for retitling what an item actually IS (a different
    `targetId`/mechanic) — this only replaces the art on an existing one.
    The real Pass Card: `users.passCards` (plain number, not a `perkTokens`
    entry — there's nothing per-use worth remembering, so no tolerance/
    duration/params to carry) is spent via `src/utils/passCard.js`'s
    `redeemPassCard(uid)` (plain read-then-decrement, not a `runTransaction`
    — self-serve/single-party like `perkRedemption.js`, not peer-to-peer like
    the Trade Market). Redeeming shows a "🎫 Usar Pase (N)" button inside
    `WorkoutEngine.jsx` on any unanswered question — clicking it marks that
    question correct (same `attempts`/score accounting as a genuine correct
    answer, no `retries` penalty) and reveals the canonical right answer
    generically in the shared feedback panel (reusing `currentQ.correctAnswer`
    under a new `usedPass` condition, rather than reaching into every
    question type's own interactive sub-state — `matching` gets its own
    small pairs-list reveal since it has no single `correctAnswer` string).
    **Wiring it only into `WorkoutEngine.jsx` is what makes the lockout rule
    below hold automatically, with no extra guard needed**: `WorkoutEngine` is
    what both `StudentLearningPath.jsx` (Ruta de Aprendizaje) and
    `Recuperacion.jsx` (the gate-practice `phase === 'session'`) render, but
    `ReassessmentEngine.jsx` (the real graded reassessment exam) has its own
    entirely separate question UI and never touches `WorkoutEngine` at all —
    so Pass Cards reach every practice/gate context and structurally cannot
    reach a live reassessment attempt. Drops from Rare/Mega/Epic/Legendary
    chests (1/3/10/25, via the `pass_card` catalog docs above — a
    `MisCofresPage.jsx` perk-branch special case grants `passCards` by
    `increment(picked.passCardQty)` directly rather than pushing a
    `perkTokens` entry, since there's nothing per-use to remember), on top
    of the flat +10 on any collection completion (see
    `checkCollectionCompletion` note above). `ChestRewardsManager.jsx`'s
    perk form shows a "Cuántos pases otorga" quantity field only when
    `targetId === 'pass_card'`, same conditional-field convention as
    `tolerancePercent`/`durationMinutes`+`multiplier`.
  - **`skip_segment` ("Saltar un Segmento") per-tier quantity, Dec 2026.**
    Scott's call: Legendary grants 2 skip-a-segment uses per pull, Epic
    stays at 1. Unlike `pass_card`, `skip_segment` is still tracked the
    original way — one `perkTokens` array entry per use, redeemed via
    `arrayRemove` (see `StudentLearningPath.jsx`'s skip button) — so
    "grants 2" means pushing 2 separate token entries from one chest pull,
    not a counter field. New generic field: a catalog doc's own `tokenQty`
    (defaults to 1 when absent, so every other existing perk is unaffected)
    read in `MisCofresPage.jsx`'s generic perk branch, which now builds
    `Array.from({length: tokenQty}, () => ({...}))` and `arrayUnion(...tokens)`
    instead of pushing a single token. `ChestRewardsManager.jsx` shows a
    "Cuántos saltos otorga" field only for `targetId === 'skip_segment'`,
    both at creation and as an inline editor (same `handleUpdatePerkParam`
    convention as `passCardQty`/`tolerancePercent`) — freely reusable for
    any other perk kind that ever wants multi-grant tiering, not hardcoded
    to `skip_segment` specifically.
  - **Chest Rewards Manager item lists now sort, Dec 2026.** Every item row
    (a collection's own pieces, and the flat "Ítems Sueltos" list) used to
    render in whatever arbitrary order Firestore returned — with 70+ total
    catalog docs and zero grouping, a just-added item was genuinely hard to
    spot, which is also how a mislabeled duplicate can go unnoticed (it
    doesn't land next to the real item it was meant to match). Fixed with
    `byTypeThenLabel` (type order: `avatar_accessory` → `pet` → `perk`, then
    `label.localeCompare` within each type) applied to `standaloneItems` and
    to every collection's own `pieces` array.
  - **`near_miss_pass` ("Pase de Casi-Aprobado") tiered tolerance, Dec 2026
    — resolves the mislabeled-doc flag above.** Scott's call: 4 real tiers
    instead of 1, each a different `tolerancePercent` ("boost"): Rare 10%,
    Mega 15%, Epic 20%, Legendary 25%. The mislabeled doc (`Mv4G7XWpOOsgjtY7HShx`
    — labeled "Pase de Casi-Aprobado" but actually wired as `pass_card`) was
    exactly what he'd meant to create: fixed in place (`targetId` corrected
    to `near_miss_pass`, `tolerancePercent: 15`, no doc recreated) to become
    the Mega tier. Epic and Legendary are new docs. No code change needed —
    `redeemNearMissPass` already reads whichever tier's own
    `tolerancePercent` won the pull.
  - **Time Boosts — built, Dec 2026.** New perk kind `time_boost`: 1 in
    Rare, 3 in Mega, 10 in Epic, 20 in Legendary, each +30 seconds. Shaped
    exactly like Pass Card (see its own note under `users` below) rather
    than a `perkTokens` entry — a flat counter, `users.timeBoosts`, since
    every boost is a fixed amount with nothing per-use worth remembering.
    New `src/utils/timeBoost.js`'s `redeemTimeBoost(uid)` (plain
    read-then-decrement, same low-stakes risk tolerance as
    `passCard.js`/`perkRedemption.js` — not a transaction). Spent from a
    "⏱️+30s (N)" button in `WorkoutEngine.jsx`, shown only while
    `isSpeedRound` and `timeLeft > 0`, right next to the countdown clock —
    clicking it calls `setTimeLeft((prev) => prev + TIME_BOOST_SECONDS)`
    directly, with no effect on grading/question state at all (unlike Pass
    Card, which also marks the current question correct). Being wired only
    into `WorkoutEngine.jsx` is what satisfies the lockout rule below for
    free, the same way Pass Card already does — `ReassessmentEngine.jsx`
    (the real graded reassessment) never renders `WorkoutEngine`, so a Time
    Boost structurally can't reach it, while it DOES reach both a Learning
    Path/Practice Circle speed-round segment and the Recuperaciones gate
    practice (`Recuperacion.jsx`'s `gateSegment` sets `isSpeedRound: true`
    and renders the same `WorkoutEngine`). `MisCofresPage.jsx`'s
    `handleOpen` grants it via a `targetId === 'time_boost'` special case
    (`increment(picked.timeBoostQty)`), mirroring the `pass_card` branch
    exactly; `ChestRewardsManager.jsx` got a matching `timeBoostQty`
    conditional field (create-time + inline `handleUpdatePerkParam` editor)
    and a `PERK_KIND_OPTIONS` entry; `MisRecompensasPage.jsx` shows the
    count read-only (same convention as Pass Cards there — never
    used/spent from that page). 4 real catalog docs seeded directly via
    `addDoc`, same as every other perk kind's backfill.
  - **Point Multipliers by chest tier — built, Dec 2026.** Scott's confirmed
    (and final) scheme, NO Common tier: Rare 1.5x/10min, Mega 1.5x/15min,
    Epic 2x/10min, Legendary 2x/15min — four separate `double_points`
    `unlockables` docs, one per tier, each with its own `durationMinutes`/
    `multiplier` (an earlier draft of this note also listed a Common
    1.5x/5min tier; Scott's exact wording this round omitted Common
    entirely, so `double_points` does NOT drop from Common chests). No code
    change was needed for the mechanic itself (`perkMultiplier.js` already
    just reads whatever the winning doc's own fields say) — only authoring
    the 4 catalog docs, each via `addDoc` at the admin SDK level.
  - **Reassessment power-up lockout**: no pass cards, time boosts, or any
    power-up may be used DURING a reassessment itself — only during the
    practice that unlocks the reassessment gate (confirmed again by Scott:
    "I do mean the gatekeeping practices, not actual assessments ever").
    `perkRedemption.js`'s `near_miss_pass` already only ever touches
    `recuperaciones` (the gate quiz), never a live reassessment attempt;
    Pass Card and Time Boost (both above) are consistent with this by
    construction, since both only ever live inside `WorkoutEngine.jsx`.
  - **Reassessment Gate Reductions — built, Dec 2026.** New perk kind
    `gate_reduction`: Rare -5 questions, Mega -10, Epic cut in half,
    Legendary full one-time bypass. Distinct from `near_miss_pass` (which
    fakes a passing SCORE on an existing attempt) — this instead shrinks the
    gate's own required-question count up front, or (Legendary) skips the
    practice session entirely. Shrinks `pod.gateConfig.questionCount`
    specifically — the only real "how many questions does the gate ask"
    field in the schema (`reassessment_configs` has no single `questionCount`
    of its own; its count is implicitly the sum of its `groups`/
    `sentenceBlocks`/`vocabBlocks` counts, and is never touched by this perk
    — only the practice GATE shrinks, never the real reassessment exam,
    consistent with the lockout rule above).

    Catalog docs carry `reductionType` (`'flat'`|`'percent'`|`'bypass'`) +
    `reductionAmount` (meaningless for `bypass`) — a third mechanic-params
    shape alongside `tolerancePercent`/`boostPercent`/`durationMinutes`+
    `multiplier`, same conditional-field convention in
    `ChestRewardsManager.jsx` (a `GATE_REDUCTION_TYPE_OPTIONS` select at
    creation time, `reductionAmount` alone editable inline afterward via
    `handleUpdatePerkParam` — `reductionType` itself is fixed once created,
    same as every perk's `targetId`).

    Redemption lives entirely in `Recuperacion.jsx`, not a shared helper for
    the flat/percent case — only `bypass` needed a real Firestore write
    (`perkRedemption.js`'s new `applyGateBypass`, mirroring
    `redeemNearMissPass`'s own write shape minus the tolerance/bestScore
    check, since a bypass doesn't care how close — or whether — a prior
    attempt exists). A flat/percent token is **never consumed just by being
    selected** — only the instant the student actually starts an attempt
    with it applied (`handleStartWithReduction`: `arrayRemove` the token,
    stash its `params` in local `appliedReduction` state, then start the
    session), so leaving the page before pressing "Comenzar Intento" never
    silently wastes it. `appliedReduction` is deliberately NEVER persisted —
    it only has to survive for the one attempt about to be played, and the
    token's removal from `perkTokens` is already the lasting record that it
    was spent. The gate's own `gateSegment` memo computes an
    `effectiveQuestionCount` (flat: `base - amount`, floor 1; percent:
    `round(base * (1 - amount/100))`, floor 1) and feeds that into the EXACT
    SAME `Math.max(effectiveQuestionCount, conceptCount)` formula the
    `fullCoverage` floor already used — only `questionCount` itself shrinks,
    `conceptCount` is untouched, so this can't re-trigger the
    `targetTenseCounts`-vs-gate-inflation landmine fixed above (that bug was
    about `total_questions` growing past what `tenseForSlot` was sized for;
    this only ever shrinks the OTHER input to the same `Math.max`, never
    grows anything). `appliedReduction` resets to `null` on `handleGateComplete`
    (so it can't silently re-apply to a later attempt for free) and on
    leaving/reopening a circle (`backToList`/`openCircle`).

    `MisRecompensasPage.jsx` lists held tokens read-only (same convention as
    `skip_segment`) via a shared `describeGateReduction(params)` helper in
    `perkRedemption.js` (reused by both pages for identical wording),
    pointing the student to Recuperación to actually spend one — the "Usar"
    buttons themselves live on `Recuperacion.jsx`'s gate-practice screen,
    right next to "Comenzar Intento", since that's the only place the
    circle's own `gateConfig`/`selectedCircle.id` context already exists.
    4 real catalog docs seeded via `addDoc`, same one-off-script convention
    as every other perk kind's backfill.

## `users.adminPlayMode` — Scott's own account earns real points, Dec 2026

Every point/progress-award call site in the app has always hard-skipped
for `role === 'admin'` (so a teacher previewing content never racks up a
fake score) — Scott asked to experience the site the way a student does on
his own account specifically: earn points, open chests, see his own
Learning Path progress, trade — while keeping every other admin-only
bypass (jump to any pod regardless of lock state, the Calentamiento admin
skip button, no minimum-wait timer on Curiosidades) exactly as it is.

Fixed with a new `users.adminPlayMode` boolean + a single shared helper,
`isAdminPreview(userData)` in `pointsHelper.js`:
```js
export const isAdminPreview = (userData) =>
  userData?.role === 'admin' && !userData?.adminPlayMode;
```
This — not a plain `role === 'admin'` check — is now what every
point/progress-award gate tests: `pointsHelper.js`'s own `awardPoints`
(the shared chokepoint), plus the 3 engines that historically bypass it
with their own hand-rolled copy (`CalentamientoEngine.jsx`,
`CuriosidadQuizEngine.jsx`, `StudentLearningPath.jsx` — see the "4 places,
not 1" pattern documented elsewhere in this file), plus
`PracticeCardEngine.jsx`/`ReadingCardEngine.jsx`/`MusicaEngine.jsx`, which
all call the shared `awardPoints()` but ALSO had their own outer
`role === 'admin'` gate wrapping the `completed`/`grade` write itself (so
fixing only `awardPoints` wouldn't have been enough — the grade/progress
write never would have run to call it). **Every one of these is a
point/progress-WRITE gate, never a navigation/preview gate** —
`StudentLearningPath.jsx`'s pod/segment-lock bypass (`podLocked = !isAdmin
&& ...`, `canClick: isAdmin || ...`, the "ADMIN" badge), the Calentamiento
skip button, and the Curiosidades minimum-wait-timer bypass all still key
off the plain `isAdmin` boolean, completely untouched — an admin with
`adminPlayMode` on keeps every one of those abilities AND now also earns
real points/chests/progress for whatever they actually complete.

An admin account with `adminPlayMode: true` is still structurally excluded
from every leaderboard/Hall of Fame view regardless — those already filter
`where('role', '==', 'student')`, so this needed no change at all.

**The oldest accounts, Scott's included, have no `uid` stored in their
`users` doc.** Pages check `userData.uid` before saving and skip silently
without it, so `AuthContext` fills it in from the doc id (`profileFrom`). A
script reading `users` directly must use the doc id too.

There's no admin UI toggle for this yet — it's set directly on a user doc
(a one-off script was used to flip it on Scott's own account). If a second
admin ever wants the same experience, the same one-field write is all
that's needed; there's no reason this couldn't grow a small settings
toggle later if it comes up again.

## Scope decisions made on purpose (don't "fix" these without asking)

- **Preferred name** (`src/utils/studentDisplay.js`, `getDisplayName`) is
  wired into the Seating Chart family ONLY (manager, print view, seat-pick
  prompt) — explicitly not the Gradebook, leaderboards, or Schoology
  export. If a future request wants it elsewhere, that's a new scope
  decision, not a bug.
- **Admin preview-as-student** (`Dashboard.jsx`, `PREVIEW_SECTIONS`) only
  offers `1B`, `4A`, `4B` even though Scott's roster has other sections —
  those three are the only ones that matter for previewing.
- **`s2_condicional`/`s4_condicional` (`learning_paths`) deliberately
  excludes si-clauses** (hypothetical "si + imperfecto de subjuntivo,
  condicional" constructions) — Pod 2's sentences are plain standalone
  conditional usage only (politeness, wishes, condicional de
  probabilidad), with every sentence checked to contain no `si` at
  build time. Si-clauses are planned as their own separate path later —
  don't merge them into this one.

## Firestore collections (the ones that come up most)

Full field-level shapes, required vs. optional fields, and a real example
document per collection live in **"Firestore data shapes"** below — read
that before generating JSON to write via `scripts/firestore-write.js`. This
table stays as a quick index.

| Collection | Keyed by | Notes |
|---|---|---|
| `musica` | doc id (song) | `dias`/`course` *should* be arrays — see the blank-screen landmine above |
| `practice_pods` | path id | `pods[]`, each with `segments[]` |
| `learning_paths` | path id | graded "Dominio" pods |
| `reassessment_configs` | `${pathId}__${podId}` | gate + reassessment content config |
| `reassessment_attempts` | `${uid}__${circleId}` | includes `enteredInGradebook` flag |
| `curriculum_tracks/evaluaciones_master` | single doc | the Evaluaciones Sequencer |
| `users` | uid | `course`, `section`, `independent`, `preferredName` |
| `calentamientos` | doc id | verb warm-ups, see schema above |
| `sentence_bank` | doc id | grammar/vocab-in-context sentences, tagged for Learning Path distractor pools |
| `verbs` | bucketed (`items.<verbId>`) | conjugation tables; `tenses.<tense>.<subject>.{target,english}`; informal tú commands often empty (no auto-deriver, see above) |
| `verbGroups` | doc id | named verb groups (e.g. "ar stem-changers") a Learning Path `verb` segment can assign as a whole via `verbIds` |
| `grammar_chapter_indexes` | `${course}_cap${chapter}` | curated ordered `noteIds[]` referencing `grammar_pages`, grouped by category on the student chapter page |

## Firestore data shapes

This section documents the on-disk shape of every Firestore collection the
app actually reads/writes, as ground-truthed against the admin
uploader/manager that writes each one, cross-checked against the
student-facing engine that reads it. It exists so a script can validate
generated JSON against real shapes before writing to Firestore. Where a
collection is a singleton doc holding a nested map rather than one-doc-per-item,
that's called out explicitly.

**Bucketing schemes in play** (two different ones — don't conflate them):
1. **Hash-bucketed** (`src/utils/firestoreCache.js`'s `getBucketId`): used only by
   `verbs`. An item's bucket doc id is deterministic — `bucket_${hash(itemId) % 64}`
   — and the bucket doc holds `{ items: { [itemId]: {...data} } }`. A writer must
   write a real nested object (`{ items: { [id]: payload } }`), never a dot-string
   key (`{ [\`items.${id}\`]: payload }`) — under `setDoc(..., {merge:true})` a
   dotted top-level key is taken literally as one field name, not a path into
   `items` (that only happens with `updateDoc`). Read via
   `getCachedBucketedCollection`/`getCachedBucketedItem`.
2. **Single-bundle-doc** (`fetchBundledArray` pattern): used by `destacado_diario`,
   `curiosidades`, `image_cards`, `juego_senordle` — ALL items live in one doc with
   id `_bundle`, shaped `{ items: { [itemId]: {...data} } }`. No hashing, no
   64-way split — genuinely one document for the whole collection. Same
   dot-string-key footgun as above applies here too. All four of these
   collections carry a repair tool (`repairSplitBucketFields`) for exactly that
   mistake.

---

### Vocab & Verbs

### `vocabulary`
**Keyed by:** `${slugify(textbook)}_${slugify(palabra)}` (e.g. `descubre_1_brindar`) — built by `buildWordId` in `VocabVault.jsx`. Re-pasting the same textbook+palabra pair **silently overwrites** the existing doc (`setDoc`, no existence check), unlike the single-word editor which confirms first.
**Required fields:**
- `palabra` (string) — the Spanish word/phrase
- `traduccion` (string) — English translation
- `definiciones` (object) — `{ nivel1: string[], nivel2: string[], nivel3: string[] }`, each a list of alternate-phrasing definitions at that reading level
- `metadata` (object):
  - `textbook` (string) — must exactly match (or Vocab Vault/`textbookAccess.js`'s whitespace-tolerant helpers only) one of `TEXTBOOK_ORDER` in `src/utils/textbookAccess.js`: `'Descubre 1'`, `'Descubre 2'`, `'Descubre 3'`, `'Reporteros 4'`. Retyping a new spelling silently creates an invisible second "book" everywhere else that does exact/trim-only matching (`FormLearningPath.jsx` book dropdown, Baking Station, `publishChapters`).
  - `secciones` (string[]) — e.g. `["9.1"]`. **Array, not a string.** `"<chapter>.referencias"` marks a non-quizzed reference section (excluded from bakes/Learning Path).
  - `tipo` (string) — e.g. `"verbo"`, `"sustantivo"`
  - `evaluacion` (boolean) — `false` excludes the word from graded bakes; missing/undefined still bakes in (only an explicit `false` excludes).
**Optional fields:**
- `usage_tags` (string[]) — e.g. `["tema:celebraciones"]`
- `alt_answers` (string[]) — accepted synonym answers
- `metadata.ib_tags` (string[])
- `lastUpdated` (server timestamp) — auto-set on import
**Example:**
```json
{
  "palabra": "brindar",
  "traduccion": "to toast (drink)",
  "definiciones": {
    "nivel1": ["To toast. Raising a glass to say cheers.", "To toast. Queremos brindar por la felicidad de los novios."],
    "nivel2": ["Es la acción de levantar tu vaso de champán o vino para celebrar la salud y la alegría de otras personas."],
    "nivel3": ["Manifestar, al ir a beber, el bien que se desea a alguien o la satisfacción por algo."]
  },
  "usage_tags": ["tema:celebraciones", "tema:interacciones"],
  "alt_answers": [],
  "metadata": {
    "textbook": "Descubre 1",
    "secciones": ["9.1"],
    "tipo": "verbo",
    "evaluacion": true,
    "ib_tags": ["Organización social"]
  },
  "lastUpdated": "2026-09-14T13:02:11.000Z"
}
```
No validation on bulk import (`VocabVault.jsx`'s Importer tab) — a missing `palabra`/`textbook` still writes a malformed-id doc. Omit `id`/`lastUpdated` on import (auto-generated). The legacy `/admin-secret-portal-vocab` "Vocab Uploader" (`src/admin/uploaders/VocabUploader.jsx`) writes the same collection but expects an entirely different nested-by-section wrapper shape and is stale/unmaintained — never use it.

**Landmine: a doc's own Firestore path id and its internal `id` field can disagree.** Discovered building the Descubre 2 chapter 5 content: ~23 of those docs have an ACCENTED path id (e.g. `descubre_2_el_cajero_automático`) rather than the usual accent-stripped slug most docs use (`descubre_2_el_cajero_automatico`), and some of those same docs' own stored `id` field inside the document body is the (wrong, stripped) version — a leftover from however they were originally created/edited. A script that builds `{id: d.id, ...d.data()}` has the field order backwards for this case: the spread's stale internal `id` silently overwrites the real path id. Build it as `{...d.data(), id: d.id}` instead (path id last) whenever reading this collection directly with a script. Also never guess/slugify a word's id from its `palabra` — query the real doc and use `d.id`. A `learning_paths`/`practice_pods` segment's `introduced_concepts[].id` built from a guessed id silently resolves to nothing at runtime (same silent-failure shape as the informal-tú-commands gotcha above) — zero questions drawn, no error shown anywhere. **This same mistake bit again building Reporteros 4 Unidad 5**: a lookup for "el suelo"/"el sueño" (words repeating from Unidad 4) using the backwards field order returned the doc's own stale internal `id` (`reporteros4_u4_el_suelo`), not its real path id (`reporteros4_el_suelo`) — caught only because the follow-up `.doc(id).update(...)` call came back "not found." **Also: id-prefix conventions are NOT consistent across Reporteros 4 batches** — Unidad 3 uses the real `buildWordId` formula (`reporteros_4_<slug>`), Unidad 4 uses a bare `reporteros4_<slug>` (no underscore before the 4, sometimes with the accent kept, e.g. `reporteros4_el_sueño`), and the Unidad 5 batch built this session used yet a third scheme (`reporteros4_u5_<slug>`) for collision-safety — don't assume any one pattern when looking up an existing Reporteros 4 word; query by `palabra` and read the real `d.id`.

**Fixed landmine (was live, now resolved): `definiciones.nivelN` used to have two incompatible shapes in the wild.** The correct, canonical shape (confirmed by the live `VocabVault.jsx` editor's own example JSON and its save path) is an **array of strings**, e.g. `nivel1: ["English definition.", "Un ejemplo en español."]` — typically 1-2 elements, with a 2-element array commonly split as `[definition, example sentence]`. A large number of words across BOTH `Descubre 2` and `Reporteros 4` (1,307 docs total, found by scanning the whole `vocabulary` collection — not just the one Reporteros 4 Unidad 4 batch where this was first spotted) had been mistakenly authored with `nivelN` as an **object** instead — `{ definition: "...", context: "..." }`. `VocabVault.jsx`'s `openEditor` still has a defensive comment and special-case branch for this, because without it, opening one of those words in the real editor showed an empty textarea and **silently wiped the definition and context on save** (the save path always writes back the array shape). **All 1,307 docs were converted to the correct array shape in one pass** (pre-fix state backed up to `backups/` — gitignored, local-only, not in version control). That editor fallback branch is now dead code (nothing left to trigger it) but was deliberately left in place as a harmless safety net rather than removed. Going forward: always author new vocab content with the array-of-strings shape, never the object shape — if this regresses, it's a sign something (a script, an AI-assisted import) reintroduced the old broken pattern.

### `vocab_bundles`
**Keyed by:** `${book.replace(/\s+/g,'_').toLowerCase()}_ch${chapter}` (e.g. `reporteros_4_ch1`). Published (not hand-authored) by `VocabVault.jsx`'s "🚀 Sync Chapter Bundles" button (`publishChapters`), which compiles `vocabulary` into one read-optimized doc per textbook+chapter.
**Required fields (all auto-generated, never hand-written):**
- `textbook` (string), `chapter` (string), `wordCount` (number)
- `words` (array) — full snapshot of every matching `vocabulary` doc (including its `id`)
- `lastUpdated` (server timestamp)
**Example:**
```json
{
  "textbook": "Descubre 1",
  "chapter": "9",
  "wordCount": 2,
  "words": [
    { "id": "descubre_1_brindar", "palabra": "brindar", "traduccion": "to toast (drink)", "metadata": { "textbook": "Descubre 1", "secciones": ["9.1"] } }
  ],
  "lastUpdated": "2026-09-14T13:05:00.000Z"
}
```
**Learning Path's vocab lookup only reads this published collection, never `vocabulary` live** — bulk-importing new words with no Sync afterward means they never show up in the Pod Builder/Generator. A textbook rename changes this doc's id on the next Sync, orphaning the old one (mitigated by rewrite-then-prune) and can leave `curriculum_tracks/vocab_master` pointing at a dead id (fixed by VocabSequencer's "🔧 Reparar IDs Obsoletos").

### `vocabPaths`
**Keyed by:** `path_${Date.now()}` (admin-chosen on create).
**Required fields:**
- `name` (string)
- `steps` (array) — `{ textbook: string, section: string ('all'|'chapter_N'|a subsection id), id: number }`
- `lastUpdated` (server timestamp)
**Example:**
```json
{ "name": "New Class Cohort", "steps": [{ "textbook": "Descubre 1", "section": "chapter_9", "id": 1732650000000 }], "lastUpdated": "2026-09-14T13:10:00.000Z" }
```
Used only as a Vocab Vault "preset sequence" convenience for baking Calentamientos — not read by any student-facing engine.

### `dailyVocabWarmups`
**Keyed by:** auto-id (`addDoc`).
**Required fields:**
- `name` (string)
- `course` (string) — `'s2'`|`'s4'`
- `sequence` (array) — `{ vocabId, palabra, traduccion, textbook, secciones (comma-joined string) }` per word drawn
**Optional fields:**
- `dia` (number|null) — `null` = unscheduled "banco" item (never shown to students until a teacher assigns a día)
- `pathId` (string) — associated `vocabPaths` id
- `createdAt` / `lastUpdated` (server timestamp)
**Example:**
```json
{
  "dia": 12,
  "name": "Descubre 1 Cap. 9 — Repaso",
  "course": "s2",
  "pathId": "",
  "sequence": [{ "vocabId": "descubre_1_brindar", "palabra": "brindar", "traduccion": "to toast (drink)", "textbook": "Descubre 1", "secciones": "9.1" }],
  "createdAt": "2026-09-10T12:00:00.000Z",
  "lastUpdated": "2026-09-14T13:12:00.000Z"
}
```

### `verbs`
**Keyed by:** hash-bucketed (see top of section) — `bucket_${getBucketId(verbId) % 64}` holding `{ items: { [verbId]: {...} } }`. `verbId = slugify(infinitivo)`, e.g. `tener`. **Always write through the bucket** (`VerbEditor.jsx`'s save path never creates a standalone doc for a new verb).
**Required fields (per verb item):**
- `palabra` (string) — the infinitive, as typed
- `translations.infinitivo` (object) — `{ target: string, english: string }`
- `tenses` (object) — `{ [tenseId]: { [subjectId]: { target: string, english: string } } }`. `tenseId` must be one of `VERB_TENSES` in `src/utils/verbTenses.js` (19 ids: `presente`, `pretérito`, `imperfecto`, `futuro`, `condicional`, `pretérito_perfecto`, `pluscuamperfecto`, `futuro_perfecto`, `condicional_perfecto`, `presente_progresivo`, `imperfecto_progresivo`, `subjuntivo_presente`, `subjuntivo_imperfecto_ra`, `subjuntivo_imperfecto_se`, `subjuntivo_perfecto`, `pluscuamperfecto_subjuntivo_ra`, `pluscuamperfecto_subjuntivo_se`, `imperativo_afirmativo`, `imperativo_negativo` — plus `participio_pasado`, accepted ONLY by the Calentamiento bulk uploader, not a real conjugation paradigm). `subjectId` must be one of `VERB_SUBJECTS`: `yo`, `tú`, `él_ella_ud`, `nosotros`, `vosotros`, `ellos_ellas_uds`. A cell with a blank `target` is dropped entirely at save time rather than stored empty.
**Optional fields:**
- `tags` (string[]) — lowercased, deduped
- `lastUpdated` (ISO string)
**Example (one verb item, i.e. one entry inside a bucket doc's `items` map):**
```json
{
  "id": "tener",
  "palabra": "tener",
  "translations": { "infinitivo": { "target": "tener", "english": "to have" } },
  "tenses": {
    "presente": {
      "yo": { "target": "tengo", "english": "I have" },
      "tú": { "target": "tienes", "english": "you have" },
      "él_ella_ud": { "target": "tiene", "english": "he/she/you (formal) have" },
      "nosotros": { "target": "tenemos", "english": "we have" },
      "ellos_ellas_uds": { "target": "tienen", "english": "they/you all have" }
    },
    "imperativo_afirmativo": { "tú": { "target": "ten", "english": "have (command)" } }
  },
  "tags": ["irregular", "stem-change"],
  "lastUpdated": "2026-09-14T13:20:00.000Z"
}
```
Informal (tú) commands (`imperativo_afirmativo`/`imperativo_negativo`) have no auto-deriver — if empty, they were never hand-entered, not a bug (only formal usted/ustedes get auto-derived, via `VerbAudit.jsx`, on manual run).

### `verbGroups`
**Keyed by:** auto-id (`addDoc`) on create; same id reused on edit (`updateDoc`).
**Required fields:**
- `name` (string)
- `verbIds` (string[]) — **IMPORTANT GOTCHA:** populated from the verb's `palabra` string (`v.palabra`), not necessarily its real doc `id`. `WorkoutEngine.jsx` resolves each one via `getCachedBucketedItem('verbs', vid)`, which only works if `vid` equals the verb's actual bucketed doc id (`slugify(palabra)`). For a verb whose palabra is already id-shaped (a bare lowercase infinitive, which is the overwhelming majority) this is a no-op distinction; for any verb entered with accents/spaces/parens where `palabra !== slugify(palabra)`, a group referencing it silently resolves to nothing (empty `fullData`, zero questions drawn, no error surfaced anywhere) — when hand-authoring `verbIds`, always use the verb's real Verb Vault doc id, not its display spelling.
**Optional fields:**
- `hint` (string), `level` (string, e.g. `"Spanish II"`)
- `tenses` (string[]) — tense ids this group is tagged for (drives the admin's category groupings; not enforced against the verbs' own tense coverage)
**Example:**
```json
{ "name": "GER/GIR Present", "hint": "Present-tense g→j stem change before o/a", "level": "Spanish II", "verbIds": ["escoger", "proteger", "dirigir", "exigir"], "tenses": ["presente"] }
```

---

### Sentences

### `sentence_bank`
**Keyed by:** auto-id (`addDoc`), or hand-chosen on the single-sentence editor (`setDoc` with `merge:true`).
**Required fields:**
- `spanish` (string) — must contain exactly one of: `[[respuesta]]` (single blank), `[[forma|infinitivo]]` (verb blank — conjugated form, pipe, infinitive, no spaces around the inner pipe), two-or-more `[[a]]...[[b]]...` blanks, exactly two `{{palabra}}...{{palabra}}` markers (logical/illogical swap), or an `afirmación || ¿pregunta?` pair (question-formulation drill). A plain unmarked sentence is valid too (sentence-builder/dictation). Exactly one of cloze/swap/reverse markup (or none, for plain builder) — the editor refuses a sentence with none of the three AND no plain-sentence fallback intent.
**Optional fields:**
- `english` (string) — full translation
- `chapterId` (string)
- `grammarTags` (string[]) — organizational only, never limit distractor sourcing
- `distractorGroup` (string) — a narrower tag preferred for sourcing wrong-answer options
- `distractorExclude` (string[]) — exact answer strings that must never be offered as a distractor for this sentence (for near-synonyms a student could defend)
- `altAnswers` (string[]) — alternate full-sentence phrasings also accepted as correct
- `distractorMode` (string) — one of `'none'`, `'binary_verb'`, `'quad_verb'`, `'fixed_pool'` (see `src/utils/distractorConfig.js`)
- `pairTag` (string) — required if `distractorMode` is `binary_verb`/`quad_verb`; one of `PAIR_MAP`'s keys, e.g. `preterito_imperfecto`, `subjuntivo_presente_indicativo`, `subjuntivo_presente_futuro`, `pluscuamperfecto_subj_ra_indicativo`, `perfecto_subj_indicativo`
- `poolTag` (string) — required if `distractorMode` is `fixed_pool`
- `targetLemma` (string) — the verb's exact Verb Vault doc id (infinitive), required with binary/quad verb mode
- `targetTense` / `targetSubject` (string) — the tense/subject of the form already written inside the `[[...]]` blank
- `createdAt` / `lastUpdated` (server timestamp)
**Example:**
```json
{
  "spanish": "Nosotros [[teníamos|tener]] 15 años cuando pasó eso.",
  "english": "We were 15 years old when that happened.",
  "chapterId": "8",
  "grammarTags": ["Pretérito-Imperfecto"],
  "distractorGroup": "",
  "distractorExclude": [],
  "altAnswers": [],
  "distractorMode": "binary_verb",
  "pairTag": "preterito_imperfecto",
  "poolTag": "",
  "targetLemma": "tener",
  "targetTense": "imperfecto",
  "targetSubject": "nosotros",
  "createdAt": "2026-09-14T13:30:00.000Z",
  "lastUpdated": "2026-09-14T13:30:00.000Z"
}
```
Bulk-import format (Sentence Manager's paste box) is pipe-delimited, NOT this JSON shape — see the `sentence-structure-bulk` skill for that format.

**Landmine: `chapterId` + a `Sección X.Y` grammarTag are NOT unique across textbooks.** Different books reuse the same chapter numbers and section labels — e.g. both Descubre 2 and Reporteros 4 have a "chapter 5" with sections "5.1"/"5.2". A script that queries `sentence_bank` by `chapterId == '5'` and filters for `grammarTags` containing `'Sección 5.1'` will silently pull in BOTH books' sentences at once. Always also filter on a textbook-identifying tag (e.g. `grammarTags` containing `'Reporteros 4'` or `'Descubre 2'`) whenever building a pod-generator-style script against this collection directly — this caused a real 2x-inflated sentence pool while building the Reporteros 4 Unidad 5 path (fixed before anything was written).

### `sentence_sets`
**Keyed by:** `set-${crypto.randomUUID()}`. A completely separate, simpler feature from `sentence_bank` — plain sample sentences shown on the Lesson Plan page for a specific course+día, not consumed by the question-type engine.
**Required fields:**
- `lines` (string[]) — each a plain sentence with at most one `[[answer]]` blank (parsed by `src/utils/sentenceBlanks.js`'s `parseBlankSentence`; a line with no `[[...]]` just displays as-is with no blank)
- `assignments` (array) — `{ course: 's2'|'s4', dia: number }`, at least one
**Optional fields:**
- `title` (string)
- `createdAt` / `updatedAt` (ISO string)
**Example:**
```json
{
  "title": "Pretérito — oraciones de muestra",
  "lines": ["Ella [[tiene]] veinte años.", "Nosotros fuimos al cine ayer."],
  "assignments": [{ "course": "s2", "dia": 12 }, { "course": "s2", "dia": 13 }],
  "createdAt": "2026-09-01T00:00:00.000Z",
  "updatedAt": "2026-09-14T13:35:00.000Z"
}
```
`SampleSentencesPage.jsx` (route `/practica/oraciones/:courseId/:targetDia`) shows one whiteboard per doc matching that course+día, or just one with `?set=<doc id>` (how the home card links).

---

### Learning Paths, Practice Pods & Reassessment

### `practice_pods` and `learning_paths`
**These two collections share the IDENTICAL document shape** — same save code (`FormLearningPath.jsx`'s `handleSavePathToFirestore`), the only difference being which collection name the UI targets (`practice_pods` for ungraded Practice Hub circles, `learning_paths` for graded "Dominio" paths).
**Keyed by:** `path_id` (admin-chosen slug, e.g. `s2_descubre_1_cap9`, or auto `${course}_${slugifyTextbook}_cap${chapter}` from the Circle Generator).
**Required fields:**
- `path_id` (string) — same as the doc id
- `title` (string)
- `course` (string) — `'s2'`|`'s4'` (informational tag only — **never an access filter**; assigning a path across courses is supported by design)
- `contentType` (string) — `'vocab'`|`'grammar'`|`'verb'`, set at the path level
- `total_pods` (number)
- `updated_at` (ISO string)
- `pods` (array) — see pod shape below
**Optional fields:**
- `textbook` / `chapter` (string) — only meaningful when `contentType === 'vocab'`
**Pod shape** (`pods[i]`):
- `id` (string), `title` (string), `isExpanded` (bool, UI-only), `isBonus` (bool)
- `badgeAward` (object|null) — `{ badgeId: string, tier: 'bronze'|'silver'|'gold'|null }` — `badgeId` references `config/gamification`'s `badges[].id`
- `evalLink` (object|null) — `{ dia: number, label: string }`, resolved from `curriculum_tracks/evaluaciones_master`
- `gateConfig` (object|null) — `{ questionCount: number, timeLimitSeconds: number, passThreshold: number }` (default `{50, 300, 90}`); meaningless without `evalLink`
- `segments` (array) — see segment shape below
**Segment shape** (`segments[i]`):
- `id` (string)
- `total_questions` (number)
- `questionMix` (object) — `{ recall, mc, matching, listen, speak, sentence }` (all numbers; default `{5,3,1,1,0,0}`). `recall` = typed-answer "conjugate"/write count (graded leniently via `checkAnswerLeniently`); `sentence` = oraciones count. **`questionMix.recall` is dead weight on a `grammar` segment** — grammar segments always have `introduced_concepts: []`, which makes `WorkoutEngine.jsx` treat every draw as a grammar turn regardless of the mix; only `sentence`/`total_questions` matter there.
- `isSpeedRound` (bool), `timeLimit` (number, seconds)
- `targetTense` (string) — verb segments only; one of `VERB_TENSES` ids or `'ALL'` — single value, not a list
- `targetTenses` (string[], optional) — verb segments only; checked FIRST, before `targetTense`. Lets a segment mix a FIXED SET of two+ specific tense ids (e.g. `['imperativo_afirmativo', 'imperativo_negativo']` for a combined affirmative+negative commands segment) instead of being locked to one tense or `'ALL'`. Purely additive — a segment that omits it falls through to the `targetTense`/`'ALL'` logic exactly as before. Built for the Nosotros/Vosotros commands content, where one segment is meant to draw from both command polarities at once. **On its own, `targetTenses` draws each question's tense independently at random** — over many attempts it trends toward an even split across however many tenses are listed, but any ONE attempt's actual count per tense is chance, never guaranteed.
- `targetTenseCounts` (object, optional, Dec 2026) — only meaningful alongside `targetTenses`; an EXACT count per tense across the segment's questions (e.g. `{ imperativo_afirmativo: 8, imperativo_negativo: 7 }`), for when the random split `targetTenses` alone gives isn't good enough (built for `mandatos_informales`'s merged "Mixto" circle below, where Scott specifically wanted 8 affirmative + 7 negative every attempt, not "whatever lands near 50/50"). `WorkoutEngine.jsx` pre-builds a shuffled per-question-slot tense assignment (`tenseForSlot`, length === the sum of the counts, e.g. 15 for 8+7) from these counts, then — ONLY for a slot whose index falls within that array — restricts both which verb can be drawn (must have that exact tense populated on its live Verb Vault doc) and which tense gets used, rather than the generic post-hoc filter `targetTenses` alone does. Omitting `targetTenseCounts` entirely keeps `targetTenses`'s old random-split behavior unchanged.
  **Fixed landmine (shipped broken, caught via a real student report, Dec 2026): `tenseForSlot` is sized to the segment's OWN `total_questions`, but `Recuperacion.jsx`'s gate (`gateSegment`) inflates `total_questions` to `Math.max(gateConfig.questionCount, conceptCount)` — 50 for `mandatos_informales`'s 15-question Mixto segment — while spreading every other field (`targetTenseCounts` included) unchanged.** For every slot index `i >= tenseForSlot.length` (35 of the gate's 50 slots in this case), the original code still unconditionally entered the `if (tenseForSlot) {...}` branch, read `tenseForSlot[i]` as `undefined`, and forced `availableTenses = []` — which does NOT skip the question. The verb/vocab branch's only `continue` sits INSIDE the success path (`if (availableSubjects.length > 0) { ...push...; } continue;`), so an empty `availableTenses` instead falls all the way through to the "STANDARD VOCAB GENERATOR" below using a VERB concept object, whose `getEnglishTrans()` finds no `traduccion` field and shows `"⚠️ Falta traducción (English) en BD"` as the entire prompt — no infinitive, no clue what to conjugate. Reported as "some say falta traducción, can't complete the verbs, they don't know what verb it is" on the Día 32 Mandatos Familiares reassessment gate — 8 of 9 students stuck at `bestScore: 0` on `recuperaciones`, since ~70% of every 50-question attempt was an unanswerable placeholder. Fixed by bounds-checking both `tenseForSlot` reads (`tenseForSlot && i < tenseForSlot.length`, in both the verb-pool-filter step and the tense-selection step) so a slot past the array's end falls through to the plain `targetTenses`/random-pick behavior instead of an invalid forced-empty state — the exact-count guarantee still holds for the segment's own `total_questions`, and anything a caller inflates past that (like a gate bumping the count up) degrades gracefully to "still a real, answerable question" rather than breaking. **Any other segment combining `targetTenseCounts` with a gate/context that can enlarge `total_questions` beyond the segment's own count needs no further action — this fix is in the shared engine, not per-segment — but it's worth remembering `targetTenseCounts`' exact-split guarantee only covers the first N slots it was sized for.**
  A second, narrower, pre-existing content gap surfaced by the same report: one of the 44 merged verbs (`abrazar`) was never actually saved to the live `verbs` collection at all — it only existed as a stale `fullData` snapshot embedded in this one segment's `introduced_concepts`, itself missing `imperativo_afirmativo` entirely (only `imperativo_negativo` was ever captured). `WorkoutEngine.jsx`'s live re-fetch (`getVerbById`) silently falls back to that incomplete snapshot when a verb id doesn't resolve, so this one verb would ALSO fall through to the broken vocab-question path whenever a slot forced it onto `imperativo_afirmativo` — same symptom, different and much narrower cause (1 verb's 1 missing tense, not a systemic indexing bug). Fixed by writing a real `abrazar` doc into the live Verb Vault (`translations.infinitivo`, both tú command tenses) rather than patching around it — a verb referenced by a circle's `introduced_concepts` should always actually exist in `verbs`, the live re-fetch's silent stale-snapshot fallback is meant for an edit-after-the-fact, not a verb that was never really there.
- `targetSubject` (string) — one of `VERB_SUBJECTS` ids or `'any'`
- **Fixed landmine, Dec 2026: `[[respuesta]]`'s bracket content IS the literal correct answer — writing the bare word "respuesta" as a placeholder, instead of the real conjugated form, silently grades against that literal word.** `WorkoutEngine.jsx`'s one-blank path (`onePartMatch[1]`) extracts whatever's inside `[[...]]` and uses it as-is: `correctAnswer: answer` for MC, and the scrambled-sentence rebuild literally substitutes it into the sentence (`spaSentence.replace(onePartMatch[0], answer)`). A sentence authored as `[[respuesta]]` (rather than the real form, e.g. `[[llueva]]`) is not a template placeholder the engine fills in — it's the exact text a student would need to produce, so every such question is unanswerable/nonsensical (the displayed "correct" MC option or rebuilt sentence literally shows the word "respuesta" where a verb form belongs). Found across FOUR docs that all shared one originally-authored 30-sentence adverbial-clauses pack (`learning_paths/s2_clausulas_adverbiales`, `practice_pods/clausulas_adverbiales_practica_s2`, `practice_pods/clausulas_adverbiales_practica_s4`, and `s4`'s `_hablar`-adjacent — actually just the first three, no `_hablar` twin existed) — all fixed by filling in the real answer per sentence, derived from each sentence's own English translation and the grammar rule it was testing. `learning_paths/s2_clausulas_adverbiales` turned out to be *mid-fix* already (each pod's 3rd of 3 identical-pool segments had the real answers, segments 1–2 still had the bug) — its correct segment was used as the cross-validated answer key for the rest. If a pinned_sentences pool is ever reported as showing a broken/nonsensical "correct" answer, grep that pool for a literal `[[respuesta]]` (or any other English-meaning placeholder word) before suspecting the engine itself.
- `introduced_concepts` (array) — shape depends on `contentType`:
  - `vocab`: `{ id, label, tags, fullData: { palabra, traduccion, metadata, ... } }` — `id` must be a real `vocabulary` doc id (live re-fetched every attempt, so editing the word later is safe/transparent)
  - `verb`: `{ id, label, tags, tenses: string[], isGroup?: bool, verbIds?: string[], fullData }` — `id` must be a real `verbs` doc id (live re-fetched); if `isGroup` + `verbIds` is set, each `verbIds` entry is independently re-fetched the same way (see the `verbGroups.verbIds` gotcha above)
  - `grammar`: always `[]` — grammar segments drive entirely off `pinned_sentences`
- `pinned_sentences` (array) — self-contained SNAPSHOT copies of `sentence_bank`-shaped sentences (never live-linked), used by `grammar` segments and vocab intro segments. `[[respuesta]]` (single blank) renders as a 50/50 coin-flip between MC and drag-tiles; `[[forma|infinitivo]]` renders as a build-then-type hybrid (arrange tiles including the bare infinitive, THEN type the conjugated form, graded leniently) — use the latter whenever the point is drilling a specific conjugation. **CRITICAL — the Spanish text field MUST be named `label`, not `spanish`.** `WorkoutEngine.jsx` reads `target.label` directly and unconditionally (`grammarAnswerPool`'s `.map()` runs `s.label.match(...)` on every entry in `pinned_sentences` the instant a segment with any grammar content loads, with no fallback and no guard) — an entry shaped `{ spanish, english }` instead of `{ label, english }` throws immediately (`Cannot read properties of undefined`), and it breaks the page for any student who opens that segment. This bit for real: 12 paths/circles built across several sessions (802 pinned-sentence entries total — `Descubre2-5`, both `participios_pasados` paths + both pairs of their circles, both `futuro` paths, both `condicional` paths, `s4-unidad5`) were ALL authored with the wrong `spanish` key and had to be bulk-fixed by adding a `label` field equal to the sentence text (backed up first; `spanish`/`english` were left in place alongside it, harmless). `english` is fine as its own key — `getEnglishTrans()` checks `obj.english` first. When hand-authoring `pinned_sentences` via a script (not the real admin UI), always use `label` (the example below has been corrected to match) — and if in doubt, grep `WorkoutEngine.jsx` for which field it actually reads rather than trusting any one example by itself.
**Example:**
```json
{
  "path_id": "s2_descubre_1_cap9",
  "title": "Descubre 1 — Capítulo 9",
  "course": "s2",
  "contentType": "vocab",
  "textbook": "Descubre 1",
  "chapter": "9",
  "total_pods": 1,
  "updated_at": "2026-09-14T13:40:00.000Z",
  "pods": [
    {
      "id": "pod_1732650000000_a1b2c",
      "title": "Pod 1: Introducción",
      "isExpanded": true,
      "isBonus": false,
      "badgeAward": null,
      "evalLink": { "dia": 9, "label": "Vocabulario 9.1" },
      "gateConfig": null,
      "segments": [
        {
          "id": "seg_1732650000001_d3e4f",
          "total_questions": 10,
          "questionMix": { "recall": 5, "mc": 3, "matching": 1, "listen": 1, "speak": 0, "sentence": 0 },
          "isSpeedRound": false,
          "timeLimit": 60,
          "targetTense": "ALL",
          "targetSubject": "any",
          "introduced_concepts": [
            { "id": "descubre_1_brindar", "label": "brindar", "tags": "9.1", "fullData": { "palabra": "brindar", "traduccion": "to toast (drink)" } }
          ],
          "pinned_sentences": [
            { "label": "Queremos [[brindar]] por la felicidad de los novios.", "english": "We want to toast to the newlyweds' happiness." }
          ]
        }
      ]
    }
  ]
}
```

### `reassessment_configs`
**Keyed by:** `circleId` = `${path_id}__${pod.id}` (same id the recuperación gate uses).
**Required fields:**
- `circleId`, `course`, `evalLabel` (strings, copied from the circle at save time)
- `timeLimitSeconds` (number) — `Math.max(60, minutes*60)`
- At least one of `groups` / `sentenceBlocks` / `vocabBlocks` populated (all arrays, can be empty individually):
  - `groups[i]`: `{ groupId: string (a verbGroups id), tense: string, count: number, targetSubject: string ('any' or a VERB_SUBJECTS id) }`
  - `sentenceBlocks[i]`: `{ tag: string, count: number }` — draws from tagged `sentence_bank` `[[forma|infinitivo]]` entries
  - `vocabBlocks[i]`: `{ section: string, count: number }` — draws from `vocabulary.metadata.secciones`
- `updatedAt` (ISO string)
**Optional fields:** `curatedQuestions` (array), `secondsPerQuestion` (number), `delivery` (`'oral'`|`'written'`), `format` (`'typed'`|`'matching'`), `path` (`{ pathId, checkpoints: [{ dia, podId }] }` or null) — see the quiz notes above.
**Example:**
```json
{
  "circleId": "s2_descubre_1_cap9__pod_1732650000000_a1b2c",
  "course": "s2",
  "evalLabel": "Vocabulario 9.1",
  "groups": [{ "groupId": "abc123", "tense": "presente", "count": 3, "targetSubject": "any" }],
  "sentenceBlocks": [],
  "vocabBlocks": [{ "section": "9.1", "count": 5 }],
  "timeLimitSeconds": 900,
  "updatedAt": "2026-09-14T13:45:00.000Z"
}
```

### `reassessment_attempts`
**Keyed by:** `${uid}__${circleId}`. Written only through `src/utils/reassessmentData.js` helpers (never ad hoc) — treat those as the schema's single source of truth.
**Required fields (on a started attempt):**
- `uid`, `course`, `studentName`, `circleId`, `evalLabel` (strings)
- `status` (string) — `'in_progress'`|`'finished'`|`null` (cleared)
- `questions` (array) — the exact live-generated question set the student saw, saved verbatim so grading later never re-generates a different draw
- `answers` (object) — `{ [questionIndex]: string }`
- `score` (number|null) — 0-100
- `startedAt` / `expiresAt` / `finishedAt` (ISO string|null)
- `tabSwitchLog` (array) — `{ type: string, timestamp: ISO string }`, appended via `arrayUnion` on tab-blur/visibility-change during `in_progress`
**Optional fields:**
- `override` (object) — `{ openUntil: ISO string, grantedAt: ISO string }` — teacher's "🔓 Abrir Ahora" bypass
- `enteredInGradebook` (bool) / `enteredInGradebookAt` (ISO string|null) — pure checklist flag, never read by grading logic
- `history` (array) — archived prior attempts, each `{ status, score, finishedAt, questions, answers, tabSwitchLog }`, appended on a teacher-initiated retake
**Example:**
```json
{
  "uid": "abc123uid",
  "course": "s2",
  "studentName": "María G.",
  "circleId": "s2_descubre_1_cap9__pod_1732650000000_a1b2c",
  "evalLabel": "Vocabulario 9.1",
  "status": "finished",
  "questions": [{ "forma": "tengo", "subject": "yo", "infinitive": "tener" }],
  "answers": { "0": "tengo" },
  "score": 100,
  "startedAt": "2026-09-14T13:50:00.000Z",
  "expiresAt": "2026-09-14T14:05:00.000Z",
  "finishedAt": "2026-09-14T13:58:00.000Z",
  "tabSwitchLog": [],
  "enteredInGradebook": false,
  "enteredInGradebookAt": null
}
```
The site-wide lockout flag this writes alongside itself lives on `users/{uid}.activeReassessment = { circleId, expiresAt }`, not on this doc.

**Grading, and the one place it currently surfaces for a teacher.** `gradeAnswers` (`reassessmentData.js`) was strict exact-match (after trim/lowercase) on EVERY question type, with no accent/article/spelling leniency at all — much stricter than the rest of the app's typed-answer grading (`checkAnswerLeniently` in `checkAnswer.js`, used by `WorkoutEngine.jsx`/`PracticeCardEngine.jsx`, has always been accent-insensitive and article-tolerant). **Fixed, Dec 2026, scoped to `vocab_recall` questions only** (Scott's own ask: "on reassessment vocab quizzes" — verb-conjugation and sentence-discernment questions in the same reassessment keep the old exact-match grading, since he was fine staying strict there). New `gradeVocabRecallAnswer(userStr, correctStr)`, three leniency tiers:
- A missing, extra, or wrong leading article costs nothing — "autopista" for an answer key of `la autopista` (or "el autopista" for a feminine noun) is full credit either direction; only the noun itself is being tested, never article/gender agreement.
- A single accent mistake (missing, extra, or just misplaced) is **half credit** — compared by stripping accents entirely from both sides, so any accenting discrepancy falls in this one bucket rather than needing per-letter accent logic.
- A single-letter spelling slip (one insert/delete/substitute, or one adjacent-letter transposition, e.g. `autopitsa` for `autopista`) is **also half credit**, via an optimal-string-alignment (restricted Damerau-Levenshtein) edit distance, gated to words ≥4 characters post-normalization so a 2-3 letter word can't accidentally full-credit a genuinely different short word. Two+ edits, or a different word entirely, stays 0 — Scott's own call that a reassessment is allowed to stay strict past a single near-miss, and he explicitly okayed punting on finer-grained spelling leniency if it got too complicated (it didn't).
`gradeAnswers` now sums FRACTIONAL credit (a vocab question can contribute 0, 0.5, or 1) rather than a plain correct-count — only the rounded `score` percentage is read anywhere outside this file (`ReassessmentEngine.jsx`'s 3 finalize branches, `TeacherRecuperacionTab.jsx`'s `endReassessmentNow` glitch-recovery path), so this is safe; the `correct` field in `gradeAnswers`'s own return value is no longer necessarily an integer, by design. `ReassessmentEngine.jsx`'s own "finished" results screen (what the STUDENT sees after submitting) now shows a half-credit vocab answer in amber, distinct from full-credit emerald and zero-credit rose.

**Rule for typed vocab grading:** punctuation never costs points, and typing a
word exactly as practice shows it ("mojado/a", "lavar (el suelo, los platos)")
is full credit. After changing `gradeVocabRecallAnswer` or
`generateAcceptedVariants`, check that every `vocabulary` word still passes both
ways, and replay past `reassessment_attempts`. `gradeQuestionCredit` returns an
object, so compare its `.credit`.

**Fixed landmine: `gradeVocabRecallAnswer` never expanded a masc/fem or
article slash in `forma`, so a perfectly correct answer like `lleno`
scored 0 against a `forma` of `lleno/a`.** Reported by Scott reviewing
`ReassessmentAnswersModal.jsx`'s per-question view for a "Vocabulario
2.1" attempt scored 30% — two questions (`lleno/a`,
`lento/a`) showed students' entirely valid masculine-form answers marked
wrong. Root cause: `gradeVocabRecallAnswer`'s `candidates` used to be a
bare `correctStr.split(',')` — unlike `checkAnswer.js`'s
`generateAcceptedVariants` (already used everywhere else typed Spanish is
graded — `WorkoutEngine.jsx`/`PracticeCardEngine.jsx`), it never expanded
a `palabra/a`-style gender suffix into its two real words, so "lleno" vs
the literal string "lleno/a" was 2 edit-distance away — past every one of
`gradeVocabRecallAnswer`'s 3 leniency tiers (all gated to a single edit).
Fixed by exporting `generateAcceptedVariants` from `checkAnswer.js` and
having `gradeVocabRecallAnswer` call it to build `candidates` instead of
the bare comma-split — reuses the exact same expansion every other typed-
answer grader already trusts, rather than a second hand-rolled copy.
**A real regression was caught and fixed before this shipped**: pulling in
`generateAcceptedVariants` as-is dropped the ORIGINAL untouched string as
a candidate whenever a `forma` contained a parenthetical (e.g.
`"bajar(se) de"`) — that function only ever added the two DERIVED forms
(parens stripped, parenthetical content removed), never the literal
original, so a student who typed the exact correct answer verbatim
(parens included) went from full credit to zero. Fixed in
`generateAcceptedVariants` itself (iterate `[part, withParens,
withoutParens]`, not just the latter two) — a strict improvement
everywhere this function is used, not just reassessments, since the gap
was latent there too. Both fixes were verified end-to-end by replaying
every `finished` `reassessment_attempts` doc's real stored
`questions`/`answers` against the corrected grading before touching
anything, not just unit-tested in isolation — **7 of 23 attempts had a
stale `score`** (graded under whatever version of this logic existed at
submission time, never retroactively recomputed), and all 7 were
regraded, three of them after they had already been entered in Schoology. A reassessment attempt's
`score` is a frozen-at-submission-time snapshot by design (matches
`questions`/`answers` also being frozen, so grading is reproducible) — but
that means ANY future improvement to either grading function needs the
same kind of full-collection regrade-and-diff pass to actually reach
already-finished attempts, not just new ones.

**Teacher-facing Q&A viewer, Dec 2026** (`src/admin/MasterDashboard/components/ReassessmentAnswersModal.jsx`) — closes what used to be a real gap: before this, the only place anyone could review a reassessment's actual question-by-question answers was the student's own `ReassessmentEngine.jsx` "finished" screen, for their own attempt only. A "👁️ Ver Respuestas" button in `TeacherRecuperacionTab.jsx` (shown next to a finished reassessment, or as "👁️ Ver Intentos Anteriores" when the current attempt was since teacher-reset but `history` still holds prior ones) opens this modal with the full `reassessment_attempts/{uid}__{circleId}` doc — no extra Firestore read needed, since `TeacherRecuperacionTab.jsx`'s own `load()` already bulk-fetches the whole collection and now carries the raw doc through as `fullAttempt` on each student row. The modal renders the current attempt's score/tab-switch count plus every question with the student's actual answer, the correct answer when wrong, and an amber "· ½ punto" tag for `vocab_recall`'s half-credit case. Any archived `history` entries (from a prior teacher-initiated retake) render below, collapsed by default, each independently expandable to the same per-question view (view-only — see below for why overrides don't apply there).

**Manual grade overrides, Dec 2026** — Scott's ask: after a reassessment auto-grades, let him give or take away credit on an individual question by hand (e.g. a typo the lenient grader didn't catch, or a student who clearly knew the material despite a technically-wrong answer). New optional field on `reassessment_attempts`: `manualOverrides` — `{ [questionIndex]: credit }` (credit is `0`, `0.5`, or `1`; a missing key for a question means "still auto-graded," same as before this existed). This was also the moment to finally de-duplicate the per-question-credit logic that used to be hand-copied in THREE places (`gradeAnswers`'s own loop, the modal's old standalone `gradeOne`, and an inline copy in `ReassessmentEngine.jsx`'s "finished" screen) — all three now go through one new shared `gradeQuestionCredit(q, rawAnswer, overrides, idx)` in `reassessmentData.js`, which checks `overrides[idx]` FIRST and only falls through to the real auto-grading (vocab_recall leniency vs. plain exact-match) when no override exists for that index. `gradeAnswers(questions, answerMap, overrides = {})` grew a third, optional, backward-compatible parameter that it just threads through to `gradeQuestionCredit` — every pre-existing call site (4 of them, all in `ReassessmentEngine.jsx`/`reassessmentData.js` itself, all at initial-grading time when no override could exist yet) is unaffected by the new default. The writer, `applyManualOverride(uid, circleId, questionIndex, credit)`, re-reads the attempt doc, merges (or — passing `credit: null` — deletes) the one override key, recomputes `score` by replaying `gradeAnswers` with the full updated `manualOverrides` map, and writes `{manualOverrides, score}` back in one `setDoc(merge:true)` — so the stored `score` can never drift out of sync with what replaying the question list would show, the same invariant the regrade-and-diff fixes above depend on.

UI lives in `ReassessmentAnswersModal.jsx`: every question on the CURRENT finished attempt gets ✓/½/✗ buttons (highlighted solid when that's the active override) plus a "↺ Auto" button that appears only once a question IS overridden, and an "· ✏️ Ajustado por el profesor" tag next to any overridden answer. **Deliberately scoped to the current attempt only — `history` entries render via the same `QuestionList` component but with no `onOverride` handler passed, which is what hides the buttons** (a past, already-archived attempt from a prior teacher-initiated retake isn't something this round decided should keep being correctable — if that's ever wanted, it needs its own write path, since `history` entries don't share `manualOverrides` with the live attempt). The modal keeps its own `localAttempt` state, updated in place the instant an override write resolves (so the score banner and question colors react with no reload), separate from `TeacherRecuperacionTab.jsx`'s own bulk-fetched row data — an `onOverrideApplied` callback (wired to that component's existing `load()`) still re-syncs the parent's row list afterward, the same pattern every other write action in that file already follows. **`ReassessmentEngine.jsx`'s own student-facing "finished" results screen was NOT updated to read `manualOverrides`** — a student still sees their original auto-graded colors/score after a teacher's override, which is a known, accepted gap for now (not confirmed with Scott either way) rather than an oversight; revisit if a mismatch between what a student sees and what's in the gradebook actually gets reported.

### `recuperaciones`
**Keyed by:** `${uid}__${circleId}`. Written only through `src/utils/recuperacionData.js` helpers. Never awards points and never advances any progress pointer — reflection text + a gate-attempt history only.
**Required fields:**
- `uid`, `course`, `studentName`, `circleId`, `evalLabel` (strings)
- `reflection` (object|null) — free-form Q&A answers plus `submittedAt` (ISO string)
- `attempts` (array) — `{ score: number, passed: bool, timestamp: ISO string }`
- `bestScore` (number), `passed` (bool), `passedAt` (ISO string|null)
- `updated_at` (ISO string)
**Optional fields:**
- `history` (array) — archived `{ reflection, attempts, bestScore, passed, passedAt }` snapshots from a prior full retake cycle
**Example:**
```json
{
  "uid": "abc123uid", "course": "s2", "studentName": "María G.",
  "circleId": "s2_descubre_1_cap9__pod_1732650000000_a1b2c", "evalLabel": "Vocabulario 9.1",
  "reflection": { "q1": "Me confundí con los verbos irregulares.", "submittedAt": "2026-09-13T10:00:00.000Z" },
  "attempts": [{ "score": 65, "passed": false, "timestamp": "2026-09-13T10:05:00.000Z" }, { "score": 92, "passed": true, "timestamp": "2026-09-13T10:20:00.000Z" }],
  "bestScore": 92, "passed": true, "passedAt": "2026-09-13T10:20:00.000Z",
  "updated_at": "2026-09-13T10:20:00.000Z"
}
```

---

### Warm-ups & standalone practice content

### `calentamientos`
**Keyed by:** admin-chosen id (`calId`), required on bulk import (never auto-generated).
**Required fields:**
- `id` (string, matches doc id), `title` (string), `course` (`'s2'`|`'s4'`)
- `bakedQuestions` (array, non-empty) — each: `{ palabra: string (infinitive), tense: string (a VERB_TENSES id or 'participio_pasado'), rawSubject: string (a VERB_SUBJECTS id), sujeto: string (display form, e.g. "él"/"Uds."), forma: string (correct conjugated answer — grading is plain `.trim().toLowerCase()` with `/|;,` as alternate-answer separators; a negative-tú-command `forma` must itself start with `"no "`), traducción: string }`
**Optional fields:**
- `dia` (number|null) — `null` = unassigned "banco" item
- `configBlocks` (array) — `{ label, tense, allowedVerbs: string[], count, specificVerb: 'any'|a verb id, targetSubject: 'any'|a VERB_SUBJECTS id }` — the generator config that produced `bakedQuestions`; a bulk-imported calentamiento has no `configBlocks` (no "redo draws a fresh set" behavior)
- `includeVosotros` (bool)
- `excused` (bool) — excluded entirely from the calentamiento average
- `createdAt` (ISO string)
**Example:**
```json
{
  "id": "cal_s2_dia12",
  "title": "Pretérito — Día 12",
  "dia": 12,
  "course": "s2",
  "configBlocks": [{ "label": "Pretérito regular", "tense": "pretérito", "allowedVerbs": ["hablar", "comer", "vivir"], "count": 5, "specificVerb": "any", "targetSubject": "any" }],
  "includeVosotros": false,
  "excused": false,
  "bakedQuestions": [
    { "palabra": "hablar", "tense": "pretérito", "rawSubject": "yo", "sujeto": "yo", "forma": "hablé", "traducción": "I spoke" }
  ],
  "createdAt": "2026-09-14T14:00:00.000Z"
}
```

### `practice_cards`
**Keyed by:** admin-chosen `id` (required, never auto-generated). A `course: "both"`/array expands to one doc per course, id suffixed `_s2`/`_s4`.
**Required fields:**
- `id`, `title` (string), `course` (`'s2'`|`'s4'`)
- `questions` (array, non-empty) — each run through `finalizeQuestion` (shared question-type engine, see `src/shared/questionTypes/index.js`); shape depends on `type` (`multiple_choice`, `matching`, `ordering`, `write`, `listen`, `dropdown_cloze`, `word_bank_cloze`, `line_bank_cloze`, `text_cloze`, `image_select`, `hotspot`, `true_false`, `open_ended`)
**Optional fields:**
- `dia` (number|null) — `null` = unassigned "banco" item
- `gradeWeight` (number, default 1), `excused` (bool)
- `topic` (string)
- `createdAt` (ISO string)
**Example:**
```json
{
  "id": "pc_preterito_1",
  "title": "Pretérito — Práctica 1",
  "course": "s2",
  "dia": null,
  "gradeWeight": 1,
  "excused": false,
  "topic": "Pretérito regular",
  "questions": [
    { "type": "multiple_choice", "prompt": "Yo ___ (hablar) con mi mamá ayer.", "options": ["hablé", "hablo", "hablaba"], "answer": "hablé" }
  ],
  "createdAt": "2026-09-14T14:05:00.000Z"
}
```
Bulk importer never overwrites an existing id (unlike `vocabulary`/`calentamientos`).

### `reading_cards`
**Keyed by:** admin-chosen `id` (required). Never overwrites an existing id.
**Required fields:**
- `id`, `title` (string), `course` (`'s2'`|`'s4'`)
- `passage.text` (string)
- `questions` (array, non-empty — same shared question-type engine as `practice_cards`)
**Optional fields:**
- `passage.images` (string[] — a reading can show several, unlike Curiosidades' single `img`), `passage.audio` (string)
- `dia` (number|null)
- `gradeWeight` (number, default 1), `excused` (bool)
- `createdAt` (ISO string)
**Example:**
```json
{
  "id": "rc_cultura_peru_1",
  "title": "Lectura: Machu Picchu",
  "course": "s4",
  "dia": 20,
  "passage": { "text": "Machu Picchu es una ciudadela inca...", "images": ["https://.../machu1.jpg"], "audio": "" },
  "questions": [{ "type": "true_false", "prompt": "Machu Picchu está en Bolivia.", "answer": "false" }],
  "gradeWeight": 1,
  "excused": false,
  "createdAt": "2026-09-14T14:10:00.000Z"
}
```

### `image_cards`
**Keyed by:** single bundle doc, id `_bundle`, shaped `{ items: { [itemId]: {...} } }`. Starts bundled — no legacy one-doc-per-item history to migrate.
**Required fields (per item):**
- `course` (`'s2'`|`'s4'`), `images` (string[], at least one non-empty URL — empty slots are filtered out on save)
**Optional fields:**
- `dia` (number|null), `caption` (string), `text` (string)
**Example (one item inside `items`):**
```json
{ "course": "s2", "dia": 15, "caption": "El mercado de Otavalo", "text": "Fotos del mercado indígena más grande de Ecuador.", "images": ["https://.../otavalo1.jpg", "https://.../otavalo2.jpg"] }
```
A lightweight "share a photo" card, distinct from Curiosidades (interactive questions) and Destacado (one themed highlight/day).

### `question_pool`
**Keyed by:** auto-id (`addDoc`). A reusable bank of atomic trivia facts, independent of any one curiosidad — written automatically whenever a `multiple_choice` question is created elsewhere (one entry per clue).
**Required fields:**
- `clue` (string), `answer` (string)
**Optional fields:**
- `distractors` (string[], default `[]`)
- `category` (string)
- `sourceCuriosidadId` (string) — a breadcrumb only; editing a pool entry never touches the original curiosidad
- `image` (string) — per-entry override
- `createdAt` (server timestamp)
**Example:**
```json
{ "clue": "¿Capital de Perú?", "answer": "Lima", "distractors": ["Cusco", "Arequipa", "Trujillo"], "category": "Geografía", "sourceCuriosidadId": "las-fallas-k3j9f2", "createdAt": "2026-09-14T14:15:00.000Z" }
```

### `question_pool_categories`
**Keyed by:** single doc, id `_defaults`.
**Shape:** flat map `{ [categoryName]: imageUrl }` — sets one default image per category (e.g. "Cultura" → one URL) that applies to every pool entry in that category unless overridden per-entry.
**Example:** `{ "Geografía": "https://.../geo-icon.png", "Cultura": "https://.../cultura-icon.png" }`

---

### Grammar, Curiosidades & Conversación

### `grammar_pages`
**Keyed by:** admin-chosen id, e.g. `"imperfecto:notas_generales"` (never auto-generated).
**Required fields:**
- `title` (string), `type` (`'subtopic'`|`'landing'`)
- if `type === 'subtopic'`: `blocks` (array, non-empty) — each a typed block: `rule` (`{text, image?}`), `example` (`{items: [{es, en?}]}`), `aside` (`{text?, items?}`), `link` (`{label, targetId|url}`), `media` (`{kind:'video'|'slides', url}`), `comparison` (`{columns: [{label, items[]}], 2+}`), `question` (`{question: <shared question-type object>}`), `digdeeper` (`{text}`), `drill` (`{contextColumns: string[], rows: [{context: string[] (len===contextColumns.length), answer}]}`)
- if `type === 'landing'`: `subtopics` (array, non-empty) — `{id, label?}`; `blocks` optional here too
**Optional fields:**
- `category` (string), `topic` (string)
**Example:**
```json
{
  "title": "El Imperfecto — Notas Generales",
  "category": "Gramática",
  "topic": "Tiempos pasados",
  "type": "subtopic",
  "blocks": [
    { "type": "rule", "text": "El imperfecto describe acciones habituales o en progreso en el pasado." },
    { "type": "example", "items": [{ "es": "Yo jugaba fútbol todos los días.", "en": "I used to play soccer every day." }] }
  ]
}
```

### `grammar_chapter_indexes`
**Keyed by:** `${course}_cap${chapter}` (e.g. `s2_cap9`). A curated, ordered subset of `grammar_pages` for one course+chapter — notes are REFERENCED by id, never copied, so editing a note's title/category/blocks is automatically reflected everywhere it's indexed. One note can appear in several chapter indexes and in both courses. Sits alongside the full all-notes index (`GrammarIndexPage.jsx`), never replaces it. Built by `src/admin/managers/GrammarChapterIndexManager.jsx` (route `/admin-grammar-chapter-index`); rendered to students by `src/student/GrammarChapterIndexPage.jsx` (route `/gramatica/capitulo/:course/:chapter`), which groups `noteIds` by their real `grammar_pages.category` (first-appearance order, preserving the admin's chosen note order within each group) — each category header links to that category's landing note (or the plain `GrammarCategoryPage` fallback) exactly like `GrammarIndexPage`'s own category gallery.
**Required fields:**
- `course` (string) — `'s2'`|`'s4'` (course/chapter are locked once saved — same convention as a `grammar_pages` note's own id)
- `chapter` (number)
- `noteIds` (string[], non-empty) — real `grammar_pages` doc ids, in the order students should see them within each category group
- `updatedAt` (ISO string)
**Optional fields:**
- `title` (string)
**Example:**
```json
{ "course": "s2", "chapter": 9, "title": "El pretérito", "noteIds": ["preterito:regular", "preterito:irregular_uir", "preterito:cambios_ortograficos"], "updatedAt": "2026-09-14T14:20:00.000Z" }
```

### `curiosidades`
**Keyed by:** single bundle doc, id `_bundle`, shaped `{ items: { [itemId]: {...} } }` (hash of title + timestamp generated by the uploader if no id supplied).
**Required fields (per item):**
- `title` (string)
**Optional fields:**
- `img` (string), `audio` (string)
- `student_note` (string), `teacher_notes` (string)
- `s2_dia` (number|null), `s4_dia` (number|null) — **per-course día fields, not a shared `dia`+`course` pair like other collections**
- `questions` (array — shared question-type engine, same `finalizeQuestion` pass as practice_cards)
- `minSeconds` (number), `gradeWeight` (number), `excused` (bool)
**Example (one item inside `items`):**
```json
{
  "title": "Las Fallas de Valencia",
  "img": "https://.../fallas.jpg",
  "audio": "",
  "student_note": "Festival de fuego en marzo.",
  "teacher_notes": "Conectar con el vocabulario de fiestas.",
  "s2_dia": null,
  "s4_dia": 30,
  "questions": [{ "type": "multiple_choice", "prompt": "¿En qué mes son las Fallas?", "options": ["Marzo", "Julio", "Diciembre"], "answer": "Marzo" }]
}
```

### `conversaciones`
**Keyed by:** auto-id.
**Required fields:**
- `titulo` (string)
- `courses` (string[] — `'s2'`/`'s4'`), `dias` (number[])
**Optional fields** (rich content, written by the paste-parser flow — `src/utils/conversacionPasteParser.js`):
- `subtitulo` (string, "tema"), `imagen` (string), `tag` (string)
- `escenario` (string)
- `instrucciones` (string[], fixed length 2)
- `incluye` (string[], unbounded) — a per-activity-authored "Incluye" checklist (e.g. "Una descripción de la imagen", "Una conexión cultural"), rendered in `ActivityPage.jsx`'s Pantalla Completa (projector) view as a checkbox-icon list in a dedicated indigo box. **Takes over from `instrucciones` in projector mode whenever it has content** — `instrucciones` only renders there as a fallback for older activities authored before this field existed (both fields still coexist and `instrucciones` still renders as-is in the regular, non-projector card view and its own prompt box). Authored via `FormConversaciones.jsx`'s own textarea (same `handleArrayLinesChange` pattern as `expansion_tema`/`banco_palabras`, one item per line, not gated by `VisibilidadCheckbox` — matches `instrucciones`'s always-visible convention) or via the paste-parser's `incluye` header (`type: 'lines'`).
- `modelo` (string), `extracto` (string)
- `preguntas` (object) — `{ "1": string[], "2": string[], "3": string[] }` (one array per difficulty level)
- `descripcion` (string), `relacion_tema` (string)
- `conexion_cultural` (string[]), `preguntas_interpretativas` (string[]), `preguntas_personales` (string[]), `conexion_personal` (string[]), `expansion_tema` (string[]), `banco_palabras` (string[]), `autoevaluacion` (string[])
- Legacy "oral_ia" variant (older MasterDashboard path) also used: `etiquetas`, `enlaces`, `prep_seconds` (number, default 600), `presentation_segments`, `notas: {type, bullets, pregunta}`, `activity_type: "oral_ia"`
- **"oral_ia" literary-passage (IO) fields** (added for the Marina/Como Agua Individual Oral migration, rendered by `ActivityPage.jsx`'s `ConversacionLayout`, parsed by `conversacionPasteParser.js`'s `pdf`/`traduccion del extracto`/`preguntas de apoyo` headers):
  - `pdf_url` (string) — link to the original literary-passage PDF (e.g. hosted on `raw.githubusercontent.com`); rendered as a "📄 Ver PDF Original" button under the `extracto`.
  - `extracto_traduccion` (string) — English translation/summary of `extracto`, teacher-only by default (gated by `visibilidad.extracto_traduccion`, same convention as every other teacher-only field). **Prefix with `"[Resumen, no traducción literal]"` when the source material only gives a paraphrase/summary, not a literal line-by-line translation** — don't let that distinction get silently lost.
  - `preguntas_apoyo` (array) — `{ pregunta: string, respuesta: string }` pairs, a FIXED list shown after the prep timer ends (distinct from the random-draw `preguntas` levels) — the paste-parser's `qa-pairs` type splits each line on the first `|` (pregunta before, respuesta after; respuesta optional). `respuesta` is teacher-only, gated by `visibilidad.preguntas_apoyo`.
**Example:**
```json
{
  "titulo": "Un día en Madrid",
  "subtitulo": "La vida urbana",
  "tag": "IB",
  "courses": ["s4"],
  "dias": [22],
  "escenario": "Estás describiendo tu rutina diaria en Madrid a un amigo.",
  "instrucciones": ["Describe tu rutina.", "Usa el presente y el pretérito."],
  "modelo": "Normalmente me levanto a las siete...",
  "preguntas": { "1": ["¿A qué hora te levantas?"], "2": ["¿Qué haces los fines de semana?"], "3": ["¿Cómo cambiaría tu rutina si vivieras en el campo?"] },
  "banco_palabras": ["madrugar", "trasnochar", "el metro"]
}
```

### `conversacion_notes`
**Keyed by:** `${uid}_${activityId}`. **Student-authored** (private per-student notes on a conversación activity), not admin content.
**Fields:** `uid`, `activityId` (strings), `bulletNotes` (string[], padded/truncated to the activity's configured bullet count), `blockNotes` (string), `tuPregunta` (string), `updatedAt` (ISO string).

---

### Daily content: Música, Video, Cultura, Destacado, Lecturas, Anuncios

### `musica`
**Keyed by:** auto-id, or admin-chosen on direct Firestore entry.
**Required fields:**
- `titulo` (string), `artista` (string)
**Optional fields:**
- `course` (string[] — e.g. `["s2","s4"]`; **older docs can store this as a bare string/number — always normalize with a `toArray` helper before `.includes`/`.join`, see the blank-screen landmine note below**)
- `dias` (number[] — same normalization caveat)
- `imagen` (string), `youtube_url` (string), `spotify_url` (string)
- `letras` (string) — lyrics
- `questions` (array — shared question-type engine)
- `notas` (string) — teacher-only, never shown to students
**Example:**
```json
{
  "titulo": "Color Esperanza",
  "artista": "Diego Torres",
  "course": ["s2", "s4"],
  "dias": [58, 59],
  "imagen": "https://.../color-esperanza.jpg",
  "youtube_url": "https://youtube.com/watch?v=...",
  "spotify_url": "",
  "letras": "Sé que hay en tus ojos solo cosas buenas...",
  "questions": [{ "type": "write", "prompt": "Completa: 'Sé que hay en tus ojos solo ___ buenas'", "answer": "cosas" }],
  "notas": "Buena para practicar el subjuntivo."
}
```
**Landmine:** the real body-text field used elsewhere in this codebase for similar "daily content" collections is `d.content?.spanish || d.body_es`, not a bare `d.spanish` (that field doesn't exist on real docs and silently renders nothing) — see `destacado_diario` below, which actually has this exact pattern; `musica` itself uses `letras`, not `content.spanish`. Don't conflate the two collections' field names.

### `videos`
**Keyed by:** admin-chosen id via the generic MasterDashboard save (`setDoc` merge).
**Required fields:** `title` (string), `video_url` (string)
**Optional fields:** `dia` (number|string), `tags` (string[]), `thumbnail_url` (string), `page_url` (string), `is_short` (bool), `description` (string), `internal_notes` (string)
**Example:**
```json
{ "title": "Short: El subjuntivo en 60 segundos", "dia": "", "tags": ["subjuntivo"], "video_url": "https://youtube.com/shorts/...", "thumbnail_url": "", "page_url": "", "is_short": true, "description": "", "internal_notes": "" }
```
`video_url` can also be a Google Drive link (saved as its `/preview` address). Leaving `thumbnail_url` blank is fine — `videoPictures()` finds the Drive or YouTube picture; the Dashboard's Video movie-theatre card auto-derives a YouTube thumbnail from `video_url` (`https://img.youtube.com/vi/<id>/hqdefault.jpg`) when there's no uploaded one, reading `video_url` specifically via `vid.raw.video_url` (never the normalized `vid.url`, which can be `page_url` instead and point anywhere). A non-YouTube `video_url` with no `thumbnail_url` just falls back to the old generic TV-icon placeholder.

### `audio_clips`
**Keyed by:** admin-chosen id via `AudioManager.jsx`'s grid (`writeBatch`/`batch.set(ref, data, {merge:true})` per row — same pattern as `videos`, new collection added alongside it as a sibling day-sequencer, not a rewrite of any existing tool).
**Required fields:** `title` (string), `audio_url` (string — via the existing-but-previously-unused `AudioUploadField`/`AudioPickerModal` shared components, `src/admin/shared/`)
**Optional fields:** `dia` (number|null), `pais` (string, e.g. `"Colombia"` → "Radio Bogotá"), `tags` (string[] — course scoping, `'s2'`/`'s4'`/etc., identical convention to `videos.tags`), `description` (string), `thumbnail_url` (string, via `ImageUploadField`), `questions` (array — shared question-type engine, same optional pattern as `musica.questions`, managed via its own `AudioQuestionsModal.jsx`, default `[]`)
**Example:**
```json
{ "title": "Entrevista: un día típico", "audio_url": "https://.../entrevista.mp3", "dia": 14, "tags": ["s2"], "description": "Escucha y responde.", "thumbnail_url": "", "questions": [{ "type": "multiple_choice", "prompt": "¿A qué hora se despierta?", "options": ["6:00", "7:00", "8:00"], "answer": "7:00" }] }
```

### `culture` *(Firestore collection name — rendered on-site as "Cultura")*
**Keyed by:** admin-chosen id via the generic MasterDashboard save.
**Required fields:** `titulo` (string, generic base field), `mainText` (string)
**Optional fields:**
- `subtitulo`, `imagen` (generic base fields)
- `metadata` (object) — `{ country: string, type: string }`
- `header` (object) — `{ image: string, caption: string }`
- `location` (object) — `{ region: string, description: string, coordinates: { lat: number, lng: number } }`
- `subTopics` (array) — `{ title: string, text: string, image: string }`
**Example:**
```json
{
  "titulo": "Machu Picchu",
  "metadata": { "country": "Perú", "type": "General Overview" },
  "header": { "image": "https://.../machu-header.jpg", "caption": "La ciudadela inca al amanecer" },
  "location": { "region": "Sudamérica", "coordinates": { "lat": -13.1631, "lng": -72.5450 }, "description": "En la cordillera de los Andes, región del Cusco." },
  "mainText": "Machu Picchu es una antigua ciudad inca...",
  "subTopics": [{ "title": "Historia", "text": "Construida en el siglo XV...", "image": "" }]
}
```
*Note: I could not confirm from code alone how/whether `culture` docs get a día/course assignment for scheduling — no dia/course field appears in its own editor form (`FormCultura.jsx`) or default object; flagged below.*

### `destacado_diario`
**Keyed by:** single bundle doc, id `_bundle`, shaped `{ items: { [itemId]: {...} } }`. Item id scheme (from the uploader): `${type}_${cleanLocation}_${cleanTopic}` — stable even if `dia` changes later. The number in a `dia-NNN` id is **not** its día: on Dec 28, 2026 días 1–83 were matched to that day's curiosidad, vocabulary, song or date (Scott approved the list), and días 84–160 are the unused ones, in no order. Both courses share one per día, on purpose.
**Required fields (per item):**
- `type` (string, e.g. `"destino"`/`"persona"`), `location` (string)
- `content` (object) — `{ spanish: string, english: string }` — **the real body-text field is `content.spanish`, read as `item.content?.spanish || item.body_es` (the `body_es` side is a legacy fallback for older docs; a bare `item.spanish` does not exist and silently renders nothing)**
**Optional fields:**
- `header` (string, e.g. `"DESTINO DEL DÍA"`), `image_url` (string)
- `image_credit` (string): photographer, license and source, shown small on the back of the postcard. The free photos for días 91–160 and 34 (Wikimedia Commons, in Storage `destacados/`) need it: most licenses require the name, so change it when changing the picture
- `reto` (object): the postcard's question in El reto del cartero, `{ q, a, no: string[3], pais?: false }`
- `dia` (number), `course` (string or string[] — filtered with `Array.isArray(d.course) ? d.course.includes(course) : d.course === course`)
- `word_of_the_day` (object) — `{ word, translation, sample_sentence, sentence_translation }` (all strings)
- `lastUpdated` (server timestamp)
**Example (one item inside `items`):**
```json
{
  "type": "destino", "location": "Valencia, España",
  "header": "DESTINO DEL DÍA",
  "image_url": "https://.../valencia.jpg",
  "content": { "spanish": "Valencia es famosa por sus Fallas y su paella.", "english": "Valencia is famous for its Fallas festival and paella." },
  "dia": 30, "course": ["s2", "s4"],
  "word_of_the_day": { "word": "la hoguera", "translation": "bonfire", "sample_sentence": "Quemaron la falla en una hoguera enorme.", "sentence_translation": "They burned the falla in a huge bonfire." },
  "lastUpdated": "2026-09-14T14:30:00.000Z"
}
```

### `lecturas`
**Keyed by:** admin-chosen id (IB Paper-2-style reading exercises; this is the collection `LecturaPage.jsx`/`CulturalLecturaExercise.jsx` actually read live via `doc(db,'lecturas',id)` — NOT bundled, despite other "daily content" collections being bundled).
**Required fields:**
- `subtitulo` (string, used as title display), `test_id` (string), `text_id` (string, e.g. `"A"`)
- `paragraphs` (array of strings)
- `question_sections` (array) — `{ type: string (not `"correction"` — those are stripped on import), questions: [{..., answer: string (joined with ", " if originally an array, e.g. multiple_select)}] }`
**Optional fields:**
- `dia` (number|string), `type` (string, e.g. `"ib_paper_2"` or `"cultural"`), `tema`/`pais` (its shelf and country in the library)
**Example:**
```json
{
  "subtitulo": "La inmigración en España",
  "test_id": "ib_paper2_mock_1", "text_id": "A", "dia": 40, "type": "ib_paper_2",
  "paragraphs": ["España ha sido históricamente un país de emigrantes...", "En las últimas décadas, esta tendencia se ha invertido..."],
  "question_sections": [{ "type": "multiple_choice", "questions": [{ "prompt": "¿Qué tendencia se describe?", "options": ["A", "B", "C", "D"], "answer": "B" }] }]
}
```

### `lectura` *(singular — a SEPARATE collection from `lecturas`)*
**Keyed by:** admin-chosen id via the generic MasterDashboard save; fed into the Dashboard's activity grid (`type === 'lectura'` → `LecturaLayout`), scheduled by `dia`/`course` like other daily activities.
**Shape:** same base fields as `lecturas`'s IB-Paper-2 shape (`test_id`, `text_id`, `paragraphs`, `question_sections`, `type: "ib_paper_2"`) plus the generic base (`titulo`/`subtitulo`/`imagen`) and a `dia` field.
*Flagged below — I could not confirm from code alone whether this is a deliberately distinct "daily activity" feed or a stale duplicate of `lecturas` from before a rename.*

### `anuncios`
**Keyed by:** admin-chosen id via the generic MasterDashboard save.
**Required fields:** `text` (string)
**Optional fields:** `type` (string, default `"standard"`), `courses` (string[]), `start_date`/`end_date` (date strings), `thumbnail` (string), `link` (string)
**Example:**
```json
{ "text": "Galería de Arte – Seniors IB 2026", "type": "standard", "courses": ["s2", "s4"], "start_date": "2026-09-20", "end_date": "2026-09-27", "thumbnail": "", "link": "" }
```

### `lectura_completions`
**Keyed by:** `${uid}_${lecturaId}`. Student-side completion marker, written once per student per `lecturas` item.
**Fields:** `uid`, `lecturaId` (strings), `completedAt` (ISO string).

### `faq_entries`
**Keyed by:** `faq_${Date.now()}` (or reused on edit).
**Required fields:** `question` (string), `answer` (string)
**Optional fields:** `course` (string, default `'all'`), `order` (number, default 0 — controls display sort)
**Example:** `{ "question": "¿Cómo reinicio mi contraseña?", "answer": "Pídele a tu profesor que...", "course": "all", "order": 3 }`

---

### Recreo (games)

### `juego_senordle`
**Keyed by:** single bundle doc, id `_bundle`, shaped `{ items: { [dateOrWordId]: wordData } }` — but the uploader's input format keys by **course then date**: top-level keys `s2`/`s4`, each `{ "YYYY-MM-DD": "word" }`.
**Example input JSON (uploader paste box):** `{ "s2": { "2026-09-29": "hablar", "2026-09-30": "comer" }, "s4": { "2026-09-29": "vivir" } }`

### `juego_silabas`
**Keyed by:** auto-id.
**Required fields:** `palabra` (string), `silabas` (string[], at least 2), `clue` (string)
**Optional fields:** `createdAt` (ISO string)
**Example:** `{ "palabra": "panadería", "silabas": ["pa", "na", "de", "rí", "a"], "clue": "Donde se compra pan", "createdAt": "2026-09-14T14:40:00.000Z" }`

### `juego_atandocabos`
**Keyed by:** `ac-${course}-${date}` (e.g. `ac-s2-2026-09-29`).
**Required fields:** `id` (matches doc id), `course` (string), `fecha` (`YYYY-MM-DD` string), `categories` (array, exactly 4) — `{ title: string, items: string[] (exactly 4) }`
**Optional fields:** `createdAt` (ISO string)
**Example:**
```json
{
  "id": "ac-s2-2026-09-29", "course": "s2", "fecha": "2026-09-29",
  "categories": [
    { "title": "Falsos amigos", "items": ["embarazada", "éxito", "sensible", "actualmente"] },
    { "title": "Sinónimos de \"feliz\"", "items": ["contento", "alegre", "dichoso", "jubiloso"] },
    { "title": "Palabras con \"ñ\"", "items": ["niño", "año", "español", "mañana"] },
    { "title": "Verbos irregulares", "items": ["ser", "ir", "tener", "hacer"] }
  ],
  "createdAt": "2026-09-14T14:45:00.000Z"
}
```
See the `anthropic-skills:atando-cabos` skill for the actual plain-text authoring format fed into this importer.

### `juego_eslabones`
**Keyed by:** `es-${course}-${date}`.
**Required fields:** `id`, `course`, `fecha` (`YYYY-MM-DD`), `chain` (string[], typically 8-10, min 2, each uppercased)
**Optional fields:** `createdAt` (ISO string)
**Example:** `{ "id": "es-s2-2026-09-29", "course": "s2", "fecha": "2026-09-29", "chain": ["PAN", "PANADERO", "PANADERÍA", "CERCANÍA", "CERCA"], "createdAt": "2026-09-14T14:50:00.000Z" }`

### `trivia_rooms`, `impostor_rooms`, `zas_rooms` *(runtime only — not admin-authored content)*
No admin writer exists for any of these anywhere in the codebase — they are pure **live multiplayer session state**, created by a student/teacher starting a game, keyed by a random room code, each with `players`/`messages`/`answers` subcollections written directly by `TriviaRoomPage.jsx`/`ImpostorRoomPage.jsx` during play (scores, turn state, chat messages, per-question answers). Out of scope for a content-generation validator; not documented further here.

### `pasapalabra_clues`
**Keyed by:** auto-id (`addDoc`). One shared bank feeding a planned family of four *Pasapalabra*-inspired games (La Silla Azul, Una de Cuatro, Palabras Cruzadas, El Rosco) — all four are built in solo mode; every non-solo mode (small rooms, whole-class, show mode tying all four into one run with El Rosco as a final) is intentionally NOT built yet. The architecture is deliberately laid so they can be added later without reworking this collection or `src/utils/pasapalabraGame.js` (the pure, mode-agnostic game-logic module every future mode is meant to call into — it takes a clue set + players in and gives scores out, with zero Firestore/UI coupling).
**Required fields:**
- `answer` (string, uppercase canonical form, e.g. `"PICASSO"`)
- `clue` (string)
- `letter` (string, single uppercase letter) — auto-derived from `answer[0]` at import time if not given explicitly; stored, not recomputed later, so a `"contiene"`-type clue (e.g. Frida Kahlo → letter `"F"`, not `"K"`) stays correct
- `type` (string) — `"empieza"` (default) or `"contiene"`; only `"empieza"` clues are usable by the letter-duel games (La Silla Azul, El Rosco)
**Optional fields:**
- `themes` (string[]) — for Una de Cuatro / Palabras Cruzadas theme packs (e.g. `["artistas"]`)
- `split` (string|null) — e.g. `"PI-CASSO"`, for Palabras Cruzadas; short words can omit it
- `alternates` (string[]) — other accepted answers, for a future typed-answer mode
- `createdAt` (ISO string)
**Example:**
```json
{ "answer": "PICASSO", "clue": "Pintor español que pintó el Guernica.", "letter": "P", "type": "empieza", "themes": ["artistas"], "split": "PI-CASSO", "alternates": [], "createdAt": "2026-12-02T10:00:00.000Z" }
```
**Landmine to watch for**: K and W are permanently skipped by the letter-duel games (`LETTER_GAME_SKIP_LETTERS` in `pasapalabraGame.js`) — there's no reasonable "empieza por K/W" Spanish vocabulary to sustain a full game. An answer starting with K/W (e.g. KIWI) is still valid and importable, it just only ever surfaces through a theme pack, never La Silla Azul/El Rosco. A letter needs at least ~15-20 `"empieza"` clues before `pasapalabraGame.js`'s `playableLetters` will ever offer it to a student — thin letters are exactly what `PasapalabraBankManager.jsx` (`/admin-pasapalabra-bank`) flags in red.

### `pasapalabra_scores`
**Keyed by:** `${game}_${uid}` (e.g. `silla_azul_${uid}`) — one doc per student per game, so a future second game (Una de Cuatro, etc.) just reuses this same collection with its own `game` value rather than needing a new collection each time.
**Required fields:** `game` (string, e.g. `"silla_azul"`), `uid`, `name`, `personalBest` (number), `lastPlayedAt` (ISO string)
**Example:** `{ "game": "silla_azul", "uid": "abc123uid", "name": "María G.", "personalBest": 14, "lastPlayedAt": "2026-12-02T10:05:00.000Z" }`
A run's score (correct answers before two misses) awards `2` points per correct answer via the normal points system, on top of updating this doc. The all-time leaderboard shown at game-over is this whole collection filtered to one `game` and sorted client-side by `personalBest` — deliberately not a Firestore `orderBy` query, since the collection is small enough (one doc per student who's ever played) that a composite index isn't worth adding yet.

---

### Site configuration & curriculum tracks (singleton docs)

All of these live under the `config` or `curriculum_tracks` collections as ONE doc per key — never one-doc-per-item.

### `config/academic_year_<YYYY_YYYY>`
e.g. `config/academic_year_2026_2027`. **Shape:** `{ map: [{ fecha: "YYYY-MM-DD", status: "school"|other, dia: number|null, ciclo: "A"|"B"|"", note: string, manualOverride: bool }] }`. This is the master day-number ↔ calendar-date mapping every other sequencer reads to resolve a día.

### `config/class_schedule`
**Shape:** `{ blocks: [{ section: string (must match a student's `section` field case-insensitively, e.g. "1B","4A","4B"), start: "HH:MM", end: "HH:MM" }], updatedAt: ISO string }` — 24-hour time, bell-schedule windows used for reassessment timing.

### `schedule_overrides/{YYYY-MM-DD}`
**Shape:** `{ blocks: [{ section, start, end }], updatedAt: ISO string }` — a partial override for one specific date (only the sections that actually change that day need an entry); merged on top of `config/class_schedule`.

### `config/gamification`
**Shape:** `{ titleTiers: [{ minPoints: number, title: string }], badges: [{ id: string, name: string, icon: string (emoji), tiered: bool }], lastUpdated: ISO string }`. `badges[].id` is what `pods[].badgeAward.badgeId` references.

### `config/chests`
Drives the chest reward system (`src/utils/chests.js`, `src/student/MisCofresPage.jsx`), editable via `UnlockablesManager.jsx`'s "Configuración de Cofres" section. Falls back to `chests.js`'s own `DEFAULT_CHEST_CONFIG` if this doc is ever missing (same posture as `ThemeUnlockToggle`'s hardcoded Calma-unlock fallback).
**Shape:** `{ tiers: [{ id: string, label: string, ratePerStreakDay?: number, cap?: number, points: number }] }`.
- `tiers` is **ordered rarest-first** — this order is load-bearing, not cosmetic: `rollChestTier` walks it in array order, independently rolling each non-last tier's chance (`min(cap, streak_count × ratePerStreakDay)`) and stopping at the first hit; the LAST tier is the guaranteed fallback and is the only one allowed to omit `ratePerStreakDay`/`cap` entirely. This same array order is also what the Trade Market's trade-up ladder reads live (`src/utils/tradeMarket.js`'s `nextTierUp`/`nextTierDown`, see the Phase 2 note under `users` below) — as of writing that's legendary, epic, mega, rare, common (matching the common game-rarity convention Common/Rare/Epic/Legendary, with Mega — not a standard rarity word — slotted in just below Epic; Scott initially had mega/epic the other way around, which put epic as the more COMMON of the two despite "feeling" rarer to him, and asked for them swapped), so e.g. 5 spare rares trade up into a mega chest, 5 spare megas into an epic chest. Reordering this array changes that ladder for free, with no code change — **but a reorder alone isn't enough to actually change which of two tiers is rarer**: `rollChestTier` tests each tier's OWN `ratePerStreakDay`/`cap` independently of its neighbors, so swapping mega and epic's positions without ALSO swapping their `ratePerStreakDay`/`cap` values would only change trade-ladder adjacency, not actual drop odds. When mega/epic were swapped, their rate/cap values were swapped too (while `id`/`label` stayed put, so no existing `unlockables.rarity` tag or `pendingChests`/`trade_listings` reference was orphaned — see the id-vs-label rename landmine below).
- `points` (every tier, including the last) is what opening that tier's chest always pays out. **Currently 0 for every tier, by deliberate admin choice** (see the Phase 1 note under `users` below — "the real reward is items now").
- **`dupeMultiplier` was removed entirely (Chest Rewards Redesign, Phase 2)**, not just zeroed — a repeat pull of an already-owned accessory used to pay `points × dupeMultiplier` as compensation for the "wasted" duplicate; now that a duplicate is real, tradeable value via `accessoryCounts`/the Trade Market, there's nothing to compensate for, so every accessory pull just pays the tier's own `points` (dupe or not). `UnlockablesManager.jsx`'s old "Multiplicador si ya lo tiene" admin field is gone too, and the field itself was deleted off the live `config/chests` doc rather than left as a dead, misleading knob.
- `tiers[].id` is exactly what an `unlockables` doc's `rarity` field references, and what a `users.pendingChests[].rarity` entry stores — renaming a tier's `id` (not just its `label`) orphans any already-tagged accessories and any chests already sitting in a student's `pendingChests` with the old id (they'd fall back to the last/common tier's styling in `MisCofresPage.jsx` and find no matching loot pool) — rename `label` freely, but treat `id` as a stable key once anything references it.
- **Opening a chest's points deliberately do NOT count toward earning more chests.** `MisCofresPage.jsx`'s `handleOpen` calls `awardPoints(uid, basePoints, { countsTowardChest: false })` — without that flag, a higher tier's own payout would immediately re-run the 100-points-per-chest threshold check and could grant several more chests on the spot, with the remainder carrying toward a 3rd. The flag still lets the payout count toward `total_points`/weekly/monthly/`daily_points` and the leaderboard; it just never touches `chestPoints`/`chestDayKey`. Every other `awardPoints` call site (15 of them, every real learning activity) omits the option and defaults to `true`, since those genuinely are "points earned today" for chest-earning purposes.
**Example (current 5-tier ladder — `points` all 0, per the Phase 1 policy change above):**
```json
{
  "tiers": [
    { "id": "legendary", "label": "Legendaria", "ratePerStreakDay": 0.0005, "cap": 0.05, "points": 0 },
    { "id": "epic", "label": "Épico", "ratePerStreakDay": 0.002, "cap": 0.15, "points": 0 },
    { "id": "mega", "label": "Mega", "ratePerStreakDay": 0.01, "cap": 0.3, "points": 0 },
    { "id": "rare", "label": "Rara", "ratePerStreakDay": 0.05, "cap": 0.6, "points": 0 },
    { "id": "common", "label": "Común", "points": 0 }
  ]
}
```

### `config/impostor_themes`
**Shape:** `{ s2: string[], s4: string[], lastUpdated: ISO string }` — plain line-separated theme prompts per course for the Impostor game.

### `config/pasapalabra`
**Shape:** `{ sillaAzulVisible, unaDeCuatroVisible, palabrasCruzadasVisible, roscoVisible, comidaCulturaVisible: bool }` — which switched games students can see; a missing one means hidden. Set with the switches in Pasapalabra — Banco de Pistas. Checked by both the hub tile and the game's own page (`fetchVisibility` in `pasapalabraAccess.js`); admins bypass it.

### `config/ticotalk` and `config/lecturas_index`
`ticotalk`: `{ clips: [{ id: 'drive:<file id>', url, title, cat, start?, end?, tico: bool, cine: ''|'s2'|'s4'|'ambos', desde?: 'YYYY-MM-DD' }] }`. `lecturas_index` is built by `saveIndex()`, never by hand: `{ topics: [{ t: title, s: shelf, p: country, l: { level: lecturaId } }], ib: [{ id, t, x: text letter, m: model }], count, ibOpen }`.

### `config/conectores_practica`
**Shape:** `{ items: [{ texto: string (must contain a literal `_` blank marker), respuesta: string, courses: string[] ('s2'/'s4') }] }`.
**Example:** `{ "items": [{ "texto": "Estudié mucho, _ no aprobé el examen.", "respuesta": "sin embargo", "courses": ["s2", "s4"] }] }`

### `curriculum_tracks/evaluaciones_master`
**Shape:** `{ s2: [{ dia: number, label: string }], s4: [{ dia: number, label: string }] }` — the quiz/exam calendar per course, read live (never cached) by `resolveCurrentEvalDia` in `src/utils/evaluaciones.js`.

### `curriculum_tracks/gramatica_master`
**Shape:** `{ s2: [{ dia: number, introText: string, repasoText: string, enlaces: string, recursos: string }], s4: [...] }` — `enlaces`/`recursos` are formatted-id strings referencing other collections (e.g. `grammar_pages`/`culture` ids), rows with all four fields empty are pruned on save.

### `curriculum_tracks/tareas_master`
**Shape:** `{ s2: [<task>], s4: [<task>] }`. Task: `{ id: string, day_assigned: number, day_due: number, tipo: string (one of "Dominio","VHL","KWL","Schoology","Escuchar","Leer","Hablar","Escribir","Proyecto","Práctica","Examen de IB","Señor+"), titulo: string, notas_opcionales: string, path_id: string (a `learning_paths` id, only meaningful when `tipo === "Dominio"` — a cross-course `path_id` is intentional and supported), url: string, enforceDueDate: bool, latePenaltyPerDay: number }`.
**Gotcha:** `enforceDueDate` gates BOTH archiving and late-grading penalties (`src/utils/learningPathProgress.js`'s `isPastEffectiveDueDate` checks it first and skips the due-date check entirely if falsy/missing) — older tareas created before this flag existed were never migrated and silently never archive no matter how overdue, unless backfilled via Tareas Sequencer's "🔄 Migrar Tareas Antiguas" button.

### `curriculum_tracks/vocab_master`
**Shape:** `{ s2: { [dia: string]: string[] (vocab_bundles ids) }, s4: { ... } }` — maps a día number (as an object key) to which vocab_bundles chapters are "live" through that day. Entries can go stale after a textbook rename changes `vocab_bundles` doc ids (see `vocab_bundles`'s gotcha above).

---

### Theming

### `temas`
**Keyed by:** admin-chosen id/slug.
**Required fields:** `name` (string), `styles.header` (string — a Tailwind gradient class string, or a raw CSS value parsed by `parseHeaderGradientStyle`)
**Optional fields:**
- `start` / `end` (`"MM-DD"` strings) — the theme's active date window within the school year
- `styles.accent` (hex color) — the theme's single global accent, used as the gradient-glow color for any themed card with no accent of its own
- `styles.cardGradientIntensity` (number, 0-1, default 0.4 when absent) — one setting for the WHOLE theme (not per card): how far each themed card's corner accent-glow creeps in, from a tight highlight (near 0) to a wide wash (near 1). Main always dominates the card (~80%+) regardless of this value — it's a radial `circle at 100% 0%` gradient, never the old even 2-stop diagonal
- `styles.cardOverrides` (object, per-card-key) — each entry is EITHER the original plain hex string (every theme built before this field existed still uses this shape — treated as `{main: thatColor}`, no accent of its own, falls back to the theme's global `styles.accent`), OR an object `{ main: hex, accent?: hex, intensity?: number }` since the main+accent+intensity redesign (`accent`/`intensity` are both optional — omitting `accent` inherits `styles.accent`; `intensity` here overrides `styles.cardGradientIntensity` for this one card only, settable via JSON import, no dedicated per-card UI). Read via `src/utils/resolveOverrideColor.js`'s `resolveOverrideMain`/`resolveOverrideAccent` everywhere a card needs just one flat color (the several "dark tile" cards — Learning Path, Practice Hub, Leaderboard, Hall of Fame, Recreo — and Destacado's own bespoke region-color system all only ever want `main`, never the gradient)
- `styles.fontHeading` (string), `styles.textures`, `styles.imageOverrides`, `styles.accentShades`, `styles.fonts`, `styles.textEffects.{presets,assignments}`, `styles.pageBackgroundImage`
- `styles.animatedLayer.particles` (array, JSON-paste-box only) — each `{ char?, url?, color?, direction: 'down'|'up'|'left'|'right', speed: number, fixedSpeed?: bool, count: number, sizeRange: [number, number] }` (`url` wins over `char` if both set)
- `effectConfig` (object) — single-species fallback particle config, same per-species shape as above, editable via plain admin controls
**Example:**
```json
{
  "name": "Otoño",
  "start": "10-01", "end": "10-31",
  "styles": {
    "header": "bg-gradient-to-r from-orange-800 to-amber-600",
    "fontHeading": "Inter",
    "accent": "#c2410c",
    "cardGradientIntensity": 0.5,
    "cardOverrides": { "evaluacion": "#c2410c", "calentamiento": { "main": "#7f1d1d", "accent": "#dc2626" } }
  },
  "effectConfig": { "char": "🍂", "color": "#d97706", "direction": "down", "speed": 1, "count": 40, "sizeRange": [12, 27] }
}
```

---

### Users & classroom ops

### `users`
**Keyed by:** Firebase Auth `uid`.
**Required fields (set at registration):**
- `uid`, `email`, `firstName`, `lastName` (strings)
- `role` (string) — `'student'`|`'admin'`
- `course` (string) — `'s2'`|`'s4'`
- `section` (string|null) — `'1B'`/`'4A'`/`'4B'`/etc., `null` if `independent`
- `highest_pod_reached` (number, starts 0), `current_path_points` (number, starts 0)
- `created_at` (ISO string)
**Optional fields** (accumulate over the student's lifetime, written by many different engines — not an exhaustive list, but the commonly-referenced ones):
- `independent` (bool) — opts the student out of the live roster/gradebook/leaderboard
- `preferredName` (string) — wired into the Seating Chart family ONLY (manager, print view, seat-pick prompt); NOT the Gradebook, leaderboards, or Schoology export
- `weekly_points`/`weekKey`, `monthly_points`/`monthKey` (number/string) — reset each period; see `leaderboard_history` for the only durable past-period record
- `activeReassessment` (object|null) — `{ circleId, expiresAt }`, the site-wide reassessment lockout flag
- `schoologyId` (string)
- `specialTrophies` (array, via `arrayUnion`/`arrayRemove`)
- `featuredBadgeId` (string)
- `rewardsSeen` (object) — `{ title: string, badges: object }`
- `seatPickGrant` (object|null) — `{ chartId, allowedFriends: 2, grantedAt: ISO string }`, deleted via `deleteField` once used (successful submit in `SeatPickPrompt.jsx`) or explicitly declined/revoked (see `seating_charts` below — `chartId` always points at the **draft** chart, never the live one)
- `avatarConfig` (object|null) — `{ style: 'adventurer', options: {...}, accessoryId: string|null, accessoryImageUrl: string|null }`, written by `src/student/AvatarBuilderPage.jsx` (route `/mi-avatar`). `style`/`options` drive `src/utils/avatarCatalog.js`'s self-hosted DiceBear generation (no hosted-API calls) — **multiple styles as of the `unlockables` `avatar_style` type** (see below): a `STYLES` registry maps a style id to its own `@dicebear/<id>` package plus a hand-authored `features` list (which parts are a `'variant'`/`'color'`/`'toggle'` is an editorial call per style, not derived from the DiceBear schema — see that file's own comments before adding a third style). `options` is a flat map whose KEYS depend entirely on the active style — Adventurer's is `{hair, hairColor, eyebrows, eyes, mouth, skinColor, glasses, earrings, features, backgroundColor}`, Bottts' (unlocked via `unlockables`) is `{baseColor, face, eyes, mouth, top, sides, texture, backgroundColor}`, Big Ears Neutral's (also unlocked via `unlockables`) is `{eyes, nose, mouth, cheek, backgroundColor}`, Avataaars' ("Clásico") is `{top, hairColor, eyebrows, eyes, mouth, facialHair, accessories, clothing, clothesColor, skinColor, backgroundColor}`, Big Smile's ("Sonrisa") is `{hair, hairColor, eyes, mouth, accessories, skinColor, backgroundColor}`, Pixel Art's ("Pixel") is `{hair, hairColor, eyes, mouth, skinColor, clothing, clothingColor, glasses, hat, beard, backgroundColor}`, Notionists' ("Moderno") is `{hair, body, brows, eyes, nose, lips, beard, glasses, gesture, backgroundColor}`, Cats' ("Gato") is `{head, eyes, mouth, body, tail, furColor, pattern, collar, collarColor, toy, scene, backgroundColor}`, Dogs' ("Perro") is `{body, ears, eyes, muzzle, mouth, tail, furColor, hair, pattern, collar, collarColor, toy, backgroundColor}`, Marbles' ("Mármol") is `{eyes, mouth, blend, sphereColor, blendColor, tintColor, inkColor, nose, top}` (no `backgroundColor` — this style's own definition has only one fixed background value, nothing to pick), Line Face's ("Línea") is `{eyes, mouth, nose, inkColor, backgroundColor}`, Fun Emoji's ("Emoji") is `{eyes, mouth, backgroundColor}` — never assume Adventurer's key names generically. Twelve styles total as of this round (Adventurer free/default; the other eleven each gated by their own `unlockables` `avatar_style` row) — adding another later is still just one more `STYLES` entry plus one more `unlockables` doc, nothing else to touch. **Scott's convention for a new `avatar_style` unlock's default `unlockPoints`**: continue incrementing by 500 from the current highest `avatar_style` value (not a hand-picked "spread" per style's perceived rarity) — e.g. Robot sits at 7500 (he adjusted it himself after the fact), Orejas Grandes at 8000, the batch of four Sonrisa/Clásico/Pixel/Moderno were set to 8500/9000/9500/10000 in that order, and the next batch of five — Gato/Perro/Emoji/Mármol/Línea, in the order Scott asked for them — are 10500/11000/11500/12000/12500. Default to this increment-by-500 scheme for any future batch rather than reinventing a tiered spread — he freely rebalances the actual values himself in Unlockables Manager afterward regardless, so getting the exact number right matters less than following the increment convention he's chosen.
- **Landmine (resolved, but know this before adding a 13th style): Cats/Dogs/Marbles/Line Face/Fun Emoji run on a SECOND, incompatible generation of DiceBear.** The 7 styles above all use DiceBear v9's per-style JS packages (`@dicebear/<id>`, each with a `schema`/`create` export, rendered via `createAvatar(module, options)`). DiceBear v11 (released days before these 5 were added) replaced that entirely with one shared `@dicebear/styles` package of JSON style *definitions* plus a class-based renderer (`new Avatar(new Style(def), options)`) — and these 5 styles were never published as standalone v9-era packages at all, so getting them required bringing in v11 specifically, not just `npm install`-ing a missing package. Since `@dicebear/core` v9 and v11 share the same package name, v11's copy is installed under the alias `dicebear-core-v11` (see `package.json`) so both majors coexist — the 7 v9 styles were NOT migrated or touched, avoiding any risk to already-saved `avatarConfig.options` built against v9's key names. A `STYLES` entry for one of these 5 carries `v11: true` + `styleDef` (the imported JSON) instead of `module`; `getStyleFeatures`/`getDefaultOptionsForStyle`/the picker UI are completely unaware of the distinction (same `{key, label, kind, options}` shape either way) — only `buildDicebearOptions`/`generateAvatarSvgMarkup` branch on `style.v11`, for two real differences: (1) v11 renamed every COMPONENT option to `<name>Variant` (e.g. `headVariant`) while keeping the matching on/off field as plain `<name>Probability` (not `...VariantProbability`) — colors are untouched, same `<name>Color` convention either version — so our own saved config keys stay version-agnostic (`avatarConfig.options.head`, never `.headVariant`) and only the OUTGOING DiceBear field name differs, computed in `dicebearFieldName()`; (2) v11's schema validator rejects the literal string `'transparent'` for `backgroundColor` (v9 accepts it as a special case) hard enough that the WHOLE options object fails validation, with every other field reported as "invalid type" too (an `anyOf`-schema artifact, not actually about those fields) — an empty array (`backgroundColor: []`) is v11's own equivalent, confirmed to render `fill="none"` same as v9's `'transparent'`, so `buildDicebearOptions` special-cases that one value for `v11` styles. The existing `uniquifyIds()` id-collision fix (just above) already covers v11 output for free — it worked out that v11 SVGs have the exact same per-component clipPath/group id collision risk across multiple avatars on one page, confirmed by direct inspection, and the fix is pure regex over any `id="..."`/`url(#...)` pattern regardless of which DiceBear generation produced it. **`backgroundColor` is a DiceBear CORE option** (`@dicebear/core`'s own schema, not any one style's), so every style accepts it, but most styles' own schemas don't declare a `.default` swatch palette for it — `avatarCatalog.js`'s `DEFAULT_BACKGROUND_PALETTE` (a soft pastel set, DiceBear's own commonly-published example colors, with `'transparent'` prepended as the "off" option) is the fallback swatch list for those. A style whose own schema DOES declare a `.default` for it (Big Ears Neutral's is a set of skin-tone hexes) uses that instead, same as any other color feature — and in Big Ears Neutral's specific case `'transparent'` is deliberately NOT offered, because that style's artwork has no separately-filled head/face shape at all (just floating eyes/nose/mouth details), so a transparent background reads as a hollow, faceless head rather than "no background" the way it does for Adventurer/Bottts (both of which have a real painted body underneath). Adding `backgroundColor` (or any other option) to a style a student can already use is simpler than it sounds: there's no second place to register it, just one more entry in that style's own `features` array in `avatarCatalog.js` — the picker UI, the cycling logic, and the save/render path are already fully generic over whatever's in that list. Every DiceBear built-in part WITHIN a style is free/ungated for all students (curating "which of the 45 hair variants are free" wasn't worth the admin busywork) — only the alternate style itself is points-gated, plus Scott's own uploaded overlay accessories. `'adventurer'` (`DEFAULT_STYLE_ID` in `avatarCatalog.js`) is always free regardless of `unlockables` — `AvatarBuilderPage.jsx`'s unlock check special-cases it rather than requiring an `unlockables` doc to exist for it. Switching styles in the builder resets `options` to that style's own defaults (`getDefaultOptionsForStyle`) rather than carrying over the old style's values, which wouldn't map onto the new one's keys at all. `accessoryImageUrl` is a **denormalized snapshot** of an `unlockables` doc's `imageUrl` at save time (see below) — not live-linked, so replacing that image later doesn't retroactively update students who already saved with the old one. **"Miradas Rápidas" (quick-look presets)**: `avatarCatalog.js`'s `QUICK_LOOK_PRESETS`/`applyQuickLook(presetId, options, styleId)`, a row of buttons in `AvatarBuilderPage.jsx` inspired by DiceBear's own named presets page (`dicebear.com/styles/<id>/presets/`) — but that page isn't reachable from this environment's network, and none of its names ("Sepia", "Duotone", "Bare", etc.) appear anywhere in the `@dicebear/styles` package's own JSON files, so these are hand-picked recreations of the same spirit, not DiceBear's literal values. Built generically off whatever `kind: 'color'`/`'toggle'` features a style's own list already has (nothing per-style to maintain) — a preset only ever changes feature VALUES on top of whatever the student already picked (hair/eyes/mouth shape never changes), matching how DiceBear's own pages describe these as a color treatment, not a different avatar. `bare` turns every toggle off and sets `backgroundColor` to `'transparent'` only if that style's own palette offers it (skipped for e.g. Big Ears Neutral, matching why that style never offers 'transparent' at all — see above); `sepia`/`greyscale`/`duotone` recolor every `color`-kind feature to one shared tone with `backgroundColor` getting its own second, complementary tone (matching DiceBear's own "sepia: one warm brown for skin, hair and paper" description); `sunrise` only changes `backgroundColor` (DiceBear's own version is a true gradient; our data model only supports a single flat color per field, so this is a warm solid approximation, not a gradient).
A student with no `avatarConfig` yet (or missing `.options`) renders that style's own defaults seeded off their own `uid`, so nobody ever shows a broken avatar — and a config saved before alternate styles existed (no `style` field at all) falls back to the default style, never crashes. Rendered via the shared `src/components/StudentAvatar.jsx` in Header.jsx and LeaderboardCard.jsx (LeaderboardCard's `rows.map` must carry `avatarConfig` through explicitly — it doesn't flow through automatically, see its row-shape code) — this component forwards `avatarConfig.style` straight through to `generateAvatarSvgMarkup`, so it never needs touching again when a new style is added.
- **Fixed landmine: DiceBear SVG element ids collide across avatars rendered on the same page.** Every style's raw SVG string (`avatar.toString()`) includes at least `id="viewboxMask"` (some styles/variants add more, e.g. Bottts' `faceRound01-a`), referenced internally via `url(#viewboxMask)`. These ids are only unique WITHIN one avatar's own markup, but every call site injects that raw string via `dangerouslySetInnerHTML` with no scoping — so the instant two avatars render on the same page (the Leaderboard being the everyday case, since it shows many students at once), their `id="viewboxMask"` elements collide in the page's one global id namespace, and `url(#viewboxMask)` resolves to whichever element comes FIRST in the DOM, not necessarily the one that avatar itself defined. A later avatar whose own canvas (`viewBox`) is bigger than that first one's mask rect then gets silently clipped down to the wrong, smaller size — invisible for small gaps, but it made the newly-added Notionists style (`viewBox="0 0 1744 1744"`, far bigger than any prior style) render as a near-blank sliver next to any earlier, smaller-viewBox avatar in the same list. The same bug already existed between the three original styles (visually subtler, since none of their viewBoxes/orderings happened to produce an obviously-broken result) — not something the new styles introduced, just the first time it became visible. Fixed generically in `generateAvatarSvgMarkup` itself (`uniquifyIds`): every `id="..."` (and its matching `url(#...)`/`href="#..."`) gets suffixed with a counter unique to that render call, before the string is ever handed to a component — covers every style, every call site, including two instances of the very same style rendered together, with nothing for a future style to opt into by hand.
- **Chest system** (`src/utils/chests.js`): every full 100 points earned on one calendar day grants a chest (a 350-point day grants 3, not 1); which tier it is gets rolled at grant time against the **admin-configurable** tier list in `config/chests` (see that doc's own entry below) — not a hardcoded formula.
  - `chestPoints` (number) / `chestDayKey` (string, `YYYY-MM-DD`) — the real "points earned today" counter that drives chest thresholds, kept **deliberately separate** from `daily_points` (shown to students as "📅 Hoy" in `StudentLearningPath.jsx`) even though that field also resets correctly now — see the `daily_points`/`dayKey` note just below. Keeping chests on their own pair means they're not along for the ride if `daily_points`' reset logic or purpose ever changes again.
  - **`daily_points`/`dayKey`**: `daily_points` used to just accumulate forever like `total_points` (no reset logic anywhere, despite its "today" display), until the chest system above made that a real problem and it was fixed — `dayKey` (`YYYY-MM-DD`) now gates it exactly like `weekKey`/`monthKey` do for the other two periods, across all 4 writers (`pointsHelper.js`'s `awardPoints`, `CalentamientoEngine.jsx`, `CuriosidadQuizEngine.jsx`, `StudentLearningPath.jsx`'s own direct-write path). If a 5th point-earning engine is ever built with its own inline Firestore write (rather than calling `awardPoints`), it needs the same `dayKey` gate added by hand — there's no shared hook that catches this automatically.
  - `pendingChests` (array) — `{ id, rarity: <a tier id from config/chests>, earnedAt }`, unopened chests. Opened via `/mis-cofres` (`MisCofresPage.jsx`), which removes the exact chest object via `arrayRemove(chest)` (relies on having the literal object instance from the read, not a reconstructed one — `arrayRemove` needs a deep-equal match), rolls one accessory from the matching rarity's `unlockables` pool (`pickRandomItem`, a plain top-level function — NOT an inline `Math.random()` in the component body, which the `react-hooks/purity` lint rule flags even inside an event handler), and **always** awards that tier's configured `points`, same amount whether the rolled accessory is new or a dupe — see the Phase 2 note below for why the old dupe-doubling (`dupeMultiplier`) was removed rather than kept. A tier with no accessories tagged for it yet just pays out the points with no item, rather than stranding the chest. That payout is awarded with `countsTowardChest: false` so it can't cascade into more chests — see `config/chests`' own entry above for why.
  - `dailyChestClaimKey` (string, `YYYY-MM-DD`) — **Free Daily Chest, built Dec 2026.** Scott's own ask: a student can claim one chest per calendar day for free, independent of the points-earned chest system — his own worked example: claim the free daily chest, then earn 105 points → still earns a SECOND (points-earned) chest at the usual 100-point threshold, with 95 more points needed for a third, exactly as if the daily claim never happened. Deliberately kept on its own key rather than touching `chestPoints`/`chestDayKey` at all — same "don't let an unrelated mechanic ride along on this counter" posture as the `chestPoints`/`daily_points` split documented above. `chests.js`'s `isDailyChestClaimedToday(userData)` / `buildDailyChest(tiers, streakCount)`: the latter rolls a tier with the exact same `rollChestTier` odds (keyed off the student's current streak) as any other chest — "free" means no points cost, not worse odds — and returns a chest object in the identical `pendingChests` shape a points-earned one gets. `MisCofresPage.jsx`'s new "🎁 Cofre Diario Gratis" card (above the regular pending-chests grid) calls `handleClaimDaily`, which just `arrayUnion`s that one chest into `pendingChests` and sets `dailyChestClaimKey` to today — opening it afterward goes through the exact same `handleOpen` flow as any other chest (collection-completion checks, Trade Market eligibility, `chest_alerts` logging if it happens to roll Epic/Legendary), nothing special-cased past the claim itself.
  - `ownedAccessoryIds` (string[]) — permanent ownership from a chest pull. `AvatarBuilderPage.jsx`'s accessory-unlock check is now just `ownedAccessoryIds.includes(item.id)` — see the chest-only policy change under `unlockables` below; there's no points-threshold path for `avatar_accessory` at all anymore.
  - **Integration point — 4 places, not 1**: despite `pointsHelper.js`'s `awardPoints()` looking like the universal point-award chokepoint, 3 major engines (`CalentamientoEngine.jsx`, `CuriosidadQuizEngine.jsx`, `StudentLearningPath.jsx`) maintain their own hand-rolled copy of the same weekly/monthly/streak logic and never call it at all. `computeChestAward(existingData, pointsEarnedThisSave, bumpedStreakCount)` (now **async** — it reads `config/chests` via `getCachedDoc`) had to be wired into all 4 separately with an `await`, spread into each one's existing write payload the same way `bumpStreak(data)` already was — a 5th point-earning engine built the same way (its own inline Firestore write, not calling `awardPoints`) needs the same addition by hand; there's no single shared hook that would catch it automatically.
- **Chest Rewards Redesign, Phase 1** (Dec 2026 — redeemable perks + collection infrastructure): chests stopped paying bonus points on their own (every `config/chests` tier is at `points: 0` by deliberate admin choice, not a bug — the real reward is items now) and gained two new drop categories alongside the original `avatar_accessory`. Same "4 places, not 1" caveat as the chest system above applies to both new mechanisms below — any point-earning/streak-breaking engine built outside `pointsHelper.js`'s `awardPoints()` needs them wired in by hand.
  - **`perkTokens`** (array) — `{ id, kind, wonAt, params }`, one entry per won-but-unredeemed consumable perk. `kind` is one of `near_miss_pass`, `grade_bump`, `skip_segment`, `double_points`, `streak_freeze`, `song_ticket`, `gate_reduction` (matches the winning `unlockables` doc's `targetId` — `pass_card`/`time_boost` are the two perk kinds that are flat counters instead, never a `perkTokens` entry at all, see their own notes under `users.passCards`/`users.timeBoosts`). `params` is a **snapshot** of that doc's mechanic fields (`tolerancePercent`, `boostPercent`, `durationMinutes`+`multiplier`, or `reductionType`+`reductionAmount`) taken at win time, not live-linked — a later catalog edit never retroactively changes a token a student already holds. Redeeming one removes it via `arrayRemove(token)` (exact-object match, same idiom as `pendingChests`). Won from a chest exactly like an `avatar_accessory` (same rarity-pool pick in `MisCofresPage.jsx`), except perks never "dupe" — a second one just stacks as another array entry, there's no `ownedAccessoryIds`-style single-copy ownership concept for a consumable.
    - **`near_miss_pass`** redemption (`src/utils/perkRedemption.js`'s `redeemNearMissPass`) targets `recuperaciones` (the Phase-A gate quiz), **not** `reassessment_attempts` — the real reassessment exam has no pass/fail concept at all in this app (its score is hand-entered into Schoology by the teacher), so `recuperaciones.passed` is the only real boolean this can flip. Fully automated: if `bestScore >= passThreshold - tolerancePercent`, it merge-writes `passed: true` plus a `{..., viaPerk: true}` entry in `attempts` (so the history stays honest), no teacher review. `passThreshold` is resolved by scanning `practice_pods` for the pod whose `${path_id}__${pod.id}` matches the recuperación's `circleId` — recuperación/reassessment circles are a Practice Hub-only concept, never `learning_paths`.
    - **`grade_bump`** (Dec 2026, see "Planned ideas" above for the full design story) is `near_miss_pass`'s mirror image on the OTHER side of the recuperación/reassessment boundary: it targets a Learning Path segment's `masteryThreshold`, never a gate's `passThreshold`. Same tiered `boostPercent` scheme as `near_miss_pass` (Rare 10% / Mega 15% / Epic 20% / Legendary 25%). Redemption lives entirely in `StudentLearningPath.jsx`, not a shared `perkRedemption.js` helper — `lastFailedAttempt` (in-memory-only state, `{segId, score, masteryThreshold}`, set on a failing `onComplete` branch, cleared on a pass) gates a "📈 Usar Bono de Nota" button shown right on that failure's own feedback modal, only when the held token's `boostPercent` would actually clear that `masteryThreshold`. Redeeming it writes through the exact same pointer-advance (`nextSegmentPointer` + `buildGradedProgressNode`) a real pass would — no per-segment score is stored anywhere for a Dominio path (percent-complete is purely the `podIndex`/`segmentIndex` pointer), so a bumped pass is structurally indistinguishable from a natural one to every downstream reader, Schoology export included.
    - **`skip_segment`** (legendary) only ever targets the student's own *current* active segment (`WorkoutEngine`'s `onComplete` never allows completing out of order, so there's nothing to pick) and counts as a full 100%/mastered completion for every downstream reader — confirmed `StudentLearningPath.jsx`'s completion %, `highest_pod_reached`, and badge triggers all derive purely from the `podIndex`/`segmentIndex` pointer in `users.progress[pathId]`, with no per-segment score stored anywhere to fake. Awards **0 points** (the legendary chest that earned the token already paid out). The button lives inline on `StudentLearningPath.jsx` next to the current segment, not on the rewards page, since that's the only place the right pods/task/due-date context already exists; it still goes through `buildGradedProgressNode` for late-credit parity when the tarea has `enforceDueDate: true`.
    - **`double_points`**: `users.activeMultiplier = { multiplier, expiresAt }`, manually activated (a button on `/mis-recompensas`), never stacks — activating one always just resets a fresh window from that moment, it doesn't compound or extend. Applied via `src/utils/perkMultiplier.js`'s `applyActiveMultiplier(data, rawPoints)`, called in all 4 point-award places *before* any weekly/monthly/daily/chest math sees the points, so it's a genuine multiplier on everything downstream, not a display trick on one number. `Header.jsx` shows a live countdown badge while active, purely cosmetic (the real expiry is enforced server-side on the next point award, not by the countdown reaching zero).
    - **`streak_freeze`**: auto-insurance, not manually activated — a student can't know in advance which day they'll miss. `src/utils/perkStreakFreeze.js`'s `applyStreakFreeze(data, bumpedFields)`, called right after `bumpStreak(data)` in all 4 places: if a reset was about to happen (not a brand-new streak) and an unredeemed `streak_freeze` token exists, overrides back to "continuing" and returns that token for `arrayRemove`.
    - **`song_ticket`**: the one perk that keeps a manual review step. Submitting (from `/mis-recompensas`) writes to the new `song_submissions` collection and consumes the token immediately — the pending state lives on the submission, not the token. `/admin-song-tickets` (`SongTicketQueue.jsx`) lists pending ones for approve/reject; no pending-count badge anywhere in `adminLinks.js` for this, matching the same precedent as the existing reading-cards grading queue. **Legendary-only, Dec 2026** (its one `unlockables` doc was moved off `common` to `rarity: 'legendary'` — no other tier drops it). The underlying mechanic is the same request-and-approve flow either way, but Scott's own framing for what a Legendary pull specifically means is a step up from "play my song in class": "pick a song we will do an activity with (assuming it's appropriate)" — i.e. build a whole class activity around the song, not just play it. That's a judgment call Scott makes by hand when he reviews a submission in `SongTicketQueue.jsx`, not a schema or code distinction — there's only one `song_ticket` kind and one review queue.
  - **`ownedCollectionRewards`** (string[] of `unlockables` ids) — parallel to `ownedAccessoryIds` but for the new `collection_reward` type, kept separate since a collection reward renders as a flag background behind the avatar circle (`StudentAvatar.jsx`, `avatarConfig.backgroundImageUrl` — a denormalized snapshot taken at save time in `AvatarBuilderPage.jsx`'s "Fondo" picker, same convention as `accessoryImageUrl`), not a corner badge. Granted automatically by `MisCofresPage.jsx` the instant a newly-won `avatar_accessory` with a `collection` tag completes that set (`chests.js`'s `checkCollectionCompletion` — pure lookup, no write of its own) — never itself rolled from a chest.
- **Chest Rewards Redesign, Phase 2** (Dec 2026 — duplicate trade-up + peer-to-peer Trade Market, `/mercado`, `src/utils/tradeMarket.js`, `src/student/TradeMarketPage.jsx`): closes a real gap Phase 1 left open — a repeat chest pull of an already-owned `avatar_accessory` paid double points (`dupeMultiplier`, see `MisCofresPage.jsx`'s `handleOpen`) but the extra copy itself was never recorded anywhere, so there was no way to know a student had a "spare" to trade.
  - **`accessoryCounts`** (object `{ [itemId]: number }`) — new field, added ALONGSIDE `ownedAccessoryIds`, never replacing it. `ownedAccessoryIds` keeps meaning exactly what it always has (plain membership, read by every existing unlock check) and no reader of it changed. `accessoryCounts` is the only new thing: total copies of that item ever won, written by `MisCofresPage.jsx`'s `handleOpen` on EVERY `avatar_accessory` grant now (`increment(1)` via a dotted field path, e.g. `accessoryCounts.unlockable_avatar_vejigante` — safe because it's written with `updateDoc`, not `setDoc({merge:true})`, see the bucketing-schemes dotted-key footgun earlier in this file). **A "spare" of item X is `accessoryCounts[X] - 1`** — the first copy is never spendable, so a student can never trade away their only one. This is the only place in the app that tracks quantity rather than plain ownership.
  - **The old `dupeMultiplier` bonus-points-on-dupe mechanic was removed entirely, not folded into this redesign** — once a duplicate became real tradeable value via `accessoryCounts`, there was nothing left to compensate for by doubling points, so every accessory pull (dupe or not) now just pays the tier's own `points` (currently 0 for every tier anyway, per the Phase 1 policy change — see `config/chests` above). Confirmed explicitly with Scott: "There is no longer any cashing duplicates in for points."
  - **Mechanic 1 — self-serve trade-up, no partner needed**: `src/utils/tradeMarket.js`'s `convertSparesToChest(uid, tier, chosenItems, tiers, catalogItems)`. A student spends spare items of one rarity tier (their own choice of which specific items, picked via a qty-stepper UI — spares are tied to real items, not an abstract pool) for 1 new chest of the tier one step rarer, per `config/chests`' own live array order (`nextTierUp` — rarest-first, so e.g. 5 spare rares become a mega chest, 5 spare megas become an epic chest; reordering that array changes the ladder with no code change). Required quantity is `TRADE_QTY` (5) **except at the rarest tier**, which has no tier above it to step into — spending `TOP_TIER_SAME_QTY` (4) of ITS OWN spares there instead rerolls a brand-new chest of that same top tier (4 legendary duplicates → a fresh legendary chest). Grants the new chest via the exact same `pendingChests` object shape `computeChestAward` already produces, so `MisCofresPage.jsx`'s own opening flow needed zero changes.
  - **Mechanic 2 — peer-to-peer Trade Market**: a student explicitly lists one of their own spares (`listItemForTrade`) — the copy is escrowed (`accessoryCounts` decremented) the instant it's listed, so it can't also be spent via mechanic 1 or listed twice, and listing it IS the owner's consent (confirmed with Scott: no separate seller-approval step). Any OTHER student, site-wide (not restricted to course/section — also confirmed), can buy it instantly (`buyListing`) by paying `TRADE_QTY` (5) of their OWN spares at the tier one step more common than the listed item's tier — **except at the commonest tier**, which has no tier below it to price in: it lists for `BOTTOM_TIER_SAME_QTY` (2) of its OWN spares instead (2 common duplicates buys a classmate's specific spare common item they're willing to part with). Either way the exact offered items physically transfer to the seller's `accessoryCounts` (not melted into an abstract currency), so the seller's new spares compose naturally with mechanic 1 afterward, matching Scott's own walkthrough ("that person can use those 5 duplicates... and open up a new rare chest"). Both mechanics' functions are Firestore transactions (`runTransaction`, same pattern `pointsHelper.js`'s `awardPoints` already uses) that re-verify spare counts fresh at write time — never trust a stale client read — so two students can never race to double-spend the same spare or buy an already-sold listing.
  - **`nextTierUp`/`nextTierDown`** (in `tradeMarket.js`) return the tier ITSELF at the two ends of the array, rather than `null` — `isTopTier`/`isBottomTier`/`convertQtyFor`/`listingQtyFor` are what a caller actually checks to know the same-tier edge case applies and which quantity to require.
  - **`trade_listings`** (new collection, see its own entry below) is what a listing actually is.
- **Chest Rewards Redesign, Phase 3** (Dec 2026 — Pass Card): `passCards`
  (plain number, default absent/0) — a flat countable resource, deliberately
  NOT shaped like `perkTokens` (there's nothing per-use worth remembering,
  unlike `tolerancePercent`/`durationMinutes`, so no array of individual
  tokens). Granted two ways: +10 on completing ANY collection
  (`MisCofresPage.jsx`'s `handleOpen`, right where
  `checkCollectionCompletion` resolves a reward), and from Rare/Mega/Epic/
  Legendary chests (1/3/10/25) via a `type: 'perk', targetId: 'pass_card'`
  catalog doc's `passCardQty` field, `increment`-ed directly rather than
  pushed as a `perkTokens` entry — see the Pass Card note under "Planned
  ideas" above for the full catalog-authoring story, including the discovery
  that no perk had ever had a real catalog doc before this round.
  Spent via `src/utils/passCard.js`'s `redeemPassCard(uid)` (plain
  read-then-decrement, not a transaction — self-serve/single-party, same
  risk tolerance as `perkRedemption.js`) from a "🎫 Usar Pase" button inside
  `WorkoutEngine.jsx` on any unanswered question, which marks that question
  correct and reveals the right answer — see that same "Planned ideas" note
  for the full mechanic and why wiring it only into `WorkoutEngine.jsx` is
  what keeps it out of the real reassessment exam for free. Displayed
  read-only (no action needed there) on `/mis-recompensas`.
- **Chest Rewards Redesign, Phase 4** (Dec 2026): pets have duplicates too, counted in
  **`petCounts`** (`{ [petId]: number }`), the pet-side mirror of `accessoryCounts`. The two counts are
  separate fields, but **pets and accessories of the same rarity mix freely in every trade** (Scott,
  Dec 29, 2026; they used to be kept apart): 3 rare accessories and 2 rare pets make a mega chest, and
  either one pays for any offer. `/mercado` shows them in one list. Which field an item's count is in
  always comes from the catalog's own `type` (`countsKeyOf` in `tradeMarket.js`), never from its id: a
  few pets still have an `unlockable_avatar_*` id. A listing keeps its own `kind`, because
  `cancelListing` gets no catalog; without one it is an older offer, always an accessory.
**Example:**
```json
{
  "uid": "abc123uid", "email": "student@uticak12.org", "firstName": "María", "lastName": "González",
  "role": "student", "course": "s2", "section": "1B",
  "highest_pod_reached": 3, "current_path_points": 1250,
  "created_at": "2026-08-20T12:00:00.000Z",
  "preferredName": "Mari"
}
```

### `seating_charts`
**Keyed by:** `${course}_${section}` (e.g. `s2_1B`) — see `chartIdFor` in `src/utils/seatingLayout.js`. **A second, independent doc exists per course+section** at `${course}_${section}_draft` (`draftChartIdFor`) — "the chart Scott is currently building for next time," entirely separate from the live doc above.
**Shape:** `{ course, section (strings), assignments: { [podId]: uid[] }, updatedAt: ISO string }` — identical shape for both the live doc and its draft.
**Landmine (fixed): seat-picking used to target the live chart, not a draft.** `SeatingChartManager.jsx`'s "Dejar elegir mesa" button grants a top-earning student a one-time invite to pick their own table (`SeatPickPrompt.jsx`, shown via `Header.jsx` whenever `seatPickGrant` is set) — but until this was separated out, the grant's `chartId` pointed at the LIVE chart, the same one the admin builder edits. Once a chart is fully built (the normal state — every pod at capacity), a granted student has **zero open seats anywhere**, so they can never successfully submit a pick. Since the grant only clears on a successful submit (`deleteField()`), this manifested as "it doesn't save for them" + "the invitation keeps reappearing every login" — two symptoms of the same root cause, not two separate bugs. Fixed by always pointing `seatPickGrant.chartId` at the **draft** doc (auto-created empty on first grant via `ensureDraftExists`) regardless of which chart the admin happens to be viewing — a draft always has room. `SeatingChartManager.jsx` now has a Live/Draft mode toggle; "🚀 Publicar como Mesa Actual" copies the draft's `assignments` onto the live doc and deletes the draft so the next month's build starts empty again (no history of past charts is kept — publishing is a straight overwrite, matching how "Mezclar" already replaces the live chart in place). **"Mezclar todo" (`randomize()`) always wipes and fully re-shuffles whatever chart is currently open** (draft or live), picked seats included. **"Llenar lugares vacíos" (`fillEmptySeats()`, Jan 1, 2027) only seats the students without a table and moves nobody else**: let students pick first, then press it. Both use `seatStudents()` in `seatingLayout.js`. A student can also decline a pending invitation outright (`SeatPickPrompt.jsx`'s "No thanks, I'll keep my spot") without picking anything, and an admin can revoke one from the roster list — neither existed before this fix, since previously the only way a grant ever cleared was a successful seat pick.

### `seating_notes`
**Keyed by:** `uid` (one per student).
**Shape:** `{ note: string, preferFront: bool, avoidIds: string[] (other student uids to seat away from) }`.

### `unlockables`
**Keyed by:** auto-id.
**Required fields:** `label` (string), `type` (string — `'theme'`, `'avatar_accessory'`, `'avatar_style'`, `'perk'`, `'pet'`, or `'collection_reward'`), `targetId` (string — e.g. a theme's unlock-toggle target; for `avatar_accessory`/`pet` just a human-chosen slug, not read by anything; for `avatar_style` a real id from `avatarCatalog.js`'s `STYLES` registry, e.g. `"bottts"` — **never the default style's id**, which is always free and never needs an `unlockables` doc; for `perk` one of the fixed mechanic kinds — `pass_card`, `near_miss_pass`, `grade_bump`, `skip_segment`, `double_points`, `streak_freeze`, `song_ticket`, `time_boost`, `gate_reduction` — see the Chest Rewards Redesign note under `users` above; for `collection_reward` the collection slug its pieces share), `unlockPoints` (number — **not used** for `avatar_accessory`/`perk`/`pet`/`collection_reward`, see below)
**`avatar_style`** behaves exactly like `theme` — a plain points threshold, nothing else (no `imageUrl`/`rarity`/season window, no chest integration, no `ownedAccessoryIds`-style permanent-ownership path). `UnlockablesManager.jsx` renders `targetId` as a dropdown of `AVAILABLE_STYLES` (minus the default style) for this type specifically, rather than the free-text input every other type gets — a typo'd style id would otherwise silently never match anything in `AvatarBuilderPage.jsx`'s unlock check, the same silent-failure shape as other guessed/typo'd id landmines in this file. Both the admin list and the "+ Nuevo Desbloqueable" draft form render a live DiceBear preview (via the shared `StudentAvatar.jsx`, same component students see) next to an `avatar_style` row, instead of the `imageUrl` thumbnail an `avatar_accessory` gets — there's no uploaded image for a style, the preview IS the real generated avatar.
**`pet`** (new Dec 2026) is chest-droppable exactly like `avatar_accessory` — same `rarity`/`weight`/`collection`/season fields, same pool-filter in `MisCofresPage.jsx`'s `handleOpen`, authored via `ChestRewardsManager.jsx`'s same form (uploads to a `pets/` Storage folder instead of `avatar_accessories/`). What's different is ownership and rendering, not drop mechanics: granted into `users.ownedPetIds` (a separate plain membership array, not `ownedAccessoryIds`) — **plus, as of Dec 2026, `users.petCounts` (see the Chest Rewards Redesign, Phase 4 note under `users` below) tracks HOW MANY copies, mirroring `accessoryCounts`, so a duplicate pet pull is a real tradeable spare instead of just vanishing** — and a student's EQUIPPED pet is a deliberate, separate choice (`avatarConfig.petId`/`petImageUrl`, set via `AvatarBuilderPage.jsx`'s "Mascota" section) rendered by `StudentAvatar.jsx` as a sibling docked just outside the avatar circle's edge — NOT layered inside the circle the way `accessoryImageUrl` is. That distinction is the entire point of the feature (Scott: a pet is "a separate thing... not actually on their avatar," unlike an accessory in "the bottom right corner"). **Pet roster so far**: `unlockable_pet_fenix` (Fénix, legendary — OpenMoji's Phoenix ZWJ sequence 🐦‍🔥, codepoint `1F426-200D-1F525`, note the hyphenated multi-codepoint filename, not a single 4-5 hex digit code like every other OpenMoji item in this file), `unlockable_pet_gato` (Gato, common, 🐈), `unlockable_pet_perro` (Perro, common, 🐕), `unlockable_pet_coqui` (Coquí, **mega, `collection: 'puerto_rico'`** — see below for why it carries a collection tag, unlike the other 3 standalone pets) — Fénix/Gato/Perro have no `collection`. **Coquí's art is a custom full-color illustrated character (a frog in a blue jacket/red pants, hand-drawn style), not an OpenMoji/game-icons.net emoji like every other item in this file** — deliberately chosen over an earlier plain black-silhouette SVG trace of a Taíno-style coquí symbol Scott considered first, because a solid-black silhouette doesn't read against this app's dark-themed pages (`MisCofresPage.jsx`/`ChestRewardsManager.jsx`/etc. are all dark backgrounds) — a full-color illustration with its own outline doesn't have that problem. Uploaded to `pets/coqui.png` in Storage. **Coquí IS Puerto Rico's mega-tier collection piece, Dec 2026** — Scott's explicit call: "if they receive this item from a drop, it is a pet... and still count as getting part of the collection done," and NOT a new "earned pet" reward mechanic (an idea he declined when offered). This replaced an older plain-SVG-icon `avatar_accessory` also called "El Coquí" (`unlockable_avatar_coqui`, deleted — only owner was Scott's own admin/test account, confirmed via query before deleting, zero real students affected) that held the mega slot before; `rarity: 'mega'` on the pet doc preserves Puerto Rico's 3-common/1-rare/1-mega shape. See the `collection` field note above (in this doc's own `unlockables` entry) for the code changes this required across `chests.js`/`MisCofresPage.jsx`/`tradeMarket.js`/`ColeccionesPage.jsx` to let a `pet`-type doc count as a collection piece at all — before this, `checkCollectionCompletion` and Mi Pasaporte's own piece-ownership check only ever looked at `avatar_accessory` docs and `ownedAccessoryIds`. Pet doc ids use an `unlockable_pet_<slug>` prefix, not `unlockable_avatar_<slug>` (that prefix is reserved for things created back when only `avatar_accessory` existed) — keep using `unlockable_pet_` for any new pet going forward, to keep type obvious from the id alone.
  - **Loro and Dragón were converted from `avatar_accessory` to `pet`** (ids kept as-is, still `unlockable_avatar_loro`/`unlockable_avatar_dragon` despite the type change — only new pets going forward use the `unlockable_pet_` id prefix, see above). This required a real migration, run once with Scott present to approve the permission prompt (a prior same-session attempt without him watching was refused, both the full version and a narrower catalog-only retag — the system treats a shrunk retry right after a denial as working around it, so don't attempt that again, always get a human in the loop first for anything touching real student `users` docs in bulk): all 24 students who already owned either item had it moved from `ownedAccessoryIds`/`accessoryCounts` into `ownedPetIds`, and the 3 who had Loro equipped as their avatar accessory (`avatarConfig.accessoryId`) had that carried over to `avatarConfig.petId` instead, so their avatar didn't suddenly go bare. **Grifo (épico) was converted the same way right after** — 2 existing owners, neither had it equipped, migrated cleanly. So `avatar_accessory`→`pet` conversions so far: Loro, Dragón, Grifo, **and now Coquí too (Dec 2026)** — Coquí is the one case where staying a collection piece AND becoming a pet were both wanted at once, which is what drove the mixed-type-collection code change documented in its own entry just above (every other conversion here is still a plain standalone pet with no `collection`). Snowman/Toro/Camello/Reno stay as `avatar_accessory` by Scott's own call, since each is a required piece of an already-built collection (Navidad, Spain, Reyes Magos) and nobody's asked for them to become pets too.
  - **Resolved: self-service accessory→pet conversion, Dec 2026 — no more one-off scripts.** Scott asked whether he could turn an existing accessory (e.g. Reno, the Navidad reindeer) into a pet himself, without a dev session each time. `ChestRewardsManager.jsx`'s new "🐾 Convertir en Mascota" button, shown on every `avatar_accessory` row, does the exact same migration the Loro/Dragón/Grifo/Coquí conversions above needed a script for — except now Scott clicking it himself in his own browser IS the "human in the loop" that bulk-writing to real student `users` docs always requires, so there's no dev session or script needed at all. `handleConvertToPet(item)`: scans the whole `users` collection for anyone with the item in `ownedAccessoryIds` or equipped as `avatarConfig.accessoryId`, and for each one (batched, 400 users per `writeBatch` to stay under Firestore's 500-write cap) moves `ownedAccessoryIds`→`ownedPetIds`, carries over any spare count (`accessoryCounts[id]`→`petCounts[id]` via `increment`, not just the first copy), and — only if the item was actually equipped in the corner slot — clears `avatarConfig.accessoryId`/`accessoryImageUrl` and auto-equips it as `avatarConfig.petId`/`petImageUrl` ONLY when the student doesn't already have a different pet chosen (never clobbers an existing pet pick). The catalog doc's own `type` flips to `'pet'` (plus clearing `accessorySlot`/`canUseAsBackground`, which are accessory-only fields) only AFTER every user-doc batch commits, so a failure partway through never leaves the item reading as a pet with some students' ownership still stuck on the accessory side. The item's `collection`/`rarity`/`weight` tags are left completely untouched — a collection piece (like Reno) stays in its collection and still counts toward completing it, exactly like Coquí already does as a pet. A `window.confirm` warns this scans every student and can take a few seconds before anything runs. One-directional only (accessory→pet) — no reverse button exists, since nothing's asked for pet→accessory yet.
**`perk`** is chest-only, never points-unlockable — `unlockPoints` is hidden entirely in `ChestRewardsManager.jsx` for this type. Shares `rarity`/`weight` with `avatar_accessory` (same chest-pool mechanics), plus mechanic-specific params only relevant to its own `targetId`: `tolerancePercent` (number, `near_miss_pass` only — a flat percentage-point gap under the gate's `passThreshold`), `boostPercent` (number, `grade_bump` only — the same kind of flat percentage-point gap, but added onto a Learning Path segment's own score against its `masteryThreshold` instead), or `durationMinutes`+`multiplier` (numbers, `double_points` only). `skip_segment`/`streak_freeze`/`song_ticket` need no extra params. See the `users.perkTokens` note above for the full redemption mechanics per kind.
**`collection_reward`** is also never points-unlockable (auto-granted on completing its collection, not rolled or bought) and never enters a chest's drop pool at all — `imageUrl` here is the flag/background art, `targetId` is the collection slug, no `rarity`/`weight`/`unlockPoints` apply. **As of Dec 2026, this is no longer the only way to shape a collection's reward** — see `rewardForCollection` below, which is what new collections (Navidad, Reyes Magos, Spain) actually use now; `collection_reward` still works exactly as before and Puerto Rico's flag still uses it, it's just not the default choice for a new collection anymore.
**Optional fields:** `imageUrl` (string) — only meaningful for `type: 'avatar_accessory'`, `'pet'`, or `'collection_reward'`; the overlay/companion art a student's avatar renders once unlocked (see `users.avatarConfig` above), uploaded via `ImageUploadField` in `ChestRewardsManager.jsx`.
**Policy change (Dec 2026): `avatar_accessory` is chest-only now, same as `perk`.** Every accessory used to also be reachable via a live `totalPoints >= unlockPoints` check (same pattern as the Calma theme toggle) — that path is gone entirely, by deliberate choice: items are meant to feel earned through a chest drop, never grindable past with enough points. `unlockPoints` was bulk-stripped (`deleteField()`) from all 29 live `avatar_accessory` docs in one pass, and `ChestRewardsManager.jsx`/`AvatarBuilderPage.jsx` no longer read or display it for this type at all — `AvatarBuilderPage.jsx`'s unlock check is now just `ownedAccessoryIds.includes(item.id)`, nothing else. `theme` and `avatar_style` are UNCHANGED — those two keep the points-threshold path exactly as before, now exclusively managed in `UnlockablesManager.jsx` (Scott's own words: "a few things like the [Calma theme]... certain styles I'll still keep as unlocked... when it comes to items being dropped, all that is going to be based off of chests and not points"). `rarity` (string) — also only `avatar_accessory`; a tier id from `config/chests`' `tiers` array (not a fixed enum — `ChestRewardsManager.jsx`'s rarity dropdown is populated live from that config, so adding a tier there immediately makes it choosable here too) — which chest tier's loot pool this accessory can be pulled from (`src/utils/chests.js`, `MisCofresPage.jsx`). An accessory with no `rarity` set is simply never in any chest's pool, and since there's no points-threshold fallback anymore either, it's effectively unreachable — always set `rarity` on a new accessory, UNLESS it's a collection's reward item (see `rewardForCollection` below), where having no `rarity` is deliberate. `rarity` is no longer create-only — `ChestRewardsManager.jsx` has a per-item dropdown (`handleUpdateRarity`) to re-tag an existing accessory into a different tier later. `weight` (number, default 1, also `perk`) — drop odds WITHIN a tier are weighted, not uniform: chance = this item's weight ÷ the sum of weights of every droppable item in that same rarity pool (`chests.js`'s `pickRandomItem`). A seasonal item getting a temporary boost during its window (e.g. doubling the Santa hat's odds every December) is just an admin raising this number, no code change — every item authored before this field existed has no `weight` and keeps exactly the uniform odds it always had. `collection` (string, optional) — tags this piece as part of a themed set (e.g. `"paraguay"`); `ChestRewardsManager.jsx`'s draft form offers existing collection names as a `<datalist>` suggestion so a 2nd/3rd piece doesn't risk a typo'd re-spelling, and groups each collection's own pieces together with its reward in its own view (rather than one long flat list). Completing every `avatar_accessory` sharing a `collection` value grants the matching reward item — checked in `MisCofresPage.jsx` right after a new (non-dupe) grant, via `chests.js`'s `checkCollectionCompletion`. No fixed piece-count is enforced in code; Scott's own authoring convention is 3 common + 1 rare + 1 mega per collection, no legendary, but that's a content choice, not a validated schema rule. **A collection's pieces can be a MIX of `avatar_accessory` and `pet` type docs, Dec 2026** — `collection` is read the same way off a `pet` doc, and `checkCollectionCompletion(picked, ownedAccessoryIdsAfterGrant, ownedPetIdsAfterGrant = [])` checks each piece against the right owned-ids array by its own `type` (`ownedPetIds` for a `pet` piece, `ownedAccessoryIds` otherwise), so a pet can be droppable-and-displayable as a pet while still counting toward completing the set — Puerto Rico's Coquí piece works exactly this way (see its own note below). Every call site needs the third argument now: `MisCofresPage.jsx`'s pet-grant branch (new — it used to return early with no completion check at all) and accessory-grant branch (passes the unchanged `ownedPetIds`), and `tradeMarket.js`'s `buyListing` (passes `buyerData.ownedPetIds || []`, trades never grant pets themselves but the OTHER pieces in a mixed collection might include one). `ColeccionesPage.jsx`'s (Mi Pasaporte) own pieces-map and dot-row rendering were updated the same way — each piece now carries a precomputed `owned` boolean (`isPieceOwned`, same per-type-array logic) rather than the card component checking a single `ownedAccessoryIds` array directly. `rewardForCollection` (string, `avatar_accessory` only, optional) — marks THIS doc as a collection's completion reward instead of one of its droppable pieces: set to the collection's slug (matching what the set's pieces carry in their own `collection` field), and never combined with `collection`/`rarity`/`weight`/season fields on the same doc (a reward is never itself chest-droppable — `pickRandomItem`'s pool filter naturally excludes anything with no `rarity`). `checkCollectionCompletion` returns a doc shaped this way with `__rewardKind: 'accessory'`, and `MisCofresPage.jsx` grants it straight into `ownedAccessoryIds`/`accessoryCounts` — a normal wearable, not a background. This is the reward shape Navidad/Reyes Magos/Spain all use (Scott's explicit call: "for the time being, it's just going to be they get it as if it's any other item" — a real wearable/background/pet choice is still open for later). `ChestRewardsManager.jsx`'s "+ Nuevo Ítem" form has a dedicated "Es la recompensa de esta colección" checkbox that writes this shape; there's no other way to author one. `canUseAsBackground` (bool, default false, `avatar_accessory` only) — opts ANY accessory, not just a collection reward, into also being selectable as a background in `AvatarBuilderPage.jsx`'s "Fondo" picker (alongside the older `collection_reward`-type path) — a student can use the same owned item as a background, as a worn accessory, or both at once, since those are two independent `avatarConfig` fields (`backgroundImageUrl` vs. `accessoryImageUrl`), never a forced either/or. Set via a "Puede usarse como fondo" checkbox in `ChestRewardsManager.jsx`, both at creation and as a per-item toggle on every existing row (`handleUpdateBackgroundEligible`). Only Spain's flag (`unlockable_avatar_bandera_espana`) has this set as of writing; Puerto Rico's flag doesn't need it since it already uses the older `collection_reward` path. `accessorySlot` (string, default `'corner'`, `avatar_accessory` only) — **real as of Dec 2026** (see the per-slot placement entry just below for the full system): `'corner'` (the ORIGINAL single badge, `accessoryId`/`accessoryImageUrl`, untouched by the new system) | `'hat'` | `'earrings'` | `'glasses'` | `'facial_hair'` (the four new independently-worn slots, `avatarConfig.slotAccessories`). `unlockable_avatar_santa_hat` is tagged `'hat'`; everything else defaults to `'corner'` until Scott retags it himself via the dropdown on each row. `active` (bool or absent, **tri-state**) / `seasonStart` + `seasonEnd` (string, `"MM-DD"`, both-or-neither) — seasonal gating, computed by the single shared helper `src/utils/unlockableSeason.js`'s `isAccessoryActive(item)`, read now only by `MisCofresPage.jsx`'s chest-pool filter (since `AvatarBuilderPage.jsx` dropped its points-unlock check entirely, it no longer calls this at all — a seasonal item simply can't be newly WON outside its window, chests being the only acquisition path now). `active: true`/`false` always wins outright, pinning the item on or off regardless of any date window. `active` absent is "Automático": with both `seasonStart`/`seasonEnd` set, in-season is computed live from today's date (`isInSeasonWindow`, which — unlike `ThemeContext.jsx`'s `resolveActiveTheme` — handles a window that wraps across New Year's, e.g. `"11-15"`→`"01-06"`, since that's the common case here); with neither set, "Automático" just means always-on (the old plain behavior, still what a non-seasonal item gets by default). Either way, an item a student already owns via `ownedAccessoryIds` stays wearable regardless of current active/season state — this only ever gates *new* acquisition. `ChestRewardsManager.jsx` exposes this as: plain MM-DD text inputs for the window (`handleUpdateSeason` — clearing either field back to blank deletes it from the doc) plus, ONLY once both dates are filled in, a select (`handleUpdateActiveMode`: Automático/Activo/Inactivo, replacing the plain checkbox an item with no window still gets) with a live "ahora: activo/inactivo" readout next to it so a teacher isn't doing the date math themselves. Picking "Activo"/"Inactivo" there is meant as a **one-year override** — e.g. end Halloween a few days early, or let Christmas run a little past its window — not a permanent departure from the schedule; switching back to "Automático" deletes the `active` field (via `deleteField()`) so the recurring window takes over again next year with nothing left to remember to re-flip.

**Fixed landmine, Dec 2026: a reward background image only ever worked cleanly for the Adventurer avatar style.** This is the first of two planned steps toward "avatar customization that works the same across all 12 styles" (the second — real per-slot accessory placement, since `accessorySlot`'s `'hat'`/`'earrings'`/etc. tags above are still purely prep, not yet rendered differently — is still unbuilt, no scoping pass done on it yet). `avatarConfig.backgroundImageUrl` (a `collection_reward`/`canUseAsBackground` reward) renders as a plain CSS layer behind the DiceBear SVG (`StudentAvatar.jsx`) — but the SVG itself ALSO paints its own opaque `backgroundColor` swatch on top of that layer, from whatever the student has saved in `avatarConfig.options.backgroundColor`. Nothing forced that swatch to transparent, so a reward background only showed through for a student whose current style happened to default to (or have been left at) a transparent swatch — which just happened to be true for Adventurer, making it look like a style-specific bug rather than the real, style-agnostic gap it was. Fixed by threading a `forceTransparentBackground` option through the one shared render chokepoint (`avatarCatalog.js`'s `buildDicebearOptions`/`generateAvatarSvgMarkup`, called from nowhere but `StudentAvatar.jsx` — fixing it there covers Header/Leaderboard/Avatar Builder's own preview for free) — `StudentAvatar.jsx` passes `true` whenever `avatarConfig?.backgroundImageUrl` is set, which overrides the swatch to `'transparent'` (the v11-vs-v9 branching already in `buildDicebearOptions` handles turning that into the right DiceBear value per style, no new special-casing needed) for every style that HAS a `backgroundColor` feature at all. **Marbles is a permanent exception** — its own DiceBear definition has no `backgroundColor` feature whatsoever (a single fixed background baked in, nothing to pick, see that style's own note above) — there's nothing to force transparent, so a reward background still can't show through behind Marbles specifically; not a bug to chase further, a real structural limit of that one style's art. The student's own saved `backgroundColor` choice is never touched or lost by this — only the render-time SVG output is overridden while a reward background is active, so removing the reward background instantly brings the student's real color choice back. `AvatarBuilderPage.jsx` got one small accompanying UX note (shown only when `feature.key === 'backgroundColor'` and a reward background is currently selected) clarifying that the swatch cycler's preview won't visibly apply right now, since without it a student cycling through colors with no visible effect would look broken rather than working as designed.

**Worn items have to be drawn to be worn** (Jan 2, 2027, when the glasses, earrings, mustache and beard were redrawn and every style positioned). All
items in a slot share a 200x200 layout, so one position per style fits them all: lenses at (54,100) and (146,100), clear glass so the eyes show; a mustache or beard
centered on the spot between nose and mouth, (100,100), with a hole for the mouth; ONE earring, hanging from (100,10). On faces that show both ears, `both: true` on
the style's position draws it again on the other ear, mirrored. `rotate` (degrees) is for turned faces. A hat: the head is x 45 to 155, and the part that hugs it is centered on (100,130). The hat positions are Scott's own, set with
the Santa hat. Hats since Jan 2, 2027: Gorra Ñ and Boina (common), Corona de Flores (rare), Sombrero Mexicano and the Corona (mega).

**Per-slot accessory placement — built, Dec 2026 (the second of the two steps the background-fix note above called out).** Makes `accessorySlot` real: a student can now wear a hat AND glasses AND earrings AND facial hair all at once, each independently equipped, laid over the avatar at a position that's correct for whatever style they're currently using — on top of (never instead of) the original single `'corner'` badge, which is completely untouched (same `accessoryId`/`accessoryImageUrl` fields, same rendering, same picker). Four confirmed design calls before building this: multiple slots worn simultaneously (not one-accessory-total); a visual drag tool for the admin side, not manual number fields; all 12 styles covered in this pass, not a subset; no student-facing fine-tune/"nudge" yet (deferred).

- **`avatarConfig.slotAccessories`** (new field) — `{ [slot]: {id, imageUrl} }` for `slot` in `hat`/`earrings`/`glasses`/`facial_hair`, any subset. Same denormalized-snapshot convention as `accessoryImageUrl`/`petImageUrl` — not live-linked to the catalog. Set in `AvatarBuilderPage.jsx`'s new per-slot sections (one below the original "Accesorios" grid per slot, each shown only once the student owns at least one item tagged for it — today that's just `hat`, since the Santa hat is the only item tagged so far) and saved alongside the rest of `avatarConfig`.
- **`config/avatar_slot_positions`** (new singleton doc) — `{ [styleId]: { [slot]: {x, y, scale} } }`. `x`/`y` are 0-100, percent position of the accessory's own CENTER within the avatar's circular canvas (50/50 = dead center); `scale` is 0-100, percent of the canvas width/height the image renders at (same rough magnitude as the corner badge's `size*0.45`). Read via `getCachedDoc('config', 'avatar_slot_positions')` (same pattern as `getChestConfig()`'s use of `config/chests`), through `avatarCatalog.js`'s `getSlotPosition(allPositions, styleId, slot)` — which falls back to a hardcoded centered default (`FALLBACK_SLOT_POSITIONS`) for any style/slot combo nobody's positioned yet, so an un-tuned combination never crashes or renders at 0,0. `SLOT_IDS` (z-order, back to front: `facial_hair, earrings, glasses, hat`) vs. `SLOT_DISPLAY_ORDER` (top-to-bottom reading order for any UI that LISTS the slots: `hat, glasses, earrings, facial_hair`) are deliberately two different exported orderings off the same four values — don't conflate which one a given piece of UI/rendering code should actually use.
- **`StudentAvatar.jsx`** renders each occupied `slotAccessories` entry as an absolutely-positioned `<img>` INSIDE the same clipped circle the SVG and the corner accessory already render in (not docked outside like the pet) — `left/top: pos.x%/pos.y%`, `width/height: size * pos.scale/100`, `transform: translate(-50%,-50%)` to center on that point. A small internal `useEffect` loads `config/avatar_slot_positions` once per mount via the shared cache; nothing renders positioned until that resolves (near-instant after the first avatar anywhere on the page has loaded it).
- **New admin tool — `src/admin/managers/AvatarSlotPositionManager.jsx`, route `/admin-avatar-slot-positions`** ("Posición de Accesorios", linked from the admin hub next to Recompensas de Cofres): style tabs (all 12) + slot tabs (4) pick which `{x,y,scale}` is being edited; a live `StudentAvatar` preview of the selected style has a draggable marker overlaid on it (reusing the same `pointermove`/`pointerup`-on-`document` drag math already built for `src/admin/shared/CropBoxEditor.jsx`, simplified to a single point instead of a resizable box) — drag to set x/y, a slider sets scale. The marker previews a REAL item already tagged to that slot when one exists (e.g. the Santa hat for `hat`), or a generic placeholder dot otherwise — only `{x,y,scale}` is ever saved, never which item previewed it. "Guardar posición" writes `setDoc(doc(db,'config','avatar_slot_positions'), {[styleId]: {...(existing[styleId]||{}), [slot]: {x,y,scale}}}, {merge:true})` — spreading the style's existing OTHER slots first is required, since `merge:true` on a nested object key replaces that whole key wholesale rather than merging one level deeper; a save here without that spread would silently wipe out the style's other 3 already-saved slots. Followed by `invalidateDocCache('config', 'avatar_slot_positions')` so other open tabs pick up the change.
- **Seeded defaults**: `config/avatar_slot_positions` is meant to start with the SAME generic `{x,y,scale}` per slot for all 12 styles (hat `{50,18,55}`, glasses `{50,46,42}`, earrings `{50,56,18}`, facial_hair `{50,64,32}`) — a one-off `scripts/firestore-write.js` run (not committed) seeds this; `getSlotPosition`'s own fallback (identical values, hardcoded in `avatarCatalog.js`) covers the same gap even before/without that seed doc existing, so nothing breaks either way. These are deliberately generic placeholders Scott refines per style with the drag tool above, not a claim that they already look right on, say, Notionists' much larger canvas.
- **Explicitly deferred**: a student-facing "nudge" (fine-tuning the admin's default placement themselves) was floated in the original idea but confirmed out of scope for this pass — only the admin-set default ships now.
- **First real content for the 3 non-hat slots, Dec 2026** — until this batch, `unlockable_avatar_santa_hat` was the only item tagged into any slot besides `'corner'`, so `glasses`/`earrings`/`facial_hair` had the mechanism but nothing to actually equip. 8 new standalone `avatar_accessory` docs, no `collection` tag:
  - **glasses**: `unlockable_avatar_lentes` (Lentes, common, OpenMoji 👓), `unlockable_avatar_gafas_sol` (Gafas de Sol, common, OpenMoji 🕶️), `unlockable_avatar_gafas_proteccion` (Gafas de Protección, rare, OpenMoji 🥽), `unlockable_avatar_gafas_3d` (Gafas 3D, mega, game-icons.net `delapouite/3d-glasses`, gold treatment)
  - **earrings**: `unlockable_avatar_aretes` (Aretes, common, game-icons.net `delapouite/earrings`), `unlockable_avatar_arete_perla` (Arete de Perla, rare, game-icons.net `delapouite/pearl-earring`)
  - **facial_hair**: `unlockable_avatar_bigote` (Bigote, common, game-icons.net `delapouite/mustache`), `unlockable_avatar_barba` (Barba, rare, game-icons.net `lorc/beard`)
  No earring/mustache/beard Unicode emoji exists (confirmed by grepping OpenMoji's own `data/openmoji.json` for those annotations before assuming one existed) — those 4 use game-icons.net's gold-badge treatment instead; `glasses`/`sunglasses`/`goggles` DO have real emoji, so those 3 stayed full-color OpenMoji. `game-icons.net`'s real raw-file path turned out to be `raw.githubusercontent.com/game-icons/icons/master/<author>/<slug>.svg` (no intermediate `icons/` folder, unlike earlier guesses in this file) — confirmed by a HEAD-request probe before trusting it for a real fetch.

**Examples:**
```json
{ "label": "Tema Calma", "type": "theme", "targetId": "calma", "unlockPoints": 10000 }
{ "label": "Corona Dorada", "type": "avatar_accessory", "targetId": "corona_dorada", "imageUrl": "https://.../corona.png", "rarity": "mega", "active": true }
{ "label": "Estilo Robot", "type": "avatar_style", "targetId": "bottts", "unlockPoints": 5000 }
{ "label": "Gorro de Papá Noel", "type": "avatar_accessory", "targetId": "santa_hat", "imageUrl": "https://.../santa_hat.svg", "rarity": "common", "weight": 2, "seasonStart": "11-15", "seasonEnd": "01-06" }
{ "label": "Pase de Casi-Aprobado", "type": "perk", "targetId": "near_miss_pass", "rarity": "rare", "weight": 1, "tolerancePercent": 10 }
{ "label": "Bono de Puntos x2", "type": "perk", "targetId": "double_points", "rarity": "epic", "weight": 1, "durationMinutes": 15, "multiplier": 2 }
{ "label": "Bandera de Paraguay", "type": "collection_reward", "targetId": "paraguay", "imageUrl": "https://.../paraguay_flag.png" }
```
A starter set of 10 `avatar_accessory` docs (medalla, dos banderas, calabaza, loro, trofeo/copa/gemas/dragón/corona) was seeded directly into Firestore, followed by 10 more (fire_ring, lightning_trio, comet_spark, griffin_symbol, chest, clover, compass, winged_shield, star, balloon) and then 3 Christmas seasonal ones (christmas_tree, snowman, gift — all `common`, OpenMoji full-color) — none of these 23 are checked into the repo as files, so a future session should query the live collection rather than assume what's there from code. The 3 Christmas ones run on `seasonStart: "11-15"` / `seasonEnd: "01-06"` (Three Kings Day) with `active` left unset — fully automatic, no manual flip needed before or after the season. Calabaza (the Halloween pumpkin, from the original 10) predates the season-window feature and still just has a plain `active` (no window) — a natural candidate to retrofit with `seasonStart`/`seasonEnd` next Halloween, but nobody's done that yet. Art is from two open-source sources requiring attribution (credited in `FaqPage.jsx`'s footer, not elsewhere): [game-icons.net](https://game-icons.net/) (Lorc/Delapouite, CC BY 3.0, via `raw.githubusercontent.com/game-icons/icons` — the raw repo SVG is `viewBox 0 0 512 512` with a black `<path d="M0 0h512v512H0z"/>` background plus a `fill="#fff"` icon path; the "loot badge" treatment is deleting that background path entirely and recoloring the white fill to `#f5c518`) and [OpenMoji](https://openmoji.org/) (CC BY-SA 4.0, via `raw.githubusercontent.com/hfg-gmuend/openmoji/master/color/svg/<codepoint>.svg` — used as-is, full color, `viewBox 0 0 72 72`, no processing). **The two styles don't map cleanly to rarity tier — don't assume one from the other.** Of the original 10: Corona/Medalla/Trofeo/Copa de Trofeo/Gemas are the gold game-icons.net style (Medalla sits at `common` despite being gold); Dragón/Calabaza/Loro/both banderas are full-color OpenMoji (Dragón sits at `legendary` despite being OpenMoji-style, not gold) — a full-color OpenMoji icon can be top-tier and a gold icon can be common, the art style is just a vibe choice per icon, not a tier signal. The second batch of 10 followed the pattern used for this round's remap: gold game-icons.net style for Legendary/Mega/Epic/Rare (fire_ring, lightning_trio, comet_spark, griffin_symbol, chest, clover, compass, winged_shield), full-color OpenMoji for Common (star, balloon) — but that's a choice this session made for the new batch specifically, not a rule the system enforces. `game-icons.net` itself is unreachable from this environment's network policy (403, host not allow-listed) — `raw.githubusercontent.com` works fine and is how both icon sources were actually fetched; there's no API-key-gated listing available either (the `game-icons/icons` GitHub repo isn't in this session's attached-repo scope), so finding a specific icon's real filename means guessing plausible slugs across the `lorc`/`delapouite` author directories and checking with a HEAD request — there's no live search available from this environment. Uploaded to Firebase Storage under `avatar_accessories/` via firebase-admin directly (not through `ImageUploadField`), with a manually-generated `firebaseStorageDownloadTokens` metadata value so the resulting URL matches the same public download-URL shape the client SDK produces.

### `song_submissions`
**Keyed by:** auto-id. New in the Chest Rewards Redesign (see `users.perkTokens` above) — the one perk that keeps a manual teacher review step rather than redeeming automatically.
**Shape:** `{ uid, studentName, title, artist, link, status: 'pending'|'approved'|'rejected', submittedAt: ISO string }`. Written by a student from `/mis-recompensas` on submitting a `song_ticket` token (which is consumed immediately at submission, regardless of the later decision); read and decided from `/admin-song-tickets` (`SongTicketQueue.jsx`), which just flips `status`.

### `chest_alerts`
**Keyed by:** auto-id (`addDoc`). New Dec 2026 — the Teacher Alert Log (see `src/admin/managers/TeacherAlertLog.jsx`, `/admin-alert-log`, and the "Resolved: Teacher Alert Log" bullet under the Señor+ Master Plan section above). Written only by `MisCofresPage.jsx`'s `logChestAlertIfNeeded` (never awaited — a logging failure must never block or roll back a real chest reward), fired once per Epic/Legendary chest open regardless of what was inside (an accessory, pet, perk, pass_card, time_boost, or a no-item points-only bonus).
**Shape:** `{ uid, studentName, course, section, rarity: 'epic'|'legendary', itemLabel: string|null, itemKind: 'accessory'|'pet'|'perk'|'pass_card'|'time_boost'|null, reviewed: bool, createdAt: ISO string }`. `reviewed` starts `false` and is flipped by a teacher from the admin page — purely a triage checkbox, no auto-escalation or notification of any kind.
**Example:**
```json
{ "uid": "abc123uid", "studentName": "María González", "course": "s2", "section": "1B", "rarity": "legendary", "itemLabel": "Dragón", "itemKind": "accessory", "reviewed": false, "createdAt": "2026-12-17T14:05:00.000Z" }
```

### `trade_listings`
**Keyed by:** auto-id. New in Chest Rewards Redesign, Phase 2 (see `users.accessoryCounts` above) — one doc per still-open-or-resolved peer-to-peer trade offer, written only through `src/utils/tradeMarket.js`'s `listItemForTrade`/`cancelListing`/`buyListing` transactions (never ad hoc).
**Required fields (set at listing):**
- `kind` (string, `'accessory'`|`'pet'`, added Phase 4/Dec 2026) — derived from the listed item's own catalog `type` at listing time (never guessed from its id string — see the Phase 4 note under `users` above), snapshotted here since `cancelListing` has no catalog to re-derive it from later. **Absent on any listing created before this field existed — always treat a missing `kind` as `'accessory'`**, which is correct, since every one of those really was.
- `sellerUid`, `sellerName` (strings, snapshotted at listing time — not live-linked, same denormalization convention as every other `*Name` snapshot in this file)
- `itemId`, `itemLabel`, `itemImageUrl` (strings — the specific `avatar_accessory` or `pet` being offered)
- `tier` (string) — the listed item's own `rarity`
- `priceTier` (string) — the tier one step more common than `tier` in `config/chests`' live order (`nextTierDown`), **except at the commonest tier itself** (no tier below it to price in) — there, `priceTier` equals `tier` (a same-tier trade: e.g. a common item prices in common duplicates)
- `priceQty` (number) — `TRADE_QTY` (5) normally, `BOTTOM_TIER_SAME_QTY` (1, see below) for the commonest-tier same-tier case — derived at listing time (`listingQtyFor`), not teacher-configurable
- `status` (string) — `'open'` | `'fulfilled'` | (doc deleted outright on cancel, not soft-deleted — see `cancelListing`)
- `createdAt` (ISO string)
**Optional fields (set on fulfillment):** `buyerUid`, `buyerName` (strings|null), `fulfilledAt` (ISO string|null)
**Example:**
```json
{
  "sellerUid": "abc123uid", "sellerName": "María G.",
  "itemId": "unlockable_avatar_vejigante", "itemLabel": "Máscara de Vejigante", "itemImageUrl": "https://...",
  "tier": "rare", "priceTier": "common", "priceQty": 5,
  "status": "open", "createdAt": "2026-12-06T10:00:00.000Z",
  "buyerUid": null, "buyerName": null, "fulfilledAt": null
}
```
Listing escrows the seller's spare immediately (`accessoryCounts[itemId]` decremented the instant the doc is created) — the listing itself is the seller's consent, so buying never needs a separate approval step; `buyListing` just re-verifies the listing is still `'open'` and the buyer's offered items are still genuine spares, inside one transaction. `fetchOpenListings()` is a one-time read (no live listener — same Firestore-read-cost discipline as the `users/{uid}` landmine above, just applied to a different collection), so `/mercado` only refreshes its market view on page load or right after the viewer's own action, not the instant someone else lists or buys something.

**Same-tier 1-for-1 swap, Dec 2026** — a second, universal way to pay for ANY open listing, alongside its stored `priceQty`/`priceTier`, confirmed by Scott: "allow a 1-for-1 same tier swap... as long as it's the same tier, a duplicate for both parties involved." New export `SAME_TIER_SWAP_QTY = 1` in `tradeMarket.js`. `buyListing` now accepts either payment shape — it checks the SHAPE of what the buyer offered, not a flag on the listing itself: `offeredQty === SAME_TIER_SWAP_QTY` means the buyer is paying with 1 spare of the listing's own `tier` (not `priceTier`); any other offered qty is checked against the listing's stored `priceQty`/`priceTier` as before. This is additive, not a replacement for the regular 5-spares-at-the-tier-below price — a buyer can satisfy any listing either way, and nothing about an existing listing doc changes. It also folded in what used to be a separate bottom-tier special case: `BOTTOM_TIER_SAME_QTY` changed from `2` to `1`, since at the commonest tier (no tier below it to price in) the listing's own `priceQty`/`priceTier` already degenerates to "1 of the same tier" — the same rule the universal swap already provides, not a second one. `TradeMarketPage.jsx` shows a second "Cambiar" button + its own spare-qty picker on each listing where `tier !== priceTier` (skipped at the bottom tier, where a second button would just duplicate the regular one).

**Fixed: `buyListing` previously missed both collection-reward shapes when a trade completed a set.** Discovered (not reported) while building the swap above — `buyListing`'s `checkCollectionCompletion` call only ever wrote `ownedCollectionRewards`, which is correct for the older background-shaped reward (Puerto Rico) but silently granted NOTHING for the newer `rewardForCollection`-shaped (`__rewardKind: 'accessory'`) reward Navidad/Reyes/Spain actually use, and never awarded the standard +10 Pass Cards collection-completion bonus either — both of which `MisCofresPage.jsx`'s equivalent chest-grant branches already handle. Fixed to mirror that logic exactly: an accessory-shaped reward now grants into `ownedAccessoryIds`/`accessoryCounts` (same `arrayUnion` call also covers the newly-bought item itself when it's the buyer's first copy, since both go into the same field), and any `collectionReward` — either shape — now also adds `increment(10)` to `passCards`.

### `leaderboard_history`
**Keyed by:** `${period}-${key}-${course}` (e.g. `weekly-2026-09-21-s2`, `monthly-2026-09-s2`). Written automatically (never by hand) the first time anyone in a course earns points in the FOLLOWING period — a one-time snapshot, never re-written once it exists.
**Shape:** `{ period: 'weekly'|'monthly', key: string, course: string, top: [{ uid, name, points }] (up to 3), createdAt: ISO string }`.

### `lesson_plan_notes`
**Keyed by:** `${course}_d${dia}` (e.g. `s2_d12`). Three different lesson-plan pages write DIFFERENT fields onto the SAME doc via `merge:true` — never overwrite wholesale.
**Shape:** `{ course, dia, notes: object (per-section free text keyed by `SECTION_DEFS` keys + 'tarea'), objectives: string, materialesExtra: string, overviewNote: string, updatedAt: ISO string }` (all fields optional/independent).

---

### Legacy / sandbox — flagged, not current primary content

- **`kpractice_vocab_bundles` / `kpractice_verbs` / `kpractice_sentence_bank`** — a parallel set of collections mirroring `vocab_bundles`/`verbs`/`sentence_bank` shapes exactly, fed only through one bulk-JSON import box inside `FormLearningPath.jsx` ("K-Practice" pool), seeded from `src/utils/kpracticeSeedData.js`. I could not determine their actual purpose/audience from code alone (a second test-student profile? a staging/preview copy?) — confirm with Scott before building a generator against these.
- **Legacy `/admin-secret-portal-vocab` "Vocab Uploader"** (`src/admin/uploaders/VocabUploader.jsx`) — writes the same `vocabulary` collection as Vocab Vault but with an entirely different nested-by-section wrapper shape; stale/unmaintained. Always use Vocab Vault's importer, never this one.

---

### Unclear / needs the teacher's input

- **`lectura` vs `lecturas`** — two separate, both-currently-written-and-read collections with near-identical IB-Paper-2 reading shapes. `lecturas` is the standalone Reading Library (`LecturaPage.jsx`, `CulturalLecturaExercise.jsx`, its own Sequencer/Editor pages). `lectura` (singular) is fed through the generic MasterDashboard form and surfaces as a Dashboard activity-grid card (`type === 'lectura'`). I could not confirm from code alone whether `lectura` is a deliberately distinct "daily reading activity" feed or a stale duplicate left over from an earlier rename — worth asking directly before writing a single shared validator for "a reading."
- **`culture`** — no `dia`/`course` scheduling field appears anywhere in its own editor (`FormCultura.jsx`) or default object, yet it's clearly meant to be a dated/assignable activity type (it has its own icon/color in `ActivityGrid.jsx` and `FormTemas.jsx`'s per-type card color list). How a `culture` doc actually gets attached to a specific día/course could not be traced from code alone — possibly via `curriculum_tracks/gramatica_master`'s `recursos` field, but that's inference, not confirmed.
- **`trivia_rooms` / `impostor_rooms` / `zas_rooms`** — confirmed to have no admin writer at all; purely runtime multiplayer-session state. Documented above only at a high level from the student engine code; not a target for a content-generation validator, but flagging in case the validator is expected to cover ALL collections including runtime ones.
- **`config/arcade_tiles`** (referenced from `src/utils/arcadeTiles.js`, used by `ArcadeTilesManager.jsx`) — only a thumbnail-image override map for Recreo's tile icons; I did not trace its exact field shape in depth since it's purely cosmetic and unlikely to need content-generation validation.
- **A full field-by-field spec for `users`** was deliberately not attempted — points/badges/streak/calendar fields accumulate from a very large number of independent call sites (`pointsHelper.js`, `CalentamientoEngine.jsx`, `PracticeCardEngine.jsx`, `ReadingCardEngine.jsx`, `MusicaEngine.jsx`, `CuriosidadQuizEngine.jsx`, `StudentLearningPath.jsx`, etc.) and `users` is never bulk-imported/admin-authored the way every other collection above is — if a future script specifically needs to validate a progress-write against this collection, that's worth a dedicated follow-up pass rather than folding into this content-shapes document.
