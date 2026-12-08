// v10.39 (agent 1) : Bastion, qui va dans quel bâtiment. Partie de test : Âge IV, 7 places d'ouvrier sur 7 prises,
// 10 bâtiments ouverts, 20 compagnons dont 3 dans l'équipe (tests/fixtures/bastion-age4-plein.json).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const { sanitizeState } = await import('../src/core/state.js');
const { BALANCE } = await import('../src/data/balance.js');
const B = await import('../src/core/bastion.js');
const { BUILDINGS, TRADES, WORKER_RULES } = await import('../src/data/bastion.js');
const { XP_HELP, shortBuilding } = await import('../src/ui/worker-xp-info.js');

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const FIXTURE = JSON.parse(read('tests/fixtures/bastion-age4-plein.json'));
// La partie reprend « maintenant » (sinon le temps passé depuis la fabrication de la partie finirait le chantier en cours).
function game(now = Date.now()) {
  const raw = JSON.parse(JSON.stringify(FIXTURE));
  raw.lastSaved = now; raw.bastion.at = now;
  const s = sanitizeState(raw, BALANCE, now);
  B.bastionTick(s, now);
  return s;
}
const OPEN = ['forge', 'library', 'mine', 'training', 'trade', 'enchant', 'menagerie', 'observatory', 'runes', 'ascension'];

test('partie de test : Âge IV, 7/7 places prises, 10 bâtiments ouverts, 3 compagnons dans l\'équipe', () => {
  const s = game();
  assert.equal(B.bastionAge(s), 4);
  assert.equal(B.workerSlots(s), 7);
  assert.equal(B.workersPlaced(s), 7);
  assert.ok(B.slotsFull(s));
  assert.deepEqual(BUILDINGS.filter((d) => !d.existing && B.buildingAccess(s, d.id).available).map((d) => d.id), OPEN);
  assert.equal(s.companions.equipped.length, 3);
  assert.equal(B.nextWorkerSlot(s), 'Âge V');
});

test('aucune valeur de WORKER_RULES ne change', () => {
  assert.deepEqual(WORKER_RULES, {
    tradeBonusPct: 20, rarityBonusPct: { common: 5, rare: 5, epic: 10, legendary: 20 }, idlePct: 50, slotsAt: [0, 0, 4, 8],
    levelXp: [30, 60, 100, 150, 210, 280, 360, 450, 550], levelPct: 2, maxLevel: 10, awayXpShare: 0.25, awayXpHours: 8,
  });
});

test('places pleines : les libres sont « Pas de place » (refusés par le jeu), ceux qui travaillent ailleurs sont posables', () => {
  const s = game();
  const list = B.workerChoices(s, 'enchant');
  const st = (id) => list.find((x) => x.c.id === id)?.status;
  assert.ok(!list.some((x) => x.status === 'free'), 'aucun portrait présenté comme libre et posable');
  assert.equal(st('dwarf'), 'noroom');
  assert.equal(st('pyromancer'), 'away');
  assert.equal(st('squire'), 'team');
  // ordre : posables (ailleurs) d'abord, puis « Pas de place », puis l'équipe
  const rank = list.map((x) => x.status);
  assert.ok(rank.lastIndexOf('away') < rank.indexOf('noroom') && rank.lastIndexOf('noroom') < rank.indexOf('team'), rank.join());
  // ce que dit l'écran est ce que fait le jeu
  assert.match(B.assignWorker(s, 'enchant', 'dwarf'), /Toutes les places d'ouvrier sont prises \(7\)/);
  assert.match(B.assignWorker(s, 'enchant', 'squire'), /équipe/);
  assert.equal(B.assignWorker(s, 'enchant', 'pyromancer'), null);
  assert.equal(B.workerOf(s, 'enchant'), 'pyromancer');
  assert.equal(B.workerOf(s, 'forge'), null);
  assert.equal(B.workersPlaced(s), 7);
});

test('« ailleurs » : le bonus ici reste affiché et le déplacement demande confirmation si l\'autre bâtiment tourne', () => {
  const s = game();
  const pyro = B.workerChoices(s, 'enchant').find((x) => x.c.id === 'pyromancer');
  assert.equal(pyro.at, 'forge');
  assert.equal(pyro.bonus.totalPct, 45, 'Pyromancienne (rare, Forgeronne, niveau 10) à l\'Enchantement : 5 + 20 + 20');
  assert.ok(B.workerNeed(s, 'forge').any, 'la Forge tourne : confirmation');
  assert.ok(B.workerNeed(s, 'library').build, 'chantier en cours à la Bibliothèque');
  assert.ok(!B.workerNeed(s, 'trade').any, 'le Comptoir marche sans ouvrier : pas de confirmation');
  const camp = read('src/ui/panels/camp.js');
  assert.match(camp, /case 'bastion-move': \{[\s\S]*?workerNeed\(ui\.state, from\)\.any\) \{ v\.bastionAsk = \{ kind: 'move'/);
  assert.match(camp, /Déplacer \$\{escapeHtml\(name\)\} ici \?/);
  assert.match(camp, /tournera à 50 %/);
});

test('« Remplacer qui ? » : d\'abord les ouvriers dont le départ ne coûte rien, puis l\'échange garde 7/7', () => {
  const s = game();
  const list = B.swapCandidates(s, 'enchant');
  assert.equal(list.length, 7);
  assert.deepEqual(list.slice(0, 2).map((x) => x.building).sort(), ['runes', 'trade']);
  assert.ok(list.slice(0, 2).every((x) => !x.need.any && /rien ne s'arrête/.test(x.loss)));
  assert.ok(list.slice(2).every((x) => x.need.any));
  assert.ok(B.removeWorker(s, 'trade'));
  assert.equal(B.assignWorker(s, 'enchant', 'dwarf'), null);
  assert.equal(B.workerOf(s, 'enchant'), 'dwarf');
  assert.equal(B.workersPlaced(s), 7);
});

test('métier conseillé pour les 11 bâtiments (buildingDef(id).trade), en texte dans le bloc « Ouvrier »', () => {
  const all = BUILDINGS.filter((d) => !d.existing);
  assert.equal(all.length, 11);
  for (const d of all) assert.ok(TRADES[B.buildingDef(d.id).trade]?.label, d.id);
  const camp = read('src/ui/panels/camp.js');
  assert.doesNotMatch(camp, /TRADES\)\.find\(\(\[, t\]\) => t\.building === def\.id\)/, 'plus de recherche par TRADES[].building');
  assert.match(camp, /const trade = def\.trade;/);
  assert.match(camp, /Métier conseillé : <b>/);
  assert.match(camp, /Son effet marche sans ouvrier\. Un ouvrier sert seulement à l\\'améliorer\./);
  assert.match(camp, /Sans ouvrier : production à \$\{WORKER_RULES\.idlePct\} % et aucun chantier\./);
  for (const id of ['forge', 'library', 'mine', 'training', 'menagerie']) assert.ok(B.workerDriven(id), id);
  for (const id of ['trade', 'enchant', 'observatory', 'runes', 'ascension', 'wonder']) assert.ok(!B.workerDriven(id), id);
});

test('noms courts : une seule source, identiques sur la carte et les portraits', () => {
  for (const d of BUILDINGS) {
    assert.ok(d.short, d.id);
    assert.equal(shortBuilding(d.name), d.short, d.name);
    assert.equal(shortBuilding(d.id), d.short, d.id);
    assert.equal(B.shortBuildingName(d.id), d.short, d.id);
  }
  assert.equal(shortBuilding('Comptoir'), 'Comptoir');
  assert.equal(shortBuilding('Sanctuaire des runes'), 'Runes');
  const camp = read('src/ui/panels/camp.js');
  assert.doesNotMatch(camp, /SHORT_NAME/);
  assert.doesNotMatch(camp, /'Marché'/);
});

test('Ménagerie : il faut un compagnon Entraîneur (plus « Tes familiers y travaillent »)', () => {
  const role = B.buildingDef('menagerie').role;
  assert.match(role, /compagnon Entraîneur/);
  assert.doesNotMatch(role, /Tes familiers y travaillent/);
  assert.match(XP_HELP, /\(soit \+20 %\)/, 'niveau 10 = +20 % (workerBonus : 2 % par niveau)');
});

test('« Réorganiser au mieux » : bâtiments qui tournent et chantiers d\'abord, meilleur bonus, jamais l\'équipe', () => {
  const s = game();
  const plan = B.bestWorkerPlan(s);
  assert.ok(plan.changes.length > 0);
  for (const id of ['forge', 'library', 'mine', 'training', 'menagerie']) assert.ok(plan.after[id], `${id} rempli`);
  const placed = Object.values(plan.after).filter(Boolean);
  assert.equal(placed.length, 7);
  assert.equal(new Set(placed).size, 7);
  for (const id of placed) assert.ok(!s.companions.equipped.includes(id), `${id} n'est pas de l'équipe`);
  const before = OPEN.reduce((t, id) => t + (B.workerOf(s, id) ? B.workerBonus(s, B.workerOf(s, id), id).totalPct : 0), 0);
  const n = B.applyWorkerPlan(s, plan);
  assert.equal(n, plan.changes.length);
  assert.equal(B.workersPlaced(s), 7);
  const after = OPEN.reduce((t, id) => t + (B.workerOf(s, id) ? B.workerBonus(s, B.workerOf(s, id), id).totalPct : 0), 0);
  assert.ok(after > before, `${before} → ${after}`);
  assert.equal(B.bestWorkerPlan(s).changes.length, 0, 'une seconde fois : rien à changer');
});

test('« + » rouge seulement s\'il reste une place ET un compagnon libre ; compteur 7/7 sans alarme', () => {
  const camp = read('src/ui/panels/camp.js');
  assert.match(camp, /const canPlaceWorker = \(state\) => !slotsFull\(state\) && availableWorkers\(state\)\.some/);
  assert.match(camp, /const missing = def\.existing \? empty : empty && canPlaceWorker\(state\);/);
  assert.match(camp, /bs-noworker/);
  assert.match(camp, /' full' : ''/);
  const css = read('src/ui/v1039-ouvriers.css');
  for (const sel of ['.bs-wcard.st-free', '.bs-wcard.st-away', '.bs-wcard.st-noroom', '.bs-wcard.st-lock', '.bs-full-box', '.bs-ask', '.bs-noworker', '.bs-trow']) assert.ok(css.includes(sel), sel);
  for (const line of css.split('\n').filter((l) => /^[#.:]/.test(l))) assert.match(line, /^#app#app#app#app#app#app/, line.slice(0, 60));
});

// ---------------------------------------------------------------- dans le vrai jeu (Playwright)
const withApp = async (fn) => {
  const { startApp } = await import('../tools/lib-1013.mjs');
  const app = await startApp();
  app.fixture = JSON.parse(JSON.stringify(FIXTURE));
  app.fixture.lastSaved = Date.now(); app.fixture.bastion.at = Date.now();
  try { await fn(app); } finally { await app.close(); }
};
const click = async (page, sel) => { await page.evaluate((s) => document.querySelector(s)?.click(), sel); await page.waitForTimeout(1000); };

test('vrai jeu (PC 1920 et téléphone 390) : carte sans « + » rouge à 7/7, refus visible, échange, déplacement confirmé', { timeout: 240_000 }, async () => {
  await withApp(async (app) => {
    const { openGame, openTab } = await import('../tools/lib-1013.mjs');
    for (const [w, h] of [[1920, 1080], [390, 844]]) {
      const g = await openGame(app, 'endgame', w, h);
      const errors = [];
      g.page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      assert.ok(await openTab(g.page, 'camp'), `${w} : Bastion ouvert`);
      await click(g.page, '#panel-body [data-action="bastion-view"][data-value="map"]');
      const map = await g.page.evaluate(() => ({
        need: [...document.querySelectorAll('#panel-body .bs-plot .bs-need')].map((e) => e.closest('.bs-plot').dataset.building),
        calm: [...document.querySelectorAll('#panel-body .bs-plot .bs-noworker')].map((e) => e.closest('.bs-plot').dataset.building).sort(),
        trade: document.querySelector('#panel-body .bs-plot[data-building="trade"] .bs-nm')?.textContent,
        chip: document.querySelector('#panel-body .bs-workers')?.className,
      }));
      assert.deepEqual(map.need.filter((id) => id !== 'expeditions'), [], `${w} : aucun « + » rouge d'ouvrier à 7/7`);
      assert.deepEqual(map.calm, ['ascension', 'enchant', 'observatory'], `${w} : badge « sans ouvrier »`);
      assert.equal(map.trade, 'Comptoir', `${w} : nom court de la carte`);
      assert.match(map.chip, /full/); assert.doesNotMatch(map.chip, /warn/);
      await click(g.page, '#panel-body [data-action="bastion-open"][data-value="enchant"]');
      await g.page.waitForTimeout(600);
      const sheet = await g.page.evaluate(() => ({
        full: document.querySelector('#panel .bs-full-box')?.textContent ?? '',
        advice: document.querySelector('#panel .bs-wadvice')?.textContent ?? '',
        star: document.querySelectorAll('#panel .bs-wbest').length,
        away: [...document.querySelectorAll('#panel .bs-wcard.st-away .bs-wtag')].map((e) => e.textContent),
        awayPct: document.querySelector('#panel .bs-wcard.st-away .bs-wbonus')?.textContent,
      }));
      assert.match(sheet.full, /Tes 7 places d'ouvrier sont prises\./);
      assert.match(sheet.full, /Prochaine place : Âge V\./);
      assert.match(sheet.advice, /Métier conseillé : Forgeron \(\+20 %\)/);
      assert.equal(sheet.star, 0, `${w} : pas d'étoile « meilleur choix » quand on ne peut pas poser`);
      assert.ok(sheet.away.includes('Ailleurs : Comptoir'), `${w} : mêmes noms courts que la carte (${sheet.away})`);
      assert.match(sheet.awayPct, /^\+\d+ %$/, 'bonus ici affiché sur un portrait « ailleurs »');
      // un libre touché quand tout est plein : « Remplacer qui ? »
      await click(g.page, '#panel [data-action="bastion-more"]');
      await click(g.page, '#panel .bs-wcard.st-noroom');
      const swap = await g.page.evaluate(() => ({ title: document.querySelector('#panel .bs-swap > b')?.textContent, rows: document.querySelectorAll('#panel .bs-swap-row').length }));
      assert.equal(swap.title, 'Remplacer qui ?'); assert.equal(swap.rows, 7);
      await click(g.page, '#panel [data-action="bastion-ask-cancel"]');
      // un portrait « ailleurs » dont le bâtiment tourne : confirmation, puis déplacement
      await click(g.page, '#panel .bs-wcard.st-away[data-value="enchant|pyromancer|forge"]');
      const ask = await g.page.evaluate(() => document.querySelector('#panel .bs-ask')?.textContent ?? [...document.querySelectorAll('#panel .bs-wcard')].map((c) => c.dataset.value).join());
      assert.match(ask, /Déplacer Pyromancienne ici \?/, `${w}`); assert.match(ask, /Forge tournera à 50 %/);
      assert.equal(await g.page.evaluate(() => __idle.ui.state.bastion.buildings.enchant.worker), null, 'rien ne bouge avant « Déplacer »');
      await click(g.page, '#panel [data-action="bastion-move-ok"]');
      assert.equal(await g.page.evaluate(() => __idle.ui.state.bastion.buildings.enchant.worker), 'pyromancer');
      assert.equal(await g.page.evaluate(() => __idle.ui.state.bastion.buildings.forge.worker), null);
      assert.deepEqual([...errors, ...g.jsErrors], [], `${w} : aucune erreur`);
      await g.ctx.close();
    }
  });
});

test('vrai jeu (PC 1920) : au moins deux rangées de portraits visibles sous le bandeau des places', { timeout: 120_000 }, async () => {
  await withApp(async (app) => {
    const { openGame, openTab } = await import('../tools/lib-1013.mjs');
    const g = await openGame(app, 'endgame', 1920, 1080);
    await openTab(g.page, 'camp');
    await click(g.page, '#panel-body [data-action="bastion-view"][data-value="map"]');
    await click(g.page, '#panel-body [data-action="bastion-open"][data-value="enchant"]');
    await g.page.waitForTimeout(600);
    const rows = await g.page.evaluate(() => {
      const side = document.querySelector('#panel .d-bs-side');
      const bottom = side.getBoundingClientRect().bottom;
      const cards = [...side.querySelectorAll('.bs-wgrid .bs-wcard')];
      return new Set(cards.filter((c) => c.getBoundingClientRect().bottom <= bottom + 1).map((c) => Math.round(c.getBoundingClientRect().top))).size;
    });
    assert.ok(rows >= 2, `${rows} rangée(s) visible(s)`);
    await g.ctx.close();
  });
});
