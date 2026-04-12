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

  drawSkeleton(skeleton, x, y, facing, color = '#000', weaponGlow = null, scale = 1, features = {}) {
    const ctx = this.ctx;
    const s = this.scale * scale;
    const dir = facing;
    const time = Date.now();
    // Accent color — used for all visible outlines/edges on features
    const accent = features.markings || features.auraColor || weaponGlow || '#ff4400';
    // Body fill — use accent color at visible intensity so characters have REAL COLOR
    const bodyFill = this._tintColor(accent, 0.55); // 55% of accent = clearly colored, not black

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);

    const joints = skeleton.getWorldPositions(s);

    // 1. Aura behind everything (increased intensity)
    if (features.auraColor) {
      this._drawAura(ctx, joints.neck.x, joints.neck.y, 60 * s, features.auraColor, (features.auraIntensity || 0.3) * 1.5, time);
    }

    // 2. Extras behind body (cape, wings) — drawn with colored edges
    if (features.extras?.length > 0) {
      this._drawExtras(ctx, joints, s, features, time, 'behind', accent);
    }

    // 3. Body outline glow (colored edge around silhouette)
    this._drawBodyOutline(ctx, joints, s, accent, features.bodyType || 'normal');

    // 4. Colored body fill (tinted, not pure black)
    this._drawShadowBody(ctx, joints, s, bodyFill, features.bodyType || 'normal');

    // 5. Body features with colored edges (armor, robes)
    if (features.bodyType && features.bodyType !== 'normal') {
      this._drawBodyFeatures(ctx, joints, s, features, accent);
    }

    // 6. Extras in front — colored edges
    if (features.extras?.length > 0) {
      this._drawExtras(ctx, joints, s, features, time, 'front', accent);
    }

    // 7. Markings — glowing lines
    if (features.markings) {
      this._drawMarkings(ctx, joints, s, features.markings);
    }

    // 8. Weapon
    if (skeleton.weapon) {
      this._drawWeaponShape(ctx, joints, skeleton.weapon, s, weaponGlow, features.weaponShape || 'sword');
    } else if (features.weaponShape === 'gauntlets' || features.weaponShape === 'claws') {
      // Weaponless characters with gauntlets/claws still get drawn
      this._drawWeaponShape(ctx, joints, { length: 15, width: 3 }, s, weaponGlow || accent, features.weaponShape);
    }

    // 9. Head features — drawn with colored accent outlines
    if (features.headType && features.headType !== 'normal') {
      this._drawHeadFeatures(ctx, joints, s, features, accent);
    }

    // 10. Eyes
    this._drawEyes(ctx, joints, s, weaponGlow || accent, features);

    ctx.restore();
  }

  // ── Body outline glow — colored edge around the entire silhouette ──
  _drawBodyOutline(ctx, j, s, accent, bodyType) {
    const shoulderMult = bodyType === 'bulky' ? 1.5 : bodyType === 'slim' ? 0.7 : bodyType === 'armored' ? 1.3 : 1;
    const lw = bodyType === 'bulky' ? 3.5 : bodyType === 'slim' ? 2 : 2.5;

    ctx.save();
    ctx.strokeStyle = accent;
    ctx.lineWidth = lw * s;
    ctx.globalAlpha = 0.6;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 8 * s;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Head outline
    const headR = 10 * s;
    ctx.beginPath();
    ctx.arc(j.head.x, j.head.y, headR + 1, 0, Math.PI * 2);
    ctx.stroke();

    // Torso outline
    ctx.beginPath();
    ctx.moveTo(j.shoulderL.x - 4 * s * shoulderMult, j.shoulderL.y);
    ctx.lineTo(j.shoulderR.x + 4 * s * shoulderMult, j.shoulderR.y);
    ctx.lineTo(j.hipR.x + 3 * s, j.hipR.y);
    ctx.lineTo(j.hipL.x - 3 * s, j.hipL.y);
    ctx.closePath();
    ctx.stroke();

    // Limbs outline
    const limbs = [
      [j.shoulderL, j.elbowL], [j.elbowL, j.handL],
      [j.shoulderR, j.elbowR], [j.elbowR, j.handR],
      [j.hipL, j.kneeL], [j.kneeL, j.footL],
      [j.hipR, j.kneeR], [j.kneeR, j.footR],
    ];
    limbs.forEach(([a, b]) => {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    });

    ctx.restore();
  }

  _drawShadowBody(ctx, j, s, color, bodyType = 'normal') {
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Body type multipliers
    let shoulderMult = 1.0;
    let limbMult = 1.0;
    if (bodyType === 'bulky') { shoulderMult = 1.5; limbMult = 1.5; }
    else if (bodyType === 'slim') { shoulderMult = 0.7; limbMult = 0.7; }
    else if (bodyType === 'armored') { shoulderMult = 1.3; limbMult = 1.2; }
    else if (bodyType === 'robed') { shoulderMult = 1.1; limbMult = 0.9; }

    // Torso (filled shape)
    ctx.beginPath();
    ctx.moveTo(j.shoulderL.x - 4 * s * shoulderMult, j.shoulderL.y);
    ctx.lineTo(j.shoulderR.x + 4 * s * shoulderMult, j.shoulderR.y);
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
    ctx.lineWidth = 5 * s * limbMult;
    this._drawLimb(ctx, j.head.x, j.head.y + headR * 0.7, j.neck.x, j.neck.y);

    // Arms
    ctx.lineWidth = 6 * s * limbMult;
    this._drawLimb(ctx, j.shoulderL.x, j.shoulderL.y, j.elbowL.x, j.elbowL.y);
    this._drawLimb(ctx, j.elbowL.x, j.elbowL.y, j.handL.x, j.handL.y);
    this._drawLimb(ctx, j.shoulderR.x, j.shoulderR.y, j.elbowR.x, j.elbowR.y);
    this._drawLimb(ctx, j.elbowR.x, j.elbowR.y, j.handR.x, j.handR.y);

    // Legs
    ctx.lineWidth = 7 * s * limbMult;
    this._drawLimb(ctx, j.hipL.x, j.hipL.y, j.kneeL.x, j.kneeL.y);
    this._drawLimb(ctx, j.kneeL.x, j.kneeL.y, j.footL.x, j.footL.y);
    this._drawLimb(ctx, j.hipR.x, j.hipR.y, j.kneeR.x, j.kneeR.y);
    this._drawLimb(ctx, j.kneeR.x, j.kneeR.y, j.footR.x, j.footR.y);

    // Feet
    ctx.lineWidth = 5 * s * limbMult;
    this._drawLimb(ctx, j.footL.x, j.footL.y, j.footL.x + 6 * s, j.footL.y);
    this._drawLimb(ctx, j.footR.x, j.footR.y, j.footR.x + 6 * s, j.footR.y);
  }

  _drawLimb(ctx, x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // ── Head Features ──

  _drawHeadFeatures(ctx, joints, s, features, accent = '#888') {
    ctx.save();
    const hx = joints.head.x;
    const hy = joints.head.y;
    const headR = 10 * s;
    // All head features use accent color for visible edges
    ctx.shadowColor = accent;
    ctx.shadowBlur = 6 * s;

    switch (features.headType) {
      case 'helmet': {
        ctx.fillStyle = '#0a0a15';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.5 * s;
        // Rounded helmet shape
        ctx.beginPath();
        ctx.moveTo(hx - headR * 1.15, hy + headR * 0.3);
        ctx.quadraticCurveTo(hx - headR * 1.2, hy - headR * 0.6, hx, hy - headR * 1.25);
        ctx.quadraticCurveTo(hx + headR * 1.2, hy - headR * 0.6, hx + headR * 1.15, hy + headR * 0.3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Visor slit
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2 * s;
        ctx.beginPath();
        ctx.moveTo(hx - headR * 0.7, hy - headR * 0.1);
        ctx.lineTo(hx + headR * 0.7, hy - headR * 0.1);
        ctx.stroke();
        break;
      }
      case 'crown': {
        ctx.fillStyle = '#8B7500';
        ctx.strokeStyle = '#FFD700';
        ctx.lineWidth = 1.5 * s;
        const points = 5;
        const crownBase = hy - headR * 0.7;
        const crownTop = hy - headR * 1.6;
        ctx.beginPath();
        ctx.moveTo(hx - headR * 0.8, crownBase);
        for (let i = 0; i < points; i++) {
          const px = hx - headR * 0.7 + (headR * 1.4 / (points - 1)) * i;
          ctx.lineTo(px, i % 2 === 0 ? crownTop : crownBase + (crownTop - crownBase) * 0.4);
        }
        ctx.lineTo(hx + headR * 0.8, crownBase);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'horns': {
        ctx.strokeStyle = accent;
        ctx.lineWidth = 3 * s;
        ctx.lineCap = 'round';
        ctx.shadowColor = accent;
        ctx.shadowBlur = 4 * s;
        // Left horn
        ctx.beginPath();
        ctx.moveTo(hx - headR * 0.7, hy - headR * 0.5);
        ctx.quadraticCurveTo(hx - headR * 1.8, hy - headR * 1.2, hx - headR * 1.4, hy - headR * 2.0);
        ctx.stroke();
        // Right horn
        ctx.beginPath();
        ctx.moveTo(hx + headR * 0.7, hy - headR * 0.5);
        ctx.quadraticCurveTo(hx + headR * 1.8, hy - headR * 1.2, hx + headR * 1.4, hy - headR * 2.0);
        ctx.stroke();
        break;
      }
      case 'hood': {
        ctx.fillStyle = '#0a0a12';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1 * s;
        ctx.beginPath();
        ctx.moveTo(hx - headR * 1.3, hy + headR * 0.5);
        ctx.quadraticCurveTo(hx - headR * 1.1, hy - headR * 0.8, hx, hy - headR * 1.6);
        ctx.quadraticCurveTo(hx + headR * 1.1, hy - headR * 0.8, hx + headR * 1.3, hy + headR * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'mask': {
        ctx.fillStyle = '#1a1a2e';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.5 * s;
        // Angular mask covering lower face
        ctx.beginPath();
        ctx.moveTo(hx - headR * 0.9, hy);
        ctx.lineTo(hx - headR * 0.7, hy + headR * 0.8);
        ctx.lineTo(hx, hy + headR * 0.6);
        ctx.lineTo(hx + headR * 0.7, hy + headR * 0.8);
        ctx.lineTo(hx + headR * 0.9, hy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'spiky': {
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.5 * s;
        ctx.lineCap = 'round';
        ctx.shadowColor = accent;
        ctx.shadowBlur = 3 * s;
        const spikes = 7;
        for (let i = 0; i < spikes; i++) {
          const ang = -Math.PI * 0.15 + (Math.PI * 0.3 + Math.PI) * (i / (spikes - 1)) - Math.PI * 0.5;
          const innerR = headR * 0.9;
          const outerR = headR * 1.5;
          ctx.beginPath();
          ctx.moveTo(hx + Math.cos(ang) * innerR, hy + Math.sin(ang) * innerR);
          ctx.lineTo(hx + Math.cos(ang) * outerR, hy + Math.sin(ang) * outerR);
          ctx.stroke();
        }
        break;
      }
      case 'mohawk': {
        ctx.fillStyle = accent;
        ctx.shadowColor = accent;
        ctx.shadowBlur = 6 * s;
        ctx.beginPath();
        ctx.moveTo(hx - headR * 0.15, hy - headR * 0.6);
        ctx.lineTo(hx, hy - headR * 2.2);
        ctx.lineTo(hx + headR * 0.15, hy - headR * 0.6);
        // Wider base
        ctx.quadraticCurveTo(hx + headR * 0.3, hy - headR * 1.3, hx + headR * 0.25, hy - headR * 0.5);
        ctx.lineTo(hx - headR * 0.25, hy - headR * 0.5);
        ctx.quadraticCurveTo(hx - headR * 0.3, hy - headR * 1.3, hx - headR * 0.15, hy - headR * 0.6);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'samurai': {
        ctx.fillStyle = '#1a1a2e';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.5 * s;
        // Wide crescent/menpo helmet
        ctx.beginPath();
        ctx.moveTo(hx - headR * 1.8, hy - headR * 0.6);
        ctx.quadraticCurveTo(hx - headR * 1.0, hy - headR * 1.8, hx, hy - headR * 1.4);
        ctx.quadraticCurveTo(hx + headR * 1.0, hy - headR * 1.8, hx + headR * 1.8, hy - headR * 0.6);
        ctx.quadraticCurveTo(hx + headR * 1.2, hy - headR * 0.3, hx + headR * 1.0, hy + headR * 0.2);
        ctx.lineTo(hx - headR * 1.0, hy + headR * 0.2);
        ctx.quadraticCurveTo(hx - headR * 1.2, hy - headR * 0.3, hx - headR * 1.8, hy - headR * 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Menpo face guard
        ctx.beginPath();
        ctx.moveTo(hx - headR * 0.8, hy + headR * 0.1);
        ctx.lineTo(hx - headR * 0.6, hy + headR * 0.7);
        ctx.lineTo(hx, hy + headR * 0.5);
        ctx.lineTo(hx + headR * 0.6, hy + headR * 0.7);
        ctx.lineTo(hx + headR * 0.8, hy + headR * 0.1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
    }
    ctx.restore();
  }

  // ── Body Features ──

  _drawBodyFeatures(ctx, joints, s, features, accent = '#888') {
    ctx.save();
    const j = joints;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 4 * s;

    switch (features.bodyType) {
      case 'armored': {
        // Chest plate
        ctx.fillStyle = '#0a0a15';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.5 * s;
        const chestL = j.shoulderL.x - 6 * s;
        const chestR = j.shoulderR.x + 6 * s;
        const chestT = j.neck.y + 2 * s;
        const chestB = (j.hipL.y + j.hipR.y) / 2;
        ctx.beginPath();
        ctx.moveTo(chestL, chestT);
        ctx.lineTo(chestR, chestT);
        ctx.lineTo(chestR + 2 * s, chestB);
        ctx.lineTo(chestL - 2 * s, chestB);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Center line
        ctx.beginPath();
        ctx.moveTo((chestL + chestR) / 2, chestT);
        ctx.lineTo((chestL + chestR) / 2, chestB);
        ctx.stroke();
        // Shoulder pauldrons
        const paulW = 10 * s;
        const paulH = 6 * s;
        ctx.fillStyle = '#1a1a2e';
        // Left pauldron
        ctx.beginPath();
        ctx.ellipse(j.shoulderL.x - 2 * s, j.shoulderL.y - 2 * s, paulW, paulH, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Right pauldron
        ctx.beginPath();
        ctx.ellipse(j.shoulderR.x + 2 * s, j.shoulderR.y - 2 * s, paulW, paulH, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'robed': {
        ctx.fillStyle = '#0c0c18';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1 * s;
        const robeTop = j.neck.y;
        const robeBot = j.footL.y + 2 * s;
        ctx.beginPath();
        ctx.moveTo(j.shoulderL.x - 8 * s, robeTop);
        ctx.lineTo(j.shoulderR.x + 8 * s, robeTop);
        ctx.lineTo(j.shoulderR.x + 16 * s, robeBot);
        ctx.lineTo(j.shoulderL.x - 16 * s, robeBot);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Belt
        const beltY = (j.hipL.y + j.hipR.y) / 2;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2 * s;
        ctx.beginPath();
        ctx.moveTo(j.hipL.x - 8 * s, beltY);
        ctx.lineTo(j.hipR.x + 8 * s, beltY);
        ctx.stroke();
        break;
      }
      // bulky and slim are handled via _drawShadowBody multipliers
    }
    ctx.restore();
  }

  // ── Extras (cape, wings, tail, shield, scarf, shoulder_pads) ──

  _drawExtras(ctx, joints, s, features, time, pass, accent = '#888') {
    const extras = features.extras;
    const j = joints;

    if (pass === 'behind') {
      // Cape
      if (extras.includes('cape')) {
        ctx.save();
        ctx.fillStyle = '#0a0a12';
        ctx.strokeStyle = accent;
        ctx.shadowColor = accent;
        ctx.shadowBlur = 5 * s;
        ctx.lineWidth = 1 * s;
        const capeTop = j.neck.y;
        const capeLen = 55 * s;
        const wave = Math.sin(time * 0.003) * 4 * s;
        const wave2 = Math.sin(time * 0.005 + 1) * 3 * s;
        ctx.beginPath();
        ctx.moveTo(j.shoulderL.x - 3 * s, capeTop);
        ctx.lineTo(j.shoulderR.x + 3 * s, capeTop);
        ctx.quadraticCurveTo(
          j.shoulderR.x + 5 * s + wave2, capeTop + capeLen * 0.5,
          j.shoulderR.x + wave, capeTop + capeLen
        );
        ctx.lineTo(j.shoulderL.x - 2 * s + wave * 0.7, capeTop + capeLen);
        ctx.quadraticCurveTo(
          j.shoulderL.x - 5 * s + wave2, capeTop + capeLen * 0.5,
          j.shoulderL.x - 3 * s, capeTop
        );
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Wings
      if (extras.includes('wings')) {
        ctx.save();
        ctx.strokeStyle = accent;
        ctx.fillStyle = 'rgba(30,30,60,0.8)';
        ctx.lineWidth = 2 * s;
        const wingFlap = Math.sin(time * 0.004) * 5 * s;
        const backX = (j.shoulderL.x + j.shoulderR.x) / 2;
        const backY = j.neck.y + 5 * s;
        // Left wing
        ctx.beginPath();
        ctx.moveTo(backX, backY);
        ctx.lineTo(backX - 30 * s, backY - 20 * s + wingFlap);
        ctx.lineTo(backX - 35 * s, backY - 5 * s + wingFlap * 0.5);
        ctx.lineTo(backX - 25 * s, backY + 10 * s);
        ctx.lineTo(backX - 10 * s, backY + 15 * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Right wing
        ctx.beginPath();
        ctx.moveTo(backX, backY);
        ctx.lineTo(backX + 30 * s, backY - 20 * s + wingFlap);
        ctx.lineTo(backX + 35 * s, backY - 5 * s + wingFlap * 0.5);
        ctx.lineTo(backX + 25 * s, backY + 10 * s);
        ctx.lineTo(backX + 10 * s, backY + 15 * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    if (pass === 'front') {
      // Tail
      if (extras.includes('tail')) {
        ctx.save();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 3 * s;
        ctx.lineCap = 'round';
        ctx.shadowColor = accent;
        ctx.shadowBlur = 4 * s;
        const hipMidX = (j.hipL.x + j.hipR.x) / 2;
        const hipMidY = (j.hipL.y + j.hipR.y) / 2;
        const tailWave = Math.sin(time * 0.004) * 6 * s;
        ctx.beginPath();
        ctx.moveTo(hipMidX, hipMidY);
        ctx.quadraticCurveTo(
          hipMidX - 15 * s, hipMidY + 10 * s + tailWave,
          hipMidX - 25 * s + tailWave * 0.5, hipMidY + 5 * s
        );
        ctx.stroke();
        ctx.restore();
      }

      // Shield
      if (extras.includes('shield')) {
        ctx.save();
        ctx.fillStyle = '#1a1a2e';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2 * s;
        const shX = j.handL.x;
        const shY = j.handL.y;
        const shW = 10 * s;
        const shH = 14 * s;
        ctx.beginPath();
        ctx.moveTo(shX, shY - shH / 2);
        ctx.lineTo(shX + shW / 2, shY - shH * 0.3);
        ctx.lineTo(shX + shW / 2, shY + shH * 0.2);
        ctx.lineTo(shX, shY + shH / 2);
        ctx.lineTo(shX - shW / 2, shY + shH * 0.2);
        ctx.lineTo(shX - shW / 2, shY - shH * 0.3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Scarf
      if (extras.includes('scarf')) {
        ctx.save();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 3 * s;
        ctx.lineCap = 'round';
        ctx.shadowColor = accent;
        ctx.shadowBlur = 5 * s;
        const neckX = j.neck.x;
        const neckY = j.neck.y;
        const scarfWave = Math.sin(time * 0.003) * 5 * s;
        const scarfWave2 = Math.sin(time * 0.005 + 2) * 3 * s;
        ctx.beginPath();
        ctx.moveTo(neckX + 2 * s, neckY);
        ctx.quadraticCurveTo(
          neckX - 10 * s + scarfWave, neckY + 15 * s,
          neckX - 18 * s + scarfWave2, neckY + 30 * s
        );
        ctx.stroke();
        ctx.restore();
      }

      // Shoulder pads
      if (extras.includes('shoulder_pads')) {
        ctx.save();
        ctx.fillStyle = '#1a1a2e';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.5 * s;
        const padW = 8 * s;
        const padH = 5 * s;
        // Left
        ctx.beginPath();
        ctx.ellipse(j.shoulderL.x - 1 * s, j.shoulderL.y - 3 * s, padW, padH, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Right
        ctx.beginPath();
        ctx.ellipse(j.shoulderR.x + 1 * s, j.shoulderR.y - 3 * s, padW, padH, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // ── Weapon Shapes ──

  _drawWeaponShape(ctx, joints, weapon, s, glowColor, shape) {
    const hand = joints.handR;
    const handL = joints.handL;
    const elbow = joints.elbowR;

    const ang = Math.atan2(hand.y - elbow.y, hand.x - elbow.x);
    const len = weapon.length * s;

    // Helper: draw glow on a line
    const _glow = (x1, y1, x2, y2, width) => {
      if (!glowColor) return;
      ctx.save();
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 12 * s;
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = width || 3 * s;
      ctx.globalAlpha = 0.4;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    };

    switch (shape) {
      case 'katana': {
        // Curved blade
        const endX = hand.x + Math.cos(ang) * len;
        const endY = hand.y + Math.sin(ang) * len;
        const curveX = hand.x + Math.cos(ang) * len * 0.5 + Math.cos(ang + Math.PI / 2) * 6 * s;
        const curveY = hand.y + Math.sin(ang) * len * 0.5 + Math.sin(ang + Math.PI / 2) * 6 * s;
        if (glowColor) {
          ctx.save();
          ctx.shadowColor = glowColor;
          ctx.shadowBlur = 12 * s;
          ctx.strokeStyle = glowColor;
          ctx.lineWidth = 3 * s;
          ctx.globalAlpha = 0.4;
          ctx.beginPath();
          ctx.moveTo(hand.x, hand.y);
          ctx.quadraticCurveTo(curveX, curveY, endX, endY);
          ctx.stroke();
          ctx.restore();
        }
        ctx.strokeStyle = '#111';
        ctx.lineWidth = weapon.width * s;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(hand.x, hand.y);
        ctx.quadraticCurveTo(curveX, curveY, endX, endY);
        ctx.stroke();
        ctx.strokeStyle = glowColor || '#444';
        ctx.lineWidth = 1.5 * s;
        ctx.globalAlpha = 0.6;
        ctx.beginPath();
        ctx.moveTo(hand.x, hand.y);
        ctx.quadraticCurveTo(curveX, curveY, endX, endY);
        ctx.stroke();
        ctx.globalAlpha = 1;
        break;
      }
      case 'hammer': {
        const handleLen = len * 0.7;
        const hEndX = hand.x + Math.cos(ang) * handleLen;
        const hEndY = hand.y + Math.sin(ang) * handleLen;
        // Handle
        _glow(hand.x, hand.y, hEndX, hEndY);
        ctx.strokeStyle = '#111';
        ctx.lineWidth = weapon.width * s * 0.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(hand.x, hand.y);
        ctx.lineTo(hEndX, hEndY);
        ctx.stroke();
        // Hammer head (thick rectangle)
        ctx.save();
        ctx.translate(hEndX, hEndY);
        ctx.rotate(ang);
        const hamW = 12 * s;
        const hamH = 8 * s;
        ctx.fillStyle = '#111';
        ctx.fillRect(-hamW * 0.2, -hamH, hamW, hamH * 2);
        if (glowColor) {
          ctx.shadowColor = glowColor;
          ctx.shadowBlur = 8 * s;
          ctx.strokeStyle = glowColor;
          ctx.lineWidth = 1.5 * s;
          ctx.globalAlpha = 0.6;
          ctx.strokeRect(-hamW * 0.2, -hamH, hamW, hamH * 2);
          ctx.globalAlpha = 1;
        }
        ctx.restore();
        break;
      }
      case 'claws': {
        // 3 short parallel lines from hand
        const clawLen = len * 0.5;
        const spread = 0.25;
        for (let i = -1; i <= 1; i++) {
          const a = ang + i * spread;
          const ex = hand.x + Math.cos(a) * clawLen;
          const ey = hand.y + Math.sin(a) * clawLen;
          _glow(hand.x, hand.y, ex, ey, 2 * s);
          ctx.strokeStyle = '#111';
          ctx.lineWidth = 2.5 * s;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(hand.x, hand.y);
          ctx.lineTo(ex, ey);
          ctx.stroke();
          ctx.strokeStyle = glowColor || '#444';
          ctx.lineWidth = 1 * s;
          ctx.globalAlpha = 0.7;
          ctx.beginPath();
          ctx.moveTo(hand.x, hand.y);
          ctx.lineTo(ex, ey);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        break;
      }
      case 'scythe': {
        const endX = hand.x + Math.cos(ang) * len;
        const endY = hand.y + Math.sin(ang) * len;
        // Long handle
        _glow(hand.x, hand.y, endX, endY);
        ctx.strokeStyle = '#111';
        ctx.lineWidth = weapon.width * s * 0.7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(hand.x, hand.y);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        // Curved blade at end
        const bladeAng = ang + Math.PI * 0.6;
        const bladeLen = len * 0.5;
        const bladeEndX = endX + Math.cos(bladeAng) * bladeLen;
        const bladeEndY = endY + Math.sin(bladeAng) * bladeLen;
        const bladeCurveX = endX + Math.cos(ang + Math.PI * 0.3) * bladeLen * 0.7;
        const bladeCurveY = endY + Math.sin(ang + Math.PI * 0.3) * bladeLen * 0.7;
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 3 * s;
        ctx.beginPath();
        ctx.moveTo(endX, endY);
        ctx.quadraticCurveTo(bladeCurveX, bladeCurveY, bladeEndX, bladeEndY);
        ctx.stroke();
        if (glowColor) {
          ctx.strokeStyle = glowColor;
          ctx.lineWidth = 1.5 * s;
          ctx.globalAlpha = 0.6;
          ctx.beginPath();
          ctx.moveTo(endX, endY);
          ctx.quadraticCurveTo(bladeCurveX, bladeCurveY, bladeEndX, bladeEndY);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        break;
      }
      case 'axe': {
        const endX = hand.x + Math.cos(ang) * len;
        const endY = hand.y + Math.sin(ang) * len;
        // Handle
        _glow(hand.x, hand.y, endX, endY);
        ctx.strokeStyle = '#111';
        ctx.lineWidth = weapon.width * s * 0.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(hand.x, hand.y);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        // Triangular blade
        const perpAng = ang + Math.PI / 2;
        const bladeSize = 10 * s;
        ctx.fillStyle = '#111';
        ctx.beginPath();
        ctx.moveTo(endX, endY);
        ctx.lineTo(endX + Math.cos(perpAng) * bladeSize, endY + Math.sin(perpAng) * bladeSize);
        ctx.lineTo(endX + Math.cos(ang) * 5 * s + Math.cos(perpAng) * bladeSize * 0.5, endY + Math.sin(ang) * 5 * s + Math.sin(perpAng) * bladeSize * 0.5);
        ctx.closePath();
        ctx.fill();
        if (glowColor) {
          ctx.strokeStyle = glowColor;
          ctx.lineWidth = 1.5 * s;
          ctx.globalAlpha = 0.6;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        break;
      }
      case 'dual_blades': {
        // Right hand blade
        const endRX = hand.x + Math.cos(ang) * len * 0.7;
        const endRY = hand.y + Math.sin(ang) * len * 0.7;
        _glow(hand.x, hand.y, endRX, endRY);
        ctx.strokeStyle = '#111';
        ctx.lineWidth = weapon.width * s;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(hand.x, hand.y);
        ctx.lineTo(endRX, endRY);
        ctx.stroke();
        ctx.strokeStyle = glowColor || '#444';
        ctx.lineWidth = 1.5 * s;
        ctx.globalAlpha = 0.6;
        ctx.beginPath();
        ctx.moveTo(hand.x, hand.y);
        ctx.lineTo(endRX, endRY);
        ctx.stroke();
        ctx.globalAlpha = 1;
        // Left hand blade
        const elbowL = joints.elbowL;
        const angL = Math.atan2(handL.y - elbowL.y, handL.x - elbowL.x);
        const endLX = handL.x + Math.cos(angL) * len * 0.7;
        const endLY = handL.y + Math.sin(angL) * len * 0.7;
        _glow(handL.x, handL.y, endLX, endLY);
        ctx.strokeStyle = '#111';
        ctx.lineWidth = weapon.width * s;
        ctx.beginPath();
        ctx.moveTo(handL.x, handL.y);
        ctx.lineTo(endLX, endLY);
        ctx.stroke();
        ctx.strokeStyle = glowColor || '#444';
        ctx.lineWidth = 1.5 * s;
        ctx.globalAlpha = 0.6;
        ctx.beginPath();
        ctx.moveTo(handL.x, handL.y);
        ctx.lineTo(endLX, endLY);
        ctx.stroke();
        ctx.globalAlpha = 1;
        break;
      }
      case 'gauntlets': {
        // Thick rectangles around both fists
        const drawGauntlet = (hx, hy) => {
          ctx.save();
          ctx.fillStyle = '#111';
          const gw = 7 * s;
          const gh = 5 * s;
          ctx.fillRect(hx - gw / 2, hy - gh / 2, gw, gh);
          if (glowColor) {
            ctx.shadowColor = glowColor;
            ctx.shadowBlur = 8 * s;
            ctx.strokeStyle = glowColor;
            ctx.lineWidth = 1.5 * s;
            ctx.globalAlpha = 0.6;
            ctx.strokeRect(hx - gw / 2, hy - gh / 2, gw, gh);
            ctx.globalAlpha = 1;
          }
          ctx.restore();
        };
        drawGauntlet(hand.x, hand.y);
        drawGauntlet(handL.x, handL.y);
        break;
      }
      case 'lance': {
        // Very long thin line
        const lanceLen = len * 1.6;
        const endX = hand.x + Math.cos(ang) * lanceLen;
        const endY = hand.y + Math.sin(ang) * lanceLen;
        _glow(hand.x, hand.y, endX, endY);
        ctx.strokeStyle = '#111';
        ctx.lineWidth = weapon.width * s * 0.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(hand.x, hand.y);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        // Point tip
        const tipLen = 6 * s;
        const perpAng = ang + Math.PI / 2;
        ctx.fillStyle = '#111';
        ctx.beginPath();
        ctx.moveTo(endX, endY);
        ctx.lineTo(endX - Math.cos(ang) * tipLen + Math.cos(perpAng) * 3 * s, endY - Math.sin(ang) * tipLen + Math.sin(perpAng) * 3 * s);
        ctx.lineTo(endX - Math.cos(ang) * tipLen - Math.cos(perpAng) * 3 * s, endY - Math.sin(ang) * tipLen - Math.sin(perpAng) * 3 * s);
        ctx.closePath();
        ctx.fill();
        if (glowColor) {
          ctx.strokeStyle = glowColor;
          ctx.lineWidth = 1 * s;
          ctx.globalAlpha = 0.5;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        break;
      }
      case 'staff': {
        const endX = hand.x + Math.cos(ang) * len;
        const endY = hand.y + Math.sin(ang) * len;
        // Long staff
        _glow(hand.x, hand.y, endX, endY);
        ctx.strokeStyle = '#111';
        ctx.lineWidth = weapon.width * s * 0.7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(hand.x, hand.y);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        // Orb at end
        const orbR = 5 * s;
        ctx.beginPath();
        ctx.arc(endX, endY, orbR, 0, Math.PI * 2);
        ctx.fillStyle = glowColor || '#444';
        if (glowColor) {
          ctx.shadowColor = glowColor;
          ctx.shadowBlur = 15 * s;
        }
        ctx.fill();
        ctx.shadowBlur = 0;
        break;
      }
      default: {
        // Default sword (original behavior)
        const endX = hand.x + Math.cos(ang) * len;
        const endY = hand.y + Math.sin(ang) * len;
        _glow(hand.x, hand.y, endX, endY);
        ctx.strokeStyle = '#111';
        ctx.lineWidth = weapon.width * s;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(hand.x, hand.y);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        ctx.strokeStyle = glowColor || '#444';
        ctx.lineWidth = 1.5 * s;
        ctx.globalAlpha = 0.6;
        ctx.beginPath();
        ctx.moveTo(hand.x, hand.y);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        ctx.globalAlpha = 1;
        break;
      }
    }
  }

  // ── Aura ──

  _drawAura(ctx, x, y, radius, color, intensity, time) {
    ctx.save();
    const pulse = Math.sin(time * 0.003) * 0.15 + 0.85;
    const alpha = intensity * pulse;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    grad.addColorStop(0, color);
    grad.addColorStop(0.4, color + '88');
    grad.addColorStop(1, 'transparent');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ── Markings (glowing lines on body) ──

  _drawMarkings(ctx, joints, s, markingColor) {
    ctx.save();
    ctx.strokeStyle = markingColor;
    ctx.lineWidth = 1.5 * s;
    ctx.shadowColor = markingColor;
    ctx.shadowBlur = 6 * s;
    ctx.globalAlpha = 0.7;
    ctx.lineCap = 'round';

    const j = joints;
    // Torso center line
    const neckMid = { x: j.neck.x, y: j.neck.y };
    const hipMid = { x: (j.hipL.x + j.hipR.x) / 2, y: (j.hipL.y + j.hipR.y) / 2 };
    ctx.beginPath();
    ctx.moveTo(neckMid.x, neckMid.y + 3 * s);
    ctx.lineTo(hipMid.x, hipMid.y);
    ctx.stroke();

    // Shoulder lines
    ctx.beginPath();
    ctx.moveTo(j.shoulderL.x, j.shoulderL.y);
    ctx.lineTo(j.shoulderR.x, j.shoulderR.y);
    ctx.stroke();

    // Arm accent lines
    ctx.lineWidth = 1 * s;
    ctx.beginPath();
    ctx.moveTo(j.elbowL.x, j.elbowL.y);
    ctx.lineTo(j.handL.x, j.handL.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(j.elbowR.x, j.elbowR.y);
    ctx.lineTo(j.handR.x, j.handR.y);
    ctx.stroke();

    // Hip V
    ctx.beginPath();
    ctx.moveTo(j.hipL.x, j.hipL.y);
    ctx.lineTo(hipMid.x, hipMid.y - 3 * s);
    ctx.lineTo(j.hipR.x, j.hipR.y);
    ctx.stroke();

    ctx.restore();
  }

  // ── Eyes ──

  _drawEyes(ctx, joints, s, color, features = {}) {
    const hx = joints.head.x;
    const hy = joints.head.y;
    const eyeOff = 3.5 * s;
    const eyeSize = 1.8 * s;
    const eyeCount = features.eyeCount || 2;
    const eyeShape = features.eyeShape || 'normal';

    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 8 * s;
    ctx.fillStyle = color;

    if (eyeShape === 'visor') {
      // Single horizontal line across face
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5 * s;
      ctx.beginPath();
      ctx.moveTo(hx - eyeOff * 1.2, hy - eyeOff * 0.15);
      ctx.lineTo(hx + eyeOff * 1.5, hy - eyeOff * 0.15);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const eyePositions = [];
    if (eyeCount === 1) {
      eyePositions.push({ x: hx + eyeOff * 0.2, y: hy - eyeOff * 0.15 });
    } else if (eyeCount === 2) {
      eyePositions.push({ x: hx - eyeOff * 0.3, y: hy - eyeOff * 0.15 });
      eyePositions.push({ x: hx + eyeOff * 0.7, y: hy - eyeOff * 0.15 });
    } else if (eyeCount === 3) {
      eyePositions.push({ x: hx - eyeOff * 0.5, y: hy - eyeOff * 0.05 });
      eyePositions.push({ x: hx + eyeOff * 0.2, y: hy - eyeOff * 0.4 });
      eyePositions.push({ x: hx + eyeOff * 0.8, y: hy - eyeOff * 0.05 });
    } else if (eyeCount >= 4) {
      eyePositions.push({ x: hx - eyeOff * 0.4, y: hy - eyeOff * 0.4 });
      eyePositions.push({ x: hx + eyeOff * 0.6, y: hy - eyeOff * 0.4 });
      eyePositions.push({ x: hx - eyeOff * 0.3, y: hy + eyeOff * 0.15 });
      eyePositions.push({ x: hx + eyeOff * 0.7, y: hy + eyeOff * 0.15 });
    }

    for (const ep of eyePositions) {
      if (eyeShape === 'slit') {
        // Narrow vertical slit
        ctx.beginPath();
        ctx.ellipse(ep.x, ep.y, eyeSize * 0.4, eyeSize * 1.3, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (eyeShape === 'wide') {
        // Larger round eyes
        ctx.beginPath();
        ctx.arc(ep.x, ep.y, eyeSize * 1.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Normal round eyes
        ctx.beginPath();
        ctx.arc(ep.x, ep.y, eyeSize, 0, Math.PI * 2);
        ctx.fill();
      }
    }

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

  // ── Utility: create a tinted color from a hex color ──
  // Returns a darkened version of the accent color for body fills
  _tintColor(hex, intensity = 0.3) {
    // Parse hex color
    const h = hex.replace('#', '');
    let r = 0, g = 0, b = 0;
    if (h.length === 3) {
      r = parseInt(h[0] + h[0], 16);
      g = parseInt(h[1] + h[1], 16);
      b = parseInt(h[2] + h[2], 16);
    } else if (h.length >= 6) {
      r = parseInt(h.substring(0, 2), 16);
      g = parseInt(h.substring(2, 4), 16);
      b = parseInt(h.substring(4, 6), 16);
    }
    // Darken: mix with black at given intensity
    r = Math.floor(r * intensity);
    g = Math.floor(g * intensity);
    b = Math.floor(b * intensity);
    // Ensure minimum visibility — characters must NOT look black
    const minBright = 40;
    r = Math.max(minBright, r);
    g = Math.max(minBright, g);
    b = Math.max(minBright, b);
    return `rgb(${r},${g},${b})`;
  }
}
