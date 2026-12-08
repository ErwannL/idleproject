// v10.39 (agent 7) : plaisir de jeu et économie du grand événement.
//   1) l'or de l'événement suit la progression (montant fixe = plancher, sinon X minutes de gain d'or) ;
//   2) résumé du jour en haut du hub (festToday) ;
//   3) World Boss du mois : 5 meilleurs essais et record (eventBossTop, finishEventBoss) ;
//   4) Brèche aux monstres de la région du mois, montrée dans la scène de l'Expédition (riftFoesOf, riftPreview) ;
//   5) courbe du gardien de l'Expédition (guardianV2) vérifiée sur 3 comptes simulés.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resetLive } from '../src/core/live.js';
import { createNewState, sanitizeState } from '../src/core/state.js';
import { claimFestMission, currentFest, festFight, festGoldFor, festGoldMinutes, festGoldPerMinute, festMissionList, festMissions,
  festRecord, festScaleGive, festToday, guardianPart, riftFight, riftFoesOf, riftPick, riftPreview, riftStatus, startRift } from '../src/core/fest.js';
import { claimSurvivalWave, survivalStatus } from '../src/core/event-survival.js';
import { BOSS_TOP, eventBossStatus, eventBossTop, finishEventBoss, startEventBoss } from '../src/core/event-boss.js';
import { FEST_MISSIONS, FEST_RULES } from '../src/data/fest.js';
import { SURVIVAL_REWARDS } from '../src/data/event-survival.js';
import { BOSSES, ENEMIES } from '../src/data/enemies.js';
import { trackMissions } from '../src/core/missions.js';
import { starsFor } from '../src/core/event-expedition.js';

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
const D3 = at(2027, 1, 3);
const fresh = (stage = 1) => { resetLive(); const s = createNewState(at(2026, 12, 30)); s.maxStage = stage; return s; };
const endgame = () => { resetLive(); return sanitizeState(JSON.parse(readFileSync(new URL('./fixtures/endgame.json', import.meta.url), 'utf8'))); };
const strong = { dps: 1e12, hpOf: () => 1 };
const unlock = (s, t) => { for (let n = 1; n <= 30; n += 1) festFight(s, n, strong, t); };
const find = (s, id, t) => festMissionList(festMissions(s, t)).find((m) => m.id === id);

// ---- 1) Or ----------------------------------------------------------------------------------------------------------
test('or : un débutant garde le montant fixe, un compte avancé reçoit des minutes de son gain d\'or', () => {
  assert.deepEqual(FEST_RULES.gold, { killsPerMinute: 20, minutesPer10k: 15 });
  assert.equal(festGoldMinutes(20000), 30);
  assert.equal(festGoldMinutes(50000), 75);
  const s = fresh(1);
  assert.equal(festGoldFor(s, 20000), 20000, 'débutant : le plancher');
  assert.equal(festGoldFor(s, 0), 0);
  const e = endgame();
  const per = festGoldPerMinute(e);
  assert.ok(per > 1e15, `fin de jeu : ${per}`);
  assert.equal(festGoldFor(e, 20000), Math.floor(30 * per));
  assert.ok(festGoldFor(e, 20000) > 1e3 * 20000, 'en fin de jeu, l\'or n\'est plus négligeable');
  // l'or suit l'étape de la partie
  assert.ok(festGoldPerMinute(fresh(120)) > festGoldPerMinute(fresh(60)) * 10);
  assert.ok(Number.isFinite(festGoldPerMinute(fresh(5000))));
  // rien d'autre ne change dans la récompense
  assert.deepEqual(festScaleGive(e, { gems: 5 }), { gems: 5 });
  assert.deepEqual(Object.keys(festScaleGive(e, { gold: 50000, shards: 200 })).sort(), ['gold', 'shards']);
});

test('or : la mission « 10 % du World Boss » affiche et verse le même or, à l\'échelle du joueur', (ctx) => {
  ctx.mock.timers.enable({ apis: ['Date'], now: D3 });
  assert.equal(FEST_MISSIONS.grand.boss.find((m) => m.id === 'b_10').give.gold, 20000, 'la donnée reste le plancher');
  const s = fresh(120);
  const m0 = find(s, 'b_10', D3);
  assert.equal(m0.give.gold, festGoldFor(s, 20000));
  assert.equal(m0.goldMinutes, 30);
  assert.equal(m0.goldBase, 20000);
  assert.ok(m0.give.gold > 20000);
  trackMissions(s, 'boss_damage', Math.ceil(eventBossStatus(s, D3).hpMax * 0.1));
  const want = find(s, 'b_10', D3).give.gold;
  const g0 = s.gold;
  assert.ok(claimFestMission(s, 'b_10', D3));
  assert.equal(s.gold - g0, want);
  assert.equal(FEST_MISSIONS.grand.boss.find((m) => m.id === 'b_10').give.gold, 20000, 'la donnée n\'est pas modifiée');
});

test('or : palier 10 de la Survie à l\'échelle du joueur (affiché = versé)', (ctx) => {
  ctx.mock.timers.enable({ apis: ['Date'], now: D3 });
  const s = fresh(120);
  const r10 = survivalStatus(s, D3).rewards.find((r) => r.wave === 10);
  assert.equal(r10.goldMinutes, 75);
  assert.equal(r10.give.gold, festGoldFor(s, SURVIVAL_REWARDS[10].gold));
  assert.equal(r10.give.shards, SURVIVAL_REWARDS[10].shards);
  festRecord(s, D3).fest.survival.best = 12;
  const g0 = s.gold;
  assert.ok(claimSurvivalWave(s, 10, D3));
  assert.equal(s.gold - g0, r10.give.gold);
  assert.equal(SURVIVAL_REWARDS[10].gold, 50000, 'donnée inchangée');
});

// ---- 2) Résumé du jour ----------------------------------------------------------------------------------------------
test('résumé du jour : ce qui reste, chaque élément mène à son onglet, puis « Tout est fait »', (ctx) => {
  ctx.mock.timers.enable({ apis: ['Date'], now: D3 });
  const s = fresh(100);
  unlock(s, D3); // la Carte finie : le World Boss du mois est ouvert
  const t = festToday(s, D3);
  const ids = t.items.map((i) => i.id);
  assert.deepEqual(ids.filter((i) => ['boss', 'survival', 'rift'].includes(i)), ['boss', 'survival', 'rift'], 'ordre : boss, Survie, Brèche');
  const boss = t.items.find((i) => i.id === 'boss');
  assert.deepEqual([boss.tab, boss.n, boss.of, boss.label], ['boss', 3, 3, '3/3 essais de boss']);
  assert.equal(t.items.find((i) => i.id === 'survival').label, '3 Survie');
  assert.equal(t.items.find((i) => i.id === 'rift').label, '2 entrées de Brèche');
  for (const i of t.items) assert.match(i.tab, /^(boss|survival|rift|challenges|missions)$/);
  assert.match(t.text, /^Aujourd'hui : 3\/3 essais de boss · 3 Survie · 2 entrées de Brèche/);
  assert.equal(t.done, false);
  // un essai de boss : 2/3
  const set = startEventBoss(s, () => 1000, D3);
  finishEventBoss(s, set, { damage: 10 }, D3);
  assert.equal(festToday(s, D3).items.find((i) => i.id === 'boss').label, '2/3 essais de boss');
  // tout fait : essais, Survie, Brèche, défis tentés, missions récupérées
  const rec = festRecord(s, D3);
  rec.fest.boss14.used = 3;
  survivalStatus(s, D3);
  rec.fest.survival.tries = 99;
  riftStatus(s, D3);
  rec.fest.rift.stock = 0;
  for (const id of Object.keys(rec.fest.exp?.challenges?.best ?? {})) rec.fest.exp.challenges.best[id] = 0;
  rec.fest.exp.challenges.done = ['mages_only', 'no_healer', 'sixty', 'frozen_boss', 'blessed_run'];
  for (const m of festMissionList(festMissions(s, D3)).filter((x) => x.ready)) claimFestMission(s, m.id, D3);
  const done = festToday(s, D3);
  assert.deepEqual(done.items, []);
  assert.equal(done.done, true);
  assert.equal(done.text, 'Tout est fait pour aujourd\'hui ✓');
});

test('résumé du jour : singulier, défi jamais tenté, hors fête et pendant l\'échange', (ctx) => {
  ctx.mock.timers.enable({ apis: ['Date'], now: D3 });
  const s = fresh(100);
  const rec = festRecord(s, D3);
  riftStatus(s, D3);
  rec.fest.rift.stock = 1;
  survivalStatus(s, D3);
  rec.fest.survival.tries = 2;
  const t = festToday(s, D3);
  assert.equal(t.items.find((i) => i.id === 'rift').label, '1 entrée de Brèche');
  assert.equal(t.items.find((i) => i.id === 'survival').label, '1 Survie');
  assert.equal(t.items.find((i) => i.id === 'challenges').label, '1 nouveau défi', 'jour 3 : le 1er défi est ouvert');
  rec.fest.exp.challenges.best.mages_only = 0.4; // tenté une fois, raté : plus dans le résumé
  assert.equal(festToday(s, D3).items.some((i) => i.id === 'challenges'), false);
  const m = festToday(s, D3).items.find((i) => i.id === 'missions');
  assert.ok(m && /^\d+ missions? à récupérer$/.test(m.label), 'connexion du jour à récupérer');
  assert.equal(festToday(s, at(2027, 1, 31)), null, 'échange : pas de résumé');
});

// ---- 3) World Boss du mois : 5 meilleurs essais ---------------------------------------------------------------------
test('World Boss du mois : 5 meilleurs essais (date, dégâts, jour de l\'événement) et nouveau record', (ctx) => {
  ctx.mock.timers.enable({ apis: ['Date'], now: D3 });
  const s = fresh(100);
  unlock(s, D3);
  assert.equal(BOSS_TOP, 5);
  assert.deepEqual(eventBossTop(s, D3), []);
  const hits = [[3, 500], [3, 900], [3, 300], [4, 1200], [4, 100], [4, 800], [5, 700], [5, 50]];
  const reports = [];
  for (const [d, dmg] of hits) {
    const t = at(2027, 1, d);
    const set = startEventBoss(s, () => 1e9, t);
    assert.ok(set, `essai jour ${d}`);
    reports.push(finishEventBoss(s, set, { damage: dmg }, t));
  }
  // 1er essai : premier score, pas de « nouveau record » à fêter
  assert.equal(reports[0].firstTry, true);
  assert.equal(reports[0].rank, 1);
  assert.equal(reports[1].record, true); assert.equal(reports[1].firstTry, false); assert.equal(reports[1].prevBest, 500);
  assert.equal(reports[2].record, false); assert.equal(reports[2].rank, 3);
  assert.equal(reports[3].record, true); assert.equal(reports[3].rank, 1);
  assert.equal(reports[4].rank, 5, '5e essai : 5e place');
  assert.equal(reports[7].rank, null, '50 n\'entre pas dans le top 5');
  assert.equal(reports[7].top.some((r) => r.isNew), false);
  const last = reports[6];
  assert.equal(last.top.length, 5);
  assert.deepEqual(last.top.map((r) => r.d), [1200, 900, 800, 700, 500]);
  assert.deepEqual(last.top.map((r) => r.rank), [1, 2, 3, 4, 5]);
  assert.deepEqual(last.top.filter((r) => r.isNew).map((r) => r.d), [700], 'l\'essai qui vient de finir est marqué');
  assert.equal(last.top[0].record, true);
  assert.equal(last.top[0].day, '2027-01-04');
  assert.equal(last.top[0].eventDay, 4);
  assert.equal(last.top.at(-1).eventDay, 3);
  // la même liste dans l'état du boss (onglet du hub), sans marque
  const st = eventBossStatus(s, at(2027, 1, 5));
  assert.deepEqual(st.top.map((r) => r.d), [1200, 900, 800, 700, 500]);
  assert.ok(st.top.every((r) => !r.isNew));
});

// ---- 4) Brèche --------------------------------------------------------------------------------------------------------
test('Brèche : monstres de la région du mois (comme l\'Expédition), grand boss de la région au dernier palier', () => {
  const zoneOfMonth = { 1: 'mountains', 2: 'volcano', 3: 'forest', 4: 'void', 5: 'mountains' };
  for (const [mo, zone] of Object.entries(zoneOfMonth)) {
    const f = currentFest(at(2027, Number(mo), 3));
    assert.equal(f.kind, 'grand');
    for (let n = 1; n <= FEST_RULES.rift.floors; n += 1) {
      const foes = riftFoesOf(f, n);
      assert.equal(foes.length, n === 10 ? 1 : n % 2 ? 2 : 3, `mois ${mo} palier ${n}`);
      for (const x of foes) {
        const def = x.boss ? BOSSES[x.id] : ENEMIES[x.id];
        assert.ok(def, x.id);
        assert.equal(x.sprite, def.sprite);
        assert.equal(x.name, def.name);
        assert.ok(existsSync(new URL(`../assets/sprites/${x.sprite}.png`, import.meta.url)), `dessin ${x.sprite}`);
      }
      assert.equal(foes.some((x) => x.boss), n === 10);
    }
    assert.ok(!riftFoesOf(f, 3).some((x) => x.id === 'hard_void_knight' && zone !== 'void'), 'plus de chevaliers du néant hors du mois du Néant');
  }
  assert.equal(riftFoesOf(currentFest(at(2027, 1, 3)), 10)[0].name, 'Géant du givre');
  assert.equal(riftFoesOf(currentFest(at(2027, 2, 3)), 1)[0].name, 'Gluant de magma');
  // sans région : l'ancienne Brèche
  assert.deepEqual(riftFoesOf(null, 10).map((x) => x.id), ['boss_void_emperor']);
});

test('Brèche : l\'aperçu du combat donne exactement l\'issue de riftFight', (ctx) => {
  ctx.mock.timers.enable({ apis: ['Date'], now: D3 });
  const s = fresh(100);
  const hpOf = (lv) => lv * 1000;
  assert.equal(riftPreview(s, { dps: 1, hpOf }, D3), null, 'pas de course');
  assert.ok(startRift(s, D3));
  for (const dps of [1e9, 1]) {
    const p = riftPreview(s, { dps, hpOf }, D3);
    assert.ok(p);
    assert.equal(p.floor, riftStatus(s, D3).run.floor);
    assert.equal(p.zone, 'mountains');
    assert.deepEqual(p.foes, riftFoesOf(currentFest(D3), p.floor));
    const r = riftFight(s, { dps, hpOf }, D3);
    assert.equal(r.won, p.win);
    assert.equal(r.hp, p.need);
    assert.equal(r.dealt, p.have);
    if (r.won) assert.equal(riftPreview(s, { dps, hpOf }, D3), null, 'bénédiction à choisir');
    if (r.won) assert.ok(riftPick(s, riftStatus(s, D3).run.offer[0], D3));
  }
});

test('Brèche : le combat se joue dans la scène de l\'Expédition (ui/fest-battle.js), comme l\'Expédition', () => {
  const fb = readFileSync(new URL('../src/ui/fest-battle.js', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../src/ui/ui.js', import.meta.url), 'utf8');
  assert.match(fb, /spec\.kind === 'rift'/);
  assert.match(fb, /riftPreview\(state, power, now\)/);
  assert.match(fb, /ui\.actions\.riftFight\(true\)/);
  assert.match(fb, /waveTypes/);
  assert.match(ui, /openFestBattle\(this, \{ kind: 'rift' \}/);
  const show = readFileSync(new URL('../src/ui/fight-show.js', import.meta.url), 'utf8');
  assert.match(show, /riftFoesOf\(f, floor, floors\)/);
});

// ---- 5) Courbe du gardien de l'Expédition (guardianV2) -----------------------------------------------------------
// Force de l'équipe (dégâts/s, computeHeroStats) de 3 comptes joués par tools/sim-compte.mjs (--hours 4 --days 60, graines
// 1, 2, 3 : 2 connexions de 20 min par jour), relevée chaque soir et rapportée à la force du 1er combat de l'événement
// (powerRef = force de la veille au soir). Événement commencé au jour 7 (compte de 7 jours), 30 (compte de 30 jours : une
// Renaissance tombe pendant l'événement, d'où les jours à 0) et 46 (compte avancé). Jours 1 à 14 de l'événement.
const SIM = {
  1: { 7: [1.09, 2.24, 4.28, 6.99, 7.32, 13.3, 0.81, 6.81, 10.26, 27.59, 30.09, 31.5, 41.86, 67.67], 30: [1.03, 0, 0.64, 0.72, 1.41, 1.95, 2.05, 2.12, 2.28, 2.1, 0, 2.42, 2.96, 3.49], 46: [2.39, 2.4, 2.95, 3.09, 2.65, 3.25, 3.39, 3.44, 3.45, 0.07, 1.43, 4.83, 5.57, 5.77] },
  2: { 7: [1.15, 1.55, 2.25, 3.01, 4.49, 0.02, 2.73, 10.48, 11.52, 12.51, 18.21, 18.79, 21.81, 24.96], 30: [1.07, 0, 1.18, 1.41, 2.34, 2.45, 2.57, 2.7, 2.91, 2.97, 0.36, 3.75, 4.11, 4.23], 46: [1.1, 2.66, 2.75, 2.86, 2.92, 2.93, 3.09, 3.16, 0.01, 1.64, 4.25, 4.72, 4.97, 8.02] },
  3: { 7: [1.09, 1.28, 1.57, 2.22, 2.29, 5.88, 0.11, 4.28, 5.16, 5.58, 6.05, 15.45, 18.19, 19.58], 30: [1.04, 1.44, 1.46, 0, 1.24, 1.48, 1.6, 1.64, 1.75, 2.41, 2.53, 2.6, 2.63, 0.36], 46: [1.05, 1.09, 2.69, 2.79, 2.83, 3.23, 3.33, 3.39, 3.53, 0, 3.75, 4.72, 9.3, 9.68] },
};
const RELIC = 0.1; // « Dégâts dans l'Expédition » niveau 1, trouvée au coffre « ? » de l'étape 5
const stagesAt = (ratio) => { let n = 0; while (n < 30 && ratio >= guardianPart(n + 1)) n += 1; return n; };
// Un événement joué : étapes franchies chaque jour, jour de l'étape 30, étoiles à la fin (meilleur score par étape).
function playEvent(ratios) {
  const best = Array(31).fill(0);
  let at30 = null;
  const days = ratios.map((r0, k) => {
    const r = stagesAt(r0) >= 5 ? r0 * (1 + RELIC) : r0;
    const n = stagesAt(r);
    for (let i = 1; i <= n; i += 1) best[i] = Math.max(best[i], starsFor(r, guardianPart(i)));
    if (n >= 30 && at30 === null) at30 = k + 1;
    return n;
  });
  return { days, at30, stars: best.reduce((a, b) => a + b, 0) };
}

test('gardien (guardianV2) : la force demandée double toutes les 10 étapes', () => {
  assert.deepEqual(FEST_RULES.map.guardianV2, { from: 0.25, double: 10 });
  assert.deepEqual([10, 20, 30].map(guardianPart), [0.5, 1, 2]);
  assert.ok(guardianPart(1) <= 1 / 3, 'étape 1 : 3 étoiles dès le 1er combat');
  assert.equal(stagesAt(1), 20, 'sans progresser : 20 étapes');
  assert.equal(starsFor(1, guardianPart(1)), 3);
});

test('gardien (guardianV2) : sur 3 comptes, ≈ 20 étapes le 1er jour, l\'étape 30 vers les jours 5 à 10, 90 étoiles en jouant', () => {
  const at30 = { 7: [], 30: [], 46: [] };
  for (const seed of [1, 2, 3]) {
    for (const start of [7, 30, 46]) {
      const r = playEvent(SIM[seed][start]);
      if (SIM[seed][start][0] < 1.5) assert.ok(r.days[0] >= 20 && r.days[0] <= 24, `graine ${seed}, jour ${start} : ${r.days[0]} étapes le 1er jour`);
      assert.ok(r.at30 !== null, `graine ${seed}, jour ${start} : l'étape 30 est atteinte pendant l'événement`);
      at30[start].push(r.at30);
      if (start !== 30) assert.equal(r.stars, 90, `graine ${seed}, jour ${start} : 90 étoiles`);
      else assert.ok(r.stars >= 75, `graine ${seed}, compte de 30 jours : ${r.stars} étoiles`);
    }
  }
  // Compte régulier (30 jours, Renaissance pendant l'événement) : l'étape 30 aux jours 5, 6 et 10 (avant : 4, 5 et 2).
  assert.deepEqual(at30[30].sort((a, b) => a - b), [5, 6, 10]);
  for (const d of at30[30]) assert.ok(d >= 5 && d <= 10);
  // Le compte de 7 jours double sa force en 2 ou 3 jours : il finit plus tôt (jours 2 à 4), jamais le 1er jour.
  for (const d of at30[7]) assert.ok(d >= 2 && d <= 4, `compte de 7 jours : ${d}`);
});

test('gardien (guardianV2) : avec l\'ancienne droite (0,25 + 0,035 n), tous les comptes finissaient au jour 2 à 5', () => {
  const old = (n) => 0.25 + 0.035 * n;
  const at30 = [];
  for (const seed of [1, 2, 3]) for (const start of [7, 30]) {
    const k = SIM[seed][start].findIndex((r0) => r0 * (1 + RELIC) >= old(30));
    at30.push(k + 1);
  }
  assert.ok(Math.max(...at30) <= 5, `ancien : ${at30}`);
});
