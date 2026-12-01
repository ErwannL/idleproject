// v10.23 lot C-2 : World Boss du mois (data/grand-bosses.js EVENT_BOSSES, core/event-boss.js).
//   - données : 4 boss, 3 attaques, phases 66/33 %, élément, couleur, taille 1,8 à 2,0, Archonte colossal ;
//   - silhouettes tant que les dessins manquent (jamais un faux dessin) ;
//   - rotation (janvier Givre … avril Néant, puis version +1) ;
//   - PV cumulés sur 14 jours, 3 essais par jour, phases qui suivent ce qui reste, paliers, classement local, mission.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { EVENT_BOSSES, EVENT_BOSS_SHEETS, EVENT_BOSS_TIERS, GRAND_BOSSES, GRAND_BOSS_IDS, eventBossAt, sanitizeBoss14 } from '../src/data/grand-bosses.js';
import { festMonth, sanitizeFestRecord } from '../src/data/fest.js';
import { SEASON_PENDING_IDS } from '../src/data/seasons/index.js';
import { bossHpMax, bossPhase, bossScale, bossTiers, claimBossTier, eventBossRanking, eventBossStatus, finishEventBoss, startEventBoss } from '../src/core/event-boss.js';
import { festBossStatus, festFight, festRecord, finishFestBoss, startFestBoss } from '../src/core/fest.js';
import { resetLive } from '../src/core/live.js';
import { createNewState } from '../src/core/state.js';
import { WorldBossFight } from '../src/core/world-boss.js';

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
const fresh = () => { resetLive(); const s = createNewState(at(2026, 12, 30)); s.companions.owned = {}; return s; };
const unlock = (s, t) => { const strong = { dps: 1e12, hpOf: () => 1 }; for (let n = 1; n <= 30; n += 1) festFight(s, n, strong, t); };

test('C-2 données : 4 World Boss du mois, comme l\'image 06', () => {
  // v10.24 (§ 1) : 4 monstres nouveaux, mêmes ids, taille 2,2 à 2,6, tous colossaux.
  const want = {
    frost_colossus: ['Narvalorn', 'Eau', 2.2, ['Coup de queue', 'Corne de cristal', 'Jet d\'évent gelé', 'Chant des profondeurs', 'Iceberg'], 'La banquise se brise', 'Plongée'],
    ash_king: ['Ignarok', 'Feu', 2.3, ['Griffes de braise', 'Dard d\'obsidienne', 'Rugissement'], 'La crinière s\'embrase', 'Pluie de dards'],
    sylvan_abomination: ['Sylvamante', 'Plante', 2.4, ['Faux de ronces', 'Nuée d\'essaim', 'Prière'], 'Les cocons éclosent', 'Danse des faux'],
    void_archon: ['Nyxapode', 'Ombre', 2.6, ['Morsure du vide', 'Anneaux', 'Venin d\'étoiles'], 'Il s\'enroule', 'Éclipse'],
  };
  assert.deepEqual(EVENT_BOSSES.map((b) => b.id).sort(), Object.keys(want).sort());
  for (const b of EVENT_BOSSES) {
    const [name, el, scale, attacks, p66, p33] = want[b.id];
    assert.equal(b.name, name);
    assert.equal(b.elementName, el);
    assert.ok(b.element && /^#[0-9a-f]{6}$/i.test(b.color));
    assert.equal(b.art.scale, scale);
    assert.ok(b.art.scale >= 2.2 && b.art.scale <= 2.6);
    assert.deepEqual(b.attacks.map((a) => a.name), attacks);
    assert.deepEqual(b.fight.abilities.map((a) => a.name), attacks, 'les 3 attaques jouées en combat');
    assert.equal(b.phases[66].name, p66);
    assert.equal(b.phases[33].name, p33);
    assert.deepEqual(b.fight.phases.map((p) => p.at), [0.66, 0.33]);
    assert.equal(b.colossal, true);
    assert.equal(GRAND_BOSSES[b.id], b, 'lisible par WorldBossFight');
    assert.ok(!GRAND_BOSS_IDS.includes(b.id), 'pas programmable comme World Boss du jour');
    assert.equal(b.test, true, 'hors Panthéon');
  }
  assert.deepEqual(SEASON_PENDING_IDS.boss, [], 'les 4 ids sont créés');
});

test('C-2 dessins : silhouette tant que assets/world-boss/<id>/ n\'a pas les dessins', () => {
  for (const b of EVENT_BOSSES) {
    const real = EVENT_BOSS_SHEETS.every((a) => existsSync(`assets/world-boss/${b.id}/${b.id}_${a}.png`));
    assert.equal(b.drawn, real, `${b.id} : drawn suit la présence des dessins`);
    if (!b.drawn) {
      assert.equal(b.art.dir, `assets/world-boss/${b.id}/silhouette`);
      assert.equal(b.art.silhouette, true);
    }
    for (const a of Object.keys(b.art.anims)) {
      if (b.art.anims[a].src) continue; // rise : la chute (death) jouée à l'envers
      const file = `${b.art.dir}/${b.art.prefix}${b.art.anims[a].src ?? a}.png`;
      assert.ok(existsSync(file), file);
      const png = readFileSync(file);
      assert.equal(png.readUInt32BE(16), b.art.frame * b.art.anims[a].n, `${file} : ${b.art.anims[a].n} images`);
    }
  }
  const fight = new WorldBossFight(createNewState(at(2027, 1, 2)), { seed: 1, maxHp: 1000, bossId: 'frost_colossus' });
  assert.equal(fight.bossId, 'frost_colossus');
  assert.equal(fight.cfg.name, 'Narvalorn');
});

test('C-2 rotation : janvier Givre, février Cendres, mars Sylvestre, avril Néant, puis version +1', () => {
  assert.deepEqual([0, 1, 2, 3].map((i) => festMonth(i).grand.boss), ['frost_colossus', 'ash_king', 'sylvan_abomination', 'void_archon']);
  assert.deepEqual([0, 1, 2, 3, 4, 7, 8].map((i) => eventBossAt(i)), [
    { id: 'frost_colossus', version: 0 }, { id: 'ash_king', version: 0 }, { id: 'sylvan_abomination', version: 0 }, { id: 'void_archon', version: 0 },
    { id: 'frost_colossus', version: 1 }, { id: 'void_archon', version: 1 }, { id: 'frost_colossus', version: 2 }]);
  assert.equal(festMonth(4).grand.boss, 'frost_colossus', 'mai 2027 : Narvalorn v2');
  assert.equal(festMonth(7).grand.boss, 'leviathan', 'août 2027 : le géant garde son mois');
  assert.equal(bossTiers(1).length, EVENT_BOSS_TIERS.length + 1, 'version +1 : 1 palier de plus');
  assert.ok(Math.abs(bossHpMax(1) / bossHpMax(0) - 1.5) < 0.03, 'version +1 : ×1,5 PV (arrondi à 2 chiffres)');
  assert.ok(bossHpMax(3) > bossTiers(3).at(-1).at, 'le dernier palier reste atteignable');
  assert.deepEqual(bossTiers(0).map((t) => t.at), [1e7, 5e7, 2e8, 1e9, 2e9]);
});

test('C-2 PV cumulés sur 14 jours, 3 essais par jour, phases, paliers, classement, mission', (ctx) => {
  const s = fresh();
  const t = at(2027, 1, 3);
  ctx.mock.timers.enable({ apis: ['Date'], now: t }); // trackMissions lit l'heure du jeu (liveNow)
  assert.equal(eventBossStatus(s, at(2027, 1, 20)), null, 'fermé pendant le secondaire');
  assert.equal(startEventBoss(s, () => 1000, t), null, 'verrouillé avant la fin de la Carte');
  unlock(s, t);
  const st0 = eventBossStatus(s, t);
  assert.ok(st0.open);
  assert.equal(st0.boss.id, 'frost_colossus');
  assert.equal(st0.triesLeft, 3);
  assert.equal(st0.phase, 1);
  // Barre d'un essai 1 050 → 1 000 dégâts par essai → 42 000 sur 14 jours ; échelle : 2 Md atteint à 90 %.
  const setup = startFestBoss(s, () => 1050, t);
  assert.ok(setup.boss14, 'startFestBoss délègue au World Boss du mois');
  assert.equal(setup.bossId, 'frost_colossus');
  const b = festRecord(s, t).fest.boss14;
  assert.equal(b.scale, bossScale(1000));
  assert.equal(b.hpMax, bossHpMax(0, b.scale));
  const r1 = finishFestBoss(s, setup, { damage: 400, tiers: 1 }, t);
  assert.equal(r1.damage, 400);
  assert.equal(r1.hpLeft, b.hpMax - 400);
  assert.equal(festRecord(s, t).fest.daily.p.boss_damage, 400, 'trackMissions boss_damage : les dégâts de l\'essai');
  startEventBoss(s, () => 1050, t); startEventBoss(s, () => 1050, t);
  assert.equal(startEventBoss(s, () => 1050, t), null, '3 essais par jour');
  assert.equal(festBossStatus(s, t).left, 0);
  // jour suivant : 3 essais de plus ; la barre ne remonte pas
  const t2 = at(2027, 1, 4);
  const s2 = startEventBoss(s, () => 1050, t2);
  assert.equal(eventBossStatus(s, t2).triesLeft, 2);
  const tier1 = bossTiers(0, b.scale)[0].at;
  const r2 = finishEventBoss(s, s2, { damage: tier1, tiers: 2 }, t2);
  assert.equal(r2.hpLeft, b.hpMax - 400 - tier1);
  assert.ok(r2.ready.includes(tier1));
  const got = claimBossTier(s, tier1, t2);
  assert.equal(got.given.gems, 100);
  assert.equal(claimBossTier(s, tier1, t2), null, 'une seule fois');
  assert.equal(claimBossTier(s, bossTiers(0, b.scale)[1].at, t2), null, 'palier pas atteint');
  // phases : elles suivent les PV restants du mois
  const left = b.hpMax - b.dealt;
  const s3 = startEventBoss(s, () => 1050, t2);
  const r3 = finishEventBoss(s, s3, { damage: Math.ceil(left - b.hpMax * 0.5) }, t2);
  assert.equal(r3.phase, 2);
  assert.ok(r3.phaseChanged);
  assert.equal(eventBossStatus(s, t2).phase, 2);
  const s4 = startEventBoss(s, () => 1050, t2);
  const r4 = finishEventBoss(s, s4, { damage: 1e30 }, t2);
  assert.equal(r4.hpLeft, 0, 'jamais plus que ce qui reste');
  assert.ok(r4.defeated);
  assert.equal(eventBossStatus(s, at(2027, 1, 5)).open, false, 'boss vaincu : plus d\'essai');
  // classement local trié, sans faux joueurs
  const rk = eventBossRanking(s, t2);
  assert.equal(rk.length, 4, '4 essais terminés (2 lancés sans fin ne comptent pas)');
  assert.deepEqual(rk.map((x) => x.rank), [1, 2, 3, 4]);
  assert.ok(rk.every((x, i) => i === 0 || rk[i - 1].d >= x.d));
  // sauvegarde : boss14 gardé par sanitizeFestRecord
  const raw = JSON.parse(JSON.stringify(festRecord(s, t2).fest));
  assert.deepEqual(sanitizeFestRecord(raw).boss14, sanitizeBoss14(raw.boss14));
  assert.equal(sanitizeFestRecord(raw).boss14.dealt, b.dealt);
  assert.equal(sanitizeBoss14({ boss: 'x', dealt: -5, tiers: ['a', 3] }).boss, '');
});

test('C-2 phases : 66 % et 33 %', () => {
  assert.equal(bossPhase(100, 100), 1);
  assert.equal(bossPhase(66, 100), 2);
  assert.equal(bossPhase(34, 100), 2);
  assert.equal(bossPhase(33, 100), 3);
  assert.equal(bossPhase(0, 100), 3);
});
