// v10.46 (audit v10.45, lot 1 « Premier mur honnête ») :
// - B-4 : le héros reprend son souffle avant le boss de son record (PV au maximum) ; le conseil se compte en puissance contre
//   ce boss (dégâts/s × survie, Régénération comprise) et part du MEILLEUR des combats perdus.
// - B-5 : le conseil passe en tête du Sceau tant que « Retenter » est caché, avec « Retenter dans 2:40 ».
// - B-6 : Dégâts, Points de vie et Régénération comparés avec la même mesure ; le texte dit « de puissance » et nomme le levier.
// - B-7 : conseil suivi en partie : prix et gain des niveaux qui restent.
// - § 1.3 n° 6 : en fin de partie (un niveau < 1 %), plus de « farme 3 min » ; n° 7 : la fenêtre « Défaite » dit le même conseil.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createNewState, sanitizeState } from '../src/core/state.js';
import { changeStage, createCombat, heroPower } from '../src/core/combat.js';
import { bossFightPower, bossGap, bossTip, bossTipPreview, bossTipText, recordBossLoss, retryHidden, retryInSeconds, retryInText, survivalSeconds } from '../src/core/boss-tip.js';
import { actionCandidates } from '../src/core/guide.js';
import { mentorTips } from '../src/core/mentor.js';
import { bulkPlan } from '../src/core/economy.js';
import { BALANCE } from '../src/data/balance.js';
import { formatNumber } from '../src/core/format.js';
import { translate as en } from '../src/i18n/en.js';
import { translate as ko } from '../src/i18n/ko.js';

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

function walled({ losses = 2, gold = 1e6, left = 60 } = {}) {
  const s = createNewState(0, 7);
  s.maxStage = 20; s.stage = 19; s.gold = gold; s.playSeconds = 1000;
  for (let i = 0; i < losses; i++) { s.bossRetry = { stage: 20, power: heroPower(s), left }; recordBossLoss(s, 20); }
  return s;
}

test('souffle : le héros arrive au boss de son record avec tous ses PV (campagne seulement)', () => {
  const s = createNewState(0, 3);
  s.maxStage = 20; s.stage = 19;
  const w = createCombat(s);
  w.hero.hp = 10;
  changeStage(s, w, 20);
  assert.equal(w.hero.hp, w.heroStats.maxHp);
  assert.ok(w.events.some((e) => e.type === 'stage' && e.boss && e.breath));
  // Pas un boss déjà battu (farm), pas une étape ordinaire.
  const s2 = createNewState(0, 3); s2.maxStage = 30; s2.stage = 19;
  const w2 = createCombat(s2); w2.hero.hp = 10;
  changeStage(s2, w2, 20);
  assert.equal(w2.hero.hp, 10);
  const s3 = createNewState(0, 3); s3.maxStage = 20; s3.stage = 18;
  const w3 = createCombat(s3); w3.hero.hp = 10;
  changeStage(s3, w3, 19);
  assert.equal(w3.hero.hp, 10);
  assert.match(src('src/render/scene.js'), /event\.breath[\s\S]{0,200}Souffle repris !/);
});

test('le meilleur des combats perdus est gardé (vie restante au boss la plus basse)', () => {
  const s = createNewState(0, 7);
  s.maxStage = 20; s.stage = 19;
  s.bossRetry = { stage: 20, power: heroPower(s), left: 30 }; recordBossLoss(s, 20);
  s.bossRetry = { stage: 20, power: heroPower(s), left: 80 }; recordBossLoss(s, 20);
  assert.equal(s.bossTip.losses, 2);
  assert.equal(s.bossTip.left, 30);
  assert.ok(s.bossTip.fp > 0);
  assert.ok(Math.abs(bossGap(s).ratio - 1.15 / 0.7) < 1e-6, String(bossGap(s).ratio));
});

test('puissance contre le boss : Dégâts, PV et Régénération la font monter ; le conseil suivi la comble', () => {
  const s = walled({ gold: 1e9 });
  const p0 = bossFightPower(s, 20);
  for (const k of ['damage', 'vitality', 'regen']) {
    const s2 = { ...s, upgrades: { ...s.upgrades, [k]: (s.upgrades[k] ?? 0) + 10 } };
    assert.ok(bossFightPower(s2, 20) > p0, k);
  }
  const t = bossTip(s);
  assert.equal(t.kind, 'upgrade');
  assert.ok(['damage', 'vitality', 'regen'].includes(t.key));
  assert.match(bossTipText(s), /^Il te manque environ ×2,9 de puissance : monte (Dégâts|Points de vie|Régénération) de \d+ niveaux? \(\+\d+ %, .+ or\)$/);
  const after = { ...s, upgrades: { ...s.upgrades, [t.key]: t.base + t.n } };
  assert.ok(bossFightPower(after, 20) >= bossGap(s).need);
  // « Prêt » seulement quand la puissance est là, quel que soit le levier (le texte ne parle plus de dégâts seuls).
  assert.equal(retryHidden(after), false);
});

test('survie : coups un à un, Régénération entre deux coups, Second souffle une fois', () => {
  const blows = { hit: 40, interval: 2, rage: false };
  const base = survivalSeconds(100, 0, blows);
  assert.ok(survivalSeconds(100, 5, blows) > base, 'la Régénération allonge le combat');
  assert.ok(survivalSeconds(200, 0, blows) > base, 'les PV aussi');
  // Coups plafonnés à 30 % des PV : sans Régénération, plus de PV ne change rien au nombre de coups.
  const big = { hit: 1e6, interval: 2, rage: false };
  assert.equal(survivalSeconds(100, 0, big), survivalSeconds(1000, 0, big));
});

test('conseil suivi en partie : prix et gain des niveaux qui restent', () => {
  const s = walled({ gold: 1e9, left: 85 });
  const t = bossTip(s);
  assert.equal(t.kind, 'upgrade');
  assert.ok(t.n >= 2, `n = ${t.n}`);
  s.upgrades[t.key] = t.base + 1;
  const rest = t.n - 1;
  const text = bossTipText(s);
  assert.match(text, new RegExp(` de ${rest} niveaux? \\(`));
  const cost = bulkPlan(s, t.key, rest).cost;
  assert.ok(text.includes(`, ${formatNumber(cost)} or)`), `${text} / ${formatNumber(cost)}`);
  assert.ok(!text.includes(`+${t.gain} %, ${formatNumber(t.cost)} or`), 'plus le gain et le prix du conseil entier');
});

test('fin de partie : plus de « farme 3 min » quand un niveau vaut moins de 1 %', () => {
  const raw = JSON.parse(src('tests/fixtures/endgame.json'));
  const s = sanitizeState(raw.state ?? raw);
  const st = s.maxStage; s.stage = st - 1;
  for (let i = 0; i < 2; i++) { s.bossRetry = { stage: st, power: heroPower(s), left: 60 }; recordBossLoss(s, st); }
  const t = bossTip(s);
  assert.equal(t.kind, 'late');
  assert.match(bossTipText(s), /: les améliorations n'y suffisent plus, passe par la Renaissance, la Forge ou tes compagnons$/);
  const seal = [...actionCandidates(s)].find((a) => a.id === 'retry');
  assert.equal(seal.tab, 'tree');
  assert.equal(sanitizeState(JSON.parse(JSON.stringify(s))).bossTip.kind, 'late');
});

test('le conseil passe en tête du Sceau, avant « Tout récupérer » ; « Retenter dans 2:40 »', () => {
  const s = walled({ gold: 1e9 });
  bossTipText(s);
  const claims = [{ id: 'x', label: 'Coffre', tab: 'campaign', reward: { gems: 5 } }, { id: 'y', label: 'Coffre 2', tab: 'campaign', reward: { gems: 5 } }];
  const list = [...actionCandidates(s, { claims })];
  assert.equal(list[0].id, 'retry');
  assert.equal(list[0].tip, true);
  assert.equal(list.filter((a) => a.id === 'retry').length, 1);
  s.playSeconds = s.bossTip.at + 20;
  assert.equal(retryInSeconds(s), 160);
  assert.equal(retryInText(s), 'Retenter dans 2:40');
  s.playSeconds = s.bossTip.at + 200;
  assert.equal(retryInText(s), null);
  assert.match(src('src/ui/panels/campaign.js'), /retryIn\(state\)/);
});

test('fenêtre « Défaite » : une seule carte, la même phrase que le conseil', () => {
  const s = walled({ losses: 1, gold: 1e9 });
  const cards = mentorTips(s, { boss: true });
  assert.equal(cards.length, 1);
  assert.equal(cards[0].id, 'boss');
  const p = bossTipPreview(s).text;
  assert.equal(cards[0].text, p[0].toUpperCase() + p.slice(1));
  assert.match(src('src/ui/ui.js'), /mentorScreen\('Défaite', `Record : étape \$\{stageLabel\(state\.maxStage\)\}`, \{ boss: true \}\)/);
});

test('sauvegarde : meilleur combat (left, fp) relu ; valeurs aberrantes écartées', () => {
  const s = walled();
  bossTipText(s);
  const back = sanitizeState(JSON.parse(JSON.stringify(s)));
  assert.equal(back.bossTip.left, s.bossTip.left);
  assert.equal(back.bossTip.fp, s.bossTip.fp);
  const bad = JSON.parse(JSON.stringify(s)); bad.bossTip.left = 400; bad.bossTip.fp = -2;
  const b = sanitizeState(bad).bossTip;
  assert.equal(b.left, undefined);
  assert.equal(b.fp, undefined);
});

test('textes en anglais et en coréen', () => {
  const FR = /[éèàçùêâîôûœ]|Il te manque|monte |farme |passe par|Retenter/i;
  const lines = ['Souffle repris !', 'Contre ce boss', 'Retenter dans 2:40',
    'Il te manque environ 51 % de puissance : monte Régénération de 6 niveaux (+76 %, 395 or)',
    'Il te manque environ ×2,9 de puissance : les améliorations n\'y suffisent plus, passe par la Renaissance, la Forge ou tes compagnons',
    '+6 Régénération'];
  for (const t of lines) {
    assert.ok(!FR.test(en(t)), `anglais : ${t} → ${en(t)}`);
    assert.ok(!FR.test(ko(t)), `coréen : ${t} → ${ko(t)}`);
  }
  assert.equal(en('Retenter dans 2:40'), 'Retry in 2:40');
  assert.ok(BALANCE.upgrades.regen);
});
