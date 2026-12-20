import Phaser from 'phaser';

// Comida contra Cultura — first-step mechanics prototype (see
// docs/comida-contra-cultura.md). Placeholder shapes only, no art yet:
// a colored square stands in for the taco (the defender), a circle for
// the Chupacabras (the enemy). Deliberately a single lane — the point of
// this pass is proving "the taco shoots and the monster takes damage"
// works, not the full tower-defense layout (multiple lanes, a resource
// economy, several food types) that comes later once this feels right.
export const LANE_Y = 300;
export const TACO_X = 80;
const SPAWN_INTERVAL_MS = 2500;
const FIRE_INTERVAL_MS = 800;
const PROJECTILE_SPEED = 420;
const MONSTER_SPEED = 55;
const PROJECTILE_DAMAGE = 10;
const MONSTER_MAX_HP = 30;
const MONSTER_REACH_X = TACO_X + 45; // how close a monster gets before it "reaches" the taco

export default class MainScene extends Phaser.Scene {
  constructor() {
    super('MainScene');
  }

  create() {
    this.gameOver = false;
    this.killCount = 0;

    // Lane background — a plain strip, not art; just enough to read as
    // "the ground the action happens on."
    this.add.rectangle(400, LANE_Y, 800, 140, 0x365314);

    // The taco: a defender that never moves (a static arcade body).
    this.taco = this.add.rectangle(TACO_X, LANE_Y, 50, 50, 0xfbbf24);
    this.physics.add.existing(this.taco, true);

    this.projectiles = this.physics.add.group();
    this.monsters = this.physics.add.group();

    this.scoreText = this.add.text(16, 16, 'Derrotados: 0', {
      fontSize: '22px',
      fontStyle: 'bold',
      color: '#ffffff',
    });

    this.physics.add.overlap(this.projectiles, this.monsters, this.handleHit, null, this);

    this.spawnTimer = this.time.addEvent({
      delay: SPAWN_INTERVAL_MS,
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
  }

  spawnMonster() {
    if (this.gameOver) return;
    const monster = this.add.circle(840, LANE_Y, 26, 0xdc2626);
    this.physics.add.existing(monster);
    monster.hp = MONSTER_MAX_HP;
    // Add to the group BEFORE setting velocity — Arcade Physics Group.add()
    // resets a body's velocity back to 0 as part of hooking the child in,
    // so setting it beforehand gets silently wiped and the monster never
    // actually moves (it just sits frozen at its spawn point forever).
    this.monsters.add(monster);
    monster.body.setVelocityX(-MONSTER_SPEED);
  }

  // Only fires while something is actually on the lane, so the taco
  // reads as "defending," not idly spraying projectiles at nothing.
  fireProjectile() {
    if (this.gameOver) return;
    if (this.monsters.getChildren().length === 0) return;
    const projectile = this.add.circle(TACO_X + 32, LANE_Y, 7, 0xfde047);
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
    this.physics.pause();

    this.add.rectangle(400, 300, 800, 600, 0x000000, 0.65);
    this.add.text(400, 270, '¡Un Chupacabras llegó al taco!', {
      fontSize: '26px',
      fontStyle: 'bold',
      color: '#ffffff',
    }).setOrigin(0.5);
    this.add.text(400, 310, `Derrotados: ${this.killCount}`, {
      fontSize: '18px',
      color: '#f87171',
    }).setOrigin(0.5);
    this.add.text(400, 345, 'Toca para reiniciar', {
      fontSize: '16px',
      color: '#94a3b8',
    }).setOrigin(0.5);

    this.input.once('pointerdown', () => this.scene.restart());
  }
}
