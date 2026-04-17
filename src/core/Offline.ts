// ── Offline Detection ────────────────────────────────────────────
// Lightweight wrapper around navigator.onLine + online/offline events.
// Call Offline.init(onStatusChange) once at boot. Use Offline.isOnline anywhere.

class OfflineManager {
  isOnline: boolean;
  private _listeners: ((online: boolean) => void)[] = [];

  constructor() {
    this.isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  }

  init(onStatusChange?: (online: boolean) => void) {
    if (typeof window === 'undefined') return;
    if (onStatusChange) this._listeners.push(onStatusChange);
    window.addEventListener('online',  () => this._set(true));
    window.addEventListener('offline', () => this._set(false));
  }

  private _set(online: boolean) {
    if (this.isOnline === online) return;
    this.isOnline = online;
    this._listeners.forEach(fn => { try { fn(online); } catch {} });
  }
}

const offline = new OfflineManager();
export default offline;
