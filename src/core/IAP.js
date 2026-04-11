// ── In-App Purchase Manager ─────────────────────────────────────
// Handles Google Play Billing via Capacitor plugin.
// Falls back gracefully in browser (dev mode).
//
// Products:
//   - shadow_ronin_gems_100    (consumable)  $0.99  → 500 gold
//   - shadow_ronin_gems_500    (consumable)  $3.99  → 3000 gold
//   - shadow_ronin_gems_1500   (consumable)  $7.99  → 10000 gold
//   - shadow_ronin_starter     (non-consumable) $1.99 → Starter Pack (weapon + 1000 gold)
//   - shadow_ronin_premium     (non-consumable) $4.99 → Premium Pack (all chapters unlocked + 5000 gold + shadow blade)
//   - shadow_ronin_no_ads      (non-consumable) $2.99 → Remove Ads (if you add ads later)

import { loadSave, writeSave } from './Save.js';

const PRODUCTS = {
  shadow_ronin_gems_100: {
    id: 'shadow_ronin_gems_100',
    name: '500 Gold',
    desc: 'A pouch of gold coins',
    price: '$0.99',
    type: 'consumable',
    reward: { gold: 500 },
  },
  shadow_ronin_gems_500: {
    id: 'shadow_ronin_gems_500',
    name: '3,000 Gold',
    desc: 'A chest of gold coins',
    price: '$3.99',
    type: 'consumable',
    reward: { gold: 3000 },
  },
  shadow_ronin_gems_1500: {
    id: 'shadow_ronin_gems_1500',
    name: '10,000 Gold',
    desc: 'A vault of gold coins',
    price: '$7.99',
    type: 'consumable',
    reward: { gold: 10000 },
  },
  shadow_ronin_starter: {
    id: 'shadow_ronin_starter',
    name: 'Starter Pack',
    desc: 'Iron Katana + 1,000 Gold',
    price: '$1.99',
    type: 'non-consumable',
    reward: { gold: 1000, items: ['iron_katana'] },
  },
  shadow_ronin_premium: {
    id: 'shadow_ronin_premium',
    name: 'Premium Bundle',
    desc: 'Shadow Blade + 5,000 Gold + All Chapters',
    price: '$4.99',
    type: 'non-consumable',
    reward: { gold: 5000, items: ['shadow_blade'], unlockAll: true },
  },
  shadow_ronin_no_ads: {
    id: 'shadow_ronin_no_ads',
    name: 'Remove Ads',
    desc: 'Remove all advertisements forever',
    price: '$2.99',
    type: 'non-consumable',
    reward: { noAds: true },
  },
  // ── Additional store items ──
  shadow_ronin_gems_50: {
    id: 'shadow_ronin_gems_50',
    name: '200 Gold',
    desc: 'A handful of coins',
    price: '$0.49',
    type: 'consumable',
    reward: { gold: 200 },
  },
  shadow_ronin_gems_2500: {
    id: 'shadow_ronin_gems_2500',
    name: '25,000 Gold',
    desc: 'A king\'s ransom',
    price: '$14.99',
    type: 'consumable',
    reward: { gold: 25000 },
  },
  shadow_ronin_gems_5000: {
    id: 'shadow_ronin_gems_5000',
    name: '60,000 Gold',
    desc: 'Infinite wealth awaits',
    price: '$29.99',
    type: 'consumable',
    reward: { gold: 60000 },
  },
  shadow_ronin_warrior_pack: {
    id: 'shadow_ronin_warrior_pack',
    name: 'Warrior Pack',
    desc: 'Dragon Fang + Dragon Scale Armor + 2,000 Gold',
    price: '$3.99',
    type: 'non-consumable',
    reward: { gold: 2000, items: ['dragon_fang', 'dragon_scale'] },
  },
  shadow_ronin_ultimate: {
    id: 'shadow_ronin_ultimate',
    name: 'Ultimate Bundle',
    desc: 'Void Reaper + Void Plate + All Skins + 20,000 Gold',
    price: '$19.99',
    type: 'non-consumable',
    reward: { gold: 20000, items: ['void_reaper', 'void_plate'], unlockAll: true, unlockAllSkins: true },
  },
  shadow_ronin_xp_boost: {
    id: 'shadow_ronin_xp_boost',
    name: 'XP Mega Boost',
    desc: '+10 Levels instantly + 5 Skill Points',
    price: '$2.99',
    type: 'consumable',
    reward: { levels: 10, skillPoints: 5 },
  },
  shadow_ronin_skin_reaper: {
    id: 'shadow_ronin_skin_reaper',
    name: 'Shadow Reaper Skin',
    desc: 'Legendary skin: Death Incarnate',
    price: '$9.99',
    type: 'non-consumable',
    reward: { skin: 'shadow_reaper' },
  },
  shadow_ronin_skin_golden: {
    id: 'shadow_ronin_skin_golden',
    name: 'Golden Warrior Skin',
    desc: 'Legendary skin: The Gilded Champion',
    price: '$4.99',
    type: 'non-consumable',
    reward: { skin: 'golden_warrior' },
  },
};

class IAPManager {
  constructor() {
    this.isNative = false;
    this.plugin = null;
    this.products = PRODUCTS;
    this.purchasedNonConsumables = new Set();
    this.initialized = false;
    this.listeners = [];
  }

  async init() {
    // Load previously purchased non-consumables from save
    const save = loadSave();
    if (save.purchases) {
      save.purchases.forEach(id => this.purchasedNonConsumables.add(id));
    }

    // Native plugin only available on Android via Capacitor.
    // In browser, we skip the import entirely and use mock mode.
    this.isNative = false;
    if (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) {
      try {
        // Capacitor plugins are registered globally on the native bridge
        const { Plugins } = window.Capacitor;
        if (Plugins && Plugins.NativePurchases) {
          this.plugin = Plugins.NativePurchases;
          this.isNative = true;
          await this._setupNative();
        }
      } catch {
        this.isNative = false;
      }
    }
    if (!this.isNative) {
      console.log('[IAP] Browser mode — purchases are simulated for testing');
    }

    this.initialized = true;
  }

  async _setupNative() {
    if (!this.plugin) return;

    try {
      // Get available products from Google Play
      const productIds = Object.keys(PRODUCTS);
      const result = await this.plugin.getProducts({ productIds });

      // Update prices from store
      if (result?.products) {
        result.products.forEach(p => {
          if (PRODUCTS[p.productId]) {
            PRODUCTS[p.productId].price = p.price || PRODUCTS[p.productId].price;
          }
        });
      }

      // Check for unfinished transactions
      const unfinished = await this.plugin.getUnfinishedTransactions();
      if (unfinished?.transactions) {
        for (const tx of unfinished.transactions) {
          await this._deliverPurchase(tx.productId);
          await this.plugin.finishTransaction({ transactionId: tx.transactionId });
        }
      }

      // Restore previous non-consumable purchases
      await this.restorePurchases();
    } catch (err) {
      console.warn('[IAP] Setup error:', err);
    }
  }

  // ── Purchase a product ──

  async purchase(productId) {
    const product = PRODUCTS[productId];
    if (!product) return { success: false, error: 'Unknown product' };

    // Check if non-consumable already purchased
    if (product.type === 'non-consumable' && this.purchasedNonConsumables.has(productId)) {
      return { success: false, error: 'Already purchased' };
    }

    if (this.isNative) {
      return await this._nativePurchase(productId);
    } else {
      // Dev/browser mode — simulate purchase
      return this._mockPurchase(productId);
    }
  }

  async _nativePurchase(productId) {
    try {
      const result = await this.plugin.purchaseProduct({ productId });

      if (result?.transactionId) {
        await this._deliverPurchase(productId);
        await this.plugin.finishTransaction({ transactionId: result.transactionId });
        return { success: true };
      }
      return { success: false, error: 'Purchase cancelled' };
    } catch (err) {
      return { success: false, error: err.message || 'Purchase failed' };
    }
  }

  _mockPurchase(productId) {
    // In browser, just deliver the reward (for testing)
    this._deliverPurchase(productId);
    return { success: true, mock: true };
  }

  // ── Deliver rewards ──

  _deliverPurchase(productId) {
    const product = PRODUCTS[productId];
    if (!product) return;

    const save = loadSave();

    // Track non-consumable
    if (product.type === 'non-consumable') {
      this.purchasedNonConsumables.add(productId);
      if (!save.purchases) save.purchases = [];
      if (!save.purchases.includes(productId)) save.purchases.push(productId);
    }

    const reward = product.reward;

    // Gold
    if (reward.gold) {
      save.gold += reward.gold;
    }

    // Items
    if (reward.items) {
      reward.items.forEach(itemId => {
        if (!save.inventory.includes(itemId)) {
          save.inventory.push(itemId);
        }
      });
    }

    // Unlock all chapters
    if (reward.unlockAll) {
      save.premiumUnlocked = true;
    }

    // No ads flag
    if (reward.noAds) {
      save.noAds = true;
    }

    // Levels boost
    if (reward.levels) {
      for (let i = 0; i < reward.levels; i++) {
        save.level++;
        save.xpToNext = Math.floor(100 * Math.pow(1.2, save.level - 1));
      }
    }

    // Skill points
    if (reward.skillPoints) {
      save.skillPoints += reward.skillPoints;
    }

    // Unlock specific skin
    if (reward.skin) {
      if (!save.ownedSkins) save.ownedSkins = [];
      if (!save.ownedSkins.includes(reward.skin)) save.ownedSkins.push(reward.skin);
      save.selectedSkin = reward.skin;
    }

    // Unlock all skins
    if (reward.unlockAllSkins) {
      if (!save.ownedSkins) save.ownedSkins = [];
      // Import is not available here, so we store a flag
      save.allSkinsUnlocked = true;
    }

    writeSave(save);
    this._notify(productId, product);
  }

  // ── Restore purchases (non-consumables) ──

  async restorePurchases() {
    if (!this.isNative || !this.plugin) return;

    try {
      const result = await this.plugin.restorePurchases();
      if (result?.purchases) {
        result.purchases.forEach(p => {
          if (PRODUCTS[p.productId]?.type === 'non-consumable') {
            this._deliverPurchase(p.productId);
          }
        });
      }
    } catch (err) {
      console.warn('[IAP] Restore error:', err);
    }
  }

  // ── Helpers ──

  isPurchased(productId) {
    return this.purchasedNonConsumables.has(productId);
  }

  getProducts() {
    return Object.values(PRODUCTS);
  }

  getConsumables() {
    return Object.values(PRODUCTS).filter(p => p.type === 'consumable');
  }

  getNonConsumables() {
    return Object.values(PRODUCTS).filter(p => p.type === 'non-consumable');
  }

  onPurchase(callback) {
    this.listeners.push(callback);
  }

  _notify(productId, product) {
    this.listeners.forEach(cb => cb(productId, product));
  }
}

// Singleton
const iap = new IAPManager();
export default iap;
export { PRODUCTS };
