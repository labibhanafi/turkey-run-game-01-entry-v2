// Juice: a fixed pool of short-lived particles — turkey feathers, celebration
// confetti and kicked-up dust. Spawns take the world's seeded random, so a
// staged screenshot always bursts the same way. No allocation per frame.
import { FIELD, PARTICLE_POOL } from './config.js';

export const PARTICLE_FEATHER = 0;
export const PARTICLE_CONFETTI = 1;
export const PARTICLE_DUST = 2;

const CONFETTI_COLORS = ['#ff5a3c', '#ffd54f', '#4fc3f7', '#8fd14f', '#e8a33c', '#ff8fb3'];

export function createParticles(random) {
  const pool = [];
  for (let i = 0; i < PARTICLE_POOL; i += 1) {
    pool.push({
      alive: false, kind: PARTICLE_DUST, x: 0, y: 0, vx: 0, vy: 0,
      life: 0, maxLife: 1, size: 4, color: '#ffffff', spin: 0, angle: 0,
    });
  }

  function spawn(kind, x, y, vx, vy, life, size, color) {
    for (const p of pool) {
      if (p.alive) continue;
      p.alive = true;
      p.kind = kind;
      p.x = x;
      p.y = y;
      p.vx = vx;
      p.vy = vy;
      p.life = life;
      p.maxLife = life;
      p.size = size;
      p.color = color;
      p.spin = (random() - 0.5) * 10;
      p.angle = random() * Math.PI * 2;
      return p;
    }
    return null;
  }

  /** A puff of brown-orange feathers: hits, escapes, the boss getting dodged. */
  function burstFeathers(x, y, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const speed = 60 + random() * 180;
      spawn(
        PARTICLE_FEATHER, x, y,
        Math.cos(angle) * speed, Math.sin(angle) * speed - 60,
        0.9 + random() * 0.7, 5 + random() * 5,
        ['#b5502a', '#d2691e', '#e8a33c', '#8a5230'][Math.floor(random() * 4)],
      );
    }
  }

  /** A shower of bright confetti: the escape, a stage clear, a golden corn. */
  function burstConfetti(x, y, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = -Math.PI / 2 + (random() - 0.5) * 2.4;
      const speed = 120 + random() * 260;
      spawn(
        PARTICLE_CONFETTI, x, y,
        Math.cos(angle) * speed, Math.sin(angle) * speed,
        1.4 + random() * 0.9, 4 + random() * 5,
        CONFETTI_COLORS[Math.floor(random() * CONFETTI_COLORS.length)],
      );
    }
  }

  /** A low cloud of dust: dash take-off, a hard landing, the chef's charge. */
  function puffDust(x, y, count) {
    for (let i = 0; i < count; i += 1) {
      spawn(
        PARTICLE_DUST, x + (random() - 0.5) * 30, y - random() * 8,
        (random() - 0.5) * 90, -20 - random() * 50,
        0.5 + random() * 0.4, 5 + random() * 7,
        'rgba(255, 243, 220, 0.55)',
      );
    }
  }

  function update(dt) {
    for (const p of pool) {
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        continue;
      }
      if (p.kind === PARTICLE_FEATHER) {
        p.vy += 260 * dt;
        p.vx *= (1 - 1.6 * dt);
        p.x += p.vx * dt + Math.sin((p.maxLife - p.life) * 9 + p.spin) * 22 * dt;
        p.y += p.vy * dt;
        p.angle += p.spin * dt;
        if (p.y > FIELD.groundY - 2) {
          p.y = FIELD.groundY - 2;
          p.vy = 0;
          p.vx *= (1 - 4 * dt);
        }
      } else if (p.kind === PARTICLE_CONFETTI) {
        p.vy += 320 * dt;
        p.vx *= (1 - 0.6 * dt);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.angle += p.spin * dt;
        if (p.y > FIELD.height - 4) {
          p.y = FIELD.height - 4;
          p.vy = 0;
        }
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= (1 - 2 * dt);
      }
    }
  }

  function draw(context) {
    for (const p of pool) {
      if (!p.alive) continue;
      const fade = Math.min(1, (p.life / p.maxLife) * 2);
      context.save();
      context.globalAlpha = fade;
      if (p.kind === PARTICLE_FEATHER) {
        context.translate(p.x, p.y);
        context.rotate(p.angle);
        context.fillStyle = p.color;
        context.beginPath();
        context.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, Math.PI * 2);
        context.fill();
      } else if (p.kind === PARTICLE_CONFETTI) {
        context.translate(p.x, p.y);
        context.rotate(p.angle);
        context.fillStyle = p.color;
        context.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      } else {
        context.fillStyle = p.color;
        context.beginPath();
        context.arc(p.x, p.y, p.size * fade, 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
    }
  }

  function reset() {
    for (const p of pool) p.alive = false;
  }

  return { burstFeathers, burstConfetti, puffDust, update, draw, reset, pool };
}
