/**
 * ParticleSystem
 * Lightweight, delta-time-stable particle engine for Kinetic Bobbin.
 * Renders stitch completion bursts, mirror alignment sparks, and momentum embers.
 */
export class ParticleSystem {
  constructor() {
    this.particles = [];
  }

  _spawn(x, y, vx, vy, size, life, color) {
    this.particles.push({
      x,
      y,
      vx,
      vy,
      size,
      life,
      maxLife: life,
      color,
    });
  }

  /**
   * Emits a warm burst when a seam stitch completes.
   */
  emitStitchBurst(x, y, color = '#f0cb78', count = 8) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 28 + Math.random() * 68;
      this._spawn(x, y, Math.cos(a) * spd, Math.sin(a) * spd, 1.8 + Math.random() * 2.2, 0.35 + Math.random() * 0.25, color);
    }
  }

  /**
   * Emits crisp sparks when a mirror rotates 45 degrees.
   */
  emitMirrorSparks(x, y, isAligned = false, count = 10) {
    const color = isAligned ? '#7ee2a0' : '#9cc2e5';
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 95;
      this._spawn(x, y, Math.cos(a) * spd, Math.sin(a) * spd, 1.5 + Math.random() * 2.0, 0.28 + Math.random() * 0.22, color);
    }
  }

  /**
   * Emits a subtle ember when the bobbin spins at high momentum.
   */
  emitMomentumSpark(x, y, speedRatio = 1) {
    const a = Math.random() * Math.PI * 2;
    const spd = 20 + speedRatio * 55;
    this._spawn(x, y, Math.cos(a) * spd, Math.sin(a) * spd, 1.4 + Math.random() * 1.4, 0.22 + Math.random() * 0.16, '#e89852');
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-3.5 * dt);
      p.vy *= Math.exp(-3.5 * dt);
    }
  }

  render(ctx) {
    if (this.particles.length === 0) return;
    ctx.save();
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  reset() {
    this.particles.length = 0;
  }
}
