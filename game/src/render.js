// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Every character and prop is drawn procedurally on
// the canvas — the turkey, the farmer, the boss chef, the oven, knives with
// real blade bodies, corn and five power-ups — in one coherent autumn palette.
// Text that holds a number is rebuilt only when the number changes. The HIDE
// hint appears at most once per frame, only above the nearest haystack and
// only while the turkey stands close to it — never on the title screen.
import { CHEF, ESCAPE_DISTANCE, FIELD, FONT, LIVES, PALETTE, STAGES } from './config.js';
import { BOSS_CHARGE, BOSS_STAGGER, BOSS_TELEGRAPH } from './boss.js';
import { FARMER_CHASE, FARMER_SEARCH } from './farmer.js';
import { drawOven } from './oven.js';
import { drawStageBackdrop, stageTag } from './stages.js';
import {
  KIND_CHILLI, KIND_CORN, KIND_GOLD_CORN, KIND_KNIFE_FALL, KIND_KNIFE_FLY, KIND_SHIELD, KIND_WING,
} from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER_CAUGHT = 'caught';
export const SCREEN_OVER_ESCAPED = 'escaped';

const PANEL = { width: 600, top: 150, line: 32, bottom: 76 };
const HEART = 22;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const distanceLabel = cachedLabel('DIST ');
  const bestLabel = cachedLabel('BEST ');
  const finalLabel = cachedLabel('SCORE ');
  const finalDistanceLabel = cachedLabel('DISTANCE ');
  const finalStageLabel = cachedLabel('REACHED ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, bold) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? 'bold ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function heart(x, y, size, filled) {
    context.fillStyle = filled ? '#ff5a3c' : 'rgba(255, 255, 255, 0.25)';
    context.beginPath();
    context.moveTo(x, y + size * 0.35);
    context.bezierCurveTo(x - size * 0.55, y - size * 0.25, x - size * 0.25, y - size * 0.6, x, y - size * 0.15);
    context.bezierCurveTo(x + size * 0.25, y - size * 0.6, x + size * 0.55, y - size * 0.25, x, y + size * 0.35);
    context.closePath();
    context.fill();
  }

  /** The turkey: a fan of five tail feathers, a plump body, a head with a red wattle. */
  function drawTurkey(player, time) {
    const cx = player.x + player.width / 2;
    const base = player.y + player.height;
    const runBob = player.grounded ? Math.abs(Math.sin(player.runPhase)) * 3 : 0;
    const legSwing = player.grounded ? Math.sin(player.runPhase) * 8 : 4;
    // Speed lines while dashing: the turkey is a blur.
    if (player.dashT > 0) {
      context.strokeStyle = 'rgba(255, 243, 220, 0.75)';
      context.lineWidth = 3;
      for (let i = 0; i < 4; i += 1) {
        const ly = base - 14 - i * 10;
        context.beginPath();
        context.moveTo(cx - 34 - player.facing * 8, ly);
        context.lineTo(cx - 34 - player.facing * (34 + i * 8), ly);
        context.stroke();
      }
    }
    // Legs, mid-stride (tucked while jumping).
    context.strokeStyle = '#e8a33c';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(cx - 8, base - 14 - runBob);
    context.lineTo(cx - 8 + legSwing, base);
    context.moveTo(cx + 8, base - 14 - runBob);
    context.lineTo(cx + 8 - legSwing, base);
    context.stroke();
    // Tail fan, fanned wider while dashing.
    const spread = player.dashT > 0 ? 1.25 : 1;
    for (let i = 0; i < 5; i += 1) {
      const angle = (-0.9 + i * 0.45) * spread;
      context.fillStyle = PALETTE.tail[i];
      context.beginPath();
      context.ellipse(cx - Math.sin(angle) * 30, base - 26 - Math.cos(angle) * 8, 13, 30, angle, 0, Math.PI * 2);
      context.fill();
    }
    // Body and wing.
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.ellipse(cx, base - 22 - runBob, 30, 24, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyDark;
    context.beginPath();
    context.ellipse(cx - 6, base - 20 - runBob, 16, 12, -0.4, 0, Math.PI * 2);
    context.fill();
    // Head, beak and wattle; the head bobs as it runs.
    const headX = cx + 22;
    const headY = base - 52 - runBob;
    context.fillStyle = PALETTE.head;
    context.beginPath();
    context.arc(headX, headY, 13, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.beak;
    context.beginPath();
    context.moveTo(headX + 10, headY - 2);
    context.lineTo(headX + 24, headY + 3);
    context.lineTo(headX + 10, headY + 7);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wattle;
    context.beginPath();
    context.ellipse(headX + 6, headY + 12, 5, 8, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#22252c';
    context.beginPath();
    context.arc(headX + 4, headY - 4, 2.5, 0, Math.PI * 2);
    context.fill();
    // Feather shield: a blue ring while the shield power-up lasts.
    if (player.shield) {
      context.strokeStyle = PALETTE.shield;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(cx, base - 26, 46 + Math.sin(time * 5) * 2, 0, Math.PI * 2);
      context.stroke();
    }
    // Wing boost: golden feathers trailing behind.
    if (player.boostT > 0) {
      context.fillStyle = PALETTE.wing;
      for (let i = 0; i < 3; i += 1) {
        context.beginPath();
        context.ellipse(cx - 34 - i * 12, base - 24 + Math.sin(time * 8 + i) * 4, 8, 4, -0.5, 0, Math.PI * 2);
        context.fill();
      }
    }
    // Chilli dash: a red glow under the turkey while the chilli burns.
    if (player.chilliT > 0) {
      context.fillStyle = 'rgba(229, 57, 53, 0.35)';
      context.beginPath();
      context.ellipse(cx, base - 2, 34, 8, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  /** The farmer: straw hat, red shirt, blue overalls, a carving fork in hand. */
  function drawFarmer(farmer, player) {
    const fx = farmer.x + farmer.width / 2;
    const base = farmer.y + farmer.height;
    const facing = farmer.state === FARMER_SEARCH ? farmer.patrolDir : (player.x > farmer.x ? 1 : -1);
    const step = Math.sin(farmer.walkPhase) * 6;
    const lean = farmer.state === FARMER_CHASE ? facing * 6 : 0;
    // Legs in overalls, long stride while chasing.
    context.fillStyle = PALETTE.farmerOveralls;
    context.fillRect(fx - 16, base - 52, 13, 52 + step * 0.3);
    context.fillRect(fx + 3, base - 52, 13, 52 - step * 0.3);
    context.fillStyle = '#3a2a18';
    context.fillRect(fx - 18, base - 6 + step * 0.3, 18, 8);
    context.fillRect(fx + 2, base - 6 - step * 0.3, 18, 8);
    // Body: red shirt, overall straps, round belly.
    context.fillStyle = PALETTE.farmerShirt;
    context.beginPath();
    context.ellipse(fx + lean, base - 76, 30, 30, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.farmerOveralls;
    context.fillRect(fx - 18 + lean, base - 100, 10, 30);
    context.fillRect(fx + 8 + lean, base - 100, 10, 30);
    context.fillRect(fx - 20 + lean, base - 78, 40, 12);
    // Head with beard and straw hat.
    context.fillStyle = PALETTE.farmerSkin;
    context.beginPath();
    context.arc(fx + lean, base - 118, 17, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#e8e2d5';
    context.beginPath();
    context.arc(fx + lean, base - 104, 13, 0, Math.PI);
    context.fill();
    context.fillStyle = PALETTE.farmerHat;
    context.beginPath();
    context.ellipse(fx + lean, base - 130, 30, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(fx - 17 + lean, base - 150, 34, 20);
    // Angry eyes while chasing; a "?" while searching.
    context.fillStyle = '#22252c';
    context.beginPath();
    context.arc(fx - 6 + facing * 2 + lean, base - 120, 2.5, 0, Math.PI * 2);
    context.arc(fx + 6 + facing * 2 + lean, base - 120, 2.5, 0, Math.PI * 2);
    context.fill();
    // The carving fork, raised while chasing.
    const armAngle = farmer.state === FARMER_CHASE ? -0.9 : -0.3;
    const handX = fx + facing * 30;
    const handY = base - 88;
    context.strokeStyle = PALETTE.farmerSkin;
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(fx + facing * 18, base - 88);
    context.lineTo(handX, handY);
    context.stroke();
    context.strokeStyle = PALETTE.knife;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(handX, handY);
    context.lineTo(handX + Math.cos(armAngle) * 34, handY + Math.sin(armAngle) * 34);
    context.stroke();
    context.beginPath();
    context.moveTo(handX + Math.cos(armAngle) * 34, handY + Math.sin(armAngle) * 34);
    context.lineTo(handX + Math.cos(armAngle) * 44, handY + Math.sin(armAngle) * 44 - 6);
    context.moveTo(handX + Math.cos(armAngle) * 34, handY + Math.sin(armAngle) * 34);
    context.lineTo(handX + Math.cos(armAngle) * 44, handY + Math.sin(armAngle) * 44 + 6);
    context.stroke();
    // State label above his head.
    if (farmer.state === FARMER_SEARCH) {
      text('?', fx, base - 168, 30, '#ffe9a3', 'center', true);
    } else if (farmer.spottedFlash > 0 && Math.floor(farmer.spottedFlash * 6) % 2 === 0) {
      text('SPOTTED!', fx, base - 168, 26, PALETTE.danger, 'center', true);
    }
  }

  /** The boss chef: tall white hat, white coat, big moustache, cleaver raised. */
  function drawChef(boss, player) {
    const bx = boss.x + boss.width / 2;
    const base = boss.y + boss.height;
    const facing = player.x > boss.x ? 1 : -1;
    const step = Math.sin(boss.walkPhase) * 7;
    const charging = boss.state === BOSS_CHARGE;
    const telegraphing = boss.state === BOSS_TELEGRAPH;
    const staggered = boss.state === BOSS_STAGGER;
    const lean = charging ? facing * 10 : staggered ? -facing * 6 : 0;
    // Legs: dark trousers, long stride while charging.
    context.fillStyle = '#2b2b33';
    context.fillRect(bx - 18, base - 62, 15, 62 + step * 0.3);
    context.fillRect(bx + 3, base - 62, 15, 62 - step * 0.3);
    context.fillStyle = '#1c1c22';
    context.fillRect(bx - 20, base - 8 + step * 0.3, 20, 9);
    context.fillRect(bx + 2, base - 8 - step * 0.3, 20, 9);
    // White coat with buttons and a red neckerchief.
    context.fillStyle = PALETTE.chefCoat;
    context.beginPath();
    context.ellipse(bx + lean, base - 92, 34, 34, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(bx - 34 + lean, base - 118, 68, 44);
    context.fillStyle = '#c0392b';
    context.beginPath();
    context.moveTo(bx - 12 + lean, base - 118);
    context.lineTo(bx + 12 + lean, base - 118);
    context.lineTo(bx + lean, base - 100);
    context.closePath();
    context.fill();
    context.fillStyle = '#22252c';
    for (let i = 0; i < 3; i += 1) {
      context.beginPath();
      context.arc(bx + lean, base - 108 + i * 14, 2.5, 0, Math.PI * 2);
      context.fill();
    }
    // Head, moustache and angry brows.
    context.fillStyle = PALETTE.chefSkin;
    context.beginPath();
    context.arc(bx + lean, base - 138, 19, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.chefMoustache;
    context.beginPath();
    context.ellipse(bx - 9 + lean, base - 130, 10, 4, -0.3, 0, Math.PI * 2);
    context.ellipse(bx + 9 + lean, base - 130, 10, 4, 0.3, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.chefMoustache;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(bx - 12 + lean, base - 148);
    context.lineTo(bx - 3 + lean, base - 144);
    context.moveTo(bx + 12 + lean, base - 148);
    context.lineTo(bx + 3 + lean, base - 144);
    context.stroke();
    context.fillStyle = '#22252c';
    context.beginPath();
    context.arc(bx - 7 + facing * 2 + lean, base - 141, 2.5, 0, Math.PI * 2);
    context.arc(bx + 7 + facing * 2 + lean, base - 141, 2.5, 0, Math.PI * 2);
    context.fill();
    // The tall chef hat: band plus three puffs, tilted when staggered.
    context.save();
    context.translate(bx + lean, base - 152);
    if (staggered) context.rotate(-0.25);
    context.fillStyle = PALETTE.chefHat;
    context.fillRect(-20, -14, 40, 16);
    context.beginPath();
    context.arc(-13, -16, 13, 0, Math.PI * 2);
    context.arc(0, -22, 15, 0, Math.PI * 2);
    context.arc(13, -16, 13, 0, Math.PI * 2);
    context.fill();
    context.restore();
    // The cleaver: raised high while telegraphing or charging, low otherwise.
    const armAngle = telegraphing || charging ? -1.4 : -0.4;
    const handX = bx + facing * 34;
    const handY = base - 104;
    context.strokeStyle = PALETTE.chefSkin;
    context.lineWidth = 8;
    context.beginPath();
    context.moveTo(bx + facing * 20, base - 104);
    context.lineTo(handX, handY);
    context.stroke();
    context.save();
    context.translate(handX, handY);
    context.rotate(armAngle + (facing < 0 ? Math.PI : 0));
    context.fillStyle = PALETTE.handle;
    context.fillRect(-4, -6, 22, 7);
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(18, -8);
    context.lineTo(58, -8);
    context.lineTo(58, 8);
    context.lineTo(18, 8);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.knifeEdge;
    context.fillRect(18, 5, 40, 3);
    context.restore();
    // Dizzy stars while staggered; a "!" while telegraphing the charge.
    if (staggered) {
      context.fillStyle = '#ffd54f';
      for (let i = 0; i < 3; i += 1) {
        const a = (i * Math.PI * 2) / 3 + boss.stateTime * 4;
        context.beginPath();
        context.arc(bx + Math.cos(a) * 26, base - 196 + Math.sin(a) * 8, 4, 0, Math.PI * 2);
        context.fill();
      }
      text('DIZZY!', bx, base - 216, 22, PALETTE.wing, 'center', true);
    } else if (telegraphing) {
      text('!', bx, base - 208, 40, PALETTE.danger, 'center', true);
    } else if (boss.spottedFlash > 0 && Math.floor(boss.spottedFlash * 6) % 2 === 0) {
      text('SPOTTED!', bx, base - 208, 26, PALETTE.danger, 'center', true);
    }
  }

  /** A falling carving knife: wooden handle on top, a long steel blade body.
   * The drawn blade (72 px) is taller than the collision box, so it reads as a
   * real knife while the dodge window stays fair. */
  function drawKnifeFall(item) {
    const cx = item.x + item.width / 2;
    const bladeHeight = 72;
    context.fillStyle = PALETTE.handle;
    context.fillRect(cx - 5, item.y, 10, 18);
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(cx - 12, item.y + 16);
    context.lineTo(cx + 12, item.y + 16);
    context.lineTo(cx + 12, item.y + bladeHeight - 16);
    context.lineTo(cx, item.y + bladeHeight);
    context.lineTo(cx - 12, item.y + bladeHeight - 16);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.knifeEdge;
    context.fillRect(cx - 12, item.y + 18, 3, bladeHeight - 32);
    context.fillStyle = 'rgba(255, 255, 255, 0.5)';
    context.fillRect(cx - 6, item.y + 20, 3, bladeHeight - 36);
  }

  /** A flying carving knife: horizontal blade body, handle trailing behind. */
  function drawKnifeFly(item) {
    const flyingRight = item.vx > 0;
    const tipX = flyingRight ? item.x + item.width : item.x;
    const dir = flyingRight ? 1 : -1;
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(item.x + (flyingRight ? 16 : 0), item.y + 3);
    context.lineTo(item.x + (flyingRight ? item.width - 8 : item.width - 16), item.y + 3);
    context.lineTo(tipX, item.y + item.height / 2);
    context.lineTo(item.x + (flyingRight ? item.width - 8 : item.width - 16), item.y + item.height - 3);
    context.lineTo(item.x + (flyingRight ? 16 : 0), item.y + item.height - 3);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.knifeEdge;
    context.fillRect(item.x + (flyingRight ? 16 : 0), item.y + item.height - 7, item.width - 24, 3);
    context.fillStyle = PALETTE.handle;
    context.fillRect(item.x + (flyingRight ? 0 : item.width - 16), item.y + 5, 16, 16);
    context.fillStyle = 'rgba(255, 255, 255, 0.5)';
    context.fillRect(item.x + 20, item.y + 6, item.width - 40, 3);
    void dir;
  }

  function drawCorn(item, time, golden) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;
    const bob = Math.sin(time * 4 + item.x) * 2;
    if (golden) {
      context.fillStyle = 'rgba(255, 215, 0, 0.3)';
      context.beginPath();
      context.arc(cx, cy + bob, 22, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = PALETTE.cornHusk;
    context.beginPath();
    context.moveTo(cx - 10, cy + 8 + bob);
    context.lineTo(cx - 16, cy + 16 + bob);
    context.lineTo(cx - 4, cy + 10 + bob);
    context.closePath();
    context.fill();
    context.fillStyle = golden ? PALETTE.goldCorn : PALETTE.corn;
    context.beginPath();
    context.ellipse(cx, cy + bob, 10, 13, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = golden ? '#b8860b' : '#d9a52e';
    context.fillRect(cx - 6, cy - 8 + bob, 2, 16);
    context.fillRect(cx, cy - 9 + bob, 2, 18);
    context.fillRect(cx + 6, cy - 8 + bob, 2, 16);
    if (golden) {
      context.fillStyle = '#fff';
      context.font = 'bold 13px system-ui, sans-serif';
      context.textAlign = 'center';
      context.fillText('x5', cx, cy - 18 + bob);
    }
  }

  function drawPowerup(item, time) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;
    const pulse = 1 + Math.sin(time * 6) * 0.12;
    context.save();
    context.translate(cx, cy);
    context.scale(pulse, pulse);
    if (item.kind === KIND_SHIELD) {
      // A blue feather shield.
      context.fillStyle = PALETTE.shield;
      context.beginPath();
      context.arc(0, 0, 15, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#fff';
      context.beginPath();
      context.ellipse(0, -2, 6, 10, 0.4, 0, Math.PI * 2);
      context.fill();
    } else if (item.kind === KIND_WING) {
      // Golden wings: a speed boost.
      context.fillStyle = PALETTE.wing;
      context.beginPath();
      context.ellipse(-6, 0, 12, 6, -0.5, 0, Math.PI * 2);
      context.ellipse(6, 0, 12, 6, 0.5, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#fff';
      context.beginPath();
      context.arc(0, 0, 4, 0, Math.PI * 2);
      context.fill();
    } else if (item.kind === KIND_CHILLI) {
      // A red chilli: an instant dash burst.
      context.fillStyle = PALETTE.chilli;
      context.beginPath();
      context.ellipse(2, 2, 7, 13, 0.5, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#5d7a2e';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(-4, -10);
      context.quadraticCurveTo(2, -16, 8, -12);
      context.stroke();
      context.fillStyle = '#ffb347';
      context.beginPath();
      context.moveTo(10, -14);
      context.quadraticCurveTo(14, -6, 10, 0);
      context.quadraticCurveTo(6, -6, 10, -14);
      context.fill();
    }
    context.restore();
  }

  function drawHaystack(hay, time, occupied) {
    const cx = hay.x + hay.width / 2;
    const base = FIELD.groundY;
    context.fillStyle = PALETTE.hayDark;
    context.beginPath();
    context.moveTo(hay.x, base);
    context.quadraticCurveTo(cx, base - 84, hay.x + hay.width, base);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.hay;
    context.beginPath();
    context.moveTo(hay.x + 8, base);
    context.quadraticCurveTo(cx, base - 66, hay.x + hay.width - 8, base);
    context.closePath();
    context.fill();
    context.strokeStyle = PALETTE.hayDark;
    context.lineWidth = 2;
    for (let i = -2; i <= 2; i += 1) {
      context.beginPath();
      context.moveTo(cx + i * 12, base - 60);
      context.lineTo(cx + i * 14, base - 20);
      context.stroke();
    }
    if (occupied) {
      // Tail feathers peeking out of the hay: the turkey is hiding here.
      context.fillStyle = PALETTE.tail[1];
      context.beginPath();
      context.ellipse(cx - 14, base - 66, 7, 16, -0.4, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.tail[2];
      context.beginPath();
      context.ellipse(cx + 10, base - 62, 7, 15, 0.4, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawPuddle(puddle) {
    context.fillStyle = PALETTE.puddle;
    context.beginPath();
    context.ellipse(puddle.x + puddle.width / 2, FIELD.groundY - 4, puddle.width / 2, 10, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255, 255, 255, 0.35)';
    context.beginPath();
    context.ellipse(puddle.x + puddle.width / 2 - 20, FIELD.groundY - 6, 22, 3, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawBale(bale) {
    const top = FIELD.groundY - bale.height;
    context.fillStyle = PALETTE.hay;
    context.fillRect(bale.x, top, bale.width, bale.height);
    context.strokeStyle = PALETTE.hayDark;
    context.lineWidth = 3;
    context.strokeRect(bale.x + 2, top + 2, bale.width - 4, bale.height - 4);
    context.beginPath();
    context.moveTo(bale.x, top + bale.height / 2);
    context.lineTo(bale.x + bale.width, top + bale.height / 2);
    context.stroke();
  }

  function drawField(state, screen, time) {
    drawStageBackdrop(context, state.stage, time);
    if (state.stage === 2) drawOven(context, state.oven, time);
    if (state.stage < 2) {
      for (const puddle of state.puddles) drawPuddle(puddle);
      for (const bale of state.bales) drawBale(bale);
    }
    for (const hay of state.haystacks) {
      const occupied = state.player.hidden
        && Math.abs((state.player.x + state.player.width / 2) - (hay.x + hay.width / 2)) < 60;
      drawHaystack(hay, time, occupied);
    }
    for (const item of state.items) {
      if (!item.active) continue;
      if (item.kind === KIND_CORN) drawCorn(item, time, false);
      else if (item.kind === KIND_GOLD_CORN) drawCorn(item, time, true);
      else if (item.kind === KIND_SHIELD || item.kind === KIND_WING || item.kind === KIND_CHILLI) drawPowerup(item, time);
      else if (item.kind === KIND_KNIFE_FLY) drawKnifeFly(item);
      else drawKnifeFall(item);
    }
    // The hunter first, the turkey on top, so the player is never hidden
    // behind the hunter when they overlap.
    if (state.stage === 2) drawChef(state.boss, state.player);
    else drawFarmer(state.farmer, state.player);
    const player = state.player;
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) {
      if (!player.hidden) drawTurkey(player, time);
    }
    // Particles on top of everything: feathers, confetti, dust.
    state.particles.draw(context);
    // The one HIDE hint: only in play, only above the nearest haystack, only
    // while the turkey stands close to it. Never on the title screen.
    if (screen === SCREEN_PLAY && state.nearHay) {
      const cx = state.nearHay.x + state.nearHay.width / 2;
      text('HIDE — press H', cx, FIELD.groundY - 96, 15, PALETTE.text, 'center', true);
    }
  }

  function drawHud(state, best, muted, time) {
    context.fillStyle = 'rgba(20, 12, 4, 0.72)';
    context.fillRect(0, 0, FIELD.width, 64);
    context.textBaseline = 'top';
    text(scoreLabel(Math.floor(state.score)), 20, 14, 26, PALETTE.text, 'left', true);
    text(distanceLabel(`${Math.floor(state.distance)}m`), 20, 42, 16, PALETTE.muted, 'left');
    const stageText = stageTag(state.stage);
    text(stageText, FIELD.width / 2, 8, 20, PALETTE.text, 'center', true);
    // Stage pips 1-2-3 under the stage name; the current stage is filled gold.
    for (let i = 0; i < 3; i += 1) {
      const px = FIELD.width / 2 + (i - 1) * 28;
      context.fillStyle = i <= state.stage ? PALETTE.wing : 'rgba(255, 255, 255, 0.3)';
      context.beginPath();
      context.arc(px, 40, 7, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = i <= state.stage ? '#2b1a0c' : 'rgba(255, 255, 255, 0.6)';
      context.font = 'bold 10px system-ui, sans-serif';
      context.textAlign = 'center';
      context.fillText(String(i + 1), px, 36);
    }
    // Escape progress bar under the pips.
    const barW = 320;
    const barX = FIELD.width / 2 - barW / 2;
    context.fillStyle = 'rgba(255, 255, 255, 0.2)';
    context.fillRect(barX, 52, barW, 7);
    context.fillStyle = PALETTE.good;
    context.fillRect(barX, 52, barW * Math.min(1, state.distance / ESCAPE_DISTANCE), 7);
    text(bestLabel(best), FIELD.width - 20, 42, 16, PALETTE.muted, 'right');
    // Lives as hearts.
    for (let life = 0; life < LIVES; life += 1) {
      heart(FIELD.width - 24 - life * 30, 26, HEART, life < state.lives);
    }
    // Active power-ups and dash status, bottom-left, with icons.
    let statusX = 20;
    context.textBaseline = 'alphabetic';
    if (state.player.shield) {
      context.fillStyle = PALETTE.shield;
      context.beginPath();
      context.arc(statusX + 10, FIELD.height - 26, 10, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#fff';
      context.beginPath();
      context.ellipse(statusX + 10, FIELD.height - 28, 4, 7, 0.4, 0, Math.PI * 2);
      context.fill();
      text('SHIELD', statusX + 26, FIELD.height - 20, 15, PALETTE.shield, 'left', true);
      statusX += 96;
    }
    if (state.player.boostT > 0) {
      context.fillStyle = PALETTE.wing;
      context.beginPath();
      context.ellipse(statusX + 10, FIELD.height - 26, 11, 5, -0.4, 0, Math.PI * 2);
      context.fill();
      text(`WINGS ${state.player.boostT.toFixed(1)}s`, statusX + 26, FIELD.height - 20, 15, PALETTE.wing, 'left', true);
      statusX += 128;
    }
    if (state.player.chilliT > 0) {
      context.fillStyle = PALETTE.chilli;
      context.beginPath();
      context.ellipse(statusX + 10, FIELD.height - 26, 5, 9, 0.5, 0, Math.PI * 2);
      context.fill();
      text(`CHILLI ${state.player.chilliT.toFixed(1)}s`, statusX + 26, FIELD.height - 20, 15, PALETTE.chilli, 'left', true);
      statusX += 118;
    }
    if (state.player.dashCd > 0) {
      text(`DASH ${state.player.dashCd.toFixed(1)}s`, statusX, FIELD.height - 20, 15, PALETTE.muted, 'left');
    } else {
      text('DASH READY [Shift]', statusX, FIELD.height - 20, 15, PALETTE.good, 'left', true);
    }
    text(muted ? 'SOUND OFF [M]' : 'SOUND ON [M]', FIELD.width - 20, FIELD.height - 20, 15, PALETTE.muted, 'right');
    // A flashing SPOTTED banner while a hunter has just found the turkey.
    const spotted = state.stage === 2 ? state.boss.spottedFlash : state.farmer.spottedFlash;
    if (spotted > 0 && Math.floor(time * 5) % 2 === 0) {
      context.strokeStyle = 'rgba(43, 26, 12, 0.9)';
      context.lineWidth = 6;
      context.font = 'bold 34px system-ui, sans-serif';
      context.textAlign = 'center';
      context.strokeText('SPOTTED! RUN!', FIELD.width / 2, 96);
      text('SPOTTED! RUN!', FIELD.width / 2, 96, 34, PALETTE.danger, 'center', true);
    }
  }

  function drawPanel(title, lines, prompt, accent, dimAlpha) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = `rgba(20, 12, 4, ${dimAlpha ?? 0.35})`;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 4;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 64, 40, PALETTE.text, 'center', true);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + PANEL.top + i * PANEL.line, 19, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 32, 22, PALETTE.corn, 'center', true);
  }

  function drawFeatureStrip(y) {
    // The feature strip under the title panel: what the game has, in one line.
    context.fillStyle = 'rgba(20, 12, 4, 0.85)';
    context.fillRect((FIELD.width - PANEL.width) / 2, y, PANEL.width, 34);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect((FIELD.width - PANEL.width) / 2, y, PANEL.width, 34);
    text('FARMER CHASE • 3 STAGES • OVEN • BOSS CHEF • 5 POWER-UPS • SOUND', FIELD.width / 2, y + 23, 16, PALETTE.corn, 'center', true);
  }

  const TITLE_LINES = [
    'Thanksgiving is tonight — YOU are the main course.',
    'Outrun the farmer: Farmyard → Barn → Kitchen.',
    'Dodge the knives. Mind the oven. Beat the BOSS CHEF.',
    '← → run · Space jump · Shift dash · H hide',
    '5 power-ups · P pause · M mute',
    '',
  ];
  const HELP_LINES = [
    '← → / A D — run left and right',
    'Space / W — jump over hay bales and flying knives',
    'Shift / X — dash (2s cooldown)',
    'H / ↓ — hide in a haystack (farmer starts searching)',
    'Corn +25 · Golden corn +125 · Shield blocks one hit',
    'Wings = speed 4s · Chilli = instant dash burst',
    'Oven burns in the Kitchen — and the BOSS CHEF charges!',
  ];
  const OVER_CAUGHT_LINES = ['', '', '', ''];
  const OVER_ESCAPED_LINES = ['', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, options, time) {
    const opts = options || {};
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state, screen, time);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[5] = bestLabel(best);
      const panelHeight = PANEL.top + TITLE_LINES.length * PANEL.line + PANEL.bottom;
      const panelY = (FIELD.height - panelHeight) / 2;
      drawPanel('THE GREAT TURKEY ESCAPE', TITLE_LINES, 'Press ENTER or click to start', null, 0.22);
      drawFeatureStrip(panelY + panelHeight + 12);
      return;
    }
    drawHud(state, best, !!opts.muted, time);
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED — HOW TO ESCAPE', HELP_LINES, 'Press P or click to resume');
    } else if (screen === SCREEN_OVER_CAUGHT) {
      OVER_CAUGHT_LINES[0] = 'The farmer finally caught you.';
      OVER_CAUGHT_LINES[1] = finalLabel(Math.floor(state.score));
      OVER_CAUGHT_LINES[2] = finalDistanceLabel(`${Math.floor(state.distance)}m · ${finalStageLabel(STAGES[state.stage].name)}`);
      OVER_CAUGHT_LINES[3] = bestLabel(best);
      drawPanel('CAUGHT FOR DINNER!', OVER_CAUGHT_LINES, 'Press ENTER or click to run again', PALETTE.danger);
    } else if (screen === SCREEN_OVER_ESCAPED) {
      OVER_ESCAPED_LINES[0] = finalLabel(Math.floor(state.score));
      OVER_ESCAPED_LINES[1] = finalDistanceLabel(`${Math.floor(state.distance)}m · ESCAPED in ${Math.floor(state.elapsed)}s`);
      OVER_ESCAPED_LINES[2] = bestLabel(best);
      drawPanel('ESCAPED! GOBBLE GOBBLE!', OVER_ESCAPED_LINES, 'Press ENTER or click to run again', PALETTE.good);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
