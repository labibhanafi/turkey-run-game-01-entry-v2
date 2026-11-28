// The screenshot scenes behind ?shot=start|play|kitchen|end|caught. Each one plays
// the real rules forward from a fresh world for a fixed number of steps, steered by
// a simple autopilot (look ahead each way the turkey could move, keep clear of
// knives, jump the bales, dash from the hunter, hide when cornered), so the frame
// is what a short game really looks like and the same seed always gives the same
// frame. After the autopilot, each scene is STAGED: the hunter is placed close
// behind the turkey, a knife with a real blade body and a power-up are put in
// frame, and the turkey is caught mid-dash or mid-jump — all legal game state,
// drawn by the real renderer. ?shot=start stages the title, ?shot=play a
// Farmyard chase, ?shot=kitchen a Kitchen run with the boss chef, ?shot=end a
// successful escape, ?shot=caught a capture.
import { ESCAPE_DISTANCE, FIELD, KNIFE, PLAYER, STEP } from './config.js';
import { ACTION_DASH, ACTION_HIDE, ACTION_JUMP } from './input.js';
import {
  EVENT_ESCAPED, EVENT_OVER_CAUGHT, KIND_CORN, KIND_GOLD_CORN, KIND_KNIFE_FALL, KIND_KNIFE_FLY,
} from './world.js';
import {
  SCREEN_OVER_CAUGHT, SCREEN_OVER_ESCAPED, SCREEN_PLAY, SCREEN_TITLE,
} from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 10;
const PLAY_DISTANCE_CAP = 75;
const KITCHEN_DISTANCE = 215;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;
/** How far ahead, in seconds, the autopilot checks each way it could move. */
const HORIZON_PLAY = 2.2;
const HORIZON_END = 2.5;
const HORIZON_CAUGHT = 0.25;
/** Extra room, each side, it keeps between the turkey and a knife. */
const MARGIN = 18;

/** The hunter chasing the turkey right now: the farmer, or the boss chef in the Kitchen. */
function chaserOf(state) {
  return state.stage === 2 ? state.boss : state.farmer;
}

/** Seconds until moving in `direction` runs the turkey into a knife (falling or
 * flying); Infinity when it never does. Flying knives move sideways, so their
 * future x is predicted too. */
function timeToHit(state, direction, horizon) {
  const player = state.player;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.min(FIELD.width - player.width, Math.max(0, player.x + direction * PLAYER.runSpeed * t));
    for (let i = 0; i < state.items.length; i += 1) {
      const item = state.items[i];
      if (!item.active || (item.kind !== KIND_KNIFE_FALL && item.kind !== KIND_KNIFE_FLY)) continue;
      const kx = item.kind === KIND_KNIFE_FLY ? item.x + item.vx * t : item.x;
      const y = item.kind === KIND_KNIFE_FALL ? item.y + item.speed * t : item.y;
      if (y + item.height > player.y && y < player.y + player.height
        && kx < x + player.width + MARGIN && kx + item.width > x - MARGIN) return t;
    }
  }
  return Infinity;
}

function nearestFlyingKnife(state) {
  const player = state.player;
  let best = null;
  let bestDist = Infinity;
  for (let i = 0; i < state.items.length; i += 1) {
    const item = state.items[i];
    if (!item.active || item.kind !== KIND_KNIFE_FLY) continue;
    const closing = item.vx > 0 ? (player.x - (item.x + item.width)) : (item.x - (player.x + player.width));
    if (closing > 0 && closing < bestDist && item.y + item.height > player.y + 8) {
      bestDist = closing;
      best = item;
    }
  }
  return { knife: best, dist: bestDist };
}

/** Of the three ways to move, the one that stays clear of falling knives longest. */
function dodgeDirection(state, horizon, preferred) {
  const times = { '-1': timeToHit(state, -1, horizon), 0: timeToHit(state, 0, horizon), 1: timeToHit(state, 1, horizon) };
  const order = [preferred, -preferred, 0];
  let best = order[0];
  for (const dir of order) {
    if (times[dir] > times[best]) best = dir;
  }
  return best;
}

function baleAhead(state, direction) {
  if (state.stage === 2 || direction <= 0) return false;
  const player = state.player;
  for (const bale of state.bales) {
    const gap = bale.x - (player.x + player.width);
    if (gap > 0 && gap < 70 && player.grounded) return true;
  }
  return false;
}

/**
 * Would a jump right now, in `direction`, fly the turkey into a knife — or land
 * it under one? The jump carries the turkey ~290 px sideways over 0.68 s, so the
 * arc is simulated against every knife predicted to cross the jump corridor
 * (the turkey's path plus a little room), plus the moment of landing. A jump
 * is only taken when the arc and the landing are clear.
 */
function jumpArcClear(state, direction) {
  const player = state.player;
  const speed = player.boostT > 0 ? PLAYER.boostSpeed : PLAYER.runSpeed;
  const groundY = FIELD.groundY - player.height;
  const corridorLo = direction > 0 ? player.x - 40 : player.x - 320;
  const corridorHi = direction > 0 ? player.x + 360 : player.x + player.width + 40;
  for (let t = SAMPLE; t <= 0.85; t += SAMPLE) {
    const x = Math.min(FIELD.width - player.width, Math.max(0, player.x + direction * speed * t));
    const arcY = player.y - PLAYER.jumpSpeed * t + (PLAYER.gravity / 2) * t * t;
    const y = arcY > groundY ? groundY : arcY;
    for (let i = 0; i < state.items.length; i += 1) {
      const item = state.items[i];
      if (!item.active || (item.kind !== KIND_KNIFE_FALL && item.kind !== KIND_KNIFE_FLY)) continue;
      const kx = item.kind === KIND_KNIFE_FLY ? item.x + item.vx * t : item.x;
      if (kx + item.width < corridorLo || kx > corridorHi) continue;
      const ky = item.kind === KIND_KNIFE_FALL ? item.y + item.speed * t : item.y;
      if (kx < x + player.width && kx + item.width > x && ky < y + player.height && ky + item.height > y) return false;
    }
  }
  return true;
}

/**
 * The autopilot's move for one step: mostly run right (distance is the escape),
 * dodge falling knives, jump bales and flying knives, dash when the hunter
 * closes in, hide in a haystack when cornered — and when the hunter has the
 * turkey pinned against the right edge, jump clean over him and run left to buy
 * room, then turn and run right again. Distance only counts rightward, so the
 * loop still escapes. Against the boss chef, a telegraphed charge is dodged by
 * dashing through him or jumping clean over him.
 */
let evadeUntil = 0;

function autopilot(state, horizon, elapsed) {
  const player = state.player;
  const chaser = chaserOf(state);
  let direction = 1;
  let actions = 0;
  const chaserGap = (player.x + player.width / 2) - (chaser.x + chaser.width / 2);
  const bossCharging = state.stage === 2 && (chaser.state === 'charge' || chaser.state === 'telegraph');

  // Mid-evade: keep running left until the turkey has passed the hunter with
  // room to spare (or the timer lapses), but still dodge the knives while
  // fleeing. Dash through the hunter if he is in the way; jump over him only
  // when the jump arc is clear.
  if (elapsed < evadeUntil && chaserGap > -300) {
    direction = dodgeDirection(state, horizon, -1);
    if (chaserGap < 150 && chaserGap > -60 && player.dashCd <= 0) actions |= ACTION_DASH;
    else if (chaserGap < 120 && chaserGap > -60 && player.grounded && jumpArcClear(state, direction)) actions |= ACTION_JUMP;
    return { direction, actions };
  }
  // The hunter is closing while the turkey is near the right edge: start an
  // evade EARLY (400 px out), while the dash is likely ready and there is room
  // to slip past him. Waiting until he is on top of the turkey is too late.
  if (chaserGap < 400 && chaserGap > 0 && player.x > 900) {
    evadeUntil = elapsed + 2.5;
    direction = dodgeDirection(state, horizon, -1);
    if (chaserGap < 150 && player.dashCd <= 0) actions |= ACTION_DASH;
    else if (chaserGap < 120 && player.grounded && jumpArcClear(state, direction)) actions |= ACTION_JUMP;
    return { direction, actions };
  }

  // Pinned at the right wall with the hunter closing: go OVER him, not through
  // him — dash left through him if the dash is ready, else jump clean over him.
  // Standing at the wall waiting is a certain catch, so the jump is taken even
  // when the arc is not perfectly clear.
  if (player.x >= FIELD.width - player.width - 8 && chaserGap < 400 && chaserGap > 0 && player.grounded) {
    direction = -1;
    if (player.dashCd <= 0) actions |= ACTION_DASH;
    else actions |= ACTION_JUMP;
    return { direction, actions };
  }

  // Dodge: of the safe ways to move, prefer the one that keeps running right.
  // The long lookahead keeps the turkey moving smoothly instead of reacting
  // late; the panic jump below covers the knife that is already on top of it.
  direction = dodgeDirection(state, horizon, 1);

  // Jump a hay bale or a flying knife closing in at body height — but only
  // when the jump arc is clear of falling knives; otherwise wait it out.
  // A flying knife point-blank is a certain hit, so that jump is taken anyway.
  // And a bale with the hunter closing in is jumped anyway: standing still for
  // the hunter costs a life just like a knife does, and the jump keeps moving.
  const flying = nearestFlyingKnife(state);
  if (player.grounded && flying.knife && flying.dist < 60) {
    actions |= ACTION_JUMP;
  } else if (player.grounded && flying.knife && flying.dist < 150 && jumpArcClear(state, direction)) {
    actions |= ACTION_JUMP;
  } else if (player.grounded && baleAhead(state, direction)
    && (jumpArcClear(state, direction) || (chaserGap < 170 && chaserGap > 0))) {
    actions |= ACTION_JUMP;
  }
  // When a knife blocks the bale jump, the turkey simply does not jump: it
  // runs into the bale, stops there, and jumps once the knife has passed.

  // The hunter himself is a hazard: never run straight into him. Dash through
  // him if the dash is ready, jump over him if the arc is clear, else back off.
  // (Gap is turkey-minus-hunter: negative means the hunter is ahead right.)
  const runningIntoHunter = (direction > 0 && chaserGap < 0 && chaserGap > -160)
    || (direction < 0 && chaserGap > 0 && chaserGap < 160);
  if (runningIntoHunter && player.grounded) {
    if (player.dashCd <= 0) actions |= ACTION_DASH;
    else if (jumpArcClear(state, direction)) actions |= ACTION_JUMP;
    else direction = -direction;
  }

  // Panic jump: a knife is about to land on the turkey wherever it stands —
  // jump out from under it if the arc is clear.
  if (player.grounded && !(actions & ACTION_JUMP)
    && timeToHit(state, direction, 0.5) < 0.3 && jumpArcClear(state, direction)) {
    actions |= ACTION_JUMP;
  }

  // Dash when the hunter is on the turkey's tail — and always out of a charge.
  if (bossCharging && chaserGap < 260 && chaserGap > 0 && player.dashCd <= 0) actions |= ACTION_DASH;
  else if (chaserGap < 140 && chaserGap > 0 && player.dashCd <= 0) actions |= ACTION_DASH;

  // Hide when the hunter is almost on top of the turkey and a haystack is near.
  if (chaserGap < 110 && chaserGap > 0 && player.hideCd <= 0) {
    for (const hay of state.haystacks) {
      const centre = player.x + player.width / 2;
      if (Math.abs(centre - (hay.x + hay.width / 2)) < 90) {
        actions |= ACTION_HIDE;
        break;
      }
    }
  }
  return { direction, actions };
}

/** Put an inactive item into the scene as a staged prop (a real game item). */
function placeItem(state, kind, x, y, width, height, speed, vx) {
  for (const item of state.items) {
    if (item.active) continue;
    item.active = true;
    item.kind = kind;
    item.x = x;
    item.y = y;
    item.width = width;
    item.height = height;
    item.speed = speed;
    item.vx = vx;
    return item;
  }
  return null;
}

function stageTitle(world) {
  for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, 0, 0, true);
  const state = world.state;
  // The turkey and the farmer flank the title panel, facing each other.
  state.player.x = 170;
  state.player.y = FIELD.groundY - PLAYER.height;
  state.player.grounded = true;
  state.farmer.x = 1030;
  state.farmer.state = 'chase';
  state.nearHay = null;
  return { screen: SCREEN_TITLE, best: 0 };
}

function stagePlay(world, onStep) {
  const horizon = HORIZON_PLAY;
  for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
    const move = autopilot(world.state, horizon, world.state.elapsed);
    const events = world.step(STEP, move.direction, move.actions, false);
    if (onStep) onStep(world.state, events, move);
    if (events & (EVENT_ESCAPED | EVENT_OVER_CAUGHT)) break;
    if (world.state.distance >= PLAY_DISTANCE_CAP) break;
  }
  const state = world.state;
  // Stage the chase: turkey mid-dash centre-frame, farmer 120 px behind him,
  // SPOTTED banner up, a bladed knife falling ahead, corn and golden corn in
  // frame, shield on so its ring and HUD icon show. No haystack is near, so no
  // HIDE hint appears in this frame.
  state.player.x = 430;
  state.player.y = FIELD.groundY - PLAYER.height;
  state.player.vy = 0;
  state.player.grounded = true;
  state.player.dashT = 0.2;
  state.player.dashCd = 0;
  state.player.shield = true;
  state.player.hidden = false;
  state.player.invulnerable = 0;
  state.farmer.x = 310;
  state.farmer.state = 'chase';
  state.farmer.spottedFlash = 1.1;
  state.nearHay = null;
  placeItem(state, KIND_KNIFE_FALL, 560, 150, KNIFE.fallWidth, KNIFE.fallHeight, KNIFE.fallSpeed, 0);
  placeItem(state, KIND_CORN, 660, FIELD.groundY - 120, 26, 26, 0, 0);
  placeItem(state, KIND_GOLD_CORN, 800, 300, 26, 26, 0, 0);
  state.particles.puffDust(state.player.x + 10, FIELD.groundY, 6);
  state.particles.burstFeathers(state.player.x + 30, state.player.y, 4);
  return { screen: SCREEN_PLAY, best: Math.floor(state.score) };
}

function stageKitchen(world, onStep) {
  const horizon = HORIZON_PLAY;
  for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
    const move = autopilot(world.state, horizon, world.state.elapsed);
    const events = world.step(STEP, move.direction, move.actions, false);
    if (onStep) onStep(world.state, events, move);
    if (events & (EVENT_ESCAPED | EVENT_OVER_CAUGHT)) break;
    if (world.state.distance >= KITCHEN_DISTANCE) {
      for (let j = 0; j < 3 / STEP; j += 1) {
        const follow = autopilot(world.state, horizon, world.state.elapsed);
        const kitchenEvents = world.step(STEP, follow.direction, follow.actions, false);
        if (onStep) onStep(world.state, kitchenEvents, follow);
        if (kitchenEvents & (EVENT_ESCAPED | EVENT_OVER_CAUGHT)) break;
      }
      break;
    }
  }
  const state = world.state;
  // Stage the boss fight: the turkey mid-jump over a puddle, the chef charging
  // 160 px behind with his cleaver raised, a horizontal knife flying in, the
  // oven's flames big at the right, SPOTTED banner up, golden corn in frame.
  // This frame shows a mid-run fight, so a run that died on the way in is
  // restaged with two lives, not zero.
  if (state.lives <= 0) {
    state.lives = 2;
    state.over = false;
  }
  state.player.x = 960;
  state.player.y = FIELD.groundY - PLAYER.height - 130;
  state.player.vy = -200;
  state.player.grounded = false;
  state.player.dashCd = 0;
  state.player.shield = true;
  state.player.hidden = false;
  state.player.invulnerable = 0;
  state.boss.x = 790;
  state.boss.state = 'charge';
  state.boss.stateTime = 0.3;
  state.boss.chargeDir = 1;
  state.boss.spottedFlash = 1.0;
  state.nearHay = null;
  placeItem(state, KIND_KNIFE_FLY, 1180, state.player.y + 6, KNIFE.flyWidth, KNIFE.flyHeight, 0, -400);
  placeItem(state, KIND_GOLD_CORN, 620, 250, 26, 26, 0, 0);
  placeItem(state, KIND_CORN, 1120, 220, 26, 26, 0, 0);
  state.particles.puffDust(state.boss.x + 40, FIELD.groundY, 6);
  return { screen: SCREEN_PLAY, best: Math.floor(state.score) };
}

function stageEnd(world, onStep) {
  const horizon = HORIZON_END;
  for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
    const move = autopilot(world.state, horizon, world.state.elapsed);
    const events = world.step(STEP, move.direction, move.actions, false);
    if (onStep) onStep(world.state, events, move);
    if (events & EVENT_ESCAPED) break;
    if (events & EVENT_OVER_CAUGHT) break;
  }
  const state = world.state;
  if (!state.escaped) return { screen: SCREEN_PLAY, best: Math.floor(state.score) };
  // The turkey runs free left of the panel, fully visible, confetti falling.
  // The boss chef is left behind at the oven, dizzy from a missed charge.
  state.player.x = 180;
  state.player.y = FIELD.groundY - PLAYER.height;
  state.player.vy = 0;
  state.player.grounded = true;
  state.player.runPhase = 0.6;
  state.player.invulnerable = 0;
  state.farmer.x = 60;
  state.boss.x = 1000;
  state.boss.state = 'stagger';
  state.boss.stateTime = 0.5;
  state.particles.burstConfetti(640, 160, 50);
  state.particles.burstConfetti(300, 120, 30);
  state.particles.burstConfetti(1000, 140, 30);
  state.particles.burstFeathers(state.player.x + 30, state.player.y, 8);
  return { screen: SCREEN_OVER_ESCAPED, best: Math.floor(state.score) };
}

function stageCaught(world, onStep) {
  const horizon = HORIZON_CAUGHT;
  for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
    const move = autopilot(world.state, horizon, world.state.elapsed);
    const events = world.step(STEP, move.direction, move.actions, false);
    if (onStep) onStep(world.state, events, move);
    if (events & (EVENT_ESCAPED | EVENT_OVER_CAUGHT)) break;
  }
  const state = world.state;
  if (state.lives > 0) {
    // The autopilot survived: force the capture pose for the fail screen.
    state.lives = 0;
    state.over = true;
    state.player.x = 600;
    state.player.y = FIELD.groundY - PLAYER.height;
    state.player.grounded = true;
    state.farmer.x = 560;
    state.farmer.state = 'chase';
  }
  return { screen: SCREEN_OVER_CAUGHT, best: Math.floor(state.score) };
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * best score to show. Any unknown name stages the title. `onStep`, when given,
 * is called after every simulated step with (state, events) for debugging.
 */
export function stageShot(name, world, onStep) {
  world.reset();
  evadeUntil = 0;
  if (name === 'play') return stagePlay(world, onStep);
  if (name === 'kitchen') return stageKitchen(world, onStep);
  if (name === 'end') return stageEnd(world, onStep);
  if (name === 'caught') return stageCaught(world, onStep);
  return stageTitle(world);
}
