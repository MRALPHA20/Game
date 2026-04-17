// ── In-App Purchase Manager (Real Store Integration) ──────────────────
// Uses 'cordova-plugin-purchase' for real Google Play / Apple Store transactions.
// This is the robust solution for publishing to the Play Store.

import { loadSave, writeSave } from './Save.js';

interface ProductReward {
  gold?: number;
  gems?: number;
  items?: string[];
  unlockAll?: boolean;
  noAds?: boolean;
  levels?: number;
  skillPoints?: number;
}

interface ProductInfo {
  id: string;
  type: string;
  name: string;
  price: string;
  desc: string;
  reward: ProductReward;
}

const PRODUCTS: Record<string, ProductInfo> = {
  shadow_ronin_gems_50:   { id: 'shadow_ronin_gems_50',   type: 'consumable',     name: '50 Gems',        price: '$0.99', desc: 'A small pouch of gems',  reward: { gems: 50 } },
  shadow_ronin_gems_100:  { id: 'shadow_ronin_gems_100',  type: 'consumable',     name: '120 Gems',       price: '$1.99', desc: 'A handful of gems',      reward: { gems: 120 } },
  shadow_ronin_gems_500:  { id: 'shadow_ronin_gems_500',  type: 'consumable',     name: '650 Gems',       price: '$4.99', desc: 'A chest of gems',        reward: { gems: 650 } },
  shadow_ronin_gems_1500: { id: 'shadow_ronin_gems_1500', type: 'consumable',     name: '1,800 Gems',     price: '$9.99', desc: 'A vault of gems',        reward: { gems: 1800 } },
  shadow_ronin_gems_2500: { id: 'shadow_ronin_gems_2500', type: 'consumable',     name: '4,000 Gems',     price: '$19.99',desc: 'A king\'s hoard of gems', reward: { gems: 4000 } },
  shadow_ronin_gems_5000: { id: 'shadow_ronin_gems_5000', type: 'consumable',     name: '10,000 Gems',    price: '$49.99',desc: 'Legendary gem trove',     reward: { gems: 10000 } },
  shadow_ronin_xp_boost:  { id: 'shadow_ronin_xp_boost',  type: 'consumable',     name: 'XP Boost Pack',  price: '$4.99', desc: '+10 levels, +5 skill points', reward: { levels: 10, skillPoints: 5 } },
  shadow_ronin_starter:   { id: 'shadow_ronin_starter',   type: 'non-consumable', name: 'Starter Pack',   price: '$2.99', desc: '1,000 gold + Iron Katana', reward: { gold: 1000, items: ['iron_katana'] } },
  shadow_ronin_premium:   { id: 'shadow_ronin_premium',   type: 'non-consumable', name: 'Premium Pack',   price: '$14.99',desc: '5,000 gold + Shadow Blade + unlock all', reward: { gold: 5000, items: ['shadow_blade'], unlockAll: true } },
  shadow_ronin_no_ads:    { id: 'shadow_ronin_no_ads',    type: 'non-consumable', name: 'Remove Ads',     price: '$3.99', desc: 'Remove all advertisements forever', reward: { noAds: true } },
  shadow_ronin_elemental_pack: { id: 'shadow_ronin_elemental_pack', type: 'non-consumable', name: 'Elemental Pack', price: '$9.99', desc: '3,000 gold + Frost gear set', reward: { gold: 3000, items: ['frost_edge', 'frost_armor', 'frost_pendant'] } },
  shadow_ronin_dragon_pack:    { id: 'shadow_ronin_dragon_pack',    type: 'non-consumable', name: 'Dragon Pack',    price: '$14.99',desc: '5,000 gold + Dragon gear set', reward: { gold: 5000, items: ['dragon_fang', 'dragon_scale', 'dragon_heart'] } },
  shadow_ronin_god_pack:       { id: 'shadow_ronin_god_pack',       type: 'non-consumable', name: 'God Pack',       price: '$29.99',desc: '20,000 gold + Excalibur + God Cloth', reward: { gold: 20000, items: ['excalibur', 'god_cloth', 'infinity_crown'] } },
};

class IAPManager {
  store: any;
  isNative: boolean;
  initialized: boolean;
  listeners: ((id: string, p: ProductInfo) => void)[];
  products: Record<string, any>;
  purchasedNonConsumables: Set<string>;

  constructor() {
    this.store = null;
    this.isNative = false;
    this.initialized = false;
    this.listeners = [];
    this.products = {}; // Store product info from store
    this.purchasedNonConsumables = new Set();
  }

  async init() {
    // 1. Load local state for non-consumables
    const save = loadSave();
    if (save.purchases) {
      save.purchases.forEach((id: string) => this.purchasedNonConsumables.add(id));
    }

    // 2. Check for Native Environment
    if (typeof window !== 'undefined' && (window as any).CdvPurchase) {
      this.store = (window as any).CdvPurchase.store;
      this.isNative = true;
      this._setupStore();
    } else {
      if (import.meta.env?.DEV) console.log('[IAP] Browser mode — purchases are simulated');
      this.initialized = true;
    }
  }

  _setupStore() {
    const store = this.store;
    if (!store) return;
    const CdvPurchase = (window as any).CdvPurchase;

    // Register Products
    Object.values(PRODUCTS).forEach(p => {
      store.register({
        id: p.id,
        type: p.type === 'consumable' ? CdvPurchase.ProductType.CONSUMABLE : CdvPurchase.ProductType.NON_CONSUMABLE,
        platform: CdvPurchase.Platform.GOOGLE_PLAY,
      });
    });

    // Handle updates
    store.when().updated((p: any) => {
      this.products[p.id] = p;
    });

    // Handle approved transactions
    store.when().approved((transaction: any) => {
      if (import.meta.env?.DEV) console.log('[IAP] Transaction approved:', transaction.product.id);
      this._deliverPurchase(transaction.product.id);
      transaction.finish();
    });

    // Handle errors
    store.error((err: any) => {
      console.error('[IAP] Store error:', err.code, err.message);
    });

    // Initialize the store
    store.initialize([CdvPurchase.Platform.GOOGLE_PLAY])
      .then(() => {
        if (import.meta.env?.DEV) console.log('[IAP] Store initialized');
        this.initialized = true;
      })
      .catch((err: any) => {
        console.error('[IAP] Store init failed', err);
      });
  }

  // ── Purchase ──

  async purchase(productId: string) {
    if (!this.initialized) return { success: false, error: 'Store not ready' };

    if (!this.isNative) {
      return this._mockPurchase(productId);
    }

    const p = this.store.get(productId);
    if (!p) return { success: false, error: 'Product not found' };

    if (p.canPurchase) {
      try {
        await p.getOffer().order();
        return { success: true };
      } catch (err: any) {
        return { success: false, error: err.message };
      }
    }
    return { success: false, error: 'Cannot purchase product' };
  }

  _mockPurchase(productId: string) {
    this._deliverPurchase(productId);
    return { success: true, mock: true };
  }

  // ── Reward Delivery ──

  _deliverPurchase(productId: string) {
    const pInfo = PRODUCTS[productId];
    if (!pInfo) return;

    const save = loadSave();
    const isFirstPurchase = !save.purchases || save.purchases.length === 0;

    if (pInfo.type === 'non-consumable') {
      this.purchasedNonConsumables.add(productId);
      if (!save.purchases) save.purchases = [];
      if (!save.purchases.includes(productId)) save.purchases.push(productId);
    }

    const reward = pInfo.reward;
    if (reward.gold) save.gold += reward.gold;
    if (reward.gems) {
      const gemsToAdd = (reward.gems || 0) * (isFirstPurchase && reward.gems ? 2 : 1);
      save.gems = (save.gems || 0) + gemsToAdd;
    }
    if (reward.items) reward.items.forEach((id: string) => { if (!save.inventory.includes(id)) save.inventory.push(id); });
    if (reward.unlockAll) {
      save.premiumUnlocked = true;
      (save as any).allSkinsUnlocked = true;
    }
    if (reward.noAds) save.noAds = true;
    if (reward.levels) {
      for (let i = 0; i < reward.levels; i++) {
        save.level++;
        save.xpToNext = Math.floor(100 * Math.pow(1.2, save.level - 1));
      }
    }
    if (reward.skillPoints) save.skillPoints += reward.skillPoints;

    writeSave(save);
    if (isFirstPurchase && reward.gems) {
      console.log('[IAP] First purchase bonus applied — gems doubled');
    }
    this._notify(productId, pInfo);
  }

  // ── Utils ──

  isPurchased(productId: string) {
    return this.purchasedNonConsumables.has(productId);
  }

  getProducts() {
    return Object.keys(PRODUCTS).map(id => {
      const local = PRODUCTS[id];
      const p = this.products[id];
      return {
        ...local,
        id,
        name: p?.title || local.name || id,
        price: p?.offers?.[0]?.pricingPhases?.[0]?.formattedPrice || local.price || '---',
        desc: p?.description || local.desc || '',
      };
    });
  }

  onPurchase(callback: (id: string, p: ProductInfo) => void) { this.listeners.push(callback); }
  removePurchaseListener(callback: (id: string, p: ProductInfo) => void) { this.listeners = this.listeners.filter(cb => cb !== callback); }
  _notify(id: string, p: ProductInfo) { this.listeners.forEach(cb => cb(id, p)); }
}

const iap = new IAPManager();
export default iap;
export { PRODUCTS };
