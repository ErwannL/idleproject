// v10.22 (intégration) : les morceaux des 4 parties du Festival des Aurores branchés entre eux, et le SCÉNARIO DE DATES
// demandé par le prompt (partie 4) : 14/12 (semaine 1), 21/12 (semaine 2), 28/12 (fin : Aurores → or).
//   - une seule monnaie : les gains des modes (Brèche, Pêche, Histoire, Missions) vont aux Aurores de l'événement ;
//   - Ysolde (`aurora_blade`) vedette de la bannière limitée, Nouki (`snow_hunter`) donnée par la Carte, copies de la
//     boutique achetables (plus grisées) ;
//   - boss de fin de région et World boss = les vrais grimgel, brasko, glaceris, aurorax ; Glacéris de la pêche et essais
//     de l'Histoire joués avec la vraie scène ;
//   - téléphone : Aurorax lisible (≈ 40 % de la scène) sans recouvrir le héros.
import test from 'node:test';
import assert from 'node:assert/strict';
import { AURORA_FEST } from '../src/data/aurora-fest.js';
import { GRAND_BOSSES } from '../src/data/grand-bosses.js';
import { LIVE_FEATURED_UNITS } from '../src/data/live-catalog.js';
import { festBossStatus, festRecord, festShop, buyFest, settleFests, startFestBoss } from '../src/core/fest.js';
import { auroraChain, auroraClock, auroraFight, auroraMap, auroraRegionBossFinish, auroraRegionBossStart } from '../src/core/aurora-fest.js';
import {
  auroraBalance, auroraFishBossFinish, auroraFishBossStart, auroraRiftFight, auroraRiftStart, auroraStoryFight,
  auroraTrialFinish, auroraTrialStart, auroraTrialState, AURORA_TRIAL_BOSS,
} from '../src/core/aurora-modes.js';
import { featuredUnit } from '../src/core/gacha.js';
import { killGoldAt } from '../src/core/economy.js';
import { resetLive } from '../src/core/live.js';
import { createNewState } from '../src/core/state.js';
import { fitFestival, PHONE_HERO_CLEAR, artLook } from '../src/render/world-boss-scene.js';

const at = (m, d, h = 12) => new Date(2026, m - 1, d, h).getTime();
const D14 = at(12, 14);
const D21 = at(12, 21);
const D28 = at(12, 28, 0);
const fresh = () => { resetLive(); const s = createNewState(at(12, 1)); return s; };
const strong = { dps: 1e15, hpOf: () => 1 };

test('scénario de dates : 14/12, 21/12, 28/12 (semaines, régions, boutique, fin de l\'événement)', () => {
  const s = fresh();
  // 14/12 : semaine 1, régions 1-2 ouvertes, boutique de la semaine 1 ouverte, semaine 2 visible et verrouillée.
  assert.equal(auroraClock(D14).week, 1);
  assert.deepEqual(auroraMap(s, D14).regions.map((r) => r.open), [true, true, false, false]);
  const shop14 = festShop(s, D14);
  assert.ok(shop14.filter((i) => i.week === 1).every((i) => i.status === 'open'));
  assert.ok(shop14.filter((i) => i.week === 2).every((i) => i.status === 'soon' && !i.can));
  assert.equal(featuredUnit('limited', D14)?.id, 'aurora_blade', 'bannière limitée du 14/12 : Ysolde');
  // Carte jusqu'au bout de la région 2 (bosses de région en vrai combat : chaîne arrêtée avant eux).
  const c = auroraChain(s, strong, D14, { stopAtBoss: true });
  assert.equal(c.stop, 'boss');
  assert.equal(c.boss.id, 'grimgel');
  assert.equal(auroraMap(s, D14).cleared, 9);
  const setup = auroraRegionBossStart(s, strong, D14);
  assert.equal(setup.bossId, 'grimgel');
  assert.equal(auroraRegionBossFinish(s, setup, { damage: 1, cleared: 0.4, layer: 0 }, D14).won, false, 'barre non vidée');
  const won = auroraRegionBossFinish(s, setup, { damage: 9, cleared: 1, layer: 0 }, D14);
  assert.equal(won.won, true);
  assert.ok(won.reward.units.some((u) => u.id === 'snow_hunter'), 'Nouki rejoint la troupe à l\'étape 10');
  assert.ok(s.companions.owned.snow_hunter && !s.companions.owned.snow_hunter.trial);
  auroraChain(s, strong, D14, { stopAtBoss: true });
  const s20 = auroraRegionBossStart(s, strong, D14);
  assert.equal(s20.bossId, 'brasko');
  auroraRegionBossFinish(s, s20, { cleared: 1 }, D14);
  const r21 = auroraChain(s, strong, D14, { stopAtBoss: true });
  assert.equal(r21.stop, 'week', 'région 3 fermée avant le 21/12');
  assert.equal(auroraMap(s, D14).cleared, 20);
  // Copies de la boutique (Pompon, Nouki, Ysolde) : plus grisées.
  assert.ok(festShop(s, D14).filter((i) => i.unit).every((i) => !i.missing));
  // 21/12 : semaine 2, régions 3-4 ouvertes, boutique 1 fermée, boutique 2 ouverte, Aurores reportées.
  const before = festRecord(s, D21).coins;
  assert.ok(before > 0);
  assert.equal(auroraClock(D21).week, 2);
  assert.deepEqual(auroraMap(s, D21).regions.map((r) => r.open), [true, true, true, true]);
  const shop21 = festShop(s, D21);
  assert.ok(shop21.filter((i) => i.week === 1).every((i) => i.status === 'closed' && !i.can));
  assert.ok(shop21.filter((i) => i.week === 2).every((i) => i.status === 'open'));
  assert.equal(festRecord(s, D21).coins, before, 'les Aurores non dépensées passent à la semaine 2');
  const ys = shop21.find((i) => i.unit === 'aurora_blade');
  festRecord(s, D21).coins += ys.price;
  const bought = buyFest(s, ys.id, D21);
  assert.ok(bought.units.some((u) => u.id === 'aurora_blade'), 'copie d\'Ysolde achetée');
  // 28/12 : fin de l'événement : les Aurores restantes deviennent de l'or (une seule fois).
  const left = festRecord(s, D21).coins;
  const gold0 = s.gold;
  settleFests(s, D28);
  const rec = s.economy.events[AURORA_FEST.id];
  assert.equal(rec.coins, 0);
  const best = Math.max(1, s.records?.bestStage ?? 1, s.maxStage ?? 1);
  assert.equal(s.gold - gold0, left * AURORA_FEST.leftoverGoldKills * killGoldAt(best));
  assert.equal(rec.fest.aurora.converted, left);
  settleFests(s, D28 + 3600000);
  assert.equal(rec.fest.aurora.converted, left, 'soldé une seule fois');
  assert.equal(auroraMap(s, D28), null);
});

test('une seule monnaie : modes, World boss et Carte remplissent le même compteur', () => {
  const s = fresh();
  const rec = festRecord(s, D21);
  auroraRiftStart(s, D21);
  const r = auroraRiftFight(s, strong, D21);
  auroraStoryFight(s, 1, strong, D21);
  auroraFight(s, 1, strong, D21);
  assert.ok(r.coins > 0);
  assert.equal(auroraBalance(s, D21), rec.coins);
  assert.equal(rec.coins, rec.fest.earned, 'tout compte pour le passe');
  assert.equal(s.auroraModes.coins, 0, 'plus de réserve à part');
});

test('World boss : les 4 vrais boss, Aurorax au classement, aurora_blade activable par le serveur', () => {
  const s = fresh();
  for (const id of ['grimgel', 'brasko', 'glaceris', 'aurorax']) assert.ok(GRAND_BOSSES[id]?.art?.festival, id);
  festRecord(s, D21).cleared = 40;
  const t = at(12, 24);
  for (const id of ['brasko', 'glaceris', 'aurorax']) {
    const st = festBossStatus(s, t, id);
    assert.equal(st.boss, id);
    assert.equal(st.open, true, id);
  }
  assert.equal(festBossStatus(s, t, 'grimgel').open, false, 'fenêtre de Grimgel finie le 20/12');
  assert.equal(startFestBoss(s, () => 100, t, 'glaceris').bossId, 'glaceris');
  assert.ok(LIVE_FEATURED_UNITS.aurora_blade?.limited);
});

test('Pêche : Glacéris en vrai combat ; essais de Nouki et d\'Ysolde avec le vrai personnage', () => {
  const s = fresh();
  const t = at(12, 22);
  // Morsure de Glacéris (posée à la main : 10 % au tirage).
  auroraBalance(s, t);
  s.auroraModes.fish.day = new Date(t).toISOString().slice(0, 10);
  s.auroraModes.fish.bite = { coins: 15 };
  const fs = auroraFishBossStart(s, strong, t);
  assert.equal(fs.bossId, 'glaceris');
  assert.ok(fs.seconds <= 30, 'combat court');
  const fr = auroraFishBossFinish(s, fs, { cleared: 1 }, t);
  assert.equal(fr.won, true);
  assert.equal(fr.coins, 15);
  assert.equal(s.auroraModes.fish.bite, null);
  // Essais : débloqués par l'Histoire (épisodes 7 et 14).
  s.auroraModes.story.trials = ['snow_hunter', 'aurora_blade'];
  for (const hero of ['snow_hunter', 'aurora_blade']) {
    const lent = auroraTrialState(s, hero);
    assert.ok(lent.companions.equipped.includes(hero), 'le personnage joue dans l\'équipe');
    assert.ok(lent.companions.owned[hero]);
    assert.equal(s.companions.owned[hero], undefined, 'la sauvegarde ne reçoit pas de copie');
    const st = auroraTrialStart(s, hero, strong, t);
    assert.equal(st.bossId, AURORA_TRIAL_BOSS[hero]);
    const f = auroraTrialFinish(s, st, { cleared: 1 }, t);
    assert.equal(f.won, true);
    assert.ok(f.coins > 0);
  }
});

test('téléphone : Aurorax lisible (≈ 40 % de la scène de 410 px) sans recouvrir le héros', () => {
  const b = GRAND_BOSSES.aurorax;
  const box = artLook(b.art).box;
  // Scène du téléphone pour un boss du Festival : 1640 px CSS au zoom ×4 = 410 px logiques ; équipe décalée de ≈ 103 px.
  const width = 410;
  const shift = 103;
  const heroRight = 84 + PHONE_HERO_CLEAR;
  const k = (1.15) * b.art.scale;
  const r = fitFestival({ k, box, sceneRight: width - shift, heroRight, screen: 390 / width }); // px d'écran par px de scène
  const body = box[2] * r.k;
  assert.ok(body / width >= 0.4, `corps d'Aurorax : ${Math.round((100 * body) / width)} % de la scène`);
  assert.ok(r.x + box[0] * r.k >= heroRight - 1, 'jamais sur le héros');
});
