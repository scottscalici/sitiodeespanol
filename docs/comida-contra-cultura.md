# Comida con Cultura (tower defense, El Recreo)

**Renamed from "Comida contra Cultura" on Dec 23, 2026 (Scott).** Files, the
`/recreo/comida-cultura` route and saved fields keep their old names.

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

## Planned, not built — "La Chancla de Abuela," Dec 21, 2026

Scott, right after the mine buy-cooldown shipped: "a potential weapon
could be a chancla from abuela that clears the field or clears a row,
maybe similar to what the chili pepper does... let's not build it yet...
I want it to be stored in here so we remember." Explicitly logged only.
Likely shaped as a third single-use trap alongside the Chile Explosivo/
Molcajete (see their own section above), but open questions before
building: whole-field vs. one-row clear (today's game is single-lane, so
those are the same thing right now — the distinction only matters once
multiple lanes exist), cost, cooldown, and whether it needs an arm delay
like the mine or fires instantly like the Molcajete. See CLAUDE.md's own
"Planned ideas" entry for the same note in context.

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

## First two "stolen" PvZ plant types — Chile Explosivo + Molcajete, Dec 21, 2026

Scott, same conversation as the speed tuning above, while discussing
whether the next step should be multiple lanes or more food items: "I
don't know if the next step is to expand to the rows or if it is to add
different food items... there's those little mines that explode once a
zombie lands on it after it's charged. That takes some time... and then
there's also that one little slime blob that smashes the other zombies.
But it takes a while for you to be able to plant another one... I'd kind
of like to steal those ideas." Recommended food items first (the single
lane already has real depth — plant combat, staged damage, waves — and
"limited selection" was his actual stated pain; multiple lanes is a
bigger architectural rework better justified once there's more to put in
each lane). Confirmed via `AskUserQuestion`: new items first, and two
proposed reskins — **Chile Explosivo** (a chili with a fuse standing in
for the Potato Mine) and **Molcajete** (the stone mortar/pestle standing
in for the Squash) — both approved as-is.

This is a genuinely new SHAPE of plant, not just new art/stats on the
existing taco/elote mold: every plant until now is a permanent fixture
that sits there taking hits until a monster eats through its HP
(`this.plants`, `PLANT_MAX_HP`/`PLANT_ATTACK_DAMAGE`/etc., see "Plants
fight back" above). A trap instead triggers ONCE on contact and is
immediately consumed — there's no HP pool to whittle down, since the
whole point is it goes off before a monster gets the chance to attack it
the normal way. Tracked in a new `this.traps` array, separate from
`this.plants` entirely.

- **Chile Explosivo** ($25): plants unarmed — dim fixture, faded 🌶️ label
  — and can't do anything for `MINE_ARM_DELAY_MS` (3.5s), same as a real
  potato mine needing a moment to "heat up." A monster that reaches it
  while unarmed just walks straight over with zero effect, same as PvZ's
  own unarmed mine. Once armed (turns bright red, full opacity), the
  instant ANY monster's contact margin overlaps its position it detonates
  — big splash damage (`MINE_DAMAGE`, 999 — comfortably more than any
  monster's HP at any wave, a guaranteed kill) to EVERY monster within
  `MINE_EXPLOSION_RADIUS` (70px) of the mine's own position, not just
  whichever one walked into it. Single use — the fixture is destroyed and
  the slot reopens the instant it goes off, same "no refund" posture as a
  plant eaten by a monster.
- **Molcajete** ($50): no arm delay at all — ready to smash the instant
  it's planted. The next monster to reach it is one-shot killed (same
  999-damage guaranteed-kill logic as the mine), no splash — just the one
  monster that actually touched it. The cost instead lands on the NEXT
  one: planting a Molcajete starts a shared `SMASHER_RECHARGE_MS` (25s)
  cooldown that blocks planting ANOTHER Molcajete anywhere on the lane
  until it expires — not a per-slot cooldown, since there's only ever one
  Molcajete "in reserve" for the whole lane at a time. Matches Scott's own
  framing ("it takes quite a while for you to be able to plant another
  one") and PvZ's own Squash, whose long recharge starts the moment you
  pick a new one to plant, not after the smash itself happens. The plant
  menu's Molcajete button reflects this directly — greyed out with a live
  countdown instead of its price while on cooldown, and tapping it during
  cooldown flashes "¡Recargando!" rather than silently failing or
  charging pesos for nothing.

Both costs/timings are a first guess, not tuned/confirmed with Scott yet
— same "hardcoded until the shape settles" posture as every other economy
constant on this page.

**A real correctness issue caught by the splash mechanic, fixed before
shipping**: `triggerMine()`'s splash can destroy several monsters in one
pass (not just the one that stepped on it), and the existing `update()`
loop iterated `this.monsters.getChildren()` directly — the live Arcade
Physics group array. Destroying group members mid-iteration over that
same live array risks skipped or doubly-processed entries. Fixed by
snapshotting with `.slice()` at the top of `update()`'s monster loop (and
again inside `triggerMine()`'s own splash loop), plus an `!monster.active`
guard at the top of each outer iteration so a monster already destroyed
earlier in the same pass (by another mine's splash, or its own) is
skipped rather than acted on twice. `handleHit()`'s own kill/survive logic
was also factored out into a new shared `damageMonster(monster, amount)`,
so the two traps deal their one-shot damage through the exact same
path a projectile hit already used, rather than a second copy of the
kill-check/score/damage-redraw.

Verified via a standalone Playwright harness (same approach as every
other round — neither the real app, with no Firebase credentials here,
nor the Netlify branch-deploy preview, whose visitor-access login wall
can't be reached from this sandbox, can be driven directly): confirmed an
unarmed mine does nothing to a monster sitting directly on it even after
a full update tick; confirmed it arms after exactly `MINE_ARM_DELAY_MS`
and detonates the instant something is in contact at that moment;
confirmed, in an isolated splash-radius test (three monsters placed
on/near/far from an already-armed mine), that the on-mine and
within-radius monsters both died in one tick while the out-of-radius one
survived untouched, and the mine itself was consumed (slot reopened);
confirmed the Molcajete's cost deducts correctly, a second one can't be
planted while its button reads the greyed-out cooldown state (no pesos
charged, no second trap created), and a monster placed directly on it is
one-shot killed with no splash to a distant, high-HP monster placed
nearby for isolation. Re-ran the full existing regression suite (schedule
state, both wave-counter bumps, the real win trigger, plant combat,
staged damage, the loss condition) — all still pass. One pre-existing
Playwright test (`check15.js`) needed its own hardcoded taco-button click
coordinate updated, since the plant menu's four-button layout shifted
every button's y-position from the old two-button layout — not a game
bug, just the test harness pointing at a stale screen coordinate. Lint
and `vite build` both clean.

**Explicitly NOT built this round**: multiple lanes (deferred per the
build-order decision above), any further plant types beyond these two,
and any visual polish on the trap fixtures beyond a colored square + emoji
label (same "bare shapes, no art yet" posture as everything else on this
prototype).

## Chile Explosivo buy-cooldown, Dec 21, 2026 (same conversation)

Scott's immediate follow-up, same conversation: "we can't just buy the
peppers whenever we want... even though they're cheap, they take a while
to respawn. And the Molcajete even more so." The Molcajete already had
exactly this (`SMASHER_RECHARGE_MS`, 25s) — the mine never did. A student
with enough pesos could buy as many Chile Explosivos as there were open
slots, all at once, with nothing gating repeat purchases.

Looked up the real Plants vs. Zombies numbers before guessing at new
ones, since Scott offered to research it himself and it seemed worth
getting right rather than inventing: the original game's Potato Mine
arms in ~15 seconds and sits in the cheap "Fast" recharge tier (~7.5s
before a 2nd one is buyable); Squash has no arm delay but a genuinely
long "Slow" recharge (~30s) before a 2nd one can be bought — roughly a
4x gap between the two
([Potato Mine, wiki.gg](https://plantsvszombies.wiki.gg/wiki/Potato_Mine_(PvZ));
[Squash, wiki.gg](https://plantsvszombies.wiki.gg/wiki/Squash_(PvZ))).
Our own game already runs on compressed timings relative to the real
thing (monster speed, wave spacing, the mine's own 3.5s arm delay are
all faster than PvZ's real seconds), so rather than copy the literal
numbers, the new `MINE_RECHARGE_MS` (7s) keeps that same ~4x-shorter
ratio against the Molcajete's existing 25s recharge, instead of a 1:1
port of 7.5s/30s.

New `mineRechargeUntil` (mirrors `smasherRechargeUntil` exactly): starts
counting the instant a Chile Explosivo is BOUGHT, same "recharge begins
on purchase, not on detonation" rule the Molcajete already uses — not
tied to the separate `MINE_ARM_DELAY_MS`, which only gates when an
already-planted mine can go off, not when the next one becomes buyable.
`openPlantMenu()`'s mine button now shows the same greyed-out countdown
treatment the Molcajete button already had; `tryPlant()` blocks a mine
purchase during the cooldown with the same "¡Recargando!" flash message,
checked before the funds check so a student with plenty of pesos still
can't skip the wait.

Verified via a standalone Playwright harness: bought one mine, confirmed
the cost deducted and the recharge window started; immediately tried a
2nd mine in a different slot and confirmed it was blocked (greyed
button, no pesos charged, no 2nd trap created); confirmed taco/elote
purchases are completely unaffected by the mine's own cooldown; waited
out the full recharge and confirmed a 2nd mine could then be bought
normally. Re-ran the full existing suite (schedule state, plant combat,
loss condition, the mine's splash-radius isolation test, the Molcajete's
own cost/cooldown/no-splash/single-kill behavior) — all still pass. Lint
and `vite build` both clean.

## Burrito rename + the bean, a deliberately weak basic weapon, Dec 21, 2026 (same conversation)

Scott's next ask, same conversation: "our weapon right now, the taco, I
actually want that to be a burrito. That's going to be a kind of our
basic weapon... the beans will be weak hits, but they work for now. Five
hits With the bean and the chupacabra loses an arm or something, and 5
more, and it's defeated... it should cost me 100 pesos to get it."

Two changes: a rename (`TACO_COST`/`plantTaco` → `BURRITO_COST`/
`plantBurrito`, cost 50 → 100, label 🌮 → 🌯, with a small "🌯" fixture
label added — the taco never had one, unlike the elote's "🌽"), and a
damage retune for its projectile, now a bean rather than a plain yellow
dot (recolored brown, `0x78350f`).

The damage number was chosen to hit his own spec exactly, not guessed:
`PROJECTILE_DAMAGE` dropped from 10 to 3. At `BASE_MONSTER_HP` (30),
that's 30/3 = 10 hits to kill — and the existing thirds-based
`MONSTER_DAMAGE_STAGES` (full circle ≥2/3 HP, half circle ≥1/3, sliver
below that — unchanged, shared by every weapon) lands the half-circle
stage across hits 4 through 6 of that sequence. So "after 5 hits" is
genuinely still showing a half circle (not a one-hit-early or one-hit-
late mismatch), and the monster dies exactly on hit 10 — "5 more clears
it" checks out precisely. No special-casing of the stage thresholds was
needed; the existing fraction-based system already lined up once the
right flat damage number was picked.

Since this is a flat number rather than a fraction of the monster's own
(wave-scaling) `maxHp`, the burrito only stays a genuine 10-hit kill at
wave 1 — at later waves, where monster HP climbs toward
`MAX_MONSTER_HP` (150), it takes proportionally more hits. That's
intentional, not a gap: Scott's own words call the bean "weak... but
they work for now," i.e. a cheap starting weapon meant to need backup
(mine, Molcajete, future food types) as the game gets harder, not
something that should scale to stay equally effective forever.

Verified via a standalone Playwright harness (same approach as every
other round): the plant menu shows "🌯 $100" where the taco's "🌮 $50"
used to be; planting one correctly deducts 100 pesos and registers under
`plantBurrito` (confirmed `plantTaco` no longer exists on the scene at
all); a monster hit with the bean's exact damage reads precisely 50% HP
remaining after 5 hits and is destroyed after 10; the fired projectile's
color reads as the new brown rather than the old yellow. Re-ran the full
existing suite (mine/Molcajete buy-cooldowns, splash-radius isolation,
smash, plant-vs-monster combat) — all still pass; the shared
`tryPlant()`/`openPlantMenu()` code both traps rely on needed no changes
beyond the renamed `kind` string. Lint and `vite build` both clean.

## Fixed landmine: the final slot gave zero distance before "reached Abuela's house," Dec 21, 2026 (same conversation)

Scott's report: "as soon as the chupacabra got to my final slot, it said
that it arrived at grandma's house or whatever. The game was over, but
the final slot should still be part of my defense. It shouldn't arrive
to grandma's house until after it passes that slot."

Root cause: `MONSTER_REACH_X` (the loss-condition line) used to be
`LANE_START_X + 45` — 125 — the exact same threshold
`PLANT_CONTACT_MARGIN` uses to start a fight at slot 1 (`LANE_START_X`,
80). That coincidence is a leftover from the pre-"empty start" era (see
that section above): slot 1 used to hold a permanent, non-destructible
taco, and reaching that fixed x WAS reaching the house — there was
nothing to "clear" first, so the two concepts being the same number
never mattered. Once slot 1 became an ordinary destructible plant like
any other, the overlap turned into a real bug with two faces:

- **Slot 1 defended**: a monster stops to fight AT x≤125 (not moving
  again until the plant's HP hits 0), so the instant that final plant
  died, the monster resumed walking from that SAME x — still ≤125 — and
  the loss check fired on the very same frame. Zero travel distance
  between "destroyed the last line of defense" and "game over," which
  read as the slot not really counting.
- **Slot 1 empty**: the loss line at x=125 sits to the RIGHT of (i.e.
  BEFORE) slot 1's own marker at x=80 — the game ended before the
  monster had even visually reached the last slot, let alone passed it.

Fixed by decoupling `MONSTER_REACH_X` from the plant-combat margin
entirely and tying it to Abuela's own position (`ABUELA_HOUSE_X`, 46)
instead, with its own small buffer: `ABUELA_HOUSE_X + 20` = 66 —
comfortably below `LANE_START_X` (80), so slot 1 always finishes
whatever fight it's in well before this new line matters. `PLANT_CONTACT_MARGIN`
itself (45) is untouched — slot 1 engages exactly the same as every
other slot always has; only the SEPARATE loss-condition constant moved.

Verified via a standalone Playwright harness: planted a burrito at slot
1, drove a (projectile-immune, to isolate the plant-contact mechanic)
monster into it, confirmed it stopped and engaged; forced the plant's
HP to 0 and confirmed the game does **not** end on that same frame
(`gameOverRightAfterPlantDied: false`); let the monster keep walking in
small steps afterward and confirmed it genuinely crosses x=80 (slot 1's
own marker) before the new threshold (66) finally ends the game.
Separately confirmed the mirror case with slot 1 left empty: the
monster now visibly passes x=80 before losing, instead of ending at the
old x=125 (before even reaching the slot). A handful of OLDER scratch
Playwright checks in this round's own test harness still hardcode
monster x positions calibrated to the old 125 threshold (and, from the
prior Burrito round, the old 10-point projectile damage) — those are
stale fixture values in ad hoc test scripts, not a sign of a new
regression; the fresh check above re-verifies the real mechanic
end-to-end against the corrected numbers. Lint and `vite build` both
clean.

## Fixed landmine: opening pacing had no space between monsters at all, Dec 21, 2026 (same conversation)

Scott's report, right after the final-slot fix above: "the pacing in the
beginning should be slower to give us time to build up our defense. It's
coming out right away. There's not even a space in between each
chupacabras" — with a screenshot showing four Chupacabras already
visibly touching, bunched at the spawn edge, seconds into a fresh run.

Root cause: the same Dec 21 round that slowed the monster's baseline
walking speed way down (`BASE_MONSTER_SPEED` 55→13px/s, "about 5 seconds
per slot") explicitly left `LEVEL_SCHEDULE`'s slow-start/build-up/
steady-stretch stages untouched, reasoning (in the code's own comment at
the time) that those stages were "about real time to prepare, not a
pixel-gap target" — unlike the two labeled waves, whose intervals WERE
recomputed, specifically because a wave's gap-in-pixels is
`intervalMs × speed`. That reasoning was wrong: the exact same formula
governs every stage, labeled or not. At the new 13px/s baseline, the slow
start's old 3200ms interval produced a gap of only ~42px — less than the
monster's own 52px diameter — so the next monster spawned before the
previous one had even cleared itself, stacking from the very first wave
instead of trickling in one at a time. The build-up stage was worse (its
interval ramps down to 1200ms, ~16px by the end), and the steady stretch
between the two big waves (1600ms at wave 2's 15px/s) landed at ~24px —
also well under one diameter.

Fixed by recomputing all three the same way the two labeled waves
already were, but — since the whole point of these three stretches, per
Scott's own original framing ("hard to get started... very slow
start... keeps building... in between it's just a steady stream"), is
giving the player real time to earn pesos and plant, not just avoiding a
literal overlap — aiming for a visibly generous gap rather than the bare
"just over one diameter" the two labeled waves target:

- **Slow start** (wave 1, 13px/s): 3200→10000ms, a ~130px gap (~2.5
  monster diameters) — a genuinely sparse trickle to open the level.
- **Build-up** (wave 1, 13px/s throughout — the wave bump only happens
  once Oleada 1's own stage begins): 3000/1200→8500/4600ms, ramping the
  gap from ~110px down to ~60px — still tightening toward the first
  wave's tension, but never dropping below one diameter the way the old
  1200ms end-point did.
- **Steady stretch after Oleada 1** (wave 2, 15px/s): 1600→5000ms, a
  ~75px gap — a relaxed, readable stream, looser than either big wave
  but tighter than the opening trickle.

The two labeled waves (Oleada 1, Oleada Final) were untouched — their own
intervals were already correctly recomputed for the new speed in the
prior round.

Verified via a standalone Playwright harness driving the real engine in
real wall-clock time (unlike the final-slot check above, spawn timing
and monster movement here both run off Phaser's own clock/Arcade
Physics, which don't advance from a manually-called `scene.update()` —
real time has to actually pass): confirmed the slow start produces an
exact 130px gap between its first monsters; confirmed the early part of
the build-up ramp lands in the ~103-110px range, consistent with its
~110px starting target; and confirmed no gap anywhere sampled across
either stretch ever drops below the 52px monster diameter. Lint and
`vite build` both clean.

## Tuned down: the fixed pacing overcorrected into feeling too slow, Dec 21, 2026 (same conversation, after a real playtest)

Scott's report, played against the fix just above: "it takes 20 seconds
before a single zombie shows up... the next one showed up probably 30
seconds later, and then another one 30 seconds later... starts off
really slow." (His own counted timings ran a bit higher than the code's
actual numbers would produce — likely just estimating by feel while
playing rather than literally timing it — but the direction of the
complaint was clear and didn't need the exact numbers resolved.)

The fix above deliberately erred generous (a ~130px gap, ~2.5 monster
diameters) to make sure the clumping bug it was fixing couldn't recur,
but it hadn't actually been played through before shipping — once
played, 10 real seconds between monsters at the new, much slower walking
speed reads as idle dead air, not "time to plant." Cut the two
untimed/real-time stages roughly in half, landing just above the
one-diameter (52px) floor instead of ~2.5 diameters over it:

- Slow start (wave 1, 13px/s): 5000ms → ~65px gap. 5 monsters land in
  ~25s now instead of ~50s.
- Build-up (wave 1, 13px/s throughout): 6000→4150ms, ramping ~78px down
  to ~54px — its own end now lands almost exactly on Oleada 1's own
  ~54px gap, a smoother hand-off into the wave instead of overshooting
  well past it.

Oleada 1, the post-Oleada-1 steady stretch, and Oleada Final are
UNCHANGED — Scott's report was specifically about the opening, not these
three.

Verified via Playwright, reading back the REAL elapsed time of each
spawn (not just the schedule's own configured numbers) against the live
engine: the first monster now lands at ~5.6s (down from ~10.7s), with
the next four landing roughly every 5s through the slow start, then
~5.5-6s apart through the sampled part of the build-up ramp — and the
minimum gap sampled anywhere was still a clean 65px, comfortably above
the 52px monster diameter, so the earlier clumping bug stays fixed.
Lint and `vite build` both clean.

A real playtest right after this shipped produced a very different-
sounding timeline from what the schedule actually configures ("18
zombies in 3:20 before the first wave," "3 minutes between the two
waves"). Verified against the live engine with the lane kept
artificially clear (so nothing ever reaches the house and ends the run
early) rather than guessing further: the real, current schedule produces
13 monsters by ~66s (not 18 by 200s), a ~36s first wave, only a ~50s gap
between the two waves (not ~3 minutes), and the whole level — all 48
monsters, through to the last spawn of Oleada Final — finishes at
~193s (~3:13). The reported monster COUNTS tracked the design closely
(Oleada Final specifically: "about 15, all at once" vs. the real 15 at
2.7s apart), but the reported elapsed TIME for the quieter stretches ran
roughly 3x longer than the clock actually shows — read as ordinary
time-perception bias (slow/uneventful stretches feel longer while
playing than a burst of action does), not a code bug, since there's
nothing in `scheduleNextSpawn()` that could produce an actual 3x
slowdown and the Playwright numbers matched LEVEL_SCHEDULE's own
configured intervals exactly. Reported back to Scott with the hard
numbers rather than another speculative retune; his reply ("pace is too
fast") is logged as open/unconfirmed-in-detail — revisit once he says
specifically which stretch should slow down, rather than guessing at
new numbers against another round of imprecise verbal timing.

## Opening re-spec'd to an exact timing, Dec 21, 2026 (same conversation)

Rather than guess at another retune from a verbal description, Scott gave an
exact spec this round: "let's slow down the opening section some more -
maybe 20 seconds before they start to spawn - then one every 10 seconds?
until after maybe 5 chupacabras, then every 5 seconds, first wave has 5
right away (just while there is only one row)." Read literally and built
exactly as described:

- A genuine upfront PAUSE — 20 seconds where nothing spawns at all —
  before the very first monster. This needed a small code change, not
  just new numbers: `LEVEL_SCHEDULE` stages previously only had one flat
  `intervalMs` applied to every gap in the stage, with no way to make the
  FIRST gap different from the rest. New `initialDelayMs` field, read
  only for a stage's own first spawn (`stageSpawnIndex === 0`) in
  `scheduleNextSpawn()` — every later spawn in that same stage still
  uses its normal `intervalMs`.
- Then 5 monsters, 10 seconds apart (the "slow start").
- Then a stage simplified from the old 8-monster ramp into a flat 5-second
  interval (count carried over unchanged, since Scott didn't give one —
  same "hardcoded until it settles" posture as everything else on this
  page).
- Oleada 1 itself is now explicitly "5 right away" — a real, deliberate
  CLUSTER, the opposite of every earlier anti-clumping fix on this page.
  Count dropped from 10 to 5 to match "5" literally; interval dropped to
  200ms (not literally 0, so they're 5 distinct spawn events rather than
  one monster spawned on top of itself 5 times). At wave-1's 13px/s this
  puts consecutive spawns only ~2-3px apart — since same-wave monsters
  share a speed, that gap never changes as they walk, so they DO overlap
  visually for their whole trip down the lane. Scott explicitly called
  this acceptable "just while there is only one row" — the read is that a
  future multi-lane layout would spread a wave's monsters one per lane
  instead of stacking them into one, so this is a deliberate, temporary,
  single-lane-only tradeoff, not a bug to chase down.

The post-Oleada-1 steady stretch and Oleada Final are UNCHANGED — the
spec only covered the opening through the first wave.

Verified via Playwright (lane kept artificially clear so nothing ends the
run early) against real elapsed time through the end of Oleada 1: first
spawn at 20.18s, then 30.11/40.16/50.09/60.24s (10s apart, 5 total);
8 more at ~5s apart from 60.24s to 95.28s; then Oleada 1's own banner/wave
counter correctly firing at the instant that stage begins, with its 5
monsters landing at 100.39/100.61/100.83/101.05/101.26s (~0.2s apart) —
an exact match to the spec. Lint (stash-diff, zero new errors) and
`vite build` both clean.

## Peso economy re-tuned, Dec 21, 2026 (same conversation)

Scott's observation: "our currency in the game is 50 suns and 50 every
sunflower produces each time. I'm running on the same economy, but with
reduced income because I'm only doing 10 per peso for toss and from
elote as well. So we either need to make things cheaper or up the value
of the pesos." The 4 plant/trap costs (`BURRITO_COST`/`ELOTE_COST`/
`MINE_COST`/`SMASHER_COST`, 100/75/25/50) were effectively priced
against a ~50-per-collection economy already — raising `PESO_VALUE`
to match (rather than lowering all 4 costs separately) is the smaller,
single-constant fix for the same practical result: every plant costs the
same NUMBER but takes far fewer real peso collections to earn.
`PESO_VALUE` 10→50 (both Abuela's toss and the elote's own grown peso
use this same constant, so both sources are raised together, matching
"from elote as well"); `STARTING_PESOS` scaled by the same 5x, 50→250,
so the free head start is still worth the same ~5 peso collections it
always was rather than suddenly affording a lot more or a lot less than
before. Verified via Playwright: `startBattle()` now grants 250 pesos,
and collecting one peso (via `spawnPeso`) adds exactly 50. Lint
(stash-diff, zero new errors) and `vite build` both clean.

**Walked back the same conversation: "still start with 50 pesos."**
Scott's correction — the flat 50 starting number is what he wants kept,
not a ratio scaled to `PESO_VALUE`. Reverted `STARTING_PESOS` 250→50;
`PESO_VALUE`'s own 10→50 raise stays untouched. A student now opens a
run with exactly one peso collection's worth of a head start (not five),
able to afford a Chile Explosivo (25) or half an Elote/Molcajete right
away but not a Burrito outright — Scott's own call, not something to
second-guess further unless he says otherwise. Verified via Playwright:
`startBattle()` grants 50. Lint and `vite build` both clean.

## PvZ-style Loadout sidebar, Dec 21, 2026 (same conversation)

Scott's ask, after the pacing feedback above: "I would rather start
working on the left side of the window to be a screen that has 9 boxes
in there for us to fill in with plant options that we can use during the
game. Because even as we build up, and if we have, say, 50 different
options, we're still can only play 9 at a time... we'll start off with
like 5 options, but those 5 options, or the 4 options that are below it
that we can't use, we'll just have like a lock over it because they're
not unlocked yet... you get those slots by getting further into the
game." This is the "PvZ-style plant loadout/unlock system" idea logged
under "Planned, not built this round" further up this doc — Scott
explicitly greenlit building it now. Three architectural decisions were
confirmed via `AskUserQuestion` before writing any code (this was a real
cross-cutting layout change, not a one-off tweak): the 9-box screen is
**an always-visible left sidebar** (not a one-time pre-battle picker, so
a student can review/swap their loadout before, during, or after a run);
it persists on **the student's own Firestore account** (not browser
localStorage, so it follows them across devices — Scott's explicit
choice); and what actually unlocks slots 6-9 ("beating certain levels")
is **explicitly deferred, "tbd later"** — this round only builds the
persisted `unlockedSlots` count (defaulting to 5 of 9) and the UI that
reads it, with no mechanism yet that ever increments it.

**A real layout change, not just a new UI element.** The canvas widened
from 800×600 to 970×600 (`SIDEBAR_WIDTH = 170`, exported from
`MainScene.js`) — every x position in the file that assumed the game
field started at the canvas's own left edge got offset by that same
constant (the lane background, HUD text, Abuela's house/toss-landing
range, `LANE_START_X`/the 9 lane slots, the loss-condition threshold,
monster spawn x, the projectile despawn boundary, the start/win/lose
overlays, the wave banner) — the field itself is completely unchanged,
same 800px width and relative geometry, just shifted right to make room.
The start/win/lose overlay rectangles deliberately KEPT their original
800px width (re-centered at `SIDEBAR_WIDTH + 400` instead of `400`)
rather than widening to cover the sidebar too — covering only the field
region is what keeps the sidebar visible and clickable through every
phase of a run, including before the battle starts and after it ends,
matching "always-visible."

**A real bug this surfaced and fixed as part of the same change**:
`endGame()`/`winGame()` used to register their "tap to restart" handler
on the GLOBAL input manager (`this.input.once('pointerdown', () =>
this.scene.restart())`) — harmless while nothing else on screen was ever
clickable after a loss, but the sidebar is always-interactive now,
including on the game-over screen itself, so a student clicking a
loadout box while looking at the end-of-run overlay would have
accidentally restarted the whole run. Fixed by scoping the restart
listener to the overlay's own background rectangle
(`overlay.setInteractive(); overlay.once('pointerdown', ...)`) instead of
the scene-wide input manager, in both methods — verified directly via
Playwright: forced a loss, then emitted a `pointerdown` on a sidebar box
and confirmed the scene did NOT restart (no fresh `create()` call fired),
while the picker it opened still worked normally on that same screen.

**Firestore wiring** (`src/utils/comidaCulturaLoadout.js`, new file):
`fetchLoadout(uid)` reads `users/{uid}.comidaCulturaUnlockedSlots`
(number, defaults to 5) and `.comidaCulturaLoadout` (an array of 9
entries, each a known plant `kind` string or `null`) via a plain one-time
`getDoc`, applying in-memory defaults (5 unlocked, the 4 known kinds
pre-filled into slots 1-4) for a student who's never touched this —
nothing is written on a first read, only on an actual change.
`saveLoadout(uid, loadout)` is a plain `setDoc(..., {merge:true})`
read-modify-write of the WHOLE 9-entry array (Firestore has no "patch
index N" primitive, and 9 entries is small enough this is simpler than
`arrayUnion`/`arrayRemove` tricks) — same low-stakes, non-transactional
convention as `src/utils/passCard.js`'s `redeemPassCard`, since a save
failure here only risks the choice not surviving to the student's next
session, never blocking what they already see. `ComidaContraCultura.jsx`
no longer auto-starts the scene via a plain `scene: [MainScene]` config
array (which has no way to pass init data) — it now calls
`game.scene.add('MainScene', MainScene, true, { uid: currentUser?.uid })`
after construction, so `MainScene.init(data)` receives the logged-in
student's uid synchronously, before `create()`'s own async Firestore
read kicks off. A restart (`this.scene.restart({ uid: this.uid })`,
updated in both `endGame()`/`winGame()`) explicitly re-passes the uid —
Phaser doesn't reliably carry init data through a bare `restart()` call
with no arguments, so this is spelled out rather than assumed.

**`PLANT_CATALOG`** (new shared table in `MainScene.js`, keyed by
`kind`: `burrito`/`elote`/`mine`/`smasher`, each `{icon, name, cost,
color}`) replaces what used to be a 4-entry array hand-written inline
inside `openPlantMenu()` — both the in-battle plant menu
(`getAvailablePlantOptions()`, which still computes mine/smasher's
cooldown-aware labels/colors the same way it always did) and the new
sidebar now read from this one table, so a future 5th+ plant type is a
one-place edit instead of two tables that can quietly drift apart.
**The in-battle plant menu now only ever offers what's currently
assigned in the player's own loadout** — `getAvailablePlantOptions()`
filters `PLANT_CATALOG` down to `this.loadout`'s own non-null entries
(de-duped defensively, though a kind can only ever occupy one box by
construction — see below) instead of unconditionally offering all 4
known kinds; tapping an empty lane slot with an entirely empty loadout
shows a small "Elige tu arsenal primero" message instead of a blank
0-button menu.

**The sidebar UI** (`createLoadoutSidebar()`/`renderLoadoutSidebar()` in
`MainScene.js`): 9 static box frames are built once in `create()` (a
header, then each box as a 46×46 square with an icon + a small name
label below it), and only their CONTENTS redraw afterward — a locked box
(`index >= this.unlockedSlots`) shows a dimmed 🔒/"Bloqueado" and isn't
interactive at all; an unlocked box shows either its assigned plant's
icon/name or a plain "+"/"Vacío" placeholder, and tapping it (via
`onLoadoutBoxClick`) opens `openLoadoutPicker()` — a small popup just to
the right of the sidebar (inside the game field, so it's never clipped
against the canvas's own left edge) listing every `PLANT_CATALOG` kind
NOT already assigned to a DIFFERENT box (so a kind can only ever occupy
one slot at a time — the in-battle menu never has to de-duplicate
identical buttons because of this), plus a "✕ Vaciar casilla" option
when the box already holds something. Picking an option
(`setLoadoutSlot`) updates `this.loadout` and the sidebar's visuals
immediately, then persists in the background. Opening the loadout picker
closes any open in-lane plant menu and vice versa (`openPlantMenu()`/
`openLoadoutPicker()` each close the other first), so the two never
visually collide for slot 1, whose lane position sits closest to the
sidebar.

Verified end-to-end via a standalone Playwright harness (adapted this
round: the test harness's stripped-down `scene-body.js` can't resolve a
real `firebase/firestore` import, so `test3.html` now defines small
in-memory stand-ins for `fetchLoadout`/`saveLoadout` keyed by a fake
uid, letting a test exercise "assign → persist → survive a scene
restart" without touching real Firestore): confirmed the default
loadout (burrito/elote/mine/smasher pre-filled, slot 5 empty, slots 6-9
locked); confirmed clicking a locked box is a no-op (no picker opens);
confirmed opening the picker for a filled box (burrito) offers only
itself (every OTHER kind is already used elsewhere) plus "Vaciar" —
correctly proving the one-kind-per-box exclusion; confirmed clearing
that slot updates the sidebar, drops `burrito` from
`getAvailablePlantOptions()`'s real output, and survives a full
`scene.restart({uid})` with the cleared state intact; and confirmed the
shifted 9 lane-slot x-positions (250, 315, ... 770 — each exactly
`SIDEBAR_WIDTH` more than their pre-sidebar values) plus the game-over
overlay restart-scoping fix (a sidebar click during game-over opens its
picker without restarting the run). Lint (stash-diff, zero new errors)
and `vite build` (clean, same pre-existing chunk-size warning as every
prior round — Phaser still lazy-loads into its own chunk) both clean.

**Explicitly NOT built this round**, since the unlock trigger itself is
still "tbd later": any actual mechanism that increments
`unlockedSlots` past 5, a "levels" concept for that mechanism to hook
into (today's game is still one continuous scripted `LEVEL_SCHEDULE`,
not discrete levels), and any visual indication of WHAT a locked slot
would eventually unlock. Also not built: a roster bigger than the
existing 4 plant kinds (the whole point of the sidebar is managing a
future 50-option roster down to 9 active ones, but only 4 options exist
today) — revisit once more plant types actually exist, since a 4-slot
loadout against a 4-item catalog doesn't yet show off the real value of
curating a smaller set.

**5-lane multi-lane rework, Dec 21, 2026.** After a playtest, Scott raised
the pacing-too-fast complaint again, then reasoned through the real cause
himself: "it's probably too fast, but it's also being on one row. You
know, in the other game, you have to actually worry about 5 rows. It's
harder to fill up your rows and protect each row." A single lane funnels
every monster the `LEVEL_SCHEDULE` spawns into one track, where PvZ's 5
lanes spread that same pressure across 5 separate ones — no amount of
further interval retuning (already tried twice this session) fixes a
structural single-lane-vs-5-lane mismatch. Confirmed via `AskUserQuestion`
rather than guessing on something this size: 5 lanes, matching the
original (not 3 or 2), built as one full pass rather than a smallest-slice
increment.

The existing 9-position x-grid (`SLOT_XS`) already matched PvZ's 9-column
layout, so lanes are just that same grid repeated at 5 different y's —
`LANE_COUNT = 5`, `LANE_YS = [140, 240, 340, 440, 540]` (a plain
`LANE_AREA_TOP`/`LANE_SPACING_Y` computation), fitting entirely inside the
existing 600px canvas with no resize needed (the Loadout sidebar's own 9
boxes live in a separate x-region and don't overlap). `createPlantSlots()`
now builds all 45 slots (9 x-positions × 5 lanes) instead of 9, each
remembering its own `lane`. A monster is assigned one random lane at spawn
(`monster.lane`, fixed for its whole life — monsters never change lanes)
and only ever fights plants/traps tagged with that same lane.

Two real correctness fixes were required, not just a mechanical
`LANE_Y` → `LANE_YS[lane]` substitution: `update()`'s plant/trap
contact-check filter (previously pure x-distance) gained a
`.lane === monster.lane` condition, and `triggerMine()`'s splash-damage
loop gained the same — without both, a monster in one lane could
"see"/fight a plant in a different lane, or a mine could splash across
lanes, purely because the x happened to coincide. Projectile-vs-monster
collision needed NO explicit lane check at all — Arcade Physics' own
bounding-box overlap naturally lane-isolates, since lanes are 100px apart
vertically and both a monster's (radius 26) and a projectile's (radius 7)
bodies are far too small to bridge that gap. The loss condition
(`MONSTER_REACH_X`) stayed a pure x-threshold, unchanged — correct
already, since "a monster reaching the house on ANY row" is lane-agnostic
by nature, matching the original. Abuela's peso toss now also lands in a
random lane (`lane: Phaser.Math.Between(0, LANE_COUNT - 1)` added to her
existing random-x roll) alongside the existing random-x landing spot; an
elote's own rising peso stays tied to its own planted lane
(`spawnPeso`'s new `lane` option, defaulting to the middle lane for
anything with no specific lane of its own, like the "Elige tu arsenal
primero" message). `openPlantMenu`'s button y-positions are now clamped
(`Phaser.Math.Clamp(slot.y - 135 + i * 35, 20, 580)`) so a slot in the
topmost/bottommost lane's menu still renders fully on-screen rather than
climbing off the canvas edge. The Loadout sidebar is entirely unaffected
by any of this — it's about plant TYPES, not lanes, and
`getAvailablePlantOptions()` needed no changes.

Verified via the standalone Playwright harness (same approach as every
other round — neither the real app, with no Firebase credentials here,
nor the Netlify branch-deploy preview, whose visitor-access login wall
can't be reached from this sandbox, can be driven directly): confirmed 45
slots exist across exactly 5 distinct y-rows matching `LANE_YS`; spawned
20 monsters and confirmed they landed across all 5 lanes with their `y`
always matching their assigned `lane`; planted a burrito in lane 0 and
placed two otherwise-identical stationary test monsters at the same x, one
in lane 0 and one in lane 1 — confirmed only the lane-0 monster actually
engaged the plant (`attackingPlant` set, velocity 0), the lane-1 one
completely unaffected; planted an armed mine in lane 2 and placed two
test monsters at the same x in lanes 2 and 3 — confirmed the mine's splash
killed only the same-lane monster, leaving the other lane's monster
untouched; and confirmed a monster reaching `MONSTER_REACH_X` in the
BOTTOM lane (lane 4, not the original single lane) still correctly
triggers `endGame()` — the loss condition remains lane-agnostic as
designed. Separately reconfirmed the Loadout sidebar/`getAvailablePlantOptions()`
are unaffected. Lint (stash-diff, zero new errors) and `vite build`
(clean, same pre-existing chunk-size warning) both clean.

**Explicitly NOT built this round**: any further pacing-number retuning —
Scott's own reasoning was that the multi-lane spread itself addresses the
"too fast" complaint, so no interval changes were made; revisit only if he
raises pacing again after trying the 5-lane version. Also not built: any
visual distinction between lanes beyond the plain background strips (no
per-lane labels, no lane-select affordance beyond tapping an empty slot in
that row), and no change to how Abuela's single house label reads across
5 lanes (it's repositioned to the vertical center of the lane block, but
still just one label, not per-lane).

**Arsenal locked in once battle starts + Abuela's toss now a real lob
arc, Dec 21, 2026, same conversation.** Scott's feedback after trying the
5-lane version, two separate asks: (1) "the vaciar option in the sidebar
should only show during the prematch selection - once game starts you
cant switch food items" — up to this point the Loadout sidebar's box
click (`onLoadoutBoxClick()`) was live for the entire match, letting a
player open the picker and swap or clear an assigned plant kind mid-run.
Fixed with a new `this.battleStarted` flag (`false` in `create()`, flipped
`true` at the top of `startBattle()`): `onLoadoutBoxClick()` now no-ops
once it's true, and `startBattle()` also calls
`box.frame.disableInteractive()` on every loadout box so a box stops
showing the hand cursor too, rather than inviting a tap it's about to
ignore. This also satisfies the literal "Vaciar" ask as a side effect —
since the whole picker never opens mid-battle, its "✕ Vaciar casilla"
option never shows either. (2) "is there any way the abuela toss could
look more like its being flung from her house?" — the old animation
tweened x and y together over one 500ms `Bounce.Out` tween, which reads
as a straight diagonal slide with a bounce at the end, not a toss.
Reworked `spawnPeso()`'s non-`rising` branch (Abuela's own case — the
elote's `rising: true` branch is untouched) into a genuine lob arc: x
now tweens on its own across the full 500ms flight while y rises to a
peak (`Math.min(startY, endY) - 50`) and then drops to the landing
height via two chained tweens (`this.tweens.chain()`, Phaser 3.60+),
so the coin visibly leaves her hand, arcs up, and comes back down. A
quick "pop" scale-in on spawn (`0.6 → 1`, `Back.Out`, a slight overshoot)
plus a brief scaleX squish partway through the flight (a plain circle has
nothing else to visibly rotate, so this mimics a spinning coin) finish
selling "just flung" rather than "slid in." Verified via the standalone
Playwright harness: pre-match, clicking a loadout box still opens the
picker and a filled box's picker still offers "Vaciar"; after calling
`startBattle()`, the same click is confirmed a no-op
(`activeLoadoutPicker` stays null) and the box's own interactive input is
confirmed disabled; sampling a thrown (Abuela-shaped) peso's position
over its flight confirmed `y` dips to the computed peak partway through
before rising back to the landing height (a real arc, not a straight
line), confirmed `scaleX` pops above 1 on spawn and oscillates down to
~0.3 and back mid-flight while `scaleY` stays flat at 1 (no unwanted
vertical squish), and settles back to 1 after landing; separately
resampled the elote's own rising peso (`rising: true`) and confirmed it's
completely unaffected — constant `x`, no pop, no wobble, same smooth rise
as before. Lint (zero new errors) and `vite build` both clean.

**Select-then-place planting, PvZ-seed-packet style, Dec 21, 2026, same
conversation.** Scott's ask right after the two fixes above: "I also want
to make it so I click on the sidebar to add an item. So I select what
item I'm putting... and then which spot on my grid I'm going to put it."
Up to this point, planting worked backwards from real PvZ — tapping an
EMPTY GRID SLOT opened a popup listing every assigned plant kind
(`openPlantMenu()`/`getAvailablePlantOptions()`), and only THEN did you
pick which one to plant there. Reworked into the real select-then-place
flow: tap a Loadout sidebar box first to ARM its kind
(`this.selectedPlantKind`), then tap any empty slot to plant it there.
This repurposes the exact same sidebar click the "lock the arsenal"
fix above already uses, rather than adding a third click-meaning:
`onLoadoutBoxClick()` branches on `this.battleStarted` — pre-match, a
click still opens the arsenal-EDIT picker (assign/clear a box's kind,
Vaciar included, untouched from the prior round); mid-battle, the same
click now ARMS that box's kind instead. Tapping the already-armed box
again disarms it; tapping a different filled box switches the armed
kind outright (never stacks); an empty box is a no-op either way. The
whole `openPlantMenu()`/`closePlantMenu()`/`getAvailablePlantOptions()`/
`activePlantMenu` per-slot-popup machinery was deleted outright rather
than left dead — a new, much smaller `onSlotClick(slot)` replaces
it: with nothing armed, tapping an empty slot just flashes "Elige un
alimento en tu Arsenal" (same hint-message pattern as the old "Elige tu
arsenal primero"); with something armed, it calls the existing
`tryPlant()` straight through (same cost/cooldown checks, same plant/
trap creation) — a SUCCESSFUL plant auto-disarms the selection (PvZ's
own "seed packet clears once used" convention — placing a 2nd one of
the same kind means tapping its sidebar box again). Two small pieces of
visual feedback were added since there's no longer a popup listing
prices/cooldowns at the planting moment itself: `renderLoadoutSidebar()`
(now called every frame once `battleStarted`, not just on state changes,
so a ticking cooldown countdown actually ticks) swaps a box's label from
its plant NAME (pre-match) to its live COST (mid-battle, e.g. "$100"),
or a dimmed "Ns" countdown while mine/smasher is recharging — the exact
cost/cooldown text the old popup used to show, just relocated to the
sidebar itself — and gives the currently-armed box a gold ring + darker
fill so it's obvious which kind is "in your hand." A new
`updateSlotHighlights()` recolors every still-empty grid slot's "+"
outline to the armed kind's own catalog color (so the whole board
visibly shows where it can land), reverting to the neutral grey the
instant nothing's armed; `buildSlotPlaceholder()` (used both for initial
setup and for reopening a slot a monster just finished eating through)
reads the current selection at build time too, so a slot that reopens
mid-selection immediately shows the right highlight rather than lagging
a tick behind. Verified via the standalone Playwright harness: clicking
an empty slot with nothing armed does nothing but flash the hint;
clicking a sidebar box arms its kind and gives the box a gold ring;
clicking that same box again disarms it; arming a kind then clicking an
empty slot correctly plants there, deducts the right cost, and
auto-disarms; switching the armed kind between two different boxes
mid-selection swaps cleanly with no stacking; clicking an empty (no
kind assigned) box is a confirmed no-op; planting a mine starts its
real recharge cooldown, a 2nd attempt while re-armed during that window
is correctly blocked (no 2nd trap created) with the sidebar box showing
a live ticking "Ns" countdown instead of a price; and the whole
pre-match arsenal-EDIT flow (picker opens, Vaciar still offered) was
separately reconfirmed completely unaffected. Lint (zero new errors) and
`vite build` both clean.

**Burrito buy-cooldown + a real peso-economy correction, Dec 21, 2026,
same conversation.** Scott played the select-then-place version and
reported "I can't find that sweet spot of it being challenging, but not
impossible, because right now it's too easy. And I'm not sure if it's
because I can get the burrito so quickly." Root cause, confirmed by
reading the code rather than guessing: the burrito (our basic shooter)
had NO recharge at all — only its 100-peso cost gated how many a player
could stack back to back, so with enough saved-up pesos a whole lane
could be walled off instantly. Added `BURRITO_RECHARGE_MS = 7000` (a
new `this.burritoRechargeUntil` tracker, set the instant a burrito is
planted in `plantBurrito()`, same "recharge starts on purchase"
convention as the mine/Molcajete) — 7 seconds was picked by anchoring to
the real Peashooter, the closest PvZ analog to our basic 100-cost
shooter, which sits in the game's "Fast" recharge tier (~7.5s) — the
exact same tier `MINE_RECHARGE_MS` already uses, so this reuses that
value rather than inventing a third number. A new shared
`rechargeUntilFor(kind)` helper (returning `null` for a kind that isn't
recharge-gated at all, like the elote) now backs both `tryPlant()`'s
cooldown check and `renderLoadoutSidebar()`'s live countdown label, so
the two can't drift on which kinds recharge — this also replaced 3
near-identical inline cooldown checks that used to be copy-pasted once
per kind. **Elote was deliberately left untouched** — Scott's report was
specifically about the burrito, and the elote is the economy generator,
not a combat piece, so it keeps its zero-recharge "spam as many as you
can afford" shape for now.

Mid-reply, Scott caught a second, compounding issue on his own: "I think
it is the fact that I said it was 50 every sun. It's actually 25." The
earlier `PESO_VALUE` retune (10→50, see that constant's own note) was
driven by his own framing at the time — "our currency in the game is 50
suns and 50 every sunflower produces each time" — but real PvZ's
Sunflower actually costs 50 sun to PLANT and only produces 25 sun per
drop; he'd conflated the planting cost with the production value.
`PESO_VALUE` reverts 50→25 to match the ratio he actually meant — the 4
plant/trap costs are untouched, so this alone roughly doubles how many
real peso collections each one now takes to afford, compounding with
the new burrito recharge in the same direction (slower, more deliberate
play, not a wall of burritos the instant you've saved up). `STARTING_PESOS`
(a flat 50, chosen independently of this ratio per its own earlier
"still start with 50 pesos" note) is untouched by this correction.
Verified via the standalone Playwright harness: collecting one peso now
adds exactly 25, not 50; planting a burrito starts a real cooldown that
blocks a 2nd attempt (sidebar box ticking down from "7s", same
convention as the mine/Molcajete's own countdown label); waiting out the
full 7s window lets a 2nd burrito plant successfully (confirmed the
still-armed selection survives a blocked attempt — a real player
doesn't have to re-tap the sidebar box after waiting out a cooldown, the
same seed stays "in hand"); and the elote was reconfirmed to have zero
recharge gate at all, planting two back-to-back with no blocking. Lint
(zero new errors) and `vite build` both clean.

## Mesa (table) + El Cucuy, Dec 21, 2026

Scott's ask, verbatim: "how about a table to serve as a rock that
temporarily blocks the path; costs same as in pvz ; also a new enemy el
cucuy that will have horns? same as chupacabra but with horns that gives
it an extra 5 hp - what do you think?" Two independent additions, both
built and shipped in the same round.

**Mesa (table)** is the 5th item in `PLANT_CATALOG`, reskinning PvZ's
Wall-nut to fit the kitchen-item theme every other item already follows
(burrito = Peashooter, elote = Sunflower, Chile Explosivo = Potato Mine,
Molcajete = Squash). `TABLE_COST` (50) matches the real PvZ Wall-nut's
cost exactly, per Scott's own ask. It has no attack and no income of its
own — just a much bigger HP pool (`TABLE_MAX_HP`, 300 — ~10x
`PLANT_MAX_HP`'s 30) so it soaks up far more hits before a monster eats
through it. New `plantTable(slot)` pushes into `this.plants` with
`productionTimer: null` (it doesn't shoot or grow pesos), which required
one small generalization: `destroyPlant()` used to call
`plant.productionTimer.remove()` unconditionally, assuming every plant
had one — now guarded (`if (plant.productionTimer) ...`) since a Mesa has
none. Everything else about it is the exact same combat loop every other
plant already uses (`update()`'s plant-contact engage/attack/destroy
logic) — "temporarily blocks the path" falls straight out of that for
free, the same way it does for the real Wall-nut. Deliberately shipped
with **no buy-cooldown** (unlike burrito/mine/smasher) since Scott's ask
only named a cost, not a recharge — revisit if a lane turns out to be
too easy to wall off by spamming Mesas back to back.

**El Cucuy** is a per-spawn variant of the same Chupacabras, not a
separate monster shape — same body, same combat/contact logic, same
`drawMonsterDamage()` pie-slice staging, just a flat `+5` HP bonus
(`CUCUY_HP_BONUS`) and a pair of drawn-on horns so it reads as tougher at
a glance. This also closes a gap the staged-damage-visuals feature
flagged back when it was built ("there's only ONE enemy type to actually
practice this on right now") — El Cucuy is the first second enemy type to
actually show that system some variety. Every spawn independently rolls
against `CUCUY_CHANCE_PERCENT` (30, a first guess not confirmed with
Scott) via `Phaser.Math.Between(1, 100) <= CUCUY_CHANCE_PERCENT` — so it
can appear from the very first monster of a run through the final wave,
not gated to later waves specifically. The horns themselves are a new
`drawHorn(monster, centerAngleDeg)` helper, called from
`drawMonsterDamage()` right after the body's own pie-slice fill (so they
stay drawn on top through every damage stage, not just the full-HP one)
— each horn is a small filled triangle in `HORN_COLOR` (a near-black
`0x1c1917`, for contrast against the monster's red damage-stage colors),
base sitting on the monster's own rim at ±8° either side of a center
angle, tip poking `MONSTER_RADIUS + 14` out from center. Horns are
positioned at -125°/-55° (a symmetric pair just off the top of the head,
using the same "0° = +x axis, -90° = top" angle convention the damage-
stage arc itself already uses).

Verified via the standalone Playwright harness: confirmed `PLANT_CATALOG.table`
reads cost 50/`TABLE_MAX_HP` 300 (10x `PLANT_MAX_HP`'s 30); planting a Mesa
deducts the right cost and registers in `this.plants` with `hp: 300` and
no `productionTimer`; a frozen test monster attacking a planted Mesa for
~2.6s (3 full `PLANT_ATTACK_INTERVAL_MS` cycles) brought it down to
exactly 270/300 (3 hits × `PLANT_ATTACK_DAMAGE` 10) and left it still
alive — confirming it survives far longer than a normal 30-HP plant
(which a normal monster kills in the same 3 hits); and 200 forced
`spawnMonster()` calls came back with every horned monster reading
exactly `baseHp + 5` for both `hp` and `maxHp`, every plain one reading
exactly `baseHp`, and a horned/plain split landing close to the
configured 30% (45/200 sampled, within normal variance for 200 Bernoulli
trials). A screenshot with two frozen monsters side by side (one forced
horned, one forced plain) visually confirmed the horns render as two
small black triangles on the horned one and are completely absent on the
plain one, and that a planted Mesa renders as a gray blocker tile
alongside the existing burrito/elote fixtures. Lint (zero new errors,
stash-diff confirmed) and `vite build` both clean.

Not built this round, same "hardcoded until the shape settles" posture as
every other economy/difficulty constant on this page: a buy-cooldown for
the Mesa, any wave-scaling of `CUCUY_CHANCE_PERCENT` (e.g. more common at
higher waves), and any further enemy variants beyond this one horned
reskin.

## First real art + tween-only fire animation (burrito), Dec 21, 2026

The first non-placeholder art in the game. Scott iterated through several
AI-generated burrito-character concepts in chat (progressively flatter/
simpler on each pass, at his own request, to check legibility at real
in-game size — confirmed each round by actually downscaling the candidate
to the real 50×50 sprite footprint and inspecting it, and, once he asked
whether a blocky test render was "what it would actually look like in the
game," by loading the art into a real isolated Phaser instance configured
identically to the real game and screenshotting it — the blockiness was an
artifact of *that diagnostic's* nearest-neighbor upscaling, not of Phaser's
real antialiased rendering). Once he approved a final candidate and asked
"what will it take to get these on the actual site," then explicitly said
**"start with the tween-only version on the burrito"** (the cheap option —
squash-and-stretch animation purely via tweens on one static image, vs. the
much costlier true multi-frame sprite-sheet animation, which needs Scott to
produce several consistent drawn poses) — this is that first slice.

The approved art was cropped to its real alpha-transparent content bbox
(confirmed genuine per-pixel transparency first, not just a white
background, via a direct alpha-channel inspection) and downscaled to a
reasonable shipped-asset size, saved as
`src/games/comidaContraCultura/assets/burrito.png` — the first bundled
static image asset anywhere in this codebase (every other image on the
site is a Firebase Storage URL stored in Firestore, not a Vite-bundled
file) imported the standard Vite way
(`import burritoArtUrl from './assets/burrito.png'`, resolving at build
time to its own hashed URL). `MainScene.js` gained its first-ever
`preload()` method (`this.load.image('burrito', burritoArtUrl)`) —
every other visual in the game is still a plain shape/emoji and loads
nothing. `plantBurrito(slot)` swapped its placeholder rectangle+emoji-label
pair for a real `this.add.sprite(...).setDisplaySize(50, 50)`, stashing its
base scale/x (`baseScaleX`/`baseScaleY`/`baseX`) for the animation to
reference. `fireProjectile(x, lane, sourceSprite)` picked up an optional
3rd parameter — when passed (only the burrito's own fire timer passes it
for now), it calls a new `playFireAnim(sprite)`: a 3-tween
`this.tweens.chain()` (anticipation squash → release punch/stretch →
springy recover via `Back.Out`) — classic squash-and-stretch, achieved
entirely on the one static image with zero extra art frames.

Verified via the standalone Playwright harness (same approach as every
other round — neither the real app, no Firebase credentials here, nor the
Netlify branch-deploy preview, whose visitor-access wall can't be reached
from this sandbox, can be driven directly): confirmed the texture actually
loaded as the real asset (237×256, matching the committed file, not a
missing-texture placeholder); confirmed `plantBurrito`'s planted object is
now a genuine `Sprite` (not the old `Rectangle`) at the correct 50×50
display size with no stray label object; and, forcing a monster to be
"present" on the lane (to isolate the sprite/animation from the
already-verified targeting logic) and firing, sampled the sprite's
scale/x across the real tween-chain timeline in real wall-clock time —
confirmed the full anticipation→punch→recover arc plays out and the
sprite lands back at its exact original scale/position once the chain
finishes. Screenshots confirmed the art renders smoothly and legibly at
real in-game size inside the actual battle scene, matching the earlier
isolated render test. Lint (stash-diff, zero new errors) and `vite build`
both clean — confirmed the new PNG resolves as its own separate hashed
asset (`burrito-CmnKrZO1.png`, 83.01 kB) with no bloat to the main bundle.

Explicitly not built this round: art/animation for anything else (elote,
mine, Molcajete, Mesa, the monster itself all stay plain shapes/emoji for
now — this was deliberately a one-character slice); true frame-by-frame
sprite-sheet animation (still blocked on Scott producing multiple
consistent drawn poses, a much higher art-production cost than one hero
image); any fine-tuning of the squash-and-stretch timing/feel beyond a
first reasonable guess — revisit once Scott's actually seen it play on the
preview.

## Seven new foods + a real lawn, Dec 22, 2026

Everything Scott had logged in the food roster, built in one pass at his
request ("create these newest ideas without me intervening and then we can
test it"). Recharges and chewing time were re-set the same day — see "Matched to
the original" below. Not playtested by Scott yet.

| Food | PvZ plant | Cost | Recharge | What it does |
|---|---|---|---|---|
| Taco Doble (`doubletaco`) | Repeater | 200 | 7.5s | Two beans per volley, 130ms apart |
| Piragua (`piragua`) | Snow Pea | 175 | 7.5s | Colored ice scoop: bean damage, plus half walking/eating speed for 10s (monster turns blue; a re-hit refreshes the timer, never stacks) |
| Salsa Picante (`hotsauce`) | Jalapeño | 125 | 50s | 0.9s fuse, then kills everything in its lane; the spot reopens |
| Nopal (`nopal`) | Spikeweed | 100 | 7.5s | 3 damage per second to anything standing on it; monsters walk over it and never eat it |
| Fajitas (`fajita`) | Torchwood | 175 | 7.5s | Beans passing over it catch fire for double damage (once, no stacking). Ice melts and loses its chill, as in PvZ. No effect on lime juice |
| Limón (`lime`) | Starfruit | 125 | 7.5s | 5 squirts: straight ahead, up, down, two forward diagonals (Starfruit shoots back, not ahead). Holds fire until something is in one of those paths |
| Quesadilla (`quesadilla`) | Chomper | 150 | 7.5s | Swallows one monster whole, then 42s closed, chewing and defenseless |

- **Art**: `placeholderArt.js` (now `art.js`) draws every new food, the bean, the ice, the
  juice and the lawn in code and bakes them into textures. To swap in real
  art, load an image under the same key (`'bean'`, `'piragua'`,
  `'quesadilla-open'`/`'quesadilla-full'`, ...) in `MainScene.js`'s
  `preload()`; the baked version then skips itself. The bean already spins.
  **Scott's own bean art is still to come.**
- **Lawn**: checkerboard mow stripes with grass and flower specks replace the
  flat strips and the 45 outlined "+" boxes. Slots are invisible until a food
  is armed, then every open spot glows faintly in that food's color. The tap
  target is now nearly the whole cell.
- **Adding a food** is one `PLANT_CATALOG` row (`cost`, `rechargeMs`, and
  `plant`, the name of the scene method) plus that method. Recharges live in
  one `this.rechargeUntil[kind]` map.
- **Testing the whole roster**: admins get all 9 arsenal boxes unlocked
  (`fetchLoadout`). Students still have 5, and the default loadout is
  unchanged, so nobody gets the new foods without picking them.
- **Fixed along the way**: (1) two monsters eating the same plant — the
  second kept chewing on nothing, then "destroyed" it again and stacked a
  duplicate slot; `destroyPlant()` now frees every monster eating it. (2) A
  shooter fired forever at a monster already behind it; it now needs one
  ahead. (3) One projectile could hit two bunched-up monsters at once.

Verified by bundling the real scene and driving it in a headless browser:
each mechanic above, the older mine/Molcajete, win, loss and restart. Not
verified: the Firestore-backed loadout (stubbed in the test) and whether a
full run is balanced with the new foods.

## Matched to the original's values, Dec 22, 2026

Scott, after sending the PvZ wiki's plant list: "Change to meet values."
Monsters already walk at the original's ~5s per square, so times are used
as they are, unscaled. Damage already matched (10 beans per basic monster).

| Value | Was | Now |
|---|---|---|
| Elote cost | 75 | 50 |
| Elote income | every 9s | first at 7s, then every 24.25s |
| Abuela's toss | every 7s | every 10s |
| All shooters' firing interval | 0.8s | 1.425s |
| Recharge: Elote | none | 7.5s |
| Recharge: Burrito and the other fast foods | 7s | 7.5s |
| Recharge: Mesa | none | 30s |
| Recharge: Chile Explosivo | 7s | 30s |
| Recharge: Molcajete | 25s | 30s |
| Recharge: Salsa Picante | 42s | 50s |
| Chile Explosivo arming | 3.5s | 15s (sources say 14 or 15) |
| Quesadilla chewing | 35s | 42s |
| Eating an ordinary plant | ~1.4s | ~3s |
| Mesa durability | 10x a plant | 13.3x (4000 vs. 300) |

Source: the PvZ wiki's plant table, pasted in full by Scott. Every cost,
recharge tier, firing rate, damage and durability above was checked against
it and matches. The table doesn't cover the first peso at 7s, Abuela's 10s
toss, how fast a plant gets eaten, or the exact seconds behind Fast / Slow /
Very slow; those come from search excerpts of the same wikis. How long the
Piragua's chill lasts (10s) is still from memory. Not copied: the small
splash a fire pea does.

**Pacing slowed to fit, same day.** `LEVEL_SCHEDULE` was tuned by Scott for
the old, richer economy, and the new values made it too hard. With his OK,
the waits between monsters are now 1.5x longer: opening 10s -> 15s, build-up
and middle stretch 5s -> 7.5s, Oleada Final 2.7s -> 4.05s. The 20s opening
pause and Oleada 1's 200ms cluster are unchanged. A simple bot (burrito,
elote, mine, Molcajete only) played full matches:

| Version | Bot wins |
|---|---|
| Old values | 10 of 10, with 325-1025 pesos unspent |
| New values, current pacing | 0 of 16 |
| New values, waits x1.5 (shipped) | 17 of 20 |
| New values, x2 / x2.5 / x3 | 4 of 4 each |

At x1.5 a match takes about 5 minutes. Planting 5 elotes early won 11 of 12
and ended with 200-350 pesos; planting only 3 won 6 of 8 with almost nothing
left. Not playtested by Scott yet.

## Emoji replaced with real graphics, Dec 22, 2026

Scott: "Can you turn the emoji into sweet graphics." Every emoji and colored
square in the game is now a cartoon drawing in the burrito's style (thick dark
outline, big angry eyes): all 11 other foods, Abuela, the peso coin, the lock
on closed arsenal boxes, the Salsa Picante's flames and the Molcajete's smash.
The seven newer foods' rough code-drawn art was redrawn to match. The Chile
Explosivo sleeps under its dirt until it's armed, then pops up awake. The
arsenal boxes and picker show the same art as the lawn.

They are SVG files in `src/games/comidaContraCultura/assets/`, one per
drawing. `art.js` loads everything in that folder by filename, so Scott's own
art replaces one by dropping in e.g. `piragua.png` and deleting `piragua.svg`.
The burrito keeps his art, and now shrinks smoothly instead of looking jagged.

Still plain shapes: the bean, ice and juice (the monsters were too, until the
next entry).

## Abuela's house + drawn monsters, Dec 22, 2026

Scott, with a PvZ lawn screenshot: "I also want the side (where abuela is) to
just be the house where abuela is tossing the pesos. And yes draws the
enemies."

- **The house** fills the whole left side (`house.svg`, 118x600): tile roof,
  papel picado, bougainvillea, a "Casa de Abuela" sign, blue door, talavera
  tiles, a cactus, and her chanclas on the step. Abuela stands in the big
  window; every 10s she raises her arm (`abuela-toss.svg`) and the coin leaves
  her hand. Room came from narrowing the arsenal strip from 170 to 100px, so
  the lawn, distances and loss line didn't move.
- **El Chupacabras**: gray, red eyes, fangs, red spines. **El Cucuy**: purple
  fur, yellow eyes, horns. Each has three drawings at the same health steps the
  circles used: healthy, hurt (one arm gone, bandaged, wincing), nearly beaten
  (both arms gone; El Cucuy loses half a horn). The arm drops to the grass.
  This is Scott's original "their arm falls off, then the other".
- They waddle while walking, chomp while eating, and turn blue when chilled.

Health, speed, hit area and timing are unchanged.

## Patio, gates and a true 9x5 lawn (Dec 22, 2026)

Scott asked for the PvZ-style surroundings, "mexicany... like the gate outside
the patio near the street", and "I should only have a 9x5 grid".

- The lawn is drawn as exactly 9 columns by 5 rows. It used to be drawn 12
  columns wide, although only 9 could ever be planted.
- `assets/yard.svg` (752x600, drawn behind the lawn) is everything around it:
  a pink patio wall with a talavera band and an arched wrought-iron gate along
  the top, with a village, volcanoes and papel picado behind it; on the right,
  a pillar at each row line with an iron gate standing open in every row, then
  the stone sidewalk, a tiled curb and a cobblestone street. Monsters come in
  through the gates.
- The score, wave and pesos now sit on a dark panel so they read over the art.
- Abuela's coins land only on the 9 columns, and the Salsa Picante's flames
  stop at the lawn's edge (it still hurts the whole row, as before).
- Spawning, speed, targeting and the loss line are unchanged.

## Four new monsters (Dec 23, 2026)

| Monster | What it does |
|---|---|
| **El Sombrerón** | His hat takes 55 damage (about 18 beans, PvZ's cone) before he does; it tears at half, then flies off |
| **El Cadejo** (black) | Twice as fast, ordinary HP |
| **El Silbón** | Scott's rule: ordinary for the first 3 columns, 2x as tough for the next 3, 3x for the last 3. He reddens and shows "¡x2!" / "¡x3!". His whistle notes shrink as he gets closer, as in the legend |
| **La Llorona** | From 3s after entering, then every 9s, her cry stops the shooters in her row for 3s (they turn blue). Elotes, traps and other rows carry on |

- El Silbón's 2x and 3x are measured against his ordinary HP, not multiplied
  together (that would be 6x). One table, `SILBON_THIRDS`.
- One-hit foods (Molcajete, Quesadilla, Salsa, Chile) still beat all of them.
- Each stage of the level now has an exact lineup in shuffled order instead of
  random rolls, so every game has the same difficulty and shows every monster:
  3 Sombrerones, 3 Cadejos, 2 Silbones and 2 Lloronas among the 43.
- **Balance**: the same test player won 29/32 on the old level, 7/16 with a
  first, heavier mix, and 47/56 as shipped. Besides fewer special monsters,
  that took longer waits: 7.5s to 9s in the two calm stretches and 4.05s to
  4.7s in the final wave. A match is about 30 seconds longer.
- The losing screen names whichever monster got in.

## Lime fix (Dec 23, 2026)

Scott reported the lime's sprays didn't work. It copied Starfruit exactly, which
never shoots straight ahead, so it ignored a monster walking right at it. The
five squirts are now straight ahead, up, down and two forward diagonals (the
backward one is gone), and the drops are 1.5x bigger.

## Eleven levels and five more monsters (Dec 23, 2026)

Scott's ask: each level won brings in one new, harder monster. Level N uses the
first N of `MONSTER_ORDER`:

1. Chupacabras, 2. Cucuy, 3. Sombrerón, 4. Cegua, 5. Cadejo, 6. Llorona,
7. Patasola, 8. Duende, 9. Silbón, 10. Ciguapa, 11. Carreta sin Bueyes

- `buildSchedule(level)` fills the same five stages (43 monsters) every time. The
  new monster comes alone in stage 2, then mixes with earlier ones. The lineup is
  fixed per level, only its order is shuffled.
- Each level also shortens the waits by 2.5% (`PACE_PER_LEVEL`), except the
  opening. Without that, all 11 levels were about equally hard for the test
  player. With it: level 1 14/14, level 4 11/14, level 6 13/14, level 8 9/14,
  level 9 10/14, level 10 3/14, level 11 6/14. That player only uses the burrito,
  elote, mine and molcajete.
- The start screen shows the level's new monster with a one-line hint, and arrows
  to replay earlier levels. Winning previews the next monster. Losing retries the
  same level.
- Progress is `users/{uid}.comidaCulturaLevel`, the highest level reached, written
  only when the highest one is beaten. Admins can pick any level.

| New monster | What it does |
|---|---|
| **La Cegua** | Looks human until she loses a third of her health; then the horse skull shows and she goes twice as fast |
| **La Patasola** | Hops over foods without eating them, resting 1.2s after each hop. Only a Mesa stops her |
| **El Duende** | A bullseye marks a food for 3s, he drops on it, holds on 4s, then flies off with it. Two beans beat him, so one shooter in the row saves the food |
| **La Ciguapa** | Tunnels under the row where nothing can hit her, comes up by the house and eats her way back out. She never enters the house; if nobody beats her she leaves |
| **La Carreta sin Bueyes** | Slow, very tough, crushes any food (even a Mesa) without stopping. A Nopal stops her, and both are lost |

- Shooters now face the nearest monster in their row, so they turn around for a
  Patasola who hopped past or a Ciguapa. The original doesn't do this; it keeps
  these two fair for beginners.
- Every food has a short `tip`, shown in the arsenal picker and at the top of the
  screen while it's armed, because Scott mixed up the Fajitas and the Salsa.

## One food and a few rows at a time — Dec 23, 2026

Scott's ask: level 1-1 is one row with only the Burrito, 1-2 adds the Elote, 1-3
the Salsa Picante, and so on; past nine foods the player picks an arsenal
beforehand. This replaced a same-day version with four starter foods.

| Level | Rows | Monsters | New food | New monster |
|---|---|---|---|---|
| 1-1 | 1 | 10 | Burrito | El Chupacabras |
| 1-2 | 3 | 18 | Elote | El Cucuy |
| 1-3 | 3 | 28 | Salsa Picante | El Sombrerón |
| 1-4 | 5 | 35 | Mesa | La Cegua |
| 1-5 | 5 | 40 | Chile Explosivo | El Cadejo |
| 1-6 | 5 | 43 | Piragua | La Llorona |
| 1-7 | 5 | 43 | Quesadilla | La Patasola |
| 1-8 | 5 | 43 | Taco Doble | El Duende |
| 1-9 | 5 | 43 | Molcajete | El Silbón |
| 1-10 | 5 | 43 | Limón | La Ciguapa |
| 1-11 | 5 | 43 | Nopal | La Carreta |

Beating 1-11 earns the Fajitas and opens every food on every level.

- Scott chose the first three foods and the single row. The food order after
  that, the three-row step on 1-2 and 1-3, and the shorter early levels follow
  the original game and were not his call, so they are free to change.
- Rows not in play are bare soil: nothing can be planted and no monster comes.
  Abuela's coins can still land there.
- Foods go by the level being PLAYED (`PLANT_CATALOG` order), so replaying 1-1,
  or opening it as a teacher, really is just the Burrito.
- On 1-1 to 1-9 the arsenal fills itself and can't be edited. From 1-10 the
  player picks nine, and that pick is saved.
- `users.comidaCulturaLevel` reaches 12 once everything is beaten.
- Test bot wins, using only Burrito, Elote, Salsa, Mesa, Chile and Molcajete:
  1-1 to 1-7, 28 of 29; 1-8, 20/24; 1-9, 73/90; 1-10, 34/58; 1-11, 34/58.

Scott also sent the original's damage table (in peas). Ours already matches it,
with a bean = 1: lit bean 2, Piragua 1 plus half speed (plain water after the
Fajitas), Limón 1 per squirt. The one difference: the original's fire peas also
splash onto neighbors, and ours don't.

## Worlds of three steps, and two keys per food — Jan 1, 2027

Scott's ask, replacing the eleven levels and the food-per-level order above: 1-1, 1-2
and 1-3 have only the Chupacabras, more each step; then each world brings one harder
monster along with him. A food needs **two keys**: a world beaten and a number of
ranking points. Levels already beaten can be replayed for fun. The game teaches no
Spanish; it's an incentive to keep learning it. All of it is in `levels.js`.

- The game opens at **10,000 points** in Spanish 2 and **8,000** in Spanish 4, and the food
  scale starts there.
- **A world opens with the food of the one before**, both keys: whoever is short of points
  waits, and can replay (`furthestLevel`).
- 1-1 has one row, 1-2 and 1-3 three, and all five from 2-1 on. 2-1 is the
  Chupacabras alone again, because the five rows are what's new; the Cucuy comes in 2-2.
- A third step brings back the last two monsters, and 11-3 brings back all of them.

| Food | Key 1 | Key 2, Spanish 2 | Key 2, Spanish 4 |
|---|---|---|---|
| Burrito, Elote | — | — | — |
| Chile Explosivo | World 1 | 12,000 | 9,500 |
| Mesa | World 2 | 14,000 | 11,000 |
| Salsa Picante | World 3 | 16,000 | 12,500 |
| Piragua | World 4 | 18,000 | 14,000 |
| Nopal | World 5 | 20,000 | 15,500 |
| Quesadilla | World 6 | 22,000 | 17,000 |
| Taco Doble | World 7 | 24,000 | 18,500 |
| Molcajete | World 8 | 26,000 | 20,000 |
| Limón | World 9 | 28,000 | 21,500 |
| Fajitas | World 10 | 30,000 | 23,000 |

- Scott chose the steps, the points to open it, the two keys, the rows and the waiting. The Chile going
  first, the smaller Spanish 4 steps and how many monsters come are free to change.
- Test bot (uses 7 of the 12 foods) with what each world gives: about 9 wins in 10 in worlds
  1 to 3, 8 or 9 in 10 in 5 to 9, and 6 or 7 in 10 in 10 and 11, hardest at 10-2, 11-2 and
  11-3 (half). Five rows with only two foods won about half in world 3: that's why the
  Chile comes before them. The Cegua, the Ciguapa and the Carreta come in smaller numbers
  (`FEWER`): eight Ciguapas were never beaten.

## Future food roster — PvZ reskin ideas, logged as Scott gives them

Add to this list as he thinks of them; not built until picked up for a round.

- **Bean art**: Scott is getting custom art made to replace the code-drawn
  bean (see "Art" above for how to drop it in).
- **Painted lawn background**: the drawn lawn is a stand-in; Scott expects an
  eventual real background image (load it under the key `'lawn'`, 800x500).

## Future monster roster

Everything on the original list is built. **No white Cadejo** (Scott's call), so
no lawn-mower rescue either. A new monster would also mean a 12th world.

## Later

- Sprite sheets for true frame-by-frame animation (once more consistent
  multi-pose art exists) — the tween-only squash-and-stretch approach
  above is the cheap stopgap for now, not a replacement for this.
- Keep dish/level settings adjustable (Firestore or settings).
