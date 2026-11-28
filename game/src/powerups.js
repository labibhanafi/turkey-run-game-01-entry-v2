// The five power-ups, as one catalogue: what each one is, what it does, and
// how the world applies it. Corn is a plain pickup; the other four are powers
// the turkey carries (shield, wings, golden corn, chilli dash). The renderer
// reads the same catalogue for its HUD icons, so the two can never drift.
import { CORN, POWERUP } from './config.js';

export const KIND_KNIFE_FALL = 0;
export const KIND_KNIFE_FLY = 1;
export const KIND_CORN = 2;
export const KIND_SHIELD = 3;
export const KIND_WING = 4;
export const KIND_GOLD_CORN = 5;
export const KIND_CHILLI = 6;

export const POWERUP_NAMES = {
  [KIND_CORN]: 'Corn',
  [KIND_SHIELD]: 'Feather Shield',
  [KIND_WING]: 'Golden Wings',
  [KIND_GOLD_CORN]: 'Golden Corn',
  [KIND_CHILLI]: 'Chilli Dash',
};

/** The four collectable powers, in the order the spawner cycles through them. */
export const POWER_KINDS = [KIND_SHIELD, KIND_WING, KIND_GOLD_CORN, KIND_CHILLI];

/**
 * Apply a collected power-up to the turkey. Returns the points it is worth
 * (corn and golden corn pay points; the powers pay 10 for the pickup itself).
 * `events` is the world's event-bit accumulator, returned with EVENT_POWER set.
 */
export function applyPowerup(player, kind, events, eventPower) {
  if (kind === KIND_SHIELD) {
    player.shield = true;
    return { points: 10, events: events | eventPower };
  }
  if (kind === KIND_WING) {
    player.boostT = POWERUP.boostSeconds;
    return { points: 10, events: events | eventPower };
  }
  if (kind === KIND_GOLD_CORN) {
    return { points: CORN.goldPoints, events: events | eventPower };
  }
  if (kind === KIND_CHILLI) {
    // A chilli dash: an instant burst plus a fresh dash, ready to fire again.
    player.dashT = POWERUP.chilliDashSeconds;
    player.dashCd = 0;
    return { points: 10, events: events | eventPower };
  }
  return { points: 0, events };
}
