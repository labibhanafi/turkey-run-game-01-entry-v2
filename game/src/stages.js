// The three stages of the escape: Farmyard → Barn → Kitchen. Each stage has
// its own backdrop, its own hazards, and a harder hunter. The stage follows
// the distance the turkey has run, so the world visibly changes as the escape
// goes on. Farmyard props — pumpkins, corn stalks, birds — are drawn here, in
// the backdrop, so they never collide with the playfield's moving pieces.
import { FIELD, PALETTE, STAGE_STARTS, STAGES } from './config.js';

/** The stage index (0 Farmyard, 1 Barn, 2 Kitchen) for a distance in metres. */
export function stageFor(distance) {
  if (distance >= STAGE_STARTS[2]) return 2;
  if (distance >= STAGE_STARTS[1]) return 1;
  return 0;
}

export function stageName(index) {
  return STAGES[index].name;
}

export function stageTag(index) {
  return STAGES[index].tag;
}

function drawBirds(context, time) {
  // Small "v" birds drifting across the sky, at three heights and speeds.
  context.strokeStyle = 'rgba(43, 26, 12, 0.75)';
  context.lineWidth = 3;
  context.lineCap = 'round';
  for (let i = 0; i < 4; i += 1) {
    const bx = ((time * (26 + i * 9) + i * 360) % 1500) - 110;
    const by = 110 + i * 42;
    const flap = Math.sin(time * 6 + i * 2) * 5;
    context.beginPath();
    context.moveTo(bx - 12, by + flap);
    context.quadraticCurveTo(bx - 4, by - 6, bx, by);
    context.quadraticCurveTo(bx + 4, by - 6, bx + 12, by + flap);
    context.stroke();
  }
}

function drawPumpkin(context, x, baseY, size) {
  // A ribbed orange pumpkin with a green stem, sitting on the grass.
  context.fillStyle = PALETTE.pumpkinDark;
  context.beginPath();
  context.ellipse(x, baseY - size * 0.55, size * 0.62, size * 0.55, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = PALETTE.pumpkin;
  context.beginPath();
  context.ellipse(x, baseY - size * 0.55, size * 0.52, size * 0.55, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = PALETTE.pumpkinDark;
  context.lineWidth = 3;
  for (const off of [-0.26, 0, 0.26]) {
    context.beginPath();
    context.ellipse(x, baseY - size * 0.55, size * 0.52 * Math.abs(off + 0.55), size * 0.55, 0, 0, Math.PI * 2);
    context.stroke();
  }
  context.fillStyle = '#5d7a2e';
  context.fillRect(x - 3, baseY - size * 1.18, 7, size * 0.22);
  // A carved face on the biggest pumpkin, for the Thanksgiving joke.
  if (size > 40) {
    context.fillStyle = '#2b1a0c';
    context.beginPath();
    context.moveTo(x - 16, baseY - size * 0.72);
    context.lineTo(x - 8, baseY - size * 0.58);
    context.lineTo(x - 24, baseY - size * 0.58);
    context.closePath();
    context.moveTo(x + 16, baseY - size * 0.72);
    context.lineTo(x + 8, baseY - size * 0.58);
    context.lineTo(x + 24, baseY - size * 0.58);
    context.closePath();
    context.fill();
    context.fillRect(x - 12, baseY - size * 0.46, 24, 5);
  }
}

function drawCornStalk(context, x, baseY, height, lean) {
  // A tall green corn stalk with two yellow cobs, swaying gently.
  const sway = Math.sin(baseY * 0.01 + x * 0.05) * 0 + lean;
  context.strokeStyle = '#5d7a2e';
  context.lineWidth = 7;
  context.beginPath();
  context.moveTo(x, baseY);
  context.quadraticCurveTo(x + sway, baseY - height * 0.6, x + sway * 1.4, baseY - height);
  context.stroke();
  context.fillStyle = '#7a9b3f';
  for (const [lx, ly, ang] of [[-1, 0.45, -0.7], [1, 0.6, 0.7], [-1, 0.75, -0.5]]) {
    context.beginPath();
    context.ellipse(x + lx * 16, baseY - height * ly, 20, 7, ang, 0, Math.PI * 2);
    context.fill();
  }
  context.fillStyle = '#f2c94c';
  context.beginPath();
  context.ellipse(x - 12, baseY - height * 0.55, 9, 16, -0.3, 0, Math.PI * 2);
  context.ellipse(x + 12, baseY - height * 0.72, 9, 16, 0.3, 0, Math.PI * 2);
  context.fill();
}

function drawFarmyard(context, time) {
  // Sunset sky, sun, drifting clouds and birds.
  const sky = context.createLinearGradient(0, 0, 0, FIELD.groundY);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyLow);
  context.fillStyle = sky;
  context.fillRect(0, 0, FIELD.width, FIELD.groundY);
  context.fillStyle = PALETTE.sun;
  context.beginPath();
  context.arc(1080, 120, 52, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = 'rgba(255, 243, 220, 0.85)';
  for (let i = 0; i < 3; i += 1) {
    const cx = ((time * 12 + i * 430) % 1400) - 60;
    context.beginPath();
    context.ellipse(cx, 90 + i * 46, 70, 20, 0, 0, Math.PI * 2);
    context.fill();
  }
  drawBirds(context, time);
  // Distant barn silhouette and trees.
  context.fillStyle = '#7a3b1e';
  context.fillRect(120, 430, 180, 130);
  context.beginPath();
  context.moveTo(100, 432);
  context.lineTo(210, 360);
  context.lineTo(320, 432);
  context.closePath();
  context.fill();
  context.fillStyle = '#4a6b23';
  for (const tx of [420, 700, 980]) {
    context.beginPath();
    context.arc(tx, 500, 46, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#5d3a1a';
    context.fillRect(tx - 8, 500, 16, 60);
    context.fillStyle = '#4a6b23';
  }
  // Grass and a wooden fence.
  context.fillStyle = PALETTE.grass;
  context.fillRect(0, FIELD.groundY - 46, FIELD.width, 46);
  context.fillStyle = PALETTE.grassDark;
  context.fillRect(0, FIELD.groundY - 8, FIELD.width, 8);
  context.fillStyle = '#8a6a42';
  context.fillRect(0, FIELD.groundY - 118, FIELD.width, 10);
  context.fillRect(0, FIELD.groundY - 82, FIELD.width, 10);
  for (let x = 20; x < FIELD.width; x += 140) {
    context.fillRect(x, FIELD.groundY - 132, 12, 132);
  }
  // Farmyard props: pumpkins by the fence, corn stalks at the edges.
  drawPumpkin(context, 60, FIELD.groundY - 46, 46);
  drawPumpkin(context, 1220, FIELD.groundY - 46, 38);
  drawPumpkin(context, 1120, FIELD.groundY - 46, 30);
  drawCornStalk(context, 1000, FIELD.groundY - 46, 150, 6);
  drawCornStalk(context, 1036, FIELD.groundY - 46, 128, -4);
  drawCornStalk(context, 180, FIELD.groundY - 46, 132, 4);
}

function drawBarn(context, time) {
  // Wooden plank walls, roof beams and a shaft of light from the loft window.
  context.fillStyle = PALETTE.barnWood;
  context.fillRect(0, 0, FIELD.width, FIELD.groundY);
  context.fillStyle = PALETTE.barnDark;
  for (let y = 0; y < FIELD.groundY; y += 64) context.fillRect(0, y, FIELD.width, 4);
  for (let x = 0; x < FIELD.width; x += 160) context.fillRect(x, 0, 5, FIELD.groundY);
  context.fillStyle = '#3a2110';
  context.beginPath();
  context.moveTo(0, 0);
  context.lineTo(240, 0);
  context.lineTo(0, 180);
  context.closePath();
  context.fill();
  context.beginPath();
  context.moveTo(FIELD.width, 0);
  context.lineTo(FIELD.width - 240, 0);
  context.lineTo(FIELD.width, 180);
  context.closePath();
  context.fill();
  // Loft window with moonlight.
  context.fillStyle = '#ffe9a3';
  context.fillRect(560, 60, 160, 120);
  context.fillStyle = PALETTE.barnDark;
  context.fillRect(636, 60, 8, 120);
  context.fillRect(560, 116, 160, 8);
  context.fillStyle = 'rgba(255, 233, 163, 0.12)';
  context.beginPath();
  context.moveTo(560, 180);
  context.lineTo(720, 180);
  context.lineTo(900, FIELD.groundY);
  context.lineTo(420, FIELD.groundY);
  context.closePath();
  context.fill();
  // Hanging lantern, swaying gently.
  const sway = Math.sin(time * 1.4) * 6;
  context.strokeStyle = '#2b1a0c';
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(300 + sway, 0);
  context.lineTo(300 + sway, 150);
  context.stroke();
  context.fillStyle = '#ffb347';
  context.beginPath();
  context.arc(300 + sway, 168, 18, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = 'rgba(255, 179, 71, 0.25)';
  context.beginPath();
  context.arc(300 + sway, 168, 46, 0, Math.PI * 2);
  context.fill();
  // Straw-covered floor.
  context.fillStyle = '#c79a26';
  context.fillRect(0, FIELD.groundY - 46, FIELD.width, 46);
  context.fillStyle = '#a87f1e';
  for (let x = 30; x < FIELD.width; x += 90) context.fillRect(x, FIELD.groundY - 30, 46, 4);
}

function drawKitchen(context, time) {
  // Cream tiled walls, a window, a dinner table — and the oven's glow.
  context.fillStyle = PALETTE.kitchenWall;
  context.fillRect(0, 0, FIELD.width, FIELD.groundY);
  context.fillStyle = PALETTE.kitchenTile;
  for (let y = 0; y < FIELD.groundY; y += 72) context.fillRect(0, y, FIELD.width, 3);
  for (let x = 0; x < FIELD.width; x += 96) context.fillRect(x, 0, 3, FIELD.groundY);
  // Window with night sky outside.
  context.fillStyle = '#2b3a5c';
  context.fillRect(90, 70, 220, 170);
  context.fillStyle = '#ffe9a3';
  context.beginPath();
  context.arc(150, 120, 22, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#8a6a42';
  context.fillRect(196, 70, 8, 170);
  context.fillRect(90, 150, 220, 8);
  context.fillRect(82, 62, 236, 10);
  context.fillRect(82, 240, 236, 10);
  // A wall rack with three readable pots: round pot, lidded pot, long pan.
  context.fillStyle = '#6b4423';
  context.fillRect(430, 84, 320, 10);
  context.fillRect(440, 94, 8, 26);
  context.fillRect(730, 94, 8, 26);
  // Round pot with a lid knob.
  context.fillStyle = '#3a3f4a';
  context.beginPath();
  context.arc(490, 152, 32, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#565b68';
  context.beginPath();
  context.arc(490, 128, 30, Math.PI, 0);
  context.fill();
  context.fillStyle = '#c9ced6';
  context.beginPath();
  context.arc(490, 122, 6, 0, Math.PI * 2);
  context.fill();
  // Tall lidded stock pot.
  context.fillStyle = '#4a4f5c';
  context.fillRect(566, 122, 56, 62);
  context.fillStyle = '#565b68';
  context.fillRect(560, 112, 68, 12);
  context.fillStyle = '#c9ced6';
  context.beginPath();
  context.arc(594, 106, 6, 0, Math.PI * 2);
  context.fill();
  // Long frying pan with a handle.
  context.fillStyle = '#22252c';
  context.beginPath();
  context.ellipse(700, 152, 34, 22, 0, 0, Math.PI * 2);
  context.fill();
  context.fillRect(730, 146, 44, 10);
  // The dinner table, already set — for the turkey.
  context.fillStyle = '#7a4a26';
  context.fillRect(380, 470, 560, 22);
  context.fillRect(420, 492, 18, 110);
  context.fillRect(880, 492, 18, 110);
  context.fillStyle = '#fff3dc';
  for (const px of [470, 620, 780]) {
    context.beginPath();
    context.ellipse(px, 466, 42, 12, 0, 0, Math.PI * 2);
    context.fill();
  }
  context.fillStyle = '#c0392b';
  context.font = 'bold 26px system-ui, sans-serif';
  context.textAlign = 'center';
  context.fillText('THANKSGIVING DINNER — TONIGHT!', 660, 340);
  // Warm oven glow washing the floor from the right.
  const glow = context.createLinearGradient(900, 0, FIELD.width, 0);
  glow.addColorStop(0, 'rgba(255, 123, 28, 0)');
  glow.addColorStop(1, 'rgba(255, 123, 28, 0.28)');
  context.fillStyle = glow;
  context.fillRect(900, 0, 380, FIELD.groundY);
  // Checkered floor.
  for (let x = 0; x < FIELD.width; x += 80) {
    for (let y = FIELD.groundY - 46; y < FIELD.height; y += 42) {
      if (((x / 80) + ((y - FIELD.groundY + 46) / 42)) % 2 === 0) {
        context.fillStyle = '#e8d5b5';
        context.fillRect(x, y, 80, 42);
      }
    }
  }
  context.fillStyle = '#d9c49a';
  context.fillRect(0, FIELD.groundY - 46, FIELD.width, 6);
}

/** Paint the backdrop for a stage. `time` is seconds, for clouds and lantern sway. */
export function drawStageBackdrop(context, stageIndex, time) {
  if (stageIndex === 1) drawBarn(context, time);
  else if (stageIndex === 2) drawKitchen(context, time);
  else drawFarmyard(context, time);
  // The ground strip every stage shares.
  context.fillStyle = 'rgba(0, 0, 0, 0.18)';
  context.fillRect(0, FIELD.groundY, FIELD.width, 4);
  context.fillStyle = '#5d3a1a';
  context.fillRect(0, FIELD.height - 34, FIELD.width, 34);
}
