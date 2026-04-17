import { Skin } from '../data/Skins';
import { getSkinPalette } from '../data/SkinPalettes';

export type AnimKey = 'idle' | 'run' | 'attack' | 'jump' | 'special' | 'hurt' | 'death';

const ANIM_ROWS: Record<AnimKey, number> = {
  idle: 0, run: 1, attack: 2, jump: 3, special: 4, hurt: 5, death: 5,
};

const SPRITE_PATH = '/assets/characters/skins';
const FRAME_W = 128;
const FRAME_H = 128;
const COLS = 8;

export class SkinRenderer {
  private cache = new Map<string, HTMLImageElement | null>();
  private loading = new Set<string>();

  preload(skin: Skin): void { this.load(skin.id); }

  private load(id: string): HTMLImageElement | null {
    if (this.cache.has(id)) return this.cache.get(id) || null;
    if (this.loading.has(id)) return null;
    if (typeof Image === 'undefined') return null;
    this.loading.add(id);
    const img = new Image();
    img.onload = () => { this.cache.set(id, img); this.loading.delete(id); };
    img.onerror = () => { this.cache.set(id, null); this.loading.delete(id); };
    img.src = `${SPRITE_PATH}/${id}.png`;
    return null;
  }

  draw(
    ctx: CanvasRenderingContext2D,
    skin: Skin,
    x: number, y: number,
    frame: number = 0,
    anim: AnimKey = 'idle',
    scale: number = 1,
    facing: number = 1,
  ): void {
    const img = this.load(skin.id);
    if (img && img.complete && img.naturalWidth > 0) {
      this.drawSprite(ctx, img, x, y, frame, anim, scale, facing);
    } else {
      this.drawPlaceholder(ctx, skin, x, y, frame, anim, scale, facing);
    }
  }

  private drawSprite(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    x: number, y: number,
    frame: number, anim: AnimKey,
    scale: number, facing: number,
  ): void {
    const row = ANIM_ROWS[anim] || 0;
    const col = frame % COLS;
    const w = FRAME_W * scale;
    const h = FRAME_H * scale;
    ctx.save();
    if (facing < 0) {
      ctx.translate(x, y);
      ctx.scale(-1, 1);
      ctx.drawImage(img, col * FRAME_W, row * FRAME_H, FRAME_W, FRAME_H, -w / 2, -h, w, h);
    } else {
      ctx.drawImage(img, col * FRAME_W, row * FRAME_H, FRAME_W, FRAME_H, x - w / 2, y - h, w, h);
    }
    ctx.restore();
  }

  private drawPlaceholder(
    ctx: CanvasRenderingContext2D,
    skin: Skin,
    x: number, y: number,
    frame: number, anim: AnimKey,
    scale: number, facing: number,
  ): void {
    const p = getSkinPalette(skin);
    const f = skin.features || {};
    const sway = anim === 'run' ? Math.sin(frame * 0.4) * 4 : (anim === 'idle' ? Math.sin(frame * 0.1) * 2 : 0);
    const bob = anim === 'run' ? Math.abs(Math.sin(frame * 0.4)) * 3 : 0;
    const swing = (anim === 'attack' || anim === 'special') ? Math.sin(frame * 0.8) * 15 : 0;
    const tuck = anim === 'jump' ? 10 : 0;
    const hurt = anim === 'hurt' ? 0.6 : 1;
    const dead = anim === 'death' ? 0.3 : 1;
    const bodyW = f.bodyType === 'bulky' ? 42 : f.bodyType === 'slim' ? 28 : 34;
    const armorW = f.bodyType === 'armored' ? bodyW + 6 : bodyW;
    const headR = f.headType === 'helmet' ? 17 : 15;

    ctx.save();
    ctx.translate(x, y - bob);
    if (facing < 0) ctx.scale(-1, 1);
    ctx.scale(scale, scale);
    ctx.globalAlpha = hurt * dead;

    ctx.shadowColor = p.glow;
    ctx.shadowBlur = 25;
    ctx.filter = `drop-shadow(0 0 10px ${p.glow})`;

    if (f.auraColor) {
      ctx.strokeStyle = f.auraColor;
      ctx.lineWidth = 4;
      ctx.globalAlpha = 0.24 * hurt * dead;
      ctx.beginPath();
      ctx.arc(0, -68, 56, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = hurt * dead;
    }

    // Base limbs
    ctx.fillStyle = p.secondary;
    ctx.fillRect(-12, -40 + tuck, 10, 40 - tuck);
    ctx.fillRect(2, -40 + tuck, 10, 40 - tuck);
    ctx.fillRect(-26 + sway, -90 + swing, 9, 45);
    ctx.fillRect(17 - sway, -90 - swing, 9, 45);

    // Torso
    ctx.fillStyle = p.primary;
    ctx.beginPath();
    ctx.moveTo(-armorW / 2, -95);
    ctx.lineTo(armorW / 2, -92);
    ctx.lineTo(bodyW / 2, -38);
    ctx.lineTo(-bodyW / 2, -38);
    ctx.closePath();
    ctx.fill();

    if (f.bodyType === 'armored') {
      ctx.fillStyle = p.accent;
      ctx.fillRect(-10, -82, 20, 8);
      ctx.fillStyle = p.secondary;
      ctx.fillRect(-8, -64, 16, 6);
    } else if (f.bodyType === 'robed') {
      ctx.fillStyle = p.secondary;
      ctx.beginPath();
      ctx.moveTo(-16, -40);
      ctx.lineTo(16, -40);
      ctx.lineTo(24, 2);
      ctx.lineTo(-24, 2);
      ctx.closePath();
      ctx.fill();
    }

    if (f.extras?.includes('cape')) {
      ctx.fillStyle = p.secondary;
      ctx.beginPath();
      ctx.moveTo(-10, -92);
      ctx.lineTo(8, -88);
      ctx.lineTo(26, -8);
      ctx.lineTo(-4, -20);
      ctx.closePath();
      ctx.fill();
    }

    if (f.extras?.includes('scarf')) {
      ctx.fillStyle = p.accent;
      ctx.fillRect(-16, -92, 30, 6);
      ctx.beginPath();
      ctx.moveTo(8, -88);
      ctx.lineTo(16, -84);
      ctx.lineTo(6, -20);
      ctx.lineTo(0, -24);
      ctx.closePath();
      ctx.fill();
    }

    if (f.extras?.includes('shoulder_pads')) {
      ctx.fillStyle = p.secondary;
      ctx.beginPath();
      ctx.arc(-18, -88, 8, 0, Math.PI * 2);
      ctx.arc(18, -88, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Head
    ctx.fillStyle = p.primary;
    ctx.beginPath();
    ctx.arc(0, -110, headR, 0, Math.PI * 2);
    ctx.fill();

    if (f.headType === 'hood' || f.headType === 'mask') {
      ctx.fillStyle = '#101018';
      ctx.fillRect(-14, -112, 28, 18);
    }
    if (f.headType === 'helmet') {
      ctx.fillStyle = p.secondary;
      ctx.fillRect(-14, -118, 28, 10);
      ctx.fillStyle = p.accent;
      ctx.fillRect(-10, -111, 20, 4);
    }
    if (f.headType === 'mohawk' || f.headType === 'spiky') {
      ctx.fillStyle = p.accent;
      ctx.beginPath();
      ctx.moveTo(-4, -128);
      ctx.lineTo(0, -140);
      ctx.lineTo(4, -128);
      ctx.lineTo(8, -138);
      ctx.lineTo(12, -126);
      ctx.lineTo(-8, -126);
      ctx.closePath();
      ctx.fill();
    }
    if (f.headType === 'horns') {
      ctx.fillStyle = p.accent;
      ctx.beginPath();
      ctx.moveTo(-8, -120); ctx.lineTo(-16, -132); ctx.lineTo(-10, -116);
      ctx.moveTo(8, -120); ctx.lineTo(16, -132); ctx.lineTo(10, -116);
      ctx.fill();
    }

    // Hands / belt / marks
    ctx.shadowBlur = 0;
    ctx.filter = 'none';
    ctx.fillStyle = p.secondary;
    ctx.fillRect(-18, -48, 36, 6); // Belt
    ctx.fillRect(-26 + sway, -50 + swing, 9, 8);
    ctx.fillRect(17 - sway, -50 - swing, 9, 8);
    if (f.markings) {
      ctx.fillStyle = f.markings;
      ctx.fillRect(-10, -70, 20, 2);
      ctx.fillRect(-4, -104, 8, 2);
    }

    // Eyes
    ctx.fillStyle = p.accent;
    ctx.shadowColor = p.accent;
    ctx.shadowBlur = 10;
    if (f.eyeShape === 'visor') {
      ctx.fillRect(-10, -114, 20, 4);
    } else {
      const eyeCount = Math.max(1, Math.min(4, f.eyeCount || 2));
      const step = eyeCount === 1 ? 0 : 6;
      for (let i = 0; i < eyeCount; i++) {
        const ox = eyeCount === 1 ? 0 : (i - (eyeCount - 1) / 2) * step;
        if (f.eyeShape === 'slit') ctx.fillRect(ox - 2, -114, 4, 2);
        else if (f.eyeShape === 'wide') ctx.fillRect(ox - 3, -115, 6, 4);
        else ctx.fillRect(ox - 2, -114, 4, 4);
      }
    }

    // Weapon silhouettes
    const weaponColor = p.glow;
    ctx.fillStyle = weaponColor;
    if (f.weaponShape === 'dual_blades') {
      ctx.save();
      ctx.translate(18 - sway, -54 - swing);
      ctx.rotate(-0.6);
      ctx.fillRect(0, -2, 18, 3);
      ctx.restore();
      ctx.save();
      ctx.translate(-20 + sway, -54 + swing);
      ctx.rotate(0.6);
      ctx.fillRect(-18, -2, 18, 3);
      ctx.restore();
    } else if (f.weaponShape === 'staff') {
      ctx.save();
      ctx.translate(22 - sway, -60 - swing);
      ctx.rotate(-0.2);
      ctx.fillRect(0, -1.5, 46, 3);
      ctx.restore();
    } else if (f.weaponShape === 'hammer') {
      ctx.save();
      ctx.translate(22 - sway, -58 - swing);
      ctx.rotate(-0.4);
      ctx.fillRect(0, -2, 30, 4);
      ctx.fillRect(20, -7, 12, 14);
      ctx.restore();
    } else if (f.weaponShape === 'gauntlets') {
      ctx.fillRect(-28 + sway, -58 + swing, 10, 10);
      ctx.fillRect(18 - sway, -58 - swing, 10, 10);
    } else {
      ctx.save();
      ctx.translate(22 - sway, -58 - swing);
      ctx.rotate(-0.5);
      ctx.fillRect(0, -2, 34, 4);
      ctx.restore();
    }

    ctx.restore();
  }

  drawCard(
    ctx: CanvasRenderingContext2D,
    skin: Skin,
    x: number, y: number,
    w: number, h: number,
    frame: number,
  ): void {
    this.draw(ctx, skin, x + w / 2, y + h * 0.92, frame, 'idle', Math.min(w, h) / 160, 1);
  }
}

export const skinRenderer = new SkinRenderer();
