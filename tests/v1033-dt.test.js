// v10.33.0 (D.1, D.2, D.4, D.8, D.9, D.12) : Invocation sans défiler, pastille de la barre du bas, Objectifs, Compagnons, Bastion, onglets de « Plus ».
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const ctx2d = new Proxy({}, { get: (t, k) => (k === 'getImageData' || k === 'createImageData' ? (x, y, w = 1, h = 1) => ({ data: new Uint8ClampedArray(Math.max(1, (w | 0) * (h | 0)) * 4), width: w, height: h }) : k === 'measureText' ? () => ({ width: 1 }) : k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx2d, toDataURL: () => 'data:' }) };
const { createNewState: newState } = await import('../src/core/state.js');
const { payChoice } = await import('../src/ui/panels/summon.js');
const { UI } = await import('../src/ui/ui.js');
const text = (p) => readFileSync(p, 'utf8');

test('D.1 : un seul bouton par tirage, tickets d\'abord puis gemmes', () => {
  const st = newState();
  st.gems = 3000;
  st.economy.wallet.ticketLimited = 1;
  assert.equal(payChoice(st, 'limited', 1), 'ticketLimited', '1 ticket : le ×1 prend le ticket');
  assert.equal(payChoice(st, 'limited', 10), 'gems', 'pas assez de tickets pour ×10 : les gemmes');
  st.economy.wallet.ticketLimited = 10;
  assert.equal(payChoice(st, 'limited', 10), 'ticketLimited', '10 tickets : le ×10 prend les tickets');
  st.economy.wallet.ticketLimited = 0;
  assert.equal(payChoice(st, 'limited', 1), 'gems', 'aucun ticket : gemmes');
  st.gems = 0;
  assert.equal(payChoice(st, 'limited', 1), 'ticketLimited', 'rien : le bouton grisé reste sur le ticket');
  st.gems = 3000;
  assert.equal(payChoice(st, 'pet', 1), 'ticketPet', 'familiers : jamais de gemmes');
});

test('D.1 : le téléphone n\'a qu\'une rangée (m-sum-row.one) ; le PC garde ses 2 rangées', () => {
  const src = text('src/ui/panels/summon.js');
  assert.match(src, /const pay = !desk \? mPayOne\(state, pool\)/);
  assert.match(src, /Invoquer ×\$\{n\}/);
  assert.match(src, /m-sum-row main one/);
  assert.match(src, /mPay\(state, pool, 'gems', false\)/, 'le PC garde la paire gemmes + tickets');
});

test('D.2 : la pastille en plus dans un bouton du bas reste dans le coin, téléphone seulement', () => {
  const css = text('src/ui/v1033-dt.css');
  assert.match(css, /#app#app\.m-phone #tabs button > img\.px:not\(\[data-icon\]\) \{ position: absolute; top: 1px; left: 4px; width: 16px/);
  assert.doesNotMatch(css, /^#tabs/m);
});

test('D.4 : une carte prête a sa barre pleine ; le Sceau garde « Récupérer » après une minute', () => {
  assert.match(text('src/ui/panels/daybook.js'), /bar: q\.ready \? 1 : q\.progress/);
  assert.match(text('src/ui/panels/daybook.js'), /bar: t\.done \? 1 : pct/);
  assert.match(text('src/ui/panels/contracts.js'), /\(claimed \|\| done \? target : progress\)/);
  const ui = text('src/ui/ui.js');
  assert.match(ui, /Date\.now\(\) - this\.claimSince > 60000/);
  assert.match(ui, /if \(q && !longWait/);
  assert.match(ui, /stalled && n && !longWait/);
});

test('D.8 : Compagnons téléphone, les miens d\'abord, « À obtenir » replié en dessous', () => {
  const src = text('src/ui/panels/companions.js');
  const i = src.indexOf('const mine = shown.filter');
  assert.ok(i > 0);
  assert.match(src.slice(i, i + 600), /mine\.map\(card\)[\s\S]*fold\(ui, 'comp-todo'/);
  const css = text('src/ui/v1033-dt.css');
  assert.match(css, /\.mt-todo/);
  assert.match(css, /\.mt-grid-todo \.mt-ucard \.mt-name \{[^}]*white-space: normal/);
});

test('D.9 : le nom « Enchantement » n\'est plus coupé par une césure', () => {
  assert.doesNotMatch(text('src/ui/panels/camp.js'), /Enchan\\u00ADtement/);
  assert.match(text('src/ui/v1033-dt.css'), /\.mt-bs \.bs-plot \.bs-tag \.bs-nm \{ white-space: nowrap; overflow: visible/);
});

test('D.12 : les 7 onglets de « Plus » sur 2 rangées de 4, sans « … », téléphone seulement', () => {
  const css = text('src/ui/v1033-dt.css');
  assert.match(css, /#panel-subtabs\.m-many \{ display: grid; grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(css, /\.m-many \.subtab span \{[^}]*text-overflow: clip/);
  for (const line of css.split('\n').filter((l) => /^#/.test(l))) assert.match(line, /^#app#app(#app)?\.m-phone/, `règle téléphone seulement : ${line.slice(0, 60)}`);
});

test('D.2 : la vraie pastille small.menu-reward est une petite pastille de coin, chiffre entier (12 px)', () => {
  const css = text('src/ui/v1033-dt.css');
  assert.match(css, /#tabs button > :not\(img\)[^{]*:not\(\.menu-reward\) \{/);
  assert.match(css, /#tabs button \.menu-reward \{ position: absolute; top: -9px; left: auto; right: 1px;[^}]*white-space: nowrap; overflow: visible/);
  assert.match(css, /\.menu-reward img\.px \{[^}]*width: 13px !important/);
});

test('Essai 4 : pastille ancrée à droite, Pyromancienne entier, Bastion 360 sans ligne « Âge V »', () => {
  const css = text('src/ui/v1033-dt.css');
  assert.match(css, /menu-reward \{ position: absolute; top: -9px; left: auto; right: 1px;/);
  assert.match(css, /mt-ucard:not\(\.mt-grid-todo \.mt-ucard\) \.mt-name \{ letter-spacing: -\.5px/);
  assert.match(css, /max-width: 380px\) \{ #app#app#app\.m-phone \.mt-bs \.bs-age > small \{ display: none/);
});

// DT2 : comportement réel de resolveSeal — récompense prête + autre quête en cours.
test('DT2 : récompense prête depuis 61 s + quête concurrente en cours → le Sceau reste sur « Récupérer »', () => {
  const st = newState();
  st.unlocks = { done: ['equipment'], base: {} };
  st.maxStage = 4; // « Atteins l'étape 1-4 » faite : la quête « Améliorations » est en cours, étape 2 = onglet Améliorations
  const claim = { id: 'claim', text: 'Tout récupérer' };
  const seal = (ago) => {
    const fake = { nctx: { claims: [{}] }, claimSince: Date.now() - ago, sealAside: null, tab: 'inventory' };
    return UI.prototype.resolveSeal.call(fake, claim, st);
  };
  assert.equal(seal(30000).id, 'quest', 'avant 60 s : la quête en cours garde le Sceau (pas de forçage)');
  assert.equal(seal(59000).id, 'quest', '59 s : toujours pas');
  assert.equal(seal(61000).id, 'claim', '61 s : « Récupérer » repasse devant la quête');
});
