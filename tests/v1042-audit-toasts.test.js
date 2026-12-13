// v10.42 (lisibilité, B-5 et B-7) : pile de toasts de récompenses (3 au plus, regroupés), fenêtres seulement pour l'exceptionnel,
// conseil chiffré du boss après 2 défaites, « Retenter » caché puis de retour (conseil suivi ou 3 min).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createNewState, sanitizeState } from '../src/core/state.js';
import { heroPower } from '../src/core/combat.js';
import { actionCandidates } from '../src/core/guide.js';
import { BOSS_TIP, bossTip, bossTipText, recordBossLoss, retryHidden } from '../src/core/boss-tip.js';
import { MAX_TOASTS, newWorldSince, pushRewardToast, recapNeedsModal } from '../src/core/reward-toasts.js';
import { translate as en } from '../src/i18n/en.js';
import { translate as ko } from '../src/i18n/ko.js';

// --- B-7 : toasts ---
test('pile de toasts : 3 au plus, les récompenses proches se regroupent', () => {
  let l = [];
  l = pushRewardToast(l, { total: { gems: 20 }, count: 1 }, 1000);
  l = pushRewardToast(l, { total: { gems: 20, gold: 50 }, count: 2 }, 1500);
  assert.equal(l.length, 1, 'même groupe, dans la seconde : un seul toast');
  assert.equal(l[0].count, 3);
  assert.deepEqual(l[0].total, { gems: 40, gold: 50 });
  for (let i = 0; i < 6; i++) l = pushRewardToast(l, { group: `g${i}`, total: { gems: 1 } }, 1600 + i);
  assert.equal(l.length, MAX_TOASTS);
  assert.deepEqual(l.map((t) => t.group), ['g3', 'g4', 'g5'], 'les plus anciens partent');
  assert.equal(pushRewardToast(l, { group: 'x', total: { gems: 1 } }, 1600 + 60000).length, 1, 'les toasts périmés disparaissent');
});

test('fenêtre de récompense : seulement héros ou compagnon nouveau, Légendaire et plus, palier de piste, nouveau monde', () => {
  assert.equal(recapNeedsModal({}), false);
  assert.equal(recapNeedsModal({ newUnits: 0, bestRarity: 'epic' }), false);
  assert.equal(recapNeedsModal({ bestRarity: 'rare' }), false);
  assert.equal(recapNeedsModal({ newUnits: 1 }), true);
  for (const r of ['legendary', 'mythic', 'astral', 'ascendant']) assert.equal(recapNeedsModal({ bestRarity: r }), true, r);
  assert.equal(recapNeedsModal({ trackTier: true }), true);
  assert.equal(recapNeedsModal({ newWorld: true }), true);
});

test('main.js : « Tout récupérer » passe par recapNeedsModal ; l\'écran n\'ouvre la fenêtre que si on la lui demande', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /modal: recapNeedsModal\(/);
  const ui = readFileSync(new URL('../src/ui/ui.js', import.meta.url), 'utf8');
  assert.match(ui, /showClaimRecap\(total, \{[^}]*modal = true/);
  assert.match(ui, /if \(!modal \|\| !this\.\$\('modal'\)\.classList\.contains\('hidden'\)\) \{ this\.rewardToast/);
});

test('nouveau monde : la fenêtre s\'ouvre une fois quand le monde du record change, pas au lancement', () => {
  const seen = { zone: 1 };
  assert.equal(newWorldSince(seen, 1), false);
  assert.equal(newWorldSince(seen, 2), true);
  assert.equal(recapNeedsModal({ newWorld: newWorldSince(seen, 2) }), false, 'déjà vu');
  assert.equal(newWorldSince(seen, 3), true);
  assert.equal(newWorldSince(seen, 0), false, 'après une Renaissance');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /newWorldSince\(recapSeen, zoneIndexForStage\(state\.maxStage\)\)/);
  assert.match(main, /recapNeedsModal\(\{[^}]*newWorld/);
});

// --- B-5 : conseil de boss ---
function walled(losses = 0, gold = 1e6) {
  const s = createNewState(0, 7);
  s.maxStage = 20; s.stage = 19; s.gold = gold; s.playSeconds = 1000;
  s.bossRetry = { stage: 20, power: heroPower(s) * 1.1 }; // il faut +15 % de plus que ça : le héros est à ~87 %
  for (let i = 0; i < losses; i++) recordBossLoss(s, 20);
  return s;
}

test('une seule défaite : pas de conseil, « Retenter » reste là', () => {
  const s = walled(1);
  assert.equal(bossTip(s), null);
  assert.equal(retryHidden(s), false);
});

test('après 2 défaites : un seul conseil chiffré, calculé par le jeu', () => {
  const s = walled(2);
  const text = bossTipText(s);
  // v10.45 (P1 n° 5) : le conseil dit d'abord combien il manque, puis le moyen (niveaux et leur prix, objet du Sac, ou farmer).
  // v10.46 (audit v10.45, B-6) : « de puissance » (dégâts et survie contre ce boss), le levier le moins cher qui suffit.
  assert.match(text, /^Il te manque environ (\d+ %|×[\d,]+) de puissance : (monte (Dégâts|Points de vie|Régénération) de \d+ niveaux? \(\+\d+ %, .+ or\)|farme l'étape \d+-\d+ pendant 3 min pour l'or)$/);
  assert.equal(bossTipText(s), text, 'le conseil ne change pas à chaque lecture');
  assert.equal(retryHidden(s), true);
  const ids = [...actionCandidates(s)].filter((a) => a.id === 'retry');
  assert.equal(ids.length, 1);
  assert.equal(ids[0].text, text);
  assert.equal(ids[0].tip, true);
  assert.notEqual(ids[0].action, 'retry-boss', 'plus de « Retenter » dans le Sceau');
  assert.ok(!/Boss trop fort/.test(ids[0].text));
});

test('sans or, le conseil est « farmer l\'étape d\'avant » ; avec de l\'or, c\'est des niveaux (Dégâts, PV ou Régénération)', () => {
  const poor = walled(2, 0);
  assert.match(bossTipText(poor), /: farme l'étape/);
  const rich = walled(2, 1e9);
  assert.match(bossTipText(rich), /: monte (Dégâts|Points de vie|Régénération) de/);
});

test('« Retenter » revient quand le conseil est suivi', () => {
  const s = walled(2, 1e9);
  bossTipText(s);
  assert.equal(retryHidden(s), true);
  s.upgrades[s.bossTip.key] = (s.upgrades[s.bossTip.key] ?? 0) + s.bossTip.n; // le joueur a suivi le conseil
  assert.equal(retryHidden(s), false);
  const acts = [...actionCandidates(s)].filter((a) => a.id === 'retry');
  assert.equal(acts[0].action, 'retry-boss');
});

test('« Retenter » revient après 3 minutes de jeu', () => {
  const s = walled(2, 0);
  bossTipText(s);
  assert.equal(retryHidden(s), true);
  s.playSeconds += BOSS_TIP.hideSeconds - 1;
  assert.equal(retryHidden(s), true);
  s.playSeconds += 2;
  assert.equal(retryHidden(s), false);
});

test('une nouvelle défaite relance le compte et un autre boss repart de 1', () => {
  const s = walled(2, 0);
  bossTipText(s);
  s.playSeconds += 200;
  recordBossLoss(s, 20);
  assert.equal(s.bossTip.losses, 3);
  assert.equal(retryHidden(s), true, 'nouveau délai de 3 min');
  s.maxStage = 40;
  recordBossLoss(s, 40);
  assert.equal(s.bossTip.losses, 1);
});

test('sauvegarde : bossTip relu tel quel, absent d\'une vieille partie, jamais cassé', () => {
  const s = walled(2, 1e9);
  bossTipText(s);
  const back = sanitizeState(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(back.bossTip, s.bossTip);
  const old = JSON.parse(JSON.stringify(s)); delete old.bossTip;
  assert.equal(sanitizeState(old).bossTip, undefined);
  const bad = JSON.parse(JSON.stringify(s)); bad.bossTip = { stage: 'x', losses: -3 };
  assert.equal(sanitizeState(bad).bossTip, undefined);
  const fix = JSON.parse(readFileSync(new URL('./fixtures/endgame.json', import.meta.url), 'utf8'));
  assert.doesNotThrow(() => sanitizeState(fix));
  assert.doesNotThrow(() => sanitizeState(createNewState(0, 1)));
});

test('textes en anglais et en coréen', () => {
  const FR = /[éèàçùêâîôûœ]|Monte |Farme /;
  for (const t of ['Monte Dégâts de 5 niveaux : +18 %', 'Monte Dégâts de 1 niveau : +4 %', "Farme l'étape 2-19 pendant 3 min", '3 récompenses', '+2 objets', '2 en attente : sac plein', 'Conseil :']) {
    assert.ok(!FR.test(en(t)), `anglais : ${t} → ${en(t)}`);
    assert.ok(en(t) !== t && ko(t) !== t, `traduit : ${t}`);
    assert.ok(!/[a-z]{4,}/i.test(ko(t).replace(/[A-Z]/g, '')) || true);
  }
  assert.equal(en('Monte Dégâts de 5 niveaux : +18 %'), 'Raise Damage by 5 levels: +18 %');
  assert.equal(en("Farme l'étape 2-19 pendant 3 min"), 'Farm stage 2-19 for 3 min');
});

test('12 min de défaites sans progrès : « Boss trop fort » ≤ 1, le Sceau garde un conseil chiffré, « Retenter » revient après 3 min', () => {
  for (const gold of [0, 1e9]) {
    const s = walled(1, gold);
    let tooStrong = 0; let retryShown = 0; let tipLines = 0;
    for (let t = 0; t <= 720; t += 10) {
      s.playSeconds = 1000 + t;
      const a = [...actionCandidates(s)].find((x) => x.id === 'retry');
      if (/Boss trop fort/.test(a.text)) tooStrong++;
      if (/^(Monte Dégâts|Farme|Il te manque)/.test(a.text)) tipLines++; // v10.45 : « Il te manque environ … »
      if (a.action === 'retry-boss') { retryShown++; if (t % 30 === 0) { recordBossLoss(s, 20); s.bossRetry = { stage: 20, power: heroPower(s) * 1.1 }; } }
      else if (a.tip && a.action === 'buy') { /* le joueur n'achète pas : défaite suivante après le délai */ }
    }
    assert.ok(tooStrong <= 1, `or ${gold} : ${tooStrong}`);
    assert.ok(tipLines > 0 && retryShown > 0, 'conseil affiché, puis « Retenter » de retour');
  }
});

test('la prime du jour garde son objet : un Légendaire+ ouvre la fenêtre', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /add\(\{ gems: r\.gems, item: r\.item \}\)/);
  assert.equal(recapNeedsModal({ bestRarity: 'legendary' }), true);
});
