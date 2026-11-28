// The farmer: a three-state hunter AI. He CHASES the turkey whenever he can
// see it, SEARCHES the haystacks one by one when it hides, and CORNERS it
// against the right-hand edge when it gets too close to escaping. One state
// at a time, with a visible "SPOTTED!" flash the moment a search turns into a
// chase. He hunts the Farmyard and the Barn; the Kitchen belongs to the chef.
import { FARMER, FIELD } from './config.js';

export const FARMER_CHASE = 'chase';
export const FARMER_SEARCH = 'search';
export const FARMER_CORNER = 'corner';

/** How close the turkey must get to a haystack to hide in it. */
const HIDE_NEAR = 90;
/** How long the farmer searches one haystack before giving up and chasing again. */
const SEARCH_SECONDS = 2.2;

export function createFarmer() {
  const farmer = {
    x: 60,
    y: FIELD.groundY - FARMER.height,
    width: FARMER.width,
    height: FARMER.height,
    state: FARMER_CHASE,
    stateTime: 0,
    patrolDir: 1,
    spottedFlash: 0,
    walkPhase: 0,
    searchTarget: null,
    turnTimer: 0,
    lastGapSign: 0,
  };

  function reset() {
    farmer.x = 60;
    farmer.state = FARMER_CHASE;
    farmer.stateTime = 0;
    farmer.patrolDir = 1;
    farmer.spottedFlash = 0;
    farmer.searchTarget = null;
    farmer.turnTimer = 0;
    farmer.lastGapSign = 0;
  }

  function enterChase(spotted) {
    if (farmer.state !== FARMER_CHASE && spotted) farmer.spottedFlash = 1.1;
    farmer.state = FARMER_CHASE;
    farmer.stateTime = 0;
  }

  function nearestHaystack(x, haystacks) {
    let best = null;
    let bestDist = Infinity;
    for (const hay of haystacks) {
      const centre = hay.x + hay.width / 2;
      const dist = Math.abs(centre - x);
      if (dist < bestDist) {
        bestDist = dist;
        best = centre;
      }
    }
    return best;
  }

  /**
   * One fixed step. `player` is the turkey, `stage` the stage index, `haystacks`
   * the hiding spots. Returns 'caught' when the farmer grabs the turkey, else ''.
   */
  function update(dt, player, stage, haystacks) {
    farmer.stateTime += dt;
    if (farmer.spottedFlash > 0) farmer.spottedFlash = Math.max(0, farmer.spottedFlash - dt);
    const turkeyX = player.x + player.width / 2;
    const farmerX = farmer.x + farmer.width / 2;
    const gap = turkeyX - farmerX;
    const gapSign = gap > 0 ? 1 : gap < 0 ? -1 : 0;

    // Slow to turn: when the turkey slips past him he stands confused a moment.
    if (farmer.lastGapSign !== 0 && gapSign !== 0 && gapSign !== farmer.lastGapSign) {
      farmer.turnTimer = 0.8;
    }
    farmer.lastGapSign = gapSign;
    if (farmer.turnTimer > 0) {
      farmer.turnTimer -= dt;
      farmer.x = Math.max(0, Math.min(FIELD.width - farmer.width, farmer.x));
      return '';
    }

    if (player.hidden) {
      // The turkey vanished into a haystack: patrol the haystacks looking for it.
      if (farmer.state !== FARMER_SEARCH) {
        farmer.state = FARMER_SEARCH;
        farmer.stateTime = 0;
        farmer.searchTarget = nearestHaystack(farmerX, haystacks);
      }
      const target = farmer.searchTarget !== null ? farmer.searchTarget : farmerX;
      const dir = target > farmerX + 6 ? 1 : target < farmerX - 6 ? -1 : farmer.patrolDir;
      farmer.patrolDir = dir;
      farmer.x += dir * FARMER.searchSpeed * dt;
      farmer.walkPhase += dt * 7;
      if (farmer.stateTime > SEARCH_SECONDS) enterChase(false);
    } else if (turkeyX > FIELD.width - 260 && gap > 0) {
      // The turkey is near the escape edge: cut it off instead of trailing it.
      farmer.state = FARMER_CORNER;
      farmer.x += FARMER.cornerSpeed * dt;
      farmer.walkPhase += dt * 11;
    } else {
      if (farmer.state !== FARMER_CHASE) enterChase(true);
      const speed = FARMER.chaseSpeed + FARMER.chasePerStage * stage;
      farmer.x += Math.sign(gap) * speed * dt;
      farmer.walkPhase += dt * 9;
    }

    farmer.x = Math.max(0, Math.min(FIELD.width - farmer.width, farmer.x));

    // Grabbed! Within reach and not jumping clear over his head, and a
    // dashing turkey rolls straight through him: a dash is a dodge roll.
    const overlapX = player.x < farmer.x + farmer.width - 8 && player.x + player.width > farmer.x + 8;
    const lowEnough = player.y + player.height > farmer.y + 95;
    if (overlapX && lowEnough && !player.hidden && player.invulnerable <= 0 && player.dashT <= 0) return 'caught';
    return '';
  }

  /** Whether the turkey can duck into a haystack right now. */
  function canHide(player, haystacks) {
    if (player.hideCooldown > 0 || player.hidden) return null;
    for (const hay of haystacks) {
      const centre = player.x + player.width / 2;
      if (Math.abs(centre - (hay.x + hay.width / 2)) < HIDE_NEAR) return hay;
    }
    return null;
  }

  return { farmer, reset, update, canHide };
}
