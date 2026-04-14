import type { ColorPalette } from '../data/SkinPalettes';
import type { ParticleType } from '../data/SkinAbilities';

export interface Particle {
  x: number; y: number;
  vx: number; vy: number;
  life: number; maxLife: number;
  size: number;
  color: string;
  alpha: number;
  gravity: number;
}

export class ParticleField {
  particles: Particle[] = [];
  private shakeTime = 0;
  private shakeDuration = 0;
  private shakeIntensity = 0;
  private flashAlpha = 0;

  spawn(type: ParticleType, x: number, y: number, palette: ColorPalette, count = 24): void {
    const colors = [palette.glow, palette.accent, palette.primary];
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
      let vx = 0, vy = 0, size = 4, life = 0.8, gravity = 180;
      switch (type) {
        case 'spark':
          vx = Math.cos(a) * (160 + Math.random() * 120);
          vy = Math.sin(a) * (160 + Math.random() * 120);
          size = 3 + Math.random() * 2; life = 0.6; gravity = 220;
          break;
        case 'wave':
          vx = Math.cos(a) * (320 + Math.random() * 60);
          vy = Math.sin(a) * (60 + Math.random() * 40) - 20;
          size = 5 + Math.random() * 3; life = 0.7; gravity = 40;
          break;
        case 'explosion':
          vx = Math.cos(a) * (260 + Math.random() * 160);
          vy = Math.sin(a) * (260 + Math.random() * 160) - 100;
          size = 6 + Math.random() * 4; life = 1.0; gravity = 320;
          break;
        case 'beam':
          vx = (i - count / 2) * 10 + (Math.random() - 0.5) * 20;
          vy = -520 - Math.random() * 160;
          size = 4 + Math.random() * 2; life = 0.7; gravity = 500;
          break;
        case 'circle':
          vx = Math.cos(a) * (120 + Math.random() * 50);
          vy = Math.sin(a) * (120 + Math.random() * 50);
          size = 5 + Math.random() * 2; life = 0.9; gravity = 0;
          break;
        case 'trail':
          vx = (Math.random() - 0.5) * 120;
          vy = -Math.random() * 240 - 40;
          size = 3 + Math.random() * 3; life = 1.1; gravity = 300;
          break;
      }
      this.particles.push({
        x, y, vx, vy,
        life, maxLife: life,
        size,
        color: colors[i % colors.length],
        alpha: 1,
        gravity,
      });
    }
  }

  triggerShake(intensity = 8, duration = 0.3): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeDuration = Math.max(this.shakeDuration, duration);
    this.shakeTime = this.shakeDuration;
  }

  triggerFlash(alpha = 0.55): void {
    this.flashAlpha = Math.max(this.flashAlpha, alpha);
  }

  update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.vx *= 0.96;
      p.life -= dt;
      p.alpha = Math.max(0, p.life / p.maxLife);
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.5);
  }

  getShakeOffset(): [number, number] {
    if (this.shakeTime <= 0 || this.shakeDuration <= 0) return [0, 0];
    const t = this.shakeTime / this.shakeDuration;
    const k = this.shakeIntensity * t;
    return [(Math.random() - 0.5) * k * 2, (Math.random() - 0.5) * k * 2];
  }

  draw(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (const p of this.particles) {
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  drawFlash(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (this.flashAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = this.flashAlpha;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  clear(): void {
    this.particles.length = 0;
    this.shakeTime = 0;
    this.flashAlpha = 0;
  }
}
