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
- A 💰 Pesos counter in the HUD.
- Abuela (a static label fixture for now, no art/animation) tosses a
  peso coin onto the field periodically; tap it to collect before it
  despawns, same "ignore it and lose it" pressure as PvZ's sun. Her coin
  falls (she's tossing it in from above).
- **The economy generator is the elote (corn), not a piggy bank** —
  Scott's correction: corn is a big enough part of the economy that it
  made sense as the sunflower-equivalent, not an alcancía. The elote is
  a static always-present fixture this round, not yet something
  bought/placed — it grows its own peso on its own timer, independent of
  Abuela's. Its coin **rises** (it grows up out of the plant) rather than
  falling, mirroring a PvZ sunflower's sun popping upward.
- Pesos just accumulate; there's nothing to spend them on yet.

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

## Later

- Sprite sheets for animation.
- Keep dish/level settings adjustable (Firestore or settings).
