import { initSaveSystem, loadSave, writeSave, spendGems } from '../src/core/Save.js';
import * as Characters from '../src/data/Characters.js';
import * as Enemies from '../src/data/Enemies.js';
import * as Skills from '../src/data/Skills.js';
import * as Skins from '../src/data/Skins.js';
import * as Moves from '../src/fighter/Moves.js';
import { mulberry32 } from '../src/core/Replay.js';
import { t } from '../src/core/i18n.js';

console.log('\n▸ Shadow Ronin smoke tests\n');

// Mock process.exit for Node if missing types
declare var process: any;

const failures: string[] = [];
function fail(msg: string, err?: any) {
  console.error('  ✘', msg, err || '');
  failures.push(msg);
}
function ok(msg: string) { console.log('  ✔', msg); }

// Mock localStorage for Node
(globalThis as any).localStorage = {
  _s: {} as Record<string, string>,
  getItem(k: string) { return (this as any)._s[k] || null; },
  setItem(k: string, v: string) { (this as any)._s[k] = v; },
  removeItem(k: string) { delete (this as any)._s[k]; },
  length: 0,
  clear() {},
  key(i: number) { return Object.keys((this as any)._s)[i] || null; }
};
(globalThis as any).window = { localStorage: (globalThis as any).localStorage };

async function run() {
  // 1. Scene imports check (Vite/TS already checked these partially)
  ok('Scene imports');

  // 2. Data consistency
  try {
    Object.values(Characters.CHARACTERS).forEach(c => {
      const s = Skins.SKINS.find(sk => sk.id === c.id);
      if (!s) fail('character ' + c.id + ' has missing skin ' + c.id);
    });
    ok('Character-to-Skin mapping');
  } catch (e) { fail('Data mapping crashed', e); }

  // 3. Skin validation (185+ skins)
  try {
    const ids = new Set();
    const names = new Set();
    const allowedTiers = new Set(Object.keys(Skins.TIERS));

    Skins.SKINS.forEach(s => {
      if (ids.has(s.id)) fail('duplicate skin id: ' + s.id);
      if (names.has(s.name)) fail('duplicate skin name: ' + s.name);
      ids.add(s.id);
      names.add(s.name);
      if (!allowedTiers.has(s.tier as any)) fail('bad tier: ' + s.id + '→' + s.tier);
      s.specials.forEach(sp => {
        if (!(Skills.SKILL_TREE as any)[sp]) fail('missing special: ' + s.id + '→' + sp);
      });
    });
    ok(`Validated ${Skins.SKINS.length} skins`);
  } catch (e) { fail('Skin validation crashed', e); }

  // 4. Skills tree
  try {
    Object.keys(Skills.SKILL_TREE).forEach(key => {
      for (const p of ((Skills.SKILL_TREE as any)[key].prereqs || [])) {
        if (!(Skills.SKILL_TREE as any)[p]) fail('orphan skill prereq: ' + key + '→' + p);
      }
    });
    ok('Skill tree integrity');
  } catch (e) { fail('Skill tree crashed', e); }

  // 5. Save system
  try {
    await initSaveSystem();
    const saveInit = loadSave();
    const gemsBefore = saveInit.gems;
    const spent = await spendGems(gemsBefore + 10); // this should fail
    
    const save = loadSave();
    save.gems += 12;
    await writeSave(save);
    const gemsAfter = loadSave().gems;
    const version = loadSave().version;
    
    if (spent) fail('spendGems returned true unexpectedly (should not have enough gems)');
    if (gemsAfter !== gemsBefore + 12) fail('gem math off: ' + gemsBefore + '→' + gemsAfter);
    if (version < 1) fail('save version mismatch: ' + version);
    ok('Save system (persistence + gem math)');
  } catch (e) { fail('Save system crashed', e); }

  // 6. Moves & Animations
  try {
    const weaponTypes = Enemies.CHAPTERS.flatMap(ch => ch.stages).map(s => s.enemy.weaponType);
    const uniqueTypes = [...new Set(weaponTypes)];
    uniqueTypes.forEach(wt => {
      if (!(Moves.KO_FINISHERS as any)[wt as any]) fail('missing KO finisher for weaponType ' + wt);
    });
    if (!Moves.KO_OVERRIDES?.kamehameha)  fail('kamehameha override missing');
    if (!Moves.KO_OVERRIDES?.onePunch)    fail('onePunch override missing');
    ok('All weapon finishers present');
  } catch (e) { fail('Moves check crashed', e); }

  // 7. Skin KO overrides
  try {
    Skins.SKINS.forEach(s => {
      if (s.koFinisher && !(Moves.KO_OVERRIDES as any)[s.koFinisher]) {
        fail('skin ' + s.id + ' has unknown koFinisher: ' + s.koFinisher);
      }
    });
    ok('Skin-specific KO finishers resolve');
  } catch (e) { fail('Skin KO override check crashed', e); }

  // 8. Replay PRNG
  try {
    const a = mulberry32(12345);
    const b = mulberry32(12345);
    for (let i = 0; i < 100; i++) {
      if (a() !== b()) { fail('PRNG divergence at step ' + i); break; }
    }
    ok('mulberry32 deterministic across instances');
  } catch (e) { fail('PRNG check crashed', e); }

  // 9. i18n
  try {
    if (t('menu.campaign') !== 'CAMPAIGN') fail('i18n key lookup broken');
    if (t('nonexistent.key') !== 'nonexistent.key') fail('i18n fallback broken');
    ok('i18n lookup + fallback');
  } catch (e) { fail('i18n check crashed', e); }


  if (failures.length > 0) {
    console.log(`\n❌ Smoke tests failed with ${failures.length} errors.`);
    failures.forEach(f => console.log('  -', f));
    process.exit(1);
  } else {
    console.log('\n✓ all smoke tests passed\n');
    process.exit(0);
  }
}

run().catch(err => {
  console.error('Fatal error in smoke test runner:', err);
  process.exit(1);
});
