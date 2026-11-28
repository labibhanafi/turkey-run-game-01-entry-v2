// The kitchen oven: a big range cooker with a glowing door and leaping flames.
// Standing in front of its open door cooks the turkey — a heat meter fills,
// and every full meter costs a life. The oven only burns in stage 3.
import { OVEN, PALETTE } from './config.js';

export function createOven() {
  const oven = {
    x: OVEN.x,
    y: OVEN.y,
    width: OVEN.width,
    height: OVEN.height,
    heat: 0,
    flamePhase: 0,
  };

  function reset() {
    oven.heat = 0;
    oven.flamePhase = 0;
  }

  /**
   * One fixed step. Returns 'burned' when the heat meter fills while the turkey
   * stands in the zone, else ''. Only active in the Kitchen stage.
   */
  function update(dt, player, stageIndex) {
    oven.flamePhase += dt;
    if (stageIndex !== 2 || player.hidden) {
      oven.heat = Math.max(0, oven.heat - dt * 1.5);
      return '';
    }
    const inZone = player.x + player.width > oven.x + 10 && player.x < oven.x + oven.width
      && player.y + player.height > oven.y;
    if (inZone) {
      oven.heat += dt / OVEN.tickSeconds;
      if (oven.heat >= 1) {
        oven.heat = 0;
        return 'burned';
      }
    } else {
      oven.heat = Math.max(0, oven.heat - dt * 1.5);
    }
    return '';
  }

  return { oven, reset, update };
}

/** The oven itself: body, stovetop burners, a tall glowing door, big flames. */
export function drawOven(context, oven, time) {
  const { x, y, width, height } = oven;
  // Heat shimmer rising above the oven.
  context.fillStyle = 'rgba(255, 150, 40, 0.12)';
  context.fillRect(x - 8, y - 84, width + 16, 84);
  // Body and stovetop.
  context.fillStyle = PALETTE.ovenBody;
  context.fillRect(x, y, width, height);
  context.fillStyle = '#4a4f5c';
  context.fillRect(x, y, width, 26);
  for (let i = 0; i < 4; i += 1) {
    context.fillStyle = '#22252c';
    context.beginPath();
    context.arc(x + 36 + i * 52, y + 13, 12, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255, 123, 28, 0.7)';
    context.beginPath();
    context.arc(x + 36 + i * 52, y + 13, 5, 0, Math.PI * 2);
    context.fill();
  }
  // Glowing door with three leaping flames inside.
  context.fillStyle = PALETTE.ovenDoor;
  context.fillRect(x + 18, y + 44, width - 36, height - 70);
  for (let i = 0; i < 3; i += 1) {
    const fx = x + 52 + i * 62;
    const sway = Math.sin(time * 9 + i * 2) * 7;
    context.fillStyle = PALETTE.ovenFire;
    context.beginPath();
    context.moveTo(fx - 26, y + height - 34);
    context.quadraticCurveTo(fx - 18, y + 74 + sway, fx, y + 58 + sway);
    context.quadraticCurveTo(fx + 18, y + 74 - sway, fx + 26, y + height - 34);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.ovenGlow;
    context.beginPath();
    context.moveTo(fx - 13, y + height - 34);
    context.quadraticCurveTo(fx - 8, y + 104 + sway, fx, y + 92 + sway);
    context.quadraticCurveTo(fx + 8, y + 104 - sway, fx + 13, y + height - 34);
    context.closePath();
    context.fill();
  }
  // Door handle and warning label.
  context.fillStyle = '#c9ced6';
  context.fillRect(x + 18, y + 44, width - 36, 8);
  context.fillStyle = '#ffe9a3';
  context.font = 'bold 22px system-ui, sans-serif';
  context.textAlign = 'center';
  context.fillText('HOT OVEN!', x + width / 2, y - 16);
  // Heat meter: fills while the turkey stands in the zone.
  if (oven.heat > 0.02) {
    context.fillStyle = '#22252c';
    context.fillRect(x + 18, y - 50, width - 36, 12);
    context.fillStyle = oven.heat > 0.7 ? '#ff5a3c' : '#ffb347';
    context.fillRect(x + 20, y - 48, (width - 40) * oven.heat, 8);
  }
}
