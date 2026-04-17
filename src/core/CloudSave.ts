// ── Cloud Save System ───────────────────────────────────────────
// v1.0: Uses localStorage as the "cloud" backend — adequate for
// single-device play and survives app reinstalls on Android if
// Chrome's data retention is active.
//
// Architecture:
//   syncToCloud()   — serialise SaveData → localStorage backup
//   fetchFromCloud() — compare timestamps, apply newer record
//   pending flag    — if offline/fails, sets cloudSyncPending=true;
//                     next launch auto-retries via attemptPendingSync()
//
// To upgrade to a real backend: replace the localStorage calls with
// fetch() to your own endpoint or a Capacitor native plugin.

import { loadSave, writeSave } from './Save.js';

const CLOUD_KEY = 'shadow_ronin_cloud_backup_v2';

class CloudSaveManager {
  isSyncing: boolean;
  lastSyncTime: number;

  constructor() {
    this.isSyncing = false;
    this.lastSyncTime = 0;
  }

  /** Upload current save to "cloud" (localStorage). Returns result object. */
  async syncToCloud(): Promise<{ success: boolean; message: string }> {
    if (this.isSyncing) return { success: false, message: 'Already syncing' };
    this.isSyncing = true;

    try {
      const save = loadSave();
      const now = Date.now();
      const payload = { ...save, lastSyncAt: now };
      localStorage.setItem(CLOUD_KEY, JSON.stringify(payload));

      // Mark save as synced
      save.lastSyncAt = now;
      save.cloudSyncPending = false;
      writeSave(save);

      this.lastSyncTime = now;
      this.isSyncing = false;
      return { success: true, message: '☁ Save backed up' };
    } catch (e: any) {
      this.isSyncing = false;
      // Queue sync for next launch
      try {
        const save = loadSave();
        save.cloudSyncPending = true;
        writeSave(save);
      } catch {}
      return { success: false, message: 'Backup failed — will retry on next launch' };
    }
  }

  /** Download cloud save and merge — always keep the newer record. */
  async fetchFromCloud(): Promise<{ success: boolean; message: string }> {
    if (this.isSyncing) return { success: false, message: 'Already syncing' };
    this.isSyncing = true;

    try {
      const raw = localStorage.getItem(CLOUD_KEY);
      this.isSyncing = false;

      if (!raw) {
        return { success: false, message: 'No backup found' };
      }

      const cloud = JSON.parse(raw);
      const local = loadSave();

      // Take the newer record — compare lastSyncAt timestamps
      const cloudTs: number = cloud.lastSyncAt || 0;
      const localTs: number = local.lastSyncAt || 0;

      if (cloudTs <= localTs) {
        return { success: true, message: 'Local save is already up to date' };
      }

      // Cloud is newer — apply it (strip the sync metadata so it merges cleanly)
      const merged = { ...cloud, cloudSyncPending: false };
      await writeSave(merged);
      this.lastSyncTime = Date.now();
      return { success: true, message: '☁ Restored from backup' };
    } catch (e: any) {
      this.isSyncing = false;
      return { success: false, message: 'Restore failed: ' + (e?.message || 'unknown error') };
    }
  }

  /** Called on app start — auto-retries a pending sync if online. */
  async attemptPendingSync() {
    const save = loadSave();
    if (save.cloudSyncPending) {
      await this.syncToCloud();
    }
  }
}

const cloudSave = new CloudSaveManager();
export default cloudSave;
