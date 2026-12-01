// Particle pool for Prism Arena: explosion shards, dash trails, portal
// sparks, shockwave rings, and floating score text. One fixed pool keeps
// the frame allocation-free; dead entries recycle in place.

const MAX_PARTICLES = 420;
const MAX_TEXTS = 24;
const MAX_RINGS = 12;

export function createParticles() {
  const pool = [];
  for (let i = 0; i < MAX_PARTICLES; i++) {
    pool.push({ alive: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#ffffff', drag: 0 });
  }
  const texts = [];
  for (let i = 0; i < MAX_TEXTS; i++) {
    texts.push({ alive: false, x: 0, y: 0, life: 0, maxLife: 1, text: '', color: '#ffffff', size: 16 });
  }
  const rings = [];
  for (let i = 0; i < MAX_RINGS; i++) {
    rings.push({ alive: false, x: 0, y: 0, life: 0, maxLife: 1, maxRadius: 40, color: '#ffffff' });
  }
  let cursor = 0;

  function nextParticle() {
    for (let n = 0; n < MAX_PARTICLES; n++) {
      cursor = (cursor + 1) % MAX_PARTICLES;
      if (!pool[cursor].alive) return pool[cursor];
    }
    return pool[cursor];
  }

  return {
    clear() {
      for (const p of pool) p.alive = false;
      for (const t of texts) t.alive = false;
      for (const r of rings) r.alive = false;
    },

    clearTexts() {
      for (const t of texts) t.alive = false;
    },

    spawnExplosion(rng, x, y, color, count, speed) {
      for (let i = 0; i < count; i++) {
        const p = nextParticle();
        const angle = rng() * Math.PI * 2;
        const v = speed * (0.25 + rng() * 0.95);
        p.alive = true;
        p.x = x;
        p.y = y;
        p.vx = Math.cos(angle) * v;
        p.vy = Math.sin(angle) * v;
        p.maxLife = 0.35 + rng() * 0.55;
        p.life = p.maxLife;
        p.size = 2 + rng() * 3.5;
        p.color = rng() < 0.3 ? '#ffffff' : color;
        p.drag = 2.2;
      }
    },

    spawnTrail(x, y, color) {
      const p = nextParticle();
      p.alive = true;
      p.x = x;
      p.y = y;
      p.vx = 0;
      p.vy = 0;
      p.maxLife = 0.28;
      p.life = p.maxLife;
      p.size = 5;
      p.color = color;
      p.drag = 0;
    },

    spawnSparks(rng, x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const p = nextParticle();
        const angle = rng() * Math.PI * 2;
        const v = 60 + rng() * 140;
        p.alive = true;
        p.x = x;
        p.y = y;
        p.vx = Math.cos(angle) * v;
        p.vy = Math.sin(angle) * v;
        p.maxLife = 0.2 + rng() * 0.25;
        p.life = p.maxLife;
        p.size = 1.6 + rng() * 1.8;
        p.color = color;
        p.drag = 3;
      }
    },

    spawnRing(x, y, color, maxRadius) {
      for (const r of rings) {
        if (r.alive) continue;
        r.alive = true;
        r.x = x;
        r.y = y;
        r.maxLife = 0.4;
        r.life = r.maxLife;
        r.maxRadius = maxRadius;
        r.color = color;
        return;
      }
    },

    spawnText(x, y, text, color, size = 16) {
      let slot = texts[0];
      for (const t of texts) {
        if (!t.alive) {
          slot = t;
          break;
        }
      }
      slot.alive = true;
      slot.x = x;
      slot.y = y;
      slot.maxLife = 0.9;
      slot.life = slot.maxLife;
      slot.text = text;
      slot.color = color;
      slot.size = size;
    },

    update(dt) {
      for (const p of pool) {
        if (!p.alive) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.alive = false;
          continue;
        }
        const dragFactor = Math.max(0, 1 - p.drag * dt);
        p.vx *= dragFactor;
        p.vy *= dragFactor;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      for (const t of texts) {
        if (!t.alive) continue;
        t.life -= dt;
        t.y -= 34 * dt;
        if (t.life <= 0) t.alive = false;
      }
      for (const r of rings) {
        if (!r.alive) continue;
        r.life -= dt;
        if (r.life <= 0) r.alive = false;
      }
    },

    draw(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const p of pool) {
        if (!p.alive) continue;
        const fade = p.life / p.maxLife;
        ctx.globalAlpha = fade;
        ctx.fillStyle = p.color;
        const s = p.size * (0.4 + fade * 0.6);
        ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
      }
      for (const r of rings) {
        if (!r.alive) continue;
        const t = 1 - r.life / r.maxLife;
        ctx.globalAlpha = 1 - t;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 3 * (1 - t) + 1;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 6 + r.maxRadius * t, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const t of texts) {
        if (!t.alive) continue;
        ctx.globalAlpha = Math.min(1, t.life / 0.4);
        ctx.font = `bold ${t.size}px Arial, sans-serif`;
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, t.x, t.y);
      }
      ctx.restore();
    },
  };
}
