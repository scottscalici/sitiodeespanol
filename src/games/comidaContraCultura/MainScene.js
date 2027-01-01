import Phaser from 'phaser';
import { fetchLoadout, saveLoadout, saveLevel, spendChancla, TOTAL_LOADOUT_SLOTS } from '../../utils/comidaCulturaLoadout';
import { lastSeen, saveSeen } from '../../utils/lastSeen';
import { preloadArt, createTextures } from './art';
import {
  buildSchedule, FOODS, foodKeys, foodOfWorld, furthestLevel, isNewAt, lanesFor, LEVEL_COUNT, levelAt, levelName, missingKeys, starOf, stepOf, STEPS, worldOf,
} from './levels';

// Comida con Cultura (first called Comida contra Cultura) — first-step mechanics prototype (see
// docs/comida-contra-cultura.md). All the art is image files in ./assets
// (see art.js).
//
// Multi-lane, Dec 21, 2026 — Scott, after a playtest, reasoned through why
// the pacing felt harder than intended even after several retunes: "in the
// other game, you have to actually worry about 5 rows. It's harder to fill
// up your rows and protect each row" — a single lane funnels every
// monster the schedule spawns into one track, where PvZ's 5 lanes spread
// that same pressure out. Confirmed via AskUserQuestion: 5 lanes (matching
// the original), built as one full pass rather than incrementally.
//
// The existing 9-position-per-lane grid (SLOT_XS below) already matches
// PvZ's 9-column layout, so lanes are just that same x-grid repeated at
// 5 different y's — `LANE_YS[lane]` replaces the old single `LANE_Y`
// everywhere a y-position was hardcoded. A monster is assigned ONE lane at
// spawn (`monster.lane`, fixed for its whole life — monsters never change
// lanes) and only ever interacts with plants/traps/projectiles tagged with
// that SAME lane (see update()'s plant/trap filter and triggerMine()'s
// splash check, both of which gained a `.lane ===` match this round).
// Projectile-vs-monster hits need no explicit lane check at all — Arcade
// Physics overlap only fires when two bodies' bounding boxes actually
// touch, and lanes are 100px apart vertically (monster radius 26,
// projectile radius 7), so a lane-0 projectile physically cannot reach a
// lane-3 monster regardless of x. The loss condition (`MONSTER_REACH_X`)
// stayed a pure x-threshold, unchanged — a monster reaching it in ANY
// lane still ends the run, matching "a zombie reaching your house on any
// row" in the original.
export const LANE_COUNT = 5;
const LANE_AREA_TOP = 140;
const LANE_SPACING_Y = 100;
export const LANE_YS = Array.from({ length: LANE_COUNT }, (_, i) => LANE_AREA_TOP + i * LANE_SPACING_Y);
const MIDDLE_LANE = Math.floor(LANE_COUNT / 2); // default lane for anything not tied to a specific planted slot (Abuela's own label, a peso with no lane given)
// Plant Loadout sidebar, Dec 21, 2026 — Scott's ask: "a screen that has
// 9 boxes... to fill in with plant options that we can use during the
// game... even as we build up [to], say, 50 different options, we're
// still [only] able to play 9 at a time," confirmed via AskUserQuestion
// as "an always-visible left sidebar" (over a one-time pre-battle
// screen), so a student can review/swap their loadout at any point —
// before the battle, mid-battle, or on the game-over screen. Every x
// position in this file that used to assume the game field started at
// the canvas's own left edge (x=0) is now offset by this constant
// instead — the field itself is UNCHANGED (same 800px width, same
// relative layout), just shifted right to make room. See
// createLoadoutSidebar()/renderLoadoutSidebar() below for the actual
// boxes, and src/utils/comidaCulturaLoadout.js for how the chosen
// picked loadout persists to the student's own account
// (Scott's choice over browser-local storage, since he wants this to
// follow a student across devices).
const SIDEBAR_WIDTH = 100;
// Where the 800px-wide field starts; every field position is measured from
// here. Abuela's house fills the gap after the sidebar and overlaps the
// field's first 47px (house.svg is exactly HOUSE_WIDTH wide).
const FIELD_X = 170;
export const GAME_WIDTH = FIELD_X + 800;
const HOUSE_WIDTH = 118;
// The x position of the leftmost lane slot — right in front of Abuela's
// house. This used to also be where a free, permanent taco fixture
// stood; since Dec 2026 (see "Planting" below) every slot, including
// this one, starts empty and has to be planted like any other.
export const LANE_START_X = FIELD_X + 80;
// Timings, costs and durability match the original Plants vs. Zombies, Dec 22
// (Scott's call, after "too easy"). They're used unscaled because monsters
// already walk at the original's ~5s per square. Sources, and which values
// are unconfirmed: docs/comida-contra-cultura.md, "Matched to the original".
const FAST_RECHARGE_MS = 7500;
const SLOW_RECHARGE_MS = 30000;
const VERY_SLOW_RECHARGE_MS = 50000;

const FIRE_INTERVAL_MS = 1425;
const PROJECTILE_SPEED = 420;
// Renamed/retuned, Dec 21 — Scott's own framing: the basic weapon is now
// a burrito, and it throws a bean (a weak but cheap starting projectile,
// not the stronger food types planned later). His own spec: "5 hits with
// the bean equals a half circle now is remaining, and then 5 more cleans
// it up" — i.e. 10 hits to kill a base-wave monster. BASE_MONSTER_HP is
// 30, so 30/10 = 3 damage per bean lands exactly on that: hits 1-3 stay a
// full circle, hits 4-6 read as a half circle (so "after 5 hits" is
// genuinely mid-half-circle, matching his wording), hits 7-9 are a
// sliver, and the 10th hit kills — the existing thirds-based
// MONSTER_DAMAGE_STAGES above needed no changes to land this. Since this
// is a flat damage number rather than a fraction of the monster's own
// (wave-scaling) maxHp, the burrito only stays a true "10-hit kill" at
// wave 1 — it gets proportionally weaker at higher waves as monster HP
// scales up, same as every other weapon here; that's intentional (a
// cheap starting weapon that needs backup later), not a bug.
const PROJECTILE_DAMAGE = 3;

// Level pacing + win condition, Dec 2026 — replaces the earlier
// endless-escalation + flat-kill-count design entirely, per Scott's own
// PvZ-style framing: "it's supposed to be hard to get started... very
// slow start... keeps building... you start getting like 2 at a time,
// then 3... the wave comes... maybe 15 at a time... typically 2 waves,
// in the middle and at the end... in between it's just a steady
// stream... once the field is cleared, you pass the level." This is now
// a finite, SCRIPTED level, not a survive-forever mode: a fixed sequence
// of stages, each spawning a fixed count of monsters, ending in a big
// "flag" wave whose clearing wins the level.
//
// Each stage is `{ kind: 'steady'|'build', count, ...interval, label?,
// final? }`. `'steady'` spawns its `count` monsters at one constant
// `intervalMs` apart — used for the slow start, the "in between it's
// just a steady stream" stretch, AND the two big waves themselves (a
// wave is just a 'steady' stage with a short interval and a bigger
// count). `'build'` linearly ramps the interval from `startIntervalMs`
// down to `endIntervalMs` across its own `count` — used once, for "it
// keeps building" toward the first big wave; Scott's own wording implies
// only ONE ramp-up period (the stretch between the two waves is
// "steady," not a second ramp). `label` (shown as a banner, see
// showWaveBanner()) and bumping the player-facing wave number only ever
// happen on the two labeled ("flag") stages. `final: true` marks the
// level's last stage — see checkLevelCleared(): the level is won once
// every stage's monsters have been spawned AND the battlefield is
// actually empty, i.e. the field is cleared after that final wave, not
// a moment before. Counts/intervals below are a first guess, not tuned
// with Scott — same "hardcoded until the shape settles" posture as
// every other economy/difficulty constant on this page; there's no
// admin UI for this yet (see docs/comida-contra-cultura.md for why).
//
// Tuned, Dec 20: Scott's first playtest reported "the first wave... it
// seemed like they all spawned almost instantly" — he figured this might
// read fine once there are multiple lanes to spread a wave's monsters
// across, but with today's single lane it doesn't. Root cause: a wave's
// `intervalMs` was short enough that successive monsters spawned closer
// together (in pixels) than one monster's own diameter, given how slowly
// they actually walk — e.g. the original Oleada 1 (350ms at the ~63px/s
// a monster walks by then) left only ~22px between spawns against a
// 52px-wide monster, so they visibly stacked on top of each other right
// at the spawn point instead of reading as a readable stream. Verified
// via a Playwright harness sampling live monster x-positions mid-wave:
// the first fix pass (a straight doubling, 350→700/280→560) still landed
// under one monster-diameter apart (~44px), so both intervals were
// pushed further — Oleada 1: 350→850ms (~53px apart, just over one
// diameter), Oleada Final: 280→650ms (~46px apart) — close enough behind
// Oleada 1 to still read as the tighter, more intense of the two, but
// with real daylight between each monster instead of a solid clump.
// Revisit this once multiple lanes actually exist, per Scott's own
// "might be okay with multiple rows" read on the original pacing.
//
// Re-tuned again, Dec 21: Scott's next ask — "the speed of the game be
// more similar to the original - about 5 seconds per slot/plant" —
// slowed the monster's baseline walking speed way down (see
// BASE_MONSTER_SPEED below, ~4x slower than before). Since this stage's
// own spacing above was deliberately computed FROM the old, much faster
// monster speed (gap in pixels = intervalMs × speed), leaving these
// intervals unchanged at the new, slower speed would have shrunk that
// gap back down to a near-total overlap for a much LONGER stretch (two
// monsters moving at the same slower speed stay the same distance apart
// forever, so a too-small gap no longer "resolves itself" quickly the
// way it used to) — reintroducing the exact clumping bug just fixed
// above, only worse. Both labeled-wave intervals were recomputed to hit
// the SAME approved pixel gaps (~54px for Oleada 1, ~46px for Oleada
// Final) against the new, slower per-wave speeds: Oleada 1 850→3600ms,
// Oleada Final 650→2700ms.
//
// Fixed landmine, Dec 21, same conversation: the claim right above this
// paragraph — that the slow-start/build-up/steady-stretch stages were
// "unaffected by the speed change" since they're about real time, not a
// pixel gap — was wrong. `intervalMs × speed` is what determines the gap
// for EVERY 'steady'/'build' stage, labeled or not; it only happened to
// go unnoticed here because nobody had actually played through the
// opening yet. At the new 13px/s baseline, the slow start's old 3200ms
// interval produced a gap of just ~42px — LESS than one monster's own
// 52px diameter — so the very next monster spawned before the previous
// one had even cleared itself, stacking from the first wave onward
// instead of trickling in. The 'build' stage was worse (its interval
// ramps down to 1200ms, a gap of just ~16px by the end), and the steady
// stretch between the two labeled waves (1600ms at wave 2's 15px/s) also
// landed under one diameter (~24px). Scott's report: "the pacing in the
// beginning should be slower to give us time to build up our defense.
// It's coming out right away. There's not even a space in between each
// chupacabras" — exactly this. Fixed by recomputing all three the same
// way the two labeled waves already were, but aiming for a visibly
// GENEROUS gap rather than just "not overlapping," since the whole point
// of these three stretches (per Scott's own original framing above —
// "hard to get started... very slow start... keeps building... in
// between it's just a steady stream") is giving the player real time to
// earn pesos and plant, not just avoiding a literal pixel overlap:
// - Slow start (wave 1, 13px/s): 3200→10000ms, a ~130px gap (~2.5
//   diameters) — a genuinely sparse trickle to open the level.
// - Build-up (wave 1, 13px/s throughout — the wave bump only happens
//   once Oleada 1's own stage begins): 3000/1200→8500/4600ms, ramping the
//   gap from ~110px down to ~60px — still tightening toward the wave's
//   own tension, but never dropping below one diameter the way the old
//   1200ms end-point did.
// - Steady stretch after Oleada 1 (wave 2, 15px/s): 1600→5000ms, a ~75px
//   gap — a relaxed, readable stream, distinctly looser than either big
//   wave but tighter than the opening trickle.
// Verified via Playwright: sampled live monster x-positions during each
// of these three stretches and confirmed every successive pair is at
// least one monster diameter apart (never overlapping), with the slow
// start/build-up/steady-stretch gaps landing at their intended ~130px/
// ~110→60px/~75px targets. Lint and vite build both clean.
//
// Tuned down, Dec 21, same conversation, after a real playtest: Scott's
// report — "it takes 20 seconds before a single zombie shows up... the
// next one showed up probably 30 seconds later, and then another one 30
// seconds later... starts off really slow." The fix just above swung
// deliberately generous to kill the clumping bug it was fixing, but
// hadn't actually been played through yet — once played, a ~130px gap at
// 13px/s (a monster every 10s) read as too sparse/idle, not "has room to
// plant," same overcorrection risk the comment above the 3200ms version
// already had, just in the other direction this time. Cut the two
// untimed/real-time stages roughly in half, re-landing just above the
// one-diameter (52px) floor instead of ~2.5 diameters over it — enough to
// keep genuine, visible daylight between monsters (the bug this whole
// fix exists for) without the multi-second dead air between them: slow
// start 10000→5000ms (~65px gap, 5 monsters in ~25s instead of ~50s),
// build-up 8500/4600→6000/4150ms (~78px ramping to ~54px — its own end
// now lands almost exactly on Oleada 1's own ~54px gap, a smoother
// hand-off into the wave instead of overshooting well past it).
// Oleada 1/the post-Oleada-1 steady stretch/Oleada Final are UNCHANGED —
// Scott's report was specifically about the opening, not these three.
//
// Re-spec'd again, Dec 21, same conversation — a follow-up playtest
// report of the fix just above ("18 zombies in 3:20... 3 minutes between
// waves") turned out not to match the actual schedule at all (see
// docs/comida-contra-cultura.md's own note on this — verified against
// the live engine, the real numbers were 13 monsters by ~66s and a ~50s
// gap, not what was reported), so rather than guess at another round of
// numbers from imprecise verbal timing, Scott gave an exact spec this
// time: "slow down the opening section some more - maybe 20 seconds
// before they start to spawn - then one every 10 seconds? until after
// maybe 5 chupacabras, then every 5 seconds, first wave has 5 right away
// (just while there is only one row)". Read literally:
// - A genuine upfront PAUSE (20s, nothing spawns at all) before the very
//   first monster — new `initialDelayMs` field on a stage, used only for
//   that stage's own first spawn (see scheduleNextSpawn()'s own comment
//   for why this needed a small code change, not just new numbers).
// - Then 5 monsters, 10s apart (the "slow start").
// - Then a "build-up" stage simplified from the old ramp into a flat 5s
//   interval — Scott gave no count for this stretch, so 8 is carried
//   over from the old build-up's own count as a reasonable guess, same
//   "hardcoded until it settles" posture as every other number here.
// - Oleada 1 itself is now explicitly "5 right away" — a real, deliberate
//   CLUSTER rather than a spread-out wave (the opposite of every earlier
//   anti-clumping fix on this page), confirmed acceptable specifically
//   "while there is only one row" — a future multi-lane layout would
//   presumably spread a wave's monsters one per lane instead of stacking
//   them in one. Count dropped from 10 to 5 to match "5 right away"
//   literally. 200ms between each (not literally 0ms) so they're 5
//   distinct spawns rather than one single monster hit 5x as hard — at
//   wave-1's 13px/s they land only ~2-3px apart, which DOES overlap
//   visually for their whole walk down the lane (same speed → the gap
//   at spawn never changes) — that overlap is the intended effect this
//   time, not a bug.
// The post-Oleada-1 steady stretch and Oleada Final are UNCHANGED again —
// Scott's spec only covered the opening through the first wave.
//
// Stretched x1.5, Dec 22 (Scott's OK), to fit the slower economy that came
// with the original game's values. The 20s opening pause and Oleada 1's
// deliberate cluster are unchanged.
//
// The stages themselves, and who comes in each level, are in levels.js.

// Monster difficulty still scales with `this.wave` (unchanged formulas
// below) — but `this.wave` now only ticks up twice, right as each of the
// two LABELED stages above begins (see scheduleNextSpawn()), instead of
// on a repeating clock. Three difficulty tiers total: baseline through
// the slow start/build-up, a step up for the first big wave (and the
// steady stretch after it), a final step up for the last big wave.
const BASE_MONSTER_HP = 30;
const HP_INCREMENT_PER_WAVE = 15;
const MAX_MONSTER_HP = 150;
// Re-tuned, Dec 21 — Scott's ask: "the speed of the game be more similar
// to the original - about 5 seconds per slot/plant." A slot is
// LANE_SPACING (65px) apart, so the baseline speed below is exactly
// 65 / 5s = 13px/s — a monster crosses one lane position every 5
// seconds at wave 1, before either labeled wave has sped things up.
// SPEED_INCREMENT_PER_WAVE/MAX_MONSTER_SPEED keep the same relative
// escalation shape the old 55/8/140 trio had (~15% faster per wave tier,
// capped at roughly 2.5x the baseline) — just scaled down to the new,
// much slower baseline. See STAGES' own Dec 21 comment above
// for why the two labeled waves' spawn intervals also had to change
// alongside this.
const BASE_MONSTER_SPEED = 13;
const SPEED_INCREMENT_PER_WAVE = 2;
const MAX_MONSTER_SPEED = 33;

// Currency economy — "Pesos" is this game's version of Plants vs.
// Zombies' sun. Two sources this round: Abuela tosses one in
// periodically, and the elote (corn — Scott's call: corn is a big enough
// part of the economy that it made sense as the sunflower-equivalent
// generator, not a piggy bank) grows its own on its own timer. The two
// sources animate differently on purpose: Abuela's peso falls (she's
// tossing it in), the elote's peso rises (it grows up out of the plant,
// same as a PvZ sunflower's sun popping upward before it's collected) —
// see spawnPeso()'s `rising` option. A peso isn't collected
// automatically; it has to be tapped before its lifetime runs out, same
// as PvZ's sun despawning if ignored.
// Abuela throws FROM her own house (the far left, the same side as the
// burrito/elote she's defending), not from one fixed spot above the lane —
// Scott's own framing, Dec 2026: "we are protecting her house... Abuela
// [should be] flinging them from the far left side of the game board,
// and they might land...all over...the main part of the game board,"
// same unpredictable landing spot PvZ's falling sun has. spawnPeso()'s
// `from` option lets a coin travel horizontally (in from
// ABUELA_HAND) as well as vertically, landing at a random x each
// time — the elote's own rising coin has no `from`
// (no horizontal travel at all), so only Abuela's throw uses this.
// Re-tuned, Dec 21, same conversation — Scott's own framing at the time:
// "our currency in the game is 50 suns and 50 every sunflower produces
// each time. I'm running on the same economy [i.e. the same plant/trap
// costs], but with reduced income because I'm only doing 10 per peso
// for toss and from elote as well. So we either need to make things
// cheaper or up the value of the pesos." The 4 plant/trap costs
// (BURRITO_COST/ELOTE_COST/MINE_COST/SMASHER_COST) were effectively
// priced against a ~50-per-collection economy already — raising
// PESO_VALUE 10→50 to match, rather than lowering every cost
// separately, was the smaller, single-constant fix for the same result.
// STARTING_PESOS scaled by the same 5x at the time, then walked back to
// a flat 50 on its own (see that constant's own note) — a separate,
// deliberate choice, untouched by the correction below.
//
// Corrected, later the same day, after a real playtest surfaced "I can't
// find that sweet spot... too easy": "I think it is the fact that I
// said it was 50 every sun. It's actually 25." Real PvZ's Sunflower
// costs 50 sun to PLANT but only produces 25 sun per drop — Scott's
// original framing conflated the planting cost with the production
// value. PESO_VALUE reverts 50→25 to match the real ratio he actually
// meant; the 4 costs above are untouched, so this alone roughly doubles
// how many real peso collections each plant now takes to afford — the
// same direction as the burrito's new recharge, both aimed at the
// same "too easy, too fast" report.
const PESO_VALUE = 25;
const PESO_LIFETIME_MS = 6000;
const ABUELA_DROP_INTERVAL_MS = 10000;
const ELOTE_FIRST_PESO_MS = 7000; // the first peso comes quickly, then it settles into the slow rhythm below
const ELOTE_GROW_INTERVAL_MS = 24250;
const ABUELA_X = SIDEBAR_WIDTH + 45; // centered in the house's big window
const ABUELA_Y = 316;
const ABUELA_HAND = { x: ABUELA_X + 28, y: ABUELA_Y - 16 }; // where the coin leaves her hand in abuela-toss.svg
const ABUELA_TOSS_LANDING_MIN_X = FIELD_X + 170;
const ABUELA_TOSS_LANDING_MAX_X = FIELD_X + 610;
// Fixed landmine, Dec 21 — Scott's report: "as soon as the chupacabra got
// to my final slot, it said it arrived at grandma's house... the final
// slot should still be part of my defense. It shouldn't arrive until
// after it passes that slot." Root cause: this used to be
// `LANE_START_X + 45` (125) — the exact same threshold
// `PLANT_CONTACT_MARGIN` uses to start a fight at slot 1 (`LANE_START_X`,
// 80), a leftover from the pre-"true empty start" era when slot 1 held a
// permanent, non-destructible taco and reaching that fixed x WAS reaching
// the house (see the "Empty start" entry in docs/comida-contra-cultura.md
// for that history). Once slot 1 became an ordinary destructible plant,
// that coincidence meant the loss line sat exactly where slot 1's combat
// window ends: a monster stops to fight AT x<=125 (not moving again until
// the plant dies), so the instant that final plant was destroyed, the
// monster resumed walking from that SAME x (still <=125) and the loss
// check below fired on the very same frame — zero travel distance between
// "cleared the last defense" and "game over." An empty slot 1 had the
// mirror-image bug: the game ended at x=125, which is to the RIGHT of
// (i.e. BEFORE) slot 1's own marker at x=80 — ending before the monster
// even visually reached the last slot at all. Fixed by decoupling this
// from the plant-combat margin entirely: a monster must now
// get all the way to the edge of the lawn before the house falls,
// genuinely travelling past slot 1's position (defended or not) first.
const MONSTER_REACH_X = FIELD_X + 66; // the edge of the lawn — comfortably below LANE_START_X (80), so slot 1 always finishes engaging before this fires
// Granted free the instant the battle starts (see startBattle()) —
// Scott's own ask, Dec 2026: "we should start with the 50 pesos for
// free, and then we can plant whatever we need to" — a head start, not
// a true blank slate, so there's something to spend on arrival rather
// than waiting out the first real Abuela/elote drop. Briefly scaled to
// 250 alongside PESO_VALUE's own Dec 21 re-tune above (to keep it worth
// the same ~5 collections it always was) — reverted the SAME
// conversation: Scott's own correction was "still start with 50 pesos,"
// i.e. the flat 50 number itself is what he wants kept, not a ratio to
// PESO_VALUE. PESO_VALUE's own 10→50 raise stays; only this one got
// walked back.
const STARTING_PESOS = 50;

// Planting — ALL 9 lane positions are empty "+" slots the instant a
// battle starts; nothing is pre-planted. Scott's correction, Dec 2026:
// "I shouldn't have any plants to start the game - 9 empty slots...
// I start with 0 foods planted" — an earlier version of this gave the
// player a free, permanent taco and elote occupying the first 2 of the
// 9 positions (right where the lane starts, closest to Abuela's house);
// those are gone now, so EVERY position — including the one right in
// front of her house — has to be bought and placed like any other. Tap
// an empty slot to open a tiny menu (plant a burrito for more
// firepower, or an elote for more passive income), each with its own
// cost. All 9 positions sit on one consistent grid, LANE_SPACING apart,
// starting at LANE_START_X. Costs are a first guess, not tuned/
// confirmed with Scott — same "hardcoded until the shape settles"
// posture as the wave-escalation constants above.
const LANE_SPACING = 65;
const SLOT_XS = Array.from({ length: 9 }, (_, i) => LANE_START_X + i * LANE_SPACING);
// Renamed from "taco" + repriced, Dec 21 — Scott's own call: the basic
// weapon is a burrito now, and it costs 100 (up from the taco's 50) —
// matches the weaker per-hit damage above (see PROJECTILE_DAMAGE's own
// comment) rather than leaving a cheap weapon that's ALSO still strong.
const BURRITO_COST = 100;
const ELOTE_COST = 50;

// Plants fight back, Dec 2026 — a Chupacabras doesn't just walk past a
// planted defense on its way to Abuela's house; it stops and eats
// through it first. Originally scoped to PLANTED (shop) defenses only,
// with a free, permanent taco/elote as an untouchable last line of
// defense — that permanent pair is gone now (see "Planting" above), so
// EVERY one of the 9 lane positions, including the leftmost slot right
// in front of Abuela's house, is an ordinary destructible plant once
// something's placed there. The loss condition itself didn't need to
// change at all: a monster only ever reaches MONSTER_REACH_X (right by
// Abuela's house) once it's cleared, or simply found no plant at, every
// slot in its path. An ordinary plant lasts
// about 3 seconds and a Mesa about 40, same as the original.
const PLANT_MAX_HP = 30;
const PLANT_ATTACK_DAMAGE = 1;
const PLANT_ATTACK_INTERVAL_MS = 100;
const PLANT_CONTACT_MARGIN = 45; // how close a monster gets before engaging a plant/trap in its path — no longer tied to MONSTER_REACH_X, see that constant's own Dec 21 fix note

// Chile Explosivo + Molcajete, Dec 21 — Scott's ask to "steal" two Plants
// vs. Zombies ideas: the Potato Mine (plant it, it arms itself after a
// delay, then explodes big on the first thing that steps on it — single
// use) and the Squash (no arm delay, instantly smashes the next monster
// that reaches it — also single use, but a very long recharge before
// another one can be planted anywhere). Both are a NEW shape of plant,
// tracked in `this.traps` rather than `this.plants`: a burrito/elote is a
// permanent fixture that sits there taking hits until a monster destroys
// it; a trap instead triggers ONCE on contact and is immediately gone —
// there's no HP pool to whittle down, since the whole point is it goes
// off before a monster ever gets the chance to attack it the normal way.
const MINE_COST = 25;
const MINE_ARM_DELAY_MS = 15000; // about three squares of walking, so it has to be planted well ahead of a monster
const MINE_EXPLOSION_RADIUS = 70; // splash damage to every monster within this many px, not just whichever one triggered it
const MINE_DAMAGE = 999; // comfortably more than any monster's HP at any wave — a guaranteed kill, mine or smasher alike
const SMASHER_COST = 50;
const SMASHER_DAMAGE = 999;

// Mesa (table), Dec 21 — Scott's ask: "a table to serve as a rock that
// temporarily blocks the path; costs same as in PvZ." Fits the kitchen-
// themed reskin pattern every other item already follows (burrito =
// Peashooter, elote = Sunflower, Chile Explosivo = Potato Mine, Molcajete
// = Squash) — this one is the Wall-nut: no attack of its own, no income,
// just a much bigger HP pool than a burrito/elote so it soaks up far more
// hits before a monster eats through it. TABLE_COST (50) matches the real
// PvZ Wall-nut's cost exactly. TABLE_MAX_HP keeps the
// original's ratio to an ordinary plant (4000 vs. 300).
const TABLE_COST = 50;
const TABLE_MAX_HP = 400;

// Staged damage visuals, Dec 2026 — a monster's appearance now changes as
// it takes damage, PvZ-zombie style ("their arm falls off, then the
// other... the stronger ones lose a cone first, then it's a normal
// zombie, then an arm"). Scott's own framing: there's only ONE enemy
// type to actually "practice" this on right now (no cone-head-style
// tougher variant built yet — logged under CLAUDE.md's "Planned ideas"),
// so this builds the CONCEPT on the single Chupacabras. Since Dec 22 each
// stage is its own drawing: healthy, hurt (one arm gone), nearly beaten
// (both gone).
// Staged on FRACTION of the monster's own max HP (captured at spawn),
// not a fixed hit count — hit count to kill varies by wave (HP scales up
// over time), but "roughly a third of my health gone" always looks the
// same regardless of what wave spawned this particular monster.
const MONSTER_RADIUS = 26;
const MONSTER_ART_SIZE = 76;
// Art suffix per stage: `chupacabras`, `chupacabras-hurt`, `chupacabras-weak`
// (and the same for `cucuy`). An arm drops off at each step down.
const MONSTER_DAMAGE_STAGES = [
  { minFraction: 2 / 3, suffix: '' },
  { minFraction: 1 / 3, suffix: '-hurt' },
  { minFraction: 0, suffix: '-weak' },
];
const CHILL_TINT = 0x7cc4ff;

// Every kind of monster. All of them share the same walking, eating and damage
// stages (art is `<kind>`, `<kind>-hurt`, `<kind>-weak`, and `<kind>-arm` for
// the piece that falls off); a row only says what's different. `intro` is the
// line on the start screen of the level that introduces it.
const MONSTER_KINDS = {
  chupacabras: { name: 'El Chupacabras', intro: 'Camina derecho hacia la casa.' },
  cucuy: { name: 'El Cucuy', hpBonus: 5, intro: 'Sus cuernos lo hacen un poco más fuerte.' },
  sombreron: { name: 'El Sombrerón', hatHp: 55, intro: 'Primero hay que tumbarle el sombrero.' }, // Conehead: the hat takes about 18 beans before he does
  cegua: { name: 'La Cegua', hpBonus: 10, intro: 'Si la lastimas, muestra su cara de caballo y corre.' }, // Newspaper Zombie
  cadejo: { name: 'El Cadejo', speedFactor: 2, intro: 'Corre el doble de rápido.' }, // Football Zombie's speed, ordinary HP
  llorona: { name: 'La Llorona', intro: 'Con su llanto, las comidas de su fila dejan de disparar.' },
  patasola: { name: 'La Patasola', intro: 'Salta sobre tus comidas. Solo la Mesa la detiene.' }, // Pogo Zombie
  duende: { name: 'El Duende', hp: 6, intro: 'Cae del cielo y se roba una comida. ¡Dispárale rápido!' }, // Bungee Zombie
  silbon: { name: 'El Silbón', artSize: 96, intro: 'Se hace más fuerte cuando se acerca a la casa.' },
  ciguapa: { name: 'La Ciguapa', intro: 'Cava un túnel y ataca por detrás.' }, // Digger Zombie
  carreta: { name: 'La Carreta sin Bueyes', hpBonus: 60, speedFactor: 0.8, artSize: 92, intro: 'Aplasta tus comidas. El Nopal la detiene.' }, // Zomboni
};
// El Silbón gets tougher as he nears the house (Scott's rule): ordinary for the
// first 3 columns, then 2x for the next 3, then 3x for the last 3. Counted
// against his ordinary HP, by dividing the damage he takes.
const SILBON_THIRDS = [
  { minX: SLOT_XS[6] - LANE_SPACING / 2, toughness: 1, tint: 0xffffff },
  { minX: SLOT_XS[3] - LANE_SPACING / 2, toughness: 2, tint: 0xffc48a },
  { minX: -Infinity, toughness: 3, tint: 0xff8a7a },
];
const SILBON_WHISTLE_MS = 1400;
// La Llorona's cry stops every shooter in her row.
const LLORONA_FIRST_CRY_MS = 3000;
const LLORONA_CRY_EVERY_MS = 9000;
const LLORONA_SILENCE_MS = 3000;
const SILENCED_TINT = 0x7f9fe0;
const LAWN_RIGHT = SLOT_XS[8] + LANE_SPACING / 2;
const CEGUA_RAGE_FACTOR = 2;
const PATASOLA_HOP_MS = 900;
const PATASOLA_REST_MS = 1200;
const DUENDE_AIM_MS = 3000;
const DUENDE_MOVE_MS = 500;
const DUENDE_GRAB_MS = 4000; // his 6 HP is 2 beans, so one shooter anywhere in the row saves the food
const CIGUAPA_TUNNEL_SPEED = 45;
const CIGUAPA_SURFACE_X = SLOT_XS[0] - 25;
const CARRETA_NOPAL_REACH = 30;

// Seven more PvZ reskins, Dec 22.
const DOUBLE_TACO_COST = 200; // Repeater
const DOUBLE_TACO_GAP_MS = 130;
const PIRAGUA_COST = 175; // Snow Pea
const ICE_SLOW_FACTOR = 0.5; // walking AND eating speed
const ICE_SLOW_MS = 10000;
const ICE_FLAVORS = [0xf87171, 0xfacc15, 0x38bdf8, 0x4ade80, 0xc084fc];
const HOT_SAUCE_COST = 125; // Jalapeño
const HOT_SAUCE_FUSE_MS = 900;
const HOT_SAUCE_DAMAGE = 999;
const NOPAL_COST = 100; // Spikeweed
const NOPAL_DAMAGE = 3;
const NOPAL_TICK_MS = 1000;
const NOPAL_REACH = 40;
const FAJITA_COST = 175; // Torchwood
const FIRE_DAMAGE_MULTIPLIER = 2;
const FAJITA_IGNITE_LEAD = 20; // ignite just before the plate — a monster eating it is close enough to be hit before the bean crosses its center
const LIME_COST = 125; // Starfruit
const LIME_ANGLES = [0, 270, 90, -30, 30]; // straight ahead, up, down, and two forward diagonals. Starfruit shoots back instead of ahead, which looked broken: it ignored a monster walking right at it
const QUESADILLA_COST = 150; // Chomper
const QUESADILLA_BITE_RANGE = 75; // must stay above PLANT_CONTACT_MARGIN so it bites before it gets bitten
const QUESADILLA_CHEW_MS = 42000;
const QUESADILLA_DAMAGE = 999;

const PROJECTILE_RADIUS = 7;

// Single source of truth for every plant/trap TYPE that exists in the
// game today — the Loadout sidebar reads from this one table both for
// its pre-match name labels AND its in-battle cost/cooldown labels (see
// renderLoadoutSidebar()), so a future 5th+ item is a one-place edit
// rather than two tables that can drift apart.
// `plant` names the scene method that builds it. The recharge starts when one
// is planted and is shared by the whole board, not per slot. `tip` is shown in
// the arsenal picker and while the food is armed.
//
// Which foods a student has, and the order they're earned in, is in levels.js.
const PLANT_CATALOG = {
  burrito: { name: 'Burrito', cost: BURRITO_COST, color: 0x16a34a, rechargeMs: FAST_RECHARGE_MS, plant: 'plantBurrito', tip: 'Dispara frijoles.' },
  elote: { name: 'Elote', cost: ELOTE_COST, color: 0xca8a04, rechargeMs: FAST_RECHARGE_MS, plant: 'plantElote', tip: 'Te da pesos.' },
  hotsauce: { name: 'Salsa Picante', cost: HOT_SAUCE_COST, color: 0xdc2626, rechargeMs: VERY_SLOW_RECHARGE_MS, plant: 'plantHotSauce', tip: 'Quema toda la fila.' },
  table: { name: 'Mesa', cost: TABLE_COST, color: 0x78716c, rechargeMs: SLOW_RECHARGE_MS, plant: 'plantTable', tip: 'Bloquea el paso.' },
  mine: { name: 'Chile Explosivo', cost: MINE_COST, color: 0xb91c1c, rechargeMs: SLOW_RECHARGE_MS, plant: 'plantMine', tip: 'Tarda 15 segundos y luego explota.' },
  piragua: { name: 'Piragua', cost: PIRAGUA_COST, color: 0x38bdf8, rechargeMs: FAST_RECHARGE_MS, plant: 'plantPiragua', tip: 'Su hielo hace lentos a los monstruos.' },
  quesadilla: { texture: 'quesadilla-open', name: 'Quesadilla', cost: QUESADILLA_COST, color: 0xfcd34d, rechargeMs: FAST_RECHARGE_MS, plant: 'plantQuesadilla', tip: 'Se come un monstruo entero y luego mastica.' },
  doubletaco: { name: 'Taco Doble', cost: DOUBLE_TACO_COST, color: 0xf59e0b, rechargeMs: FAST_RECHARGE_MS, plant: 'plantDoubleTaco', tip: 'Dispara dos frijoles a la vez.' },
  smasher: { name: 'Molcajete', cost: SMASHER_COST, color: 0x4d7c0f, rechargeMs: SLOW_RECHARGE_MS, plant: 'plantSmasher', tip: 'Aplasta al primer monstruo que llega.' },
  lime: { name: 'Limón', cost: LIME_COST, color: 0x84cc16, rechargeMs: FAST_RECHARGE_MS, plant: 'plantLime', tip: 'Dispara en cinco direcciones.' },
  nopal: { name: 'Nopal', cost: NOPAL_COST, color: 0x22c55e, rechargeMs: FAST_RECHARGE_MS, plant: 'plantNopal', tip: 'Pincha a los que pasan y para la Carreta.' },
  fajita: { name: 'Fajitas', cost: FAJITA_COST, color: 0xf97316, rechargeMs: FAST_RECHARGE_MS, plant: 'plantFajita', tip: 'Enciende los frijoles que pasan: doble daño.' },
};

// Art key for a kind — the kind itself, unless its row names another.
const textureFor = (kind) => PLANT_CATALOG[kind].texture || kind;

// Sidebar layout — 9 boxes stacked vertically in the SIDEBAR_WIDTH-wide
// strip, a header above them, each with room for a small name label below.
const LOADOUT_FIRST_Y = 70;
const LOADOUT_SPACING_Y = 56;

// La Chancla de Abuela: beats every monster on the board. Won only in chests, so
// it takes two taps (the first one arms it for this long).
const CHANCLA_Y = 574;
const CHANCLA_ARMED_MS = 4000;
const CHANCLA_FLIGHT_MS = 750;

export default class MainScene extends Phaser.Scene {
  constructor() {
    super('MainScene');
  }

  // uid comes from ComidaContraCultura.jsx's manual `scene.add(..., true,
  // {uid})` call (not the plain `scene: [MainScene]` auto-start array,
  // which has no way to pass init data) — needed here, synchronously,
  // before create() kicks off the loadout's own async Firestore read.
  init(data) {
    this.uid = data?.uid || null;
    // Both carried through scene.restart(); loadLoadout() raises maxLevel to
    // the student's saved progress. It's LEVEL_COUNT + 1 once they beat the
    // last level. See levels.js for how a level's number becomes "2-1".
    this.maxLevel = data?.maxLevel || 1;
    this.level = data?.level || Math.min(this.maxLevel, LEVEL_COUNT);
    this.levelChosen = !!data?.level;
    this.selectableLevel = Math.min(this.maxLevel, LEVEL_COUNT);
    this.isAdmin = false;
    this.points = 0; // the student's ranking points, one of the two keys to a food
    this.course = null;
    this.newFood = null; // one earned since this browser last opened the game
    this.chanclas = []; // the ones this student has won and not thrown yet
    this.savedPicks = null; // the arsenal this student last chose by hand
    this.progressLoaded = false;
    this.canStart = false; // once the progress has loaded, or has failed to
  }

  preload() {
    preloadArt(this);
  }

  create() {
    createTextures(this);
    this.gameOver = false;
    this.battleStarted = false; // flips true in startBattle() — the Loadout sidebar is only editable before this
    this.killCount = 0;
    this.wave = 1; // difficulty tier — see STAGES' own comment
    this.bigWaveNumber = 0; // player-facing wave count — only the 2 labeled "flag" stages bump this
    this.schedule = []; // this level's stages, set by startBattle()
    this.scheduleIndex = 0; // which stage we're currently spawning from
    this.stageSpawnIndex = 0; // how many monsters this stage has spawned so far
    this.lineup = []; // the current stage's monsters still to come, shuffled
    this.allMonstersSpawned = false; // true once every stage's monsters have been queued
    this.pesos = 0;
    this.extraTimers = []; // one fire/grow timer per planted burrito/elote
    this.selectedPlantKind = null; // which Loadout box is "armed" for placement — see onLoadoutBoxClick()/onSlotClick()
    this.activeLoadoutPicker = null;
    this.plants = []; // planted (slot) burritos/elotes a monster can stop and eat
    this.nopales = []; // on the ground, so they're neither eaten nor triggered
    this.traps = []; // planted mines/smashers — single-use, see their own comment above
    this.silencedUntil = new Array(LANE_COUNT).fill(0); // lane → when La Llorona's cry wears off
    this.rechargeUntil = {}; // kind → this.time.now value before which another can't be planted
    // Loadout sidebar state — see createLoadoutSidebar()/loadLoadout()/
    // renderLoadoutSidebar() below. Starts at these in-memory defaults;
    // loadLoadout() overwrites both the instant the student's real saved
    // values (if any) come back from Firestore.
    this.loadout = new Array(TOTAL_LOADOUT_SLOTS).fill(null);

    // Sidebar panel background, drawn first so every box/label added
    // below it renders on top.
    this.add.rectangle(SIDEBAR_WIDTH / 2, 300, SIDEBAR_WIDTH, 600, 0x0f172a)
      .setStrokeStyle(2, 0x1e293b, 1);
    this.createLoadoutSidebar();
    this.createChanclaButton();
    this.loadLoadout();

    // Slots are implied by the mow-stripe shading rather than drawn as boxes
    // — see updateSlotHighlights() for how a valid spot is shown instead.
    this.add.image(FIELD_X, LANE_AREA_TOP - LANE_SPACING_Y / 2, 'lawn').setOrigin(0).setDepth(-10);

    this.bareRows = LANE_YS.map((y) => this.add.image(FIELD_X, y, 'soil').setOrigin(0, 0.5).setDepth(-9).setVisible(false));

    // Behind the lawn, so ragged grass overlaps the path's edge.
    this.add.image(SIDEBAR_WIDTH + HOUSE_WIDTH, 0, 'yard').setOrigin(0).setDepth(-11);
    this.add.image(SIDEBAR_WIDTH, 0, 'house').setOrigin(0).setDisplaySize(HOUSE_WIDTH, 600).setDepth(-11);
    this.add.text(ABUELA_X, 218, 'Casa de\nAbuela', {
      fontSize: '10px',
      fontStyle: 'bold',
      color: '#1d4f86',
      align: 'center',
    }).setOrigin(0.5).setDepth(-11);
    this.abuela = this.add.image(ABUELA_X, ABUELA_Y, 'abuela').setDisplaySize(68, 68);

    this.projectiles = this.physics.add.group();
    this.monsters = this.physics.add.group();

    this.add.graphics()
      .fillStyle(0x2b1608, 0.85).fillRoundedRect(FIELD_X + 54, 6, 222, 82, 8)
      .lineStyle(2, 0xf6b72b, 1).strokeRoundedRect(FIELD_X + 54, 6, 222, 82, 8);
    this.scoreText = this.add.text(FIELD_X + 64, 12, 'Derrotados: 0', {
      fontSize: '22px',
      fontStyle: 'bold',
      color: '#ffffff',
    });
    this.waveText = this.add.text(FIELD_X + 64, 41, '', {
      fontSize: '16px',
      fontStyle: 'bold',
      color: '#fde047',
    });
    this.add.image(FIELD_X + 74, 73, 'peso').setDisplaySize(20, 20);
    this.pesosText = this.add.text(FIELD_X + 90, 63, 'Pesos: 0', {
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#f59e0b',
    });

    this.tipPanel = this.add.graphics().setDepth(20).setVisible(false)
      .fillStyle(0x2b1608, 0.85).fillRoundedRect(FIELD_X + 282, 6, 240, 54, 8)
      .lineStyle(2, 0xf6b72b, 1).strokeRoundedRect(FIELD_X + 282, 6, 240, 54, 8);
    this.tipName = this.add.text(FIELD_X + 292, 11, '', { fontSize: '13px', fontStyle: 'bold', color: '#fde047' }).setDepth(20);
    this.tipText = this.add.text(FIELD_X + 292, 28, '', { fontSize: '11px', color: '#ffffff', wordWrap: { width: 224 } }).setDepth(20);

    this.physics.add.overlap(this.projectiles, this.monsters, this.handleHit, (projectile, monster) => !monster.untouchable, this);

    // Nothing spawns/fires/drops until the player actually presses start —
    // the battlefield is visible underneath so there's something to look
    // at while deciding, but every gameplay timer waits for startBattle().
    // The loadout sidebar itself is NOT part of that gate — it's built
    // above, before this overlay, and stays visible/interactive the whole
    // time (before start, mid-battle, after game over), per Scott's own
    // "always-visible" call.
    this.createStartOverlay();
  }

  // Builds the 9 static box frames once — only their CONTENTS (icon/
  // label/lock state) change afterward, via renderLoadoutSidebar(),
  // rather than tearing down and recreating objects on every change.
  createLoadoutSidebar() {
    this.add.text(SIDEBAR_WIDTH / 2, 24, 'Tu Arsenal', {
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#e2e8f0',
    }).setOrigin(0.5);

    this.loadoutBoxes = Array.from({ length: TOTAL_LOADOUT_SLOTS }, (_, index) => {
      const y = LOADOUT_FIRST_Y + index * LOADOUT_SPACING_Y;
      const frame = this.add.rectangle(SIDEBAR_WIDTH / 2, y, 46, 46, 0x1e293b)
        .setStrokeStyle(2, 0x475569, 0.9)
        .setInteractive({ useHandCursor: true });
      const icon = this.add.image(SIDEBAR_WIDTH / 2, y, 'lock').setVisible(false);
      const plus = this.add.text(SIDEBAR_WIDTH / 2, y, '+', { fontSize: '20px', color: '#94a3b8' }).setOrigin(0.5);
      const label = this.add.text(SIDEBAR_WIDTH / 2, y + 27, '', {
        fontSize: '9px',
        color: '#94a3b8',
        align: 'center',
        wordWrap: { width: SIDEBAR_WIDTH - 4 },
      }).setOrigin(0.5);
      const lock = this.add.image(SIDEBAR_WIDTH / 2 + 15, y + 13, 'lock').setDisplaySize(15, 15).setVisible(false);
      const box = { frame, icon, plus, label, lock, index };
      frame.on('pointerdown', () => this.onLoadoutBoxClick(box));
      return box;
    });
  }

  createChanclaButton() {
    const x = SIDEBAR_WIDTH / 2;
    this.chanclaArmedUntil = 0;
    this.chanclaFlying = false;
    this.chanclaFrame = this.add.rectangle(x, CHANCLA_Y, 88, 42, 0x1e293b)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.onChanclaClick());
    this.chanclaIcon = this.add.image(x - 20, CHANCLA_Y, 'chancla').setDisplaySize(36, 36);
    this.chanclaCount = this.add.text(x + 22, CHANCLA_Y, '', { fontSize: '16px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
    this.renderChanclaButton();
  }

  // Admins can always throw one, to try it out.
  hasChancla() {
    return this.isAdmin || this.chanclas.length > 0;
  }

  renderChanclaButton() {
    const armed = this.time.now < this.chanclaArmedUntil;
    const ready = this.hasChancla();
    this.chanclaFrame.setFillStyle(armed ? 0x9d174d : 0x1e293b, 1)
      .setStrokeStyle(armed ? 3 : 2, armed ? 0xfde047 : (ready ? 0xec4899 : 0x475569), 1);
    this.chanclaIcon.setAlpha(ready ? 1 : 0.35);
    this.chanclaCount.setText(armed ? '¡Ya!' : (this.isAdmin ? '∞' : `x${this.chanclas.length}`)).setAlpha(ready ? 1 : 0.6);
  }

  onChanclaClick() {
    if (this.gameOver || this.chanclaFlying) return;
    const say = (text, color = '#fde047') => this.flashMessage(FIELD_X + 330, 240, text, color);
    if (!this.hasChancla()) return say('La Chancla de Abuela sale en los cofres');
    if (!this.battleStarted) return say('Lánzala durante la batalla');
    if (this.monsters.getChildren().length === 0) return say('No hay monstruos ahora');
    if (this.time.now >= this.chanclaArmedUntil) {
      this.chanclaArmedUntil = this.time.now + CHANCLA_ARMED_MS;
      return say('Toca otra vez para lanzar la chancla');
    }
    this.chanclaArmedUntil = 0;
    return this.throwChancla();
  }

  throwChancla() {
    this.chanclaFlying = true;
    if (!this.isAdmin) {
      const token = this.chanclas.shift();
      spendChancla(this.uid, token).catch((err) => {
        console.error('Comida con Cultura: failed to save the chancla', err);
        this.chanclas.push(token);
      });
    }
    this.abuela.setTexture('abuela-toss');
    this.time.delayedCall(450, () => this.abuela.setTexture('abuela'));
    const chancla = this.add.image(ABUELA_HAND.x, ABUELA_HAND.y, 'chancla').setDisplaySize(50, 50).setDepth(10);
    this.tweens.add({ targets: chancla, displayWidth: 330, displayHeight: 330, duration: CHANCLA_FLIGHT_MS, ease: 'Quad.In' });
    this.tweens.add({
      targets: chancla,
      x: FIELD_X + 360,
      y: LANE_YS[MIDDLE_LANE],
      angle: 720,
      duration: CHANCLA_FLIGHT_MS,
      onComplete: () => {
        this.cameras.main.shake(250, 0.012);
        this.tweens.add({ targets: chancla, alpha: 0, duration: 350, onComplete: () => chancla.destroy() });
        this.chanclaFlying = false;
        if (this.gameOver) return;
        // Everyone, even whoever is underground or in the air.
        this.monsters.getChildren().slice().forEach((monster) => {
          this.showSmash(monster.x, monster.lane);
          this.defeat(monster);
        });
      },
    });
  }

  // Reads the student's saved loadout (src/utils/comidaCulturaLoadout.js)
  // and renders it — async, so the sidebar briefly shows its neutral
  // "nothing yet" state (built by createLoadoutSidebar() above) until
  // this resolves. A missing uid (defensively, e.g. reached signed out)
  // is already handled by fetchLoadout() itself, which just returns the
  // in-memory defaults with no Firestore read at all.
  async loadLoadout() {
    let saved;
    try {
      saved = await fetchLoadout(this.uid);
    } catch (err) {
      console.error('Comida con Cultura: failed to load progress', err);
      if (!this.sys.isActive()) return;
      this.canStart = true;
      this.renderLevelCard();
      this.flashMessage(FIELD_X + 400, 585, 'No se pudo cargar tu progreso. Recarga la página.', '#f87171', 5000);
      return;
    }
    if (!this.sys.isActive()) return; // left the page, or restarted, meanwhile
    const { picks, level, isAdmin, chanclas, points, course } = saved;
    this.progressLoaded = true;
    this.canStart = true;
    this.points = points;
    this.course = course;
    this.savedPicks = picks;
    this.isAdmin = isAdmin;
    this.chanclas = chanclas;
    this.renderChanclaButton();
    this.maxLevel = Math.max(this.maxLevel, Math.min(level, LEVEL_COUNT + 1));
    if (this.battleStarted) return;
    // Admins can play any level, but still progress like a student.
    this.selectableLevel = isAdmin ? LEVEL_COUNT : furthestLevel(this.keyState());
    if (!this.levelChosen) this.level = isAdmin ? Math.min(this.maxLevel, LEVEL_COUNT) : this.selectableLevel;
    this.level = Math.min(this.level, this.selectableLevel);
    this.noticeNewFood();
    this.showLevel();
  }

  // A food can also arrive between games, when the points are the last key.
  noticeNewFood() {
    if (this.isAdmin) return;
    const owned = FOODS.filter((kind) => this.hasFood(kind)).length;
    const key = `comida:${this.uid}`;
    const before = lastSeen(key);
    if (before && owned > before) this.newFood = FOODS[owned - 1];
    if (owned !== before) saveSeen(key, owned);
  }

  // Everything that depends on the chosen level: rows, arsenal and card.
  showLevel() {
    this.lanes = lanesFor(this.level);
    this.bareRows.forEach((row, lane) => row.setVisible(!this.lanes.includes(lane)));
    this.closeLoadoutPicker();
    this.setUpArsenal();
    this.renderLoadoutSidebar();
    this.renderLevelCard();
  }

  // Every food a student has earned comes along to any level, old ones included.
  // The teacher always has enough points, and the worlds before the one on screen
  // count as beaten, so each world can be tried with what it can be played with.
  keyState() {
    return this.isAdmin
      ? { maxLevel: levelAt(worldOf(this.level), 1), points: Infinity, course: this.course }
      : { maxLevel: this.maxLevel, points: this.points, course: this.course };
  }

  missing(kind) {
    return missingKeys(kind, this.keyState());
  }

  hasFood(kind) {
    if (!FOODS.includes(kind)) return false;
    const { world, points } = this.missing(kind);
    return !world && !points;
  }

  // What a locked food is waiting for: 'short' fits under an arsenal box.
  whatIsMissing(kind, short = false) {
    const { world, points } = this.missing(kind);
    const number = points.toLocaleString('en-US');
    if (short) return [world && `Mundo ${world}`, points && `+${number}`, !world && 'pts'].filter(Boolean).join(' ');
    return [world && `Gana el mundo ${world}`, points && `te faltan ${number} puntos`].filter(Boolean).join(' y ').replace(/^t/, 'T');
  }

  // While every food fits in the boxes, they fill themselves in order. Past
  // that, the player picks which ones to bring.
  setUpArsenal() {
    const foods = FOODS.filter((kind) => this.hasFood(kind));
    this.picking = foods.length > TOTAL_LOADOUT_SLOTS;
    const chosen = this.picking && this.savedPicks ? this.savedPicks.map((kind) => (this.hasFood(kind) ? kind : null)) : foods;
    this.loadout = Array.from({ length: TOTAL_LOADOUT_SLOTS }, (_, i) => chosen[i] || null);
  }

  // Pre-match, a box just shows what's assigned (name label, plain blue
  // ring when filled). Mid-battle it doubles as the seed-packet-style
  // placement selector — the currently armed kind (see
  // onLoadoutBoxClick()) gets a gold ring and darker fill, its label
  // swaps from the plant's name to its live cost (or a ticking cooldown
  // countdown for mine/smasher, dimmed, same as the old per-slot menu's
  // cooldown labels used to show) — called every frame while
  // `battleStarted` (see update()) so that countdown actually ticks.
  renderLoadoutSidebar() {
    this.loadoutBoxes.forEach((box) => {
      if (!this.picking && !this.loadout[box.index]) {
        const locked = FOODS[box.index];
        box.frame.setFillStyle(0x0f172a, 1).setStrokeStyle(2, 0x1e293b, 1);
        box.plus.setVisible(false);
        box.icon.setTexture(textureFor(locked)).setDisplaySize(34, 34).setAlpha(0.25).setVisible(true);
        box.lock.setVisible(true);
        box.label.setText(this.whatIsMissing(locked, true));
        return;
      }
      box.lock.setVisible(false);
      const kind = this.loadout[box.index];
      const item = kind ? PLANT_CATALOG[kind] : null;
      const rechargeUntil = this.rechargeUntilFor(kind);
      const onCooldown = rechargeUntil != null && this.time.now < rechargeUntil;
      const selected = this.battleStarted && kind && kind === this.selectedPlantKind;

      box.frame.setFillStyle(selected ? 0x1e3a8a : 0x1e293b, 1)
        .setStrokeStyle(selected ? 3 : 2, selected ? 0xfde047 : (item ? 0x38bdf8 : 0x475569), 0.9);
      box.plus.setVisible(!item);
      box.icon.setVisible(!!item);
      if (item) box.icon.setTexture(textureFor(kind)).setDisplaySize(38, 38).setAlpha(onCooldown ? 0.35 : 1);

      if (!item) {
        box.label.setText('Vacío');
      } else if (!this.battleStarted) {
        box.label.setText(item.name);
      } else if (onCooldown) {
        box.label.setText(`${Math.ceil((rechargeUntil - this.time.now) / 1000)}s`);
      } else {
        box.label.setText(`$${item.cost}`);
      }
    });
  }

  onLoadoutBoxClick(box) {
    if (!this.picking && !this.loadout[box.index]) {
      const locked = FOODS[box.index];
      this.flashMessage(FIELD_X + 400, 585, `${PLANT_CATALOG[locked].name}: ${this.whatIsMissing(locked).toLowerCase()}`, '#fde047', 2600);
      return;
    }
    if (!this.battleStarted) {
      if (this.picking) this.openLoadoutPicker(box);
      return;
    }
    // Mid-battle, a box no longer edits the arsenal (see
    // openLoadoutPicker()'s own guard above) — it ARMS its assigned kind
    // for placement instead, PvZ-seed-packet style: tap a box, then tap
    // an empty slot (onSlotClick()) to plant it there. Tapping the
    // already-armed box again disarms it; tapping a different filled box
    // switches the armed kind outright. An empty box has nothing to arm.
    const kind = this.loadout[box.index];
    if (!kind) return;
    this.selectedPlantKind = this.selectedPlantKind === kind ? null : kind;
    this.renderLoadoutSidebar();
    this.updateSlotHighlights();
  }

  // A small popup just to the right of the sidebar (inside the game
  // field, so it's never clipped against the canvas's own left edge),
  // listing every known plant/trap NOT already assigned to a different
  // box — a given kind can only occupy one box at a time. Includes a
  // "✕ Vaciar" option when this box already holds something. Only ever
  // reachable pre-match (onLoadoutBoxClick()'s own `!this.battleStarted`
  // guard) — mid-battle, a box click arms it for placement instead.
  openLoadoutPicker(box) {
    this.closeLoadoutPicker();
    const usedElsewhere = new Set(this.loadout.filter((kind, i) => kind && i !== box.index));
    const unused = FOODS.filter((kind) => !usedElsewhere.has(kind));
    const availableKinds = unused.filter((kind) => this.hasFood(kind));
    const lockedKinds = unused.filter((kind) => !this.hasFood(kind));
    const menuX = SIDEBAR_WIDTH + 170;
    const baseY = LOADOUT_FIRST_Y + box.index * LOADOUT_SPACING_Y;
    const rows = unused.length + (this.loadout[box.index] ? 1 : 0);
    const startY = Phaser.Math.Clamp(baseY - (rows - 1) * 15, 30, 600 - rows * 30);
    this.activeLoadoutPicker = [];

    availableKinds.forEach((kind, i) => {
      const item = PLANT_CATALOG[kind];
      const y = startY + i * 30;
      const btn = this.add.rectangle(menuX, y, 320, 28, 0x334155).setInteractive({ useHandCursor: true });
      const icon = this.add.image(menuX - 144, y, textureFor(kind)).setDisplaySize(24, 24);
      const label = this.add.text(menuX - 126, y - 6, item.name, {
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffffff',
      }).setOrigin(0, 0.5);
      const tip = this.add.text(menuX - 126, y + 7, item.tip, { fontSize: '10px', color: '#cbd5e1' }).setOrigin(0, 0.5);
      this.activeLoadoutPicker.push(btn, icon, label, tip);
      btn.once('pointerdown', () => {
        this.setLoadoutSlot(box.index, kind);
        this.closeLoadoutPicker();
      });
    });

    if (this.loadout[box.index]) {
      const y = startY + availableKinds.length * 30;
      const btn = this.add.rectangle(menuX, y, 320, 28, 0x7f1d1d).setInteractive({ useHandCursor: true });
      const label = this.add.text(menuX, y, '✕ Vaciar casilla', {
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffffff',
      }).setOrigin(0.5);
      this.activeLoadoutPicker.push(btn, label);
      btn.once('pointerdown', () => {
        this.setLoadoutSlot(box.index, null);
        this.closeLoadoutPicker();
      });
    }

    lockedKinds.forEach((kind, i) => {
      const y = startY + (rows - lockedKinds.length + i) * 30;
      this.activeLoadoutPicker.push(
        this.add.rectangle(menuX, y, 320, 28, 0x0f172a),
        this.add.image(menuX - 144, y, textureFor(kind)).setDisplaySize(24, 24).setAlpha(0.35),
        this.add.text(menuX - 126, y - 6, PLANT_CATALOG[kind].name, { fontSize: '12px', fontStyle: 'bold', color: '#64748b' }).setOrigin(0, 0.5),
        this.add.text(menuX - 126, y + 7, this.whatIsMissing(kind), { fontSize: '10px', color: '#94a3b8' }).setOrigin(0, 0.5),
        this.add.image(menuX + 142, y, 'lock').setDisplaySize(16, 16).setAlpha(0.6),
      );
    });
  }

  closeLoadoutPicker() {
    if (!this.activeLoadoutPicker) return;
    this.activeLoadoutPicker.forEach((item) => item.destroy());
    this.activeLoadoutPicker = null;
  }

  // Updates in-memory state + the sidebar's own visuals immediately, then
  // persists in the background — a save failure here (offline, etc.)
  // never blocks or rolls back what the student sees; it just means the
  // choice might not survive to their next session, an acceptable,
  // low-stakes gap for a cosmetic loadout pick.
  setLoadoutSlot(index, kind) {
    this.loadout[index] = kind;
    this.savedPicks = this.loadout;
    this.renderLoadoutSidebar();
    this.renderLevelCard();
    saveLoadout(this.uid, this.loadout).catch((err) => {
      console.error('Comida contra Cultura: failed to save loadout', err);
    });
  }

  // Dims everything but the arsenal, which stays usable.
  addFieldShade(alpha) {
    return this.add.rectangle(SIDEBAR_WIDTH, 0, GAME_WIDTH - SIDEBAR_WIDTH, 600, 0x000000, alpha).setOrigin(0);
  }

  // Title, the world and its three steps, its monster, start, and the next food.
  createStartOverlay() {
    const cx = FIELD_X + 400;
    const text = (x, y, content, size, color, style = 'bold') => this.add.text(x, y, content, {
      fontSize: `${size}px`,
      fontStyle: style,
      color,
      align: 'center',
    }).setOrigin(0.5);
    const choose = (level) => {
      this.level = Phaser.Math.Clamp(level, 1, this.selectableLevel);
      this.levelChosen = true;
      this.showLevel();
    };

    const arrow = (x, label, step) => {
      const button = this.add.rectangle(x, 150, 48, 44, 0x334155).setInteractive({ useHandCursor: true });
      const sign = text(x, 150, label, 20, '#ffffff', 'normal');
      // To the same step of the next world, or the furthest one open there.
      button.on('pointerdown', () => choose(levelAt(worldOf(this.level) + step, stepOf(this.level))));
      return { button, sign };
    };
    const stepButton = (_, i) => {
      const x = cx + (i - 1) * 122;
      const button = this.add.rectangle(x, 208, 112, 46, 0x334155).setInteractive({ useHandCursor: true });
      const sign = text(x, 208, '', 18, '#ffffff');
      const lock = this.add.image(x + 38, 208, 'lock').setDisplaySize(16, 16);
      button.on('pointerdown', () => {
        const level = levelAt(worldOf(this.level), i + 1);
        if (level <= this.selectableLevel) choose(level);
        else this.flashMessage(cx, 585, `Primero gana el ${levelName(level - 1)}`, '#fde047', 1600);
      });
      return { button, sign, lock };
    };

    const shade = this.addFieldShade(0.75);
    const title = text(cx, 108, 'Comida con Cultura', 28, '#ffffff');
    const card = {
      world: text(cx, 150, '', 26, '#fde047'),
      previous: arrow(cx - 150, '◀', -1),
      next: arrow(cx + 150, '▶', 1),
      steps: Array.from({ length: STEPS }, stepButton),
      art: this.add.image(cx, 292, 'chupacabras').setDisplaySize(96, 96),
      name: text(cx, 356, '', 18, '#ffffff'),
      intro: text(cx, 380, '', 14, '#cbd5e1', 'normal'),
      foodArt: this.add.image(cx - 180, 526, 'burrito').setDisplaySize(60, 60),
      foodLock: this.add.image(cx - 156, 548, 'lock').setDisplaySize(22, 22),
      foodText: this.add.text(cx - 135, 526, '', { fontSize: '14px', color: '#ffffff', lineSpacing: 5 }).setOrigin(0, 0.5),
    };
    this.levelCard = card;
    const button = this.add.rectangle(cx, 434, 260, 56, 0x16a34a).setInteractive({ useHandCursor: true });
    card.start = text(cx, 434, '', 20, '#ffffff');
    this.showLevel();

    button.on('pointerdown', () => {
      if (!this.canStart) return;
      const { world, previous, next, steps, ...rest } = card;
      [shade, title, button, world, previous, next, ...steps, ...Object.values(rest)]
        .flatMap((item) => (item.destroy ? item : Object.values(item)))
        .forEach((item) => item.destroy());
      this.levelCard = null;
      this.startBattle();
    });
  }

  renderLevelCard() {
    if (!this.levelCard) return;
    const { world, previous, next, steps, art, name, intro, start } = this.levelCard;
    const here = worldOf(this.level);
    const kind = starOf(this.level);
    world.setText(`Mundo ${here}`);
    [[previous, here > 1], [next, here < worldOf(this.selectableLevel)]].forEach(([{ button, sign }, usable]) => {
      button.setVisible(usable);
      sign.setVisible(usable);
    });
    steps.forEach(({ button, sign, lock }, i) => {
      const level = levelAt(here, i + 1);
      const open = level <= this.selectableLevel;
      const won = level < this.maxLevel;
      const chosen = level === this.level;
      button.setFillStyle(chosen ? 0xca8a04 : (won ? 0x166534 : 0x334155), open ? 1 : 0.5).setStrokeStyle(chosen ? 3 : 0, 0xfde047, 1);
      sign.setText(`${won ? '✓ ' : ''}${levelName(level)}`).setAlpha(open ? 1 : 0.5).setX(button.x - (open ? 0 : 10));
      lock.setVisible(!open);
    });
    art.setTexture(kind === 'sombreron' ? 'sombreron-hatted' : kind);
    name.setText(isNewAt(this.level) ? `¡Nuevo! ${MONSTER_KINDS[kind].name}` : MONSTER_KINDS[kind].name);
    let line = MONSTER_KINDS[kind].intro;
    if (this.level > 1 && !isNewAt(this.level)) line = stepOf(this.level) === STEPS && here > 2 ? 'Ahora vienen más, y vuelven viejos conocidos.' : 'Ahora vienen más.';
    if (here > 1 && kind === starOf(1)) line = '¡Ahora son cinco filas!';
    if (this.level === LEVEL_COUNT) line = '¡La última batalla! Vuelven todos los monstruos.';
    intro.setText(line);
    start.setText(!this.canStart ? 'Cargando...' : this.level < this.maxLevel && !this.isAdmin ? '▶ Jugar otra vez' : '▶ Comenzar Batalla');
    this.renderFoodCard();
  }

  // Under the start button: the food that just arrived, or the next one and its two keys.
  renderFoodCard() {
    const { foodArt, foodLock, foodText } = this.levelCard;
    const nextFood = FOODS.find((kind) => !this.hasFood(kind));
    const food = this.newFood || nextFood;
    const lines = [];
    if (this.newFood) {
      lines.push(`¡Comida nueva! ${PLANT_CATALOG[food].name}`, PLANT_CATALOG[food].tip);
    } else if (food) {
      const keys = foodKeys(food, this.course);
      const { world, points } = this.missing(food);
      const need = points ? ` (te faltan ${points.toLocaleString('en-US')})` : '';
      lines.push(
        `Próxima comida: ${PLANT_CATALOG[food].name}`,
        `${world ? '○' : '✓'} Gana el mundo ${keys.world}`,
        this.isAdmin ? `○ ${keys.points.toLocaleString('en-US')} puntos` : `${points ? '○' : '✓'} ${keys.points.toLocaleString('en-US')} puntos${need}`,
        `También abre el mundo ${keys.world + 1}.`,
      );
    } else {
      lines.push('¡Ya tienes todas las comidas!');
    }
    if (this.picking) lines.push('Elige tus 9 comidas: toca una casilla.');
    foodArt.setVisible(!!food);
    foodLock.setVisible(!!food && !this.newFood);
    if (food) foodArt.setTexture(textureFor(food)).setDisplaySize(60, 60).setAlpha(this.newFood ? 1 : 0.45);
    foodText.setText(lines).setX(FIELD_X + (food ? 265 : 290));
  }

  startBattle() {
    this.battleStarted = true;
    this.closeLoadoutPicker();
    this.schedule = buildSchedule(this.level);
    this.waveText.setText(`Nivel ${levelName(this.level)}`);
    // Boxes stay interactive — onLoadoutBoxClick() itself switches from
    // "edit the arsenal" to "arm this kind for placement" the instant
    // this flag flips, so a box is never dead to the touch, just
    // repurposed.
    this.pesos = STARTING_PESOS;
    this.pesosText.setText(`Pesos: ${this.pesos}`);
    this.abuelaTimer = this.time.addEvent({
      delay: ABUELA_DROP_INTERVAL_MS,
      loop: true,
      callback: () => this.abuelaToss(),
      callbackScope: this,
    });
    // Plant slots only become clickable once the battle actually starts —
    // creating them here (not in create()) means there's nothing tappable
    // underneath the start overlay for a player to accidentally plant on.
    this.createPlantSlots();
    // Kicks off this level's finite, scripted schedule — see
    // scheduleNextSpawn()'s own comment for how it works.
    this.scheduleNextSpawn();
  }

  // Walks through this.schedule one monster at a time, re-scheduling
  // itself after every spawn with whatever delay the CURRENT stage calls
  // for — rather than one repeating Phaser TimerEvent with a fixed
  // interval, since a 'build' stage's delay changes on every single
  // spawn (ramping), not just at stage boundaries. `this.spawnTimer` is
  // reassigned to each new one-shot delayedCall so stopGameplay() always
  // has a live handle to cancel.
  //
  // `initialDelayMs` (added Dec 21, same conversation, for the opening
  // stage's own explicit "20 seconds before they start to spawn" spec) is
  // a ONE-TIME delay used only for a stage's very first spawn
  // (stageSpawnIndex === 0) — every spawn after that in the same stage
  // still uses its normal `intervalMs`. Without this, there'd be no way
  // to express "wait 20s, THEN start a 10s-apart trickle" as one stage —
  // a flat `intervalMs: 20000` would make EVERY gap in that stage 20s,
  // and a separate zero-count "pause" stage has nothing to re-use the
  // real stage's own spawn/count bookkeeping for.
  scheduleNextSpawn() {
    if (this.gameOver) return;
    const stage = this.schedule[this.scheduleIndex];
    if (!stage) {
      // Every stage's monsters have been queued — the level is only
      // actually WON once the battlefield itself is also empty (checked
      // after every kill in handleHit(), and once more right here in
      // case the field already happened to be clear at this exact
      // instant).
      this.allMonstersSpawned = true;
      this.checkLevelCleared();
      return;
    }

    // The first time we touch a LABELED stage (one of the two "flag"
    // waves), announce it and step up both the player-facing wave count
    // and the internal difficulty tier — right as the stage BEGINS, not
    // after its last monster spawns.
    if (this.stageSpawnIndex === 0 && stage.label) {
      this.bigWaveNumber += 1;
      this.wave += 1;
      this.waveText.setText(`Nivel ${levelName(this.level)}: ${stage.final ? '¡Final!' : stage.label}`);
      this.showWaveBanner(stage.label);
    }

    let delay;
    if (stage.kind === 'build') {
      delay = Phaser.Math.Linear(
        stage.startIntervalMs,
        stage.endIntervalMs,
        stage.count <= 1 ? 0 : this.stageSpawnIndex / (stage.count - 1)
      );
    } else if (this.stageSpawnIndex === 0 && stage.initialDelayMs != null) {
      delay = stage.initialDelayMs;
    } else {
      delay = stage.intervalMs;
    }

    this.spawnTimer = this.time.delayedCall(delay, () => {
      this.spawnMonster();
      this.stageSpawnIndex += 1;
      if (this.stageSpawnIndex >= stage.count) {
        this.scheduleIndex += 1;
        this.stageSpawnIndex = 0;
      }
      this.scheduleNextSpawn();
    });
  }

  // A brief center-screen banner — used only for the two labeled "flag"
  // waves now, so a harder spike actually reads as "something changed,"
  // not just a quietly faster game.
  showWaveBanner(text) {
    const banner = this.add.text(FIELD_X + 400, 100, text, {
      fontSize: '28px',
      fontStyle: 'bold',
      color: '#fde047',
    }).setOrigin(0.5).setAlpha(1);
    this.tweens.add({
      targets: banner,
      alpha: 0,
      y: 70,
      duration: 1500,
      onComplete: () => banner.destroy(),
    });
  }

  // 9 x-positions in each of the level's rows, each remembering its own
  // lane so a planted item/monster contact check can tell which row
  // it's actually in (see update()'s plant/trap filter and
  // triggerMine()'s splash check).
  createPlantSlots() {
    this.plantSlots = [];
    this.lanes.forEach((lane) => {
      SLOT_XS.forEach((x) => {
        const slot = { x, y: LANE_YS[lane], lane };
        this.buildSlotPlaceholder(slot);
        this.plantSlots.push(slot);
      });
    });
  }

  // Creates (or re-creates, once whatever stood there is gone) one slot's
  // tap target: an invisible cell-sized rectangle, kept below everything but
  // the lawn so a reopened slot can't cover an uncollected peso.
  buildSlotPlaceholder(slot) {
    slot.placeholder = this.add.rectangle(slot.x, slot.y, LANE_SPACING - 4, LANE_SPACING_Y - 6)
      .setDepth(-6)
      .setInteractive({ useHandCursor: true });
    slot.placeholder.on('pointerdown', () => this.onSlotClick(slot));
    slot.placeholder.on('pointerover', () => this.highlightSlot(slot, true));
    slot.placeholder.on('pointerout', () => this.highlightSlot(slot, false));
    this.highlightSlot(slot, false);
  }

  // Fades the fill, never the object's own alpha — Phaser stops sending
  // input to an object whose alpha is 0.
  highlightSlot(slot, hovered) {
    const armed = this.selectedPlantKind;
    const color = armed ? PLANT_CATALOG[armed].color : 0xffffff;
    slot.placeholder.setFillStyle(color, armed ? (hovered ? 0.55 : 0.22) : 0);
  }

  // Select-then-place, PvZ-seed-packet style: a Loadout box arms a kind
  // (onLoadoutBoxClick()), then tapping an empty slot plants it there.
  // Nothing armed yet just hints at the sidebar instead of silently
  // doing nothing.
  onSlotClick(slot) {
    if (this.gameOver) return;
    if (!this.selectedPlantKind) {
      this.flashMessage(slot.x, slot.y, 'Elige un alimento en tu Arsenal', '#94a3b8');
      return;
    }
    this.tryPlant(slot, this.selectedPlantKind, PLANT_CATALOG[this.selectedPlantKind].cost);
  }

  // While a food is armed, every open spot glows faintly in its color; with
  // nothing armed the lawn is left clean.
  updateSlotHighlights() {
    if (!this.plantSlots) return;
    this.plantSlots.forEach((slot) => {
      if (slot.placeholder.active) this.highlightSlot(slot, false);
    });
    const armed = PLANT_CATALOG[this.selectedPlantKind];
    this.tipPanel.setVisible(!!armed);
    this.tipName.setText(armed?.name || '');
    this.tipText.setText(armed?.tip || '');
  }

  rechargeUntilFor(kind) {
    return this.rechargeUntil[kind] ?? null;
  }

  tryPlant(slot, kind, cost) {
    // Checked before the normal funds check — a student holding plenty
    // of pesos still can't plant a 2nd burrito/mine/Molcajete early, same
    // as PvZ greying out a plant's seed packet while its own recharge
    // bar fills.
    const rechargeUntil = this.rechargeUntilFor(kind);
    if (rechargeUntil != null && this.time.now < rechargeUntil) {
      this.flashMessage(slot.x, slot.y, '¡Recargando!');
      return;
    }
    if (this.pesos < cost) {
      this.flashInsufficientFunds(slot.x, slot.y);
      return;
    }
    this.pesos -= cost;
    this.pesosText.setText(`Pesos: ${this.pesos}`);
    slot.placeholder.destroy();
    const { plant, rechargeMs } = PLANT_CATALOG[kind];
    this[plant](slot);
    if (rechargeMs) this.rechargeUntil[kind] = this.time.now + rechargeMs;
    // A successful plant disarms the selection — same as PvZ's seed
    // packet clearing once used; place another of the same kind by
    // tapping its Loadout box again.
    this.selectedPlantKind = null;
    this.renderLoadoutSidebar();
    this.updateSlotHighlights();
  }

  // Shared by the insufficient-funds message and the Molcajete's
  // on-cooldown message — same little "pop up and fade" treatment, just
  // different text/color.
  flashMessage(x, y, text, color = '#f87171', ms = 900) {
    const msg = this.add.text(x, y - 100, text, {
      fontSize: '13px',
      fontStyle: 'bold',
      color,
    }).setOrigin(0.5).setDepth(30);
    this.tweens.add({
      targets: msg,
      alpha: 0,
      y: msg.y - 20,
      duration: ms,
      onComplete: () => msg.destroy(),
    });
  }

  flashInsufficientFunds(x, y) {
    this.flashMessage(x, y, '¡No alcanza!');
  }

  // A planted burrito is its own fixture with its own fire timer at its
  // own x, registered into `this.plants` with its own HP — a Chupacabras
  // that reaches it stops and eats through it (see update()/
  // destroyPlant()) before it can continue toward Abuela's house.
  plantBurrito(slot) {
    this.plantShooter(slot, 'burrito', (sprite) => this.fireProjectile(slot.x, slot.lane, sprite));
  }

  // Stashes the rest pose so playFireAnim() can always spring back to it.
  addFoodSprite(slot, texture) {
    const sprite = this.add.sprite(slot.x, slot.y, texture).setDisplaySize(50, 50);
    sprite.baseScaleX = sprite.scaleX;
    sprite.baseScaleY = sprite.scaleY;
    sprite.baseX = sprite.x;
    return sprite;
  }

  plantShooter(slot, texture, fire) {
    const sprite = this.addFoodSprite(slot, texture);
    const timer = this.time.addEvent({ delay: FIRE_INTERVAL_MS, loop: true, callback: () => !this.isSilenced(slot.lane) && fire(sprite) });
    this.extraTimers.push(timer);
    this.plants.push({ x: slot.x, lane: slot.lane, hp: PLANT_MAX_HP, rect: sprite, productionTimer: timer, slot, shooter: true });
  }

  plantDoubleTaco(slot) {
    this.plantShooter(slot, 'doubletaco', (sprite) => {
      this.fireProjectile(slot.x, slot.lane, sprite);
      this.time.delayedCall(DOUBLE_TACO_GAP_MS, () => {
        if (sprite.active) this.fireProjectile(slot.x, slot.lane);
      });
    });
  }

  plantPiragua(slot) {
    this.plantShooter(slot, 'piragua', (sprite) => this.fireProjectile(slot.x, slot.lane, sprite, 'ice'));
  }

  // The only shooter that reaches other lanes. Holds fire until a monster is
  // actually in the path of at least one of its five squirts.
  plantLime(slot) {
    this.plantShooter(slot, 'lime', (sprite) => {
      if (this.gameOver) return;
      const angles = LIME_ANGLES.map((deg) => (deg === 0 && this.aimDirection(slot.x, slot.lane) < 0 ? 180 : deg));
      const inPath = this.reachableMonsters().some((m) => angles.some((deg) => {
        const angle = Phaser.Math.DegToRad(deg);
        const dx = m.x - slot.x;
        const dy = m.y - slot.y;
        const along = dx * Math.cos(angle) + dy * Math.sin(angle);
        const across = Math.abs(dy * Math.cos(angle) - dx * Math.sin(angle));
        return m.x < FIELD_X + 800 && along > 0 && across <= MONSTER_RADIUS;
      }));
      if (!inPath) return;
      angles.forEach((deg) => this.launchProjectile('juice', slot.x, slot.y, slot.lane, deg));
      this.playFireAnim(sprite);
    });
  }

  // Doesn't attack; see update() for how it lights beans flying past it.
  plantFajita(slot) {
    const sprite = this.addFoodSprite(slot, 'fajita');
    this.tweens.add({ targets: sprite, scaleY: sprite.baseScaleY * 1.08, duration: 180, yoyo: true, repeat: -1 });
    this.plants.push({ kind: 'fajita', x: slot.x, lane: slot.lane, hp: PLANT_MAX_HP, rect: sprite, productionTimer: null, slot });
  }

  plantQuesadilla(slot) {
    const sprite = this.addFoodSprite(slot, 'quesadilla-open');
    this.plants.push({ kind: 'quesadilla', x: slot.x, lane: slot.lane, hp: PLANT_MAX_HP, rect: sprite, productionTimer: null, slot, chewUntil: 0 });
  }

  // Swallows one monster whole, then sits closed and defenseless until it's
  // done chewing.
  updateQuesadilla(plant) {
    const sprite = plant.rect;
    if (plant.chewUntil) {
      if (this.time.now < plant.chewUntil) return;
      plant.chewUntil = 0;
      this.tweens.killTweensOf(sprite);
      sprite.setTexture('quesadilla-open').setScale(sprite.baseScaleX, sprite.baseScaleY);
    }
    const prey = this.reachableMonsters()
      .filter((m) => m.lane === plant.lane && Math.abs(m.x - plant.x) <= QUESADILLA_BITE_RANGE)
      .sort((a, b) => Math.abs(a.x - plant.x) - Math.abs(b.x - plant.x))[0];
    if (!prey) return;
    plant.chewUntil = this.time.now + QUESADILLA_CHEW_MS;
    sprite.setTexture('quesadilla-full');
    this.tweens.add({ targets: sprite, x: sprite.baseX + 16, duration: 90, yoyo: true });
    this.tweens.add({ targets: sprite, scaleY: sprite.baseScaleY * 0.88, duration: 260, yoyo: true, repeat: -1 });
    this.damageMonster(prey, QUESADILLA_DAMAGE);
  }

  // Lies flat on the ground: never registered in `this.plants`, so monsters
  // walk over it instead of stopping to eat it.
  plantNopal(slot) {
    const rect = this.addFoodSprite(slot, 'nopal').setDepth(-5);
    const timer = this.time.addEvent({
      delay: NOPAL_TICK_MS,
      loop: true,
      callback: () => this.reachableMonsters().forEach((monster) => {
        if (monster.lane === slot.lane && Math.abs(monster.x - slot.x) <= NOPAL_REACH) this.damageMonster(monster, NOPAL_DAMAGE);
      }),
    });
    this.extraTimers.push(timer);
    this.nopales.push({ x: slot.x, lane: slot.lane, rect, timer, slot });
  }

  removeNopal(nopal) {
    nopal.timer.remove();
    nopal.rect.destroy();
    this.nopales = this.nopales.filter((n) => n !== nopal);
    this.buildSlotPlaceholder(nopal.slot);
  }

  // Goes off by itself after a short fuse and burns its whole lane.
  plantHotSauce(slot) {
    const sprite = this.addFoodSprite(slot, 'hotsauce');
    this.tweens.add({ targets: sprite, scaleX: sprite.baseScaleX * 1.35, scaleY: sprite.baseScaleY * 1.35, duration: HOT_SAUCE_FUSE_MS, ease: 'Quad.In' });
    this.time.delayedCall(HOT_SAUCE_FUSE_MS, () => {
      if (this.gameOver) return;
      sprite.destroy();
      this.buildSlotPlaceholder(slot);
      this.showLaneFire(slot.lane);
      this.monsters.getChildren().slice().forEach((monster) => {
        if (monster.lane === slot.lane) this.damageMonster(monster, HOT_SAUCE_DAMAGE);
      });
    });
  }

  showLaneFire(lane) {
    const y = LANE_YS[lane];
    const flames = [this.add.rectangle(FIELD_X + 340, y, 585, 80, 0xf97316, 0.6)];
    for (let x = FIELD_X + 80; x < FIELD_X + 630; x += 60) {
      flames.push(this.add.image(x, y, 'flame').setDisplaySize(56, 56));
    }
    this.tweens.add({
      targets: flames,
      alpha: 0,
      duration: 700,
      ease: 'Quad.In',
      onComplete: () => flames.forEach((flame) => flame.destroy()),
    });
  }

  // Same idea for a planted elote — its own fixture, its own rising-peso
  // timer at its own x, and the same combat registration as plantBurrito().
  plantElote(slot) {
    const rect = this.addFoodSprite(slot, 'elote');
    const timer = this.time.addEvent({
      delay: ELOTE_GROW_INTERVAL_MS,
      startAt: ELOTE_GROW_INTERVAL_MS - ELOTE_FIRST_PESO_MS,
      loop: true,
      callback: () => this.spawnPeso(slot.x, { rising: true, lane: slot.lane }),
      callbackScope: this,
    });
    this.extraTimers.push(timer);
    this.plants.push({ x: slot.x, lane: slot.lane, hp: PLANT_MAX_HP, rect, productionTimer: timer, slot });
  }

  // Mesa (table) — a pure blocker, no attack and no income of its own:
  // no productionTimer at all (see destroyPlant()'s own guard just below
  // for why that field is now optional), just a much bigger hp than a
  // burrito/elote so it takes far longer for a monster to eat through.
  // Same this.plants registration and combat loop as every other plant —
  // "temporarily blocks the path" falls straight out of that, the same
  // way it does for the Wall-nut it's reskinning.
  plantTable(slot) {
    const rect = this.addFoodSprite(slot, 'table');
    this.plants.push({ kind: 'table', x: slot.x, lane: slot.lane, hp: TABLE_MAX_HP, rect, productionTimer: null, slot });
  }

  // A monster finished eating this one — remove its fixture/label/income
  // timer, drop it from `this.plants`, and reopen its slot so the player
  // can replant there (no refund, same as PvZ never refunding an eaten
  // plant). `productionTimer` is optional now — a planted Mesa has none
  // (see plantTable() above), since it doesn't shoot or grow pesos.
  destroyPlant(plant) {
    if (plant.productionTimer) plant.productionTimer.remove();
    this.tweens.killTweensOf(plant.rect);
    plant.rect.destroy();
    this.plants = this.plants.filter((p) => p !== plant);
    // Free EVERY monster eating it, not just the one that finished it off —
    // otherwise a second one keeps chewing on nothing and "destroys" it
    // again, stacking a duplicate slot on top.
    this.monsters.getChildren().forEach((monster) => {
      if (monster.attackingPlant !== plant) return;
      monster.attackingPlant = null;
      this.applyMonsterVelocity(monster);
    });
    this.buildSlotPlaceholder(plant.slot);
  }

  // Chile Explosivo — plants asleep under its dirt mound, can't
  // trigger at all until MINE_ARM_DELAY_MS later, when it pops up awake. See update()'s trap-contact check for what
  // "trigger" means (triggerMine()) — this method only ever builds the
  // fixture and schedules the arming.
  plantMine(slot) {
    const rect = this.addFoodSprite(slot, 'mine-idle');
    const mine = { x: slot.x, lane: slot.lane, rect, slot, kind: 'mine', armed: false };
    this.time.delayedCall(MINE_ARM_DELAY_MS, () => {
      if (!this.traps.includes(mine)) return; // already triggered, or the run ended, before it finished arming
      mine.armed = true;
      rect.setTexture('mine');
    });
    this.traps.push(mine);
  }

  // Molcajete — no arm delay (ready to smash the instant it's planted);
  // the cost instead lands on the NEXT one, via its long recharge.
  plantSmasher(slot) {
    const rect = this.addFoodSprite(slot, 'smasher');
    this.traps.push({ x: slot.x, lane: slot.lane, rect, slot, kind: 'smasher' });
  }

  // Shared by both trap kinds once they've gone off — tears down the
  // fixture/label and reopens the slot, same idea as destroyPlant() but
  // for the single-use traps array instead of the persistent plants one.
  removeTrap(trap) {
    this.traps = this.traps.filter((t) => t !== trap);
    trap.rect.destroy();
    this.buildSlotPlaceholder(trap.slot);
  }

  // An armed mine detonates against EVERY monster within
  // MINE_EXPLOSION_RADIUS of its own position, not just whichever one
  // walked into it — snapshotting the monster list first (`.slice()`)
  // since damageMonster() below can destroy several of them in this one
  // pass, which would otherwise mutate the live Arcade Physics group
  // array out from under this same loop.
  // `monster.lane === mine.lane` is a real correctness requirement, not
  // cosmetic — without it a mine would splash monsters in every lane
  // within x-radius, when a trap should only ever affect its own row.
  triggerMine(mine) {
    this.removeTrap(mine);
    this.showExplosion(mine.x, mine.lane);
    this.monsters.getChildren().slice().forEach((monster) => {
      if (monster.active && monster.lane === mine.lane && Math.abs(monster.x - mine.x) <= MINE_EXPLOSION_RADIUS) {
        this.damageMonster(monster, MINE_DAMAGE);
      }
    });
  }

  // A Molcajete only ever smashes the single monster that reached it —
  // no splash, unlike the mine.
  triggerSmasher(smasher, monster) {
    this.removeTrap(smasher);
    this.showSmash(smasher.x, smasher.lane);
    this.damageMonster(monster, SMASHER_DAMAGE);
  }

  // Brief VFX for the two trap kinds.
  showExplosion(x, lane) {
    const burst = this.add.circle(x, LANE_YS[lane], 10, 0xf97316, 0.85);
    this.tweens.add({
      targets: burst,
      radius: MINE_EXPLOSION_RADIUS,
      alpha: 0,
      duration: 350,
      onComplete: () => burst.destroy(),
    });
  }

  showSmash(x, lane) {
    const pow = this.add.image(x, LANE_YS[lane] - 10, 'pow').setDisplaySize(20, 20);
    this.tweens.add({
      targets: pow,
      displayWidth: 70,
      displayHeight: 70,
      alpha: 0,
      duration: 300,
      onComplete: () => pow.destroy(),
    });
  }

  abuelaToss() {
    this.abuela.setTexture('abuela-toss');
    this.tweens.add({ targets: this.abuela, y: ABUELA_Y - 5, duration: 110, yoyo: true, ease: 'Sine.Out' });
    this.time.delayedCall(450, () => this.abuela.setTexture('abuela'));
    this.spawnPeso(
      Phaser.Math.Between(ABUELA_TOSS_LANDING_MIN_X, ABUELA_TOSS_LANDING_MAX_X),
      { from: ABUELA_HAND, lane: Phaser.Math.Between(0, LANE_COUNT - 1) }
    );
  }

  // Shared by both peso sources (Abuela and the elote) — a coin appears,
  // can be tapped once to collect before it despawns. The elote's rises
  // straight up in place (`rising: true`). Abuela's leaves her hand (`from`)
  // in a genuine lob arc (see the non-`rising` branch below), landing at
  // whatever random `x` the caller already rolled.
  spawnPeso(x, { rising = false, from = null, lane = MIDDLE_LANE } = {}) {
    if (this.gameOver) return;
    const centerY = LANE_YS[lane];
    const startX = from ? from.x : x;
    const startY = from ? from.y : centerY + 4;
    const endY = rising ? centerY - 70 : centerY - 40;
    const peso = this.add.image(startX, startY, 'peso').setDisplaySize(30, 30).setInteractive({ useHandCursor: true });
    const restScale = peso.scaleX;
    let collected = false;

    const despawnTimer = this.time.delayedCall(PESO_LIFETIME_MS, () => {
      if (collected) return;
      this.tweens.add({
        targets: peso,
        alpha: 0,
        duration: 400,
        onComplete: () => peso.destroy(),
      });
    });

    peso.once('pointerdown', () => {
      if (collected) return;
      collected = true;
      despawnTimer.remove();
      this.pesos += PESO_VALUE;
      this.pesosText.setText(`Pesos: ${this.pesos}`);
      const collectedAtY = peso.y;
      peso.destroy();

      const popup = this.add.text(x, collectedAtY, `+${PESO_VALUE}`, {
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#fde047',
      }).setOrigin(0.5);
      this.tweens.add({
        targets: popup,
        y: popup.y - 30,
        alpha: 0,
        duration: 600,
        onComplete: () => popup.destroy(),
      });
    });

    if (rising) {
      this.tweens.add({
        targets: peso,
        x,
        y: endY,
        duration: 500,
        ease: 'Sine.Out',
      });
    } else {
      // A real lob arc instead of the old straight diagonal line + bounce
      // — x travels on its own tween across the whole 500ms flight while
      // y rises to a peak partway through and drops to the landing
      // height (two chained tweens), so the coin visibly leaves her
      // hand, arcs up, and comes back down. A quick "pop" scale-in on
      // spawn plus a brief scaleX squish mid-flight (mimicking a
      // spinning coin)
      // finish selling "just flung" rather than "slid in."
      const peakY = Math.min(startY, endY) - 50;
      peso.setScale(restScale * 0.6);
      this.tweens.add({ targets: peso, scale: restScale, duration: 150, ease: 'Back.Out' });
      this.tweens.add({
        targets: peso,
        x,
        duration: 500,
        ease: 'Sine.Out',
      });
      this.tweens.chain({
        targets: peso,
        tweens: [
          { y: peakY, duration: 220, ease: 'Sine.Out' },
          { y: endY, duration: 280, ease: 'Bounce.Out' },
        ],
      });
      this.tweens.add({
        targets: peso,
        scaleX: restScale * 0.3,
        duration: 60,
        yoyo: true,
        repeat: 2,
        delay: 180, // starts after the spawn pop tween finishes, so the two scale tweens never fight over scaleX
      });
    }
  }

  // Each wave's numbers come from these two — scheduleNextSpawn() is the
  // only thing that bumps `this.wave`, right as a labeled stage begins;
  // spawnMonster() just asks these for "what should a monster be right
  // now."
  currentMonsterHp() {
    return Math.min(MAX_MONSTER_HP, BASE_MONSTER_HP + (this.wave - 1) * HP_INCREMENT_PER_WAVE);
  }

  currentMonsterSpeed() {
    return Math.min(MAX_MONSTER_SPEED, BASE_MONSTER_SPEED + (this.wave - 1) * SPEED_INCREMENT_PER_WAVE);
  }

  nextMonsterKind() {
    if (this.stageSpawnIndex === 0 || !this.lineup.length) {
      const stage = this.schedule[this.scheduleIndex] || this.schedule.at(-1);
      this.lineup = Phaser.Utils.Array.Shuffle([...stage.lineup]);
    }
    return this.lineup.pop();
  }

  // Everything a food or trap can aim at: not a tunnelling Ciguapa or a Duende
  // still in the air.
  reachableMonsters() {
    return this.monsters.getChildren().filter((m) => !m.untouchable);
  }

  spawnMonster(kind = this.nextMonsterKind()) {
    if (this.gameOver) return;
    const { hp, hpBonus = 0, hatHp = 0, speedFactor = 1, artSize = MONSTER_ART_SIZE } = MONSTER_KINDS[kind];
    const lane = Phaser.Utils.Array.GetRandom(this.lanes);
    const monster = this.add.sprite(FIELD_X + 840, LANE_YS[lane], kind).setDisplaySize(artSize, artSize);
    monster.lane = lane;
    this.physics.add.existing(monster);
    // A body is sized in the texture's own pixels, then scaled with the
    // sprite. Set once: hit and contact distance stay the same whichever
    // damage stage is showing.
    const bodyRadius = MONSTER_RADIUS / monster.scaleX;
    monster.body.setCircle(bodyRadius, monster.width / 2 - bodyRadius, monster.height / 2 - bodyRadius);
    monster.kind = kind;
    monster.hatHp = hatHp;
    monster.toughness = 1;
    monster.nextPowerAt = 0;
    monster.damageStage = 0;
    monster.stepOffset = Math.random() * 1000; // so a wave doesn't waddle in unison
    monster.untouchable = false;
    monster.busy = false; // hopping or resting: not walking, not eating
    monster.direction = -1;
    monster.phase = null;
    monster.hp = hp ?? this.currentMonsterHp() + hpBonus;
    monster.maxHp = monster.hp;
    // Stored on the monster (not re-read from currentMonsterSpeed() later)
    // so that resuming after it finishes eating a plant always restores
    // THIS monster's own spawn-time speed, even if a later wave has since
    // escalated the "current" speed for newly-spawned monsters.
    monster.speed = this.currentMonsterSpeed() * speedFactor;
    monster.attackingPlant = null;
    monster.attackCooldown = 0;
    monster.chilledUntil = 0;
    this.drawMonsterDamage(monster);
    // Add to the group BEFORE setting velocity — Arcade Physics Group.add()
    // resets a body's velocity back to 0 as part of hooking the child in,
    // so setting it beforehand gets silently wiped and the monster never
    // actually moves (it just sits frozen at its spawn point forever).
    this.monsters.add(monster);
    if (kind === 'ciguapa') {
      monster.untouchable = true;
      monster.setTexture('dirt').setDepth(-4);
      monster.walkSpeed = monster.speed;
      monster.speed = CIGUAPA_TUNNEL_SPEED;
    } else if (kind === 'duende') {
      monster.untouchable = true;
      monster.speed = 0;
      monster.setPosition(monster.x, -80).setDepth(5);
    }
    this.applyMonsterVelocity(monster);
  }

  chillFactor(monster) {
    return monster.chilledUntil ? ICE_SLOW_FACTOR : 1;
  }

  applyMonsterVelocity(monster) {
    monster.body.setVelocityX(monster.attackingPlant || monster.busy ? 0 : monster.direction * monster.speed * this.chillFactor(monster));
  }

  // Re-hitting an already-chilled monster only refreshes the timer.
  chillMonster(monster) {
    monster.chilledUntil = this.time.now + ICE_SLOW_MS;
    this.applyMonsterVelocity(monster);
    this.drawMonsterDamage(monster);
  }

  thawMonster(monster) {
    monster.chilledUntil = 0;
    this.applyMonsterVelocity(monster);
    this.drawMonsterDamage(monster);
  }

  // Swaps a monster to the drawing for its current HP fraction. Purely
  // cosmetic — called right after spawn, after every hit it survives, and
  // whenever it's chilled or thawed.
  drawMonsterDamage(monster) {
    const fraction = Phaser.Math.Clamp(monster.hp / monster.maxHp, 0, 1);
    // >= so HP landing exactly on a boundary still reads as the healthier
    // stage.
    const stage = Math.max(0, MONSTER_DAMAGE_STAGES.findIndex((s) => fraction >= s.minFraction));
    let art = monster.kind + MONSTER_DAMAGE_STAGES[stage].suffix;
    if (monster.hatHp > 0) art = monster.hatHp > MONSTER_KINDS[monster.kind].hatHp / 2 ? 'sombreron-hatted' : 'sombreron-hatted-torn';
    monster.setTexture(art);
    if (monster.chilledUntil) monster.setTint(CHILL_TINT);
    else if (monster.toughness > 1) monster.setTint(SILBON_THIRDS.find((t) => t.toughness === monster.toughness).tint);
    else monster.clearTint();
    if (stage > monster.damageStage) this.dropPiece(monster, `${monster.kind}-arm`);
    monster.damageStage = stage;
  }

  dropPiece(monster, texture, size = 46) {
    const arm = this.add.image(monster.x, monster.y, texture).setDisplaySize(size, size);
    this.tweens.add({ targets: arm, x: monster.x + 22, angle: 200, duration: 450 });
    this.tweens.add({ targets: arm, y: monster.y + 34, duration: 450, ease: 'Bounce.Out' });
    this.tweens.add({ targets: arm, alpha: 0, delay: 700, duration: 300, onComplete: () => arm.destroy() });
  }

  // A waddle while walking, quicker chomping nods while eating.
  animateMonster(monster) {
    const t = (this.time.now + monster.stepOffset) * this.chillFactor(monster);
    monster.setAngle(monster.attackingPlant ? -4 + 6 * Math.sin(t / 70) : 4 * Math.sin(t / 190));
  }

  // The monsters that do more than walk and eat.
  updateMonsterPower(monster, delta) {
    switch (monster.kind) {
      case 'silbon': return this.updateSilbon(monster);
      case 'llorona': return this.updateLlorona(monster);
      case 'cegua': return this.updateCegua(monster);
      case 'patasola': return this.updatePatasola(monster, delta);
      case 'duende': return this.updateDuende(monster);
      case 'ciguapa': return this.updateCiguapa(monster);
      case 'carreta': return this.updateCarreta(monster);
      default: return undefined;
    }
  }

  updateSilbon(monster) {
    if (monster.x > LAWN_RIGHT) return;
    const { toughness } = SILBON_THIRDS.find((third) => monster.x >= third.minX);
    if (toughness > monster.toughness) {
      monster.toughness = toughness;
      this.drawMonsterDamage(monster);
      this.flashMessage(monster.x, monster.y + 45, `¡x${toughness}!`, '#fde047');
    }
    if (this.time.now >= monster.nextPowerAt) {
      monster.nextPowerAt = this.time.now + SILBON_WHISTLE_MS;
      this.showWhistle(monster);
    }
  }

  updateLlorona(monster) {
    if (monster.x > LAWN_RIGHT) return;
    if (!monster.nextPowerAt) monster.nextPowerAt = this.time.now + LLORONA_FIRST_CRY_MS;
    if (this.time.now < monster.nextPowerAt) return;
    monster.nextPowerAt = this.time.now + LLORONA_CRY_EVERY_MS;
    this.silencedUntil[monster.lane] = this.time.now + LLORONA_SILENCE_MS;
    this.showCry(monster);
  }

  // The horse face comes out (and she bolts) once she's lost a third of her HP.
  updateCegua(monster) {
    if (monster.phase || monster.damageStage === 0) return;
    monster.phase = 'horse';
    monster.speed *= CEGUA_RAGE_FACTOR;
    this.applyMonsterVelocity(monster);
    this.flashMessage(monster.x, monster.y + 45, '¡Sorpresa!');
  }

  startHop(monster, target) {
    monster.busy = true;
    monster.hop = { fromX: monster.x, toX: target.x - 10, progress: 0 };
    this.applyMonsterVelocity(monster);
  }

  updatePatasola(monster, delta) {
    const { hop } = monster;
    if (hop) {
      hop.progress = Math.min(1, hop.progress + (delta * this.chillFactor(monster)) / PATASOLA_HOP_MS);
      monster.setPosition(
        Phaser.Math.Linear(hop.fromX, hop.toX, hop.progress),
        LANE_YS[monster.lane] - 55 * Math.sin(Math.PI * hop.progress)
      );
      if (hop.progress < 1) return;
      monster.y = LANE_YS[monster.lane];
      monster.hop = null;
      monster.nextPowerAt = this.time.now + PATASOLA_REST_MS;
    } else if (monster.busy && this.time.now >= monster.nextPowerAt) {
      monster.busy = false;
      this.applyMonsterVelocity(monster);
    }
  }

  // Aims at a food (a bullseye warns the player), drops onto it, holds on for a
  // moment while he can be shot, then flies off with it.
  updateDuende(monster) {
    const { prey } = monster;
    const now = this.time.now;
    const preyGone = prey && !this.plants.includes(prey);

    if (!monster.phase || (monster.phase === 'aim' && preyGone)) {
      monster.marker?.destroy();
      const taken = this.monsters.getChildren().map((m) => m !== monster && m.prey);
      const next = Phaser.Utils.Array.GetRandom(this.plants.filter((p) => !taken.includes(p)));
      if (!next) {
        this.leaveField(monster);
        return;
      }
      monster.prey = next;
      monster.lane = next.lane;
      monster.setPosition(next.x + 12, -80);
      monster.marker = this.add.image(next.x, LANE_YS[next.lane], 'target').setDisplaySize(60, 60).setDepth(4);
      this.tweens.add({ targets: monster.marker, angle: 90, alpha: 0.5, duration: 500, yoyo: true, repeat: -1 });
      monster.phase = 'aim';
      monster.nextPowerAt = now + DUENDE_AIM_MS;
      return;
    }
    if (now < monster.nextPowerAt && !(monster.phase === 'grab' && preyGone)) return;

    if (monster.phase === 'aim') {
      monster.phase = 'drop';
      monster.nextPowerAt = now + DUENDE_MOVE_MS;
      this.tweens.add({ targets: monster, y: LANE_YS[monster.lane] - 14, duration: DUENDE_MOVE_MS - 50, ease: 'Quad.In' });
    } else if (monster.phase === 'drop') {
      monster.phase = 'grab';
      monster.nextPowerAt = now + DUENDE_GRAB_MS;
      monster.untouchable = false;
      monster.marker.destroy();
      this.flashMessage(monster.x, monster.y + 35, '¡Es mío!', '#fde047');
    } else if (monster.phase === 'grab') {
      monster.phase = 'leave';
      monster.nextPowerAt = now + DUENDE_MOVE_MS;
      monster.untouchable = true;
      const flying = [monster];
      if (!preyGone) {
        flying.push(this.add.image(prey.x, LANE_YS[prey.lane], prey.rect.texture.key).setDisplaySize(50, 50).setDepth(4));
        this.destroyPlant(prey);
      }
      this.tweens.add({ targets: flying, y: -90, duration: DUENDE_MOVE_MS - 50, ease: 'Quad.In', onComplete: () => flying[1]?.destroy() });
    } else {
      this.leaveField(monster);
    }
  }

  // Tunnels under the whole row, comes up by the house and eats her way back
  // out. She never enters the house, and leaves if nobody beats her.
  updateCiguapa(monster) {
    if (monster.untouchable && monster.x <= CIGUAPA_SURFACE_X) {
      monster.untouchable = false;
      monster.direction = 1;
      monster.speed = monster.walkSpeed;
      monster.setDepth(0).setFlipX(true);
      this.drawMonsterDamage(monster);
      this.applyMonsterVelocity(monster);
      this.flashMessage(monster.x + 25, monster.y + 45, '¡Por detrás!');
    } else if (monster.direction > 0 && monster.x > LAWN_RIGHT + 60) {
      this.leaveField(monster);
    }
  }

  updateCarreta(monster) {
    const nopal = this.nopales.find((n) => n.lane === monster.lane && Math.abs(n.x - monster.x) <= CARRETA_NOPAL_REACH);
    if (!nopal) return;
    this.removeNopal(nopal);
    this.showSmash(nopal.x, nopal.lane);
    this.flashMessage(nopal.x, monster.y + 45, '¡Se ponchó!', '#fde047');
    this.damageMonster(monster, SMASHER_DAMAGE);
  }

  // Gone without being beaten, so it doesn't count as a kill.
  leaveField(monster) {
    monster.destroy();
    this.checkLevelCleared();
  }

  isSilenced(lane) {
    return this.time.now < this.silencedUntil[lane];
  }

  // Backwards, as in the legend: the whistle is big far away and faint up close.
  showWhistle(monster) {
    const size = Phaser.Math.Linear(10, 34, Phaser.Math.Clamp((monster.x - FIELD_X) / (LAWN_RIGHT - FIELD_X), 0, 1));
    const note = this.add.image(monster.x - 30, monster.y - 30, 'note').setDisplaySize(size, size);
    this.tweens.add({ targets: note, x: note.x - 40, y: note.y - 26, alpha: 0, angle: -20, duration: 1200, onComplete: () => note.destroy() });
  }

  showCry(monster) {
    this.flashMessage(monster.x, monster.y + 45, '¡Ay, mis hijos!', '#bfdbfe');
    for (let i = 0; i < 6; i++) {
      const tear = this.add.image(monster.x - 20, monster.y - 14, 'tear').setDisplaySize(16, 16);
      this.tweens.add({
        targets: tear,
        x: FIELD_X + 60,
        y: monster.y + Phaser.Math.Between(-24, 24),
        alpha: 0.2,
        delay: i * 90,
        duration: 700,
        onComplete: () => tear.destroy(),
      });
    }
  }

  // Which way a shooter at `x` should face: 1 ahead, -1 behind (a Patasola that
  // hopped over it, a Ciguapa), 0 for nobody in the row. Nearest one wins.
  aimDirection(x, lane) {
    const nearest = this.reachableMonsters()
      .filter((m) => m.lane === lane)
      .sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
    if (!nearest) return 0;
    return nearest.x > x ? 1 : -1;
  }

  // Only fires while there's something in its row, so a planted shooter reads
  // as "defending," not idly spraying at nothing.
  fireProjectile(x, lane, sourceSprite, kind = 'bean') {
    if (this.gameOver) return;
    const direction = this.aimDirection(x, lane);
    if (!direction) return;
    this.launchProjectile(kind, x + 32 * direction, LANE_YS[lane], lane, direction > 0 ? 0 : 180);
    if (!sourceSprite) return;
    sourceSprite.setFlipX(direction < 0);
    this.playFireAnim(sourceSprite);
  }

  // `kind` doubles as the texture key.
  launchProjectile(kind, x, y, lane, angleDeg = 0) {
    const projectile = this.add.sprite(x, y, kind);
    projectile.kind = kind;
    projectile.lane = lane;
    projectile.startX = x;
    projectile.damage = PROJECTILE_DAMAGE;
    this.physics.add.existing(projectile);
    projectile.body.setCircle(PROJECTILE_RADIUS, projectile.width / 2 - PROJECTILE_RADIUS, projectile.height / 2 - PROJECTILE_RADIUS);
    // Same ordering rule as spawnMonster() above — group.add() resets velocity.
    this.projectiles.add(projectile);
    const angle = Phaser.Math.DegToRad(angleDeg);
    projectile.body.setVelocity(Math.cos(angle) * PROJECTILE_SPEED, Math.sin(angle) * PROJECTILE_SPEED);
    if (kind === 'juice') projectile.setRotation(angle).setScale(1.5);
    else projectile.body.setAngularVelocity(720);
    if (kind === 'ice') projectile.setTint(Phaser.Math.RND.pick(ICE_FLAVORS));
    return projectile;
  }

  // A bean catches fire for double damage; a scoop of ice melts and loses its
  // chill, same as PvZ's Torchwood does to a Snow Pea's shot. Lime juice is
  // unaffected.
  passThroughFajita(projectile) {
    if (projectile.kind === 'bean') {
      projectile.kind = 'bean-fire';
      projectile.setTexture('bean-fire').setScale(1.3);
      projectile.damage *= FIRE_DAMAGE_MULTIPLIER;
    } else if (projectile.kind === 'ice') {
      projectile.kind = 'water';
      projectile.setTint(0xbfdbfe).setScale(0.7);
    }
  }

  // A quick squash-and-stretch "fire" pulse for a planted sprite — no
  // sprite sheet, no extra art, just a tween on the single static image:
  // an anticipation squash, a forward punch/stretch (the "release"), then
  // a springy recover back to rest. Works off whatever base scale/position
  // the sprite stashed on itself right after `setDisplaySize()` (see
  // plantBurrito()), so it always has a real rest-state to spring back
  // to regardless of how that sprite was sized. A real multi-frame
  // throwing-arm animation is future work, once there's a consistent
  // frame set to animate from — this is the cheap, art-free first pass.
  playFireAnim(sprite) {
    if (!sprite?.active) return;
    this.tweens.chain({
      targets: sprite,
      tweens: [
        { scaleX: sprite.baseScaleX * 0.85, scaleY: sprite.baseScaleY * 1.15, x: sprite.baseX - 3, duration: 120, ease: 'Sine.In' },
        { scaleX: sprite.baseScaleX * 1.2, scaleY: sprite.baseScaleY * 0.85, x: sprite.baseX + 6, duration: 90, ease: 'Sine.Out' },
        { scaleX: sprite.baseScaleX, scaleY: sprite.baseScaleY, x: sprite.baseX, duration: 180, ease: 'Back.Out' },
      ],
    });
  }

  handleHit(projectile, monster) {
    // One shot can overlap two bunched-up monsters in the same physics step.
    if (!projectile.active || !monster.active) return;
    const { kind, damage } = projectile;
    projectile.destroy();
    this.damageMonster(monster, damage);
    if (kind === 'ice' && monster.active) this.chillMonster(monster);
  }

  // Shared kill/survive logic, factored out of handleHit() so the two
  // traps (triggerMine()/triggerSmasher()) can deal their own one-shot
  // damage through the exact same path a projectile hit already uses,
  // rather than a second copy of the kill-check/score/damage-redraw.
  damageMonster(monster, amount) {
    if (monster.untouchable) return;
    let damage = amount / monster.toughness;
    if (monster.hatHp > 0) {
      const absorbed = Math.min(monster.hatHp, damage);
      monster.hatHp -= absorbed;
      damage -= absorbed;
      if (monster.hatHp <= 0) this.dropPiece(monster, 'sombrero', 72);
    }
    monster.hp -= damage;
    if (monster.hp <= 0) this.defeat(monster);
    else this.drawMonsterDamage(monster);
  }

  defeat(monster) {
    monster.marker?.destroy(); // a Duende still taking aim
    monster.destroy();
    this.killCount += 1;
    this.scoreText.setText(`Derrotados: ${this.killCount}`);
    this.checkLevelCleared();
  }

  // Win condition, Dec 2026 (replaces the old flat KILL_TARGET) — Scott's
  // own framing: "once the field is cleared, you pass the level," meaning
  // specifically the field after the FINAL big wave, not just any fixed
  // kill count. Checked after every kill (handleHit()) and once more right
  // when the schedule itself runs out (scheduleNextSpawn()), in case the
  // field already happened to be clear at that exact instant — the level
  // is only actually won once every stage's monsters have been spawned
  // AND none remain alive.
  checkLevelCleared() {
    if (this.allMonstersSpawned && this.monsters.getChildren().length === 0) {
      this.winGame();
    }
  }

  update(time, delta) {
    if (this.gameOver) return;

    // Re-rendered every frame once the battle's underway so a greyed-out
    // mine/smasher box's cooldown countdown actually ticks down live,
    // same as it used to show in the old per-slot menu.
    if (this.battleStarted) {
      this.renderLoadoutSidebar();
      this.renderChanclaButton();
    }

    this.plants.filter((p) => p.kind === 'quesadilla').forEach((p) => this.updateQuesadilla(p));

    this.plants.filter((p) => p.shooter).forEach((p) => {
      if (this.isSilenced(p.lane)) p.rect.setTint(SILENCED_TINT);
      else p.rect.clearTint();
    });

    // Snapshotted before iterating — triggerMine()'s splash can destroy
    // several monsters in one pass (not just the one that stepped on
    // it), which would otherwise mutate the live Arcade Physics group
    // array out from under this very loop.
    const activeMonsters = this.monsters.getChildren().slice();

    activeMonsters.forEach((monster) => {
      if (!monster.active) return; // destroyed earlier in this same pass, e.g. by another mine's splash
      if (monster.chilledUntil && this.time.now >= monster.chilledUntil) this.thawMonster(monster);
      this.animateMonster(monster);
      this.updateMonsterPower(monster, delta);
      if (!monster.active || monster.untouchable || monster.busy || monster.kind === 'duende') return;

      const inReach = (thing) => {
        const distance = (thing.x - monster.x) * monster.direction;
        return thing.lane === monster.lane && distance >= 0 && distance <= PLANT_CONTACT_MARGIN;
      };
      const nearest = (a, b) => Math.abs(a.x - monster.x) - Math.abs(b.x - monster.x);

      if (monster.attackingPlant) {
        // Already stopped, chewing through a planted defense — tick its
        // attack cooldown down by real elapsed time rather than a Phaser
        // TimerEvent, so there's nothing per-monster to clean up later.
        monster.attackCooldown -= delta * this.chillFactor(monster);
        if (monster.attackCooldown <= 0) {
          monster.attackCooldown = PLANT_ATTACK_INTERVAL_MS;
          monster.attackingPlant.hp -= PLANT_ATTACK_DAMAGE;
          if (monster.attackingPlant.hp <= 0) {
            this.destroyPlant(monster.attackingPlant);
          }
        }
      } else {
        // Traps (an armed Chile Explosivo or a Molcajete) take priority
        // over a normal plant at the same spot — a monster that steps on
        // one never gets the chance to start eating a plant there
        // instead, since the whole point is it goes off first. An
        // unarmed mine is excluded here, same as PvZ's own unarmed
        // potato mine — a monster just walks straight over it with zero
        // effect until it's had its moment to prime.
        const trap = this.traps
          .filter((t) => inReach(t) && (t.kind !== 'mine' || t.armed))
          .sort(nearest)[0];
        if (trap) {
          if (trap.kind === 'mine') this.triggerMine(trap);
          else this.triggerSmasher(trap, monster);
          return;
        }

        // Not currently blocked — see if it has just reached a live
        // planted defense (one at or just ahead of its current x, within
        // contact range). Pick the closest if more than one somehow
        // qualifies.
        const target = this.plants.filter(inReach).sort(nearest)[0];
        if (target && monster.kind === 'carreta') {
          this.showSmash(target.x, target.lane);
          this.destroyPlant(target);
        } else if (target && monster.kind === 'patasola' && target.kind !== 'table') {
          this.startHop(monster, target);
        } else if (target) {
          monster.attackingPlant = target;
          monster.attackCooldown = PLANT_ATTACK_INTERVAL_MS;
          monster.body.setVelocityX(0);
        }
      }

      // A monster only reaches MONSTER_REACH_X (right by Abuela's house)
      // once every planted defense in its path has either never existed
      // (an empty slot) or been destroyed — there's no longer a
      // permanent fixture carved out as an exception.
      if (!monster.attackingPlant && !monster.busy && monster.direction < 0 && monster.x <= MONSTER_REACH_X) {
        this.endGame(monster);
      }
    });

    const fajitas = this.plants.filter((p) => p.kind === 'fajita');
    this.projectiles.getChildren().slice().forEach((projectile) => {
      const { x, y } = projectile;
      if (x > FIELD_X + 850 || x < FIELD_X + 10 || y < 95 || y > 585) {
        projectile.destroy();
        return;
      }
      if (fajitas.some((f) => f.lane === projectile.lane && projectile.startX < f.x && x >= f.x - FAJITA_IGNITE_LEAD)) {
        this.passThroughFajita(projectile);
      }
    });
  }

  // Shared teardown for both ways a run can end (defeat or victory) —
  // stops every gameplay timer, closes any open plant menu/loadout
  // picker, and freezes physics. The `gameOver` guard means whichever
  // outcome gets here FIRST wins — a kill that both clears the level and
  // happens the same tick a monster reaches Abuela's house can't show
  // both overlays.
  stopGameplay() {
    if (this.gameOver) return false;
    this.gameOver = true;
    if (this.spawnTimer) this.spawnTimer.remove();
    this.abuelaTimer.remove();
    this.extraTimers.forEach((timer) => timer.remove());
    this.selectedPlantKind = null;
    this.closeLoadoutPicker();
    this.physics.pause();
    return true;
  }

  showPesosReunidos(x, y) {
    const text = this.add.text(x + 13, y, `Pesos reunidos: ${this.pesos}`, {
      fontSize: '16px',
      color: '#f59e0b',
    }).setOrigin(0.5);
    this.add.image(text.x - text.width / 2 - 15, y, 'peso').setDisplaySize(20, 20);
  }

  endGame(monster) {
    if (!this.stopGameplay()) return;
    const cx = FIELD_X + 400;

    // Scoped to this one rectangle's own bounds, not the global input
    // manager — the Loadout sidebar is always-visible/interactive,
    // including on this exact screen, so a plain `this.input.once(...)`
    // here would wrongly restart the run if the player clicked a
    // loadout box while looking at the defeat screen.
    const overlay = this.addFieldShade(0.65).setInteractive({ useHandCursor: true });
    this.add.text(cx, 255, `¡${MONSTER_KINDS[monster.kind].name} llegó a la casa de Abuela!`, {
      fontSize: '26px',
      fontStyle: 'bold',
      color: '#ffffff',
    }).setOrigin(0.5);
    this.add.text(cx, 295, `Nivel ${levelName(this.level)} — Derrotados: ${this.killCount}`, {
      fontSize: '18px',
      color: '#f87171',
    }).setOrigin(0.5);
    this.showPesosReunidos(cx, 325);
    this.add.text(cx, 360, 'Toca para intentarlo otra vez', {
      fontSize: '16px',
      color: '#94a3b8',
    }).setOrigin(0.5);

    overlay.once('pointerdown', () => this.restartAt(this.level));
  }

  // Victory — see checkLevelCleared()'s own comment for the mechanism
  // (every scheduled monster spawned AND the field is empty), replacing
  // the earlier flat KILL_TARGET per Scott's "once the field is cleared,
  // you pass the level" framing.
  winGame() {
    if (!this.stopGameplay()) return;
    const cx = FIELD_X + 400;
    const isLast = this.level === LEVEL_COUNT;
    const nextWorld = worldOf(this.level) + 1;
    const firstTime = this.level + 1 > this.maxLevel;
    if (firstTime) this.unlockLevel(this.level + 1);
    const worldWon = stepOf(this.level) === STEPS;
    // The next world may still be waiting for points.
    const shut = !isLast && worldWon && !this.isAdmin && furthestLevel(this.keyState()) < this.level + 1;
    const nextLevel = isLast || shut ? this.level : this.level + 1;
    // Beating a world turns one of its food's two keys.
    const food = (firstTime || shut) && worldWon ? foodOfWorld(worldOf(this.level)) : null;

    // Same overlay-scoped restart listener as endGame() above, for the
    // same reason — the sidebar stays clickable on the victory screen too.
    const overlay = this.addFieldShade(0.65).setInteractive({ useHandCursor: true });
    const line = (y, content, size, color, style = 'normal') => this.add.text(cx, y, content, { fontSize: `${size}px`, fontStyle: style, color, align: 'center' }).setOrigin(0.5);
    line(170, worldWon ? `¡Ganaste el mundo ${worldOf(this.level)}!` : `¡Ganaste el nivel ${levelName(this.level)}!`, 28, '#4ade80', 'bold');
    line(205, `Derrotados: ${this.killCount}`, 18, '#86efac');
    this.showPesosReunidos(cx, 232);
    const preview = (x, heading, texture, name, color, alpha = 1) => {
      line(275, heading, 16, '#cbd5e1').setX(x);
      this.add.image(x, 345, texture).setDisplaySize(110, 110).setAlpha(alpha);
      line(415, name, 20, color, 'bold').setX(x);
    };
    if (food) {
      const { points } = this.isAdmin ? { points: 0 } : this.missing(food);
      const x = cx - 145;
      preview(x, points ? 'Una llave de dos para...' : '¡Ganaste una comida!', textureFor(food), PLANT_CATALOG[food].name, points ? '#cbd5e1' : '#4ade80', points ? 0.45 : 1);
      if (points) {
        this.add.image(x + 42, 385, 'lock').setDisplaySize(30, 30);
        line(442, `Te faltan ${points.toLocaleString('en-US')} puntos`, 14, '#fde047').setX(x);
      }
    }
    if (isLast) {
      line(340, '¡Venciste a todos los monstruos!', 24, '#fde047', 'bold');
      line(380, 'Abuela te invita a comer.', 16, '#cbd5e1');
      line(440, 'Toca para seguir jugando', 16, '#ffffff', 'bold');
    } else if (shut) {
      const kind = starOf(this.level + 1);
      preview(cx + 145, `Mundo ${nextWorld}, cerrado`, kind === 'sombreron' ? 'sombreron-hatted' : kind, MONSTER_KINDS[kind].name, '#cbd5e1', 0.45);
      this.add.image(cx + 187, 385, 'lock').setDisplaySize(30, 30);
      line(470, 'Gana puntos en el sitio y se abren los dos.', 15, '#fde047');
      line(505, 'Toca para seguir', 16, '#ffffff', 'bold');
    } else {
      const kind = starOf(nextLevel);
      let heading = `En el ${levelName(nextLevel)} vienen más`;
      if (isNewAt(nextLevel)) heading = `En el ${levelName(nextLevel)} llega...`;
      else if (worldWon) heading = `Ahora, el mundo ${worldOf(nextLevel)}`;
      preview(food ? cx + 145 : cx, heading, kind === 'sombreron' ? 'sombreron-hatted' : kind, MONSTER_KINDS[kind].name, '#fde047');
      line(485, 'Toca para seguir', 16, '#ffffff', 'bold');
    }

    overlay.once('pointerdown', () => this.restartAt(nextLevel));
  }

  // Skipped if the saved progress never loaded, so a bad connection can't
  // overwrite a higher level with a lower one.
  unlockLevel(level) {
    this.maxLevel = level;
    if (!this.progressLoaded) return;
    saveLevel(this.uid, level).catch((err) => {
      console.error('Comida contra Cultura: failed to save level', err);
    });
  }

  restartAt(level) {
    this.scene.restart({ uid: this.uid, level, maxLevel: this.maxLevel });
  }
}
