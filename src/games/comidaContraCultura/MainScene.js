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
// periodically (a fixed fixture for now, not yet a placed/bought plant),
// and the elote (corn — Scott's call: corn is a big enough part of the
// economy that it made sense as the sunflower-equivalent generator, not
// a piggy bank) grows its own on its own timer. The two sources animate
// differently on purpose: Abuela's peso falls (she's tossing it in from
// above), the elote's peso rises (it grows up out of the plant, same as
// a PvZ sunflower's sun popping upward before it's collected) — see
// spawnPeso()'s `rising` option. A peso isn't collected automatically;
// it has to be tapped before its lifetime runs out, same as PvZ's sun
// despawning if ignored. There is no shop yet — pesos just accumulate.
// Spending them (a menu of foods to place, each with its own cost) is
// the deliberately-deferred next phase, once the taco isn't the only
// food in the game — see docs/comida-contra-cultura.md.
const PESO_VALUE = 10;
const PESO_LIFETIME_MS = 6000;
const ABUELA_DROP_INTERVAL_MS = 7000;
const ELOTE_GROW_INTERVAL_MS = 9000;
const ABUELA_X = 650;
const ELOTE_X = TACO_X + 70;

// Planting — a row of fixed empty slots along the same single lane where
// pesos actually get spent: tap an empty slot to open a tiny two-button
// menu (plant a taco for more firepower, or an elote for more passive
// income), each with its own cost. A planted taco/elote behaves exactly
// like the original free one (its own fire/grow timer at its own x) —
// there's no new food type yet, just more copies of the two that already
// exist. Costs are a first guess, not tuned/confirmed with Scott — same
// "hardcoded until the shape settles" posture as the wave-escalation
// constants above.
const SLOT_XS = [220, 290, 360, 430, 500];
const TACO_COST = 50;
const ELOTE_COST = 75;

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
    this.add.text(ABUELA_X, 160, '👵 Abuela', {
      fontSize: '14px',
      color: '#fbcfe8',
    }).setOrigin(0.5);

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
      callback: () => this.spawnPeso(ABUELA_X),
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
      const placeholder = this.add.rectangle(x, LANE_Y, 44, 44)
        .setStrokeStyle(2, 0x94a3b8, 0.7)
        .setInteractive({ useHandCursor: true });
      const plusSign = this.add.text(x, LANE_Y, '+', {
        fontSize: '22px',
        color: '#94a3b8',
      }).setOrigin(0.5);
      const slot = { x, placeholder, plusSign };
      placeholder.on('pointerdown', () => this.openPlantMenu(slot));
      return slot;
    });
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
    if (kind === 'taco') this.plantTaco(slot.x);
    else this.plantElote(slot.x);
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
  // own fixture, its own fire timer at its own x. fireProjectile(x) already
  // defaults to TACO_X, so this is the only new wiring needed.
  plantTaco(x) {
    this.add.rectangle(x, LANE_Y, 50, 50, 0xfbbf24);
    const timer = this.time.addEvent({
      delay: FIRE_INTERVAL_MS,
      loop: true,
      callback: () => this.fireProjectile(x),
      callbackScope: this,
    });
    this.extraTimers.push(timer);
  }

  // Same idea for a planted elote — its own fixture, its own rising-peso
  // timer at its own x.
  plantElote(x) {
    this.add.rectangle(x, LANE_Y, 40, 40, 0xeab308);
    this.add.text(x, LANE_Y - 28, '🌽', { fontSize: '16px' }).setOrigin(0.5);
    const timer = this.time.addEvent({
      delay: ELOTE_GROW_INTERVAL_MS,
      loop: true,
      callback: () => this.spawnPeso(x, { rising: true }),
      callbackScope: this,
    });
    this.extraTimers.push(timer);
  }

  // Shared by both peso sources (Abuela and the elote) — a coin appears
  // near `x`, can be tapped once to collect before it despawns. Abuela's
  // falls (she's tossing it in from above); the elote's rises (it grows
  // up out of the plant) — `rising` picks which.
  spawnPeso(x, { rising = false } = {}) {
    if (this.gameOver) return;
    const startY = rising ? LANE_Y + 4 : LANE_Y - 90;
    const endY = rising ? LANE_Y - 70 : LANE_Y - 40;
    const peso = this.add.circle(x, startY, 14, 0xf59e0b).setInteractive({ useHandCursor: true });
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
    const monster = this.add.circle(840, LANE_Y, 26, 0xdc2626);
    this.physics.add.existing(monster);
    monster.hp = this.currentMonsterHp();
    // Add to the group BEFORE setting velocity — Arcade Physics Group.add()
    // resets a body's velocity back to 0 as part of hooking the child in,
    // so setting it beforehand gets silently wiped and the monster never
    // actually moves (it just sits frozen at its spawn point forever).
    this.monsters.add(monster);
    monster.body.setVelocityX(-this.currentMonsterSpeed());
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
    }
  }

  update() {
    if (this.gameOver) return;

    this.monsters.getChildren().forEach((monster) => {
      if (monster.x <= MONSTER_REACH_X) {
        this.endGame();
      }
    });

    // Projectiles that sail past the right edge without hitting anything
    // (every monster already dead) would otherwise accumulate forever.
    this.projectiles.getChildren().forEach((projectile) => {
      if (projectile.x > 850) projectile.destroy();
    });
  }

  endGame() {
    this.gameOver = true;
    this.spawnTimer.remove();
    this.fireTimer.remove();
    this.waveTimer.remove();
    this.abuelaTimer.remove();
    this.eloteTimer.remove();
    this.extraTimers.forEach((timer) => timer.remove());
    this.closePlantMenu();
    this.physics.pause();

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
}
