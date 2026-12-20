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

## Later

- Sprite sheets for animation.
- Keep dish/level settings adjustable (Firestore or settings).
