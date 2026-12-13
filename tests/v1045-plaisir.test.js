// v10.45 (audit mobile et performance v10.43, prompt 3) : plaisir de jeu, priorités P1.
// - P1 n° 5 : le conseil du boss dit combien il manque (« Il te manque environ ×3 de puissance ») et le moyen le plus rentable
//   (objet du Sac gratuit d'abord, sinon les niveaux les moins chers, sinon farmer), avec un bouton qui y mène.
// - P1 n° 6 : une seule fenêtre « Défaite » par boss.
// - P1 n° 9 : au-delà de 10¹², le gain en % d'abord, le nombre exact en petit (fiche d'objet, Améliorations, World Boss).
// - P1 n° 7 : réglages de simulation de la Renaissance (aucun chiffre du jeu changé tant que le créateur n'a pas décidé).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createNewState, sanitizeState } from '../src/core/state.js';
import { heroPower } from '../src/core/combat.js';
import { bossFightPower, bossGap, bossTip, bossTipAction, bossTipText, gapText, recordBossLoss, retryHidden } from '../src/core/boss-tip.js';
import { actionCandidates } from '../src/core/guide.js';
import { computeHeroStats } from '../src/core/stats.js';
import { deltaPctText, isBigNumber, BIG_NUMBER } from '../src/core/format.js';
import { WORLD_GATE_RULE, WORLD_GATES } from '../src/core/seals.js';
import { REBIRTH } from '../src/data/rebirth.js';
import { translate as en } from '../src/i18n/en.js';
import { translate as ko } from '../src/i18n/ko.js';

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

function walled({ losses = 2, gold = 1e6, hpPct } = {}) {
  const s = createNewState(0, 7);
  s.maxStage = 20; s.stage = 19; s.gold = gold; s.playSeconds = 1000;
  s.bossRetry = { stage: 20, power: heroPower(s) * 1.1, ...(hpPct !== undefined ? { hpPct } : {}) };
  for (let i = 0; i < losses; i++) recordBossLoss(s, 20);
  return s;
}

// --- P1 n° 5 : mur des 40 minutes ---
test('l\'écart vient du combat perdu : boss à 60 % de vie → environ ×2,9 de dégâts', () => {
  const s = walled({ hpPct: 60 });
  const g = bossGap(s);
  // dégâts du combat perdu × 1,15 / (1 − 0,6) = ×2,875 (rien gagné depuis la défaite).
  assert.ok(Math.abs(g.ratio - 1.15 / 0.4) < 1e-6, String(g.ratio));
  assert.equal(gapText(g.ratio), '×2,9');
  // Ce qui a été gagné depuis la défaite réduit l'écart.
  const s2 = walled({ hpPct: 60 }); s2.bossRetry.power /= 2;
  assert.ok(Math.abs(bossGap(s2).ratio - (1.15 / 0.4) * 0.55) < 1e-6); // puissance à la défaite = 1,1 / 2 de l'actuelle
  const s3 = walled(); s3.bossRetry.left = 50; delete s3.bossRetry.hpPct;
  assert.ok(Math.abs(bossGap(s3).ratio - 2.3) < 1e-6, 'bossRetry.left (boss d\'étape) est lu');
  assert.equal(gapText(1.26), '26 %');
  assert.equal(gapText(1), null);
  assert.match(bossTipText(s), /^Il te manque environ ×2,9 de puissance : monte (Dégâts|Points de vie|Régénération) de \d+ niveaux? \(\+\d+ %, .+ or\)$/); // v10.46 : « de puissance »
});

test('sans vie restante connue : la marge du « Retenter » automatique (+15 %)', () => {
  const s = walled();
  assert.ok(Math.abs(bossGap(s).ratio - 1.15) < 1e-6);
});

test('le conseil chiffré est atteignable : les niveaux proposés suffisent et leur prix est dans l\'or', () => {
  for (const hpPct of [undefined, 30, 60, 85]) {
    const s = walled({ hpPct, gold: 1e9 });
    const t = bossTip(s);
    assert.equal(t.kind, 'upgrade');
    const after = { ...s, upgrades: { ...s.upgrades, [t.key]: t.base + t.n } };
    // v10.46 (audit v10.45, B-6) : Dégâts, PV ou Régénération, mesurés avec la même puissance contre le boss.
    assert.ok(['damage', 'vitality', 'regen'].includes(t.key), t.key);
    assert.ok(bossFightPower(after, 20) >= bossGap(s).need, `hpPct ${hpPct}`);
    assert.ok(t.cost > 0 && t.cost <= s.gold);
  }
});

test('un objet du Sac qui suffit passe avant l\'or (gratuit) ; le bouton l\'équipe', () => {
  const s = walled({ gold: 1e9 });
  const strong = structuredClone(s.equipment.weapon);
  strong.id = 'it999'; strong.name = 'Épée du test'; strong.stats = { damage: 500 };
  s.inventory.push(strong);
  const t = bossTip(s);
  assert.equal(t.kind, 'equip');
  assert.equal(t.id, 'it999');
  assert.match(bossTipText(s), /^Il te manque environ \d+ % de puissance : équipe Épée du test \(\+\d+ %\)$/);
  assert.deepEqual(bossTipAction(s), { action: 'equip', id: 'it999', label: 'Équiper' });
  const seal = [...actionCandidates(s)].find((a) => a.id === 'retry');
  assert.equal(seal.action, 'equip-tip');
  assert.equal(seal.value, 'it999');
  // Objet équipé : le conseil est suivi, « Retenter » revient.
  s.inventory = s.inventory.filter((i) => i.id !== 'it999'); s.equipment.weapon = strong;
  assert.equal(retryHidden(s), false);
});

test('sans or ni objet : farmer l\'étape d\'avant ; pas de bouton (le héros farme seul)', () => {
  const s = walled({ gold: 0 });
  assert.match(bossTipText(s), /: farme l'étape 1-19 pendant 3 min pour l'or$/);
  assert.equal(bossTipAction(s), null);
});

test('un moyen qui ne suffit pas seul le dit : « …, puis farme l\'étape d\'avant »', () => {
  const s = walled({ gold: 0, hpPct: 85 });
  s.gold = 60; // de quoi acheter quelques niveaux, pas assez pour ×7,7
  const t = bossTip(s);
  if (t.kind === 'upgrade') {
    assert.equal(t.part, true);
    assert.match(bossTipText(s), /\(\+\d+ %, \d+ or\), puis farme l'étape 1-19$/);
    const back = sanitizeState(JSON.parse(JSON.stringify(s)));
    assert.deepEqual(back.bossTip, s.bossTip);
  } else assert.equal(t.kind, 'farm');
});

test('le bouton du conseil achète exactement les niveaux restants', () => {
  const s = walled({ gold: 1e9, hpPct: 60 });
  const t = bossTip(s);
  const a = bossTipAction(s);
  assert.equal(a.action, 'buy');
  assert.equal(a.key, t.key);
  assert.equal(a.amount, String(t.n));
  s.upgrades[t.key] += 1;
  assert.equal(bossTipAction(s).amount, String(t.n - 1));
});

test('la Carte (PC et téléphone) affiche le bouton du conseil ; le Sceau sait équiper', () => {
  const camp = src('src/ui/panels/campaign.js');
  assert.match(camp, /tipButton\(state\)/);
  assert.equal((camp.match(/\$\{tipButton\(state\)\}/g) ?? []).length, 2);
  assert.match(src('src/ui/ui.js'), /n\.action === 'equip-tip'\) this\.actions\.equip\(n\.value\)/);
});

test('sauvegarde : conseil « equip », ratio et coût relus ; vieux conseil 10.42 toujours valide ; partie de fin et partie neuve', () => {
  const s = walled({ gold: 1e9 });
  const strong = structuredClone(s.equipment.weapon); strong.id = 'it999'; strong.name = 'Épée du test'; strong.stats = { damage: 500 };
  s.inventory.push(strong);
  bossTipText(s);
  const back = sanitizeState(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(back.bossTip, s.bossTip);
  const old = JSON.parse(JSON.stringify(s));
  old.bossTip = { stage: 20, losses: 2, at: 1000, kind: 'upgrade', key: 'damage', n: 3, base: 0, gain: 18 }; // format 10.42
  assert.deepEqual(sanitizeState(old).bossTip, old.bossTip);
  const bad = JSON.parse(JSON.stringify(s)); bad.bossTip = { ...s.bossTip, ratio: -1, cost: 'x', id: 42 };
  const b2 = sanitizeState(bad).bossTip;
  assert.equal(b2.ratio, undefined); assert.equal(b2.cost, undefined); assert.equal(b2.kind, undefined);
  const fix = JSON.parse(src('tests/fixtures/endgame.json'));
  assert.doesNotThrow(() => sanitizeState(fix));
  assert.doesNotThrow(() => sanitizeState(createNewState(0, 1)));
});

// --- P1 n° 6 : fenêtres ---
test('une seule fenêtre « Défaite » par boss (la 1re défaite), la suite passe par le conseil', () => {
  assert.match(src('src/ui/ui.js'), /event\.boss && \(state\.bossTip\?\.losses \?\? 1\) <= 1 && performance\.now\(\) - \(this\.mentorAt/);
});

// --- P1 n° 9 : grands nombres ---
test('grands nombres : seuil 10¹², variation en % lisible', () => {
  assert.equal(BIG_NUMBER, 1e12);
  assert.equal(isBigNumber(1e11, 2e11), false);
  assert.equal(isBigNumber(1e11, 1e12), true);
  assert.equal(isBigNumber(NaN, Infinity), false);
  assert.equal(deltaPctText(0.0123), '+0,01 %');
  assert.equal(deltaPctText(-1.73), '−1,7 %');
  assert.equal(deltaPctText(13119), '+13 119 %');
  assert.equal(deltaPctText(42), '+42 %');
});

test('fiche d\'objet : sur la partie de fin, les lignes au-delà de 10¹² sont marquées « big » (le % en gros)', async () => {
  const { compareListPct } = await import('../src/ui/panels/equip-sheet.js');
  const { ba } = await import('../src/ui/panels/equip-phone.js');
  const s = sanitizeState(JSON.parse(src('tests/fixtures/endgame.json')));
  const worn = Object.values(s.equipment).find((i) => i?.stats && Object.keys(i.stats).length);
  const item = structuredClone(worn); item.id = 'it-test'; item.stats = Object.fromEntries(Object.entries(worn.stats).map(([k, v]) => [k, v * 1000]));
  s.inventory.push(item);
  const rows = compareListPct(s, item);
  const power = rows.find((r) => r.label === 'Puissance') ?? rows.find((r) => r.big);
  assert.equal(power.big, true);
  assert.match(ba(power.label, power.a, power.b, power.up, power.pct, true), /em-ba-big/);
  assert.doesNotMatch(ba('Vitesse', '1', '2', true, 100, false), /em-ba-big/);
  assert.match(src('src/ui/panels/equip-sheet.js'), /eq-row-big/);
});

test('Améliorations et World Boss : % d\'abord, nombre exact en petit', async () => {
  const up = src('src/ui/panels/upgrades.js');
  assert.match(up, /bigFx \? fxBig\('→'\)/);
  assert.match(up, /bigFx \? fxBig\('›'\)/);
  assert.match(up, /powerAbs\(pg\.gain\)/);
  assert.doesNotMatch(up, /Puissance \+\$\{formatNumber\(Math\.round\(pg\.gain\)\)\}/);
  const { attemptDamageHtml } = await import('../src/ui/world-boss.js').catch(() => ({}));
  if (attemptDamageHtml) {
    assert.match(attemptDamageHtml('Dégâts', 7.2e103, 1e104), /72 % de ton record/);
    assert.match(attemptDamageHtml('Dégâts', 7.2e103, 1e104), /wb-exact/);
    assert.doesNotMatch(attemptDamageHtml('Dégâts', 7.2e10, 1e11), /record/);
    assert.doesNotMatch(attemptDamageHtml('Dégâts', 2e104, 1e104, true), /record/);
  } else assert.match(src('src/ui/world-boss.js'), /attemptDamageHtml\('Dégâts de la tentative', sum\.damage, sum\.best, sum\.record\)/);
  assert.match(src('index.html'), /src\/ui\/v1045-plaisir\.css/);
});

// --- P1 n° 7 : Renaissance (choix du créateur : garder les portes, corriger le verdict) ---
test('devant une porte de monde, une Renaissance ≥ ×1,25 est « rentable » ; ailleurs le verdict ne change pas', async () => {
  const { atWorldGate, rebirthMult, rebirthWorth } = await import('../src/core/rebirth.js');
  const s = createNewState(0, 3);
  s.maxStage = 120; s.stage = 120; s.level = 70; s.playSeconds = 3600; s.recordAt = 3600;
  assert.equal(atWorldGate(s), true);
  assert.ok(rebirthMult(s) >= REBIRTH.worthMult);
  assert.equal(rebirthWorth(s), true, 'plus de « pas rentable » devant la porte');
  const t = structuredClone(s); t.maxStage = 119; t.stage = 119; // une étape avant : pas devant la porte
  assert.equal(atWorldGate(t), false);
  assert.equal(rebirthWorth(t), false, 'ailleurs : toujours 8 h sans record');
  const b = structuredClone(s); b.records = { ...(b.records ?? {}), rebirths: 1 }; // porte déjà ouverte
  assert.equal(atWorldGate(b), false);
});

test('la porte est annoncée 10 étapes avant, sur la Carte (PC et téléphone)', async () => {
  const { gateAhead } = await import('../src/core/seals.js');
  const s = createNewState(0, 3);
  s.maxStage = 110; assert.equal(gateAhead(s), null);
  s.maxStage = 111; assert.equal(gateAhead(s).left, 10);
  s.maxStage = 120; assert.deepEqual([gateAhead(s).stage, gateAhead(s).left, gateAhead(s).text], [121, 1, 'Le monde 7 demande une Renaissance (ou Bastion niveau 60)']);
  s.maxStage = 121; assert.equal(gateAhead(s), null);
  s.maxStage = 155; assert.match(gateAhead(s).text, /^Le monde 9 demande 2 Renaissances/);
  assert.equal((src('src/ui/panels/campaign.js').match(/\$\{gateNotice\(state(, true)?\)\}/g) ?? []).length, 2);
  assert.match(src('src/ui/panels/upgrades.js'), /Renaître ouvre le monde/);
});

test('Renaissance : seuils des portes et attente hors porte inchangés (les variantes ne vivent que dans la simulation)', () => {
  assert.equal(WORLD_GATE_RULE.onlyWhenWorth, false);
  assert.deepEqual(WORLD_GATES, { 6: { rebirths: 1, bastion: 60 }, 8: { rebirths: 2, bastion: 120 }, 10: { rebirths: 3, bastion: 200 } });
  assert.equal(REBIRTH.stuckSeconds, 28800);
  assert.equal(REBIRTH.stuckSecondsNext, 14400);
});

// --- Textes ---
test('textes en anglais et en coréen', () => {
  const FR = /[éèàçùêâîôûœ]|Il te manque|monte |farme |équipe | de ton record/i;
  const lines = ['Il te manque environ ×3,2 de dégâts : monte Dégâts de 10 niveaux (+347 %, 1,2 K or)',
    'Il te manque environ 26 % de dégâts : farme l\'étape 1-19 pendant 3 min pour l\'or',
    'Il te manque environ 40 % de dégâts : équipe Épée courte (+120 %)',
    'Il te manque environ 37 % de dégâts : monte Dégâts de 3 niveaux (+11 %, 443 or), puis farme l\'étape 1-19',
    'Monte Points de vie de 1 niveau (+12 %)', '+10 Dégâts', 'Le monde 7 demande une Renaissance (ou Bastion niveau 60)',
    'Le monde 9 demande 2 Renaissances (ou Bastion niveau 120)', '· dans 3 étapes', 'Voir la Renaissance', 'Renaître ouvre le monde 7 : +27 % de dégâts, PV et or pour toujours', '+0,01 % dégâts', '+12 % PV', 'Puissance +0,5 %', '72 % de ton record'];
  for (const t of lines) {
    assert.ok(!FR.test(en(t)), `anglais : ${t} → ${en(t)}`);
    assert.ok(!FR.test(ko(t)), `coréen : ${t} → ${ko(t)}`);
  }
  assert.equal(en('Il te manque environ ×3,2 de dégâts : monte Dégâts de 10 niveaux (+347 %, 1,2 K or)'), 'You need about ×3.2 more damage: Raise Damage by 10 levels (+347 %, 1.2 K gold)');
});
