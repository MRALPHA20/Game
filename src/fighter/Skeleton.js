// ── Skeletal Animation System ───────────────────────────────────
// Defines a humanoid skeleton with bone hierarchy and pose interpolation.
// Characters are rendered as shadow silhouettes from these bone positions.

// Bone lengths (relative units, scaled at render time)
const BONE_LENGTHS = {
  spine: 22,
  neck: 6,
  head: 0,       // Head is a circle at the neck tip
  upperArmL: 16, forearmL: 14,
  upperArmR: 16, forearmR: 14,
  upperLegL: 20, lowerLegL: 19,
  upperLegR: 20, lowerLegR: 19,
};

// Rest pose angles (radians, 0 = pointing right)
const REST_POSE = {
  spine: -Math.PI / 2 - 0.05,
  neck: -Math.PI / 2,
  upperArmL: -Math.PI * 0.55,
  forearmL: -Math.PI * 0.3,
  upperArmR: -Math.PI * 0.35,
  forearmR: -Math.PI * 0.5,
  upperLegL: Math.PI / 2 - 0.1,
  lowerLegL: Math.PI / 2 + 0.05,
  upperLegR: Math.PI / 2 + 0.1,
  lowerLegR: Math.PI / 2 - 0.05,
};

function lerpAngle(a, b, t) {
  // Shortest path interpolation
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
}

function easeOut(t) {
  return 1 - (1 - t) * (1 - t);
}

export default class Skeleton {
  constructor() {
    this.pose = { ...REST_POSE };
    this.boneLengths = { ...BONE_LENGTHS };
    this.weapon = null;  // { length, width } — set by equipment

    // Animation state
    this.anim = null;          // Current animation data
    this.animFrame = 0;        // Current frame index
    this.animTimer = 0;        // Time into current frame
    this.animCallback = null;  // Called when animation completes
    this.animHitCallback = null; // Called on active hit frames
    this.queuedAnim = null;

    // Blend
    this.fromPose = { ...REST_POSE };
    this.toPose = { ...REST_POSE };

    // Hitbox (world-space, set during active frames)
    this.activeHitbox = null;

    // Body offset for jumps/dodge
    this.offsetX = 0;
    this.offsetY = 0;
  }

  // ── Play Animation ──

  play(animation, onComplete = null, onHit = null) {
    if (!animation || !animation.frames || animation.frames.length === 0) return;
    this.anim = animation;
    this.animFrame = 0;
    this.animTimer = 0;
    this.animCallback = onComplete;
    this.animHitCallback = onHit;
    this.fromPose = { ...this.pose };
    this.toPose = { ...this.pose, ...animation.frames[0].pose };
    this.activeHitbox = null;
  }

  queue(animation, onComplete = null, onHit = null) {
    this.queuedAnim = { animation, onComplete, onHit };
  }

  isPlaying() {
    return this.anim !== null;
  }

  getCurrentAnimName() {
    return this.anim?.name || null;
  }

  // ── Update (call every frame) ──

  update(dt) {
    if (!this.anim) {
      // Return to rest pose smoothly
      for (const key of Object.keys(REST_POSE)) {
        this.pose[key] = lerpAngle(this.pose[key], REST_POSE[key], dt * 0.005);
      }
      this.offsetX *= 0.9;
      this.offsetY *= 0.9;
      return;
    }

    const frame = this.anim.frames[this.animFrame];
    this.animTimer += dt;

    // Progress through frame
    const t = Math.min(1, this.animTimer / frame.duration);
    const easedT = frame.easing === 'ease-out' ? easeOut(t) : easeInOut(t);

    // Interpolate pose
    for (const key of Object.keys(this.toPose)) {
      if (this.fromPose[key] !== undefined) {
        this.pose[key] = lerpAngle(this.fromPose[key], this.toPose[key], easedT);
      }
    }

    // Body offset
    if (frame.offsetX !== undefined) this.offsetX = frame.offsetX * easedT;
    if (frame.offsetY !== undefined) this.offsetY = frame.offsetY * easedT;

    // Hitbox
    if (frame.hitbox && t >= (frame.hitStart || 0.3) && t <= (frame.hitEnd || 0.8)) {
      this.activeHitbox = { ...frame.hitbox };
      if (this.animHitCallback) {
        this.animHitCallback(frame.hitbox, frame.damage || 0, frame.knockback || 0, frame.hitstun || 200);
      }
    } else {
      this.activeHitbox = null;
    }

    // Advance to next frame
    if (this.animTimer >= frame.duration) {
      this.animTimer = 0;
      this.animFrame++;

      if (this.animFrame >= this.anim.frames.length) {
        // Animation complete
        const cb = this.animCallback;
        this.anim = null;
        this.animFrame = 0;
        this.activeHitbox = null;
        if (cb) cb();

        // Play queued animation
        if (this.queuedAnim) {
          const q = this.queuedAnim;
          this.queuedAnim = null;
          this.play(q.animation, q.onComplete, q.onHit);
        }
        return;
      }

      // Set up next frame interpolation
      this.fromPose = { ...this.pose };
      this.toPose = { ...this.pose, ...this.anim.frames[this.animFrame].pose };
    }
  }

  // ── Get World Positions of All Joints ──

  getWorldPositions(scale = 1) {
    const p = this.pose;
    const L = this.boneLengths;

    // Hip is the root (0, 0)
    const hip = { x: 0, y: 0 };

    // Spine goes up from hip
    const chest = {
      x: hip.x + Math.cos(p.spine) * L.spine * scale,
      y: hip.y + Math.sin(p.spine) * L.spine * scale,
    };

    // Neck
    const neck = {
      x: chest.x + Math.cos(p.neck) * L.neck * scale,
      y: chest.y + Math.sin(p.neck) * L.neck * scale,
    };

    // Head (at neck tip)
    const head = { x: neck.x, y: neck.y - 10 * scale };

    // Shoulders (offset from chest)
    const shoulderL = { x: chest.x - 8 * scale, y: chest.y };
    const shoulderR = { x: chest.x + 8 * scale, y: chest.y };

    // Left arm
    const absArmL = p.spine + Math.PI + p.upperArmL;
    const elbowL = {
      x: shoulderL.x + Math.cos(absArmL) * L.upperArmL * scale,
      y: shoulderL.y + Math.sin(absArmL) * L.upperArmL * scale,
    };
    const absForearmL = absArmL + p.forearmL;
    const handL = {
      x: elbowL.x + Math.cos(absForearmL) * L.forearmL * scale,
      y: elbowL.y + Math.sin(absForearmL) * L.forearmL * scale,
    };

    // Right arm
    const absArmR = p.spine + p.upperArmR;
    const elbowR = {
      x: shoulderR.x + Math.cos(absArmR) * L.upperArmR * scale,
      y: shoulderR.y + Math.sin(absArmR) * L.upperArmR * scale,
    };
    const absForearmR = absArmR + p.forearmR;
    const handR = {
      x: elbowR.x + Math.cos(absForearmR) * L.forearmR * scale,
      y: elbowR.y + Math.sin(absForearmR) * L.forearmR * scale,
    };

    // Hips for legs
    const hipL = { x: hip.x - 5 * scale, y: hip.y };
    const hipR = { x: hip.x + 5 * scale, y: hip.y };

    // Left leg
    const kneeL = {
      x: hipL.x + Math.cos(p.upperLegL) * L.upperLegL * scale,
      y: hipL.y + Math.sin(p.upperLegL) * L.upperLegL * scale,
    };
    const absLowerL = p.upperLegL + (p.lowerLegL - Math.PI / 2);
    const footL = {
      x: kneeL.x + Math.cos(absLowerL) * L.lowerLegL * scale,
      y: kneeL.y + Math.sin(absLowerL) * L.lowerLegL * scale,
    };

    // Right leg
    const kneeR = {
      x: hipR.x + Math.cos(p.upperLegR) * L.upperLegR * scale,
      y: hipR.y + Math.sin(p.upperLegR) * L.upperLegR * scale,
    };
    const absLowerR = p.upperLegR + (p.lowerLegR - Math.PI / 2);
    const footR = {
      x: kneeR.x + Math.cos(absLowerR) * L.lowerLegR * scale,
      y: kneeR.y + Math.sin(absLowerR) * L.lowerLegR * scale,
    };

    return {
      hip, chest, neck, head,
      shoulderL, shoulderR,
      elbowL, handL,
      elbowR, handR,
      hipL, hipR,
      kneeL, footL,
      kneeR, footR,
    };
  }

  // ── Set pose instantly ──
  setPose(poseData) {
    Object.assign(this.pose, poseData);
  }
}

export { REST_POSE, BONE_LENGTHS };
