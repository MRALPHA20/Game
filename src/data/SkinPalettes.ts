import { Skin } from './Skins';

export interface ColorPalette {
  primary: string;
  secondary: string;
  accent: string;
  glow: string;
}

const CATEGORY_ACCENT: Record<string, { accent: string; glow: string }> = {
  HERO:    { accent: '#ffd54a', glow: '#ffa500' },
  VILLAIN: { accent: '#ff5050', glow: '#ff2060' },
  ANIME:   { accent: '#ff78c0', glow: '#ff30a0' },
  LEGEND:  { accent: '#8cf0ff', glow: '#3098ff' },
};

const TIER_BOOST: Record<string, number> = {
  DEFAULT: 2.2,
  COMMON: 2.6,
  RARE: 3.2,
  EPIC: 3.8,
  LEGENDARY: 4.6,
};

function lighten(hex: string, factor: number): string {
  const m = /^#?([a-f0-9]{6})$/i.exec(hex || '');
  if (!m) return '#444';
  const n = parseInt(m[1], 16);
  const floor = 48;
  let r = Math.max(floor, Math.min(255, ((n >> 16) & 255) * factor));
  let g = Math.max(floor, Math.min(255, ((n >> 8) & 255) * factor));
  let b = Math.max(floor, Math.min(255, (n & 255) * factor));
  const h = (v: number) => Math.round(v).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

export function getSkinPalette(skin: Skin): ColorPalette {
  const boost = TIER_BOOST[skin.tier as string] || 2.5;
  const base = skin.color || '#333333';
  const primary = lighten(base, boost);
  const secondary = lighten(base, boost * 0.72);
  const catAccent = CATEGORY_ACCENT[skin.category] || CATEGORY_ACCENT.LEGEND;
  const accent = skin.eyeColor || catAccent.accent;
  const glow = skin.weaponGlow || (skin.features && skin.features.auraColor) || catAccent.glow;
  return { primary, secondary, accent, glow };
}
