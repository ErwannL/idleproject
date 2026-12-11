// v10.45 (audit v10.43, prompt 3, point 1) : le conseil du boss fait-il passer le mur ? Vérification avec le vrai moteur.
// N parties neuves (graines). Un joueur « prudent » : il équipe le meilleur objet et achète l'amélioration la plus rentable
// seulement une fois par minute de jeu (il ne dépense pas tout : c'est ce qui crée le mur). Dès que le jeu donne un conseil
// (2 défaites contre le même boss), on copie la partie en deux :
//   A) le joueur SUIT le conseil (achète les niveaux, équipe l'objet, ou farme 3 min), puis retente le boss ;
//   B) le joueur retente tout de suite, sans rien changer (témoin).
// On compte les boss battus dans les 2 cas (combat simulé jusqu'à victoire ou défaite, 120 s de jeu au plus).
// Usage : node tools/audit-v1045/mur.mjs [graines = 12] [minutes de jeu max = 90]
import { simClock } from '../sim-clock.mjs';
import { createNewState } from '../../src/core/state.js';
import { changeStage, createCombat, isBossStage, step } from '../../src/core/combat.js';
import { buyUpgradeBulk } from '../../src/core/economy.js';
import { equipBest } from '../../src/core/inventory.js';
import { bestOpenUpgrade } from '../../src/core/guide.js';
import { bossTip, bossTipText, BOSS_TIP } from '../../src/core/boss-tip.js';
import { Rng } from '../../src/core/rng.js';
import { equipItem } from '../../src/core/inventory.js';

const SEEDS = Number(process.argv[2] ?? 12);
const MAXMIN = Number(process.argv[3] ?? 90);
const dt = 0.1;
const clone = (o) => structuredClone(o);

function fight(state, stage, seed) {
  const s = clone(state); s.bossRetry = null; s.autoAdvance = false;
  const w = createCombat(s); w.recordEvents = true; const rng = new Rng(seed);
  changeStage(s, w, stage);
  for (let t = 0; t < 120; t += dt) {
    step(s, w, dt, rng);
    for (const e of w.events) { if (e.type === 'heroDeath') return false; }
    w.events.length = 0;
    if (s.stage > stage || s.maxStage > stage) return true;
  }
  return false;
}
function farm(state, seconds, seed) {
  const s = clone(state); const w = createCombat(s); const rng = new Rng(seed);
  for (let t = 0; t < seconds; t += dt) { step(s, w, dt, rng); w.events.length = 0; }
  return s;
}

const rows = [];
for (let seed = 1; seed <= SEEDS; seed++) {
  simClock.set(Date.UTC(2026, 11, 1));
  const state = createNewState(Date.UTC(2026, 11, 1), seed);
  let world = createCombat(state); const rng = new Rng(seed * 97);
  let nextShop = 60; let found = null;
  for (let t = 0; t < MAXMIN * 60 && !found; t += dt) {
    step(state, world, dt, rng); world.events.length = 0;
    if (t >= nextShop) { nextShop += 60; equipBest(state); const b = bestOpenUpgrade(state); if (b) buyUpgradeBulk(state, b.key, '1'); }
    const tip = bossTip(state);
    if (tip && state.bossTip.losses >= BOSS_TIP.afterLosses) found = { t, text: bossTipText(state), tip: { ...tip }, stage: state.bossTip.stage };
  }
  if (!found) { rows.push({ seed, wall: null }); continue; }
  // A) suivre le conseil
  let a = clone(state);
  if (found.tip.kind === 'upgrade') buyUpgradeBulk(a, found.tip.key, String(found.tip.n));
  else if (found.tip.kind === 'equip') equipItem(a, found.tip.id);
  else a = farm(a, BOSS_TIP.hideSeconds, seed);
  if (found.tip.kind === 'farm') { const b = bestOpenUpgrade(a); for (let i = 0; i < 200 && bestOpenUpgrade(a); i++) { const x = bestOpenUpgrade(a); if (!buyUpgradeBulk(a, x.key, '1')) break; } }
  const winsA = [1, 2, 3].filter((k) => fight(a, found.stage, seed * 10 + k)).length;
  const winsB = [1, 2, 3].filter((k) => fight(state, found.stage, seed * 10 + k)).length;
  rows.push({ seed, wallMin: Math.round(found.t / 60), stage: found.stage, boss: isBossStage(found.stage), text: found.text, followed: `${winsA}/3`, control: `${winsB}/3` });
}
console.log(JSON.stringify(rows, null, 1));
const w = rows.filter((r) => r.followed);
console.log(`Murs trouvés : ${w.length}/${rows.length} · boss battus en suivant le conseil : ${w.reduce((n, r) => n + Number(r.followed[0]), 0)}/${w.length * 3} · sans le suivre : ${w.reduce((n, r) => n + Number(r.control[0]), 0)}/${w.length * 3}`);
