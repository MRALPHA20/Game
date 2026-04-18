// ── AdMob Manager ───────────────────────────────────────────────
import { Capacitor } from '@capacitor/core';

class AdManager {
  initialized: boolean;
  isNative: boolean;
  adMob: any;

  constructor() {
    this.initialized = false;
    this.isNative = false;
    this.adMob = null;
  }

  async init(personalized: boolean = false) {
    const windowAny = window as any;
    this.isNative = Capacitor.isNativePlatform();
    this.adMob = windowAny?.Capacitor?.Plugins?.AdMob ?? null;

    if (!this.isNative || !this.adMob) {
      // Browser/PWA or native build without AdMob plugin: reward flow is simulated.
      this.initialized = false;
      return;
    }

    try {
      await this.adMob.initialize({
        requestTrackingAuthorization: false, // iOS only — handle via GDPR dialog
        testingDevices: [],
        initializeForTesting: false,
        tagForChildDirectedTreatment: false,
        tagForUnderAgeOfConsent: false,
      });

      // Non-personalized ads for non-consented users
      if (!personalized) {
        try {
          await this.adMob.setRequestConfiguration?.({
            maxAdContentRating: 'T',
            tagForChildDirectedTreatment: false,
            tagForUnderAgeOfConsent: false,
          });
        } catch {}
      }

      this.initialized = true;
    } catch (err) {
      console.warn('[Ads] AdMob init failed:', err);
      this.initialized = false;
    }
  }

  /**
   * Show a rewarded video ad
   * @param {string} adId - The Ad Unit ID from AdMob console
   * @returns {Promise<boolean>} - True if reward should be granted
   */
  async showRewardAd(adId: string = 'ca-app-pub-3940256099942544/5224354917'): Promise<boolean> {
    if (!this.isNative || !this.adMob || !this.initialized) {
      // Simulation for dev
      return new Promise(resolve => {
        if (import.meta.env?.DEV) console.log('[Ads] Showing mock rewarded ad...');
        setTimeout(() => resolve(true), 250);
      });
    }

    try {
      await this.adMob.prepareRewardVideoAd({ adId });
      await this.adMob.showRewardVideoAd();
      return true;
    } catch (err) {
      console.error('[Ads] Error showing rewarded ad:', err);
      return false;
    }
  }
}

const ads = new AdManager();
export default ads;
