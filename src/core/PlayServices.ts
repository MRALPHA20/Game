// ── Google Play Games Services Manager ─────────────────────────
// Thin wrapper around a native Capacitor Play Games plugin (if installed),
// with a no-op fallback for web/dev builds and a local queue so calls made
// before sign-in still reach the backend eventually.
//
// Expected plugin global (any will be picked up):
//   window.Capacitor.Plugins.GooglePlayGames
//   window.Capacitor.Plugins.GameServices
//
// All methods are safe to call even if no plugin is installed.

// Map internal game achievement IDs → Google Play Console achievement IDs.
// Replace the right-hand string with your real Cgkx… ID from the Play Games
// Services console once the plugin is installed and the console is set up.
// See PLAYGAMES.md for setup instructions.
const ACHIEVEMENT_MAP = {
  first_blood: 'CgkI_REPLACE_first_blood',
  warrior:     'CgkI_REPLACE_warrior',
  champion:    'CgkI_REPLACE_champion',
  legend:      'CgkI_REPLACE_legend',
  combo_3:     'CgkI_REPLACE_combo_3',
  combo_5:     'CgkI_REPLACE_combo_5',
  combo_10:    'CgkI_REPLACE_combo_10',
  arena_5:     'CgkI_REPLACE_arena_5',
  arena_10:    'CgkI_REPLACE_arena_10',
  arena_20:    'CgkI_REPLACE_arena_20',
  rich:        'CgkI_REPLACE_rich',
  collector:   'CgkI_REPLACE_collector',
  chapter1:    'CgkI_REPLACE_chapter1',
  chapter5:    'CgkI_REPLACE_chapter5',
  chapter10:   'CgkI_REPLACE_chapter10',
  level10:     'CgkI_REPLACE_level10',
  level25:     'CgkI_REPLACE_level25',
};

const LEADERBOARD_MAP: Record<string, string> = {
  arena_waves:      'CgkI_REPLACE_arena_waves',
  arena_score:      'CgkI_REPLACE_arena_score',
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
    if (typeof window !== 'undefined' && (window as any).Capacitor?.isNativePlatform?.()) {
      this.isNative = true;
      this.plugin = this._resolvePlugin();
      if (this.plugin) {
        console.log('[PlayServices] Native plugin detected');
        try {
          await this.signIn();
        } catch (e: any) {
          console.warn('[PlayServices] Sign-in deferred:', e?.message || e);
        }
      } else {
        console.log('[PlayServices] Native shell but no plugin installed');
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
    const id = LEADERBOARD_MAP[leaderboardId] || leaderboardId;
    console.log(`[PlayServices] submitScore ${id}=${score}`);
    this._queueOrRun(() => {
      if (this.plugin?.submitScore) {
        this.plugin.submitScore({ leaderboardId: id, score }).catch((e: any) =>
          console.warn('[PlayServices] submitScore error', e));
      }
    });
  }

  async showLeaderboard(leaderboardId: string) {
    const id = LEADERBOARD_MAP[leaderboardId] || leaderboardId;
    console.log(`[PlayServices] showLeaderboard ${id}`);
    if (!await this.signIn()) return;
    if (this.plugin?.showLeaderboard) {
      this.plugin.showLeaderboard({ leaderboardId: id }).catch((e: any) =>
        console.warn('[PlayServices] showLeaderboard error', e));
    } else if (!this.isNative) {
      alert(`Leaderboard: ${leaderboardId}\n(Install a Play Games plugin to enable)`);
    }
  }

  async unlockAchievement(achievementId: string) {
    const id = (ACHIEVEMENT_MAP as Record<string, string>)[achievementId] || achievementId;
    console.log(`[PlayServices] unlockAchievement ${id}`);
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
