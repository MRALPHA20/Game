// ── Weather System ───────────────────────────────────────────────
// Dynamic weather particles and combat debuffs

interface WeatherParticle {
  x: number;
  y: number;
  life: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
}

export default class Weather {
  r: any;
  type: 'rain' | 'snow' | 'ash' | 'none';
  particles: WeatherParticle[];

  constructor(renderer: any) {
    this.r = renderer;
    this.type = 'none'; // 'rain', 'snow', 'ash', 'none'
    this.particles = [];
  }

  setWeather(bgType: string) {
    if (['forest', 'cemetery', 'underwater'].includes(bgType)) {
      this.type = 'rain';
    } else if (['snowMountain'].includes(bgType)) {
      this.type = 'snow';
    } else if (['volcano'].includes(bgType)) {
      this.type = 'ash';
    } else {
      this.type = 'none';
    }
    this.particles = [];
  }

  update(dt: number, fighters: any[]) {
    if (this.type === 'none') {
      // Clear any stale weather modifiers so fighters don't carry slowdowns
      // into the next arena when weather changes from rain/snow to none.
      fighters?.forEach(f => { if (f) f.weatherSpeedMult = 1; });
      return;
    }
    
    // Spawn particles
    const W = this.r.W;
    const H = this.r.H;
    
    let spawnRate = this.type === 'rain' ? 3 : 1;
    for (let i = 0; i < spawnRate; i++) {
        let p: WeatherParticle = { x: Math.random() * W, y: -10, life: 3000, vx: 0, vy: 0, size: 0, color: '' };
        if (this.type === 'rain') { p.vx = 50; p.vy = 800; p.size = 1; p.color = 'rgba(150, 200, 255, 0.4)'; }
        if (this.type === 'snow') { p.vx = Math.random() * 50 - 25; p.vy = 100 + Math.random() * 50; p.size = 1 + Math.random() * 2; p.color = 'rgba(255, 255, 255, 0.8)'; }
        if (this.type === 'ash') { p.vx = Math.random() * 30 - 15; p.vy = 50 + Math.random() * 50; p.size = Math.random() * 2; p.color = 'rgba(255, 100, 50, 0.5)'; }
        this.particles.push(p);
    }
    
    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt/1000;
        p.y += p.vy * dt/1000;
        if (this.type === 'snow' || this.type === 'ash') p.x += Math.sin(Date.now() * 0.002 + p.y) * 0.5;
        p.life -= dt;
        if (p.y > H || p.life <= 0) this.particles.splice(i, 1);
    }
    
    // Apply combat effects
    fighters.forEach(f => {
        if (!f) return;
        if (this.type === 'rain') {
            if (f.statuses?.burn?.timer > 0) f.statuses.burn.timer -= dt * 2; // Extinguish fire faster
            f.weatherSpeedMult = 0.9; // Slippery
        }
        if (this.type === 'snow') {
            f.weatherSpeedMult = 0.8; // Cold slows down
        }
        if (this.type === 'ash') {
            f.weatherSpeedMult = 1;
            if (Math.random() < 0.001) f.applyStatus?.('burn', 1000, 2); // Random chip damage from hot ash
        }
    });
  }

  draw() {
    if (this.type === 'none') return;
    this.particles.forEach(p => {
        if (this.type === 'rain') {
            this.r.drawLine(p.x, p.y, p.x - p.vx*0.05, p.y - p.vy*0.05, p.color, p.size, 1, this.r.worldContainer);
        } else {
            this.r.drawCircle(p.x, p.y, p.size, p.color, 1, this.r.worldContainer);
        }
    });
  }
}
