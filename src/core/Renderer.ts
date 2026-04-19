import * as PIXI from 'pixi.js';
import { BloomFilter, MotionBlurFilter } from 'pixi-filters';

export interface TextOptions {
  alpha?: number;
  color?: string;
  style?: string;
  size?: number;
  font?: string;
  align?: 'left' | 'center' | 'right';
  baseline?: string;
  shadow?: string;
  shadowBlur?: number;
  stroke?: string;
  strokeWidth?: number;
}

export default class Renderer {
  app: PIXI.Application;
  W: number;
  H: number;
  scale: number;
  groundY: number;

  // Containers for layering
  bgContainer: PIXI.Container;
  worldContainer: PIXI.Container;
  fxContainer: PIXI.Container;
  uiContainer: PIXI.Container;

  // Graphics pool for immediate-mode style drawing
  private graphicsPool: PIXI.Graphics[] = [];
  private graphicsIdx = 0;

  // Text pool for immediate-mode style text
  private textPool: PIXI.Text[] = [];
  private textIdx = 0;

  // Sprite pool for cached shapes
  private spritePool: PIXI.Sprite[] = [];
  private spriteIdx = 0;
  private nineSlicePool: PIXI.NineSliceSprite[] = [];
  private nineSliceIdx = 0;
  private shapeTextures: Record<string, PIXI.Texture> = {};

  private currentGraphics: PIXI.Graphics | null = null;
  private graphicsStack: PIXI.Graphics[] = [];
  private maskStack: PIXI.Graphics[] = [];

  private bgGraphics: PIXI.Graphics;
  private worldGraphics: PIXI.Graphics;
  private uiGraphics: PIXI.Graphics;
  private flashGraphics: PIXI.Graphics;
  private vignetteGraphics: PIXI.Graphics;
  private lastBgType: string = '';
  private shakeIntensity: number = 0;
  private shakeBiasX: number = 0;
  private shakeBiasY: number = 0;
  private aberrationIntensity: number = 0;
  private colorMatrixFilter: PIXI.ColorMatrixFilter;
  private bloomFilter: BloomFilter;
  private motionBlurFilter: MotionBlurFilter;
  private invertTimer: number = 0;
  
  // Auto-scaler state
  private frameTimes: number[] = [];
  private avgFrameTime: number = 0;
  private qualityLevel: number = 2; // 0: Low, 1: Med, 2: High

  constructor() {
    this.W = window.innerWidth;
    this.H = window.innerHeight;
    this.app = new PIXI.Application();
    this.scale = 1;
    this.groundY = 0;

    this.bgContainer = new PIXI.Container();
    this.worldContainer = new PIXI.Container();
    this.fxContainer = new PIXI.Container();
    this.fxContainer.blendMode = 'add'; // Global additive blending for lights
    this.uiContainer = new PIXI.Container();

    this.bgGraphics = new PIXI.Graphics();
    this.worldGraphics = new PIXI.Graphics();
    this.uiGraphics = new PIXI.Graphics();
    this.flashGraphics = new PIXI.Graphics();
    this.vignetteGraphics = new PIXI.Graphics();
    
    this.colorMatrixFilter = new PIXI.ColorMatrixFilter();
    this.bloomFilter = new BloomFilter({ strength: 8, quality: 4 });
    this.motionBlurFilter = new MotionBlurFilter({ velocity: { x: 0, y: 0 }, kernelSize: 5 });
    
    this.currentGraphics = this.uiGraphics;
  }

  async init(canvas: HTMLCanvasElement) {
    await this.app.init({
      canvas,
      width: this.W,
      height: this.H,
      backgroundColor: 0x000000,
      antialias: true,
      resolution: window.devicePixelRatio || 1,
      autoDensity: true,
    });

    this.initShapeCache();

    this.app.stage.addChild(this.bgContainer);
    this.app.stage.addChild(this.worldContainer);
    this.app.stage.addChild(this.fxContainer);
    this.app.stage.addChild(this.uiContainer);

    this.bgContainer.addChild(this.bgGraphics);
    this.worldContainer.addChild(this.worldGraphics);
    this.uiContainer.addChild(this.uiGraphics);
    this.uiContainer.addChild(this.vignetteGraphics);
    this.uiContainer.addChild(this.flashGraphics);

    this.app.stage.filters = [this.colorMatrixFilter, this.bloomFilter, this.motionBlurFilter];

    this.resize();
    this.createVignette();
  }

  private initShapeCache() {
    const g = new PIXI.Graphics();
    
    // Circle at 0,0 size 64x64
    g.circle(32, 32, 32).fill({ color: 0xffffff });
    
    // Capsule at 64,0 size 128x32, radius 16
    g.roundRect(64, 0, 128, 32, 16).fill({ color: 0xffffff });
    
    // Ring at 192, 0 size 64x64
    g.circle(224, 32, 28).stroke({ color: 0xffffff, width: 4 });

    const atlasTexture = this.app.renderer.generateTexture(g);
    
    this.shapeTextures.circle = new PIXI.Texture({
        source: atlasTexture.source,
        frame: new PIXI.Rectangle(0, 0, 64, 64)
    });
    
    this.shapeTextures.capsule = new PIXI.Texture({
        source: atlasTexture.source,
        frame: new PIXI.Rectangle(64, 0, 128, 32)
    });
    
    this.shapeTextures.ring = new PIXI.Texture({
        source: atlasTexture.source,
        frame: new PIXI.Rectangle(192, 0, 64, 64)
    });
  }

  resize() {
    this.W = window.innerWidth;
    this.H = window.innerHeight;
    this.app.renderer.resize(this.W, this.H);
    this.scale = Math.min(this.W / 800, this.H / 450);
    this.groundY = this.H * 0.85;
    this.createVignette();
  }

  private createVignette() {
    this.vignetteGraphics.clear();
  }
clear(dt: number = 0) {
  // Performance Auto-scaler
  if (dt > 0) {
      this.frameTimes.push(dt);
      if (this.frameTimes.length > 60) {
          this.frameTimes.shift();
          this.avgFrameTime = this.frameTimes.reduce((a, b) => a + b, 0) / 60;
          
          if (this.avgFrameTime > 20 && this.qualityLevel > 0) {
              this.qualityLevel--;
              if (import.meta.env?.DEV) console.log('[Renderer] Auto-scaler: Dropping quality to', this.qualityLevel);
              this.frameTimes = [];
          } else if (this.avgFrameTime < 14 && this.qualityLevel < 2) {
              this.qualityLevel++;
              if (import.meta.env?.DEV) console.log('[Renderer] Auto-scaler: Boosting quality to', this.qualityLevel);
              this.frameTimes = [];
          }
      }
  }

  this.worldGraphics.clear();
  this.uiGraphics.clear();
  this.flashGraphics.clear();

  // Clear dynamic lights
  for (let i = this.fxContainer.children.length - 1; i >= 0; i--) {
      const child = this.fxContainer.children[i];
      if (child instanceof PIXI.Graphics) {
          child.clear();
          child.visible = false;
      }
  }

  // Invert Effect
  if (this.invertTimer > 0) {
      this.invertTimer -= dt;
      this.colorMatrixFilter.negative(true);
  } else {
      this.colorMatrixFilter.reset();
  }

  // Reset Bloom & Filters (Scale with quality)
  this.bloomFilter.strength = 0;
  this.bloomFilter.enabled = this.qualityLevel > 0;
  this.motionBlurFilter.enabled = this.qualityLevel > 1;
  this.motionBlurFilter.velocity.x = 0;
  this.motionBlurFilter.velocity.y = 0;

  // Hide all text in pool
    for (let i = 0; i < this.textPool.length; i++) {
      this.textPool[i].visible = false;
    }
    this.textIdx = 0;

    // Reset graphics pool
    this.graphicsIdx = 0;
    this.graphicsPool.forEach(g => {
        g.clear();
        g.visible = false;
        g.mask = null;
        g.x = 0; g.y = 0;
    });

    // Reset sprite and nineslice pool
    for (let i = 0; i < this.spritePool.length; i++) this.spritePool[i].visible = false;
    this.spriteIdx = 0;
    for (let i = 0; i < this.nineSlicePool.length; i++) this.nineSlicePool[i].visible = false;
    this.nineSliceIdx = 0;

    this.graphicsStack = [];
    this.maskStack = [];
    this.currentGraphics = this.uiGraphics;

    // Handle screen shake
    if (this.shakeIntensity > 0) {
      this.worldContainer.x = (Math.random() - 0.5) * this.shakeIntensity + this.shakeBiasX * this.shakeIntensity * 0.35;
      this.worldContainer.y = (Math.random() - 0.5) * this.shakeIntensity + this.shakeBiasY * this.shakeIntensity * 0.25;
      this.shakeIntensity *= 0.9;
      this.shakeBiasX *= 0.82;
      this.shakeBiasY *= 0.82;
    } else {
      this.worldContainer.x = 0;
      this.worldContainer.y = 0;
      this.shakeBiasX = 0;
      this.shakeBiasY = 0;
    }
  }

  drawInvertedFrame(duration: number = 60) {
    this.invertTimer = duration;
  }

  private getGfx(parent: PIXI.Container = this.uiContainer): PIXI.Graphics {
    if (this.graphicsIdx >= this.graphicsPool.length) {
      const g = new PIXI.Graphics();
      this.graphicsPool.push(g);
      parent.addChild(g);
    }
    const g = this.graphicsPool[this.graphicsIdx++];
    g.visible = true;
    if (g.parent !== parent) parent.addChild(g);
    return g;
  }

  private getSprite(texture: PIXI.Texture, parent: PIXI.Container = this.worldContainer): PIXI.Sprite {
    if (this.spriteIdx >= this.spritePool.length) {
      const s = new PIXI.Sprite(texture);
      this.spritePool.push(s);
      parent.addChild(s);
    }
    const s = this.spritePool[this.spriteIdx++];
    s.texture = texture;
    s.visible = true;
    if (s.parent !== parent) parent.addChild(s);
    return s;
  }

  private getNineSlice(texture: PIXI.Texture, left: number, top: number, right: number, bottom: number, parent: PIXI.Container = this.worldContainer): PIXI.NineSliceSprite {
    if (this.nineSliceIdx >= this.nineSlicePool.length) {
      const s = new PIXI.NineSliceSprite({ texture, leftWidth: left, topHeight: top, rightWidth: right, bottomHeight: bottom });
      this.nineSlicePool.push(s);
      parent.addChild(s);
    }
    const s = this.nineSlicePool[this.nineSliceIdx++];
    s.texture = texture;
    s.leftWidth = left; s.topHeight = top; s.rightWidth = right; s.bottomHeight = bottom;
    s.visible = true;
    if (s.parent !== parent) parent.addChild(s);
    return s;
  }

  beginClip(x: number, y: number, w: number, h: number) {
    this.graphicsStack.push(this.currentGraphics!);
    const nextGfx = this.getGfx();
    const maskGfx = this.getGfx();
    maskGfx.rect(x, y, w, h);
    maskGfx.fill(0xffffff);
    nextGfx.mask = maskGfx;
    this.maskStack.push(maskGfx);
    this.currentGraphics = nextGfx;
  }

  endClip() {
    this.currentGraphics = this.graphicsStack.pop() || this.uiGraphics;
    // Mask is still in pool and will be cleared/hidden in clear()
  }

  private stateStack: { x: number, y: number, scaleX: number, scaleY: number, alpha: number }[] = [];

  translate(x: number, y: number) {
    if (this.currentGraphics) {
        this.currentGraphics.x += x;
        this.currentGraphics.y += y;
    }
  }

  scaleTransform(x: number, y: number) {
    if (this.currentGraphics) {
        this.currentGraphics.scale.x *= x;
        this.currentGraphics.scale.y *= y;
    }
  }

  save() {
    if (this.currentGraphics) {
        this.stateStack.push({
            x: this.currentGraphics.x,
            y: this.currentGraphics.y,
            scaleX: this.currentGraphics.scale.x,
            scaleY: this.currentGraphics.scale.y,
            alpha: this.currentGraphics.alpha
        });
    }
  }

  restore() {
    const state = this.stateStack.pop();
    if (state && this.currentGraphics) {
        this.currentGraphics.x = state.x;
        this.currentGraphics.y = state.y;
        this.currentGraphics.scale.set(state.scaleX, state.scaleY);
        this.currentGraphics.alpha = state.alpha;
    }
  }

  beginPath() {
    // In PIXI Graphics, we don't strictly need beginPath as it accumulates,
    // but we can use it to reset the current fill/stroke if desired.
  }

  moveTo(x: number, y: number) {
    this.currentGraphics?.moveTo(x, y);
  }

  lineTo(x: number, y: number) {
    this.currentGraphics?.lineTo(x, y);
  }

  arc(x: number, y: number, r: number, start: number, end: number) {
    this.currentGraphics?.arc(x, y, r, start, end);
  }

  ellipse(x: number, y: number, rx: number, ry: number) {
    this.currentGraphics?.ellipse(x, y, rx, ry);
  }

  fill(color?: string, alpha: number = 1) {
    if (!this.currentGraphics) return;
    if (color) {
        this.currentGraphics.fill({ color: this.parseColor(color), alpha });
    } else {
        this.currentGraphics.fill();
    }
  }

  stroke(color?: string, width: number = 1, alpha: number = 1) {
    if (!this.currentGraphics) return;
    if (color) {
        this.currentGraphics.stroke({ color: this.parseColor(color), width, alpha });
    } else {
        this.currentGraphics.stroke();
    }
  }

  strokeRect(x: number, y: number, w: number, h: number, color: string, width: number = 1, alpha: number = 1) {
    if (!this.currentGraphics) return;
    this.currentGraphics.stroke({ color: this.parseColor(color), width, alpha });
    this.currentGraphics.rect(x, y, w, h);
    this.currentGraphics.stroke();
  }

  setGlobalAlpha(alpha: number) {
    if (this.currentGraphics) {
        this.currentGraphics.alpha = alpha;
    }
  }

  measureText(text: string, size: number, font: string = 'sans-serif'): { width: number } {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (ctx) {
        ctx.font = `${size}px ${font}`;
        return ctx.measureText(text);
    }
    return { width: text.length * size * 0.6 };
  }

  private getText(): PIXI.Text {
    if (this.textIdx >= this.textPool.length) {
      const t = new PIXI.Text({ text: '', style: {} });
      this.textPool.push(t);
      this.uiContainer.addChild(t);
    }
    const t = this.textPool[this.textIdx++];
    t.visible = true;
    t.alpha = 1;
    return t;
  }

  drawRect(x: number, y: number, w: number, h: number, color: string, alpha: number = 1, parent: PIXI.Container = this.uiContainer) {
    const g = (parent === this.worldContainer && this.currentGraphics === this.uiGraphics) ? this.worldGraphics : this.currentGraphics!;
    const c = this.parseColor(color);
    g.rect(x, y, w, h);
    g.fill({ color: c, alpha });
  }

  drawCircle(x: number, y: number, r: number, color: string, alpha: number = 1, parent: PIXI.Container = this.uiContainer) {
    const c = this.parseColor(color);
    const s = this.getSprite(this.shapeTextures.circle, parent);
    s.tint = c;
    s.alpha = alpha;
    s.anchor.set(0.5);
    s.position.set(x, y);
    s.width = s.height = r * 2;
  }

  drawLine(x1: number, y1: number, x2: number, y2: number, color: string, width: number = 1, alpha: number = 1, parent: PIXI.Container = this.worldContainer) {
    const c = this.parseColor(color);
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.sqrt(dx * dx + dy * dy);
    const ang = Math.atan2(dy, dx);
    const w = width * this.scale;
    
    const ns = this.getNineSlice(this.shapeTextures.capsule, w/2, 0, w/2, 0, parent);
    ns.tint = c;
    ns.alpha = alpha;
    ns.anchor.set(0.5, 0.5);
    ns.position.set(x1 + dx/2, y1 + dy/2);
    ns.width = len + w;
    ns.height = w;
    ns.rotation = ang;
  }

  drawArc(x: number, y: number, r: number, startAngle: number, endAngle: number, color: string, width: number = 1, alpha: number = 1, parent: PIXI.Container = this.worldContainer) {
    const g = (parent === this.worldContainer && this.currentGraphics === this.uiGraphics) ? this.worldGraphics : this.currentGraphics!;
    const c = this.parseColor(color);
    g.arc(x, y, r, startAngle, endAngle);
    g.stroke({ color: c, width, alpha });
  }

  drawEllipse(x: number, y: number, rx: number, ry: number, color: string, alpha: number = 1, parent: PIXI.Container = this.worldContainer) {
    const g = (parent === this.worldContainer && this.currentGraphics === this.uiGraphics) ? this.worldGraphics : this.currentGraphics!;
    const c = this.parseColor(color);
    g.ellipse(x, y, rx, ry);
    g.fill({ color: c, alpha });
  }

  drawGradientRect(x: number, y: number, w: number, h: number, colors: string[], type: 'linear' | 'radial' = 'linear') {
    const g = this.currentGraphics!;
    // In Pixi v8, we can use FillGradient for linear gradients
    if (type === 'linear') {
        const gradient = new PIXI.FillGradient(x, y, x, y + h);
        colors.forEach((c, i) => gradient.addColorStop(i / (colors.length - 1), this.parseColor(c)));
        g.rect(x, y, w, h);
        g.fill({ fill: gradient });
    } else {
        g.rect(x, y, w, h);
        g.fill({ color: this.parseColor(colors[0]) });
    }
  }

  drawRadialGradientCircle(x: number, y: number, r: number, colors: string[], parent: PIXI.Container = this.uiContainer) {
    const g = (parent === this.worldContainer && this.currentGraphics === this.uiGraphics) ? this.worldGraphics : this.currentGraphics!;
    const c = this.parseColor(colors[0]);
    g.circle(x, y, r);
    g.fill({ color: c, alpha: 1 });
  }

  setCamera(screenX: number, screenY: number, zoom: number = 1) {
    this.worldContainer.pivot.set(screenX, screenY);
    this.worldContainer.position.set(screenX, screenY);
    this.worldContainer.scale.set(zoom);
  }

  resetCamera() {
    this.worldContainer.pivot.set(0, 0);
    this.worldContainer.position.set(0, 0);
    this.worldContainer.scale.set(1);
    this.worldContainer.x = 0;
    this.worldContainer.y = 0;
  }

  drawParticles(particles: any[]) {
    particles.forEach(p => {
        const c = this.parseColor(p.color);
        const s = this.getSprite(this.shapeTextures.circle, this.worldContainer);
        s.tint = c;
        s.alpha = p.alpha * (p.life / p.maxLife);
        s.anchor.set(0.5);
        s.position.set(p.x, p.y);
        
        // Advanced particle props
        if (p.rotation !== undefined) s.rotation = p.rotation;
        if (p.scale !== undefined) {
            s.width = s.height = p.size * this.scale * 2 * p.scale;
        } else {
            s.width = s.height = p.size * this.scale * 2;
        }
    });
  }

  drawRoundRect(x: number, y: number, w: number, h: number, r: number, color: string, stroke: string | null = null, alpha: number = 1) {
    const g = this.uiGraphics;
    const c = this.parseColor(color);
    
    g.roundRect(x, y, w, h, r);
    g.fill({ color: c, alpha });
    if (stroke) g.stroke({ color: this.parseColor(stroke), width: 2, alpha });
  }

  drawText(text: string, x: number, y: number, opts: TextOptions = {}) {
    const t = this.getText();
    t.text = text;
    t.x = x;
    t.y = y;
    
    const style: any = {
      fontSize: (opts.size || 16) * (opts.font === 'monospace' ? 1 : 1.2), // Adjust for Pixi font scaling
      fill: this.parseColor(opts.color || '#ffffff'),
      fontFamily: opts.font || 'sans-serif',
      fontWeight: opts.style?.includes('bold') ? 'bold' : 'normal',
      fontStyle: opts.style?.includes('italic') ? 'italic' : 'normal',
    };

    if (opts.shadow) {
        style.dropShadow = true;
        style.dropShadowColor = this.parseColor(opts.shadow);
        style.dropShadowBlur = opts.shadowBlur || 4;
        style.dropShadowDistance = 2;
    }

    if (opts.stroke) {
        style.stroke = { color: this.parseColor(opts.stroke), width: opts.strokeWidth || 2 };
    }

    t.style = style;
    
    if (opts.align === 'left') t.anchor.set(0, 0.5);
    else if (opts.align === 'right') t.anchor.set(1, 0.5);
    else t.anchor.set(0.5, 0.5);

    t.alpha = opts.alpha !== undefined ? opts.alpha : 1;
  }

  drawBar(x: number, y: number, w: number, h: number, pct: number, color: string, bgColor: string = 'rgba(0,0,0,0.5)', borderColor: string | null = null) {
    this.drawRect(x, y, w, h, bgColor);
    if (borderColor) {
        const g = this.uiGraphics;
        g.rect(x, y, w, h);
        g.stroke({ color: this.parseColor(borderColor), width: 1 });
    }
    this.drawRect(x, y, w * Math.max(0, Math.min(1, pct)), h, color);
  }

  drawImpactWave(x: number, y: number, progress: number, radius: number) {
    const alpha = (1 - progress) * 0.5;
    const s = this.getSprite(this.shapeTextures.ring, this.worldContainer);
    s.tint = 0xffffff;
    s.alpha = alpha;
    s.anchor.set(0.5);
    s.position.set(x, y);
    s.width = s.height = radius * progress * 2;
  }

  drawImpactFrame(alpha: number) {
    if (alpha <= 0) return;
    const g = this.flashGraphics;
    g.rect(0, 0, this.W, this.H);
    g.fill({ color: 0xffffff, alpha: alpha * 0.3 });
    
    // Impact Bloom
    this.bloomFilter.strength = alpha * 20;
  }

  drawPointLight(x: number, y: number, radius: number, color: string, alpha: number = 0.5) {
    const g = this.getGfx(this.fxContainer);
    const c = this.parseColor(color);
    
    // In additive mode, a gradient circle looks like a light
    // We use a simple circle for performance, but we can use multiple circles
    for (let i = 0; i < 3; i++) {
        const r = radius * (1 - i * 0.3);
        const a = alpha * (0.3 + i * 0.2);
        g.circle(x, y, r);
        g.fill({ color: c, alpha: a });
    }
  }

  applyChromaticAberration(intensity: number) {
    this.aberrationIntensity = intensity;
    if (intensity > 0) {
        this.worldContainer.x = (Math.random() - 0.5) * intensity;
        // Simple shift simulation
    }
  }

  applyMotionBlur(vx: number, vy: number) {
    this.motionBlurFilter.velocity.x = vx;
    this.motionBlurFilter.velocity.y = vy;
  }

  setBloom(strength: number) {
    this.bloomFilter.strength = strength;
  }

  drawShadowWispButton(x: number, y: number, w: number, h: number, label: string, color: string, active: boolean = false) {
    const s = this.scale;
    const c = this.parseColor(color);
    
    // Pulse effect
    const pulse = (Math.sin(Date.now() * 0.005) + 1) / 2;
    const alpha = active ? 0.9 : 0.4 + pulse * 0.2;
    
    // Main button shape
    this.drawRoundRect(x, y, w, h, 8 * s, color, active ? '#ffffff' : null, alpha);
    
    // Wisp particles around the edges
    if (active) {
        for (let i = 0; i < 3; i++) {
            const px = x + Math.random() * w;
            const py = y + Math.random() * h;
            const ps = this.getSprite(this.shapeTextures.circle, this.uiContainer);
            ps.tint = c;
            ps.alpha = 0.5;
            ps.position.set(px, py);
            ps.width = ps.height = 4 * s;
        }
    }

    this.drawText(label, x + w / 2, y + h / 2, {
        size: 16 * s, color: active ? '#fff' : '#aaa', style: 'bold', font: 'monospace'
    });
  }

  drawScreenFlash(color: string, alpha: number) {
    if (alpha <= 0) return;
    const g = this.flashGraphics;
    g.rect(0, 0, this.W, this.H);
    g.fill({ color: this.parseColor(color), alpha });
  }

  drawScreenShake(intensity: number, dirX: number = 0, dirY: number = 0) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity * this.scale);
    this.shakeBiasX = dirX;
    this.shakeBiasY = dirY;
  }

  drawVignette() {
    const g = this.vignetteGraphics;
    // Drawn once in resize/init for performance
  }

  drawFightBackground(type: string, time: number) {
    if (type !== this.lastBgType) {
        this.bgGraphics.clear();
        this.lastBgType = type;
        this.renderBackgroundStatic(type);
    }
    this.renderBackgroundDynamic(type, time);
  }

  private renderBackgroundStatic(type: string) {
    const g = this.bgGraphics;
    const W = this.W, H = this.H;
    
    switch (type) {
        case 'dojo':
            g.fill(0x1a1008);
            g.rect(0, 0, W, H);
            g.fill(0x2a1a10);
            g.rect(0, this.groundY, W, H - this.groundY);
            // Dojo floor lines
            g.stroke({ color: 0x3a2a1a, width: 1 });
            for (let i = 0; i < 10; i++) {
                g.moveTo(0, this.groundY + i * 15 * this.scale);
                g.lineTo(W, this.groundY + i * 15 * this.scale);
            }
            g.stroke();
            break;
        case 'forest':
            g.fill(0x051005);
            g.rect(0, 0, W, H);
            g.fill(0x0a1a0a);
            g.rect(0, this.groundY, W, H - this.groundY);
            break;
        case 'temple':
            g.fill(0x0a050d);
            g.rect(0, 0, W, H);
            g.fill(0x1a0a20);
            g.rect(0, this.groundY, W, H - this.groundY);
            break;
        case 'volcano':
            g.fill(0x100500);
            g.rect(0, 0, W, H);
            g.fill(0x200a00);
            g.rect(0, this.groundY, W, H - this.groundY);
            break;
        default:
            g.fill(0x101010);
            g.rect(0, 0, W, H);
            g.fill(0x202020);
            g.rect(0, this.groundY, W, H - this.groundY);
    }
  }

  private renderBackgroundDynamic(type: string, time: number) {
    // Dynamic parts drawn to worldGraphics or separate bgDynamicGraphics
  }

  drawSkeleton(skeleton: any, x: number, y: number, facing: number, color: string | number | null | undefined, glow: string | number | null = null, scale: number = 1, features: any = {}) {
    const c = this.parseColor(color);
    const gc = glow ? this.parseColor(glow) : c;
    const s = skeleton.skeleton || skeleton;

    // Handle ghosts
    if (s.ghosts) {
        s.ghosts.forEach((ghost: any) => {
            this.drawSkeletonPose(ghost.pose, ghost.x, ghost.y, ghost.facing, c, null, scale, (ghost.alpha || 0.5) * 0.4);
        });
    }

    this.drawSkeletonPose(s.pose, x, y, facing, c, gc, scale, 1, features);
  }

  private drawSkeletonPose(pose: any, x: number, y: number, facing: number, color: number, glow: number | null, scale: number, alpha: number, features: any = {}) {
    const s = scale * this.scale;
    const L = {
        spine: 22 * s, neck: 6 * s,
        upperArm: 16 * s, forearm: 14 * s,
        upperLeg: 20 * s, lowerLeg: 19 * s,
    };
    const accent = glow ?? color;
    const armor = this.mixColor(color, 0xffffff, 0.2);
    const cloth = this.mixColor(color, accent, 0.25);
    const shadow = this.mixColor(color, 0x000000, 0.35);
    const bright = this.mixColor(accent, 0xffffff, 0.35);

    const hip = { x, y };
    const chest = {
        x: hip.x + Math.cos(pose.spine) * L.spine * facing,
        y: hip.y + Math.sin(pose.spine) * L.spine
    };
    const neck = {
        x: chest.x + Math.cos(pose.neck) * L.neck * facing,
        y: chest.y + Math.sin(pose.neck) * L.neck
    };
    const head = { x: neck.x, y: neck.y - 8 * s };

    const drawBone = (p1: {x:number, y:number}, p2: {x:number, y:number}, width: number, c: number = color) => {
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.sqrt(dx * dx + dy * dy);
        const ang = Math.atan2(dy, dx);
        const w = width * s;
        
        const ns = this.getNineSlice(this.shapeTextures.capsule, w/2, 0, w/2, 0, this.worldContainer);
        ns.tint = c;
        ns.alpha = alpha;
        ns.anchor.set(0.5, 0.5);
        ns.position.set(p1.x + dx/2, p1.y + dy/2);
        ns.width = len + w;
        ns.height = w;
        ns.rotation = ang;
    };

    const drawCircle = (cx: number, cy: number, r: number, c: number, a: number = alpha) => {
        const spr = this.getSprite(this.shapeTextures.circle, this.worldContainer);
        spr.tint = c;
        spr.alpha = a;
        spr.anchor.set(0.5);
        spr.position.set(cx, cy);
        spr.width = spr.height = r * 2;
    };
    const drawRing = (cx: number, cy: number, r: number, c: number, a: number = alpha * 0.5) => {
        const spr = this.getSprite(this.shapeTextures.ring, this.worldContainer);
        spr.tint = c;
        spr.alpha = a;
        spr.anchor.set(0.5);
        spr.position.set(cx, cy);
        spr.width = spr.height = r * 2;
    };
    const drawQuad = (pts: Array<{ x: number; y: number }>, c: number, a: number = alpha) => {
        const g = this.getGfx(this.worldContainer);
        g.alpha = a;
        g.beginFill(c);
        g.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
        g.closePath();
        g.endFill();
    };
    const drawStripe = (cx: number, cy: number, w: number, h: number, c: number, rot: number = 0, a: number = alpha) => {
        const g = this.getGfx(this.worldContainer);
        g.alpha = a;
        g.beginFill(c);
        g.drawRoundedRect(-w / 2, -h / 2, w, h, Math.min(w, h) * 0.3);
        g.endFill();
        g.position.set(cx, cy);
        g.rotation = rot;
    };

    // Legs
    const drawLeg = (side: string, p: any) => {
        const h = { x: hip.x + (side === 'L' ? -4 : 4) * s * facing, y: hip.y };
        const k = {
            x: h.x + Math.cos(p[`upperLeg${side}`]) * L.upperLeg * facing,
            y: h.y + Math.sin(p[`upperLeg${side}`]) * L.upperLeg
        };
        const absLower = p[`upperLeg${side}`] + (p[`lowerLeg${side}`] - Math.PI / 2);
        const f = {
            x: k.x + Math.cos(absLower) * L.lowerLeg * facing,
            y: k.y + Math.sin(absLower) * L.lowerLeg
        };
        drawBone(h, k, 6);
        drawBone(k, f, 5);
    };

    drawLeg('L', pose);
    drawLeg('R', pose);

    if (features?.auraColor) {
      drawRing(chest.x, chest.y - 16 * s, 26 * s * (1 + (features.auraIntensity || 0.2)), this.parseColor(features.auraColor), alpha * 0.28);
      drawRing(hip.x, hip.y - 10 * s, 34 * s * (1 + (features.auraIntensity || 0.2)), this.parseColor(features.auraColor), alpha * 0.18);
    }

    if ((features?.extras || []).includes('cape')) {
      drawQuad([
        { x: chest.x - 8 * s * facing, y: chest.y - 2 * s },
        { x: chest.x + 8 * s * facing, y: chest.y + 2 * s },
        { x: hip.x + 22 * s * facing, y: hip.y + 30 * s },
        { x: hip.x - 6 * s * facing, y: hip.y + 24 * s },
      ], cloth, alpha * 0.75);
    }

    // Spine
    drawBone(hip, chest, 8);

    const torsoWidth = features?.bodyType === 'bulky' ? 15 * s : features?.bodyType === 'slim' ? 11 * s : 13 * s;
    const torsoBottom = { x: hip.x, y: hip.y - 2 * s };
    const chestLeft = { x: chest.x - torsoWidth * 0.9 * facing, y: chest.y - 6 * s };
    const chestRight = { x: chest.x + torsoWidth * 0.9 * facing, y: chest.y - 4 * s };
    const hipRight = { x: torsoBottom.x + torsoWidth * 0.7 * facing, y: torsoBottom.y + 5 * s };
    const hipLeft = { x: torsoBottom.x - torsoWidth * 0.75 * facing, y: torsoBottom.y + 3 * s };
    drawQuad([chestLeft, chestRight, hipRight, hipLeft], armor, alpha * 0.95);

    if (features?.bodyType === 'armored') {
      drawStripe(chest.x, chest.y - 7 * s, 18 * s, 8 * s, bright, pose.spine * 0.15, alpha * 0.8);
      drawStripe(chest.x, hip.y - 7 * s, 12 * s, 5 * s, shadow, 0, alpha * 0.85);
    } else if (features?.bodyType === 'robed') {
      drawQuad([
        { x: hip.x - 12 * s * facing, y: hip.y - 2 * s },
        { x: hip.x + 12 * s * facing, y: hip.y - 2 * s },
        { x: hip.x + 18 * s * facing, y: hip.y + 28 * s },
        { x: hip.x - 18 * s * facing, y: hip.y + 28 * s },
      ], cloth, alpha * 0.92);
    }

    if ((features?.extras || []).includes('scarf')) {
      drawStripe(chest.x + 2 * s * facing, chest.y - 10 * s, 18 * s, 5 * s, accent, 0.1 * facing, alpha * 0.95);
      drawQuad([
        { x: chest.x + 7 * s * facing, y: chest.y - 8 * s },
        { x: chest.x + 13 * s * facing, y: chest.y - 5 * s },
        { x: chest.x + 4 * s * facing, y: hip.y + 12 * s },
        { x: chest.x - 1 * s * facing, y: hip.y + 6 * s },
      ], accent, alpha * 0.85);
    }

    if ((features?.extras || []).includes('shoulder_pads')) {
      drawCircle(chest.x - 10 * s * facing, chest.y - 1 * s, 6 * s, armor, alpha * 0.95);
      drawCircle(chest.x + 10 * s * facing, chest.y - 1 * s, 6 * s, armor, alpha * 0.95);
    }

    // Arms
    const drawArm = (side: string, p: any) => {
        const sh = { x: chest.x + (side === 'L' ? -6 : 6) * s * facing, y: chest.y };
        const absArm = p.spine + (side === 'L' ? Math.PI : 0) + p[`upperArm${side}`];
        const e = {
            x: sh.x + Math.cos(absArm) * L.upperArm * facing,
            y: sh.y + Math.sin(absArm) * L.upperArm
        };
        const absForearm = absArm + p[`forearm${side}`];
        const h = {
            x: e.x + Math.cos(absForearm) * L.forearm * facing,
            y: e.y + Math.sin(absForearm) * L.forearm
        };
        drawBone(sh, e, 5);
        drawBone(e, h, 4);

        if (glow && side === 'R') {
            const wType = features.weaponShape || features.weaponType || 'sword';
            let wLen = 35 * s;
            let wWidth = 3;
            let endStyle: 'tip' | 'hammer' | 'staff' | 'dual' = 'tip';

            if (wType === 'staff' || wType === 'spear') {
                wLen = 65 * s;
                wWidth = 2.5;
                endStyle = wType === 'staff' ? 'staff' : 'tip';
            } else if (wType === 'dagger' || wType === 'katana') {
                wLen = 18 * s;
                wWidth = 2;
            } else if (wType === 'greatsword' || wType === 'hammer') {
                wLen = 55 * s;
                wWidth = wType === 'hammer' ? 5 : 7;
                endStyle = wType === 'hammer' ? 'hammer' : 'tip';
            } else if (wType === 'dual_blades' || wType === 'gauntlets') {
                wLen = 20 * s;
                wWidth = 2.2;
                endStyle = wType === 'gauntlets' ? 'staff' : 'dual';
            }
            const tx = h.x + Math.cos(absForearm) * wLen * facing;
            const ty = h.y + Math.sin(absForearm) * wLen;
            drawBone(h, {x: tx, y: ty}, wWidth, glow);
            if (endStyle === 'tip') drawQuad([
              { x: tx, y: ty },
              { x: tx - 4 * s * facing, y: ty + 2 * s },
              { x: tx - 1.5 * s * facing, y: ty - 6 * s },
            ], bright, alpha);
            if (endStyle === 'hammer') {
              drawStripe(tx, ty, 12 * s, 10 * s, bright, absForearm, alpha * 0.95);
            }
            if (endStyle === 'staff') {
              drawCircle(tx, ty, 2.5 * s, bright, alpha * 0.9);
            }
            if (endStyle === 'dual') {
              drawBone({ x: h.x - 5 * s * facing, y: h.y - 2 * s }, { x: h.x + Math.cos(absForearm + 0.35) * (wLen * 0.75) * facing, y: h.y + Math.sin(absForearm + 0.35) * (wLen * 0.75) }, 1.8, bright);
            }
        }
    };

    drawArm('L', pose);
    drawArm('R', pose);

    // Head
    const headRadius = features?.headType === 'helmet' ? 8.5 * s : 7 * s;
    drawCircle(head.x, head.y, headRadius, armor, alpha);

    if (features?.headType === 'hood' || features?.headType === 'mask') {
      drawQuad([
        { x: head.x - 8 * s * facing, y: head.y - 2 * s },
        { x: head.x + 8 * s * facing, y: head.y - 2 * s },
        { x: head.x + 6 * s * facing, y: head.y + 9 * s },
        { x: head.x - 6 * s * facing, y: head.y + 9 * s },
      ], shadow, alpha * 0.9);
    }
    if (features?.headType === 'helmet') {
      drawStripe(head.x, head.y - 2 * s, 16 * s, 8 * s, bright, 0, alpha * 0.85);
    }
    if (features?.headType === 'mohawk' || features?.headType === 'spiky') {
      for (let i = -1; i <= 1; i++) {
        drawQuad([
          { x: head.x + i * 2 * s, y: head.y - 10 * s },
          { x: head.x + (i + 1.5) * 2 * s, y: head.y - 16 * s },
          { x: head.x + (i + 2.5) * 2 * s, y: head.y - 8 * s },
        ], accent, alpha * 0.95);
      }
    }
    if (features?.headType === 'horns') {
      drawQuad([
        { x: head.x - 5 * s * facing, y: head.y - 5 * s },
        { x: head.x - 12 * s * facing, y: head.y - 14 * s },
        { x: head.x - 7 * s * facing, y: head.y - 2 * s },
      ], bright, alpha * 0.9);
      drawQuad([
        { x: head.x + 5 * s * facing, y: head.y - 5 * s },
        { x: head.x + 12 * s * facing, y: head.y - 14 * s },
        { x: head.x + 7 * s * facing, y: head.y - 2 * s },
      ], bright, alpha * 0.9);
    }

    // Eyes
    if (glow) {
        const eyeCount = Math.max(1, Math.min(4, features?.eyeCount || 1));
        const eyeShape = features?.eyeShape || 'normal';
        const spacing = eyeCount === 1 ? 0 : 3 * s;
        for (let i = 0; i < eyeCount; i++) {
          const offset = eyeCount === 1 ? 2 * s * facing : ((i - (eyeCount - 1) / 2) * spacing);
          const eyeX = head.x + offset * facing;
          const eyeY = head.y - 1 * s;
          if (eyeShape === 'visor') {
            drawStripe(head.x + 1.5 * s * facing, eyeY, 14 * s, 3 * s, glow, 0, alpha * 0.95);
            break;
          } else if (eyeShape === 'slit') {
            drawStripe(eyeX, eyeY, 3 * s, 1.4 * s, glow, 0, alpha * 0.95);
          } else if (eyeShape === 'wide') {
            drawStripe(eyeX, eyeY, 3.5 * s, 2.4 * s, glow, 0, alpha * 0.95);
          } else {
            drawCircle(eyeX, eyeY, 1.4 * s, glow);
          }
        }
    }

    if (features?.markings) {
      const markColor = this.parseColor(features.markings);
      drawStripe(chest.x + 2 * s * facing, chest.y - 2 * s, 14 * s, 2 * s, markColor, -0.5 * facing, alpha * 0.9);
      drawStripe(head.x, head.y + 3 * s, 6 * s, 1.8 * s, markColor, 0, alpha * 0.85);
    }
  }

  drawPet(x: number, y: number, facing: number, color: string, time: number) {
    const s = this.scale;
    const px = x - 30 * facing * s;
    const py = y - 40 * s + Math.sin(time * 0.005) * 5 * s;
    const c = this.parseColor(color);

    const spr = this.getSprite(this.shapeTextures.circle);
    spr.tint = c;
    spr.alpha = 0.8;
    spr.anchor.set(0.5);
    spr.position.set(px, py);
    spr.width = spr.height = 12 * s; // Radius 6
    
    // Orbiting particles
    for (let i = 0; i < 3; i++) {
        const ang = time * 0.003 + i * (Math.PI * 2 / 3);
        const ps = this.getSprite(this.shapeTextures.circle);
        ps.tint = c;
        ps.alpha = 0.4;
        ps.anchor.set(0.5);
        ps.position.set(px + Math.cos(ang) * 12 * s, py + Math.sin(ang) * 8 * s);
        ps.width = ps.height = 4 * s; // Radius 2
    }
  }

  drawWeather() {
    // Usually handled by Weather class, but if we need a centralized call:
  }

  private parseColor(color: string | number | null | undefined): number {
    if (typeof color === 'number' && Number.isFinite(color)) {
      return (color as number) & 0xffffff;
    }

    if (typeof color !== 'string') {
      return 0xffffff;
    }

    const normalized = color.trim();
    if (!normalized) {
      return 0xffffff;
    }

    if (normalized.startsWith('#')) {
      const hex = normalized.slice(1);
      if (hex.length === 3) {
        const expanded = hex.split('').map((ch) => ch + ch).join('');
        return parseInt(expanded, 16);
      }
      const parsed = parseInt(hex, 16);
      return Number.isFinite(parsed) ? parsed : 0xffffff;
    }
    if (normalized.startsWith('rgba') || normalized.startsWith('rgb')) {
        // Simple extraction for common rgba(r,g,b,a)
        const matches = normalized.match(/\d+/g);
        if (matches && matches.length >= 3) {
            return (parseInt(matches[0]) << 16) + (parseInt(matches[1]) << 8) + parseInt(matches[2]);
        }
    }
    const named: any = { white: 0xffffff, black: 0x000000, red: 0xff0000, green: 0x00ff00, blue: 0x0000ff, yellow: 0xffff00, orange: 0xffaa00 };
    return named[normalized.toLowerCase()] || 0xffffff;
  }

  private mixColor(a: number, b: number, t: number): number {
    const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
    const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
    const rr = Math.round(ar + (br - ar) * t);
    const rg = Math.round(ag + (bg - ag) * t);
    const rb = Math.round(ab + (bb - ab) * t);
    return (rr << 16) | (rg << 8) | rb;
  }
}
