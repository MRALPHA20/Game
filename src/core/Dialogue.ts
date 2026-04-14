// ── Dynamic Narrative System ─────────────────────────────────────

import Renderer from './Renderer.js';

export interface DialogueNode {
  speaker: string;
  text: string;
  side: 'left' | 'right';
  portrait?: string;
}

export class DialogueManager {
  private queue: DialogueNode[] = [];
  private current: DialogueNode | null = null;
  private charIdx: number = 0;
  private timer: number = 0;
  private speed: number = 30; // ms per char
  
  onComplete: (() => void) | null = null;

  start(nodes: DialogueNode[], onComplete?: () => void) {
    this.queue = [...nodes];
    this.onComplete = onComplete || null;
    this._next();
  }

  update(dt: number) {
    if (!this.current) return;

    this.timer += dt;
    if (this.timer >= this.speed) {
        this.timer = 0;
        if (this.charIdx < this.current.text.length) {
            this.charIdx++;
        }
    }
  }

  next() {
    if (!this.current) return;
    if (this.charIdx < this.current.text.length) {
        this.charIdx = this.current.text.length;
        return;
    }
    this._next();
  }

  private _next() {
    if (this.queue.length === 0) {
        this.current = null;
        if (this.onComplete) this.onComplete();
        return;
    }
    this.current = this.queue.shift()!;
    this.charIdx = 0;
    this.timer = 0;
  }

  draw(r: Renderer) {
    if (!this.current) return;

    const W = r.W, H = r.H;
    const boxH = 100 * r.scale;
    const boxY = H - boxH - 20 * r.scale;
    const boxW = W * 0.8;
    const boxX = (W - boxW) / 2;

    // Background box
    r.drawRoundRect(boxX, boxY, boxW, boxH, 10, 'rgba(0,0,0,0.85)', '#00ffff', 1);

    // Speaker Name
    r.drawText(this.current.speaker, boxX + 20 * r.scale, boxY - 15 * r.scale, {
        size: 14 * r.scale, color: '#00ffff', style: 'bold', align: 'left'
    });

    // Text
    const displayedText = this.current.text.substring(0, this.charIdx);
    r.drawText(displayedText, boxX + 20 * r.scale, boxY + 25 * r.scale, {
        size: 16 * r.scale, color: '#fff', align: 'left', baseline: 'top'
    });

    // Portraits (simple circles for now)
    const px = this.current.side === 'left' ? boxX : boxX + boxW;
    const py = boxY - 20 * r.scale;
    r.drawCircle(px, py, 30 * r.scale, '#111', 1);
    r.drawCircle(px, py, 28 * r.scale, this.current.side === 'left' ? '#00ccff' : '#ff3366', 0.5);
  }

  isActive() {
    return this.current !== null;
  }
}

export const dialogue = new DialogueManager();
