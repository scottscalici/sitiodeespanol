import Phaser from 'phaser';

// Comida contra Cultura — first-step mechanics prototype (see
// docs/comida-contra-cultura.md). Placeholder shapes only, no art yet:
// a colored square stands in for the taco (the defender), a circle for
// the Chupacabras (the enemy). Deliberately a single lane — the point of
// this pass is proving "the taco shoots and the monster takes damage"
// works, not the full tower-defense layout (multiple lanes, several food
// types) that comes later once this feels right.
export const LANE_Y = 300;
export const TACO_X = 80;
const FIRE_INTERVAL_MS = 800;
const PROJECTILE_SPEED = 420;
const PROJECTILE_DAMAGE = 10;
const MONSTER_REACH_X = TACO_X + 45; // how close a monster gets before it "reaches" the taco

// Win condition, Dec 2026 — Scott's own ask was just "we should have an
// end to the level"; asked him directly which mechanism he wanted
// (survive N waves, a kill-count target, or a fixed time limit), since
// his message gave no signal either way and this is exactly the kind of
// pacing/difficulty call worth confirming rather than guessing. He chose
// a kill-count target: defeat a fixed total number of monsters and the
// level ends in VICTORY, regardless of which wave that happens to land
// on. KILL_TARGET is a first guess, not tuned with Scott yet — same
// "hardcoded until the shape settles" posture as every other
// economy/difficulty constant on this page.
const KILL_TARGET = 50;

// Wave escalation — a first pass at "this should get harder, not loop
// identically forever." Every WAVE_DURATION_MS the wave number ticks up;
// each wave recomputes monster HP/speed (up) and spawn interval (down),
// each capped so it settles into a tough-but-survivable ceiling rather
// than escalating to something absurd. Tune these in place — there's no
// admin UI for this yet (deliberately: see docs/comida-contra-cultura.md
// for why — the real wave "shape" isn't settled enough to be worth
// externalizing into Firestore yet).
const WAVE_DURATION_MS = 20000;
const BASE_SPAWN_INTERVAL_MS = 2500;
const SPAWN_DECREASE_PER_WAVE = 200;
const MIN_SPAWN_INTERVAL_MS = 900;
const BASE_MONSTER_HP = 30;
const HP_INCREMENT_PER_WAVE = 15;
const MAX_MONSTER_HP = 150;
const BASE_MONSTER_SPEED = 55;
const SPEED_INCREMENT_PER_WAVE = 8;
const MAX_MONSTER_SPEED = 140;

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
// taco/elote she's defending), not from one fixed spot above the lane —
// Scott's own framing, Dec 2026: "we are protecting her house... Abuela
// [should be] flinging them from the far left side of the game board,
// and they might land...all over...the main part of the game board,"
// same unpredictable landing spot PvZ's falling sun has. spawnPeso()'s
// `startX` option lets a coin travel horizontally (in from
// ABUELA_HOUSE_X) as well as vertically, landing at a random x each
// time — the elote's own rising coin keeps `startX` defaulted to `x`
// (no horizontal travel at all), so only Abuela's throw uses this.
const PESO_VALUE = 10;
const PESO_LIFETIME_MS = 6000;
const ABUELA_DROP_INTERVAL_MS = 7000;
const ELOTE_GROW_INTERVAL_MS = 9000;
const ABUELA_HOUSE_X = 46;
const ABUELA_TOSS_LANDING_MIN_X = 170;
const ABUELA_TOSS_LANDING_MAX_X = 740;
// Granted free the instant the battle starts (see startBattle()) —
// Scott's own ask, Dec 2026: "we should start with the 50 pesos for
// free, and then we can plant whatever we need to" — a head start, not
// a true blank slate, so there's something to spend on arrival rather
// than waiting out the first real Abuela/elote drop.
const STARTING_PESOS = 50;
// The whole lane is 9 positions on one consistent grid (LANE_SPACING
// apart) — the free taco and free elote take up the first 2 of those 9,
// not 2 extra fixtures on top of 9 purchasable slots. SLOT_XS below
// picks up the grid at position 3 and continues it for the remaining 7.
const LANE_SPACING = 65;
const ELOTE_X = TACO_X + LANE_SPACING;

// Planting — the remaining 7 (of 9 total lane positions, see LANE_SPACING
// above — Scott's correction: "we're already starting with 2, so there's
// showing me 7 after that") fixed empty slots along the same single lane
// where pesos actually get spent: tap an empty slot to open a tiny
// two-button menu (plant a taco for more firepower, or an elote for more
// passive income), each with its own cost. A planted taco/elote behaves
// exactly like the original free one (its own fire/grow timer at its own
// x) — there's no new food type yet, just more copies of the two that
// already exist. Costs are a first guess, not tuned/confirmed with Scott
// — same "hardcoded until the shape settles" posture as the
// wave-escalation constants above.
const SLOT_XS = [210, 275, 340, 405, 470, 535, 600];
const TACO_COST = 50;
const ELOTE_COST = 75;

// Plants fight back, Dec 2026 — a Chupacabras doesn't just walk past a
// planted defense on its way to the taco anymore; it stops and eats
// through it first. Scoped to PLANTED defenses only (the ones in
// SLOT_XS) — the original free taco/elote stay permanent, untouchable
// fixtures, so the existing "a monster reaches the taco = game over"
// loss condition is completely unchanged. This matches how Scott framed
// the ask: plants get destroyed "along the way," before a monster
// actually reaches the house — the planted row is a speed bump in front
// of the real defender, not a replacement for it. Numbers below are a
// first guess (a planted item has roughly as much HP as an early-wave
// monster, dies in ~3 hits), not tuned/confirmed with Scott yet.
const PLANT_MAX_HP = 30;
const PLANT_ATTACK_DAMAGE = 10;
const PLANT_ATTACK_INTERVAL_MS = 700;
const PLANT_CONTACT_MARGIN = 45; // same margin MONSTER_REACH_X uses for the taco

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
  { minFraction: 2 / 3, arcDegrees: 360, color: 0xdc2626 },
  { minFraction: 1 / 3, arcDegrees: 180, color: 0x991b1b },
  { minFraction: 0, arcDegrees: 90, color: 0x450a0a },
];

export default class MainScene extends Phaser.Scene {
  constructor() {
    super('MainScene');
  }

  create() {
    this.gameOver = false;
    this.killCount = 0;
    this.wave = 1;
    this.pesos = 0;
    this.extraTimers = []; // one fire/grow timer per planted taco/elote
    this.activePlantMenu = null;
    this.plants = []; // planted (slot) tacos/elotes a monster can stop and eat

    // Lane background — a plain strip, not art; just enough to read as
    // "the ground the action happens on."
    this.add.rectangle(400, LANE_Y, 800, 140, 0x365314);

    // The taco: a defender that never moves (a static arcade body).
    this.taco = this.add.rectangle(TACO_X, LANE_Y, 50, 50, 0xfbbf24);
    this.physics.add.existing(this.taco, true);

    // The elote (corn) — a second always-present fixture for now, not
    // something bought/placed yet (there's no shop to buy it from until
    // a second food exists to make a menu meaningful). Purely
    // decorative/a peso source; it has no physics body, so a monster
    // visually passes over it with no collision — acceptable at this
    // placeholder-shapes stage.
    this.elote = this.add.rectangle(ELOTE_X, LANE_Y, 40, 40, 0xeab308);
    this.add.text(ELOTE_X, LANE_Y - 36, '🌽 Elote', {
      fontSize: '14px',
      color: '#fef08a',
    }).setOrigin(0.5);
    this.add.text(ABUELA_HOUSE_X, 160, '👵 Abuela', {
      fontSize: '14px',
      color: '#fbcfe8',
    }).setOrigin(0, 0.5); // left-aligned so the label doesn't clip off the left edge of the canvas

    this.projectiles = this.physics.add.group();
    this.monsters = this.physics.add.group();

    this.scoreText = this.add.text(16, 16, 'Derrotados: 0', {
      fontSize: '22px',
      fontStyle: 'bold',
      color: '#ffffff',
    });
    this.waveText = this.add.text(16, 46, 'Oleada 1', {
      fontSize: '16px',
      fontStyle: 'bold',
      color: '#fde047',
    });
    this.pesosText = this.add.text(16, 72, '💰 Pesos: 0', {
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#f59e0b',
    });

    this.physics.add.overlap(this.projectiles, this.monsters, this.handleHit, null, this);

    // Nothing spawns/fires/drops until the player actually presses start —
    // the battlefield is visible underneath so there's something to look
    // at while deciding, but every gameplay timer waits for startBattle().
    this.createStartOverlay();
  }

  createStartOverlay() {
    const overlayItems = [];
    overlayItems.push(this.add.rectangle(400, 300, 800, 600, 0x000000, 0.75));
    overlayItems.push(
      this.add.text(400, 220, 'Comida contra Cultura', {
        fontSize: '32px',
        fontStyle: 'bold',
        color: '#ffffff',
      }).setOrigin(0.5)
    );
    overlayItems.push(
      this.add.text(400, 265, 'Defiende el taco del Chupacabras', {
        fontSize: '16px',
        color: '#cbd5e1',
      }).setOrigin(0.5)
    );
    const button = this.add.rectangle(400, 330, 260, 60, 0x16a34a).setInteractive({ useHandCursor: true });
    const buttonLabel = this.add.text(400, 330, '▶ Comenzar Batalla', {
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
    this.pesos = STARTING_PESOS;
    this.pesosText.setText(`💰 Pesos: ${this.pesos}`);
    this.spawnTimer = this.time.addEvent({
      delay: this.currentSpawnInterval(),
      loop: true,
      callback: this.spawnMonster,
      callbackScope: this,
    });
    this.fireTimer = this.time.addEvent({
      delay: FIRE_INTERVAL_MS,
      loop: true,
      callback: this.fireProjectile,
      callbackScope: this,
    });
    this.waveTimer = this.time.addEvent({
      delay: WAVE_DURATION_MS,
      loop: true,
      callback: this.advanceWave,
      callbackScope: this,
    });
    this.abuelaTimer = this.time.addEvent({
      delay: ABUELA_DROP_INTERVAL_MS,
      loop: true,
      callback: () => this.spawnPeso(
        Phaser.Math.Between(ABUELA_TOSS_LANDING_MIN_X, ABUELA_TOSS_LANDING_MAX_X),
        { startX: ABUELA_HOUSE_X }
      ),
      callbackScope: this,
    });
    this.eloteTimer = this.time.addEvent({
      delay: ELOTE_GROW_INTERVAL_MS,
      loop: true,
      callback: () => this.spawnPeso(ELOTE_X, { rising: true }),
      callbackScope: this,
    });
    // Plant slots only become clickable once the battle actually starts —
    // creating them here (not in create()) means there's nothing tappable
    // underneath the start overlay for a player to accidentally plant on.
    this.createPlantSlots();
  }

  createPlantSlots() {
    this.plantSlots = SLOT_XS.map((x) => {
      const slot = { x };
      this.buildSlotPlaceholder(slot);
      return slot;
    });
  }

  // Creates (or re-creates, once a planted defense there has been eaten)
  // the empty "+" placeholder for one slot. Shared by createPlantSlots()
  // (initial setup) and destroyPlant() (reopening a slot a monster just
  // finished eating through).
  buildSlotPlaceholder(slot) {
    slot.placeholder = this.add.rectangle(slot.x, LANE_Y, 44, 44)
      .setStrokeStyle(2, 0x94a3b8, 0.7)
      .setInteractive({ useHandCursor: true });
    slot.plusSign = this.add.text(slot.x, LANE_Y, '+', {
      fontSize: '22px',
      color: '#94a3b8',
    }).setOrigin(0.5);
    slot.placeholder.on('pointerdown', () => this.openPlantMenu(slot));
  }

  // One menu open at a time — tapping a different empty slot (or planting)
  // always closes whatever was open first, so menus never stack up.
  openPlantMenu(slot) {
    if (this.gameOver) return;
    this.closePlantMenu();
    const x = slot.x;

    const tacoBtn = this.add.rectangle(x, LANE_Y - 100, 90, 30, 0x16a34a).setInteractive({ useHandCursor: true });
    const tacoLabel = this.add.text(x, LANE_Y - 100, `🌮 $${TACO_COST}`, {
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#ffffff',
    }).setOrigin(0.5);
    const eloteBtn = this.add.rectangle(x, LANE_Y - 65, 90, 30, 0xca8a04).setInteractive({ useHandCursor: true });
    const eloteLabel = this.add.text(x, LANE_Y - 65, `🌽 $${ELOTE_COST}`, {
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#ffffff',
    }).setOrigin(0.5);

    this.activePlantMenu = [tacoBtn, tacoLabel, eloteBtn, eloteLabel];
    tacoBtn.once('pointerdown', () => this.tryPlant(slot, 'taco', TACO_COST));
    eloteBtn.once('pointerdown', () => this.tryPlant(slot, 'elote', ELOTE_COST));
  }

  closePlantMenu() {
    if (!this.activePlantMenu) return;
    this.activePlantMenu.forEach((item) => item.destroy());
    this.activePlantMenu = null;
  }

  tryPlant(slot, kind, cost) {
    this.closePlantMenu();
    if (this.pesos < cost) {
      this.flashInsufficientFunds(slot.x);
      return;
    }
    this.pesos -= cost;
    this.pesosText.setText(`💰 Pesos: ${this.pesos}`);
    slot.placeholder.destroy();
    slot.plusSign.destroy();
    if (kind === 'taco') this.plantTaco(slot);
    else this.plantElote(slot);
  }

  flashInsufficientFunds(x) {
    const msg = this.add.text(x, LANE_Y - 100, '¡No alcanza!', {
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#f87171',
    }).setOrigin(0.5);
    this.tweens.add({
      targets: msg,
      alpha: 0,
      y: msg.y - 20,
      duration: 900,
      onComplete: () => msg.destroy(),
    });
  }

  // A planted taco is a second, independent copy of the free one — its
  // own fixture, its own fire timer at its own x (fireProjectile(x)
  // already defaults to TACO_X, so that's the only existing wiring
  // reused). Unlike the original free taco, a PLANTED one is registered
  // into `this.plants` with its own HP — a Chupacabras that reaches it
  // stops and eats through it (see update()/destroyPlant()) before it
  // can continue toward the real, permanent taco.
  plantTaco(slot) {
    const rect = this.add.rectangle(slot.x, LANE_Y, 50, 50, 0xfbbf24);
    const timer = this.time.addEvent({
      delay: FIRE_INTERVAL_MS,
      loop: true,
      callback: () => this.fireProjectile(slot.x),
      callbackScope: this,
    });
    this.extraTimers.push(timer);
    this.plants.push({ x: slot.x, hp: PLANT_MAX_HP, rect, label: null, productionTimer: timer, slot });
  }

  // Same idea for a planted elote — its own fixture, its own rising-peso
  // timer at its own x, and the same combat registration as plantTaco().
  plantElote(slot) {
    const rect = this.add.rectangle(slot.x, LANE_Y, 40, 40, 0xeab308);
    const label = this.add.text(slot.x, LANE_Y - 28, '🌽', { fontSize: '16px' }).setOrigin(0.5);
    const timer = this.time.addEvent({
      delay: ELOTE_GROW_INTERVAL_MS,
      loop: true,
      callback: () => this.spawnPeso(slot.x, { rising: true }),
      callbackScope: this,
    });
    this.extraTimers.push(timer);
    this.plants.push({ x: slot.x, hp: PLANT_MAX_HP, rect, label, productionTimer: timer, slot });
  }

  // A monster finished eating this one — remove its fixture/label/income
  // timer, drop it from `this.plants`, and reopen its slot so the player
  // can replant there (no refund, same as PvZ never refunding an eaten
  // plant).
  destroyPlant(plant) {
    plant.productionTimer.remove();
    plant.rect.destroy();
    if (plant.label) plant.label.destroy();
    this.plants = this.plants.filter((p) => p !== plant);
    this.buildSlotPlaceholder(plant.slot);
  }

  // Shared by both peso sources (Abuela and the elote) — a coin appears,
  // can be tapped once to collect before it despawns. The elote's rises
  // straight up in place (`rising: true`, `startX` left to default to
  // `x` — no horizontal travel at all). Abuela's falls AND travels in
  // from her own house at the far left (`startX: ABUELA_HOUSE_X`),
  // landing at whatever random `x` the caller already rolled.
  spawnPeso(x, { rising = false, startX = x } = {}) {
    if (this.gameOver) return;
    const startY = rising ? LANE_Y + 4 : LANE_Y - 90;
    const endY = rising ? LANE_Y - 70 : LANE_Y - 40;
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

    this.tweens.add({
      targets: peso,
      x,
      y: endY,
      duration: 500,
      ease: rising ? 'Sine.Out' : 'Bounce.Out',
    });
  }

  // Each wave's numbers come from these three, so bumping `this.wave`
  // is the only thing advanceWave() has to do — spawnMonster() always
  // asks these for "what should a monster be right now."
  currentSpawnInterval() {
    return Math.max(MIN_SPAWN_INTERVAL_MS, BASE_SPAWN_INTERVAL_MS - (this.wave - 1) * SPAWN_DECREASE_PER_WAVE);
  }

  currentMonsterHp() {
    return Math.min(MAX_MONSTER_HP, BASE_MONSTER_HP + (this.wave - 1) * HP_INCREMENT_PER_WAVE);
  }

  currentMonsterSpeed() {
    return Math.min(MAX_MONSTER_SPEED, BASE_MONSTER_SPEED + (this.wave - 1) * SPEED_INCREMENT_PER_WAVE);
  }

  advanceWave() {
    if (this.gameOver) return;
    this.wave += 1;
    this.waveText.setText(`Oleada ${this.wave}`);
    // A repeating Phaser TimerEvent reschedules itself using its OWN
    // `.delay` after every firing — setting it here doesn't cut short
    // whatever spawn is already pending, but every spawn after this one
    // uses the faster interval.
    this.spawnTimer.delay = this.currentSpawnInterval();

    // A brief center-screen banner so a harder wave actually reads as
    // "something changed," not just a quietly faster game.
    const banner = this.add.text(400, 100, `¡Oleada ${this.wave}!`, {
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
    const monster = this.add.graphics();
    monster.setPosition(840, LANE_Y);
    this.physics.add.existing(monster);
    monster.body.setCircle(MONSTER_RADIUS, -MONSTER_RADIUS, -MONSTER_RADIUS);
    monster.hp = this.currentMonsterHp();
    monster.maxHp = monster.hp;
    // Stored on the monster (not re-read from currentMonsterSpeed() later)
    // so that resuming after it finishes eating a plant always restores
    // THIS monster's own spawn-time speed, even if a later wave has since
    // escalated the "current" speed for newly-spawned monsters.
    monster.speed = this.currentMonsterSpeed();
    monster.attackingPlant = null;
    monster.attackCooldown = 0;
    this.drawMonsterDamage(monster);
    // Add to the group BEFORE setting velocity — Arcade Physics Group.add()
    // resets a body's velocity back to 0 as part of hooking the child in,
    // so setting it beforehand gets silently wiped and the monster never
    // actually moves (it just sits frozen at its spawn point forever).
    this.monsters.add(monster);
    monster.body.setVelocityX(-monster.speed);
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
    monster.fillStyle(stage.color, 1);
    monster.beginPath();
    monster.moveTo(0, 0);
    monster.arc(0, 0, MONSTER_RADIUS, Phaser.Math.DegToRad(-90), Phaser.Math.DegToRad(-90 + stage.arcDegrees), false);
    monster.closePath();
    monster.fillPath();
  }

  // Only fires while something is actually on the lane, so a taco reads
  // as "defending," not idly spraying projectiles at nothing. `x` defaults
  // to the original free taco's position; a planted taco's own timer
  // passes its own x instead.
  fireProjectile(x = TACO_X) {
    if (this.gameOver) return;
    if (this.monsters.getChildren().length === 0) return;
    const projectile = this.add.circle(x + 32, LANE_Y, 7, 0xfde047);
    this.physics.add.existing(projectile);
    // Same ordering fix as spawnMonster() above — group.add() resets velocity.
    this.projectiles.add(projectile);
    projectile.body.setVelocityX(PROJECTILE_SPEED);
  }

  handleHit(projectile, monster) {
    projectile.destroy();
    monster.hp -= PROJECTILE_DAMAGE;
    if (monster.hp <= 0) {
      monster.destroy();
      this.killCount += 1;
      this.scoreText.setText(`Derrotados: ${this.killCount}`);
      if (this.killCount >= KILL_TARGET) {
        this.winGame();
      }
    } else {
      this.drawMonsterDamage(monster);
    }
  }

  update(time, delta) {
    if (this.gameOver) return;

    this.monsters.getChildren().forEach((monster) => {
      if (monster.attackingPlant) {
        // Already stopped, chewing through a planted defense — tick its
        // attack cooldown down by real elapsed time rather than a Phaser
        // TimerEvent, so there's nothing per-monster to clean up later.
        monster.attackCooldown -= delta;
        if (monster.attackCooldown <= 0) {
          monster.attackCooldown = PLANT_ATTACK_INTERVAL_MS;
          monster.attackingPlant.hp -= PLANT_ATTACK_DAMAGE;
          if (monster.attackingPlant.hp <= 0) {
            this.destroyPlant(monster.attackingPlant);
            monster.attackingPlant = null;
            monster.body.setVelocityX(-monster.speed);
          }
        }
      } else {
        // Not currently blocked — see if it has just reached a live
        // planted defense (one at or just ahead of its current x, within
        // contact range). Pick the closest (largest x) if more than one
        // somehow qualifies.
        const target = this.plants
          .filter((p) => p.x <= monster.x && monster.x - p.x <= PLANT_CONTACT_MARGIN)
          .sort((a, b) => b.x - a.x)[0];
        if (target) {
          monster.attackingPlant = target;
          monster.attackCooldown = PLANT_ATTACK_INTERVAL_MS;
          monster.body.setVelocityX(0);
        }
      }

      // The original taco is never in `this.plants` (it's a permanent,
      // untouchable fixture), so this loss check is unaffected by any of
      // the planted-defense combat above — a monster can only ever reach
      // it after every planted defense in its path has been destroyed.
      if (!monster.attackingPlant && monster.x <= MONSTER_REACH_X) {
        this.endGame();
      }
    });

    // Projectiles that sail past the right edge without hitting anything
    // (every monster already dead) would otherwise accumulate forever.
    this.projectiles.getChildren().forEach((projectile) => {
      if (projectile.x > 850) projectile.destroy();
    });
  }

  // Shared teardown for both ways a run can end (defeat or victory) —
  // stops every gameplay timer, closes any open plant menu, and freezes
  // physics. The `gameOver` guard means whichever outcome gets here
  // FIRST wins — a kill that both crosses KILL_TARGET and happens the
  // same tick a monster reaches the taco can't show both overlays.
  stopGameplay() {
    if (this.gameOver) return false;
    this.gameOver = true;
    this.spawnTimer.remove();
    this.fireTimer.remove();
    this.waveTimer.remove();
    this.abuelaTimer.remove();
    this.eloteTimer.remove();
    this.extraTimers.forEach((timer) => timer.remove());
    this.closePlantMenu();
    this.physics.pause();
    return true;
  }

  endGame() {
    if (!this.stopGameplay()) return;

    this.add.rectangle(400, 300, 800, 600, 0x000000, 0.65);
    this.add.text(400, 255, '¡Un Chupacabras llegó al taco!', {
      fontSize: '26px',
      fontStyle: 'bold',
      color: '#ffffff',
    }).setOrigin(0.5);
    this.add.text(400, 295, `Derrotados: ${this.killCount} — llegaste a la oleada ${this.wave}`, {
      fontSize: '18px',
      color: '#f87171',
    }).setOrigin(0.5);
    this.add.text(400, 325, `💰 Pesos reunidos: ${this.pesos}`, {
      fontSize: '16px',
      color: '#f59e0b',
    }).setOrigin(0.5);
    this.add.text(400, 360, 'Toca para reiniciar', {
      fontSize: '16px',
      color: '#94a3b8',
    }).setOrigin(0.5);

    this.input.once('pointerdown', () => this.scene.restart());
  }

  // Victory — KILL_TARGET total monsters defeated (see that constant's
  // own comment for why this mechanism specifically, among the options
  // Scott was given).
  winGame() {
    if (!this.stopGameplay()) return;

    this.add.rectangle(400, 300, 800, 600, 0x000000, 0.65);
    this.add.text(400, 255, '¡Ganaste! Protegiste la casa de Abuela.', {
      fontSize: '26px',
      fontStyle: 'bold',
      color: '#4ade80',
    }).setOrigin(0.5);
    this.add.text(400, 295, `Derrotados: ${this.killCount} — llegaste a la oleada ${this.wave}`, {
      fontSize: '18px',
      color: '#86efac',
    }).setOrigin(0.5);
    this.add.text(400, 325, `💰 Pesos reunidos: ${this.pesos}`, {
      fontSize: '16px',
      color: '#f59e0b',
    }).setOrigin(0.5);
    this.add.text(400, 360, 'Toca para reiniciar', {
      fontSize: '16px',
      color: '#94a3b8',
    }).setOrigin(0.5);

    this.input.once('pointerdown', () => this.scene.restart());
  }
}
