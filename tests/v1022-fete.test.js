// v10.22 : FESTIVAL DES AURORES (aurora_fest) — dates des semaines, des régions et de la boutique (14/12, 21/12, 28/12),
// Carte « Terres boréales » (coffres, World Boss de région, Nouki aux étapes 10/25/40), passe, cadeaux du calendrier,
// report des Aurores d'une semaine à l'autre et conversion en or le 27/12 à minuit, sauvegarde.
import test from 'node:test';
import assert from 'node:assert/strict';
import { AURORA_FEST, AURORA_PASS, auroraEnd, auroraStageKind, auroraStart, auroraWeek, regionOpen } from '../src/data/aurora-fest.js';
import { FEST_SHEET_IDS, festAt, festLiveItems, festSheet } from '../src/data/fest.js';
import { buyFest, currentFest, festBossStatus, festRecord, festShop, settleFests } from '../src/core/fest.js';
import {
  auroraChain, auroraClock, auroraFight, auroraGifts, auroraMap, auroraPass, claimAuroraGift, claimAuroraPass, unlockAuroraPremium,
} from '../src/core/aurora-fest.js';
import { COMPANIONS } from '../src/data/companions.js';
import { killGoldAt } from '../src/core/economy.js';
import { resetLive } from '../src/core/live.js';
import { createNewState, sanitizeState } from '../src/core/state.js';

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime(); // heure locale, comme le calendrier
const D14 = at(2026, 12, 14);
const D21 = at(2026, 12, 21);
const D28 = at(2026, 12, 28);
const fresh = () => { resetLive(); const s = createNewState(at(2026, 12, 1)); s.companions.owned = {}; return s; };
const strong = { dps: 1e15, hpOf: () => 1 };
const weak = { dps: 1, hpOf: () => 1e9 };
// Nouki (snow_hunter) est livrée par la partie « personnages » : on l'ajoute le temps du test si elle manque encore.
function withNouki(fn) {
  const had = COMPANIONS.some((c) => c.id === 'snow_hunter');
  if (!had) COMPANIONS.push({ id: 'snow_hunter', name: 'Nouki', kind: 'ally', rarity: 'epic', sprite: 'ally_elf_archer' });
  try { return fn(); } finally { if (!had) COMPANIONS.splice(COMPANIONS.findIndex((c) => c.id === 'snow_hunter'), 1); }
}

test('données : 14 → 27/12, semaines 14-20 et 21-27, monnaie « Aurores », vedette Ysolde, héros gratuit Nouki', () => {
  assert.equal(AURORA_FEST.id, 'aurora_fest');
  assert.equal(AURORA_FEST.currencyKey, 'aurora');
  assert.equal(AURORA_FEST.currency, 'Aurores');
  assert.equal(AURORA_FEST.featured, 'aurora_blade');
  assert.equal(AURORA_FEST.freeHero, 'snow_hunter');
  assert.equal(auroraStart(), at(2026, 12, 14, 0));
  assert.equal(auroraEnd(), at(2026, 12, 28, 0), 'fin le 27/12 à minuit');
  assert.equal(auroraWeek(at(2026, 12, 13, 23)), 0);
  assert.equal(auroraWeek(D14), 1);
  assert.equal(auroraWeek(at(2026, 12, 20, 23)), 1);
  assert.equal(auroraWeek(D21), 2);
  assert.equal(auroraWeek(at(2026, 12, 27, 23)), 2);
  assert.equal(auroraWeek(D28), 0);
  assert.deepEqual(AURORA_FEST.regions.map((r) => r.boss), ['grimgel', 'brasko', 'glaceris', 'aurorax']);
  assert.ok(FEST_SHEET_IDS.includes('aurora_fest'));
  assert.equal(festSheet('aurora_fest').kind, 'aurora');
  assert.equal(festAt(at(2026, 12, 13, 23)).sheet, '2026-12-p', 'v10.24.3 : avant-première jusqu\'au 13/12');
  assert.equal(festAt(D14).id, 'aurora_fest');
  assert.equal(festAt(D28), null);
  const { events, banners } = festLiveItems(at(2026, 12, 1));
  assert.equal(events[0].sheet, '2026-12-p', 'v10.24.3 : avant-première de décembre');
  assert.equal(events[1].sheet, 'aurora_fest');
  assert.deepEqual(banners[1], { ref: 'aurora_blade', start: auroraStart(), end: auroraEnd() });
  assert.equal(festLiveItems(D28).events.some((e) => e.sheet === 'aurora_fest'), false, 'plus programmé une fois fini');
});

test('14/12 : semaine 1, régions 1-2 ouvertes, 3-4 fermées ; boutique semaine 1 ouverte, semaine 2 visible verrouillée', () => {
  const s = fresh();
  const f = currentFest(D14);
  assert.equal(f.kind, 'aurora');
  assert.equal(f.phase, 'play', 'pas d\'échange : on joue jusqu\'au bout');
  assert.equal(f.playEnd, auroraEnd());
  const c = auroraClock(D14);
  assert.equal(c.week, 1);
  assert.equal(c.weekEnd, D21 - 12 * 3600000, 'semaine 1 jusqu\'au 21/12 à 0 h');
  assert.deepEqual([0, 1, 2, 3].map((i) => regionOpen(i, D14)), [true, true, false, false]);
  const map = auroraMap(s, D14);
  assert.equal(map.total, 40);
  assert.deepEqual(map.regions.map((r) => r.open), [true, true, false, false]);
  assert.equal(map.stages[20].status, 'locked');
  const shop = festShop(s, D14);
  assert.equal(shop.filter((i) => i.week === 1).every((i) => i.status === 'open'), true);
  assert.equal(shop.filter((i) => i.week === 2).every((i) => i.status === 'soon' && !i.can), true, 'semaine 2 verrouillée');
  assert.equal(shop.find((i) => i.id === 'w2_ysolde').opensAt, at(2026, 12, 21, 0));
});

test('21/12 : semaine 2, régions 3-4 ouvertes ; boutique semaine 1 fermée, semaine 2 ouverte', () => {
  const s = fresh();
  assert.equal(auroraClock(D21).week, 2);
  assert.deepEqual(auroraMap(s, D21).regions.map((r) => r.open), [true, true, true, true]);
  const shop = festShop(s, D21);
  assert.equal(shop.filter((i) => i.week === 1).every((i) => i.status === 'closed' && !i.can), true);
  assert.equal(shop.filter((i) => i.week === 2).every((i) => i.status === 'open'), true);
});

test('28/12 : le Festival est fini (plus de fête, plus de boutique)', () => {
  const s = fresh();
  assert.equal(currentFest(D28), null);
  assert.equal(auroraMap(s, D28), null);
  assert.deepEqual(festShop(s, D28), []);
});

test('Carte : coffres « ? » aux étapes 5, 15, 25, 35 ; World Boss de région aux étapes 10, 20, 30, 40', () => {
  const kinds = Array.from({ length: 40 }, (_, i) => auroraStageKind(i + 1));
  assert.deepEqual(kinds.map((k, i) => (k === 'chest' ? i + 1 : 0)).filter(Boolean), [5, 15, 25, 35]);
  assert.deepEqual(kinds.map((k, i) => (k === 'boss' ? i + 1 : 0)).filter(Boolean), [10, 20, 30, 40]);
  const s = fresh();
  for (let n = 1; n <= 4; n += 1) assert.equal(auroraFight(s, n, strong, D14).won, true);
  const chest = auroraFight(s, 5, weak, D14);
  assert.equal(chest.won, true, 'le coffre s\'ouvre sans combat');
  assert.equal(chest.kind, 'chest');
  assert.ok(Object.keys(chest.reward.given).length > 0);
  assert.equal(auroraFight(s, 6, weak, D14).won, false, 'gardien trop solide');
  assert.equal(auroraFight(s, 8, strong, D14).error, 'locked', 'dans l\'ordre');
});

test('Nouki : donnée à l\'étape 10, une copie de plus aux étapes 25 et 40 ; « Enchaîner » s\'arrête aux régions fermées', () => withNouki(() => {
  const s = fresh();
  const r = auroraChain(s, strong, D14);
  assert.equal(r.won, 20, 'régions 1 et 2 en semaine 1');
  assert.equal(r.stop, 'week');
  assert.equal(r.units.length, 1, 'Nouki à l\'étape 10');
  assert.equal(r.units[0].isNew, true);
  assert.equal(s.companions.owned.snow_hunter.stars, 1);
  const r2 = auroraChain(s, strong, D21);
  assert.equal(r2.won, 20);
  assert.equal(r2.units.length, 2, 'copies aux étapes 25 et 40');
  assert.equal(s.companions.owned.snow_hunter.stars, 3);
  assert.equal(auroraMap(s, D21).cleared, 40);
}));

test('World Boss du Festival : ouvert quand la fin de sa région est franchie, dans sa fenêtre du calendrier', () => {
  const s = fresh();
  const t = at(2026, 12, 15);
  assert.equal(festBossStatus(s, t).open, false);
  assert.equal(festBossStatus(s, t).boss, 'grimgel');
  for (let n = 1; n <= 10; n += 1) auroraFight(s, n, strong, t);
  const st = festBossStatus(s, t);
  assert.equal(st.open, true);
  assert.equal(st.left, 3);
  assert.equal(festBossStatus(s, D14).open, false, 'Grimgel ouvre le 15/12');
  for (let n = 11; n <= 20; n += 1) auroraFight(s, n, strong, at(2026, 12, 18));
  assert.equal(festBossStatus(s, at(2026, 12, 18)).boss, 'brasko');
  assert.equal(festBossStatus(s, at(2026, 12, 25)).boss, 'brasko', 'Glacéris attend la fin du Lac gelé');
});

test('boutique : achats limités, Aurores reportées de la semaine 1 à la semaine 2, cosmétique gardé', () => {
  const s = fresh();
  const rec = festRecord(s, D14);
  rec.coins = 1000;
  assert.ok(buyFest(s, 'w1_lim', D14));
  assert.equal(rec.coins, 960);
  for (let i = 0; i < 9; i += 1) buyFest(s, 'w1_lim', D14);
  assert.equal(buyFest(s, 'w1_lim', D14), null, 'limite de 10');
  assert.equal(festShop(s, D14).find((i) => i.id === 'w1_lim').left, 0);
  assert.ok(buyFest(s, 'w1_frame', D14).look === 'frame_frost');
  assert.equal(buyFest(s, 'w1_frame', D14), null, 'une seule fois');
  assert.equal(buyFest(s, 'w2_awake', D14), null, 'semaine 2 pas encore ouverte');
  const left = rec.coins;
  assert.equal(festRecord(s, D21).coins, left, 'report : les Aurores passent à la semaine 2');
  assert.equal(buyFest(s, 'w1_perm', D21), null, 'semaine 1 fermée');
  assert.ok(buyFest(s, 'w2_awake', D21));
  assert.equal(rec.coins, left - 60);
});

test('fin : le 27/12 à minuit, les Aurores restantes deviennent de l\'or (une seule fois)', () => {
  const s = fresh();
  s.records.bestStage = 100;
  const rec = festRecord(s, D21);
  rec.coins = 250;
  const gold0 = s.gold;
  assert.equal(settleFests(s, at(2026, 12, 27, 23)), 0);
  assert.equal(rec.coins, 250, 'encore ouvert le 27 au soir');
  settleFests(s, D28);
  assert.equal(rec.coins, 0);
  const want = 250 * AURORA_FEST.leftoverGoldKills * killGoldAt(100);
  assert.equal(rec.fest.aurora.gold, want);
  assert.ok(s.gold > gold0);
  const g1 = s.gold;
  settleFests(s, at(2026, 12, 29));
  assert.equal(s.gold, g1, 'une seule fois');
});

test('passe : 30 paliers, gratuit puis premium (gemmes), récupération groupée', () => {
  assert.equal(AURORA_PASS.length, 30);
  const s = fresh();
  const rec = festRecord(s, D14);
  rec.fest.earned = AURORA_FEST.pass.per * 7 + 10;
  const p = auroraPass(s, D14);
  assert.equal(p.tier, 7);
  assert.equal(p.ready, 7);
  assert.ok(claimAuroraPass(s, D14));
  assert.equal(auroraPass(s, D14).ready, 0);
  s.gems = 0;
  assert.equal(unlockAuroraPremium(s, D14), false, 'pas assez de gemmes');
  s.gems = AURORA_FEST.pass.premiumGems;
  assert.equal(unlockAuroraPremium(s, D14), true);
  assert.equal(s.gems, 0);
  assert.equal(auroraPass(s, D14).ready, 7, 'les paliers premium déjà atteints');
  claimAuroraPass(s, D14);
  assert.deepEqual(rec.fest.aurora.prem.length, 7);
});

test('calendrier : 1 ticket limité par jour du 24 au 26/12, le jour même', () => {
  const s = fresh();
  assert.equal(claimAuroraGift(s, at(2026, 12, 23)), null);
  const t0 = s.economy.wallet.ticketLimited;
  assert.ok(claimAuroraGift(s, at(2026, 12, 24)));
  assert.equal(claimAuroraGift(s, at(2026, 12, 24, 20)), null, 'un par jour');
  assert.ok(claimAuroraGift(s, at(2026, 12, 26)));
  assert.equal(s.economy.wallet.ticketLimited, t0 + 2);
  const g = auroraGifts(s, at(2026, 12, 26));
  assert.deepEqual(g.map((x) => x.claimed), [true, false, true]);
  assert.ok(AURORA_FEST.calendar.find((b) => b.id === 'weekend' && b.from === '2026-12-19' && b.to === '2026-12-20'));
});

test('sauvegarde : passe, premium, cadeaux et cosmétiques gardés ; ancienne sauvegarde sans le champ : valeurs de départ', () => {
  const s = fresh();
  const rec = festRecord(s, D14);
  rec.coins = 500;
  rec.cleared = 12;
  Object.assign(rec.fest.aurora, { free: [1, 2], prem: [1], premium: true, gifts: ['2026-12-24'], looks: ['frame_frost'] });
  const back = sanitizeState(JSON.parse(JSON.stringify(s)));
  const r2 = back.economy.events.aurora_fest;
  assert.equal(r2.coins, 500);
  assert.equal(r2.cleared, 12);
  assert.deepEqual(r2.fest.aurora, { free: [1, 2], prem: [1], premium: true, gifts: ['2026-12-24'], looks: ['frame_frost'], gold: 0, converted: 0 });
  delete s.economy.events.aurora_fest.fest.aurora;
  const old = sanitizeState(JSON.parse(JSON.stringify(s)));
  assert.equal(old.economy.events.aurora_fest.fest.aurora, undefined);
  assert.deepEqual(festRecord(old, D14).fest.aurora, { free: [], prem: [], premium: false, gifts: [], looks: [], gold: 0 }, 'migration : valeurs de départ');
});
