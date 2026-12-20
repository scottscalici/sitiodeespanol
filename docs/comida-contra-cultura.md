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
Five fixed empty slots (outlined squares with a "+") sit along the same
single lane, past the original free taco and elote. Tapping an empty
slot opens a small two-button menu above it — "🌮 $50" to plant a taco,
"🌽 $75" to plant an elote — either deducts the cost and replaces the
slot with a real, independent copy of that food (its own fire timer if
a taco, its own rising-peso timer if an elote, at that slot's own
position), or, if you don't have enough pesos, flashes a brief "¡No
alcanza!" message and leaves the slot empty to try again later. Costs
are a first guess, not tuned with Scott — revisit once there's a feel
for how fast pesos actually accumulate in a real play session.

**Deliberately NOT built this round**: any new food beyond the two that
already existed (so a "shop" selling only taco/elote variety isn't very
interesting yet — a real roster of foods is still open), the "pick
which foods to bring into battle" pre-battle screen (still moot without
more foods to choose from), per-slot cost scaling (every taco costs the
same $50 regardless of how many you've already planted), and any limit
on how many of each you can place (right now all 5 slots could become
tacos, or all elotes, or any mix). See CLAUDE.md's "Comida contra
Cultura" bullet for the exact constants/mechanics as built
(`SLOT_XS`, `TACO_COST`, `ELOTE_COST`, `PESO_VALUE`,
`ABUELA_DROP_INTERVAL_MS`, `ELOTE_GROW_INTERVAL_MS`, etc., all in
`MainScene.js`).

## Later

- Sprite sheets for animation.
- Keep dish/level settings adjustable (Firestore or settings).
