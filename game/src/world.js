// The game's rules and state, with no drawing and no browser in it: the turkey's
// run, jump, dash and hide, the farmer's hunt, the boss chef's charge, falling
// and flying carving knives, the kitchen oven, five power-ups, three stages and
// the escape. step() advances one fixed step and returns what happened as bit
// flags, so the caller can react (sound, announcements) without the world
// knowing about screens or sound.
import {
  CHEF, CORN, ESCAPE_DISTANCE, FIELD, FARMER, KNIFE, LIVES, OVEN, PLAYER, POOL_SIZE, POWERUP,
} from './config.js';
import { createBoss, BOSS_CHARGE, BOSS_TELEGRAPH } from './boss.js';
import { createFarmer, FARMER_CHASE } from './farmer.js';
import { ACTION_DASH, ACTION_HIDE, ACTION_JUMP } from './input.js';
import { createOven } from './oven.js';
import { createParticles } from './particles.js';
import {
  KIND_CHILLI, KIND_CORN, KIND_GOLD_CORN, KIND_KNIFE_FALL, KIND_KNIFE_FLY, KIND_SHIELD, KIND_WING,
  POWER_KINDS, applyPowerup,
} from './powerups.js';
import { stageFor } from './stages.js';

export {
  KIND_CHILLI, KIND_CORN, KIND_GOLD_CORN, KIND_KNIFE_FALL, KIND_KNIFE_FLY, KIND_SHIELD, KIND_WING,
};

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_POWER = 4;
export const EVENT_OVER_CAUGHT = 8;
export const EVENT_ESCAPED = 16;
export const EVENT_SPOTTED = 32;
export const EVENT_STAGE = 64;
export const EVENT_DASH = 128;
export const EVENT_HIDE = 256;
export const EVENT_SHIELD_BLOCK = 512;
export const EVENT_BOSS_DODGED = 1024;
export const EVENT_BOSS_SPOTTED = 2048;

/** Metres per pixel of rightward running. */
const PX_PER_METRE = 14;
/** Hiding spots (haystacks) and their width. */
const HAYSTACKS = [{ x: 240, width: 90 }, { x: 640, width: 90 }, { x: 940, width: 90 }];
/** How close the turkey must be to a haystack for its one HIDE hint to show. */
const HINT_NEAR = 120;
/** Slow puddles (farmyard and barn only) and jump-over hay bales. */
const PUDDLES = [{ x: 480, width: 120 }, { x: 880, width: 120 }];
const BALES = [{ x: 520, width: 70, height: 46 }, { x: 820, width: 70, height: 46 }];

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const farmerApi = createFarmer();
  const bossApi = createBoss();
  const ovenApi = createOven();
  const particles = createParticles(random);
  const player = {
    x: 0, y: FIELD.groundY - PLAYER.height, width: PLAYER.width, height: PLAYER.height,
    vy: 0, grounded: true, facing: 1, invulnerable: 0, shield: false,
    boostT: 0, chilliT: 0, dashT: 0, dashCd: 0, hidden: false, hiddenT: 0, hideCd: 0, runPhase: 0,
  };
  const items = [];
  for (let i = 0; i < POOL_SIZE; i += 1) {
    items.push({ active: false, kind: KIND_KNIFE_FALL, x: 0, y: 0, width: 0, height: 0, speed: 0, vx: 0 });
  }
  const state = {
    player, items, particles,
    farmer: farmerApi.farmer,
    boss: bossApi.boss,
    oven: ovenApi.oven,
    haystacks: HAYSTACKS,
    puddles: PUDDLES,
    bales: BALES,
    nearHay: null,
    score: 0, lives: LIVES, distance: 0, stage: 0, elapsed: 0,
    knifeTimer: 0.8, flyTimer: 2, cornTimer: 1, powerTimer: 5, powerIndex: 0,
    escaped: false, over: false, lastHit: '',
  };
  let prevBossState = bossApi.boss.state;

  function reset() {
    player.x = (FIELD.width - player.width) / 2;
    player.y = FIELD.groundY - player.height;
    player.vy = 0;
    player.grounded = true;
    player.facing = 1;
    player.invulnerable = 0;
    player.shield = false;
    player.boostT = 0;
    player.chilliT = 0;
    player.dashT = 0;
    player.dashCd = 0;
    player.hidden = false;
    player.hiddenT = 0;
    player.hideCd = 0;
    player.runPhase = 0;
    for (const item of items) item.active = false;
    farmerApi.reset();
    bossApi.reset();
    ovenApi.reset();
    particles.reset();
    prevBossState = bossApi.boss.state;
    state.nearHay = null;
    state.score = 0;
    state.lives = LIVES;
    state.distance = 0;
    state.stage = 0;
    state.elapsed = 0;
    state.knifeTimer = KNIFE.fallInterval;
    state.flyTimer = KNIFE.flyInterval;
    state.cornTimer = CORN.interval;
    state.powerTimer = POWERUP.interval;
    state.powerIndex = 0;
    state.escaped = false;
    state.over = false;
  }

  function freeItem() {
    for (let i = 0; i < items.length; i += 1) if (!items[i].active) return items[i];
    return null;
  }

  function spawnKnifeFall() {
    const item = freeItem();
    if (!item) return;
    item.active = true;
    item.kind = KIND_KNIFE_FALL;
    item.width = KNIFE.fallWidth;
    item.height = KNIFE.fallHeight;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = KNIFE.fallSpeed + KNIFE.fallPerStage * state.stage + random() * 80;
    item.vx = 0;
  }

  function spawnKnifeFly() {
    const item = freeItem();
    if (!item) return;
    const fromLeft = random() < 0.5;
    item.active = true;
    item.kind = KIND_KNIFE_FLY;
    item.width = KNIFE.flyWidth;
    item.height = KNIFE.flyHeight;
    item.y = FIELD.groundY - PLAYER.height - 6 + random() * 20;
    item.x = fromLeft ? -item.width : FIELD.width;
    item.vx = (fromLeft ? 1 : -1) * (KNIFE.flySpeed + KNIFE.flyPerStage * state.stage);
    item.speed = 0;
  }

  function spawnCorn() {
    const item = freeItem();
    if (!item) return;
    item.active = true;
    item.kind = KIND_CORN;
    item.width = CORN.size;
    item.height = CORN.size;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = CORN.fallSpeed;
    item.vx = 0;
  }

  function spawnPowerup() {
    const item = freeItem();
    if (!item) return;
    item.active = true;
    item.kind = POWER_KINDS[state.powerIndex % POWER_KINDS.length];
    state.powerIndex += 1;
    item.width = POWERUP.size;
    item.height = POWERUP.size;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = POWERUP.fallSpeed;
    item.vx = 0;
  }

  /** Lose one life to a hit; returns the events that follow (hit, maybe game over). */
  function takeHit(cause) {
    state.lastHit = cause;
    if (state.lives <= 0) return EVENT_HIT | EVENT_OVER_CAUGHT;
    if (player.shield) {
      player.shield = false;
      player.invulnerable = PLAYER.invulnerable;
      particles.burstFeathers(player.x + player.width / 2, player.y + 10, 8);
      return EVENT_SHIELD_BLOCK;
    }
    state.lives -= 1;
    player.invulnerable = PLAYER.invulnerable;
    particles.burstFeathers(player.x + player.width / 2, player.y + 10, 14);
    if (state.lives <= 0) {
      state.over = true;
      return EVENT_HIT | EVENT_OVER_CAUGHT;
    }
    return EVENT_HIT;
  }

  function inPuddle() {
    if (state.stage === 2) return false;
    const centre = player.x + player.width / 2;
    for (const puddle of PUDDLES) {
      if (centre > puddle.x && centre < puddle.x + puddle.width) return true;
    }
    return false;
  }

  function baleAt(feetY, x, width) {
    if (state.stage === 2) return null;
    for (const bale of BALES) {
      const top = FIELD.groundY - bale.height;
      if (x + width > bale.x && x < bale.x + bale.width && feetY > top + 8) return bale;
    }
    return null;
  }

  function nearestHaystack() {
    const centre = player.x + player.width / 2;
    let best = null;
    let bestDist = Infinity;
    for (const hay of HAYSTACKS) {
      const dist = Math.abs(centre - (hay.x + hay.width / 2));
      if (dist < bestDist) {
        bestDist = dist;
        best = hay;
      }
    }
    return bestDist <= HINT_NEAR ? best : null;
  }

  /**
   * One fixed step. `direction` is -1, 0 or 1; `actions` is a bit mask of the
   * one-shot presses (jump/dash/hide). With `harmless` set (the title screen's
   * backdrop) things fall but nothing touches the player and nothing scores.
   */
  function step(dt, direction, actions, harmless) {
    let events = 0;
    state.elapsed += dt;
    particles.update(dt);

    // Timers tick down.
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (player.boostT > 0) player.boostT = Math.max(0, player.boostT - dt);
    if (player.chilliT > 0) player.chilliT = Math.max(0, player.chilliT - dt);
    if (player.dashT > 0) player.dashT = Math.max(0, player.dashT - dt);
    if (player.dashCd > 0) player.dashCd = Math.max(0, player.dashCd - dt);
    if (player.hideCd > 0) player.hideCd = Math.max(0, player.hideCd - dt);
    if (player.hidden) {
      player.hiddenT -= dt;
      if (player.hiddenT <= 0) player.hidden = false;
    }

    // Hide: duck into a nearby haystack; the farmer loses the trail.
    if (!harmless && (actions & ACTION_HIDE) && !player.hidden) {
      const hay = farmerApi.canHide(player, HAYSTACKS);
      if (hay) {
        player.hidden = true;
        player.hiddenT = PLAYER.hideTime;
        player.hideCd = PLAYER.hideCooldown;
        events |= EVENT_HIDE;
      }
    }

    // Dash: a burst of speed with a cooldown, kicking up dust.
    if (!harmless && (actions & ACTION_DASH) && player.dashCd <= 0 && !player.hidden) {
      player.dashT = PLAYER.dashTime;
      player.dashCd = PLAYER.dashCooldown;
      particles.puffDust(player.x + player.width / 2, FIELD.groundY, 6);
      events |= EVENT_DASH;
    }

    // Jump: only from the ground (or a bale top).
    if (!harmless && (actions & ACTION_JUMP) && player.grounded && !player.hidden) {
      player.vy = -PLAYER.jumpSpeed;
      player.grounded = false;
    }

    // Move: dash overrides, boost quickens, puddles slow.
    let speed = player.boostT > 0 ? PLAYER.boostSpeed : PLAYER.runSpeed;
    if (inPuddle()) speed *= 0.6;
    if (player.dashT > 0) speed = PLAYER.dashSpeed;
    const oldX = player.x;
    if (!player.hidden) {
      if (direction !== 0) player.facing = direction;
      let nextX = player.x + direction * speed * dt;
      nextX = Math.max(0, Math.min(FIELD.width - player.width, nextX));
      const bale = baleAt(player.y + player.height, nextX, player.width);
      if (bale) {
        // Blocked by a hay bale: stop at its side unless jumping clear over it.
        nextX = direction > 0 ? bale.x - player.width : bale.x + bale.width;
      }
      player.x = nextX;
      if (player.x > oldX) {
        const gained = (player.x - oldX) / PX_PER_METRE;
        state.distance += gained;
        if (!harmless) state.score += gained * 10;
      }
      if (direction !== 0 && player.grounded) player.runPhase += dt * 12;
    }

    // Gravity and landing (ground or a bale top).
    if (!player.hidden) {
      const wasAirborne = !player.grounded;
      player.vy += PLAYER.gravity * dt;
      player.y += player.vy * dt;
      const groundTop = FIELD.groundY - player.height;
      if (player.y >= groundTop) {
        if (wasAirborne && player.vy > 500) particles.puffDust(player.x + player.width / 2, FIELD.groundY, 4);
        player.y = groundTop;
        player.vy = 0;
        player.grounded = true;
      } else {
        player.grounded = false;
        for (const bale of BALES) {
          if (state.stage === 2) break;
          const top = FIELD.groundY - bale.height;
          if (player.vy >= 0 && player.y + player.height >= top && player.y + player.height - player.vy * dt <= top + 2
            && player.x + player.width > bale.x + 4 && player.x < bale.x + bale.width - 4) {
            player.y = top - player.height;
            player.vy = 0;
            player.grounded = true;
          }
        }
      }
    }

    // The one HIDE hint: only the nearest haystack, only when the turkey is close.
    state.nearHay = harmless ? null : nearestHaystack();

    // Stage follows distance; each new stage pays a bonus and a confetti pop.
    const nextStage = stageFor(state.distance);
    if (nextStage !== state.stage) {
      state.stage = nextStage;
      if (!harmless) {
        state.score += 100;
        particles.burstConfetti(player.x + player.width / 2, player.y, 16);
        events |= EVENT_STAGE;
      }
    }

    // Escape: 300 metres and the turkey is free.
    if (!harmless && !state.escaped && state.distance >= ESCAPE_DISTANCE) {
      state.escaped = true;
      state.over = true;
      particles.burstConfetti(player.x + player.width / 2, player.y, 60);
      particles.burstFeathers(player.x + player.width / 2, player.y + 10, 20);
      return events | EVENT_ESCAPED;
    }

    // The hunters: the farmer in the Farmyard and Barn, the boss chef in the Kitchen.
    if (!harmless) {
      if (state.stage === 2) {
        const before = bossApi.boss.state;
        const caught = bossApi.update(dt, player, state.stage);
        if (before !== BOSS_TELEGRAPH && bossApi.boss.state === BOSS_TELEGRAPH) {
          events |= EVENT_BOSS_SPOTTED;
        }
        if (before !== BOSS_CHARGE && bossApi.boss.state === BOSS_CHARGE) {
          particles.puffDust(bossApi.boss.x + bossApi.boss.width / 2, FIELD.groundY, 8);
        }
        if (bossApi.boss.dodged && prevBossState === BOSS_CHARGE) {
          state.score += CHEF.dodgePoints;
          particles.burstFeathers(player.x + player.width / 2, player.y, 10);
          events |= EVENT_BOSS_DODGED;
          bossApi.boss.dodged = false;
        }
        prevBossState = bossApi.boss.state;
        if (caught === 'caught') {
          events |= takeHit('chef');
          if (!state.over) {
            player.x = Math.min(FIELD.width - player.width, player.x + 130);
            bossApi.boss.x = 700;
            bossApi.reset();
            prevBossState = bossApi.boss.state;
          }
          if (state.over) return events;
        }
      } else {
        const before = farmerApi.farmer.state;
        const caught = farmerApi.update(dt, player, state.stage, HAYSTACKS);
        if (before !== FARMER_CHASE && farmerApi.farmer.state === FARMER_CHASE && farmerApi.farmer.spottedFlash > 0) {
          events |= EVENT_SPOTTED;
        }
        if (caught === 'caught') {
          events |= takeHit('farmer');
          if (!state.over) {
            // Knocked forward, farmer sent back to the start of the chase.
            player.x = Math.min(FIELD.width - player.width, player.x + 130);
            farmerApi.farmer.x = 40;
            farmerApi.reset();
          }
          if (state.over) return events;
        }
      }
    }

    // The oven cooks anyone lingering in front of it (Kitchen only).
    if (!harmless) {
      const burned = ovenApi.update(dt, player, state.stage);
      if (burned === 'burned') {
        events |= takeHit('oven');
        if (state.over) return events;
      }
    }

    // Spawning.
    state.knifeTimer -= dt;
    if (state.knifeTimer <= 0) {
      spawnKnifeFall();
      state.knifeTimer += Math.max(0.22, KNIFE.fallInterval * Math.pow(KNIFE.fallScale, state.stage));
    }
    if (state.stage >= 1) {
      state.flyTimer -= dt;
      if (state.flyTimer <= 0) {
        spawnKnifeFly();
        state.flyTimer += Math.max(0.7, KNIFE.flyInterval - 0.2 * state.stage);
      }
    }
    state.cornTimer -= dt;
    if (state.cornTimer <= 0) {
      spawnCorn();
      state.cornTimer += CORN.interval + random() * CORN.intervalJitter;
    }
    state.powerTimer -= dt;
    if (state.powerTimer <= 0) {
      spawnPowerup();
      state.powerTimer += POWERUP.interval + random() * POWERUP.intervalJitter;
    }

    // Falling / flying things move, land, and collide.
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (!item.active) continue;
      if (item.kind === KIND_KNIFE_FLY) {
        item.x += item.vx * dt;
        if (item.x < -item.width - 20 || item.x > FIELD.width + 20) {
          item.active = false;
          if (!harmless) state.score += KNIFE.dodgePoints;
        }
      } else {
        item.y += item.speed * dt;
        if (item.y > FIELD.groundY) {
          item.active = false;
          if (item.kind === KIND_KNIFE_FALL && !harmless) state.score += KNIFE.dodgePoints;
          continue;
        }
      }
      if (harmless || player.hidden || !overlaps(item, player)) continue;
      if (item.kind === KIND_CORN) {
        item.active = false;
        state.score += CORN.points;
        events |= EVENT_CORN;
      } else if (item.kind === KIND_SHIELD || item.kind === KIND_WING
        || item.kind === KIND_GOLD_CORN || item.kind === KIND_CHILLI) {
        item.active = false;
        const applied = applyPowerup(player, item.kind, events, EVENT_POWER);
        events = applied.events;
        state.score += applied.points;
        if (item.kind === KIND_GOLD_CORN) {
          particles.burstConfetti(item.x + item.width / 2, item.y, 14);
        }
        if (item.kind === KIND_CHILLI) {
          player.chilliT = 3;
          particles.puffDust(player.x + player.width / 2, FIELD.groundY, 8);
        }
      } else if (player.invulnerable <= 0) {
        item.active = false;
        events |= takeHit('knife');
        if (state.over) return events;
      }
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
