// v9.1.3 (chantier 2) : fiches, équipement, compagnons, boss — rendu des panneaux en Node (canvas factice).
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const ctx2d = new Proxy({}, {
  get: (t, k) => (k === 'getImageData' || k === 'createImageData'
    ? (x, y, w = 1, h = 1) => ({ data: new Uint8ClampedArray(Math.max(1, (w | 0) * (h | 0)) * 4), width: w, height: h })
    : k === 'measureText' ? () => ({ width: 1 }) : k in t ? t[k] : () => {}),
  set: (t, k, v) => { t[k] = v; return true; },
});
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx2d, toDataURL: () => 'data:' }) };

const NOW = Date.UTC(2026, 10, 2, 12);
const { createNewState } = await import('../src/core/state.js');
const { generateItem } = await import('../src/core/loot.js');
const { Rng } = await import('../src/core/rng.js');
const { recordBossVictory, bossesInOrder } = await import('../src/core/powers.js');
const { COMPANIONS } = await import('../src/data/companions.js');
const { COMPANION_ROLES } = await import('../src/data/synergies.js');
const inventory = (await import('../src/ui/panels/inventory.js')).default;
const forgePanel = (await import('../src/ui/panels/forge.js')).default;
const companions = (await import('../src/ui/panels/companions.js')).default;
const boss = (await import('../src/ui/panels/boss.js')).default;
const dungeons = (await import('../src/ui/panels/dungeons.js')).default;

const uiWith = (view = {}, open = []) => ({ view: { open: new Set(open), closed: new Set(), ...view }, tabVisible: {} });
function midState() {
  const s = createNewState(NOW);
  s.maxStage = 60;
  const rng = new Rng(3);
  for (let i = 0; i < 30; i++) s.inventory.push(generateItem(s, rng, { level: 50 }));
  return s;
}

// v10.3 (8) : la fiche d'objet n'est plus une fenêtre par-dessus : elle est toujours là, à côté du personnage.
// v10.13 : fiche PC en kit (equip-desk.js) : troisième colonne « Détails de l'équipement », trois modes Améliorer · Reforger · Équiper.
test('v10.3 : fiche d\'objet toujours visible — part de puissance, niveau d\'objet, modes, Équiper / Recycler, sans fenêtre', () => {
  const s = midState();
  const item = s.inventory[0];
  const html = inventory.render(uiWith({ selectedItemId: item.id, sheetOpen: 'item' }), s);
  assert.ok(html.includes('class="m-card de-col de-det"') && !html.includes('unit-pop'), 'fiche dans la page, pas de fenêtre');
  assert.match(html, /Niveau d&#39;objet<\/span><b class="m-v">\d+<\/b>/, 'le niveau de l\'objet est dans la fiche');
  for (const m of ['up', 'reforge', 'equip']) assert.ok(html.includes(`data-action="item-tab" data-value="${m}"`), `mode ${m}`);
  assert.match(html, /data-action="equip"|data-action="gear-equip"|Pour : /, 'objet du sac : Équiper tout de suite');
  assert.ok(html.includes('data-action="lock"') && html.includes('data-action="item-more"'), 'Protéger et « ⋯ » visibles');
  const more = inventory.render(uiWith({ selectedItemId: item.id, sheetOpen: 'item', itemMore: item.id }), s);
  assert.ok(more.includes('data-action="recycle"') && more.includes('data-action="to-stash"'), '« ⋯ » : Ranger et Recycler');
  assert.ok(inventory.render(uiWith({ selectedItemId: item.id, itemTab: 'up' }), s).includes('data-action="upgrade-item"'), 'mode Améliorer : le bouton Améliorer');
  // Objet porté : Améliorer tout de suite, « Retirer » et les objets à mettre à la place dans le mode Équiper, sa part de la puissance.
  const worn = s.inventory.find((i) => i.slot === 'helmet') ?? s.inventory[1];
  s.inventory.splice(s.inventory.indexOf(worn), 1);
  s.equipment[worn.slot === 'earring' ? 'amulet' : worn.slot] = worn;
  const wornHtml = inventory.render(uiWith({ selectedItemId: worn.id, sheetOpen: 'item' }), s);
  assert.ok(wornHtml.includes('data-action="upgrade-item"'), 'objet porté : Améliorer visible tout de suite');
  assert.match(wornHtml, /de ta puissance totale/);
  assert.ok(inventory.render(uiWith({ selectedItemId: worn.id, itemTab: 'equip' }), s).includes('data-action="eq-unequip"'), 'mode Équiper : Retirer');
  assert.ok(!/<button class="btn" disabled>Équipé<\/button>/.test(wornHtml));
  // Rien de touché : la fiche montre quand même le premier objet porté (jamais d'écran sans fiche).
  const idle = inventory.render(uiWith(), s);
  assert.ok(idle.includes('class="m-card de-col de-det"'), 'fiche présente sans toucher');
});

test('Équipement : 6 places, filtres en boutons à icône (sans liste), Équipement rapide seulement s\'il sert', () => {
  const s = createNewState(NOW);
  s.maxStage = 10; s.records.bestStage = 10; // v10.33 : filtres et Équipement rapide arrivent avec la Forge (étape 10)
  s.unlocks = { legacy: true };
  let html = inventory.render(uiWith(), s);
  assert.equal((html.match(/data-action="eq-slot"/g) ?? []).length, 6, '6 places pour le héros');
  assert.ok(html.includes('class="m-frame de"') && html.includes('Équipement rapide · toute l&#39;équipe') && html.includes('data-action="gear-team"'));
  assert.ok(!html.includes('<select'), 'plus de liste déroulante');
  // v10.13 : 7 boutons à icône toujours visibles (Tout et une par place) ; les réglages sont derrière le bouton du sac.
  assert.equal((html.match(/data-action="filter" data-value=/g) ?? []).length, 7);
  assert.ok(/disabled data-action="eq-quick" data-value="hero"/.test(html), 'sac vide : rien à équiper');
  s.inventory.push(generateItem(s, new Rng(1), { level: 5, slot: 'ring' }));
  html = inventory.render(uiWith(), s);
  assert.match(html, /data-action="eq-quick" data-value="hero"/);
  assert.ok(!/disabled data-action="eq-quick" data-value="hero"/.test(html) && html.includes('Équipement rapide (1)'), 'emplacement vide : utile');
  // La confirmation montre l'avant » après avant d'équiper.
  const confirm = inventory.render(uiWith({ eqQuick: 'hero' }), s);
  assert.ok(confirm.includes('data-action="eq-quick-ok"') && confirm.includes('class="em-ba"') && confirm.includes('Puissance'));
});

test('réglages du sac : une phrase, recyclage en lot, règle automatique ; le Coffre garde le rangement des mannequins', () => {
  const s = midState();
  s.ui.recycle = { mode: 'off', rarities: ['common'], slots: [] };
  const html = inventory.render(uiWith({ bagMenu: true }), s); // derrière le bouton des réglages, à la place du sac
  const body = html.slice(html.indexOf('Réglages du sac'));
  for (const a of ['bulk-recycle', 'recycle-useless', 'bulk-rarity-set']) assert.ok(body.includes(`data-action="${a}"`), a);
  assert.ok(!body.includes('data-action="auto-mannequin"'));
  assert.ok(!body.includes('data-action="recycle-mode-set"'), 'le mode est dans la règle automatique, une fois activée');
  s.ui.recycle = { mode: 'pickup', rarities: ['common'], slots: ['weapon'] };
  const adv = inventory.render(uiWith({ bagMenu: true }), s);
  assert.ok(adv.includes('data-action="recycle-mode-set"'));
  // v10.3 (9) : la fusion est dans l'onglet Forge (atelier 3) ; une mise par bouton, avec sa mise et sa chance.
  const forge = forgePanel.render(uiWith({ forgeSeg: 'fuse' }), s);
  for (const m of forge.matchAll(/data-action="fuse" data-value="[^"]+" data-stake="(\d)">([^<]+)</g)) assert.match(m[2], new RegExp(`${m[1]} (objets )?· \\d+ %`));
});

test('builds en cartes : résumé et Équiper sur la carte', () => {
  const s = midState();
  s.loadouts[1] = { ...s.loadouts[1], team: [], gear: { weapon: 'x', helmet: null }, powers: ['a'] };
  const html = inventory.render(uiWith({ bagMenu: true }), s); // derrière le bouton des réglages
  assert.equal((html.match(/class="m-card em-build"/g) ?? []).length, s.loadouts.length);
  assert.ok(html.includes('data-action="apply-build" data-value="1"'));
  assert.ok(!html.includes('data-action="apply-build" data-value="0"'), 'build vide : pas d\'Équiper');
  assert.ok(html.includes('1 objets'));
});

test('v10.13 (lot 6) : Compagnons PC — fiche toujours visible (pas de fenêtre), 3 compétences illustrées, Mettre dans l\'équipe, Objets portés ; grille de cartes portrait', () => {
  const s = createNewState(NOW);
  const c = COMPANIONS.find((x) => COMPANION_ROLES[x.id] && x.skill);
  s.companions.owned[c.id] = { level: 3, stars: 2 };
  const html = companions.render(uiWith({ companionSel: c.id }), s);
  assert.ok(html.includes('class="dc-sheet') && !html.includes('unit-pop'), 'fiche dans la page, pas de fenêtre');
  assert.equal((html.match(/class="dc-skill /g) ?? []).length, 3, 'Passif, Actif, Ultime');
  assert.ok(html.includes('data-action="skill-pop"'));
  assert.ok(/Mettre dans l(&#39;|')équipe/.test(html) && !html.includes('Équiper…'), 'plus de « Équiper… »');
  assert.ok(html.includes('data-action="gear-for"') && html.includes('Objets portés'), 'Objets portés › ouvre Équipement');
  assert.ok(html.includes('data-action="unit-tab" data-value="story"') && html.includes('Histoire'));
  assert.ok(!html.includes('<select') && !html.includes('gear-team'), 'pas de liste déroulante, pas de « Équiper toute l\'équipe »');
  const bubble = companions.render(uiWith({ companionSel: c.id, skillPop: 'active' }), s);
  assert.ok(bubble.includes('class="up-bubble"') && bubble.includes('data-action="skill-up"'));
  assert.ok(/btn btn-gold" data-action="skill-up"/.test(bubble), 'v10.31 (J) : « Améliorer » de la bulle est le bouton doré, avec le coût');
  assert.ok(html.includes('data-action="comp-tab"') && html.includes('class="dc-card') && html.includes('class="dc-team"'));
  assert.ok(!/niv\. \d+ · \d★/.test(html), 'plus de « niv. 10 · 2★ » sur les cartes');
  assert.ok((html.match(/class="m-btn-gold/g) ?? []).length <= 1, 'un seul bouton doré');
});

test('boss : fiche en feuille sur téléphone, fiche toujours affichée sur PC (10.13) ; histoire, récompenses et familles repliées', () => {
  const s = createNewState(NOW);
  const id = bossesInOrder()[0];
  recordBossVictory(s, id, new Rng(2));
  const phone = { classList: { contains: (c) => c === 'm-phone' } };
  const html = boss.render({ ...uiWith({ bossSel: id, sheetOpen: 'boss' }), root: phone }, s);
  assert.match(html, /m-sheet/);
  assert.ok(html.includes('data-action="close-sheet"'));
  for (const f of ['boss-lore', 'boss-rewards', 'boss-families']) assert.ok(html.includes(`data-value="${f}"`), f);
  assert.ok(!html.includes('class="lore"'), 'histoire repliée');
  const pc = boss.render(uiWith({ bossSel: id }), s); // PC : la fiche du boss choisi reste sous la grille (plus de fenêtre à ouvrir)
  assert.match(pc, /mp-detail/);
  assert.ok(!pc.includes('m-sheet'), 'pas de fiche flottante sur PC');
  for (const f of ['boss-lore', 'boss-rewards', 'boss-families']) assert.ok(pc.includes(`data-value="${f}"`), `PC : ${f}`);
});

test('donjons : plus de « Compagnons conseillés »', () => {
  const s = createNewState(NOW);
  s.maxStage = 200;
  const html = dungeons.render(uiWith({}, ['dungeon-more']), s);
  assert.ok(!/conseill/i.test(html));
});
