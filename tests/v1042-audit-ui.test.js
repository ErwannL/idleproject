// v10.42 (audit v10.41, lot lisibilité) : B-12 pastilles de l'icône Héros, J-3 fiche d'objet à mi-hauteur sur téléphone
// (avant » après en %, rouge si ça baisse, 3 boutons au plus, le reste dans « ⋯ »), « ? » et Records de la fiche Héros.
// Le contrôle dans le vrai jeu (390×844, 360×640, 1366×768) : node tools/audit-1042-ui.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const ctx2d = new Proxy({}, {
  get: (t, k) => (k === 'getImageData' || k === 'createImageData'
    ? (x, y, w = 1, h = 1) => ({ data: new Uint8ClampedArray(Math.max(1, (w | 0) * (h | 0)) * 4), width: w, height: h })
    : k === 'measureText' ? () => ({ width: 1 }) : k in t ? t[k] : () => {}),
  set: (t, k, v) => { t[k] = v; return true; },
});
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx2d, toDataURL: () => 'data:' }) };

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const css = read('src/ui/v1042-audit.css');
const { createNewState } = await import('../src/core/state.js');
const { makeItem } = await import('../src/core/loot.js');
const { Rng } = await import('../src/core/rng.js');
const { BALANCE } = await import('../src/data/balance.js');
const { levelForStage } = await import('../src/core/combat.js');
const phone = await import('../src/ui/panels/equip-phone.js');
const { compareListPct } = await import('../src/ui/panels/equip-sheet.js');
const inventoryPanel = (await import('../src/ui/panels/inventory.js')).default;

const stateWith = (...specs) => {
  const s = createNewState(Date.UTC(2026, 10, 27, 12));
  s.maxStage = 40; s.records.bestStage = 40;
  const rng = new Rng(7);
  const items = specs.map(([base, rarity, lvl]) => makeItem(s, base, rarity, lvl ?? levelForStage(40), BALANCE, rng));
  s.inventory.push(...items);
  return { s, items };
};
const phoneUi = (view) => ({ view: { open: new Set(), closed: new Set(), ...view }, tabVisible: {}, root: { classList: { contains: () => true }, clientWidth: 390 } });
const count = (html, re) => (html.match(re) ?? []).length;

test('v10.42 : la feuille arrive après v1041-test-debutant.css, avant v10381-menus.css ; tel1029-lisible reste la dernière', () => {
  const links = [...read('index.html').matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
  const i = links.indexOf('src/ui/v1042-audit.css');
  assert.ok(i > 0);
  assert.ok(i > links.indexOf('src/ui/v1041-test-debutant.css'), 'après v1041-test-debutant.css (d\'autres feuilles v1042 peuvent s\'intercaler)');
  assert.ok(i < links.indexOf('src/ui/v10381-menus.css'), 'avant v10381-menus.css');
  assert.equal(links.at(-1), 'src/ui/tel1029-lisible.css');
});

test('v10.42 : toutes les règles sont sous #app.m-phone (téléphone) ou #app:not(.m-phone) (PC) ; aucun texte sous 12 px', () => {
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map((r) => r.trim()).filter(Boolean);
  assert.ok(rules.length > 20);
  for (const r of rules) {
    const [sel, body] = r.split('{');
    for (const one of sel.split(',')) assert.match(one.trim(), /^(#app)+(\.m-phone|:not\(\.m-phone\)) /, `règle hors téléphone/PC : ${one}`);
    for (const m of body.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)) assert.ok(Number(m[1]) >= 12, `texte < 12 px : ${one0(sel)} ${m[1]}px`);
  }
  function one0(s) { return s.trim().slice(0, 60); }
});

test('B-12 : la flèche verte prend la place d\'une ★ (à droite de l\'icône), la pastille « ✦ N » passe au-dessus du bouton, sur téléphone', () => {
  assert.match(css, /\.m-phone #tabs > button > \.badge-better \{ left: calc\(50% \+ 14px\) !important; right: auto !important;/);
  assert.match(css, /\.m-phone #tabs > button > \.nav-pts \{ top: -19px !important;/);
});

test('J-3 : une ligne « avant » après » avec un pourcentage : ▲ vert si ça monte, ▼ rouge si ça baisse ; sans pourcentage, la ligne ne change pas', () => {
  assert.equal(phone.pctOf(8, 6), -25);
  assert.equal(phone.pctOf(0, 5), null);
  const down = phone.ba('Critique', '8 %', '6 %', false, phone.pctOf(8, 6));
  assert.match(down, /class="em-ba em-ba-pct"/);
  assert.match(down, /<b class="down">6 %<\/b>/);
  assert.match(down, /<em class="em-d down">▼ −25\u00a0%<\/em>/);
  const up = phone.ba('Vie', '100', '112', true, phone.pctOf(100, 112));
  assert.match(up, /<em class="em-d up">▲ \+12\u00a0%<\/em>/);
  // jamais « ×132 » : toujours un pourcentage, séparateur de milliers
  assert.equal(phone.pctFull(13100), '+13\u202f100\u00a0%');
  assert.equal(phone.pctFull(-4.5), '−4,5\u00a0%');
  assert.match(phone.ba('Vie', '1', '133', true, 13200), /\+13\u202f200\u00a0%/);
  assert.doesNotMatch(phone.ba('Vie', '1', '133', true, 13200), /×/);
  assert.equal(phone.ba('Vie', '1', '2'), '<div class="em-ba"><span class="em-ba-k">Vie</span><span class="em-ba-a">1</span><i>»</i><b class="up">2</b></div>');
  assert.match(css, /\.fusion-gauge \.fg-text[^}]*font-size: 12px/);
  assert.match(css, /\.em-ba b\.down, [^{]*\.em-d\.down \{ color: #c4262d !important; \}/);
});

test('J-3 : compareListPct donne la variation en % de chaque ligne qui change (Puissance comprise), signe cohérent avec « up »', () => {
  const { s, items } = stateWith(['short_sword', 'legendary'], ['short_sword', 'common', 1], ['chainmail', 'rare']);
  for (const it of items) {
    const rows = compareListPct(s, it);
    for (const r of rows) {
      assert.equal(typeof r.label, 'string');
      if (r.pct !== null) assert.equal(r.pct > 0, r.up, `${it.name} ${r.label}`);
    }
  }
  s.equipment.weapon = items[0]; s.inventory.splice(s.inventory.indexOf(items[0]), 1);
  const worse = compareListPct(s, items[1]);
  assert.ok(worse.length > 0 && worse.some((r) => !r.up && r.pct < 0), 'un objet plus faible baisse au moins une ligne');
  assert.ok(compareListPct(s, items[1]).some((r) => r.label === 'Puissance'));
});

test('J-3 : hoistButtons sort les boutons m-btn / m-btn-gold du panneau, pas les cases ni les puces', () => {
  const html = '<p>a</p><button type="button" class="m-tile s56" data-id="1"><i></i></button><button type="button" class="m-chip">x</button><button type="button" class="m-btn-gold em-better-equip" data-action="equip"><span>Équiper</span></button><button type="button" class="m-btn auto"  data-action="x"><span>Autre</span></button>';
  const { body, buttons } = phone.hoistButtons(html);
  assert.equal(buttons.length, 2);
  assert.match(buttons[0], /m-btn-gold em-better-equip/);
  assert.match(body, /m-tile/);
  assert.match(body, /m-chip/);
  assert.doesNotMatch(body, /m-btn/);
});

test('J-3 : fiche d\'objet téléphone (objet du sac et objet porté) : 3 boutons au plus dans la rangée du bas, le reste dans « ⋯ »', () => {
  const { s, items } = stateWith(['short_sword', 'legendary'], ['chainmail', 'rare'], ['short_sword', 'common', 1]);
  s.maxStage = 60; s.records.bestStage = 60;
  s.equipment.weapon = items[2]; s.inventory.splice(s.inventory.indexOf(items[2]), 1);
  for (const it of [items[0], items[1], items[2]]) {
    const html = inventoryPanel.render(phoneUi({ selectedItemId: it.id, sheetOpen: 'item' }), s);
    const sheet = html.slice(html.indexOf('id="eq-sheet"'));
    const acts = sheet.slice(sheet.indexOf('class="em-acts"'));
    assert.ok(acts.length > 20, `rangée d'actions pour ${it.name}`);
    const rowBtns = count(acts.split('class="em-menu')[0], /<button type="button" class="m-btn/g);
    assert.ok(rowBtns >= 1 && rowBtns <= 3, `${it.name} : ${rowBtns} boutons`);
    assert.doesNotMatch(sheet, /class="em-hact"/, 'plus de cadenas ni de « ⋯ » dans l\'en-tête');
    assert.doesNotMatch(sheet, /class="m-modes/, 'plus de rangée d\'onglets');
    assert.match(sheet, /data-action="item-more"/);
    // « ⋯ » ouvert : Reforger, Verrouiller, et pour un objet du sac Ranger et Recycler
    const open = inventoryPanel.render(phoneUi({ selectedItemId: it.id, sheetOpen: 'item', itemMore: it.id }), s);
    assert.match(open, /class="em-menu em-menu-up"/);
    assert.match(open, /data-action="item-tab" data-value="reforge"/);
    assert.match(open, /data-action="lock"/);
    if (it !== items[2]) assert.ok(open.includes('data-action="recycle"') && open.includes('data-action="to-stash"'), 'objet du sac : Ranger et Recycler');
  }
  // une ligne « avant » après » en % dans la fiche d'un objet du sac
  const bag = inventoryPanel.render(phoneUi({ selectedItemId: items[0].id, sheetOpen: 'item' }), s);
  assert.match(bag, /class="em-ba em-ba-pct"/);
  assert.match(bag, /<em class="em-d (up|down)">[▲▼] /);
});

test('J-3 : le « ⋯ » se referme quand on change de mode (item-tab) ; la fiche est à mi-hauteur, le combat reste visible', () => {
  assert.match(read('src/ui/ui.js'), /case 'item-tab': this\.itemDockPending = true; local\(\(\) => \{ v\.itemTab = value; v\.itemMore = null; \}\)/);
  assert.match(css, /#panel > #eq-sheet \{ top: clamp\(200px, 33dvh, 480px\) !important;/);
  assert.match(css, /#panel > #eq-sheet:has\(\.em-slotnav\) \{ top: clamp\(170px, 27dvh, 480px\) !important; \}/); // objet porté : même hauteur de zone de chiffres
  assert.match(css, /#panel:has\(> #eq-sheet\)::before \{ background: transparent !important; \}/);
});

test('J-3 : PC, même contenu dans la fiche actuelle (avant » après en %, rouge si ça baisse)', () => {
  const eq = read('src/ui/panels/equip-phone.js');
  assert.match(eq, /compareListPct\(state, item\)/);
  assert.match(css, /#app:not\(\.m-phone\) \.em-ba b\.down/);
  const desk = read('src/ui/panels/equip-desk.js');
  assert.match(desk, /equipPanel\(ui, state, ctx, item, flags\)/); // la fiche PC utilise le même panneau
});

test('v10.42 : « ? » et onglet Records de la fiche Héros : le « ? » est dans l\'en-tête, au-dessus du segment (vérifié dans le jeu par tools/audit-1042-ui.mjs)', () => {
  const tool = read('tools/audit-1042-ui.mjs');
  assert.match(tool, /Records est entièrement touchable/);
  assert.match(tool, /\[390, 844\], \[360, 640\], \[1366, 768\]/);
});

test('v10.42 : textes anglais et coréens des nouveaux libellés', async () => {
  for (const k of ['en', 'ko']) {
    const { EXACT_1042_AUDIT: d } = await import(`../src/i18n/${k}-1042-audit.js`);
    for (const fr of ['Protégé', 'Retour']) assert.ok(d[fr] && d[fr] !== fr, `${k} : ${fr}`);
    assert.match(read(`src/i18n/${k}.js`), new RegExp(`${k}-1042-audit\\.js`));
  }
});
