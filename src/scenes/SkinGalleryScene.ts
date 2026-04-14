import { SKINS, Skin } from '../data/Skins';
import { getSkinAbility, verifySkinAbilities } from '../data/SkinAbilities';
import { getSkinPalette } from '../data/SkinPalettes';
import { skinRenderer } from '../core/SkinRenderer';
import { ParticleField } from '../core/ParticleEffects';
import * as SaveModule from '../core/Save';

type Tab = 'All' | 'Base' | 'Mythic' | 'Elemental' | 'Cosmic' | 'Cyber' | 'Fantasy' | 'Gods' | 'Superhero' | 'Anime';

const TABS: Tab[] = ['All','Base','Mythic','Elemental','Cosmic','Cyber','Fantasy','Gods','Superhero','Anime'];

const TIER_COLOR: Record<string, string> = {
  DEFAULT: '#8899aa',
  COMMON: '#bbe7c0',
  RARE: '#7fd6ff',
  EPIC: '#c18aff',
  LEGENDARY: '#ffd14a',
};

function getSave(): any {
  const m = SaveModule as any;
  const fn = m.loadSave || m.load || m.getSave;
  try { return (fn ? fn() : {}) || {}; } catch { return {}; }
}

function putSave(data: any): void {
  const m = SaveModule as any;
  const fn = m.saveSave || m.save || m.writeSave || m.setSave || m.putSave;
  try { if (fn) fn(data); } catch { /* noop */ }
}

function classify(skin: Skin): Set<Tab> {
  const tags = new Set<Tab>(['All']);
  const id = skin.id.toLowerCase();
  if (['ronin','brawler','ninja','knight','monk','assassin'].includes(id)) tags.add('Base');
  if (/zeus|hades|poseidon|ares|athena|odin|thor_god|loki|anubis|^ra_|isis|wukong|susanoo|amaterasu|medusa|achilles|hercules|shiva|kali_|fenrir/.test(id)) tags.add('Gods');
  if (/spider|iron_suit|cap_shield|bat_night|super_man|hulk|thor_hammer|wonder_woman|flash_speed|aqua_man|green_lantern|black_panther|wolverine|dead_pool|doctor_strange|ant_man|vision_soul|scarlet_witch|star_lord|thanos|iron_avenger|amazon_princess|clown_prince|shadow_bat|web_striker|thunder_hammer|solar_knight|jade_giant|steel_titan|dark_god/.test(id)) tags.add('Superhero');
  if (skin.category === 'ANIME' || /saiyan|uzumaki|soul_reaper|straw_hat|fullmetal|titan_shifter|one_punch|death_note|demon_slayer|jujutsu|berserk|sword_art|re_zero|overlord|fate|hunter_killua|my_hero|black_clover|chainsaw|solo_leveling|ultra_instinct|shadow_monarch|ghost_uchiha|shinigami|all_might|spirit_fox|blade_demon|dragon_sage|ninja_fox|lightning_monk/.test(id)) tags.add('Anime');
  if (/cyber|neon|plasma|chrome|pulsar|binary|vector|quantum|circuit|void_hacker|laser|grid|neural|optic|servo|nanite|proxy|glitch|data_wraith|mecha/.test(id)) tags.add('Cyber');
  if (/elf|dwarf|goblin|paladin|necromancer|lich|druid|ranger|valkyrie|forest_warden|frost_giant|demon_knight|arcane|chaos_sorcerer|dragon_slayer_f|undead|storm_mage/.test(id)) tags.add('Fantasy');
  if (/flame|frost|earth|wind|poison|magma|arctic|ice_|thunder_beast|storm_goddess|crystal|sand|lightning_monk|beast_tamer|solar/.test(id)) tags.add('Elemental');
  if (/cosmic|void|phoenix|dragon_god|celestial|omega|^star_|gravity|world|eternal|time_weaver|shadow_emperor|shadow_reaper|void_emperor|omega_wraith|void_walker|golden_warrior|berserker_king/.test(id)) tags.add('Cosmic');
  if (skin.tier === 'LEGENDARY') tags.add('Mythic');
  return tags;
}

export default class SkinGalleryScene {
  game: any;
  private canvas!: HTMLCanvasElement;
  private ctx!: CanvasRenderingContext2D;
  private tab: Tab = 'All';
  private scrollY = 0;
  private hovered: Skin | null = null;
  private selected: Skin | null = null;
  private frame = 0;
  private particles = new ParticleField();
  private classifiedCache: Map<string, Set<Tab>> = new Map();
  private cleanupFn: () => void = () => {};

  constructor(game: any) {
    this.game = game;
    const res = verifySkinAbilities();
    if (res.duplicates.length) console.warn('[SkinGallery] duplicate abilities:', res.duplicates);
    if (res.missing.length) console.warn('[SkinGallery] missing abilities:', res.missing);
    console.info('[SkinGallery] verified', res.total, 'skins');

    for (const s of SKINS) this.classifiedCache.set(s.id, classify(s));
    if (typeof document !== 'undefined') this.initCanvas();
  }

  private initCanvas(): void {
    document.querySelectorAll('canvas[data-skin-gallery]').forEach(el => el.remove());

    const canvas = document.createElement('canvas');
    canvas.setAttribute('data-skin-gallery', '1');
    canvas.style.position = 'fixed';
    canvas.style.left = '0';
    canvas.style.top = '0';
    canvas.style.width = '100vw';
    canvas.style.height = '100vh';
    canvas.style.zIndex = '9999';
    canvas.style.background = 'rgba(6,6,14,0.96)';
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    document.body.appendChild(canvas);
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;

    const onClick = (e: MouseEvent) => this.handleClick(e);
    const onMove = (e: MouseEvent) => this.handleMove(e);
    const onKey = (e: KeyboardEvent) => this.handleKey(e);
    const onWheel = (e: WheelEvent) => { this.scrollY = Math.max(0, this.scrollY + e.deltaY); e.preventDefault(); };
    canvas.addEventListener('click', onClick);
    canvas.addEventListener('mousemove', onMove);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKey);

    this.cleanupFn = () => {
      canvas.removeEventListener('click', onClick);
      canvas.removeEventListener('mousemove', onMove);
      canvas.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
      canvas.remove();
    };
  }

  update(dt: number): void {
    this.frame++;
    this.particles.update(dt);
    if (!this.canvas) return;
    if (this.canvas.width !== window.innerWidth || this.canvas.height !== window.innerHeight) {
      this.canvas.width = window.innerWidth;
      this.canvas.height = window.innerHeight;
    }
    this.draw();
  }

  render(): void { /* compatibility */ }

  destroy(): void { try { this.cleanupFn(); } catch { /* noop */ } }

  private filtered(): Skin[] {
    if (this.tab === 'All') return SKINS;
    return SKINS.filter(s => this.classifiedCache.get(s.id)?.has(this.tab));
  }

  private layout() {
    const W = this.canvas.width;
    const H = this.canvas.height;
    const topBar = 106;
    const pad = 14;
    const cardW = 160;
    const cardH = 220;
    const cols = Math.max(2, Math.floor((W - pad * 2) / (cardW + pad)));
    const gridX = (W - cols * (cardW + pad) + pad) / 2;
    const gridY = topBar;
    return { W, H, topBar, pad, cardW, cardH, cols, gridX, gridY };
  }

  private draw(): void {
    const { ctx } = this;
    const { W, H, topBar, pad, cardW, cardH, cols, gridX, gridY } = this.layout();

    ctx.fillStyle = 'rgba(6,6,14,0.96)';
    ctx.fillRect(0, 0, W, H);

    // Title
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Skin Gallery', 24, 38);
    ctx.fillStyle = '#8899aa';
    ctx.font = '12px system-ui';
    ctx.fillText(`${SKINS.length} skins · click a card to open details · Esc to exit`, 24, 58);

    // Tabs
    let tx = 24;
    const ty = 72;
    ctx.font = 'bold 13px system-ui';
    for (const tab of TABS) {
      const w = ctx.measureText(tab).width + 20;
      const active = this.tab === tab;
      ctx.fillStyle = active ? '#ffd14a' : '#1a1a30';
      ctx.fillRect(tx, ty, w, 26);
      ctx.fillStyle = active ? '#0a0a14' : '#cfd4e6';
      ctx.textAlign = 'center';
      ctx.fillText(tab, tx + w / 2, ty + 18);
      tx += w + 6;
    }
    ctx.textAlign = 'left';

    // Card grid (clipped)
    const skins = this.filtered();
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, topBar - 4, W, H - (topBar - 4));
    ctx.clip();

    for (let i = 0; i < skins.length; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx = gridX + col * (cardW + pad);
      const cy = gridY + row * (cardH + pad) - this.scrollY;
      if (cy + cardH < topBar || cy > H) continue;
      this.drawCard(skins[i], cx, cy, cardW, cardH);
    }
    ctx.restore();

    if (this.selected) this.drawDetail(this.selected);

    this.particles.draw(ctx);
    this.particles.drawFlash(ctx, W, H);
  }

  private drawCard(skin: Skin, x: number, y: number, w: number, h: number): void {
    const { ctx } = this;
    const save = getSave();
    const owned = skin.free || ((save.ownedSkins || []) as string[]).includes(skin.id);
    const palette = getSkinPalette(skin);
    const ab = getSkinAbility(skin.id);
    const hover = this.hovered === skin;

    ctx.fillStyle = hover ? '#16162a' : '#0f0f20';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = TIER_COLOR[skin.tier as string] || '#888';
    ctx.lineWidth = hover ? 3 : 2;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    // Preview
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 2, y + 2, w - 4, h * 0.58);
    ctx.clip();
    ctx.fillStyle = '#06060e';
    ctx.fillRect(x, y, w, h * 0.6);
    skinRenderer.draw(ctx, skin, x + w / 2, y + h * 0.55, this.frame, 'idle', 0.7, 1);
    ctx.restore();

    // Name
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui';
    ctx.textAlign = 'left';
    ctx.fillText(this.ellipsis(skin.name, w - 14, 'bold 13px system-ui'), x + 8, y + h * 0.62 + 4);

    // Rarity
    ctx.fillStyle = TIER_COLOR[skin.tier as string] || '#888';
    ctx.font = 'bold 10px system-ui';
    ctx.fillText(String(skin.tier), x + 8, y + h * 0.62 + 20);

    // Ability
    ctx.fillStyle = palette.glow;
    ctx.font = '11px system-ui';
    ctx.fillText('◆ ' + this.ellipsis(ab.name, w - 18, '11px system-ui'), x + 8, y + h * 0.62 + 38);

    // Owned / cost
    ctx.fillStyle = owned ? '#6fe07a' : '#e08060';
    ctx.font = '10px system-ui';
    ctx.fillText(owned ? 'OWNED' : `${skin.cost} coins`, x + 8, y + h - 10);

    if (skin.id === save.selectedSkin) {
      ctx.fillStyle = '#ffd14a';
      ctx.font = 'bold 10px system-ui';
      ctx.textAlign = 'right';
      ctx.fillText('EQUIPPED', x + w - 8, y + h - 10);
      ctx.textAlign = 'left';
    }
  }

  private ellipsis(text: string, maxW: number, font: string): string {
    const { ctx } = this;
    ctx.font = font;
    if (ctx.measureText(text).width <= maxW) return text;
    let s = text;
    while (s.length > 3 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
    return s + '…';
  }

  private drawDetail(skin: Skin): void {
    const { ctx } = this;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const panelW = Math.min(540, W - 40);
    const panelH = Math.min(560, H - 80);
    const px = (W - panelW) / 2;
    const py = (H - panelH) / 2;
    const p = getSkinPalette(skin);
    const ab = getSkinAbility(skin.id);
    const save = getSave();
    const owned = skin.free || ((save.ownedSkins || []) as string[]).includes(skin.id);

    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#0c0c1c';
    ctx.fillRect(px, py, panelW, panelH);
    ctx.strokeStyle = p.glow;
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 0.5, py + 0.5, panelW - 1, panelH - 1);

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px system-ui';
    ctx.textAlign = 'left';
    ctx.fillText(skin.name, px + 22, py + 38);
    ctx.fillStyle = TIER_COLOR[skin.tier as string] || '#888';
    ctx.font = 'bold 12px system-ui';
    ctx.fillText(`${skin.tier} · ${skin.category}`, px + 22, py + 56);

    // Preview box
    ctx.save();
    ctx.beginPath();
    ctx.rect(px + 22, py + 74, 180, 220);
    ctx.clip();
    ctx.fillStyle = '#060614';
    ctx.fillRect(px + 22, py + 74, 180, 220);
    skinRenderer.draw(ctx, skin, px + 112, py + 280, this.frame, 'idle', 1.2, 1);
    ctx.restore();
    ctx.strokeStyle = p.glow;
    ctx.strokeRect(px + 22.5, py + 74.5, 179, 219);

    // Ability name + desc
    const tx = px + 220;
    let ty = py + 82;
    ctx.fillStyle = p.accent;
    ctx.font = 'bold 16px system-ui';
    ctx.fillText('◆ ' + ab.name, tx, ty); ty += 22;
    ctx.fillStyle = '#cfd4e6';
    ctx.font = '12px system-ui';
    ty = this.wrap(ab.description, tx, ty, panelW - 240, 16);
    ty += 10;

    this.drawStatBar('Damage', ab.damage, 220, tx, ty, panelW - 240, p.glow); ty += 20;
    this.drawStatBar('Cooldown', ab.cooldown, 30, tx, ty, panelW - 240, p.accent); ty += 20;
    this.drawStatBar('Particles', ab.particleCount, 60, tx, ty, panelW - 240, p.primary); ty += 28;

    ctx.fillStyle = '#ffd14a';
    ctx.font = 'bold 12px system-ui';
    ctx.fillText('PASSIVE: ' + ((skin.passive && skin.passive.name) || '—'), tx, ty); ty += 16;
    ctx.fillStyle = '#aaa';
    ctx.font = '11px system-ui';
    ty = this.wrap((skin.passive && skin.passive.desc) || '', tx, ty, panelW - 240, 14);
    ty += 8;

    // Palette swatches
    ctx.fillStyle = '#cfd4e6';
    ctx.font = '11px system-ui';
    ctx.fillText('PALETTE', tx, ty); ty += 6;
    const swatches = [p.primary, p.secondary, p.accent, p.glow];
    swatches.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(tx + i * 30, ty, 24, 24);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.strokeRect(tx + i * 30 + 0.5, ty + 0.5, 23, 23);
    });

    // Equip button
    const btnX = px + 22;
    const btnY = py + panelH - 58;
    const btnW = panelW - 44;
    const btnH = 42;
    const equipped = skin.id === save.selectedSkin;
    ctx.fillStyle = equipped ? '#3a3a50' : (owned ? p.glow : '#665544');
    ctx.fillRect(btnX, btnY, btnW, btnH);
    ctx.fillStyle = '#0a0a14';
    ctx.font = 'bold 15px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(equipped ? 'EQUIPPED' : (owned ? 'EQUIP' : `UNLOCK  ${skin.cost} coins`), btnX + btnW / 2, btnY + 27);
    ctx.textAlign = 'left';

    // Close X
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px system-ui';
    ctx.textAlign = 'right';
    ctx.fillText('✕', px + panelW - 16, py + 30);
    ctx.textAlign = 'left';
  }

  private drawStatBar(label: string, value: number, max: number, x: number, y: number, w: number, color: string): void {
    const { ctx } = this;
    ctx.fillStyle = '#9aa';
    ctx.font = '10px system-ui';
    ctx.textAlign = 'left';
    ctx.fillText(label, x, y - 2);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'right';
    ctx.fillText(String(value), x + w, y - 2);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#222238';
    ctx.fillRect(x, y, w, 6);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, Math.min(w, (value / max) * w), 6);
  }

  private wrap(text: string, x: number, y: number, maxW: number, lh: number): number {
    const { ctx } = this;
    const words = (text || '').split(' ');
    let line = '';
    for (const word of words) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, y); y += lh; line = word;
      } else {
        line = test;
      }
    }
    if (line) { ctx.fillText(line, x, y); y += lh; }
    return y;
  }

  private handleClick(e: MouseEvent): void {
    const r = this.canvas.getBoundingClientRect();
    const mx = (e.clientX - r.left) * (this.canvas.width / r.width);
    const my = (e.clientY - r.top) * (this.canvas.height / r.height);

    if (this.selected) {
      const W = this.canvas.width;
      const H = this.canvas.height;
      const panelW = Math.min(540, W - 40);
      const panelH = Math.min(560, H - 80);
      const px = (W - panelW) / 2;
      const py = (H - panelH) / 2;

      if (mx < px || mx > px + panelW || my < py || my > py + panelH) { this.selected = null; return; }
      if (mx > px + panelW - 40 && my < py + 40) { this.selected = null; return; }

      const btnX = px + 22;
      const btnY = py + panelH - 58;
      const btnW = panelW - 44;
      const btnH = 42;
      if (mx >= btnX && mx <= btnX + btnW && my >= btnY && my <= btnY + btnH) {
        this.doEquipOrUnlock(this.selected);
      }
      return;
    }

    // Tab click
    if (my >= 72 && my <= 98) {
      let tx = 24;
      this.ctx.font = 'bold 13px system-ui';
      for (const tab of TABS) {
        const w = this.ctx.measureText(tab).width + 20;
        if (mx >= tx && mx <= tx + w) { this.tab = tab; this.scrollY = 0; return; }
        tx += w + 6;
      }
    }

    const hit = this.pickCard(mx, my);
    if (hit) this.selected = hit;
  }

  private handleMove(e: MouseEvent): void {
    if (!this.canvas) return;
    const r = this.canvas.getBoundingClientRect();
    const mx = (e.clientX - r.left) * (this.canvas.width / r.width);
    const my = (e.clientY - r.top) * (this.canvas.height / r.height);
    const hit = this.pickCard(mx, my);
    this.hovered = hit;
    this.canvas.style.cursor = hit ? 'pointer' : 'default';
  }

  private handleKey(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      if (this.selected) { this.selected = null; return; }
      this.destroy();
      try {
        const g = this.game as any;
        if (g && typeof g.setScene === 'function') g.setScene('menu');
        else if (g && typeof g.changeScene === 'function') g.changeScene('menu');
        else if (g && typeof g.goto === 'function') g.goto('menu');
      } catch { /* noop */ }
    }
  }

  private pickCard(mx: number, my: number): Skin | null {
    const { topBar, pad, cardW, cardH, cols, gridX, gridY } = this.layout();
    if (my < topBar) return null;
    const skins = this.filtered();
    for (let i = 0; i < skins.length; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx = gridX + col * (cardW + pad);
      const cy = gridY + row * (cardH + pad) - this.scrollY;
      if (mx >= cx && mx <= cx + cardW && my >= cy && my <= cy + cardH) return skins[i];
    }
    return null;
  }

  private doEquipOrUnlock(skin: Skin): void {
    const save = getSave();
    const owned = skin.free || ((save.ownedSkins || []) as string[]).includes(skin.id);
    if (!owned) {
      const coins = save.coins || save.gold || 0;
      if (coins < skin.cost) return;
      if (typeof save.coins === 'number') save.coins = coins - skin.cost;
      else save.gold = coins - skin.cost;
      save.ownedSkins = [ ...((save.ownedSkins || []) as string[]), skin.id ];
    }
    save.selectedSkin = skin.id;
    putSave(save);

    const p = getSkinPalette(skin);
    const ab = getSkinAbility(skin.id);
    this.particles.spawn(ab.particleType, this.canvas.width / 2, this.canvas.height / 2, p, ab.particleCount);
    if (ab.screenShake) this.particles.triggerShake(10, 0.35);
    if (ab.slowMoFrame) this.particles.triggerFlash(0.5);
  }
}
