// ── Google Play Games Services Manager ─────────────────────────
// Thin wrapper around a native Capacitor Play Games plugin (if installed),
// with a no-op fallback for web/dev builds and a local queue so calls made
// before sign-in still reach the backend eventually.
//
// BEFORE RELEASE:
//   1. Set PLACEHOLDER_MODE = false
//   2. Replace every 'CgkI_REPLACE_*' value with your real ID from
//      Play Console → Play Games Services → Achievements / Leaderboards
//   See ACHIEVEMENT_IDS.md for the full table of IDs to create.

// When true, all reportAchievement / submitScore calls are silently skipped.
// This prevents crashes during development before real Play Console IDs exist.
const PLACEHOLDER_MODE = true;

// Map internal game achievement IDs → Google Play Console achievement IDs.
const ACHIEVEMENT_MAP = {
  // Combat
  first_blood:       'CgkI_REPLACE_first_blood',
  warrior:           'CgkI_REPLACE_warrior',
  champion:          'CgkI_REPLACE_champion',
  legend:            'CgkI_REPLACE_legend',
  combo_3:           'CgkI_REPLACE_combo_3',
  combo_5:           'CgkI_REPLACE_combo_5',
  combo_10:          'CgkI_REPLACE_combo_10',
  // Arena
  arena_5:           'CgkI_REPLACE_arena_5',
  arena_10:          'CgkI_REPLACE_arena_10',
  arena_20:          'CgkI_REPLACE_arena_20',
  // Progression
  rich:              'CgkI_REPLACE_rich',
  collector:         'CgkI_REPLACE_collector',
  chapter1:          'CgkI_REPLACE_chapter1',
  chapter5:          'CgkI_REPLACE_chapter5',
  chapter10:         'CgkI_REPLACE_chapter10',
  level10:           'CgkI_REPLACE_level10',
  level25:           'CgkI_REPLACE_level25',
  // New: Tower
  tower_floor_25:    'CgkI_REPLACE_tower_floor_25',
  tower_floor_50:    'CgkI_REPLACE_tower_floor_50',
  tower_master:      'CgkI_REPLACE_tower_master',
  // New: Roguelike
  rogue_initiate:    'CgkI_REPLACE_rogue_initiate',
  rogue_hero:        'CgkI_REPLACE_rogue_hero',
  // New: Tournament
  tournament_winner: 'CgkI_REPLACE_tournament_winner',
  // New: Collection
  all_chars_unlocked:'CgkI_REPLACE_all_chars_unlocked',
  skin_collector_50: 'CgkI_REPLACE_skin_collector_50',
};

const LEADERBOARD_MAP: Record<string, string> = {
  arena_waves:      'CgkI_REPLACE_arena_waves',
  arena_score:      'CgkI_REPLACE_arena_score',
  tower_floor:      'CgkI_REPLACE_tower_floor',
  global_rankings:  'CgkI_REPLACE_global_rankings',
};

class PlayServicesManager {
  isSignedIn: boolean;
  isNative: boolean;
  plugin: any;
  _pendingQueue: (() => void)[];

  constructor() {
    this.isSignedIn = false;
    this.isNative = false;
    this.plugin = null;
    this._pendingQueue = []; // calls queued while waiting on sign-in
  }

  _resolvePlugin() {
    if (typeof window === 'undefined') return null;
    const plugins = (window as any).Capacitor?.Plugins || {};
    return plugins.GooglePlayGames || plugins.GameServices || null;
  }

  async init() {
    // In placeholder/dev mode we intentionally skip native sign-in to avoid
    // Play Games runtime errors before real Console IDs are configured.
    if (PLACEHOLDER_MODE) {
      this.isSignedIn = false;
      return;
    }

    if (typeof window !== 'undefined' && (window as any).Capacitor?.isNativePlatform?.()) {
      this.isNative = true;
      this.plugin = this._resolvePlugin();
      if (this.plugin) {
        if (import.meta.env?.DEV) console.log('[PlayServices] Native plugin detected');
        try {
          await this.signIn();
        } catch (e: any) {
          console.warn('[PlayServices] Sign-in deferred:', e?.message || e);
        }
      } else {
        if (import.meta.env?.DEV) console.log('[PlayServices] Native shell but no plugin installed');
      }
    }
    // Drain any calls queued before init finished
    this._drainQueue();
  }

  async signIn() {
    if (this.isSignedIn) return true;
    if (this.plugin?.signIn) {
      try {
        await this.plugin.signIn();
        this.isSignedIn = true;
        this._drainQueue();
        return true;
      } catch (e: any) {
        console.warn('[PlayServices] signIn failed', e);
        return false;
      }
    }
    // Web/dev fallback — pretend we're signed in so the UI behaves.
    this.isSignedIn = true;
    this._drainQueue();
    return true;
  }

  _drainQueue() {
    const q = this._pendingQueue;
    this._pendingQueue = [];
    q.forEach(fn => { try { fn(); } catch (e: any) { console.warn('[PlayServices] queued call failed', e); } });
  }

  _queueOrRun(fn: () => void) {
    if (!this.isSignedIn) {
      this._pendingQueue.push(fn);
      this.signIn();
      return;
    }
    fn();
  }

  async submitScore(leaderboardId: string, score: number) {
    if (PLACEHOLDER_MODE) return; // real IDs not yet configured
    const id = LEADERBOARD_MAP[leaderboardId] || leaderboardId;
    this._queueOrRun(() => {
      if (this.plugin?.submitScore) {
        this.plugin.submitScore({ leaderboardId: id, score }).catch((e: any) =>
          console.warn('[PlayServices] submitScore error', e));
      }
    });
  }

  async showLeaderboard(leaderboardId: string, onUnavailable?: () => void) {
    const id = LEADERBOARD_MAP[leaderboardId] || leaderboardId;
    if (import.meta.env?.DEV) console.log(`[PlayServices] showLeaderboard ${id}`);
    if (!await this.signIn()) { onUnavailable?.(); return; }
    if (this.plugin?.showLeaderboard) {
      this.plugin.showLeaderboard({ leaderboardId: id }).catch((e: any) =>
        console.warn('[PlayServices] showLeaderboard error', e));
    } else {
      onUnavailable?.();
    }
  }

  async unlockAchievement(achievementId: string) {
    if (PLACEHOLDER_MODE) return; // real IDs not yet configured
    const id = (ACHIEVEMENT_MAP as Record<string, string>)[achievementId] || achievementId;
    this._queueOrRun(() => {
      if (this.plugin?.unlockAchievement) {
        this.plugin.unlockAchievement({ achievementId: id }).catch((e: any) =>
          console.warn('[PlayServices] unlockAchievement error', e));
      }
    });
  }
}

const playServices = new PlayServicesManager();
export default playServices;
