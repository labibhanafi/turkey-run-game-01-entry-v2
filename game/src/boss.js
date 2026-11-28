// The boss chef: the Kitchen's final hunter. He PATROLS the kitchen floor,
// TELEGRAPHS a charge with a shout when the turkey comes close, CHARGES at
// full speed with his cleaver raised, and STAGGERS, dizzy, when the charge
// misses — a jumped-over or dodged charge is the turkey's opening. One state
// at a time, with a visible "SPOTTED!" flash the moment a patrol turns into a
// telegraph. He only hunts in stage 3 (the Kitchen).
import { CHEF, FIELD } from './config.js';

export const BOSS_PATROL = 'patrol';
export const BOSS_TELEGRAPH = 'telegraph';
export const BOSS_CHARGE = 'charge';
export const BOSS_STAGGER = 'stagger';

export function createBoss() {
  const boss = {
    x: 700,
    y: FIELD.groundY - CHEF.height,
    width: CHEF.width,
    height: CHEF.height,
    state: BOSS_PATROL,
    stateTime: 0,
    patrolDir: -1,
    chargeDir: 1,
    spottedFlash: 0,
    walkPhase: 0,
    dodged: false,
  };

  function reset() {
    boss.x = 700;
    boss.y = FIELD.groundY - CHEF.height;
    boss.state = BOSS_PATROL;
    boss.stateTime = 0;
    boss.patrolDir = -1;
    boss.chargeDir = 1;
    boss.spottedFlash = 0;
    boss.walkPhase = 0;
    boss.dodged = false;
  }

  function enterTelegraph(dir) {
    boss.state = BOSS_TELEGRAPH;
    boss.stateTime = 0;
    boss.chargeDir = dir;
    boss.spottedFlash = 1.1;
  }

  /**
   * One fixed step. `player` is the turkey, `stage` the stage index.
   * Returns 'caught' when the chef grabs the turkey, else ''.
   */
  function update(dt, player, stage) {
    boss.stateTime += dt;
    if (boss.spottedFlash > 0) boss.spottedFlash = Math.max(0, boss.spottedFlash - dt);
    if (stage !== 2) return '';
    const turkeyX = player.x + player.width / 2;
    const bossX = boss.x + boss.width / 2;
    const gap = turkeyX - bossX;

    if (boss.state === BOSS_PATROL) {
      boss.x += boss.patrolDir * CHEF.patrolSpeed * dt;
      boss.walkPhase += dt * 7;
      if (boss.x < CHEF.patrolMinX) {
        boss.x = CHEF.patrolMinX;
        boss.patrolDir = 1;
      } else if (boss.x > CHEF.patrolMaxX) {
        boss.x = CHEF.patrolMaxX;
        boss.patrolDir = -1;
      }
      if (!player.hidden && Math.abs(gap) < CHEF.triggerRange && player.grounded) {
        enterTelegraph(gap > 0 ? 1 : -1);
      }
    } else if (boss.state === BOSS_TELEGRAPH) {
      // Shouting, cleaver raised, feet planted: the warning before the charge.
      boss.walkPhase += dt * 3;
      if (boss.stateTime >= CHEF.telegraphSeconds) {
        boss.state = BOSS_CHARGE;
        boss.stateTime = 0;
        boss.dodged = false;
      }
    } else if (boss.state === BOSS_CHARGE) {
      boss.x += boss.chargeDir * CHEF.chargeSpeed * dt;
      boss.walkPhase += dt * 16;
      const hitWall = boss.x <= 0 || boss.x >= FIELD.width - boss.width;
      if (hitWall) {
        boss.x = Math.max(0, Math.min(FIELD.width - boss.width, boss.x));
        boss.state = BOSS_STAGGER;
        boss.stateTime = 0;
        boss.dodged = true;
      } else if (boss.stateTime >= CHEF.chargeSeconds) {
        // Ran past the turkey without catching it: dizzy.
        boss.state = BOSS_STAGGER;
        boss.stateTime = 0;
        boss.dodged = true;
      }
    } else if (boss.state === BOSS_STAGGER) {
      boss.walkPhase += dt * 2;
      if (boss.stateTime >= CHEF.staggerSeconds) {
        boss.state = BOSS_PATROL;
        boss.stateTime = 0;
        boss.patrolDir = gap > 0 ? 1 : -1;
      }
    }

    // Grabbed! Within reach and not jumping clear over his tall hat, and a
    // dashing turkey rolls straight through him: a dash is a dodge roll.
    const overlapX = player.x < boss.x + boss.width - 8 && player.x + player.width > boss.x + 8;
    const lowEnough = player.y + player.height > boss.y + 120;
    if (overlapX && lowEnough && !player.hidden && player.invulnerable <= 0 && player.dashT <= 0) {
      return 'caught';
    }
    return '';
  }

  return { boss, reset, update };
}
