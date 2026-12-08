// v10.23 lot C-1 : Expédition (étoiles, coffres d'étoiles, coffres « ? », héros gratuit), Reliques temporaires, Défis.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resetLive } from '../src/core/live.js';
import { createNewState, sanitizeState } from '../src/core/state.js';
import { currentFest, festFight, festRecord } from '../src/core/fest.js';
import { claimStarChest, expeditionStatus, setFreeHeroGranter, starsFor } from '../src/core/event-expedition.js';
import { equipRelic, relicBonus, relicsStatus, upgradeRelic } from '../src/core/event-relics.js';
import { challengeStatus, startEventChallenge } from '../src/core/event-challenges.js';
import { CHALLENGE_MODIFIERS } from '../src/core/challenge.js';
import { EVENT_CHALLENGES, EXPEDITION, RELIC_POOL, RELIC_RULES, relicsOfMonth, sanitizeExp } from '../src/data/event-relics.js';

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
const D1 = at(2027, 1, 1);
const D7 = at(2027, 1, 7);
const D20 = at(2027, 1, 20); // secondaire : reliques inactives
const hpOf = () => 1000;
const strong = { dps: 200, hpOf }; // 1000 / 6000 → 3 étoiles
const mid = { dps: 60, hpOf }; // 1000 / 1800 → 2 étoiles
const weak = { dps: 40, hpOf }; // 1000 / 1200 → 1 étoile
const fresh = () => { resetLive(); const s = createNewState(); s.maxStage = 100; return s; };
// Test du grand événement : le gardien suit la courbe guardianV2 (data/fest.js) de la force figée au 1er combat.
// v10.39 : 0,25 × 2^(n/10) ; `grow(i)` garde l'ancienne marge (3 étoiles jusqu'à l'étape 16, victoire jusqu'à 30).
// `grow(i)` : un joueur qui progresse assez pour faire 3 étoiles à l'étape i (force de référence : 200).
const grow = (i) => ({ dps: 200 * Math.max(1, 3 * (0.25 + 0.035 * i)), hpOf });
const clearTo = (s, n, p = null, now = D1) => { for (let i = festRecord(s, now).cleared + 1; i <= n; i++) assert.equal(festFight(s, i, p ?? grow(i), now).won, true); };

test('C-1 : 1 à 3 étoiles selon le temps restant au combat', () => {
  assert.equal(starsFor(6000, 1000), 3);
  assert.equal(starsFor(3000, 1000), 3);
  assert.equal(starsFor(1800, 1000), 2);
  assert.equal(starsFor(1200, 1000), 1);
  assert.equal(starsFor(900, 1000), 0, 'défaite : aucune étoile');
});

test('C-1 : festFight note les étoiles, on garde le meilleur en rejouant (sans monnaie)', () => {
  const s = fresh();
  assert.equal(currentFest(D1).kind, 'grand');
  // Test du grand événement : force de référence 60 → gardien de l'étape 1 = 60 × 30 s × 0,285 = 513 PV → 1200 / 513 : 2 étoiles.
  festRecord(s, D1).powerRef = 60;
  const r1 = festFight(s, 1, weak, D1);
  assert.equal(r1.stars.stars, 2);
  const coins = festRecord(s, D1).coins;
  const r2 = festFight(s, 1, mid, D1);
  assert.equal(r2.replay, true);
  assert.equal(r2.stars.gained, 1);
  assert.equal(festRecord(s, D1).coins, coins, 'rejouer ne donne pas de monnaie');
  assert.equal(festFight(s, 1, weak, D1).stars.stars, 3, 'un moins bon combat ne fait pas perdre d\'étoile');
  assert.equal(festFight(s, 3, strong, D1).error, 'locked');
  assert.equal(expeditionStatus(s, D1).stars, 3);
  assert.equal(expeditionStatus(s, D1).total, 90);
});

test('C-1 : coffres d\'étoiles à 10, 20, 30 (une fois chacun, avec une relique)', () => {
  const s = fresh();
  assert.deepEqual(EXPEDITION.chests.map((c) => c.at), [10, 20, 30]);
  clearTo(s, 3);
  assert.equal(expeditionStatus(s, D1).stars, 9);
  assert.equal(claimStarChest(s, 10, D1), null, 'pas encore 10 étoiles');
  clearTo(s, 4);
  const st = expeditionStatus(s, D1);
  assert.equal(st.chests[0].ready, true);
  const gems = s.gems ?? 0;
  const r = claimStarChest(s, 10, D1);
  assert.ok(r && r.relic, 'coffre ouvert avec une relique');
  assert.ok((s.gems ?? 0) >= gems);
  assert.equal(claimStarChest(s, 10, D1), null, 'une seule fois');
  assert.equal(expeditionStatus(s, D1).chests[0].claimed, true);
});

test('C-1 : coffres « ? » (étapes 5, 15, 25) → reliques du mois, équipées tant qu\'il reste une place', () => {
  const s = fresh();
  clearTo(s, 25);
  const rs = relicsStatus(s, D1);
  const month = relicsOfMonth('2027-01');
  assert.equal(month.length, RELIC_RULES.perMonth);
  assert.deepEqual(rs.list.filter((r) => r.owned).map((r) => r.id), month.slice(0, 3).map((r) => r.id));
  assert.deepEqual(rs.equipped, month.slice(0, 3).map((r) => r.id));
  assert.deepEqual(expeditionStatus(s, D1).mystery.map((m) => m.opened), [true, true, true]);
  // Les 3 coffres d'étoiles donnent les 3 autres ; la 4e n'est pas équipée (3 places).
  for (const c of [10, 20, 30]) assert.ok(claimStarChest(s, c, D1));
  const all = relicsStatus(s, D1);
  assert.equal(all.list.filter((r) => r.owned).length, 6);
  assert.equal(all.equipped.filter(Boolean).length, 3);
});

test('C-1 : héros gratuit aux étapes 10, 20, 30 par grantFreeHeroCopy (point d\'appel isolé, stub)', () => {
  const s = fresh();
  setFreeHeroGranter(null);
  clearTo(s, 10);
  assert.equal(festFight(s, 11, strong, D1).hero, undefined);
  const calls = [];
  setFreeHeroGranter((st, f, key) => { calls.push([f.id, key]); return { id: 'stub', key }; });
  const s2 = fresh();
  const heroes = [];
  for (let i = 1; i <= 30; i++) { const r = festFight(s2, i, grow(i), D1); if (r.hero) heroes.push(r.hero.key); }
  assert.deepEqual(heroes, [10, 20, 30]);
  assert.deepEqual(calls.map((c) => c[1]), [10, 20, 30]);
  assert.ok(calls.every((c) => c[0] === 'fest-2027-01-g'));
  festFight(s2, 10, strong, D1); // rejouer : pas d'appel
  assert.equal(calls.length, 3);
  setFreeHeroGranter(null);
});

test('C-5 : reliques équipables (3), niveaux 1 à 3 avec la monnaie, actives seulement pendant le grand événement', () => {
  const s = fresh();
  clearTo(s, 5);
  const [first] = relicsOfMonth('2027-01');
  const rec = festRecord(s, D1);
  rec.coins = 0;
  assert.equal(upgradeRelic(s, first.id, D1), null, 'pas assez de monnaie');
  rec.coins = 1000;
  assert.equal(upgradeRelic(s, first.id, D1).level, 2);
  assert.equal(upgradeRelic(s, first.id, D1).level, 3);
  assert.equal(upgradeRelic(s, first.id, D1), null, 'niveau 3 au plus');
  assert.equal(rec.coins, 1000 - RELIC_RULES.upgradeCost[1] - RELIC_RULES.upgradeCost[2]);
  assert.equal(relicBonus(s, first.key, D1), first.per[2]);
  assert.equal(relicBonus(s, first.key, D20), 0, 'secondaire : inactive');
  assert.equal(equipRelic(s, '', 0, D1), true);
  assert.equal(relicBonus(s, first.key, D1), 0, 'retirée : plus de bonus');
  assert.equal(equipRelic(s, first.id, 2, D1), true);
  assert.equal(relicsStatus(s, D1).equipped[2], first.id);
  assert.equal(equipRelic(s, 'pas_a_moi', 1, D1), false);
  assert.equal(equipRelic(s, first.id, 3, D1), false, '3 places');
  // Rien n'est gardé : le mois suivant repart de zéro.
  assert.equal(relicsStatus(s, at(2027, 2, 2)).list.filter((r) => r.owned).length, 0);
});

test('C-4 : 5 défis, un nouveau tous les 3 jours, modificateurs de challenge.js', () => {
  assert.equal(EVENT_CHALLENGES.length, 5);
  assert.deepEqual(EVENT_CHALLENGES.map((c) => c.day), [1, 4, 7, 10, 13]);
  const ids = new Set(CHALLENGE_MODIFIERS.map((m) => m.id));
  for (const c of EVENT_CHALLENGES) for (const m of c.mods) assert.ok(ids.has(m), `${c.id} : ${m}`);
  for (const name of ['Mages seulement', 'Sans soigneur', '60 s', 'Contre le boss gelé']) assert.ok(EVENT_CHALLENGES.some((c) => c.name === name), name);
  const s = fresh();
  assert.deepEqual(challengeStatus(s, D1).list.map((c) => c.open), [true, false, false, false, false]);
  assert.deepEqual(challengeStatus(s, D7).list.map((c) => c.open), [true, true, true, false, false]);
  assert.equal(startEventChallenge(s, 'sixty', strong, D1).error, 'locked');
});

test('C-4 : condition d\'équipe, victoire comptée une fois', () => {
  const s = fresh();
  s.companions.equipped = ['priestess'];
  assert.equal(startEventChallenge(s, 'no_healer', strong, D7).error, 'team');
  assert.equal(startEventChallenge(s, 'mages_only', strong, D7).error, 'team');
  s.companions.equipped = ['pyromancer'];
  assert.equal(startEventChallenge(s, 'mages_only', { dps: 1, hpOf }, D7).won, false);
  const coins = festRecord(s, D7).coins;
  const r = startEventChallenge(s, 'mages_only', strong, D7);
  assert.equal(r.won, true);
  assert.ok(festRecord(s, D7).coins > coins);
  assert.equal(startEventChallenge(s, 'mages_only', strong, D7).again, true);
  assert.equal(challengeStatus(s, D7).cleared, 1);
  assert.equal(startEventChallenge(s, 'mages_only', strong, at(2027, 1, 20)).error, 'closed', 'secondaire : pas de défis');
});

test('C-1 : sauvegarde (rec.fest.exp) nettoyée et gardée', () => {
  const s = fresh();
  clearTo(s, 5);
  const back = sanitizeState(JSON.parse(JSON.stringify(s)));
  const e = back.economy.events['fest-2027-01-g'].fest.exp;
  assert.ok(e, 'exp gardé');
  assert.equal(Object.keys(e.stars).length, 5);
  assert.equal(e.relics.equipped.filter(Boolean).length, 1);
  const bad = sanitizeExp({ stars: { 1: 9, 99: 3, x: 2 }, chests: [10, 11], relics: { owned: { frost_shard: 7, nope: 1 }, equipped: ['frost_shard', 'frost_shard', 'nope'], found: ['s5', 'zz'] }, challenges: { done: ['sixty', 'x'] } });
  assert.deepEqual(bad.stars, { 1: 3 });
  assert.deepEqual(bad.chests, [10]);
  assert.deepEqual(bad.relics.owned, { frost_shard: 3 });
  assert.deepEqual(bad.relics.equipped, ['frost_shard', null, null]);
  assert.deepEqual(bad.relics.found, ['s5']);
  assert.deepEqual(bad.challenges.done, ['sixty']);
});

test('C-1 : données des reliques (6 par mois, ids uniques, 3 niveaux)', () => {
  assert.equal(new Set(RELIC_POOL.map((r) => r.id)).size, RELIC_POOL.length);
  for (const r of RELIC_POOL) assert.equal(r.per.length, 3, r.id);
  for (const m of ['2027-01', '2027-02', '2027-03', '2027-04']) assert.equal(new Set(relicsOfMonth(m).map((r) => r.id)).size, 6, m);
});

test('C-1 : CSS PC et téléphone séparés, blocs marqués dans les fichiers partagés, pas de faux dessin', () => {
  const css = readFileSync('src/ui/expedition1023.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const sels = css.split('}').map((b) => b.split('{')[0].trim()).filter(Boolean).flatMap((x) => x.split(',').map((y) => y.trim()));
  assert.ok(sels.length > 20);
  for (const sel of sels) assert.match(sel, /^#app(:not\(\.m-phone\)|\.m-phone)\s/, sel);
  for (const f of ['src/core/fest.js', 'src/data/fest.js', 'src/main.js', 'src/ui/ui.js', 'src/ui/fest-hub.js', 'index.html']) {
    assert.ok(readFileSync(f, 'utf8').includes('v10.23 lot C-1'), f);
  }
  const ui = readFileSync('src/ui/event-expedition.js', 'utf8');
  assert.match(ui, /Dessin à faire/);
  assert.doesNotMatch(ui, /relic_[a-z_]+\.png/, 'aucune image de relique inventée');
});

// v10.25 : l'Expédition reste accessible même quand le record est très au-dessus de la force du moment (après une Renaissance).
test('v10.25 : gardien de l\'Expédition à la mesure du joueur', () => {
  const s = fresh(); s.records = { ...(s.records ?? {}), bestStage: 480 }; s.maxStage = 5;
  const tough = { dps: 10, hpOf: () => 1e30 }; // l'ancien gardien (niveau du record) est imbattable
  // v10.39 : sans progresser, jusqu'à l'étape 20 (0,25 × 2^(20/10) = 1 × la force de départ ; data/fest.js guardianV2).
  for (let n = 1; n <= 20; n++) assert.equal(festFight(s, n, tough, D1).won, true, `étape ${n}`);
  assert.equal(festFight(s, 21, tough, D1).won, false, 'au-delà, il faut progresser');
  assert.equal(festFight(s, 21, { dps: 20, hpOf: tough.hpOf }, D1).won, true);
});
