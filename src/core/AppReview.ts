// ── In-App Review ────────────────────────────────────────────────
// Thin wrapper around @capacitor-community/in-app-review.
// If the plugin is not installed, all calls silently no-op.
// The plugin can be added later with:
//   npm i @capacitor-community/in-app-review && npx cap sync

const MIN_REVIEW_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const STORAGE_KEY = 'sr_last_review_request';

class AppReviewManager {
  private _plugin(): any {
    return (typeof window !== 'undefined')
      ? (window as any).Capacitor?.Plugins?.InAppReview ?? null
      : null;
  }

  /** Request an in-app review if allowed by the platform rate limit + our own throttle. */
  async requestReview(reason: string = '') {
    const plugin = this._plugin();
    if (!plugin?.requestReview) {
      if (import.meta.env?.DEV) console.log(`[AppReview] Plugin not available (reason: ${reason})`);
      return;
    }

    // Throttle: do not ask more than once per 7 days
    const lastStr = localStorage.getItem(STORAGE_KEY);
    const last = lastStr ? parseInt(lastStr, 10) : 0;
    if (Date.now() - last < MIN_REVIEW_INTERVAL_MS) {
      if (import.meta.env?.DEV) console.log('[AppReview] Throttled — too recent');
      return;
    }

    try {
      await plugin.requestReview();
      localStorage.setItem(STORAGE_KEY, Date.now().toString());
      if (import.meta.env?.DEV) console.log(`[AppReview] Requested (reason: ${reason})`);
    } catch (e: any) {
      console.warn('[AppReview] requestReview error', e);
    }
  }
}

const appReview = new AppReviewManager();
export default appReview;
