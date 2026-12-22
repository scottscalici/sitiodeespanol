import Phaser from 'phaser';
import { fetchLoadout, saveLoadout, TOTAL_LOADOUT_SLOTS, DEFAULT_UNLOCKED_SLOTS } from '../../utils/comidaCulturaLoadout';
import burritoArtUrl from './assets/burrito.png';
import { createPlaceholderTextures } from './placeholderArt';

// Comida contra Cultura — first-step mechanics prototype (see
// docs/comida-contra-cultura.md). Only the burrito has real art so far;
// newer foods use code-drawn stand-ins (placeholderArt.js), older ones a
// colored square + emoji, and the Chupacabras is a circle.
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
// loadout + unlocked-slot count persist to the student's own account
// (Scott's choice over browser-local storage, since he wants this to
// follow a student across devices).
export const SIDEBAR_WIDTH = 170;
// The x position of the leftmost lane slot — right in front of Abuela's
// house. This used to also be where a free, permanent taco fixture
// stood; since Dec 2026 (see "Planting" below) every slot, including
// this one, starts empty and has to be planted like any other.
export const LANE_START_X = SIDEBAR_WIDTH + 80;
const FIRE_INTERVAL_MS = 800;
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
const LEVEL_SCHEDULE = [
  { kind: 'steady', count: 5, initialDelayMs: 20000, intervalMs: 10000 },
  { kind: 'steady', count: 8, intervalMs: 5000 },
  { kind: 'steady', count: 5, intervalMs: 200, label: '¡Oleada 1!' },
  { kind: 'steady', count: 10, intervalMs: 5000 },
  { kind: 'steady', count: 15, intervalMs: 2700, label: '¡Oleada Final!', final: true },
];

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
// much slower baseline. See LEVEL_SCHEDULE's own Dec 21 comment above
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
// `startX` option lets a coin travel horizontally (in from
// ABUELA_HOUSE_X) as well as vertically, landing at a random x each
// time — the elote's own rising coin keeps `startX` defaulted to `x`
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
// same direction as the new BURRITO_RECHARGE_MS fix, both aimed at the
// same "too easy, too fast" report.
const PESO_VALUE = 25;
const PESO_LIFETIME_MS = 6000;
const ABUELA_DROP_INTERVAL_MS = 7000;
const ELOTE_GROW_INTERVAL_MS = 9000;
const ABUELA_HOUSE_X = SIDEBAR_WIDTH + 46;
const ABUELA_TOSS_LANDING_MIN_X = SIDEBAR_WIDTH + 170;
const ABUELA_TOSS_LANDING_MAX_X = SIDEBAR_WIDTH + 740;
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
// from the plant-combat margin entirely and tying it to Abuela's own
// position instead, with a small buffer of its own: a monster must now
// get all the way down to just past her label before the house falls,
// genuinely travelling past slot 1's position (defended or not) first.
const MONSTER_REACH_X = ABUELA_HOUSE_X + 20; // 66 — comfortably below LANE_START_X (80), so slot 1 always finishes engaging before this fires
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
// Buy-cooldown, Dec 21, later the same day — Scott played the select-
// then-place version and reported "I can't find that sweet spot of it
// being challenging... I'm not sure if it's because I can get the
// burrito so quickly." Root cause: the burrito had NO recharge at all —
// cost was the only thing gating how many a player could stack back to
// back, so with enough pesos saved up a lane could be fully walled off
// instantly. The real Peashooter (our closest PvZ analog, since it's the
// basic 100-sun shooter) sits in the game's cheap "Fast" recharge tier
// (~7.5s before another is buyable) — the same tier MINE_RECHARGE_MS
// below already uses, so this reuses that exact value rather than
// inventing a third number. A first guess, not tuned/confirmed with
// Scott yet — same "hardcoded until the shape settles" posture as every
// other economy constant on this page. Starts counting the instant a
// burrito is PLANTED (see plantBurrito()), same "recharge starts on
// purchase" convention as the mine/Molcajete. Elote deliberately left
// untouched — Scott's report was specifically about the burrito.
const BURRITO_RECHARGE_MS = 7000;
const ELOTE_COST = 75;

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
// slot in its path. Numbers below are a first guess (a planted item has
// roughly as much HP as an early-wave monster, dies in ~3 hits), not
// tuned/confirmed with Scott yet.
const PLANT_MAX_HP = 30;
const PLANT_ATTACK_DAMAGE = 10;
const PLANT_ATTACK_INTERVAL_MS = 700;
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
// Costs/timings are a first guess, not tuned/confirmed with Scott yet —
// same "hardcoded until the shape settles" posture as every other
// economy constant on this page.
const MINE_COST = 25;
const MINE_ARM_DELAY_MS = 3500; // can't trigger until it's had a moment to "heat up," same as a real potato mine
const MINE_EXPLOSION_RADIUS = 70; // splash damage to every monster within this many px, not just whichever one triggered it
const MINE_DAMAGE = 999; // comfortably more than any monster's HP at any wave — a guaranteed kill, mine or smasher alike
// Buy-cooldown, Dec 21 — Scott's follow-up: "we can't just buy the
// peppers whenever we want... even though they're cheap, they take a
// while to respawn." Looked up the real Plants vs. Zombies numbers
// before guessing: the Potato Mine arms in ~15s and sits in the game's
// cheap "Fast" recharge tier (~7.5s before another is buyable); Squash
// has no arm delay but a genuinely long "Slow" recharge (~30s) before a
// 2nd one can be bought — about a 4x gap between the two. Our own game
// already runs on compressed timings (everything here is faster than
// real PvZ), so rather than copy the literal seconds, MINE_RECHARGE_MS
// keeps that same ~4x-shorter-than-Molcajete ratio against
// SMASHER_RECHARGE_MS below. Starts counting the instant a mine is
// BOUGHT, same as the Molcajete's own recharge — not tied to the
// separate MINE_ARM_DELAY_MS above, which only gates when an already-
// planted mine can detonate, not when you can buy the next one.
const MINE_RECHARGE_MS = 7000;
const SMASHER_COST = 50;
const SMASHER_DAMAGE = 999;
// The recharge is on PLANTING a new Molcajete, not on the smash itself —
// matches Scott's own framing ("it takes quite a while for you to be
// able to plant another one") and PvZ's own Squash, whose long recharge
// starts the instant you pick a new one to plant, not after it's used.
// One shared cooldown for the whole lane (not per-slot) — there's only
// ever one Molcajete "in reserve" at a time regardless of how many
// slots are open. Same "one shared cooldown for the whole lane" posture
// now applies to MINE_RECHARGE_MS above too.
const SMASHER_RECHARGE_MS = 25000;

// Mesa (table), Dec 21 — Scott's ask: "a table to serve as a rock that
// temporarily blocks the path; costs same as in PvZ." Fits the kitchen-
// themed reskin pattern every other item already follows (burrito =
// Peashooter, elote = Sunflower, Chile Explosivo = Potato Mine, Molcajete
// = Squash) — this one is the Wall-nut: no attack of its own, no income,
// just a much bigger HP pool than a burrito/elote so it soaks up far more
// hits before a monster eats through it. TABLE_COST (50) matches the real
// PvZ Wall-nut's cost exactly. TABLE_MAX_HP (~10x PLANT_MAX_HP) is a first
// guess at "noticeably tankier," not pinned to a real PvZ HP ratio the way
// the mine/smasher costs above cite one — not tuned/confirmed with Scott
// yet. "Temporarily" blocks the path the same way every other plant
// already does (it's destructible, just slowly) — no separate despawn
// timer, same combat loop as burrito/elote (see update()'s plant-contact
// check), and deliberately left with NO buy-cooldown for now (unlike
// burrito/mine/smasher) since Scott's ask only mentioned cost, not a
// recharge — revisit if a lane gets walled off too easily by spamming it.
const TABLE_COST = 50;
const TABLE_MAX_HP = 300;

// Staged damage visuals, Dec 2026 — a monster's appearance now changes as
// it takes damage, PvZ-zombie style ("their arm falls off, then the
// other... the stronger ones lose a cone first, then it's a normal
// zombie, then an arm"). Scott's own framing: there's only ONE enemy
// type to actually "practice" this on right now (no cone-head-style
// tougher variant built yet — logged under CLAUDE.md's "Planned ideas"),
// so this builds the CONCEPT on the single Chupacabras circle: a visible
// pie slice shrinks as its HP drops, so a full circle reads as roughly a
// half circle partway through the fight, then a sliver, before it dies.
// Staged on FRACTION of the monster's own max HP (captured at spawn),
// not a fixed hit count — hit count to kill varies by wave (HP scales up
// over time), but "roughly a third of my health gone" always looks the
// same regardless of what wave spawned this particular monster.
const MONSTER_RADIUS = 26;
const MONSTER_DAMAGE_STAGES = [
  { minFraction: 2 / 3, arcDegrees: 360, color: 0xdc2626, chilledColor: 0x3b82f6 },
  { minFraction: 1 / 3, arcDegrees: 180, color: 0x991b1b, chilledColor: 0x1d4ed8 },
  { minFraction: 0, arcDegrees: 90, color: 0x450a0a, chilledColor: 0x1e3a8a },
];

// El Cucuy, Dec 21 — Scott's ask: a second enemy type, "same as chupacabra
// but with horns that gives it an extra 5 hp." Finally gives the staged-
// damage visuals above a second enemy to actually show variety on (that
// section's own comment flagged there was only ever one enemy type to
// "practice" it on so far). Rather than a separate monster shape/kind,
// El Cucuy is a per-spawn variant of the same Chupacabras — same body,
// same combat/contact logic, same drawMonsterDamage() pie-slice staging —
// plus a flat HP bonus and a pair of drawn-on horns (drawHorn() below) so
// it's visually distinct at a glance. CUCUY_CHANCE_PERCENT is a first
// guess at how often one should show up (not confirmed with Scott) —
// every spawn independently rolls against it, so it can appear from the
// very first monster through the final wave, not gated to later waves.
const CUCUY_CHANCE_PERCENT = 30;
const CUCUY_HP_BONUS = 5;
const HORN_COLOR = 0x1c1917;

// Seven more PvZ reskins, Dec 22. Costs are the original game's own; long
// recharges are scaled by the same ~5/6 the Molcajete's already is (25s vs.
// the Squash's 30s). None of this is tuned with Scott yet.
const FAST_RECHARGE_MS = 7000;
const DOUBLE_TACO_COST = 200; // Repeater
const DOUBLE_TACO_GAP_MS = 130;
const PIRAGUA_COST = 175; // Snow Pea
const ICE_SLOW_FACTOR = 0.5; // walking AND eating speed
const ICE_SLOW_MS = 10000;
const ICE_FLAVORS = [0xf87171, 0xfacc15, 0x38bdf8, 0x4ade80, 0xc084fc];
const HOT_SAUCE_COST = 125; // Jalapeño
const HOT_SAUCE_FUSE_MS = 900;
const HOT_SAUCE_DAMAGE = 999;
const HOT_SAUCE_RECHARGE_MS = 42000;
const NOPAL_COST = 100; // Spikeweed
const NOPAL_DAMAGE = 3;
const NOPAL_TICK_MS = 1000;
const NOPAL_REACH = 40;
const FAJITA_COST = 175; // Torchwood
const FIRE_DAMAGE_MULTIPLIER = 2;
const FAJITA_IGNITE_LEAD = 20; // ignite just before the plate — a monster eating it is close enough to be hit before the bean crosses its center
const LIME_COST = 125; // Starfruit
const LIME_ANGLES = [180, 270, 90, -30, 30]; // back, up, down, and two forward diagonals — like Starfruit, never straight ahead
const QUESADILLA_COST = 150; // Chomper
const QUESADILLA_BITE_RANGE = 75; // must stay above PLANT_CONTACT_MARGIN so it bites before it gets bitten
const QUESADILLA_CHEW_MS = 35000;
const QUESADILLA_DAMAGE = 999;

const PROJECTILE_RADIUS = 7;

// Single source of truth for every plant/trap TYPE that exists in the
// game today — the Loadout sidebar reads from this one table both for
// its pre-match name labels AND its in-battle cost/cooldown labels (see
// renderLoadoutSidebar()), so a future 5th+ item is a one-place edit
// rather than two tables that can drift apart.
// `plant` names the scene method that builds it; no `rechargeMs` means it can
// be bought back to back.
const PLANT_CATALOG = {
  burrito: { icon: '🌯', name: 'Burrito', cost: BURRITO_COST, color: 0x16a34a, rechargeMs: BURRITO_RECHARGE_MS, plant: 'plantBurrito' },
  elote: { icon: '🌽', name: 'Elote', cost: ELOTE_COST, color: 0xca8a04, plant: 'plantElote' },
  mine: { icon: '🌶️', name: 'Chile Explosivo', cost: MINE_COST, color: 0xb91c1c, rechargeMs: MINE_RECHARGE_MS, plant: 'plantMine' },
  smasher: { icon: '🥣', name: 'Molcajete', cost: SMASHER_COST, color: 0x4d7c0f, rechargeMs: SMASHER_RECHARGE_MS, plant: 'plantSmasher' },
  table: { icon: '🪑', name: 'Mesa', cost: TABLE_COST, color: 0x78716c, plant: 'plantTable' },
  doubletaco: { icon: '🌮', name: 'Taco Doble', cost: DOUBLE_TACO_COST, color: 0xf59e0b, rechargeMs: FAST_RECHARGE_MS, plant: 'plantDoubleTaco' },
  piragua: { icon: '🍧', name: 'Piragua', cost: PIRAGUA_COST, color: 0x38bdf8, rechargeMs: FAST_RECHARGE_MS, plant: 'plantPiragua' },
  hotsauce: { icon: '🔥', name: 'Salsa Picante', cost: HOT_SAUCE_COST, color: 0xdc2626, rechargeMs: HOT_SAUCE_RECHARGE_MS, plant: 'plantHotSauce' },
  nopal: { icon: '🌵', name: 'Nopal', cost: NOPAL_COST, color: 0x22c55e, rechargeMs: FAST_RECHARGE_MS, plant: 'plantNopal' },
  fajita: { icon: '🥘', name: 'Fajitas', cost: FAJITA_COST, color: 0xf97316, rechargeMs: FAST_RECHARGE_MS, plant: 'plantFajita' },
  lime: { icon: '🍋', name: 'Limón', cost: LIME_COST, color: 0x84cc16, rechargeMs: FAST_RECHARGE_MS, plant: 'plantLime' },
  quesadilla: { icon: '🧀', name: 'Quesadilla', cost: QUESADILLA_COST, color: 0xfcd34d, rechargeMs: FAST_RECHARGE_MS, plant: 'plantQuesadilla' },
};

// Sidebar layout — 9 boxes stacked vertically in the SIDEBAR_WIDTH-wide
// strip, a header above them, each with room for a small name label below.
const LOADOUT_FIRST_Y = 70;
const LOADOUT_SPACING_Y = 56;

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
  }

  preload() {
    this.load.image('burrito', burritoArtUrl);
  }

  create() {
    createPlaceholderTextures(this);
    this.gameOver = false;
    this.battleStarted = false; // flips true in startBattle() — the Loadout sidebar is only editable before this
    this.killCount = 0;
    this.wave = 1; // difficulty tier — see LEVEL_SCHEDULE's own comment
    this.bigWaveNumber = 0; // player-facing wave count — only the 2 labeled "flag" stages bump this
    this.scheduleIndex = 0; // which LEVEL_SCHEDULE stage we're currently spawning from
    this.stageSpawnIndex = 0; // how many monsters this stage has spawned so far
    this.allMonstersSpawned = false; // true once every stage's monsters have been queued
    this.pesos = 0;
    this.extraTimers = []; // one fire/grow timer per planted burrito/elote
    this.selectedPlantKind = null; // which Loadout box is "armed" for placement — see onLoadoutBoxClick()/onSlotClick()
    this.activeLoadoutPicker = null;
    this.plants = []; // planted (slot) burritos/elotes a monster can stop and eat
    this.traps = []; // planted mines/smashers — single-use, see their own comment above
    this.rechargeUntil = {}; // kind → this.time.now value before which another can't be planted
    // Loadout sidebar state — see createLoadoutSidebar()/loadLoadout()/
    // renderLoadoutSidebar() below. Starts at these in-memory defaults;
    // loadLoadout() overwrites both the instant the student's real saved
    // values (if any) come back from Firestore.
    this.loadout = new Array(TOTAL_LOADOUT_SLOTS).fill(null);
    this.unlockedSlots = DEFAULT_UNLOCKED_SLOTS;

    // Sidebar panel background, drawn first so every box/label added
    // below it renders on top.
    this.add.rectangle(SIDEBAR_WIDTH / 2, 300, SIDEBAR_WIDTH, 600, 0x0f172a)
      .setStrokeStyle(2, 0x1e293b, 1);
    this.createLoadoutSidebar();
    this.loadLoadout();

    // Slots are implied by the mow-stripe shading rather than drawn as boxes
    // — see updateSlotHighlights() for how a valid spot is shown instead.
    this.add.image(SIDEBAR_WIDTH, LANE_AREA_TOP - LANE_SPACING_Y / 2, 'lawn').setOrigin(0).setDepth(-10);

    this.add.text(SIDEBAR_WIDTH + 23, LANE_YS[MIDDLE_LANE] - 6, '👵', { fontSize: '30px' }).setOrigin(0.5);
    this.add.text(SIDEBAR_WIDTH + 23, LANE_YS[MIDDLE_LANE] + 20, 'Abuela', {
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#ffffff',
    }).setOrigin(0.5);

    this.projectiles = this.physics.add.group();
    this.monsters = this.physics.add.group();

    this.scoreText = this.add.text(SIDEBAR_WIDTH + 16, 16, 'Derrotados: 0', {
      fontSize: '22px',
      fontStyle: 'bold',
      color: '#ffffff',
    });
    this.waveText = this.add.text(SIDEBAR_WIDTH + 16, 46, 'Preparando la defensa...', {
      fontSize: '16px',
      fontStyle: 'bold',
      color: '#fde047',
    });
    this.pesosText = this.add.text(SIDEBAR_WIDTH + 16, 72, '💰 Pesos: 0', {
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#f59e0b',
    });

    this.physics.add.overlap(this.projectiles, this.monsters, this.handleHit, null, this);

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
      const icon = this.add.text(SIDEBAR_WIDTH / 2, y, '', { fontSize: '20px' }).setOrigin(0.5);
      const label = this.add.text(SIDEBAR_WIDTH / 2, y + 27, '', {
        fontSize: '9px',
        color: '#94a3b8',
        align: 'center',
        wordWrap: { width: SIDEBAR_WIDTH - 24 },
      }).setOrigin(0.5);
      const box = { frame, icon, label, index };
      frame.on('pointerdown', () => this.onLoadoutBoxClick(box));
      return box;
    });
  }

  // Reads the student's saved loadout (src/utils/comidaCulturaLoadout.js)
  // and renders it — async, so the sidebar briefly shows its neutral
  // "nothing yet" state (built by createLoadoutSidebar() above) until
  // this resolves. A missing uid (defensively, e.g. reached signed out)
  // is already handled by fetchLoadout() itself, which just returns the
  // in-memory defaults with no Firestore read at all.
  async loadLoadout() {
    const { unlockedSlots, loadout } = await fetchLoadout(this.uid);
    this.unlockedSlots = unlockedSlots;
    this.loadout = loadout;
    this.renderLoadoutSidebar();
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
      const locked = box.index >= this.unlockedSlots;
      if (locked) {
        box.frame.setFillStyle(0x0f172a, 1).setStrokeStyle(2, 0x1e293b, 1);
        box.icon.setText('🔒').setColor('#334155');
        box.label.setText('Bloqueado');
        return;
      }
      const kind = this.loadout[box.index];
      const item = kind ? PLANT_CATALOG[kind] : null;
      const rechargeUntil = this.rechargeUntilFor(kind);
      const onCooldown = rechargeUntil != null && this.time.now < rechargeUntil;
      const selected = this.battleStarted && kind && kind === this.selectedPlantKind;

      box.frame.setFillStyle(selected ? 0x1e3a8a : 0x1e293b, 1)
        .setStrokeStyle(selected ? 3 : 2, selected ? 0xfde047 : (item ? 0x38bdf8 : 0x475569), 0.9);
      box.icon.setText(item ? item.icon : '+').setColor(item && onCooldown ? '#64748b' : item ? '#ffffff' : '#94a3b8');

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
    if (box.index >= this.unlockedSlots) return; // locked — nothing to do until "further into the game" ships
    if (!this.battleStarted) {
      this.openLoadoutPicker(box);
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
    const availableKinds = Object.keys(PLANT_CATALOG).filter((kind) => !usedElsewhere.has(kind));
    const menuX = SIDEBAR_WIDTH + 85;
    const baseY = LOADOUT_FIRST_Y + box.index * LOADOUT_SPACING_Y;
    const rows = availableKinds.length + (this.loadout[box.index] ? 1 : 0);
    const startY = Phaser.Math.Clamp(baseY - (rows - 1) * 15, 30, 600 - rows * 30);
    this.activeLoadoutPicker = [];

    availableKinds.forEach((kind, i) => {
      const item = PLANT_CATALOG[kind];
      const y = startY + i * 30;
      const btn = this.add.rectangle(menuX, y, 150, 26, 0x334155).setInteractive({ useHandCursor: true });
      const label = this.add.text(menuX, y, `${item.icon} ${item.name}`, {
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffffff',
      }).setOrigin(0.5);
      this.activeLoadoutPicker.push(btn, label);
      btn.once('pointerdown', () => {
        this.setLoadoutSlot(box.index, kind);
        this.closeLoadoutPicker();
      });
    });

    if (this.loadout[box.index]) {
      const y = startY + availableKinds.length * 30;
      const btn = this.add.rectangle(menuX, y, 150, 26, 0x7f1d1d).setInteractive({ useHandCursor: true });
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
    this.renderLoadoutSidebar();
    saveLoadout(this.uid, this.loadout).catch((err) => {
      console.error('Comida contra Cultura: failed to save loadout', err);
    });
  }

  createStartOverlay() {
    const cx = SIDEBAR_WIDTH + 400;
    const overlayItems = [];
    overlayItems.push(this.add.rectangle(cx, 300, 800, 600, 0x000000, 0.75));
    overlayItems.push(
      this.add.text(cx, 220, 'Comida contra Cultura', {
        fontSize: '32px',
        fontStyle: 'bold',
        color: '#ffffff',
      }).setOrigin(0.5)
    );
    overlayItems.push(
      this.add.text(cx, 265, 'Defiende la casa de Abuela del Chupacabras', {
        fontSize: '16px',
        color: '#cbd5e1',
      }).setOrigin(0.5)
    );
    const button = this.add.rectangle(cx, 330, 260, 60, 0x16a34a).setInteractive({ useHandCursor: true });
    const buttonLabel = this.add.text(cx, 330, '▶ Comenzar Batalla', {
      fontSize: '20px',
      fontStyle: 'bold',
      color: '#ffffff',
    }).setOrigin(0.5);
    overlayItems.push(button, buttonLabel);

    button.once('pointerdown', () => {
      overlayItems.forEach((item) => item.destroy());
      this.startBattle();
    });
  }

  startBattle() {
    this.battleStarted = true;
    // Boxes stay interactive — onLoadoutBoxClick() itself switches from
    // "edit the arsenal" to "arm this kind for placement" the instant
    // this flag flips, so a box is never dead to the touch, just
    // repurposed.
    this.pesos = STARTING_PESOS;
    this.pesosText.setText(`💰 Pesos: ${this.pesos}`);
    this.abuelaTimer = this.time.addEvent({
      delay: ABUELA_DROP_INTERVAL_MS,
      loop: true,
      callback: () => this.spawnPeso(
        Phaser.Math.Between(ABUELA_TOSS_LANDING_MIN_X, ABUELA_TOSS_LANDING_MAX_X),
        { startX: ABUELA_HOUSE_X, lane: Phaser.Math.Between(0, LANE_COUNT - 1) }
      ),
      callbackScope: this,
    });
    // Plant slots only become clickable once the battle actually starts —
    // creating them here (not in create()) means there's nothing tappable
    // underneath the start overlay for a player to accidentally plant on.
    this.createPlantSlots();
    // Kicks off the finite, scripted LEVEL_SCHEDULE — see
    // scheduleNextSpawn()'s own comment for how it works.
    this.scheduleNextSpawn();
  }

  // Walks through LEVEL_SCHEDULE one monster at a time, re-scheduling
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
    const stage = LEVEL_SCHEDULE[this.scheduleIndex];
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
      this.waveText.setText(stage.final ? `¡Oleada Final! (${this.bigWaveNumber})` : `¡Oleada ${this.bigWaveNumber}!`);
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
    const banner = this.add.text(SIDEBAR_WIDTH + 400, 100, text, {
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

  // 9 x-positions × 5 lanes = 45 total slots, each remembering its own
  // lane so a planted item/monster contact check can tell which row
  // it's actually in (see update()'s plant/trap filter and
  // triggerMine()'s splash check).
  createPlantSlots() {
    this.plantSlots = [];
    for (let lane = 0; lane < LANE_COUNT; lane++) {
      SLOT_XS.forEach((x) => {
        const slot = { x, y: LANE_YS[lane], lane };
        this.buildSlotPlaceholder(slot);
        this.plantSlots.push(slot);
      });
    }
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
    this.pesosText.setText(`💰 Pesos: ${this.pesos}`);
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
  flashMessage(x, y, text, color = '#f87171') {
    const msg = this.add.text(x, y - 100, text, {
      fontSize: '13px',
      fontStyle: 'bold',
      color,
    }).setOrigin(0.5);
    this.tweens.add({
      targets: msg,
      alpha: 0,
      y: msg.y - 20,
      duration: 900,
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
    const timer = this.time.addEvent({ delay: FIRE_INTERVAL_MS, loop: true, callback: () => fire(sprite) });
    this.extraTimers.push(timer);
    this.plants.push({ x: slot.x, lane: slot.lane, hp: PLANT_MAX_HP, rect: sprite, label: null, productionTimer: timer, slot });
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
      const inPath = this.monsters.getChildren().some((m) => LIME_ANGLES.some((deg) => {
        const angle = Phaser.Math.DegToRad(deg);
        const dx = m.x - slot.x;
        const dy = m.y - slot.y;
        const along = dx * Math.cos(angle) + dy * Math.sin(angle);
        const across = Math.abs(dy * Math.cos(angle) - dx * Math.sin(angle));
        return m.x < SIDEBAR_WIDTH + 800 && along > 0 && across <= MONSTER_RADIUS;
      }));
      if (!inPath) return;
      LIME_ANGLES.forEach((deg) => this.launchProjectile('juice', slot.x, slot.y, slot.lane, deg));
      this.playFireAnim(sprite);
    });
  }

  // Doesn't attack; see update() for how it lights beans flying past it.
  plantFajita(slot) {
    const sprite = this.addFoodSprite(slot, 'fajita');
    this.tweens.add({ targets: sprite, scaleY: sprite.baseScaleY * 1.08, duration: 180, yoyo: true, repeat: -1 });
    this.plants.push({ kind: 'fajita', x: slot.x, lane: slot.lane, hp: PLANT_MAX_HP, rect: sprite, label: null, productionTimer: null, slot });
  }

  plantQuesadilla(slot) {
    const sprite = this.addFoodSprite(slot, 'quesadilla-open');
    this.plants.push({ kind: 'quesadilla', x: slot.x, lane: slot.lane, hp: PLANT_MAX_HP, rect: sprite, label: null, productionTimer: null, slot, chewUntil: 0 });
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
    const prey = this.monsters.getChildren()
      .filter((m) => m.lane === plant.lane && m.x >= plant.x && m.x - plant.x <= QUESADILLA_BITE_RANGE)
      .sort((a, b) => a.x - b.x)[0];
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
    this.addFoodSprite(slot, 'nopal').setDepth(-5);
    this.extraTimers.push(this.time.addEvent({
      delay: NOPAL_TICK_MS,
      loop: true,
      callback: () => this.monsters.getChildren().slice().forEach((monster) => {
        if (monster.lane === slot.lane && Math.abs(monster.x - slot.x) <= NOPAL_REACH) this.damageMonster(monster, NOPAL_DAMAGE);
      }),
    }));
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
    const flames = [this.add.rectangle(SIDEBAR_WIDTH + 424, y, 752, 80, 0xf97316, 0.6)];
    for (let x = SIDEBAR_WIDTH + 80; x < SIDEBAR_WIDTH + 800; x += 60) {
      flames.push(this.add.text(x, y, '🔥', { fontSize: '40px' }).setOrigin(0.5));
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
    const rect = this.add.rectangle(slot.x, slot.y, 40, 40, 0xeab308);
    const label = this.add.text(slot.x, slot.y - 28, '🌽', { fontSize: '16px' }).setOrigin(0.5);
    const timer = this.time.addEvent({
      delay: ELOTE_GROW_INTERVAL_MS,
      loop: true,
      callback: () => this.spawnPeso(slot.x, { rising: true, lane: slot.lane }),
      callbackScope: this,
    });
    this.extraTimers.push(timer);
    this.plants.push({ x: slot.x, lane: slot.lane, hp: PLANT_MAX_HP, rect, label, productionTimer: timer, slot });
  }

  // Mesa (table) — a pure blocker, no attack and no income of its own:
  // no productionTimer at all (see destroyPlant()'s own guard just below
  // for why that field is now optional), just a much bigger hp than a
  // burrito/elote so it takes far longer for a monster to eat through.
  // Same this.plants registration and combat loop as every other plant —
  // "temporarily blocks the path" falls straight out of that, the same
  // way it does for the Wall-nut it's reskinning.
  plantTable(slot) {
    const rect = this.add.rectangle(slot.x, slot.y, 50, 50, 0x78716c);
    const label = this.add.text(slot.x, slot.y - 28, '🪑', { fontSize: '16px' }).setOrigin(0.5);
    this.plants.push({ x: slot.x, lane: slot.lane, hp: TABLE_MAX_HP, rect, label, productionTimer: null, slot });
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
    if (plant.label) plant.label.destroy();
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

  // Chile Explosivo — plants unarmed (dim fixture, faded label), can't
  // trigger at all until MINE_ARM_DELAY_MS later, when it turns bright
  // red and full-opacity. See update()'s trap-contact check for what
  // "trigger" means (triggerMine()) — this method only ever builds the
  // fixture and schedules the arming.
  plantMine(slot) {
    const rect = this.add.rectangle(slot.x, slot.y, 40, 40, 0x7f1d1d);
    const label = this.add.text(slot.x, slot.y - 28, '🌶️', { fontSize: '16px' }).setOrigin(0.5).setAlpha(0.4);
    const mine = { x: slot.x, lane: slot.lane, rect, label, slot, kind: 'mine', armed: false };
    this.time.delayedCall(MINE_ARM_DELAY_MS, () => {
      if (!this.traps.includes(mine)) return; // already triggered, or the run ended, before it finished arming
      mine.armed = true;
      rect.setFillStyle(0xdc2626);
      label.setAlpha(1);
    });
    this.traps.push(mine);
  }

  // Molcajete — no arm delay (ready to smash the instant it's planted);
  // the cost instead lands on the NEXT one, via its long recharge.
  plantSmasher(slot) {
    const rect = this.add.rectangle(slot.x, slot.y, 40, 40, 0x4d7c0f);
    const label = this.add.text(slot.x, slot.y - 28, '🥣', { fontSize: '16px' }).setOrigin(0.5);
    this.traps.push({ x: slot.x, lane: slot.lane, rect, label, slot, kind: 'smasher' });
  }

  // Shared by both trap kinds once they've gone off — tears down the
  // fixture/label and reopens the slot, same idea as destroyPlant() but
  // for the single-use traps array instead of the persistent plants one.
  removeTrap(trap) {
    this.traps = this.traps.filter((t) => t !== trap);
    trap.rect.destroy();
    trap.label.destroy();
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

  // Brief placeholder VFX for the two trap kinds — no art yet, same
  // "plain shape + tween" posture as everything else on this page.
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
    const label = this.add.text(x, LANE_YS[lane] - 10, '💥', { fontSize: '26px' }).setOrigin(0.5).setScale(0.4);
    this.tweens.add({
      targets: label,
      scale: 1.3,
      alpha: 0,
      duration: 300,
      onComplete: () => label.destroy(),
    });
  }

  // Shared by both peso sources (Abuela and the elote) — a coin appears,
  // can be tapped once to collect before it despawns. The elote's rises
  // straight up in place (`rising: true`, `startX` left to default to
  // `x` — no horizontal travel at all). Abuela's travels in from her own
  // house at the far left (`startX: ABUELA_HOUSE_X`) along a genuine lob
  // arc (see the non-`rising` branch below), landing at whatever random
  // `x` the caller already rolled — reading as "flung from her house,"
  // not "slid in."
  spawnPeso(x, { rising = false, startX = x, lane = MIDDLE_LANE } = {}) {
    if (this.gameOver) return;
    const centerY = LANE_YS[lane];
    const startY = rising ? centerY + 4 : centerY - 90;
    const endY = rising ? centerY - 70 : centerY - 40;
    const peso = this.add.circle(startX, startY, 14, 0xf59e0b).setInteractive({ useHandCursor: true });
    peso.setStrokeStyle(2, 0xfffbeb);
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
      this.pesosText.setText(`💰 Pesos: ${this.pesos}`);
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
      // spinning coin, since a plain circle has nothing else to rotate)
      // finish selling "just flung" rather than "slid in."
      const peakY = Math.min(startY, endY) - 50;
      peso.setScale(0.6);
      this.tweens.add({ targets: peso, scale: 1, duration: 150, ease: 'Back.Out' });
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
        scaleX: 0.3,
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

  spawnMonster() {
    if (this.gameOver) return;
    // A Graphics object, not a plain Circle — needed so the pie-slice
    // damage visual (drawMonsterDamage()) can be redrawn as HP changes.
    // Arcade Physics bodies on a Graphics object default to 0×0 (Graphics
    // has no inherent bounding box the way a Shape/Sprite does), so the
    // circular body has to be set explicitly, once, offset to center on
    // the object's own local origin (0,0) — the same point every damage
    // stage's arc is drawn around below — and never touched again:
    // collision/contact distance stay exactly the same throughout the
    // fight no matter which damage stage is currently showing.
    const lane = Phaser.Math.Between(0, LANE_COUNT - 1);
    const monster = this.add.graphics();
    monster.setPosition(SIDEBAR_WIDTH + 840, LANE_YS[lane]);
    monster.lane = lane;
    this.physics.add.existing(monster);
    monster.body.setCircle(MONSTER_RADIUS, -MONSTER_RADIUS, -MONSTER_RADIUS);
    // El Cucuy — a per-spawn variant, not a separate monster shape: same
    // body/combat/damage-staging as a plain Chupacabras, just a flat HP
    // bonus and a pair of drawn-on horns (see drawMonsterDamage()/
    // drawHorn() below) so it reads as tougher at a glance.
    monster.hasHorns = Phaser.Math.Between(1, 100) <= CUCUY_CHANCE_PERCENT;
    monster.hp = this.currentMonsterHp() + (monster.hasHorns ? CUCUY_HP_BONUS : 0);
    monster.maxHp = monster.hp;
    // Stored on the monster (not re-read from currentMonsterSpeed() later)
    // so that resuming after it finishes eating a plant always restores
    // THIS monster's own spawn-time speed, even if a later wave has since
    // escalated the "current" speed for newly-spawned monsters.
    monster.speed = this.currentMonsterSpeed();
    monster.attackingPlant = null;
    monster.attackCooldown = 0;
    monster.chilledUntil = 0;
    this.drawMonsterDamage(monster);
    // Add to the group BEFORE setting velocity — Arcade Physics Group.add()
    // resets a body's velocity back to 0 as part of hooking the child in,
    // so setting it beforehand gets silently wiped and the monster never
    // actually moves (it just sits frozen at its spawn point forever).
    this.monsters.add(monster);
    this.applyMonsterVelocity(monster);
  }

  chillFactor(monster) {
    return monster.chilledUntil ? ICE_SLOW_FACTOR : 1;
  }

  applyMonsterVelocity(monster) {
    monster.body.setVelocityX(monster.attackingPlant ? 0 : -monster.speed * this.chillFactor(monster));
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

  // Redraws a monster's pie-slice silhouette for its current HP fraction
  // (see MONSTER_DAMAGE_STAGES above). Purely cosmetic — called right
  // after spawn (full circle) and again from handleHit() every time it
  // survives a hit.
  drawMonsterDamage(monster) {
    const fraction = Phaser.Math.Clamp(monster.hp / monster.maxHp, 0, 1);
    // >= (not >): a base-wave 3-hit-kill monster's HP lands EXACTLY on
    // the 2/3 and 1/3 boundaries after its 1st/2nd hits (10 damage out of
    // 30 HP, in even thirds) — >= keeps that first hit reading as still
    // "full," matching Scott's own description ("after it gets hit
    // twice, it turns into a half circle") rather than flipping to the
    // next stage a hit early on a boundary tie.
    const stage = MONSTER_DAMAGE_STAGES.find((s) => fraction >= s.minFraction)
      || MONSTER_DAMAGE_STAGES[MONSTER_DAMAGE_STAGES.length - 1];
    monster.clear();
    monster.fillStyle(monster.chilledUntil ? stage.chilledColor : stage.color, 1);
    monster.beginPath();
    monster.moveTo(0, 0);
    monster.arc(0, 0, MONSTER_RADIUS, Phaser.Math.DegToRad(-90), Phaser.Math.DegToRad(-90 + stage.arcDegrees), false);
    monster.closePath();
    monster.fillPath();
    // El Cucuy's horns — drawn on top of the body every time, regardless
    // of damage stage, so they stay visible all the way through the fight.
    if (monster.hasHorns) {
      this.drawHorn(monster, -125);
      this.drawHorn(monster, -55);
    }
  }

  // One small triangular horn, its base sitting on the monster's own rim
  // and its tip poking out past MONSTER_RADIUS — `centerAngleDeg` is
  // measured the same way the body's own pie-slice arc is (0deg = top),
  // so -125/-55 (see drawMonsterDamage() above) land as a symmetric pair
  // just off the top of the head.
  drawHorn(monster, centerAngleDeg) {
    const spreadDeg = 8;
    const hornLength = 14;
    const a0 = Phaser.Math.DegToRad(centerAngleDeg - spreadDeg);
    const a1 = Phaser.Math.DegToRad(centerAngleDeg + spreadDeg);
    const aTip = Phaser.Math.DegToRad(centerAngleDeg);
    const tipR = MONSTER_RADIUS + hornLength;
    monster.fillStyle(HORN_COLOR, 1);
    monster.beginPath();
    monster.moveTo(MONSTER_RADIUS * Math.cos(a0), MONSTER_RADIUS * Math.sin(a0));
    monster.lineTo(tipR * Math.cos(aTip), tipR * Math.sin(aTip));
    monster.lineTo(MONSTER_RADIUS * Math.cos(a1), MONSTER_RADIUS * Math.sin(a1));
    monster.closePath();
    monster.fillPath();
  }

  // Only fires while there's something ahead of it on the lane, so a planted
  // shooter reads as "defending," not idly spraying at nothing.
  fireProjectile(x, lane, sourceSprite, kind = 'bean') {
    if (this.gameOver) return;
    if (!this.monsters.getChildren().some((m) => m.lane === lane && m.x > x)) return;
    this.launchProjectile(kind, x + 32, LANE_YS[lane], lane);
    if (sourceSprite) this.playFireAnim(sourceSprite);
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
    if (kind === 'juice') projectile.setRotation(angle);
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
    monster.hp -= amount;
    if (monster.hp <= 0) {
      monster.destroy();
      this.killCount += 1;
      this.scoreText.setText(`Derrotados: ${this.killCount}`);
      this.checkLevelCleared();
    } else {
      this.drawMonsterDamage(monster);
    }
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
    if (this.battleStarted) this.renderLoadoutSidebar();

    this.plants.filter((p) => p.kind === 'quesadilla').forEach((p) => this.updateQuesadilla(p));

    // Snapshotted before iterating — triggerMine()'s splash can destroy
    // several monsters in one pass (not just the one that stepped on
    // it), which would otherwise mutate the live Arcade Physics group
    // array out from under this very loop.
    const activeMonsters = this.monsters.getChildren().slice();

    activeMonsters.forEach((monster) => {
      if (!monster.active) return; // destroyed earlier in this same pass, e.g. by another mine's splash
      if (monster.chilledUntil && this.time.now >= monster.chilledUntil) this.thawMonster(monster);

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
          .filter((t) => t.lane === monster.lane && t.x <= monster.x && monster.x - t.x <= PLANT_CONTACT_MARGIN && (t.kind !== 'mine' || t.armed))
          .sort((a, b) => b.x - a.x)[0];
        if (trap) {
          if (trap.kind === 'mine') this.triggerMine(trap);
          else this.triggerSmasher(trap, monster);
          return;
        }

        // Not currently blocked — see if it has just reached a live
        // planted defense (one at or just ahead of its current x, within
        // contact range). Pick the closest (largest x) if more than one
        // somehow qualifies.
        const target = this.plants
          .filter((p) => p.lane === monster.lane && p.x <= monster.x && monster.x - p.x <= PLANT_CONTACT_MARGIN)
          .sort((a, b) => b.x - a.x)[0];
        if (target) {
          monster.attackingPlant = target;
          monster.attackCooldown = PLANT_ATTACK_INTERVAL_MS;
          monster.body.setVelocityX(0);
        }
      }

      // A monster only reaches MONSTER_REACH_X (right by Abuela's house)
      // once every planted defense in its path has either never existed
      // (an empty slot) or been destroyed — there's no longer a
      // permanent fixture carved out as an exception.
      if (!monster.attackingPlant && monster.x <= MONSTER_REACH_X) {
        this.endGame();
      }
    });

    const fajitas = this.plants.filter((p) => p.kind === 'fajita');
    this.projectiles.getChildren().slice().forEach((projectile) => {
      const { x, y } = projectile;
      if (x > SIDEBAR_WIDTH + 850 || x < SIDEBAR_WIDTH + 10 || y < 95 || y > 585) {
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

  endGame() {
    if (!this.stopGameplay()) return;
    const cx = SIDEBAR_WIDTH + 400;

    // Scoped to this one rectangle's own bounds, not the global input
    // manager — the Loadout sidebar is always-visible/interactive,
    // including on this exact screen, so a plain `this.input.once(...)`
    // here would wrongly restart the run if the player clicked a
    // loadout box while looking at the defeat screen.
    const overlay = this.add.rectangle(cx, 300, 800, 600, 0x000000, 0.65).setInteractive({ useHandCursor: true });
    this.add.text(cx, 255, '¡Un Chupacabras llegó a la casa de Abuela!', {
      fontSize: '26px',
      fontStyle: 'bold',
      color: '#ffffff',
    }).setOrigin(0.5);
    this.add.text(cx, 295, `Derrotados: ${this.killCount} — llegaste a la oleada ${this.bigWaveNumber}`, {
      fontSize: '18px',
      color: '#f87171',
    }).setOrigin(0.5);
    this.add.text(cx, 325, `💰 Pesos reunidos: ${this.pesos}`, {
      fontSize: '16px',
      color: '#f59e0b',
    }).setOrigin(0.5);
    this.add.text(cx, 360, 'Toca para reiniciar', {
      fontSize: '16px',
      color: '#94a3b8',
    }).setOrigin(0.5);

    overlay.once('pointerdown', () => this.scene.restart({ uid: this.uid }));
  }

  // Victory — see checkLevelCleared()'s own comment for the mechanism
  // (every scheduled monster spawned AND the field is empty), replacing
  // the earlier flat KILL_TARGET per Scott's "once the field is cleared,
  // you pass the level" framing.
  winGame() {
    if (!this.stopGameplay()) return;
    const cx = SIDEBAR_WIDTH + 400;

    // Same overlay-scoped restart listener as endGame() above, for the
    // same reason — the sidebar stays clickable on the victory screen too.
    const overlay = this.add.rectangle(cx, 300, 800, 600, 0x000000, 0.65).setInteractive({ useHandCursor: true });
    this.add.text(cx, 255, '¡Ganaste! Protegiste la casa de Abuela.', {
      fontSize: '26px',
      fontStyle: 'bold',
      color: '#4ade80',
    }).setOrigin(0.5);
    this.add.text(cx, 295, `Derrotados: ${this.killCount} — llegaste a la oleada ${this.bigWaveNumber}`, {
      fontSize: '18px',
      color: '#86efac',
    }).setOrigin(0.5);
    this.add.text(cx, 325, `💰 Pesos reunidos: ${this.pesos}`, {
      fontSize: '16px',
      color: '#f59e0b',
    }).setOrigin(0.5);
    this.add.text(cx, 360, 'Toca para reiniciar', {
      fontSize: '16px',
      color: '#94a3b8',
    }).setOrigin(0.5);

    overlay.once('pointerdown', () => this.scene.restart({ uid: this.uid }));
  }
}
