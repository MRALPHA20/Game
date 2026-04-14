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
    const sway = anim === 'run' ? Math.sin(frame * 0.4) * 3 : (anim === 'idle' ? Math.sin(frame * 0.08) * 1 : 0);
    const bob = anim === 'run' ? Math.abs(Math.sin(frame * 0.4)) * 2 : 0;
    const swing = (anim === 'attack' || anim === 'special') ? Math.sin(frame * 0.6) * 10 : 0;
    const tuck = anim === 'jump' ? 6 : 0;
    const hurt = anim === 'hurt' ? 0.6 : 1;
    const dead = anim === 'death' ? 0.3 : 1;

    ctx.save();
    ctx.translate(x, y - bob);
    if (facing < 0) ctx.scale(-1, 1);
    ctx.scale(scale, scale);
    ctx.globalAlpha = hurt * dead;

    ctx.shadowColor = p.glow;
    ctx.shadowBlur = 18;

    // Aura ring
    ctx.fillStyle = p.glow;
    ctx.globalAlpha = 0.08 * hurt * dead;
    ctx.beginPath();
    ctx.arc(0, -55, 55, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = hurt * dead;

    // Legs
    ctx.fillStyle = p.secondary;
    ctx.fillRect(-10, -40 + tuck, 8, 40 - tuck);
    ctx.fillRect(2, -40 + tuck, 8, 40 - tuck);

    // Boots
    ctx.fillStyle = p.accent;
    ctx.fillRect(-12, -4 + tuck, 10, 4);
    ctx.fillRect(0, -4 + tuck, 10, 4);

    // Torso
    ctx.fillStyle = p.primary;
    ctx.fillRect(-15, -92, 30, 52);

    // Belt
    ctx.fillStyle = p.accent;
    ctx.fillRect(-15, -46, 30, 4);

    // Shoulders
    ctx.fillStyle = p.secondary;
    ctx.fillRect(-18, -92, 8, 8);
    ctx.fillRect(10, -92, 8, 8);

    // Arms
    ctx.fillStyle = p.primary;
    ctx.fillRect(-23 + sway, -86 + swing, 7, 44);
    ctx.fillRect(16 - sway, -86 - swing, 7, 44);

    // Hands
    ctx.fillStyle = p.accent;
    ctx.fillRect(-23 + sway, -46 + swing, 7, 5);
    ctx.fillRect(16 - sway, -46 - swing, 7, 5);

    // Head
    ctx.fillStyle = p.secondary;
    ctx.beginPath();
    ctx.arc(0, -104, 12, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.shadowBlur = 6;
    ctx.fillStyle = p.accent;
    ctx.fillRect(-6, -107, 3, 3);
    ctx.fillRect(3, -107, 3, 3);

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
