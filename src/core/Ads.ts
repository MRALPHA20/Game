// ── AdMob Manager ───────────────────────────────────────────────
import { AdMob, RewardAdPluginEvents, AdMobInitializationOptions } from '@capacitor-community/admob';

class AdManager {
  initialized: boolean;
  isNative: boolean;

  constructor() {
    this.initialized = false;
    this.isNative = false;
  }

  async init(personalized: boolean = false) {
    const windowAny = window as any;
    if (typeof window !== 'undefined' && windowAny.Capacitor && windowAny.Capacitor.isNativePlatform()) {
      this.isNative = true;
      try {
        await AdMob.initialize({
          requestTrackingAuthorization: false, // iOS only — handle via GDPR dialog
          testingDevices: [],
          initializeForTesting: false,
          tagForChildDirectedTreatment: false,
          tagForUnderAgeOfConsent: false,
        } as AdMobInitializationOptions);

        // Non-personalized ads for non-consented users
        if (!personalized) {
          try {
            await (AdMob as any).setRequestConfiguration?.({
              maxAdContentRating: 'T',
              tagForChildDirectedTreatment: false,
              tagForUnderAgeOfConsent: false,
            });
          } catch {}
        }

        this.initialized = true;
      } catch (err) {
        console.warn('[Ads] AdMob init failed:', err);
      }
    }
    // Browser/PWA: ads are simulated — no initialization needed
  }

  /**
   * Show a rewarded video ad
   * @param {string} adId - The Ad Unit ID from AdMob console
   * @returns {Promise<boolean>} - True if reward should be granted
   */
  async showRewardAd(adId: string = 'ca-app-pub-3940256099942544/5224354917'): Promise<boolean> {
    if (!this.isNative) {
      // Simulation for dev
      return new Promise(resolve => {
        if (import.meta.env?.DEV) console.log('[Ads] Showing mock rewarded ad...');
        setTimeout(() => {
          const confirmed = confirm('DEV: Watch full ad for reward?');
          resolve(confirmed);
        }, 500);
      });
    }

    try {
      await AdMob.prepareRewardVideoAd({ adId });
      
      return new Promise(async (resolve) => {
        let earned = false;

        let rewardListener: any, dismissListener: any, failedListener: any;

        rewardListener = await AdMob.addListener(RewardAdPluginEvents.Rewarded, (reward) => {
          if (import.meta.env?.DEV) console.log('[Ads] Reward earned:', reward);
          earned = true;
        });

        dismissListener = await AdMob.addListener(RewardAdPluginEvents.Dismissed, () => {
          if (rewardListener) rewardListener.remove();
          if (dismissListener) dismissListener.remove();
          if (failedListener) failedListener.remove();
          resolve(earned);
        });

        failedListener = await AdMob.addListener(RewardAdPluginEvents.FailedToLoad, (err) => {
          console.warn('[Ads] Ad failed to load:', err);
          if (rewardListener) rewardListener.remove();
          if (dismissListener) dismissListener.remove();
          if (failedListener) failedListener.remove();
          resolve(false);
        });

        await AdMob.showRewardVideoAd();
      });
    } catch (err) {
      console.error('[Ads] Error showing rewarded ad:', err);
      return false;
    }
  }
}

const ads = new AdManager();
export default ads;
