// v10.46 (audit v10.45, lot 1) : calibrage du conseil du boss au vrai moteur (repris de l'audit, scripts/tip-calib.mjs).
// N parties neuves, joueur « prudent » (meilleur objet + amélioration la plus rentable une fois par minute de jeu). Au premier
// conseil (2 défaites contre le même boss) : victoires sans rien changer (combat seul, héros en pleine vie, FIGHTS essais),
// victoires en suivant le conseil, PV du héros à l'arrivée du boss. Objectif : 0 conseil quand le boss est battable tel quel.
// Usage : node tools/audit-v1046/tip-calib.mjs [graines = 10] [minutes de jeu max = 90]
import { simClock } from '../sim-clock.mjs';
import { createNewState } from '../../src/core/state.js';
import { changeStage, createCombat, step } from '../../src/core/combat.js';
import { buyUpgradeBulk } from '../../src/core/economy.js';
import { equipBest, equipItem } from '../../src/core/inventory.js';
import { bestOpenUpgrade } from '../../src/core/guide.js';
import * as BT from '../../src/core/boss-tip.js';
import { Rng } from '../../src/core/rng.js';

const SEEDS = Number(process.argv[2] ?? 10), MAXMIN = Number(process.argv[3] ?? 90), FIGHTS = 6;
const dt = 0.1, clone = (o) => structuredClone(o);
function fight(state, stage, seed) {
  const s = clone(state); s.bossRetry = null; s.autoAdvance = false;
  const w = createCombat(s); w.recordEvents = true; const rng = new Rng(seed);
  changeStage(s, w, stage);
  for (let t = 0; t < 400; t += dt) {
    step(s, w, dt, rng);
    for (const e of w.events) if (e.type === 'heroDeath') return false;
    w.events.length = 0;
    if (s.maxStage > stage) return true;
  }
  return false;
}
const wins = (s, st, seed) => Array.from({ length: FIGHTS }, (_, k) => fight(s, st, seed * 100 + k)).filter(Boolean).length;
const out = [];
for (let seed = 1; seed <= SEEDS; seed++) {
  simClock.set(Date.UTC(2026, 11, 1));
  const state = createNewState(Date.UTC(2026, 11, 1), seed);
  const world = createCombat(state); const rng = new Rng(seed * 97);
  let next = 60, found = null, losses = 0, arrive = [];
  for (let t = 0; t < MAXMIN * 60 && !found; t += dt) {
    step(state, world, dt, rng);
    for (const e of world.events) {
      if (e.type === 'stage' && e.boss) arrive.push(Math.round((world.hero.hp / world.heroStats.maxHp) * 100));
      if (e.type === 'heroDeath' && e.boss) losses++;
    }
    world.events.length = 0;
    if (t >= next) { next += 60; equipBest(state); const b = bestOpenUpgrade(state); if (b) buyUpgradeBulk(state, b.key, '1'); }
    const tip = BT.bossTip(state);
    if (tip) found = { t, text: BT.bossTipText(state), tip: { ...tip }, stage: state.bossTip.stage };
  }
  if (!found) { out.push({ seed, wall: null, bossLosses: losses, arriveMin: Math.min(...arrive) }); console.error(JSON.stringify(out.at(-1))); continue; }
  const st = found.stage;
  const row = { seed, min: Math.round(found.t / 60), stage: st, text: found.text, kind: found.tip.kind, arriveMin: Math.min(...arrive) };
  row.asIs = wins(state, st, seed);
  if (found.tip.kind === 'upgrade') { const s = clone(state); buyUpgradeBulk(s, found.tip.key, String(found.tip.n)); row.followed = wins(s, st, seed); }
  else if (found.tip.kind === 'equip') { const s = clone(state); equipItem(s, found.tip.id); row.followed = wins(s, st, seed); }
  if (found.tip.kind === 'upgrade' && found.tip.n >= 2) { const s = clone(state); buyUpgradeBulk(s, found.tip.key, String(Math.floor(found.tip.n / 2))); row.halfText = BT.bossTipText(s); }
  out.push(row); console.error(JSON.stringify(row));
}
console.log(JSON.stringify(out, null, 1));
const walls = out.filter((r) => r.stage);
console.log(`Murs : ${walls.length}/${out.length} · conseils pour un boss battable tel quel (≥ ${FIGHTS / 2}/${FIGHTS}) : ${walls.filter((r) => r.asIs >= FIGHTS / 2).length} · conseil suivi gagnant (≥ ${FIGHTS / 2}/${FIGHTS}) : ${walls.filter((r) => r.followed >= FIGHTS / 2).length}/${walls.filter((r) => r.followed !== undefined).length}`);
