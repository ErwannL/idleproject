// v10.23 lot C-5 : missions en 5 onglets (Jour, Événement, Boss, Défis, Semaine 2), nouveaux types comptés une seule fois,
// récompenses sans essences ni nouvelle monnaie, fragment Légendaire 1 par mois, boutique avec la copie du héros gratuit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resetLive } from '../src/core/live.js';
import { createNewState } from '../src/core/state.js';
import { trackMissions } from '../src/core/missions.js';
import { buyFest, claimFestAll, claimFestMission, currentFest, festFight, festMissionList, festMissions, festRecord, festShop } from '../src/core/fest.js';
import { startEventChallenge } from '../src/core/event-challenges.js';
import { eventBossStatus } from '../src/core/event-boss.js';
import { freeHeroProgress } from '../src/core/event-heroes.js';
import { FEST_FRAGMENT_SUBSTITUTE, FEST_MISSIONS, FEST_MISSION_TABS, FEST_MISSION_TYPES, FEST_SHOPS } from '../src/data/fest.js';
import { MISSION_TYPES_OK } from '../src/data/seasons/index.js';
import { patterns1023Missions as enP, EXACT_1023_MISSIONS as EN } from '../src/i18n/en-1023-missions.js';
import { patterns1023Missions as koP, EXACT_1023_MISSIONS as KO } from '../src/i18n/ko-1023-missions.js';

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
const D3 = at(2027, 1, 3);
const D20 = at(2027, 1, 20);
const NEW_TYPES = ['expedition_stages', 'expedition_stars', 'boss_damage', 'survival_wave', 'challenge_clears', 'relics_found'];
const strong = { dps: 200, hpOf: () => 1000 };
const weak = { dps: 40, hpOf: () => 1000 };
const fresh = () => { resetLive(); const s = createNewState(); s.maxStage = 100; return s; };
const find = (s, id, t) => festMissionList(festMissions(s, t)).find((m) => m.id === id);

test('C-5 : 5 onglets ; Semaine 2 verrouillée pendant le grand événement, ouverte au secondaire', () => {
  const s = fresh();
  assert.deepEqual(FEST_MISSION_TABS, ['daily', 'event', 'boss', 'challenges', 'week2']);
  const g = festMissions(s, D3);
  for (const k of FEST_MISSION_TABS) assert.ok(Array.isArray(g[k]), k);
  assert.ok(g.daily.length && g.event.length && g.boss.length && g.challenges.length);
  assert.equal(g.week2.length, 0);
  assert.equal(g.week2Opens, at(2027, 1, 15, 0));
  assert.ok(g.event.some((m) => m.type === 'expedition_stages') && g.event.some((m) => m.type === 'relics_found'));
  const hp = eventBossStatus(s, D3).hpMax;
  assert.deepEqual(g.boss.filter((m) => m.pct).map((m) => m.n), [0.1, 0.25, 0.5, 1].map((p) => Math.round(hp * p)), 'objectifs du Boss = part des PV du mois');
  const l = festMissions(s, D20);
  assert.equal(currentFest(D20).kind, 'light');
  assert.deepEqual(l.week2.filter((m) => !m.d1).map((m) => m.id), FEST_MISSIONS.light.event.map((m) => m.id));
  assert.equal(l.event.length + l.boss.length + l.challenges.length, 0);
  // chaque mission a un bouton « Aller » valide (onglet du jeu ou partie de l'événement)
  for (const t of NEW_TYPES) assert.match(FEST_MISSION_TYPES[t].tab, /^hub:(adventure|boss|survival)$/);
  for (const t of NEW_TYPES) assert.ok(MISSION_TYPES_OK.includes(t));
});

test('C-5 : nouveaux types comptés une seule fois (émis par C-1..C-3, jamais recomptés)', (ctx) => {
  ctx.mock.timers.enable({ apis: ['Date'], now: D3 });
  const s = fresh();
  festFight(s, 1, weak, D3); // 1re victoire : étape + 1 étoile
  festFight(s, 1, strong, D3); // rejouée : +2 étoiles, pas d'étape
  festFight(s, 1, strong, D3); // rien de plus
  assert.equal(find(s, 'g_exp_stages', D3).p, 1);
  assert.equal(find(s, 'g_exp_stars', D3).p, 3);
  assert.equal(startEventChallenge(s, 'mages_only', { dps: 1e9, hpOf: () => 1 }, D3).error ?? 'ok', 'team'); // garde d'équipe : aucun compte
  assert.equal(find(s, 'c_1', D3).p, 0);
  trackMissions(s, 'challenge_clears', 1);
  trackMissions(s, 'survival_wave', 12); // record 0 → 12 (event-survival n'envoie que la montée du record)
  trackMissions(s, 'relics_found', 1);
  trackMissions(s, 'boss_damage', 1000);
  assert.equal(find(s, 'c_1', D3).p, 1);
  assert.equal(find(s, 'v_10', D3).p, 10);
  assert.equal(find(s, 'v_25', D3).p, 12);
  assert.equal(find(s, 'g_relics', D3).p, 1);
  assert.equal(find(s, 'b_10', D3).p, 1000);
  // le source des émetteurs : un seul appel par type, au moment où la valeur change
  const src = ['event-expedition', 'event-boss', 'event-survival', 'event-challenges', 'event-relics'].map((f) => readFileSync(new URL(`../src/core/${f}.js`, import.meta.url), 'utf8')).join('\n');
  for (const t of NEW_TYPES) assert.equal(src.split(`trackMissions(state, '${t}'`).length - 1, 1, `${t} : un seul émetteur`);
  assert.ok(!/trackMissions\(/.test(readFileSync(new URL('../src/core/fest.js', import.meta.url), 'utf8')), 'core/fest.js ne recompte pas');
});

test('C-5 : récompenses autorisées seulement (pas d\'essences, pas de nouvelle monnaie)', () => {
  const ok = new Set(['gems', 'ticketLimited', 'ticketPermanent', 'ticketPet', 'gold', 'grimoire', 'ascension', 'shards', 'ssrFragment', 'keys']);
  const lists = [...Object.values(FEST_MISSIONS.grand), ...Object.values(FEST_MISSIONS.light)].flat();
  for (const m of lists) for (const k of Object.keys(m.give ?? {})) assert.ok(ok.has(k), `${m.id ?? m.type} : ${k}`);
  for (const t of ['boss', 'challenges']) for (const m of FEST_MISSIONS.grand[t]) assert.ok(m.give && m.coins > 0);
  const gives = new Set(lists.flatMap((m) => Object.keys(m.give ?? {})));
  for (const k of ['gems', 'ticketLimited', 'gold', 'grimoire', 'ascension', 'shards', 'ssrFragment']) assert.ok(gives.has(k), `récompense ${k} présente`);
  assert.ok(!gives.has('essence') && !gives.has('mastery'));
});

test('C-5 : fragment Légendaire universel 1 par mois au plus (drapeau partagé avec la Carte)', (ctx) => {
  ctx.mock.timers.enable({ apis: ['Date'], now: D3 });
  const s = fresh();
  const hp = eventBossStatus(s, D3).hpMax;
  trackMissions(s, 'boss_damage', hp);
  const frag0 = s.economy.wallet.ssrFragment ?? 0;
  const r = claimFestMission(s, 'b_100', D3);
  assert.equal(r.given.ssrFragment, 1);
  assert.equal(festRecord(s, D3).fragment, true);
  assert.equal(claimFestMission(s, 'b_100', D3), null, 'une seule fois');
  // Un autre joueur a déjà eu le fragment du mois sur la Carte : la mission donne le remplacement.
  const s2 = fresh();
  festRecord(s2, D3).fragment = true;
  trackMissions(s2, 'boss_damage', hp);
  const r2 = claimFestMission(s2, 'b_100', D3);
  assert.equal(r2.given.ssrFragment, undefined);
  assert.equal(r2.given.gems, FEST_FRAGMENT_SUBSTITUTE.gems);
  assert.equal((s2.economy.wallet.ssrFragment ?? 0), frag0);
});

test('C-5 : « Tout récupérer » par onglet, puis tout', (ctx) => {
  ctx.mock.timers.enable({ apis: ['Date'], now: D3 });
  const s = fresh();
  trackMissions(s, 'challenge_clears', 5);
  trackMissions(s, 'relics_found', 6);
  const r = claimFestAll(s, D3, 'challenges');
  assert.ok(r.coins > 0);
  assert.equal(festMissions(s, D3).challenges.filter((m) => m.ready).length, 0);
  assert.equal(find(s, 'g_relics', D3).ready, true, 'l\'onglet Événement attend');
  const all = claimFestAll(s, D3);
  assert.ok(all.given.shards >= 500);
  assert.equal(festMissionList(festMissions(s, D3)).filter((m) => m.ready).length, 0);
  assert.equal(claimFestAll(s, D3), null);
});

test('C-5 : boutique du mois : copie du héros gratuit via grantFreeHeroCopy(…, \'shop\'), une seule fois', () => {
  const s = fresh();
  assert.ok(FEST_SHOPS.grand.some((i) => i.copy === 'freeHero'));
  const item = festShop(s, D3).find((i) => i.copy === 'freeHero');
  assert.equal(item.unit, 'bram');
  festRecord(s, D3).coins = 1000;
  const r = buyFest(s, item.id, D3);
  assert.equal(r.units[0].id, 'bram');
  assert.equal(festRecord(s, D3).coins, 1000 - item.price);
  assert.ok(freeHeroProgress(s, D3).steps.find((x) => x.at === 'shop').got);
  assert.equal(festShop(s, D3).find((i) => i.copy === 'freeHero').left, 0);
  assert.equal(buyFest(s, item.id, D3), null);
  assert.equal(festRecord(s, D3).coins, 1000 - item.price);
});

test('C-5 : interface (actions, onglets) et règle PC / téléphone', () => {
  const tabs = readFileSync(new URL('../src/ui/fest-tabs.js', import.meta.url), 'utf8');
  for (const a of ['fest-missions-tab', 'fest-mission', 'fest-mission-all', 'fest-go']) assert.ok(tabs.includes(`data-action="${a}"`), a);
  const ui = readFileSync(new URL('../src/ui/ui.js', import.meta.url), 'utf8');
  for (const a of ['fest-missions-tab', 'fest-mission', 'fest-mission-all', 'fest-go']) assert.ok(ui.includes(`case '${a}'`), a);
  const css = readFileSync(new URL('../src/ui/fest1014.css', import.meta.url), 'utf8');
  const block = css.slice(css.indexOf('v10.23 lot C-5'), css.indexOf('fin v10.23 lot C-5'));
  const rules = block.split('\n').filter((l) => l.startsWith('#app'));
  assert.ok(rules.length > 4);
  for (const r of rules) {
    const sizing = /(display|grid-template|padding|font-size|min-height|width|gap|margin)\s*:/.test(r) && !/:disabled|\.on |fh-badge/.test(r);
    if (sizing) assert.match(r, /^#app(\.m-phone|:not\(\.m-phone\))/, `règle séparée : ${r.slice(0, 60)}`);
  }
});

test('C-5 : textes en anglais et en coréen', () => {
  for (const k of ['Jour', 'Événement', 'Boss', 'Défis', 'Semaine 2']) { assert.ok(EN[k], k); assert.ok(KO[k], k); }
  const labels = Object.values(FEST_MISSIONS.grand).flat().filter((m) => NEW_TYPES.includes(m.type))
    .map((m) => FEST_MISSION_TYPES[m.type].label.replace('{n}', (m.n ?? 1234567).toLocaleString('fr-FR')));
  for (const l of labels) {
    for (const P of [enP(), koP()]) assert.ok(P.some(([re]) => re.test(l)), l);
  }
  const [re, fn] = enP().find(([r]) => r.test('Infliger 1 234 567 dégâts au World Boss'));
  assert.equal(fn('Infliger 1 234 567 dégâts au World Boss'.match(re)), 'Deal 1,234,567 damage to the World Boss');
});

test('C-5 : Semaine 2 reprend les missions du mode secondaire (lot D-1) sans les recompter', async () => {
  const { week2Missions } = await import('../src/core/event-tower.js');
  const { festReady } = await import('../src/core/fest.js');
  const s = fresh();
  const d1 = week2Missions(s, D20);
  const w = festMissions(s, D20).week2;
  for (const m of d1) assert.ok(w.some((x) => x.id === m.id && x.d1), m.id);
  assert.equal(festReady(s, D20) >= 0, true);
});
