// ── AdMob Manager ───────────────────────────────────────────────
import { AdMob, RewardAdPluginEvents, AdMobInitializationOptions } from '@capacitor-community/admob';

class AdManager {
  initialized: boolean;
  isNative: boolean;

  constructor() {
    this.initialized = false;
    this.isNative = false;
  }

  async init() {
    const windowAny = window as any;
    if (typeof window !== 'undefined' && windowAny.Capacitor && windowAny.Capacitor.isNativePlatform()) {
      this.isNative = true;
      try {
        await AdMob.initialize({
          requestTrackingAuthorization: true,
          testingDevices: [],
          initializeForTesting: true,
        } as AdMobInitializationOptions);
        this.initialized = true;
        console.log('[Ads] AdMob initialized');
      } catch (err) {
        console.warn('[Ads] AdMob init failed:', err);
      }
    } else {
      console.log('[Ads] Browser mode — ads are simulated');
    }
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
        console.log('[Ads] Showing mock rewarded ad...');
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
          console.log('[Ads] Reward earned:', reward);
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
