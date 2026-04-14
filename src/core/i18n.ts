// ── Lightweight i18n seam ───────────────────────────────────────
// Every UI string should eventually flow through `t('key')`. For now
// the English catalog IS the source of truth — adding a new locale
// later is a matter of dropping a sibling object and calling setLocale.
//
// Usage:
//   import { t, setLocale, availableLocales } from '../core/i18n.js';
//   r.drawText(t('menu.play'), x, y, {...});
//
// Missing keys fall back to the key itself so nothing crashes during
// the gradual migration of hard-coded strings.

const LOCALES: Record<string, Record<string, string>> = {
  en: {
    // Menu
    'menu.campaign':  'CAMPAIGN',
    'menu.arena':     'ARENA',
    'menu.versus':    'VS MODE',
    'menu.dojo':      'TRAINING DOJO',
    'menu.skins':     'SKINS',
    'menu.rewards':   'REWARDS',
    'menu.gear':      'GEAR',
    'menu.skills':    'SKILLS',
    'menu.gacha':     'SUMMON',
    'menu.rankings':  'RANKINGS',
    'menu.bossrush':  'BOSS RUSH',
    'menu.store':     'STORE',
    'menu.settings':  'SETTINGS',
    'menu.cloud':     'CLOUD',
    'menu.back':      '< BACK',

    // Common labels
    'common.gold':    'Gold',
    'common.gems':    'Gems',
    'common.level':   'Level',
    'common.xp':      'XP',
    'common.equip':   'EQUIP',
    'common.equipped':'EQUIPPED',
    'common.owned':   'OWNED',
    'common.locked':  'LOCKED',
    'common.claim':   'CLAIM',
    'common.continue':'CONTINUE',
    'common.skip':    'Tap / Space to continue',

    // Fight HUD
    'fight.round':       'ROUND',
    'fight.fight':       'FIGHT!',
    'fight.ko':          'K.O.',
    'fight.finisher':    'FINISHING BLOW',
    'fight.finishTitle': 'FINISHING BLOW',
    'fight.parry':       'PARRY!',
    'fight.block':       'BLOCK',
    'fight.perfectDodge':'PERFECT DODGE!',
    'fight.paused':      'PAUSED',

    // Settings
    'settings.title':       'SETTINGS',
    'settings.sfx':         'Sound Effects',
    'settings.music':       'Music Volume',
    'settings.showDamage':  'Show Damage',
    'settings.vibration':   'Vibration',
    'settings.controls':    'CONTROLS / KEYBINDS',
    'settings.credits':     'VIEW CREDITS',
    'settings.reset':       'RESET PROGRESS',
    'settings.cloudSave':   '☁ SAVE TO CLOUD',
    'settings.cloudRestore':'⇣ RESTORE CLOUD',
    'settings.confirmReset':'REALLY DELETE ALL PROGRESS?',
    'settings.yesReset':    'YES, RESET',
    'settings.cancel':      'CANCEL',
    'settings.lang':        'Language',

    // Credits
    'credits.title':      'SHADOW RONIN',
    'credits.dev':        'Developed by ShadowRonin Team',
    'credits.music':      'Procedural Audio & Music',
    'credits.art':        'Skeletal Shadow Art',
    'credits.version':    'VERSION 1.0.0 (GOLD)',
  },
};

let currentLocale = 'en';
const fallbackLocale = 'en';

export function setLocale(code: string) {
  if (LOCALES[code]) currentLocale = code;
}

export function availableLocales() {
  return Object.keys(LOCALES);
}

export function t(key: string, vars?: Record<string, string | number>) {
  const dict = LOCALES[currentLocale] || LOCALES[fallbackLocale];
  let s = (dict && dict[key]) || LOCALES[fallbackLocale][key] || key;
  // {var} interpolation
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      s = s.replace(new RegExp('\\{' + k + '\\}', 'g'), String(v));
    }
  }
  return s;
}

// Register a new locale at runtime — hook for a future translation bundle.
export function registerLocale(code: string, map: Record<string, string>) {
  LOCALES[code] = { ...(LOCALES[code] || {}), ...map };
}
