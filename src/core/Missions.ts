// ── Achievement & Mission System ─────────────────────────────────

import { loadSave, writeSave, addGems } from './Save.js';

export interface Mission {
  id: string;
  name: string;
  desc: string;
  goal: number;
  reward: number;
  type: 'achievement' | 'daily';
  category: 'combat' | 'progression' | 'style';
}

export const MISSIONS: Mission[] = [
  // Combat Achievements
  { id: 'first_blood', name: 'First Blood', desc: 'Defeat your first enemy.', goal: 1, reward: 5, type: 'achievement', category: 'combat' },
  { id: 'parry_master', name: 'Parry Master', desc: 'Perform 50 parries.', goal: 50, reward: 20, type: 'achievement', category: 'combat' },
  { id: 'dodge_king', name: 'Untouchable', desc: 'Perform 100 perfect dodges.', goal: 100, reward: 20, type: 'achievement', category: 'combat' },
  { id: 'combo_fanatic', name: 'Combo King', desc: 'Reach a 20-hit combo.', goal: 20, reward: 15, type: 'achievement', category: 'style' },
  
  // Progression
  { id: 'rogue_initiate', name: 'Rogue Apprentice', desc: 'Reach Floor 10 in Rogue Mode.', goal: 10, reward: 10, type: 'achievement', category: 'progression' },
  { id: 'rogue_hero', name: 'Rogue Legend', desc: 'Reach Floor 50 in Rogue Mode.', goal: 50, reward: 50, type: 'achievement', category: 'progression' },
  { id: 'pvp_warrior', name: 'Online Warrior', desc: 'Win 5 Online Versus matches.', goal: 5, reward: 25, type: 'achievement', category: 'combat' },
  
  // Dailies
  { id: 'daily_kills', name: 'Daily Slayer', desc: 'Defeat 10 enemies today.', goal: 10, reward: 5, type: 'daily', category: 'combat' },
  { id: 'daily_parry', name: 'Daily Deflector', desc: 'Perform 5 parries today.', goal: 5, reward: 5, type: 'daily', category: 'combat' },
];

export class MissionManager {
  updateProgress(id: string, amount: number = 1) {
    const save = loadSave() as any;
    if (!save.missionProgress) save.missionProgress = {};
    
    const mission = MISSIONS.find(m => m.id === id);
    if (!mission) return;

    const current = save.missionProgress[id] || 0;
    if (current >= mission.goal) return; // Already done

    save.missionProgress[id] = Math.min(mission.goal, current + amount);
    
    // Check for "Just Completed" notification potential
    if (save.missionProgress[id] === mission.goal) {
        console.log(`[Missions] Mission Accomplished: ${mission.name}`);
    }
    
    writeSave(save);
  }

  claimReward(id: string): boolean {
    const save = loadSave() as any;
    if (!save.missionProgress || !save.missionClaimed) {
        save.missionProgress = save.missionProgress || {};
        save.missionClaimed = save.missionClaimed || [];
    }

    const mission = MISSIONS.find(m => m.id === id);
    if (!mission) return false;

    const progress = save.missionProgress[id] || 0;
    const claimed = save.missionClaimed.includes(id);

    if (progress >= mission.goal && !claimed) {
        save.missionClaimed.push(id);
        writeSave(save);
        addGems(mission.reward);
        return true;
    }
    return false;
  }

  getMissions() {
    const save = loadSave() as any;
    const progress = save.missionProgress || {};
    const claimed = save.missionClaimed || [];

    return MISSIONS.map(m => ({
        ...m,
        current: progress[m.id] || 0,
        isCompleted: (progress[m.id] || 0) >= m.goal,
        isClaimed: claimed.includes(m.id)
    }));
  }
}

export const missions = new MissionManager();
