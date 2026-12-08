// v10.39 (agent 5) : événement, cohérence. Tuile Brèche sur la page, Défis en onglet du hub, pastilles par une seule fonction,
// barre du mois pendant le combat du World Boss du mois, « Préparer l'équipe » des Défis, vue noire en quittant la fête.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resetLive } from '../src/core/live.js';
import { createNewState } from '../src/core/state.js';
import { currentFest, festRecord } from '../src/core/fest.js';
import { teamProblem } from '../src/core/event-challenges.js';
import { EVENT_CHALLENGES } from '../src/data/event-relics.js';
import { challengeTeamPlan, daySummaryHtml, festBadges } from '../src/ui/fest-hub.js';
import { monthBarFrac, topRunsHtml } from '../src/ui/world-boss.js';

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
const D8 = at(2027, 1, 8);
const read = (f) => readFileSync(f, 'utf8');
const fresh = () => { resetLive(); const s = createNewState(); s.maxStage = 100; return s; };

test('2 : le hub a un onglet Défis, dans le même ordre que les tuiles de la page', () => {
  const hub = read('src/ui/fest-hub.js');
  const grand = hub.slice(hub.indexOf('  grand: ['), hub.indexOf('  light: ['));
  const hubOrder = [...grand.matchAll(/id: '(\w+)'/g)].map((m) => m[1]);
  assert.deepEqual(hubOrder, ['adventure', 'boss', 'rift', 'survival', 'challenges', 'missions', 'shop']);
  const page = read('src/ui/event-page.js');
  const tiles = page.slice(page.indexOf('  const tiles = ['), page.indexOf("].join('')", page.indexOf('  const tiles = [')));
  const pageOrder = [...tiles.matchAll(/tile\('(\w+)'/g)].map((m) => m[1]);
  assert.deepEqual(pageOrder, ['adventure', 'boss', 'rift', 'survival', 'challenges', 'missions', 'shop']);
});

test('1 : la page Événement a la tuile Brèche, même gabarit que les autres, ouvrant l\'onglet Brèche du hub', () => {
  const page = read('src/ui/event-page.js');
  assert.match(page, /tile\('rift', 'Brèche'[^\n]*data-action="fest-go" data-value="hub:rift"/);
  assert.match(page, /rift: 'assets\/ui\/art1014\/fest_rift_bg\.png'/, 'décor de la Brèche quand le mois n\'a pas de dessin de tuile');
  assert.ok(existsSync('assets/ui/art1014/fest_rift_bg.png'));
});

test('3 : les pastilles de la page et du hub viennent de la même fonction festBadges', () => {
  const page = read('src/ui/event-page.js');
  assert.match(page, /festBadges\(state, f, now\)/);
  const hub = read('src/ui/fest-hub.js');
  assert.match(hub, /const badge = festBadges\(state, f, now\)/);
  // plus de calcul de pastille propre à la page
  assert.ok(!/c\.chests\.length\)/.test(page) && !/c\.waves\.length\)/.test(page));
  const s = fresh();
  festRecord(s, D8).cleared = 12;
  const f = currentFest(D8);
  const a = festBadges(s, f, D8);
  const b = festBadges(s, f, D8);
  assert.deepEqual(a, b);
  for (const k of ['adventure', 'boss', 'rift', 'survival', 'challenges', 'missions', 'shop']) assert.equal(typeof a[k], 'number', k);
  // les Défis ouverts jamais tentés comptent (v10.39 : comme le résumé du jour) ; un défi réussi ou déjà tenté ne compte plus
  assert.equal(a.challenges, EVENT_CHALLENGES.filter((c) => c.day <= f.day).length);
});

test('4 : la barre du mois descend avec les dégâts de l\'essai (monthBarFrac)', () => {
  assert.equal(monthBarFrac({ maxHp: 5 }, 10), null, 'pas un boss du mois');
  const setup = { boss14: true, hpLeft: 980, hpMax: 1000 };
  assert.equal(monthBarFrac(setup, 0), 0.98);
  assert.equal(monthBarFrac(setup, 20), 0.96);
  assert.equal(monthBarFrac(setup, 5000), 0, 'jamais en dessous de 0');
  assert.equal(monthBarFrac({ boss14: true, hpLeft: 1000, hpMax: 1000 }, -5), 1);
  const wb = read('src/ui/world-boss.js');
  assert.match(wb, /const frac = monthBar \? monthBarFrac\(setup, fight\.damage\) : p\.frac/);
});

test('5 : Préparer l\'équipe pose les Mages possédés (les meilleurs d\'abord) sans toucher aux familiers', () => {
  const s = fresh();
  s.companions.owned = { pyromancer: { stars: 1, level: 5 }, witch: { stars: 3, level: 10 }, ice_empress: { stars: 2, level: 20 }, squire: { stars: 5, level: 20 }, cat: { stars: 1, level: 1 } };
  s.companions.equipped = ['squire', 'cat'];
  const plan = challengeTeamPlan(s, 'mage');
  assert.equal(plan.none, false);
  assert.deepEqual(plan.remove, ['squire']);
  assert.deepEqual(plan.add.slice(0, 2), ['witch', 'ice_empress']);
  assert.ok(plan.team.includes('cat'), 'le familier reste');
  // appliqué comme le fait main.js (toggleCompanion) : la condition du défi est remplie
  s.companions.equipped = plan.team;
  assert.equal(teamProblem(s, EVENT_CHALLENGES.find((c) => c.id === 'mages_only')), null);
});

test('5 : Préparer l\'équipe sans Soutien retire les Soutiens ; aucun Mage possédé : rien à faire', () => {
  const s = fresh();
  s.companions.owned = { priestess: { stars: 1, level: 1 }, squire: { stars: 1, level: 1 } };
  s.companions.equipped = ['priestess', 'squire'];
  const plan = challengeTeamPlan(s, '!healer');
  assert.deepEqual(plan.remove, ['priestess']);
  assert.ok(!plan.none);
  assert.equal(challengeTeamPlan(s, 'mage').none, true);
  const hub = read('src/ui/fest-hub.js');
  const act = hub.slice(hub.indexOf("case 'fest-team-prep'"), hub.indexOf('default: return false;', hub.indexOf("case 'fest-team-prep'")));
  assert.ok(!/openTab/.test(act), 'reste sur la page des Défis (plus de détour par Compagnons)');
});

test('6 : quitter la fête vers un onglet ferme aussi la page Événement (cause de la vue figée en haut)', () => {
  const hub = read('src/ui/fest-hub.js');
  assert.match(hub, /function leaveTo\(ui, tab\)[\s\S]*ui\.events = null/);
  assert.ok(!/fest-hub-go/.test(hub), 'les boutons du hub passent par open-tab, qui ferme la page Événement');
  assert.ok(!/closeFestHub\(ui\); ui\.openTab\(/.test(hub.replace(/function leaveTo[\s\S]*?\n}\n/, '')));
});

test('emplacements : le résumé du jour et les meilleurs essais ne montrent rien sans donnée', () => {
  assert.equal(daySummaryHtml(null), '');
  assert.equal(daySummaryHtml({ items: [] }), '');
  assert.equal(topRunsHtml(undefined), '');
  assert.equal(topRunsHtml([]), '');
  assert.match(daySummaryHtml({ done: true }), /Tout est fait pour aujourd'hui ✓/);
  assert.match(daySummaryHtml({ items: [{ text: '2/3 essais de boss', tab: 'boss' }] }), /data-value="boss"/);
  const html = topRunsHtml([{ rank: 1, d: 5e6, day: '08/12', record: true, isNew: true }, { rank: 2, d: 4e6, day: '07/12' }]);
  assert.match(html, /wb-top-new/);
  assert.equal((html.match(/<li/g) ?? []).length, 2);
});
