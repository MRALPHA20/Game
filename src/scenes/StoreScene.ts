// ── In-App Purchase Store Scene ──────────────────────────────────

import iap, { PRODUCTS } from '../core/IAP.js';
import { loadSave } from '../core/Save.js';

export default class StoreScene {
  game: any;
  time: number;
  message: string | null;
  messageTimer: number;

  constructor(game: any) {
    this.game = game;
    this.time = 0;
    this.message = null;
    this.messageTimer = 0;
  }

  update(dt: number) {
    this.time += dt;
    const r = this.game.renderer;
    const input = this.game.input;
    const W = r.W, H = r.H;
    const save = loadSave();

    r.drawRect(0, 0, W, H, '#080510');

    // Title
    r.drawText('TREASURE STORE', W / 2, 28, {
      size: 22, color: '#ffcc33', style: 'bold', font: 'monospace',
      shadow: '#ff8800', shadowBlur: 10,
    });
    r.drawText(`Your Gold: ${save.gold}`, W / 2, 52, {
      size: 13, color: '#ffaa44', font: 'monospace',
    });

    // Back button
    r.drawRoundRect(10, 10, 80, 32, 4, '#1a1008', '#664400', 0.7);
    r.drawText('< BACK', 50, 26, { size: 11, color: '#cc8844', font: 'monospace' });
    if (input.consumeTapInRegion(10, 10, 80, 32) || input.isKeyJustPressed('Escape')) {
      this.game.audio.play('menuSelect');
      this.game.changeScene('menu');
      return;
    }

    // ── Products ──
    const allProducts = (iap as any).getProducts();
    const consumables = allProducts.filter(p => p.type === 'consumable');
    const nonConsumables = allProducts.filter(p => p.type === 'non-consumable');

    const packW = Math.min(140, (W - 60) / 3);
    const packH = 110;
    const packStartX = (W - (consumables.length * (packW + 10) - 10)) / 2;
    const packY = 80;

    r.drawText('Gold Packs', W / 2, packY - 8, {
      size: 12, color: '#aa8844', font: 'monospace',
    });

    consumables.forEach((product, i) => {
      const px = packStartX + i * (packW + 10);
      const isHot = i === 1; // Middle pack is "best value"

      r.drawRoundRect(px, packY, packW, packH, 6,
        isHot ? '#1a1500' : '#0d0a05',
        isHot ? '#ffaa00' : '#665522', 0.9);

      if (isHot) {
        r.drawText('BEST VALUE', px + packW / 2, packY + 12, {
          size: 8, color: '#ffcc00', font: 'monospace', style: 'bold',
        });
      }

      // Gold icon
      r.drawText('⬡', px + packW / 2, packY + (isHot ? 35 : 28), {
        size: 22, color: '#ffcc33',
      });

      // Amount
      r.drawText(product.name, px + packW / 2, packY + (isHot ? 55 : 48), {
        size: 11, color: '#ffcc77', font: 'monospace', style: 'bold',
      });

      // Price button
      const btnY = packY + packH - 28;
      r.drawRoundRect(px + 10, btnY, packW - 20, 22, 4, '#2a1a00', '#ffaa33', 0.9);
      r.drawText(product.price, px + packW / 2, btnY + 11, {
        size: 11, color: '#ffffff', font: 'monospace', style: 'bold',
      });

      if (input.consumeTapInRegion(px + 10, btnY, packW - 20, 22)) {
        this.game.audio.play('menuSelect');
        this._purchase(product.id);
      }
    });

    // ── Special Packs (Non-consumables) ──
    const packs = nonConsumables;
    const specialY = packY + packH + 30;

    r.drawText('Special Offers', W / 2, specialY - 8, {
      size: 12, color: '#aa8844', font: 'monospace',
    });

    packs.forEach((product, i) => {
      const sy = specialY + i * 68;
      const purchased = (iap as any).isPurchased(product.id);
      const cardW = Math.min(340, W - 40);
      const cx = (W - cardW) / 2;

      r.drawRoundRect(cx, sy, cardW, 58, 6,
        purchased ? '#0a1508' : '#100a08',
        purchased ? '#338833' : '#886633', 0.9);

      // Name
      r.drawText(product.name, cx + 15, sy + 16, {
        size: 14, color: purchased ? '#44aa33' : '#ffcc66',
        style: 'bold', font: 'monospace', align: 'left',
      });

      // Description
      r.drawText(product.desc || '', cx + 15, sy + 36, {
        size: 10, color: '#998866', font: 'monospace', align: 'left',
      });

      // Price / status
      const btnX = cx + cardW - 85;
      const btnY2 = sy + 15;

      if (purchased) {
        r.drawText('OWNED', btnX + 35, btnY2 + 14, {
          size: 11, color: '#44aa33', font: 'monospace',
        });
      } else {
        r.drawRoundRect(btnX, btnY2, 70, 28, 4, '#2a1500', '#ff8833', 0.9);
        r.drawText(product.price, btnX + 35, btnY2 + 14, {
          size: 12, color: '#ffffff', font: 'monospace', style: 'bold',
        });
        if (input.consumeTapInRegion(btnX, btnY2, 70, 28)) {
          this.game.audio.play('menuSelect');
          this._purchase(product.id);
        }
      }
    });

    // Restore purchases button
    const restoreY = H - 50;
    r.drawText('Restore Purchases', W / 2, restoreY, {
      size: 11, color: '#665544', font: 'monospace',
    });
    if (input.consumeTapInRegion(W / 2 - 80, restoreY - 10, 160, 20)) {
      this.game.audio.play('menuSelect');
      (iap as any).restorePurchases();
      this._showMessage('Restoring purchases...');
    }

    // Feedback message
    if (this.message && this.messageTimer > 0) {
      this.messageTimer -= dt;
      const alpha = Math.min(1, this.messageTimer / 500);
      r.drawRoundRect(W / 2 - 120, H * 0.4, 240, 40, 8, '#1a2a10', '#44aa33', alpha);
      r.drawText(this.message, W / 2, H * 0.4 + 20, {
        size: 13, color: '#66ff44', font: 'monospace', alpha,
      });
    }
  }

  async _purchase(productId: string) {
    const result = await (iap as any).purchase(productId);
    if (result.success) {
      this.game.audio.play('victory');
      this._showMessage((result as any).mock ? 'Purchase simulated!' : 'Purchase complete!');
    } else {
      this._showMessage((result as any).error || 'Purchase failed');
    }
  }

  _showMessage(msg: string) {
    this.message = msg;
    this.messageTimer = 2000;
  }
}
