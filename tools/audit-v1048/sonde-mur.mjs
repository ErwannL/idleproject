// v10.48 : sonde un mur de progression. Charge l'état final d'une simulation (DUMP_STATE=… node tools/sim-audit.mjs …),
// place le héros sur chaque étape demandée et joue N secondes : étape passée ou non, morts du héros, PV du boss restants.
//   node tools/audit-v1048/sonde-mur.mjs <etat.json> <étape>[,<étape>…] [secondes=240] [multPuissance=1]
import { simClock } from '../sim-clock.mjs';
import { readFileSync } from 'node:fs';
import { changeStage, createCombat, step, isBossStage, bossTierForStage } from '../../src/core/combat.js';
import { Rng } from '../../src/core/rng.js';
const [file, list, secs = '240'] = process.argv.slice(2);
const base = readFileSync(file, 'utf8');
for (const stage of list.split(',').map(Number)) {
  const state = JSON.parse(base);
  state.autoAdvance = true; state.bossRetry = null; state.dungeon = null; state.tower = null; state.challenge = null;
  state.maxStage = Math.max(state.maxStage, stage);
  let world = createCombat(state);
  changeStage(state, world, stage);
  world = createCombat(state);
  const rng = new Rng(7); const dt = 0.25; const t0 = Date.now();
  let passed = false, deaths = 0, bossMinPct = 100, passedAt = null, bossSeen = 0, rageMax = 0;
  for (let i = 0; i < Number(secs) / dt; i++) {
    simClock.set(t0 + i * dt * 1000);
    step(state, world, dt, rng);
    for (const e of world.events) { if (e.type === 'heroDeath') deaths++; }
    world.events.length = 0;
    for (const e of world.enemies) if (e.boss) { bossSeen = Math.max(bossSeen, e.age ?? 0); bossMinPct = Math.min(bossMinPct, 100 * e.hp / e.maxHp); }
    if (state.stage !== stage) { passedAt = Math.round(i * dt); passed = state.stage > stage; break; }
  }
  console.log(JSON.stringify({ stage, passed, boss: isBossStage(stage) ? bossTierForStage(stage) : '', passedAt, deaths, bossMinPct: Math.round(bossMinPct * 10) / 10, bossAge: Math.round(bossSeen) }));
}
