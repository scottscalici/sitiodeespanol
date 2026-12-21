# Comida contra Cultura (tower defense, El Recreo)

Brainstorm notes — Dec 17, 2026. **Status as of Dec 20: the first-step
prototype below is built, plus a first difficulty curve** — see
CLAUDE.md's "Comida contra Cultura" bullet for the real implementation
(`src/games/comidaContraCultura/MainScene.js`,
`src/student/ComidaContraCultura.jsx`, routed at `/recreo/comida-cultura`).
The original prototype shipped with a bug (Arcade Physics Group.add()
resets velocity — fixed) and no escalation at all, so the taco trivially
beat every monster forever with nothing changing. Fixed with a wave
timer (every 20s, monster HP/speed up, spawn interval down, each capped)
— see `MainScene.js`'s own constants/comments for the exact numbers.
Deliberately still hardcoded, not a Firestore-backed config/admin
editor — the real shape of "a wave" isn't settled yet, so there's
nothing solid to build an editor around; revisit once per-country
levels are real and each one plausibly wants its own curve.
Everything else on this page (sprite art, per-country levels, the food
roster, the points/chest unlock mechanics) is still just the original
brainstorm — not started.

## Premise

- Food DEFENDS culture. Enemies are monsters from Latin American folklore
  (el Cucuy, el Chupacabras, la Llorona, el Sombrerón, etc.).
- Each level is a country (e.g., Mexico: defend a mercado with
  tacos/elotes).

## Unlocks (hybrid model)

- Spanish class points unlock a new country.
- Beating that country earns its food permanently, usable in all later
  levels (like Plants vs. Zombies).
- Chests from the existing chest system can drop rare foods (e.g., a
  golden empanada) that can't be earned any other way.

## Tech

- Use Phaser inside the existing React site, as a canvas on its own page
  in El Recreo.

## First step only

- A one-lane prototype with placeholder shapes (colored square = taco,
  circle = Chupacabras). The taco shoots and the monster takes damage. No
  art yet. Focus on mechanics.

## Currency economy ("Pesos") — Dec 20, 2026 brainstorm, first slice built

Scott's fuller picture, as described: a start button so the battle
doesn't auto-begin; eventually a menu/shop where you pick which foods to
bring into battle (moot right now with only the taco); a currency
("Pesos," this game's version of Plants vs. Zombies' sun) that Abuela
periodically throws onto the field as something you tap to collect
before it despawns; a shop of plantable foods, each with its own cost and
its own "how often does it drop currency" if it's an economy plant; and a
piggy bank (alcancía) plant that, like the sunflower, generates pesos
passively once placed — on top of Abuela's own drops.

**Status as of Dec 20: the currency LOOP is built, the shop/placement
system is not** — confirmed with Scott to sequence it this way, since
rebuilding the taco into something "bought and placed" doesn't mean much
yet with only one food to choose from. What's live now:
- A start screen (title + "▶ Comenzar Batalla" button) — nothing spawns,
  fires, or drops pesos until it's pressed.
- A 💰 Pesos counter in the HUD. **Starts at 50, not 0** — Scott's own
  ask, same day the shop/placement system below shipped: "we should
  start with the 50 pesos for free, and then we can plant whatever we
  need to" — a head start so there's something to spend on arrival,
  granted the instant "▶ Comenzar Batalla" is pressed (`STARTING_PESOS`
  in `MainScene.js`).
- Abuela (a static label fixture for now, no art/animation) tosses a
  peso coin onto the field periodically; tap it to collect before it
  despawns, same "ignore it and lose it" pressure as PvZ's sun. **Her
  coin now throws FROM her own house at the far left, landing at a
  random spot across the board** — Scott's own correction, same day:
  "we are protecting her house... Abuela [should be] flinging them from
  the far left side of the game board, and they might land...all
  over...the main part of the game board," the same unpredictable
  landing PvZ's falling sun has, just reoriented to travel in from the
  side instead of always dropping at one fixed spot. Her label moved to
  the far left to match (`ABUELA_HOUSE_X`); the coin itself still falls
  (same `Bounce.Out` ease as before), it just ALSO now travels
  horizontally from her house to a random landing x each throw.
- **The economy generator is the elote (corn), not a piggy bank** —
  Scott's correction: corn is a big enough part of the economy that it
  made sense as the sunflower-equivalent, not an alcancía. The elote is
  a static always-present fixture this round, not yet something
  bought/placed — it grows its own peso on its own timer, independent of
  Abuela's. Its coin **rises** (it grows up out of the plant) rather than
  falling, mirroring a PvZ sunflower's sun popping upward — and travels
  straight up in place, no horizontal motion (only Abuela's throw does).
- Pesos otherwise just accumulate; the shop below is what you spend them on.

## Planting — a real shop, same day, Dec 20, 2026

Scott's next ask: find a way to actually start planting additional
plants, rather than only ever having the one free taco and one free
elote. Asked him two scoping questions before building (what should be
plantable, and whether this needs a multi-lane rework) — he confirmed
**both tacos and elotes should be plantable, and the layout stays a
single lane** with a few fixed empty slots added to it, not a bigger
multi-lane grid rework.

**Status as of Dec 20: a first real shop/placement system is built.**
The whole lane is **9 positions total on one consistent grid**, 65px
apart — Scott's correction: the free taco and free elote aren't extra
fixtures on top of 9 purchasable slots, they occupy the first 2 of the
9 ("we're already starting with 2, so there's showing me 7 after
that"). So it's taco → elote → 7 empty slots (outlined squares with a
"+"), all on the same spacing. Tapping an empty slot opens a small
two-button menu above it — "🌮 $50" to plant a taco, "🌽 $75" to plant an
elote — either deducts the cost and replaces the slot with a real,
independent copy of that food (its own fire timer if a taco, its own
rising-peso timer if an elote, at that slot's own position), or, if you
don't have enough pesos, flashes a brief "¡No alcanza!" message and
leaves the slot empty to try again later. Costs are a first guess, not
tuned with Scott — revisit once there's a feel for how fast pesos
actually accumulate in a real play session.

**Deliberately NOT built this round**: any new food beyond the two that
already existed (so a "shop" selling only taco/elote variety isn't very
interesting yet — a real roster of foods is still open), the "pick
which foods to bring into battle" pre-battle screen (still moot without
more foods to choose from), per-slot cost scaling (every taco costs the
same $50 regardless of how many you've already planted), and any limit
on how many of each you can place (right now all 7 slots could become
tacos, or all elotes, or any mix). See CLAUDE.md's "Comida contra
Cultura" bullet for the exact constants/mechanics as built
(`SLOT_XS`, `TACO_COST`, `ELOTE_COST`, `PESO_VALUE`,
`ABUELA_DROP_INTERVAL_MS`, `ELOTE_GROW_INTERVAL_MS`, etc., all in
`MainScene.js`).

## Plants fight back — monsters destroy planted defenses, Dec 20, 2026

Scott's next ask, same day: "the chupacabra [should] destroy the plants
along the way before it actually gets to Abuela's house." Read as a
two-tier design, straight from that wording — the planted row (the shop
items above) are speed bumps a monster has to chew through first; the
original free taco/elote, and the existing "a monster reaches the taco =
game over" loss condition, stay exactly as they were. No clarifying
question asked this round — Scott's own phrasing ("along the way...
before it... gets to the house") was specific enough to build directly.

**Status as of Dec 20: built.** A monster that reaches a planted taco or
elote (within a contact margin, same idea as how close it has to get to
the original taco to end the game) stops, deals damage to it on a fixed
interval, and destroys it after a few hits — then resumes walking at its
own original speed. A destroyed plant's slot reopens immediately
(no refund) so it can be replanted. The original taco/elote are never
registered as destructible — only shop-planted items are — so a monster
can only ever reach the real loss condition after clearing everything
planted in its path. Numbers (`PLANT_MAX_HP`, `PLANT_ATTACK_DAMAGE`,
`PLANT_ATTACK_INTERVAL_MS`, `PLANT_CONTACT_MARGIN`, all in
`MainScene.js`) are a first guess — roughly 3 hits to destroy a planted
item — not tuned/confirmed with Scott yet. Verified via a standalone
Playwright harness (same approach as every other mechanic on this page,
since neither the real app nor the Netlify preview can be driven from
this sandbox): confirmed a monster stops (velocity 0) on contact, the
plant's HP ticks down and it's destroyed on schedule, the slot reopens
and is re-clickable, the monster resumes walking afterward, and a
clear-path monster still correctly ends the game at the original taco.

## Staged monster damage visuals, Dec 20, 2026

Scott's next ask, same day: PvZ zombies visibly show damage as they're
hit (the basic zombie's arms fall off one at a time; the cone-head
zombie loses its cone first, becomes a normal zombie, then loses an
arm) — "we need to have that with these two. So right now we can
practice it with the circle." Read as: we only have ONE enemy type to
actually try this on right now (no tougher/cone-equivalent variant built
yet — logged as a planned idea, see CLAUDE.md), so build the CONCEPT on
the single Chupacabras circle, to be split across real enemy types later.

**Status as of Dec 20: built.** The monster's circle is now a redrawable
pie slice, proportional to its own remaining HP fraction (not a fixed
hit count, since HP itself scales up with later waves): above ~67% HP it
reads as a full circle; between ~33% and ~67% it's roughly a half
circle (darker red); below that, a small sliver (darker still) right up
until it dies. A base-wave monster (3 hits to kill) stays full after its
first hit and turns into the half-circle stage on its second, matching
how Scott described it — "after it gets hit twice, it turns into a half
circle." The monster's actual hit-detection circle (its Arcade Physics
body) is set once at spawn and never resized — only the VISUAL stage
changes, so contact distance/collision never shifts depending on how
damaged a monster currently looks. Verified via a standalone Playwright
harness: confirmed a monster held in place through 3 scripted hits
stays full after hit 1, shows the half-circle stage (with screenshot
confirmation) after hit 2, and dies on hit 3 exactly as before; also
reconfirmed the existing shooting/overlap mechanic and the plant-combat
mechanic above both still work unchanged against the new monster
object shape. Lint and `vite build` both clean.

## An end to the level — victory by kill count, Dec 20, 2026

Scott asked for the game to actually have a finish line: "we should have
an end to the level, what it takes to finish the level." Right now a run
only ever ends in defeat (escalating waves until a monster reaches the
taco) — there was no way to WIN. Asked him directly which mechanism he
wanted (survive N waves, a kill-count target, or a fixed time limit),
since his message gave no signal either way — he chose **a kill-count
target**.

**Status as of Dec 20: built.** `KILL_TARGET` (50, a first guess, not
tuned with Scott) — the moment a kill brings `killCount` to 50 or past
it, the level ends in victory regardless of which wave that happens to
land on. A shared `stopGameplay()` (the exact same timer teardown/
physics-pause both outcomes need) now backs both `endGame()` (defeat)
and the new `winGame()` (victory, "¡Ganaste! Protegiste la casa de
Abuela." in green, same kill/wave/pesos stats as the defeat screen,
same tap-to-restart) — guarded so whichever outcome happens first wins
if a kill that crosses the target and a monster reaching the taco
somehow land the same tick. Verified via a standalone Playwright
harness: forced `killCount` to 49 and let one real kill (through the
actual `handleHit()` path, not by calling `winGame()` directly) push it
to 50, confirmed the victory overlay renders and every gameplay timer
stops (no further monsters spawn afterward); separately reconfirmed a
clear-path monster still correctly triggers the unrelated DEFEAT ending.
Lint and `vite build` both clean.

## Empty start — the free taco/elote are gone, Dec 20, 2026

Scott's next ask, same day: "I shouldn't have any plants to start the
game - 9 empty slots, but I have 50 pesos and Abuela will toss some
coin but I start with 0 foods planted." Up to this point, slot 1 (at
the leftmost lane position, right in front of Abuela's house) and
slot 2 had always been a free, permanent, indestructible taco and elote
— the player only ever planted into the remaining 7 slots. Scott's
correction removes that distinction entirely.

**Status as of Dec 20: built.** `create()` no longer spawns a taco or
elote fixture at all — every one of the 9 lane positions (`SLOT_XS`,
now computed as one consistent grid of 9 from `LANE_START_X`, not 2
fixtures + 7 purchasable slots) starts as an empty "+" slot, exactly
like the shop slots already did. The loss condition (a monster reaching
near Abuela's house) didn't need to change at all — it was always just
"how close an unobstructed monster gets to a fixed x," regardless of
whether anything sat there; now a monster that finds slot 1 empty just
keeps walking through it like any other unoccupied slot, instead of
being stopped by a permanent fixture that no longer exists. The free
taco's own always-on fire timer and the free elote's always-on grow
timer are both gone too — every bit of income or firepower now comes
exclusively from something the player actually planted. The starting
50 pesos (already built) is what makes this playable rather than a true
cold start — there's enough to plant one taco (or most of an elote)
the instant the battle begins. Verified via a standalone Playwright
harness: confirmed all 9 slots exist and are empty immediately after
pressing start (`plants.length === 0`, no `this.taco`/`this.elote`
objects at all), confirmed an unblocked monster still correctly loses
the game when NOTHING is planted anywhere (not even slot 1), and
confirmed planting a taco into slot 1 (the former free-taco position)
works identically to any other slot — it fires, and a monster correctly
stops there instead of walking through. Lint and `vite build` both
clean.

## Planned, not built this round — a PvZ-style loadout system

Scott, same conversation: "I also would like to **eventually** get a
column of choices of what we're buying, like in Plants vs. Zombies, on
the left... where we select which plant we are purchasing," plus a
follow-up detail: eventually a roster of 9 distinct plant types, a
pre-battle screen to pick which ones show up that run, starting capped
at 4-5 selectable plants with more unlockable as the player progresses.
Explicitly logged as a future idea, not built — his own word "eventually"
plus the fact that the content this depends on (9 distinct foods) doesn't
exist yet (only taco + elote so far). Matches this project's own
CLAUDE.md "Planned ideas — noted, not started" convention; see that file
for the full note.

## Scripted level pacing + "clear the field" win condition, Dec 20, 2026

Scott's feedback after the empty-start round, same day: the level was
beatable in principle but had no real win condition worth reaching, and
the difficulty curve didn't feel like a real level — it just got
endlessly faster forever on a fixed clock. His own framing for what it
should feel like instead, in his words: "it's not normally like just a
steady stream and things get faster and stay that way. It's usually the
wave... a very slow start with the monsters coming... slow, and then one
at a time, and then another one, and then just keeps building... you
start getting like 2 at a time, and then 3 at a time, and then the wave
comes... maybe 15 at a time... typically 2 waves, in the middle and at
the end of the game. And in between, it's just a steady stream... once
the field is cleared, you pass the level." He explicitly said the old
50-kill target's exact number never mattered — the model (slow start →
build-up → big wave → steady stretch → bigger final wave → win once the
field is clear) is what he wanted replicated.

**Status: built.** This replaces the old endless-escalation `advanceWave`
(a repeating 20-second timer that sped up spawns and monster HP/speed
forever with no end) and the flat `KILL_TARGET = 50` win condition
entirely, with a finite, scripted `LEVEL_SCHEDULE` — an ordered array of
stages, each either `'steady'` (a fixed spawn interval, used for the slow
start, the calm stretch between the two waves, AND the waves themselves —
a wave is just a steady stage with a short interval and a big count) or
`'build'` (linearly ramps the interval down across its own count, used
once, for the "it keeps building" stretch toward the first wave — Scott's
wording implied only one ramp-up period, not a second ramp between the
waves). The current schedule: 5 monsters trickling in slowly → 8 more
with the interval ramping from 3s down to 1.2s → a 10-monster "¡Oleada
1!" wave at a brisk 350ms apart → a 10-monster calm stretch back at a
slower steady pace → a 15-monster "¡Oleada Final!" wave at 280ms apart.
Monster HP/speed still scale off the same `this.wave` difficulty tier as
before, but that tier now only steps up twice — right as each of the two
labeled waves begins — instead of ticking on a repeating clock; a
separate `this.bigWaveNumber` (also only bumped at the two labeled
stages) drives the player-facing "¡Oleada N!" banner/HUD text, kept
deliberately distinct from the internal difficulty tier so the displayed
wave count always matches what the banner actually said. The old single
repeating `this.time.addEvent({loop:true, delay})` spawn timer couldn't
represent a continuously-ramping `'build'` stage's per-spawn-varying
delay, so spawning is now a self-rescheduling chain of one-shot
`this.time.delayedCall()` calls (`scheduleNextSpawn()`), each spawn
re-invoking the next one with whatever delay the current stage calls for
at that moment.

**Win condition**: the level is won once every stage's monsters have
been spawned AND the battlefield is actually empty — not a kill-count
threshold — matching "once the field is cleared, you pass the level"
directly. Checked both after every kill (`handleHit()`, the normal case)
and once more right when the schedule itself runs dry
(`scheduleNextSpawn()`'s own fallback), covering the edge case where the
field already happened to be clear at that exact instant. Numbers
(monster counts, intervals, HP/speed tiers) are a first guess, not tuned
with Scott yet — same "hardcoded until the shape settles" posture as
every other economy/difficulty constant in `MainScene.js`; there's still
no admin UI for any of this, same as the wave-escalation system it
replaces.

Verified via a standalone Playwright harness (same approach as every
other round in this file — neither the real app, which has no Firebase
credentials here, nor the Netlify branch-deploy preview, whose
visitor-access login wall can't be reached from this sandbox, can be
driven directly): confirmed the schedule's initial state right after
pressing start (`wave: 1`, `bigWaveNumber: 0`, nothing yet spawned),
confirmed a real spawn actually lands within the slow start's ~3.2s
window (proving the self-rescheduling timer chain runs off Phaser's real
clock, not just when called directly), confirmed jumping straight to
each of the two labeled stages correctly bumps `wave`/`bigWaveNumber` and
updates the HUD text/banner right as that stage begins, confirmed the
level does NOT end when the schedule runs dry while a monster is still
alive, and confirmed defeating that last monster through the real
`handleHit()` path (not a direct `winGame()` call) is what actually
triggers the victory screen — reading "¡Ganaste! Protegiste la casa de
Abuela... llegaste a la oleada 2" exactly as expected. Separately
reconfirmed the existing plant-combat mechanic, the staged monster-damage
visuals, and the unrelated loss condition (an unobstructed monster
reaching Abuela's house) all still work unaffected by this restructuring.
Lint and `vite build` both clean.

## Wave-spacing tuning pass, Dec 20, 2026 (same day, after a real playtest)

Scott's first-hand feedback after trying the scripted pacing above: "it
was pretty good — but the first wave was a little too much it seemed
like they all spawned almost instantly - which might be okay with
multiple rows." Root cause: a labeled wave's `intervalMs` was short
enough that consecutive spawns landed CLOSER together, in pixels, than
one monster's own ~52px diameter, given how slowly monsters actually
walk — the original Oleada 1 (350ms at the ~63px/s a monster moves by
that wave) left only ~22px between spawns, so they visibly stacked on
top of each other right at the spawn point rather than reading as a
stream. Confirmed via a Playwright harness that samples live monster
x-positions mid-wave at real intervals (not just scanning state once)
— a first attempt at doubling both intervals still only reached ~44px
apart (still under one diameter), so both were pushed further: Oleada 1
350→**850ms** (~54px apart, just over a full diameter), Oleada Final
280→**650ms** (~45-48px apart — close enough behind Oleada 1's spacing
to still read as the tighter, more intense of the two, while no longer
a solid clump). Re-verified the full existing suite afterward (initial
schedule state, the slow start's real spawn timing, both labeled-wave
counter bumps, the schedule-exhausted-but-field-not-clear case, the real
`handleHit()`-triggered win, plant combat, staged damage, and the loss
condition) still all pass unchanged — only the two interval numbers
moved, nothing structural. Scott's own aside ("might be okay with
multiple rows") is logged here rather than acted on: today's game is
still single-lane (see `docs/comida-contra-cultura.md`'s own intro and
CLAUDE.md's "Planned ideas" for the still-unbuilt multi-row/loadout
system) — revisit this spacing once multiple lanes actually exist to
spread a wave's monsters across, since the tight-clump feel he described
may genuinely read better there. Lint and `vite build` both clean.

## Monster speed slowed to match "the original," Dec 21, 2026

Scott's next ask, separate from the spacing fix above: "I would rather
the speed of the game be more similar to the original - about 5 seconds
per slot/plant." A concrete, numeric target — a monster should take
roughly 5 seconds to cross one lane position (`LANE_SPACING`, 65px).
`BASE_MONSTER_SPEED` dropped from 55 to **13px/s** (`65 / 5s = 13`,
exact), `SPEED_INCREMENT_PER_WAVE` from 8 to 2, and `MAX_MONSTER_SPEED`
from 140 to 33 — the increment/cap kept the same relative escalation
shape the old trio had (~15% faster per wave tier, capped around 2.5x
baseline), just scaled down to the new, much slower baseline.

**This had a real side effect on the wave-spacing fix from the round
right before it**: that fix computed its two labeled waves' spawn
intervals FROM the old, much faster monster speed (gap in pixels =
`intervalMs × speed`) — leaving those intervals unchanged at 1/4 the
speed would have shrunk the approved ~54px/~46px gaps back down to a
near-total overlap, and since two monsters moving at the same (now
slower) speed stay the SAME distance apart forever, that overlap
wouldn't have resolved itself quickly the way it used to — it would have
reintroduced the exact clumping complaint from two rounds ago, except
worse and longer-lasting. Recomputed both intervals against the new
speeds to land on the SAME approved gaps: Oleada 1 850→3600ms (54px @
15px/s), Oleada Final 650→2700ms (46px @ 17px/s). The slow-start/build-up/
steady-stretch stages were untouched — those were always about real TIME
to prepare, not a pixel-gap target, so the speed change doesn't affect
them.

Verified via a Playwright harness: confirmed a freshly-spawned wave-1
monster travels almost exactly 65px (one slot) in 5.0s of real time
(measured: 65.2px), and re-sampled both labeled waves' live spacing —
Oleada 1 settles at ~54px gaps, Oleada Final at ~46px, matching the
prior round's approved targets even at the new, much slower speed.
Re-ran the full existing suite (schedule state, both wave-counter bumps,
the schedule-exhausted-but-field-not-clear edge case, the real
`handleHit()`-triggered win, plant combat, staged damage, loss condition)
— all still pass unchanged. Lint and `vite build` both clean.

## Later

- Sprite sheets for animation.
- Keep dish/level settings adjustable (Firestore or settings).
