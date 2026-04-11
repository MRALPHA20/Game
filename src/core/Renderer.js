// ── Shadow-Style 2D Renderer ────────────────────────────────────
// Handles all canvas drawing: backgrounds, shadow fighters, effects, UI

export default class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.W = 0;
    this.H = 0;
    this.scale = 1;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.W = window.innerWidth;
    this.H = window.innerHeight;
    this.canvas.width = this.W * dpr;
    this.canvas.height = this.H * dpr;
    this.canvas.style.width = this.W + 'px';
    this.canvas.style.height = this.H + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Ground line is 75% down the screen
    this.groundY = this.H * 0.78;
    // Scale factor for consistent sizing across resolutions
    this.scale = Math.min(this.W / 800, this.H / 500);
  }

  clear() {
    this.ctx.clearRect(0, 0, this.W, this.H);
  }

  // ── Background Scenes ──

  drawFightBackground(type = 'dojo', time = 0) {
    const ctx = this.ctx;
    const W = this.W, H = this.H, gY = this.groundY;

    switch (type) {
      case 'dojo':
        this._drawDojoBackground(ctx, W, H, gY, time);
        break;
      case 'forest':
        this._drawForestBackground(ctx, W, H, gY, time);
        break;
      case 'temple':
        this._drawTempleBackground(ctx, W, H, gY, time);
        break;
      case 'volcano':
        this._drawVolcanoBackground(ctx, W, H, gY, time);
        break;
      case 'throne':
        this._drawThroneBackground(ctx, W, H, gY, time);
        break;
      default:
        this._drawDojoBackground(ctx, W, H, gY, time);
    }
  }

  _drawDojoBackground(ctx, W, H, gY, time) {
    // Warm gradient sky
    const skyGrad = ctx.createLinearGradient(0, 0, 0, gY);
    skyGrad.addColorStop(0, '#2a1510');
    skyGrad.addColorStop(0.4, '#5c2a15');
    skyGrad.addColorStop(0.7, '#d4722a');
    skyGrad.addColorStop(1, '#e8a045');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, gY);

    // Sun
    const sunX = W * 0.75, sunY = gY * 0.3;
    const sunGrad = ctx.createRadialGradient(sunX, sunY, 5, sunX, sunY, 80 * this.scale);
    sunGrad.addColorStop(0, 'rgba(255,220,150,0.9)');
    sunGrad.addColorStop(0.5, 'rgba(255,180,80,0.3)');
    sunGrad.addColorStop(1, 'rgba(255,100,30,0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, W, gY);

    // Distant mountains
    ctx.fillStyle = '#1a0d08';
    ctx.beginPath();
    ctx.moveTo(0, gY);
    for (let x = 0; x <= W; x += 30) {
      const h = Math.sin(x * 0.005) * 40 + Math.sin(x * 0.012 + 2) * 25 + 60;
      ctx.lineTo(x, gY - h * this.scale);
    }
    ctx.lineTo(W, gY);
    ctx.fill();

    // Dojo silhouette
    const dojoW = 300 * this.scale;
    const dojoH = 120 * this.scale;
    const dojoX = W * 0.5 - dojoW / 2;
    ctx.fillStyle = '#0d0604';
    // Roof
    ctx.beginPath();
    ctx.moveTo(dojoX - 30 * this.scale, gY - dojoH * 0.6);
    ctx.lineTo(dojoX + dojoW / 2, gY - dojoH);
    ctx.lineTo(dojoX + dojoW + 30 * this.scale, gY - dojoH * 0.6);
    ctx.fill();
    // Body
    ctx.fillRect(dojoX, gY - dojoH * 0.6, dojoW, dojoH * 0.6);

    // Pillars
    ctx.fillStyle = '#1a0e08';
    for (let i = 0; i < 5; i++) {
      const px = dojoX + (dojoW / 4) * i;
      ctx.fillRect(px - 4 * this.scale, gY - dojoH * 0.6, 8 * this.scale, dojoH * 0.6);
    }

    // Ground
    const groundGrad = ctx.createLinearGradient(0, gY, 0, H);
    groundGrad.addColorStop(0, '#3d2010');
    groundGrad.addColorStop(0.3, '#2a1508');
    groundGrad.addColorStop(1, '#100800');
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, gY, W, H - gY);

    // Ground line highlight
    ctx.strokeStyle = 'rgba(255,180,80,0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, gY);
    ctx.lineTo(W, gY);
    ctx.stroke();

    // Floating particles (dust/embers)
    ctx.fillStyle = 'rgba(255,200,100,0.4)';
    for (let i = 0; i < 15; i++) {
      const px = ((time * 0.02 * (i + 1) * 0.3) + i * 137) % W;
      const py = gY * (0.3 + Math.sin(time * 0.001 + i) * 0.2);
      const sz = 1 + Math.sin(time * 0.003 + i * 2) * 0.5;
      ctx.beginPath();
      ctx.arc(px, py, sz, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawForestBackground(ctx, W, H, gY, time) {
    // Cool green gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, gY);
    skyGrad.addColorStop(0, '#0a1a10');
    skyGrad.addColorStop(0.5, '#1a3320');
    skyGrad.addColorStop(1, '#2a5530');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, gY);

    // Moon
    ctx.fillStyle = 'rgba(200,220,255,0.15)';
    ctx.beginPath();
    ctx.arc(W * 0.2, gY * 0.25, 40 * this.scale, 0, Math.PI * 2);
    ctx.fill();

    // Trees (back layer)
    ctx.fillStyle = '#050d08';
    for (let i = 0; i < 12; i++) {
      const tx = (i / 12) * W + Math.sin(i * 3) * 30;
      const th = (80 + Math.sin(i * 2.5) * 30) * this.scale;
      const tw = (15 + Math.sin(i * 1.7) * 5) * this.scale;
      // Trunk
      ctx.fillRect(tx - tw * 0.15, gY - th, tw * 0.3, th);
      // Canopy
      ctx.beginPath();
      ctx.moveTo(tx - tw, gY - th * 0.5);
      ctx.lineTo(tx, gY - th - 20 * this.scale);
      ctx.lineTo(tx + tw, gY - th * 0.5);
      ctx.fill();
    }

    // Ground
    const groundGrad = ctx.createLinearGradient(0, gY, 0, H);
    groundGrad.addColorStop(0, '#1a2a15');
    groundGrad.addColorStop(1, '#080d05');
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, gY, W, H - gY);

    ctx.strokeStyle = 'rgba(100,200,80,0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, gY);
    ctx.lineTo(W, gY);
    ctx.stroke();

    // Fireflies
    for (let i = 0; i < 20; i++) {
      const fx = ((time * 0.015 * (i * 0.5 + 0.5)) + i * 97) % W;
      const fy = gY * (0.2 + Math.sin(time * 0.002 + i * 1.3) * 0.3);
      const fa = 0.3 + Math.sin(time * 0.005 + i * 2.7) * 0.3;
      ctx.fillStyle = `rgba(150,255,100,${fa})`;
      ctx.beginPath();
      ctx.arc(fx, fy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawTempleBackground(ctx, W, H, gY, time) {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, gY);
    skyGrad.addColorStop(0, '#0a0520');
    skyGrad.addColorStop(0.5, '#1a1040');
    skyGrad.addColorStop(1, '#3a2060');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, gY);

    // Temple pillars
    ctx.fillStyle = '#0a0515';
    for (let i = 0; i < 6; i++) {
      const px = (W / 5) * i;
      const ph = (100 + i * 10) * this.scale;
      ctx.fillRect(px - 10 * this.scale, gY - ph, 20 * this.scale, ph);
      // Pillar top
      ctx.fillRect(px - 15 * this.scale, gY - ph, 30 * this.scale, 8 * this.scale);
    }

    // Mystical glow
    const glowGrad = ctx.createRadialGradient(W / 2, gY * 0.4, 0, W / 2, gY * 0.4, 150 * this.scale);
    glowGrad.addColorStop(0, 'rgba(150,80,255,0.15)');
    glowGrad.addColorStop(1, 'rgba(150,80,255,0)');
    ctx.fillStyle = glowGrad;
    ctx.fillRect(0, 0, W, gY);

    // Ground
    const groundGrad = ctx.createLinearGradient(0, gY, 0, H);
    groundGrad.addColorStop(0, '#1a1030');
    groundGrad.addColorStop(1, '#080510');
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, gY, W, H - gY);

    ctx.strokeStyle = 'rgba(150,80,255,0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, gY);
    ctx.lineTo(W, gY);
    ctx.stroke();
  }

  _drawVolcanoBackground(ctx, W, H, gY, time) {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, gY);
    skyGrad.addColorStop(0, '#1a0500');
    skyGrad.addColorStop(0.5, '#3a0a00');
    skyGrad.addColorStop(1, '#802000');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, gY);

    // Volcano
    ctx.fillStyle = '#0d0200';
    ctx.beginPath();
    ctx.moveTo(W * 0.3, gY);
    ctx.lineTo(W * 0.45, gY - 120 * this.scale);
    ctx.lineTo(W * 0.48, gY - 115 * this.scale);
    ctx.lineTo(W * 0.52, gY - 115 * this.scale);
    ctx.lineTo(W * 0.55, gY - 120 * this.scale);
    ctx.lineTo(W * 0.7, gY);
    ctx.fill();

    // Lava glow
    const lavaGrad = ctx.createRadialGradient(W * 0.5, gY - 110 * this.scale, 5, W * 0.5, gY - 100 * this.scale, 60 * this.scale);
    lavaGrad.addColorStop(0, 'rgba(255,100,0,0.4)');
    lavaGrad.addColorStop(1, 'rgba(255,50,0,0)');
    ctx.fillStyle = lavaGrad;
    ctx.fillRect(0, 0, W, gY);

    // Embers
    for (let i = 0; i < 25; i++) {
      const ex = W * 0.4 + ((time * 0.03 + i * 43) % (W * 0.2));
      const ey = gY - 120 * this.scale - ((time * 0.05 + i * 31) % (gY * 0.5));
      const ea = Math.max(0, 0.6 - (ey / (gY * 0.5)) * 0.6);
      ctx.fillStyle = `rgba(255,${100 + i * 5},0,${ea})`;
      ctx.beginPath();
      ctx.arc(ex, ey, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    const groundGrad = ctx.createLinearGradient(0, gY, 0, H);
    groundGrad.addColorStop(0, '#3a1000');
    groundGrad.addColorStop(1, '#150500');
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, gY, W, H - gY);

    ctx.strokeStyle = 'rgba(255,100,0,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, gY);
    ctx.lineTo(W, gY);
    ctx.stroke();
  }

  _drawThroneBackground(ctx, W, H, gY, time) {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, gY);
    skyGrad.addColorStop(0, '#0a0008');
    skyGrad.addColorStop(0.5, '#200018');
    skyGrad.addColorStop(1, '#400020');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, gY);

    // Throne
    const throneX = W * 0.5;
    ctx.fillStyle = '#0d0008';
    ctx.fillRect(throneX - 50 * this.scale, gY - 140 * this.scale, 100 * this.scale, 140 * this.scale);
    // Back
    ctx.fillRect(throneX - 40 * this.scale, gY - 180 * this.scale, 80 * this.scale, 50 * this.scale);
    // Ornaments
    ctx.fillStyle = 'rgba(255,0,50,0.3)';
    ctx.beginPath();
    ctx.arc(throneX, gY - 170 * this.scale, 10 * this.scale, 0, Math.PI * 2);
    ctx.fill();

    const groundGrad = ctx.createLinearGradient(0, gY, 0, H);
    groundGrad.addColorStop(0, '#200010');
    groundGrad.addColorStop(1, '#0a0005');
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, gY, W, H - gY);

    ctx.strokeStyle = 'rgba(255,0,80,0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, gY);
    ctx.lineTo(W, gY);
    ctx.stroke();
  }

  // ── Shadow Fighter Drawing ──

  drawSkeleton(skeleton, x, y, facing, color = '#000', weaponGlow = null, scale = 1) {
    const ctx = this.ctx;
    const s = this.scale * scale;
    const dir = facing; // 1 = right, -1 = left

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);

    const joints = skeleton.getWorldPositions(s);

    // Draw shadow body
    this._drawShadowBody(ctx, joints, s, color);

    // Draw weapon
    if (skeleton.weapon) {
      this._drawWeapon(ctx, joints, skeleton.weapon, s, weaponGlow);
    }

    // Draw eyes
    this._drawEyes(ctx, joints, s, weaponGlow || '#ff4400');

    ctx.restore();
  }

  _drawShadowBody(ctx, j, s, color) {
    // Body fill color (silhouette)
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Torso (filled shape)
    ctx.beginPath();
    ctx.moveTo(j.shoulderL.x - 4 * s, j.shoulderL.y);
    ctx.lineTo(j.shoulderR.x + 4 * s, j.shoulderR.y);
    ctx.lineTo(j.hipR.x + 3 * s, j.hipR.y);
    ctx.lineTo(j.hipL.x - 3 * s, j.hipL.y);
    ctx.closePath();
    ctx.fill();

    // Head
    const headR = 10 * s;
    ctx.beginPath();
    ctx.arc(j.head.x, j.head.y, headR, 0, Math.PI * 2);
    ctx.fill();

    // Neck
    ctx.lineWidth = 5 * s;
    this._drawLimb(ctx, j.head.x, j.head.y + headR * 0.7, j.neck.x, j.neck.y);

    // Arms
    ctx.lineWidth = 6 * s;
    this._drawLimb(ctx, j.shoulderL.x, j.shoulderL.y, j.elbowL.x, j.elbowL.y);
    this._drawLimb(ctx, j.elbowL.x, j.elbowL.y, j.handL.x, j.handL.y);
    this._drawLimb(ctx, j.shoulderR.x, j.shoulderR.y, j.elbowR.x, j.elbowR.y);
    this._drawLimb(ctx, j.elbowR.x, j.elbowR.y, j.handR.x, j.handR.y);

    // Legs
    ctx.lineWidth = 7 * s;
    this._drawLimb(ctx, j.hipL.x, j.hipL.y, j.kneeL.x, j.kneeL.y);
    this._drawLimb(ctx, j.kneeL.x, j.kneeL.y, j.footL.x, j.footL.y);
    this._drawLimb(ctx, j.hipR.x, j.hipR.y, j.kneeR.x, j.kneeR.y);
    this._drawLimb(ctx, j.kneeR.x, j.kneeR.y, j.footR.x, j.footR.y);

    // Feet
    ctx.lineWidth = 5 * s;
    this._drawLimb(ctx, j.footL.x, j.footL.y, j.footL.x + 6 * s, j.footL.y);
    this._drawLimb(ctx, j.footR.x, j.footR.y, j.footR.x + 6 * s, j.footR.y);
  }

  _drawLimb(ctx, x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  _drawWeapon(ctx, joints, weapon, s, glowColor) {
    const hand = joints.handR;
    const elbow = joints.elbowR;

    // Weapon direction from forearm
    const ang = Math.atan2(hand.y - elbow.y, hand.x - elbow.x);
    const len = weapon.length * s;
    const endX = hand.x + Math.cos(ang) * len;
    const endY = hand.y + Math.sin(ang) * len;

    // Glow
    if (glowColor) {
      ctx.save();
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 12 * s;
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 3 * s;
      ctx.globalAlpha = 0.4;
      ctx.beginPath();
      ctx.moveTo(hand.x, hand.y);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.restore();
    }

    // Weapon body
    ctx.strokeStyle = '#111';
    ctx.lineWidth = weapon.width * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hand.x, hand.y);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    // Edge highlight
    ctx.strokeStyle = glowColor || '#444';
    ctx.lineWidth = 1.5 * s;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.moveTo(hand.x, hand.y);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  _drawEyes(ctx, joints, s, color) {
    const hx = joints.head.x;
    const hy = joints.head.y;
    const eyeOff = 3.5 * s;
    const eyeSize = 1.8 * s;

    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 8 * s;
    ctx.fillStyle = color;
    // Left eye
    ctx.beginPath();
    ctx.arc(hx - eyeOff * 0.3, hy - eyeOff * 0.15, eyeSize, 0, Math.PI * 2);
    ctx.fill();
    // Right eye
    ctx.beginPath();
    ctx.arc(hx + eyeOff * 0.7, hy - eyeOff * 0.15, eyeSize, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ── Hit Effects ──

  drawHitSpark(x, y, size, color, time) {
    const ctx = this.ctx;
    const s = this.scale;
    const progress = time; // 0 to 1

    ctx.save();
    ctx.globalAlpha = 1 - progress;

    // Burst lines
    const rays = 8;
    for (let i = 0; i < rays; i++) {
      const ang = (Math.PI * 2 / rays) * i + progress * 0.5;
      const len = size * s * (0.5 + progress * 1.5);
      ctx.strokeStyle = color;
      ctx.lineWidth = (3 - progress * 2) * s;
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(ang) * size * 0.3 * s, y + Math.sin(ang) * size * 0.3 * s);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }

    // Center flash
    const grad = ctx.createRadialGradient(x, y, 0, x, y, size * s * (1 - progress * 0.5));
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, size * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawSlashTrail(points, color, alpha) {
    if (points.length < 2) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3 * this.scale;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // ── UI Drawing ──

  drawRect(x, y, w, h, color, alpha = 1) {
    this.ctx.globalAlpha = alpha;
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x, y, w, h);
    this.ctx.globalAlpha = 1;
  }

  drawRoundRect(x, y, w, h, r, fill, stroke = null, alpha = 1) {
    const ctx = this.ctx;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
    ctx.globalAlpha = 1;
  }

  drawText(text, x, y, opts = {}) {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = `${opts.style || ''} ${opts.size || 16}px ${opts.font || "'Georgia', serif"}`;
    ctx.fillStyle = opts.color || '#fff';
    ctx.textAlign = opts.align || 'center';
    ctx.textBaseline = opts.baseline || 'middle';
    ctx.globalAlpha = opts.alpha !== undefined ? opts.alpha : 1;
    if (opts.shadow) {
      ctx.shadowColor = opts.shadow;
      ctx.shadowBlur = opts.shadowBlur || 6;
    }
    if (opts.stroke) {
      ctx.strokeStyle = opts.stroke;
      ctx.lineWidth = opts.strokeWidth || 3;
      ctx.strokeText(text, x, y);
    }
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  drawBar(x, y, w, h, pct, fgColor, bgColor = 'rgba(0,0,0,0.5)', borderColor = null) {
    const ctx = this.ctx;
    // Background
    ctx.fillStyle = bgColor;
    ctx.fillRect(x, y, w, h);
    // Fill
    ctx.fillStyle = fgColor;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(1, pct)), h);
    // Border
    if (borderColor) {
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, w, h);
    }
  }

  // ── Enhanced Visual Effects ──

  drawSpeedLines(x, y, direction, intensity) {
    const ctx = this.ctx;
    const s = this.scale;
    const lineCount = 5 + Math.floor(intensity * 3); // 5-8 lines

    ctx.save();
    for (let i = 0; i < lineCount; i++) {
      const offsetY = (i - lineCount / 2) * 8 * s;
      const len = (30 + Math.random() * 40) * s * intensity;
      const alpha = 0.15 + (1 - i / lineCount) * 0.25;

      ctx.strokeStyle = `rgba(200,220,255,${alpha})`;
      ctx.lineWidth = (1.5 - i * 0.1) * s;
      ctx.beginPath();
      ctx.moveTo(x, y + offsetY);
      ctx.lineTo(x - direction * len, y + offsetY + (Math.random() - 0.5) * 4 * s);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawImpactWave(x, y, radius, progress, color = '#ffffff') {
    const ctx = this.ctx;
    const s = this.scale;
    const currentRadius = radius * s * progress;
    const alpha = 1 - progress;

    ctx.save();
    ctx.globalAlpha = alpha * 0.8;
    ctx.strokeStyle = color;
    ctx.lineWidth = (4 - progress * 3) * s;
    ctx.shadowColor = '#ffff88';
    ctx.shadowBlur = 15 * (1 - progress);
    ctx.beginPath();
    ctx.arc(x, y, currentRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Inner brighter ring
    ctx.globalAlpha = alpha * 0.4;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = (2 - progress * 1.5) * s;
    ctx.beginPath();
    ctx.arc(x, y, currentRadius * 0.7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawComboText(x, y, combo, time) {
    const ctx = this.ctx;
    // Color based on combo count
    let color, glowColor;
    if (combo <= 2) { color = '#ffffff'; glowColor = '#aaaaaa'; }
    else if (combo <= 4) { color = '#ffdd44'; glowColor = '#ffaa00'; }
    else if (combo <= 6) { color = '#ff8822'; glowColor = '#ff4400'; }
    else { color = '#ff2222'; glowColor = '#ff0000'; }

    // Bounce animation
    const bounce = Math.sin(time * 0.008) * 4 * Math.min(1, combo / 5);
    // Scale based on combo
    const size = Math.min(32, 18 + combo * 2.5);

    ctx.save();
    if (combo >= 7) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 20;
    }
    ctx.font = `bold ${size}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.globalAlpha = Math.min(1, time * 0.005);

    // Stroke for readability
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3;
    ctx.strokeText(`${combo} HIT COMBO!`, x, y + bounce);
    ctx.fillText(`${combo} HIT COMBO!`, x, y + bounce);
    ctx.restore();
  }

  drawShadowTrail(positions, color, alpha) {
    if (!positions || positions.length < 2) return;
    const ctx = this.ctx;
    ctx.save();
    for (let i = 0; i < positions.length; i++) {
      const pos = positions[i];
      const a = alpha * (i / positions.length) * 0.5;
      const size = 10 * this.scale * (i / positions.length);

      ctx.globalAlpha = a;
      ctx.fillStyle = color;
      // Ghost silhouette (simple ellipse)
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y, size * 1.2, size * 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawEnergyAura(x, y, radius, color, intensity, time = 0) {
    const ctx = this.ctx;
    const s = this.scale;
    const r = radius * s;

    ctx.save();
    // Pulsing glow
    const pulse = 0.7 + Math.sin(time * 0.005) * 0.3;
    const grad = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * pulse);
    grad.addColorStop(0, color.replace(')', `,${0.15 * intensity})`).replace('rgb', 'rgba'));
    grad.addColorStop(0.6, color.replace(')', `,${0.08 * intensity})`).replace('rgb', 'rgba'));
    grad.addColorStop(1, 'rgba(0,0,0,0)');

    // Fallback for hex colors
    ctx.globalAlpha = 0.6 * intensity;
    ctx.shadowColor = color;
    ctx.shadowBlur = 20 * intensity;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Orbiting particles
    const particleCount = Math.floor(4 + intensity * 4);
    for (let i = 0; i < particleCount; i++) {
      const angle = (Math.PI * 2 / particleCount) * i + time * 0.003;
      const orbitR = r * (0.6 + Math.sin(time * 0.004 + i * 1.5) * 0.2);
      const px = x + Math.cos(angle) * orbitR;
      const py = y + Math.sin(angle) * orbitR * 0.6; // Flatten orbit vertically
      const pSize = (1.5 + Math.sin(time * 0.006 + i) * 0.8) * s;

      ctx.globalAlpha = 0.5 + Math.sin(time * 0.005 + i * 2) * 0.3;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(px, py, pSize, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawDamageFlash(ctx, W, H, intensity, isPlayer) {
    if (intensity <= 0.01) return;
    ctx.save();
    const alpha = Math.min(0.5, intensity);

    if (isPlayer) {
      // Red flash on screen edges
      // Left edge
      const gradL = ctx.createLinearGradient(0, 0, W * 0.15, 0);
      gradL.addColorStop(0, `rgba(255,0,0,${alpha})`);
      gradL.addColorStop(1, 'rgba(255,0,0,0)');
      ctx.fillStyle = gradL;
      ctx.fillRect(0, 0, W * 0.15, H);

      // Right edge
      const gradR = ctx.createLinearGradient(W, 0, W * 0.85, 0);
      gradR.addColorStop(0, `rgba(255,0,0,${alpha})`);
      gradR.addColorStop(1, 'rgba(255,0,0,0)');
      ctx.fillStyle = gradR;
      ctx.fillRect(W * 0.85, 0, W * 0.15, H);

      // Top edge
      const gradT = ctx.createLinearGradient(0, 0, 0, H * 0.1);
      gradT.addColorStop(0, `rgba(255,0,0,${alpha * 0.5})`);
      gradT.addColorStop(1, 'rgba(255,0,0,0)');
      ctx.fillStyle = gradT;
      ctx.fillRect(0, 0, W, H * 0.1);

      // Bottom edge
      const gradB = ctx.createLinearGradient(0, H, 0, H * 0.9);
      gradB.addColorStop(0, `rgba(255,0,0,${alpha * 0.5})`);
      gradB.addColorStop(1, 'rgba(255,0,0,0)');
      ctx.fillStyle = gradB;
      ctx.fillRect(0, H * 0.9, W, H * 0.1);
    }
    ctx.restore();
  }

  // ── Utility ──

  drawScreenFlash(color, alpha) {
    if (alpha <= 0) return;
    this.ctx.globalAlpha = alpha;
    this.ctx.fillStyle = color;
    this.ctx.fillRect(0, 0, this.W, this.H);
    this.ctx.globalAlpha = 1;
  }

  drawVignette() {
    const ctx = this.ctx;
    const W = this.W, H = this.H;
    const grad = ctx.createRadialGradient(W / 2, H / 2, W * 0.25, W / 2, H / 2, W * 0.75);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }
}
