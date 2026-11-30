// v10.23 (B, F) : un seul moteur d'événements (Fêtes du mois).
//   - dates : cycle du mois (1-14 grand, 15-28 secondaire, 29-fin échange) et fin de l'ancien calendrier 9.2.9 ;
//   - migration : écus et Lueurs restants → éclats, une seule fois (core/migrations-v1023.js) ;
//   - configuration des mois (data/seasons/AAAA-MM.js) : schéma, ids, dessins, et lecture par festMonth().
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { FEST_RULES, festAt, festCycleAt, festMonth } from '../src/data/fest.js';
import { EVENTS } from '../src/data/economy.js';
import { calendarEvent, currentEvent, legacyEndMs } from '../src/core/ancients.js';
import { currentFest } from '../src/core/fest.js';
import { legacyLeftovers, legacyMessage, settleLegacyEvents } from '../src/core/migrations-v1023.js';
import { resetLive } from '../src/core/live.js';
import { createNewState, sanitizeState } from '../src/core/state.js';
import { SEASONS, SEASON_PENDING_IDS, SECONDARY_MODES, seasonArtPaths, seasonProblems } from '../src/data/seasons/index.js';
import * as GB from '../src/data/grand-bosses.js';
import { UNITS } from '../src/data/banners.js';
import { LIVE_FEATURED_UNITS } from '../src/data/live-catalog.js';

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime(); // heure locale, comme le calendrier

test('B1 : FEST_RULES.firstMonth = 2027-01, cycle 15 / 29', () => {
  assert.equal(FEST_RULES.firstMonth, '2027-01');
  assert.deepEqual(FEST_RULES.cycle, { grandEnd: 15, secondaryEnd: 29 });
  assert.equal(festMonth(0).month, '2027-01');
});

test('F : dates du cycle (31/12 → 01/03) et fin de l\'ancien moteur', () => {
  resetLive();
  const cases = [
    [[2026, 12, 31], 'exchange', null, '2027-01'],
    [[2027, 1, 1], 'grand', '2027-01-g', '2027-02'],
    [[2027, 1, 14], 'grand', '2027-01-g', '2027-02'],
    [[2027, 1, 15], 'secondary', '2027-01-l', '2027-02'],
    [[2027, 1, 28], 'secondary', '2027-01-l', '2027-02'],
    [[2027, 1, 29], 'exchange', '2027-01-l', '2027-02'],
    [[2027, 2, 1], 'grand', '2027-02-g', '2027-03'],
    [[2027, 2, 15], 'secondary', '2027-02-l', '2027-03'],
    [[2027, 2, 28], 'secondary', '2027-02-l', '2027-03'],
    [[2027, 3, 1], 'grand', '2027-03-g', '2027-04'],
  ];
  for (const [[y, m, d], phase, sheet, next] of cases) {
    for (const h of [0, 12, 23]) {
      const t = at(y, m, d, h) + (h === 0 ? 60000 : 0);
      const c = festCycleAt(t);
      const label = `${d}/${m}/${y} ${h} h`;
      assert.equal(c.phase, phase, label);
      assert.equal(c.next.month, next, `${label} : annonce du mois suivant`);
      assert.equal(festAt(t)?.sheet ?? null, sheet, `${label} : feuille`);
      assert.equal(calendarEvent(t), null, `${label} : ancien calendrier fini`);
      assert.equal(currentEvent(t), null, `${label} : ancien calendrier fini`);
      const f = currentFest(t);
      if (phase === 'exchange' && sheet) assert.equal(f.phase, 'pause', `${label} : boutique seule`);
      if (phase === 'grand' || phase === 'secondary') assert.equal(f.phase, 'play', label);
    }
  }
  assert.equal(festCycleAt(at(2027, 1, 14, 23) + 3599999).phase, 'grand', 'le 14 à 23 h 59 : encore le grand événement');
  assert.equal(festCycleAt(at(2027, 1, 15, 0)).phase, 'secondary', 'le 15 à 0 h : le secondaire');
  assert.equal(festCycleAt(at(2027, 1, 29, 0)).phase, 'exchange', 'le 29 à 0 h : l\'échange');
  assert.equal(festMonth(1).light.pauseDays, 0, 'février 2027 (28 jours) : pas d\'échange');
  assert.equal(festMonth(0).light.pauseDays, 3, 'janvier : 29, 30, 31');
});

test('B2/B5 : ancien calendrier jusqu\'au 13/12, muet pendant le Festival (14 → 27/12) et fini le 28/12 ; le Festival ne change pas', () => {
  resetLive();
  assert.equal(legacyEndMs(), at(2026, 12, 28, 0));
  // v10.24.3 : l'avant-première de décembre (30/11 → 13/12) remplace l'Expédition des Anciens ; l'ancien cycle s'arrête le 29/11.
  assert.ok(calendarEvent(at(2026, 11, 29)), 'ancien cycle jusqu\'au 29/11');
  for (const d of [[11, 30], [12, 1], [12, 13]]) {
    assert.equal(calendarEvent(at(2026, ...d)), null, `${d[1]}/${d[0]} : avant-première`);
    assert.equal(festAt(at(2026, ...d)).sheet, '2026-12-p');
    assert.equal(festCycleAt(at(2026, ...d)).phase, 'grand');
  }
  for (const d of [14, 20, 27]) {
    assert.equal(calendarEvent(at(2026, 12, d)), null, `${d}/12 : Festival`);
    assert.equal(festCycleAt(at(2026, 12, d)).phase, 'aurora');
    assert.equal(festAt(at(2026, 12, d)).sheet, 'aurora_fest');
  }
  for (const d of [28, 29, 31]) {
    assert.equal(calendarEvent(at(2026, 12, d)), null, `${d}/12 : fini`);
    assert.equal(festAt(at(2026, 12, d)), null, `${d}/12 : pas de fête (échange)`);
    assert.equal(festCycleAt(at(2026, 12, d)).phase, 'exchange');
  }
  assert.equal(festCycleAt(at(2026, 11, 29)), null, 'avant l\'avant-première : les Fêtes ne disent rien');
  assert.equal(EVENTS.end, '2026-12-28');
});

function oldSave(now) {
  resetLive();
  const s = createNewState(now);
  const base = { cleared: 0, bought: {}, goals: {}, claimed: [], boss: { day: '', used: 0, best: 0 }, fragment: false };
  s.economy.events['ancients-1'] = { ...base, cleared: 12, coins: 40 };
  s.economy.events['ancients-2'] = { ...base, cleared: 3, coins: 15 };
  // Marché des Lueurs : 5 000 monstres (lanterne allumée : +5, avance : 5 000 / 250 = 20), 10 boss (10), 12 Lueurs dépensées.
  s.economy.events['lights-1'] = { ...base, coins: 0, goals: { kills: 5000, bosses: 10 }, claimed: ['kills'], lights: { steps: [0], spent: 12, bought: { keys: 1 } } };
  s.economy.events['fest-2027-01-g'] = { ...base, coins: 7 }; // une Fête : pas touchée par cette migration
  return s;
}

test('B3/B4 : migration — écus et Lueurs restants changés en éclats, une seule fois, sauvegarde conservée', () => {
  const s = oldSave(at(2026, 11, 20));
  const left = legacyLeftovers(s);
  assert.deepEqual(left, { coins: 55, lueurs: 5 + 20 + 10 - 12, shards: (55 + 23) * FEST_RULES.leftoverShards });
  assert.equal(settleLegacyEvents(s, at(2026, 11, 29)).shards, 0, 'avant l\'avant-première du 30/11 : l\'ancien moteur tourne encore, rien ne bouge');
  assert.equal(s.economy.events['ancients-1'].coins, 40);
  // Rechargement d'une sauvegarde d'avant la 10.23 : tout est gardé.
  const back = sanitizeState(JSON.parse(JSON.stringify(s)), undefined, at(2026, 12, 28));
  assert.equal(back.economy.events['ancients-2'].coins, 15);
  assert.deepEqual(back.economy.events['lights-1'].lights, { steps: [0], spent: 12, bought: { keys: 1 } });
  const shards0 = back.materials.shards;
  const r = settleLegacyEvents(back, at(2026, 12, 28));
  assert.deepEqual(r, left);
  assert.equal(back.materials.shards, shards0 + left.shards);
  assert.equal(back.economy.events['ancients-1'].coins, 0);
  assert.equal(back.economy.events['ancients-1'].cleared, 12, 'progression gardée');
  assert.equal(back.economy.events['fest-2027-01-g'].coins, 7, 'les Fêtes ne sont pas touchées');
  assert.match(legacyMessage(r), /55 écus et 23 Lueurs changés en 780 éclats/);
  // Une seule fois, y compris après un rechargement.
  assert.equal(settleLegacyEvents(back, at(2026, 12, 29)).shards, 0);
  const again = sanitizeState(JSON.parse(JSON.stringify(back)), undefined, at(2027, 1, 2));
  assert.equal(settleLegacyEvents(again, at(2027, 1, 2)).shards, 0, 'rien après rechargement : le message ne ressort pas');
  assert.equal(again.materials.shards, shards0 + left.shards);
  // Pendant le Festival, l'ancien moteur est déjà muet : la conversion a lieu dès le 14/12.
  const s2 = oldSave(at(2026, 11, 20));
  assert.equal(settleLegacyEvents(s2, at(2026, 12, 15)).shards, left.shards);
  // v10.24.3 : et dès l'avant-première du 30/11.
  const s3 = oldSave(at(2026, 11, 20));
  assert.equal(settleLegacyEvents(s3, at(2026, 11, 30)).shards, left.shards);
  // Partie neuve : rien à faire.
  resetLive();
  assert.equal(settleLegacyEvents(createNewState(at(2027, 1, 3)), at(2027, 1, 3)).shards, 0);
});

// ---- Configuration des mois ----------------------------------------------------------------------------------------
const bossIds = () => new Set([...Object.keys(GB.GRAND_BOSSES), ...GB.GIANTS.map((g) => g.id), ...(GB.EVENT_BOSSES ?? []).map((b) => b.id)]);
const unitById = (id) => UNITS.find((u) => u.id === id);

test('configuration des mois : schéma de chaque fichier data/seasons/AAAA-MM.js', () => {
  assert.deepEqual(Object.keys(SEASONS), ['2027-01', '2027-02', '2027-03', '2027-04']);
  for (const [k, s] of Object.entries(SEASONS)) {
    assert.equal(s.month, k);
    assert.deepEqual(seasonProblems(s), [], k);
    for (const p of seasonArtPaths(s)) assert.ok(existsSync(p), `${k} : dessin introuvable ${p} (mettre null = « Dessin à faire »)`);
  }
  assert.deepEqual(seasonProblems({ month: '2027-13', boss: 3, secondaryMode: 'x', extra: 1 }).length, 4, 'le contrôle du schéma attrape les erreurs');
  // Rotation du mode secondaire (image 08).
  assert.deepEqual(['2027-01', '2027-02', '2027-03', '2027-04'].map((k) => SEASONS[k].secondaryMode), ['rift', 'tower', 'squad', 'relic_hunt']);
});

test('configuration des mois : les ids existent (ou sont dans la liste « à créer » du plan, et n\'existent pas encore)', () => {
  const bosses = bossIds();
  const pendingBoss = new Set(SEASON_PENDING_IDS.boss);
  const pendingUnit = new Set(SEASON_PENDING_IDS.unit);
  for (const id of pendingBoss) assert.ok(!bosses.has(id), `${id} existe : le retirer de SEASON_PENDING_IDS.boss`);
  for (const id of pendingUnit) assert.ok(!unitById(id), `${id} existe : le retirer de SEASON_PENDING_IDS.unit`);
  for (const [k, s] of Object.entries(SEASONS)) {
    if (s.boss && !pendingBoss.has(s.boss)) assert.ok(bosses.has(s.boss), `${k} : boss inconnu ${s.boss}`);
    for (const f of ['featured', 'freeHero']) {
      const id = s[f];
      if (!id || pendingUnit.has(id)) continue;
      const u = unitById(id);
      assert.ok(u, `${k} : unité inconnue ${id}`);
      assert.equal(u.rarity, f === 'featured' ? 'legendary' : 'epic', `${k} : ${id}`);
      if (f === 'featured') assert.ok(LIVE_FEATURED_UNITS[id], `${k} : ${id} doit être activable en vedette (data/live-catalog.js)`);
    }
    for (const m of s.missions?.event ?? []) assert.ok(m.id);
  }
  for (const k of Object.keys(SECONDARY_MODES)) assert.equal(typeof SECONDARY_MODES[k].ready, 'boolean');
});

test('festMonth lit la configuration : titres et monnaie tout de suite, ids « à créer » ignorés (rotation)', () => {
  const jan = festMonth(0);
  assert.equal(jan.season, '2027-01');
  assert.equal(jan.grand.title, 'La Nuit du Grand Gel');
  assert.equal(jan.grand.currency, 'Flocons');
  assert.equal(jan.light.secondaryMode, 'rift');
  for (const i of [0, 1, 2, 3]) {
    const mo = festMonth(i);
    const s = SEASONS[mo.month];
    const ready = (id, list) => !list.includes(id);
    if (!ready(s.boss, SEASON_PENDING_IDS.boss)) assert.notEqual(mo.grand.boss, s.boss, `${mo.month} : boss pas encore créé → rotation`);
    else assert.equal(mo.grand.boss, s.boss);
    if (!ready(s.featured, SEASON_PENDING_IDS.unit)) assert.ok(LIVE_FEATURED_UNITS[mo.grand.featured], `${mo.month} : vedette de repli`);
    assert.ok(GB.GRAND_BOSSES[mo.grand.boss] || bossIds().has(mo.grand.boss));
    if (!SECONDARY_MODES[s.secondaryMode].ready) assert.notEqual(mo.light.title, s.titles.secondary, 'mode pas encore jouable : pas son titre');
  }
  // v10.23 lot C-4 : les personnages du mois existent : février prend les siens (Séraphine, Kael).
  assert.equal(festMonth(1).grand.featured, 'seraphine');
  assert.equal(festMonth(1).grand.freeHero, 'kael');
  assert.equal(festMonth(1).light.hero, 'rose_blade');
  // Au-delà des fichiers : rotation automatique, mode secondaire tournant.
  assert.equal(festMonth(4).season, null);
  assert.equal(festMonth(4).light.secondaryMode, 'rift');
});
