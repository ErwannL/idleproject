// v10.24 lot 4bis : quêtes d'histoire (7 par grand événement, une par jour, rattrapables jusqu'au jour 14), missions des
// mécaniques des nouveaux boss (compteurs envoyés par core/event-boss.js), écran Récompenses en une page, i18n en/ko.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resetLive } from '../src/core/live.js';
import { createNewState } from '../src/core/state.js';
import { claimEventRewardsAll, claimFestAll, claimFestMission, currentFest, festMissions, festRecord} from '../src/core/fest.js';
import { trackBossMechanics } from '../src/core/event-boss.js';
import { freeHeroProgress, grantFreeHeroCopy } from '../src/core/event-heroes.js';
import { sanitizeFestRecord } from '../src/data/fest.js';
import { SEASONS, seasonProblems } from '../src/data/seasons/index.js';
import { GENERIC_QUESTS, questProblems } from '../src/data/event-quests.js';
import { patterns1023Missions as en23 } from '../src/i18n/en-1023-missions.js';
import { patterns1023Missions as ko23 } from '../src/i18n/ko-1023-missions.js';
import { EXACT_1024_QUESTS as EN, patterns1024Quests as enP } from '../src/i18n/en-1024-quests.js';
import { EXACT_1024_QUESTS as KO, patterns1024Quests as koP } from '../src/i18n/ko-1024-quests.js';

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
const fresh = () => { resetLive(); const s = createNewState(); s.maxStage = 100; return s; };
const story = (s, t) => festMissions(s, t).story;

test('4bis : janvier a 7 quêtes valides, Bram et Hivria parlent, quête 7 = copie ; repli générique', () => {
  const q = SEASONS['2027-01'].quests;
  assert.deepEqual(questProblems(q), []);
  assert.deepEqual(seasonProblems(SEASONS['2027-01']), []);
  assert.deepEqual(questProblems(GENERIC_QUESTS), []);
  assert.ok(q.every((x) => x.talk.every((t) => ['bram', 'hivria'].includes(t.who))));
  assert.deepEqual([...new Set(q.map((x) => x.goal.type))].sort(), ['boss_try', 'challenge', 'expedition_stage', 'survival_wave']);
  assert.equal(q[6].goal.type, 'boss_try');
  assert.ok(q[6].copy);
  // Février sans histoire écrite : jeu générique
  const s = fresh();
  assert.deepEqual(story(s, at(2027, 2, 3)).map((x) => x.title), GENERIC_QUESTS.map((x) => x.title));
  assert.equal(story(s, at(2027, 1, 20)).length, 0, 'pas de quête au secondaire');
});

test('4bis : déblocage jour par jour, rattrapage jusqu\'au jour 14, rien de compté deux fois, copie de Bram', () => {
  const s = fresh();
  const d1 = at(2027, 1, 1);
  let l = story(s, d1);
  assert.equal(l.length, 7);
  assert.deepEqual(l.map((x) => x.locked), [false, true, true, true, true, true, true]);
  festRecord(s, d1).cleared = 20; // étapes franchies : q1, q2, q5 atteintes (q5 encore verrouillée)
  l = story(s, d1);
  assert.ok(l[0].ready && !l[1].ready && !l[4].ready);
  // Jour 7 : tout est ouvert ; jour 1 non réclamé = rattrapable
  const d7 = at(2027, 1, 7);
  l = story(s, d7);
  assert.ok(l.every((x) => !x.locked));
  assert.deepEqual(l.filter((x) => x.ready).map((x) => x.qid), ['q1', 'q2', 'q5']);
  const coins0 = festRecord(s, d7).coins;
  const r1 = claimFestMission(s, 's_q1', d7);
  assert.equal(r1.coins, 20);
  assert.equal(claimFestMission(s, 's_q1', d7), null, 'jamais deux fois');
  assert.equal(festRecord(s, d7).coins, coins0 + 20);
  // Essais du boss : 3 essais terminés → q6 et q7 ; la copie de Bram (clé 'quest') ne touche pas aux étapes 10/20/30/boutique
  const f = currentFest(d7);
  for (let i = 0; i < 3; i++) trackBossMechanics(s, f, { phase: 0 });
  // Jour 14 : rattrapage encore ouvert
  const d14 = at(2027, 1, 14);
  const fd = currentFest(d14);
  assert.equal(fd.kind, 'grand');
  grantFreeHeroCopy(s, fd, 10); // étape 10 de l'Expédition : Bram
  const stars0 = s.companions.owned.bram.stars;
  l = story(s, d14);
  assert.ok(l[5].ready && l[6].ready);
  const all = claimFestAll(s, d14, 'story');
  assert.ok(all.units.some((u) => u.id === 'bram'));
  assert.equal(s.companions.owned.bram.stars, stars0 + 1, 'une copie de plus');
  assert.equal(grantFreeHeroCopy(s, fd, 'quest'), null, 'clé quest déjà prise');
  assert.equal(freeHeroProgress(s, d14).got, 1, 'la barre des étapes n\'a pas bougé');
  assert.deepEqual(festRecord(s, d14).fest.hero.got, ['10', 'quest']);
  assert.equal(claimFestAll(s, d14, 'story'), null, 'rien à reprendre');
  // Sauvegarde : histoire et clé gardées
  const clean = sanitizeFestRecord(festRecord(s, d14).fest);
  assert.deepEqual(clean.hero.got, ['10', 'quest']);
  assert.ok(clean.story.claimed.includes('q7'));
  assert.equal(clean.story.p.boss, 3);
  // Jour 15 : le grand événement est fini, plus de quête
  assert.equal(story(s, at(2027, 1, 15)).length, 0);
});

test('4bis : missions des mécaniques de Narvalorn (corne brisée = phase 33 %), compteurs depuis le moteur du boss', (ctx) => {
  const t = at(2027, 1, 3);
  ctx.mock.timers.enable({ apis: ['Date'], now: t });
  const s = fresh();
  const f = currentFest(t);
  const boss = festMissions(s, t).boss;
  assert.ok(boss.some((m) => m.id === 'bm_horn' && /corne de Narvalorn/.test(m.label)));
  assert.ok(!boss.some((m) => /Colosse/.test(m.label)));
  trackBossMechanics(s, f, { phase: 1 });
  trackBossMechanics(s, f, { phase: 2 });
  trackBossMechanics(s, f, { phase: 2 });
  const get = (id) => festMissions(s, t).boss.find((m) => m.id === id);
  assert.equal(get('bm_floe').p, 3);
  assert.equal(get('bm_horn').p, 2);
  trackBossMechanics(s, f, { phase: 2 });
  assert.ok(get('bm_horn').ready);
  assert.ok(claimFestMission(s, 'bm_horn', t));
  assert.equal(claimFestMission(s, 'bm_horn', t), null);
  // Autres mois : leurs propres missions (Prière, Éclipse), sans compter celles de janvier
  const mar = festMissions(s, at(2027, 3, 3)).boss.map((m) => m.id);
  assert.ok(mar.includes('bm_prayer') && !mar.includes('bm_horn'));
  assert.ok(festMissions(s, at(2027, 4, 3)).boss.some((m) => m.id === 'bm_head'));
});

test('4bis : écran Récompenses en une page, Tout récupérer', () => {
  const src = readFileSync(new URL('../src/ui/event-rewards.js', import.meta.url), 'utf8');
  for (const k of ['Coffres d', 'étoiles', 'Paliers du World Boss', 'Paliers de Survie', 'Classement', 'Jalons d', 'invocation', 'event-rewards-all', 'ev-rc-ok', 'ev-badge dot'])
    assert.ok(src.includes(k), k);
  const ui = readFileSync(new URL('../src/ui/ui.js', import.meta.url), 'utf8');
  assert.match(ui, /case 'event-rewards-all'.*chestReveal/);
  assert.match(ui, /case 'fest-story'.*chestReveal/);
  const css = readFileSync(new URL('../src/ui/events1023.css', import.meta.url), 'utf8');
  assert.ok(css.includes('#app.m-phone .ev-rc') && css.includes('#app:not(.m-phone) .ev-rc'), 'PC et téléphone');
  const s = fresh();
  const t = at(2027, 1, 7);
  claimEventRewardsAll(s, t); // mission « Se connecter » du jour
  assert.equal(claimEventRewardsAll(s, t), null);
  festRecord(s, t).cleared = 20;
  const r = claimEventRewardsAll(s, t);
  assert.ok(r && r.count >= 1);
  assert.equal(claimEventRewardsAll(s, t), null, 'rien deux fois');
});

test('4bis : anglais et coréen des quêtes et des missions', () => {
  const texts = new Set();
  for (const q of [...SEASONS['2027-01'].quests, ...GENERIC_QUESTS]) { texts.add(q.title); for (const x of q.talk) texts.add(x.text); }
  for (const k of texts) { assert.ok(EN[k], `en : ${k}`); assert.ok(KO[k], `ko : ${k}`); }
  const s = fresh();
  const labels = [...story(s, at(2027, 1, 3)), ...festMissions(s, at(2027, 1, 3)).boss, ...festMissions(s, at(2027, 3, 3)).boss, ...festMissions(s, at(2027, 4, 3)).boss, ...festMissions(s, at(2027, 2, 3)).boss]
    .map((m) => m.label).filter((l) => !/dégâts au World Boss/.test(l));
  for (const l of labels) {
    assert.ok([...enP(), ...en23()].some(([re]) => re.test(l)) || EN[l], `en : ${l}`);
    assert.ok([...koP(), ...ko23()].some(([re]) => re.test(l)) || KO[l], `ko : ${l}`);
  }
});
