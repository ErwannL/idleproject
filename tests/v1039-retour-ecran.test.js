// v10.39 (envie de revenir, mise en scène) : Coffre du Camp, bandeau de la Chasse intelligente, jauge de fusion.
// Aucun chiffre de jeu ici : seulement ce que l'écran affiche.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fusionGaugeHtml, fusionGaugeText, gainPctText, markHtml } from '../src/ui/common.js';
import { bubbleFor } from '../src/render/loot-chest.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('jauge de fusion : texte « 3/5 → Mythique », rien sans jauge', () => {
  assert.equal(fusionGaugeText({ have: 3, need: 5, next: 'mythic' }), '3/5 → Mythique');
  assert.equal(fusionGaugeText({ have: 7, need: 5, next: 'mythic', ready: true }), '5/5 → Mythique');
  assert.equal(fusionGaugeText(null), null);
  assert.equal(fusionGaugeHtml(null), '');
});

test('jauge de fusion : 5/5 brille et mène à la Forge, avant 5/5 elle ne fait que montrer', () => {
  const wait = fusionGaugeHtml({ have: 3, need: 5, next: 'mythic', ready: false });
  assert.match(wait, /3\/5 → Mythique/);
  assert.doesNotMatch(wait, /<button/);
  assert.doesNotMatch(wait, /ready/);
  assert.match(wait, /width:60%/);
  const ready = fusionGaugeHtml({ have: 5, need: 5, next: 'mythic', ready: true });
  assert.match(ready, /<button[^>]*class="fusion-gauge ready/);
  assert.match(ready, /data-action="open-tab" data-value="forge"/);
  assert.match(ready, /width:100%/);
  assert.doesNotMatch(fusionGaugeHtml({ have: 5, need: 5, next: 'mythic', ready: true }, { link: false }), /<button/);
});

test('« +X % puissance » : virgule, une décimale, gros nombres lisibles, rien sous 0,05 %', () => {
  assert.equal(gainPctText(12.34), '+12,3 % puissance');
  assert.equal(gainPctText(0.04), null);
  assert.equal(gainPctText(NaN), null);
  assert.match(gainPctText(7.2e19), /^\+.+ % puissance$/);
  assert.doesNotMatch(gainPctText(7.2e19), /\d{8}/); // pas 72463431289933280000
});

test('marque d\'un objet : amélioration = ▲ vert, sinon la jauge', () => {
  const up = markHtml({ isUpgrade: true, gainPct: 5.5, fusion: { have: 1, need: 5, next: 'mythic' } });
  assert.match(up, /▲/);
  assert.match(up, /\+5,5 % puissance/);
  assert.doesNotMatch(up, /fusion-gauge/);
  const gain0 = markHtml({ isUpgrade: true, gainPct: 0, fusion: null });
  assert.match(gain0, /Amélioration/);
  const gauge = markHtml({ isUpgrade: false, gainPct: -3, fusion: { have: 3, need: 5, next: 'mythic' } });
  assert.match(gauge, /3\/5 → Mythique/);
  assert.doesNotMatch(gauge, /▲/);
  assert.equal(markHtml({ isUpgrade: false, gainPct: -3, fusion: null }), '');
  assert.equal(markHtml(null), '');
});

test('bulle du coffre de la scène : la place dans la fusion s\'ajoute aux Épiques et Légendaires, le reste ne change pas', () => {
  assert.equal(bubbleFor({ rarity: 'legendary' }, false), 'Butin légendaire !');
  assert.equal(bubbleFor({ rarity: 'legendary' }, false, { have: 3, need: 5 }), 'Butin légendaire ! Fusion 3/5');
  assert.equal(bubbleFor({ rarity: 'epic' }, false, { have: 2, need: 5 }), 'Butin épique ! Fusion 2/5');
  assert.equal(bubbleFor({ rarity: 'rare' }, false, { have: 2, need: 5 }), 'Butin rare !');
  assert.equal(bubbleFor({ rarity: 'common' }, true, { have: 2, need: 5 }), 'Butin ! Touche le coffre pour trier');
});

test('écran de retour : coffre, objets du moins rare au plus rare, ligne des objets fondus, Tout équiper, calme', () => {
  const ui = read('src/ui/ui.js');
  const show = ui.slice(ui.indexOf('  showOffline(summary'), ui.indexOf('  offlineChestOrder('));
  assert.match(show, /offlineChestHtml\(summary\)/);
  assert.match(show, /offlineChestWire\(summary\)/);
  const chest = ui.slice(ui.indexOf('  offlineChestOrder('), ui.indexOf('  // v9.8 (J2) : bandeau de quête'));
  assert.match(chest, /RANK\.indexOf\(i\.rarity\)/); // tri par rareté croissante
  assert.match(chest, /autres objets fondus/);
  assert.match(chest, /summary\.meltedGold/);
  assert.match(chest, /Tout équiper/);
  assert.match(chest, /reduceMotion\(\)/); // « Réduire les animations » : tout d'un coup
  assert.match(chest, /setInterval\([\s\S]*300\)/); // ≈ 0,3 s par objet
  assert.match(chest, /chestBell/); // cloche pour un Légendaire
  assert.match(chest, /markHtml\(mark\)/);
});

test('Chasse intelligente à l\'écran : bandeau, compte à rebours, « Retenter maintenant », réglage', () => {
  const bag = read('src/ui/loot-bag.js');
  assert.match(bag, /smartHuntView\(state\)/);
  assert.match(bag, /smartHuntRetryNow\(this\.state\)/);
  assert.match(bag, /setSmartHunt\(this\.state, false\)/);
  assert.match(bag, /Retenter maintenant/);
  assert.match(bag, /Nouvel essai du record dans/);
  assert.match(bag, /Le héros s'entraîne à l'étape/);
  assert.match(bag, /reduceMotion\(\)/);
});

test('mort du héros : pendant la chasse, pas de message « Le héros reste… » ni « refait l\'étape précédente »', () => {
  const ui = read('src/ui/ui.js');
  const i = ui.indexOf("case 'heroDeath':");
  const block = ui.slice(i, ui.indexOf('default:', i));
  const hunt = block.indexOf('smartHuntView(state)');
  assert.ok(hunt > 0, 'le cas heroDeath regarde la chasse');
  assert.ok(hunt < block.indexOf('this.news('), 'avant d\'écrire le message');
  assert.match(block.slice(hunt, hunt + 120), /break;/);
});

test('jauge de fusion partout : fiche d\'objet PC et téléphone, sac de butin', () => {
  assert.match(read('src/ui/panels/equip-desk.js'), /itemGaugeHtml\(state, item\)/);
  assert.match(read('src/ui/panels/equip-phone.js'), /itemGaugeHtml\(state, item\)/);
  const bag = read('src/ui/loot-bag.js');
  assert.match(bag, /lb-fuse/);
  assert.match(bag, /itemGaugeHtml\(state, sel\)/);
  assert.match(bag, /bubbleFor\(item, first, fp\)/);
});

test('feuille v1039-retour.css : toutes les règles ont 6 × #app, calme respecté', () => {
  const css = read('src/ui/v1039-retour.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
  const sel = css.split('}').map((r) => r.split('{')[0].trim()).filter(Boolean);
  assert.ok(sel.length > 30);
  for (const group of sel) for (const one of group.split(',')) assert.ok(one.trim().startsWith('#app#app#app#app#app#app'), `sélecteur sans 6 × #app : ${one.trim()}`);
  assert.match(css, /reduce-motion \.rw-card/);
  assert.match(css, /reduce-motion \.fusion-gauge\.ready/);
});

test('v10.39 (chef) : réglage ⚙ « Chasse intelligente » branché sur setSmartHunt, PC et téléphone', async () => {
  const { readFileSync } = await import('node:fs');
  const opt = readFileSync('src/ui/panels/options.js', 'utf8');
  const ui = readFileSync('src/ui/ui.js', 'utf8');
  assert.equal((opt.match(/'smart-hunt'|data-action="smart-hunt"/g) ?? []).length, 2, 'un interrupteur PC et un téléphone');
  assert.match(ui, /action === 'smart-hunt'\) \{ setSmartHunt\(this\.state, el\.checked\)/);
  const { setSmartHunt, smartHuntEnabled } = await import('../src/core/smart-hunt.js');
  const s = { ui: {} };
  assert.equal(smartHuntEnabled(s), true);
  setSmartHunt(s, false); assert.equal(smartHuntEnabled(s), false);
  setSmartHunt(s, true); assert.equal(smartHuntEnabled(s), true);
});
