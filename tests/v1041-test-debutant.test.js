// v10.41 (test d'un débutant, étape 2) : un test par point corrigé. Les points d'affichage (pastilles, boutons dorés, bulles,
// fiche Héros, Objectifs, Expéditions) sont mesurés dans le vrai jeu (Playwright, tools/lib-1013.mjs) ; les autres sur le rendu
// HTML des panneaux ou les règles du jeu. (Aucun test ne coupe un fichier source par lignes : la CI Windows lit des fins de ligne CRLF.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const ctx2d = new Proxy({}, {
  get: (t, k) => (k === 'getImageData' || k === 'createImageData'
    ? (x, y, w = 1, h = 1) => ({ data: new Uint8ClampedArray(Math.max(1, (w | 0) * (h | 0)) * 4), width: w, height: h })
    : k === 'measureText' ? () => ({ width: 1 }) : k in t ? t[k] : () => {}),
  set: (t, k, v) => { t[k] = v; return true; },
});
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx2d, toDataURL: () => 'data:' }) };

const { createNewState, sanitizeState } = await import('../src/core/state.js');
const { ART } = await import('../src/render/art.js');
const read = (p) => readFileSync(p, 'utf8');
const fin = () => sanitizeState(JSON.parse(read('tests/fixtures/endgame.json')));
const ui = (phone, view = {}) => ({ view: { open: new Set(), closed: new Set(), ...view }, tabVisible: {}, claims: [], phone, desktop: null,
  root: { classList: { contains: (c) => (c === 'm-phone' ? phone : false) }, clientWidth: phone ? 390 : 1366 } });
const panel = async (id) => (await import(`../src/ui/panels/${id}.js`)).default;
const en = await import('../src/i18n/en.js');
const ko = await import('../src/i18n/ko.js');
const tr = (L, s) => L.translate?.(s) ?? L.lookup(s);

// Vrai jeu : une partie (neuve ou de fin) à une taille, puis `fn(page)` ; erreurs JavaScript comptées.
async function inGame(cases, fn) {
  const { startApp, openGame } = await import('../tools/lib-1013.mjs');
  const app = await startApp();
  const errors = [];
  try {
    for (const [game, w, h, pre] of cases) {
      const g = await openGame(app, game, w, h);
      if (pre) { await g.page.evaluate(pre); await g.page.waitForTimeout(1500); }
      await fn(g.page, `${w}x${h}`, game);
      errors.push(...g.jsErrors);
      await g.ctx.close();
    }
  } finally { await app.close(); }
  assert.deepEqual(errors, [], 'aucune erreur JavaScript');
}
const rect = (page, sel) => page.evaluate((s) => { const e = [...document.querySelectorAll(s)].find((x) => x.getBoundingClientRect().width > 0); if (!e) return null; const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; }, sel);
const cross = (a, b) => a && b && a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1;
const open = async (page, tab, view = null) => {
  const { openTab } = await import('../tools/lib-1013.mjs');
  await openTab(page, tab);
  if (view) { await page.evaluate((v) => { Object.assign(__idle.ui.view, v); __idle.ui.invalidate?.(); }, view); await page.waitForTimeout(900); }
};

test('1 — Bastion : sa propre icône (tab_bastion, 48×48, fond transparent), plus celle des Expéditions', () => {
  const a = ART.tab_bastion;
  assert.ok(a, 'tab_bastion dans art.js');
  assert.equal(a.rows.length, 48);
  assert.ok(a.rows.every((r) => r.length === 48));
  assert.equal(a.rows[0][0], '.', 'coin transparent');
  assert.ok(existsSync('tools/art/pixellab1041/tab_bastion.png'), 'image source gardée (réduite de assets/ui/art106/hud_event_bastion.png)');
  const src = read('src/ui/ui.js');
  assert.match(src, /camp: 'tab_bastion', boss:/, 'SUB_ICONS.camp');
  assert.match(src, /\['camp', 'tab_bastion', 'Bastion'\]/, 'menu Plus');
  assert.match(src, /camp: 'tab_bastion' \};/, 'HELP_ART.camp');
  assert.match(src, /expeditions: 'tab_expeditions'/, 'les Expéditions gardent la leur');
  const camp = read('src/ui/panels/camp.js');
  assert.doesNotMatch(camp, /tab_expeditions/);
  assert.ok((camp.match(/mTitle\('tab_bastion', 'Bastion'/g) ?? []).length >= 4);
});

test('2 — Héros : les pastilles « 2 objets » / « ✦ 8 » se rangent en haut à droite de l\'icône, jamais dessus (PC et téléphone)', { timeout: 240000 }, async () => {
  const pre = `(() => { const st = __idle.state; st.stage = st.maxStage = 8; st.records.bestStage = 8; st.level = 9; st.unlocks = { done: ['equipment', 'upgrades'], base: { ...st.records } };
    const base = Object.values(st.equipment).find(Boolean); for (let k = 0; k < 2; k++) st.inventory.push({ ...base, id: st.nextItemId++ });
    __idle.ui.seenItemsUntil = 0; __idle.ui.invalidate?.(); })()`;
  await inGame([['new', 1366, 768, pre], ['new', 390, 844, pre], ['new', 347, 768, pre]], async (page, size) => {
    await page.waitForTimeout(1200);
    const icon = await rect(page, '#tabs [data-menu="hero"] > img');
    const count = await rect(page, '#tabs [data-menu="hero"] > .badge-count:not(.hidden)');
    const pts = await rect(page, '#tabs [data-menu="hero"] > .nav-pts:not(.hidden)');
    assert.ok(icon && count && pts, `${size} : icône et 2 pastilles visibles`);
    assert.ok(!cross(icon, count), `${size} : « objets » sur l'icône`);
    assert.ok(!cross(icon, pts), `${size} : points de compétence sur l'icône`);
    assert.ok(!cross(count, pts), `${size} : les deux pastilles l'une sur l'autre`);
    assert.ok(pts.r >= icon.r && (pts.l + pts.r) / 2 >= (icon.l + icon.r) / 2 && pts.t <= icon.t, `${size} : en haut à droite de l'icône`);
  });
});

test('3 — Talents : le Cœur d\'abord sur une ligne commune, chaque carte montre son vrai premier talent (grisé)', async () => {
  const tree = await import('../src/ui/panels/tree.js');
  const s = fin(); s.talents = {}; s.fragments = 3;
  const firsts = ['combat', 'resources', 'survival'].map((r) => tree.branchFirst(s, r)?.t.name);
  assert.equal(new Set(firsts).size, 3, `3 premiers talents différents (${firsts})`);
  assert.equal(tree.recommendedBranch(s), null, 'aucune carte conseillée tant que le Cœur manque');
  const P = await panel('tree');
  for (const phone of [false, true]) {
    const html = P.render(ui(phone, { treeSeg: 'simple' }), s);
    assert.match(html, /D'abord : Cœur du chevalier \(commun aux 3 branches\)/);
    for (const n of firsts) assert.ok(html.includes(n), `${phone ? 'téléphone' : 'PC'} : ${n}`);
    assert.ok((html.match(/Premier talent/g) ?? []).length >= 3);
    assert.ok(!/Prochain talent<\/small><b>Cœur du chevalier/.test(html), 'plus 3 fois « Cœur du chevalier »');
    assert.match(html, /data-action="talent-branch" data-value="core"/, 'le Cœur s\'apprend sur sa ligne');
  }
  s.talents = { core: 1 };
  assert.doesNotMatch(P.render(ui(false, { treeSeg: 'simple' }), s), /D'abord : Cœur/, 'Cœur appris : la ligne part');
  assert.equal(tr(en, "D'abord : Cœur du chevalier (commun aux 3 branches)"), "First: Knight's Heart (shared by all 3 branches)");
  assert.equal(tr(ko, 'Premier talent'), '첫 특성');
  assert.match(read('src/ui/v1041-test-debutant.css'), /\.d-bc \.d-art-t \{ max-width: calc\(50% - 64px\)/, '« Or et butin » à gauche de son image');
});

test('4 — PC 1366×768 : le bouton doré reste sous le contenu (Boss, Collections, Expéditions, Statistiques, Talents) ; téléphone : Panthéon entier', { timeout: 300000 }, async () => {
  const noTalent = '(() => { __idle.state.talents = {}; __idle.state.fragments = 3; })()';
  await inGame([['endgame', 1366, 768]], async (page) => {
    for (const [tab, view] of [['boss', { bossSel: 'slime_king', sheetOpen: 'boss' }], ['encyclopedia', null], ['expeditions', null], ['stats', null], ['tree', { treeSeg: 'simple' }]]) {
      if (tab === 'tree') {
        // Talents (Cœur pas appris) : le bouton « Apprendre » de la carte Attaque n'est caché par rien.
        await page.evaluate(noTalent);
        await open(page, tab, view);
        const hit = await page.evaluate(() => { const b = document.querySelector('.d-bc [data-action="talent-branch"][data-value="combat"]'); b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return Boolean(h && (b === h || b.contains(h))); });
        assert.ok(hit, 'Talents : « Apprendre » de la carte Attaque recouvert');
        await page.evaluate(() => { __idle.state.talents = { core: 1 }; __idle.state.fragments = 50; __idle.ui.invalidate?.(); });
        await page.waitForTimeout(1200);
      } else await open(page, tab, view);
      const frame = await rect(page, '#panel-body > .m-frame, #panel-body > .mp-frame');
      const dock = await rect(page, '#panel-body > .gold-dock');
      assert.ok(dock, `${tab} : pied doré rangé sous le cadre`);
      assert.ok(dock.t >= frame.b - 1, `${tab} : le bouton doré passe sur le contenu (${dock.t} < ${frame.b})`);
      assert.ok(dock.b <= 768, `${tab} : bouton dans l'écran`);
    }
  });
  await inGame([['endgame', 390, 844], ['endgame', 347, 768]], async (page, size) => {
    await open(page, 'encyclopedia');
    const last = await page.evaluate(() => { const m = [...document.querySelectorAll('#panel-body .m-modes .m-mode')].at(-1); const b = m.getBoundingClientRect(); return { text: m.textContent.trim(), b: b.bottom }; });
    const foot = await rect(page, '#panel-foot');
    assert.equal(last.text, 'Panthéon');
    assert.ok(last.b <= foot.t, `${size} : Panthéon caché sous le pied (${last.b} > ${foot.t})`);
  });
});

test('5 — Une seule bulle à la fois ; la petite consigne PC se cache quand le Sceau dit la même chose, sinon 2 lignes', { timeout: 180000 }, async () => {
  assert.match(read('src/ui/tutorial.js'), /querySelector\('\.res-bubble'\)\) return null;/, '« Nouveau : Héros » attend « Nouveau : Gemmes »');
  assert.match(read('src/ui/learn.js'), /#tuto-layer \.tuto-bubble'\)\) return;/, '« Nouveau : Gemmes » attend la bulle du tutoriel');
  assert.match(read('src/ui/loot-bag.js'), /if \(view && otherSceneBubble\(\)\) view = null;/, '« Le héros s\'entraîne… » attend son tour');
  const pre = (lvl) => `(() => { const st = __idle.state; st.stage = st.maxStage = 6; st.records.bestStage = 6; st.records.bossesDefeated = 1; st.level = ${lvl}; ${lvl < 5 ? 'st.skills = {};' : ''} st.unlocks = { done: ['equipment', 'upgrades'], base: { ...st.records } }; st.playSeconds = 900; __idle.ui.closePanel?.(); })()`;
  await inGame([['new', 1366, 768, pre(6)], ['new', 1366, 768, pre(3)]], async (page) => {
    await page.waitForTimeout(1500);
    const r = await page.evaluate(() => { const e = document.getElementById('next-unlock'); const seal = document.querySelector('#next-action:not(.hidden) #next-action-text')?.textContent ?? '';
      const t = document.getElementById('next-unlock-text'); const b = e.getBoundingClientRect(); const hq = document.getElementById('hq-left')?.getBoundingClientRect();
      return { hidden: e.classList.contains('hidden'), text: t.textContent, seal, cut: t.scrollHeight > e.clientHeight + 2, top: b.top, hqBottom: hq?.bottom ?? 0 }; });
    const step = r.text.split(' : ').slice(1).join(' : ');
    if (!r.hidden) {
      assert.ok(!step || !r.seal.includes(step), `consigne en double avec le Sceau : ${r.text}`);
      assert.equal(r.cut, false, `consigne coupée : ${r.text}`);
      assert.ok(r.top >= r.hqBottom - 1, 'consigne sous la carte du Chemin du héros');
    } else assert.ok(r.seal, 'consigne cachée : le Sceau parle');
  });
});

test('6 — Bastion PC : la bulle « Ton Bastion se met au travail » est dans le cadre (1366 et 1920)', { timeout: 180000 }, async () => {
  await inGame([['endgame', 1366, 768], ['endgame', 1920, 1080]], async (page, size) => {
    await open(page, 'camp');
    await page.evaluate(() => { const ids = Object.keys(__idle.state.companions.owned); __idle.ui.view.bastionKick = { placed: [{ companionId: ids[0], building: 'forge', pct: 20 }], build: null }; __idle.ui.view.bastionView = 'map'; __idle.ui.invalidate?.(); });
    await page.waitForTimeout(1000);
    const k = await rect(page, '.bs-kick'); const f = await rect(page, '#panel-body > .m-frame');
    assert.ok(k && f, `${size} : bulle et cadre`);
    assert.ok(k.l >= f.l && k.r <= f.r && k.t >= f.t && k.b <= f.b, `${size} : bulle hors du cadre ${JSON.stringify(k)} / ${JSON.stringify(f)}`);
  });
});

test('7 — Paramètres : « Sauvegarder » doré dans les 3 sous-onglets ; « Chasse intelligente » dans Général', async () => {
  const { primaryRule } = await import('../src/ui/primary-action.js');
  assert.deepEqual(primaryRule('options'), ['Sauvegarder', 'options', null, '', 'save']);
  assert.doesNotMatch(read('src/ui/primary-action.js'), /options: \['Voir mes récompenses'/);
  const P = await panel('options');
  const s = fin();
  for (const phone of [false, true]) {
    const gen = P.render(ui(phone, { optTab: 'general' }), s);
    const itf = P.render(ui(phone, { optTab: 'interface' }), s);
    assert.match(gen, /smart-hunt/, 'Chasse intelligente dans Général');
    assert.doesNotMatch(itf, /smart-hunt/, 'plus dans Interface');
    assert.match(gen, /data-action="save"/);
  }
});

test('8 — Fiche Héros (téléphone) : les onglets Fiche, Classe, Records passent sous le « ? » et le ✕', { timeout: 180000 }, async () => {
  await inGame([['endgame', 390, 844], ['endgame', 347, 768]], async (page, size) => {
    await open(page, 'hero');
    const x = await rect(page, '#panel-close'); const q = await rect(page, '#panel-help');
    const tabs = await page.evaluate(() => [...document.querySelectorAll('#panel-body > .seg .seg-btn')].map((e) => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, n: e.textContent.trim() }; }));
    assert.equal(tabs.length, 3);
    for (const t of tabs) assert.ok(!cross(t, x) && !cross(t, q), `${size} : « ${t.n} » sous le ✕ ou le « ? »`);
  });
});

test('9 — Objectifs PC et téléphone : Missions, Journalières, Semaine, Mois et Hauts faits, 5 sections pliables sous « Aujourd\'hui »', { timeout: 180000 }, async () => {
  const src = read('src/ui/panels/daybook.js');
  assert.match(src, /return objectivesFold\(ui, state, day, parts, claim, focus, !pageNarrow\(ui\)\);/);
  await inGame([['endgame', 1366, 768], ['endgame', 1920, 1080], ['endgame', 390, 844]], async (page, size) => {
    await open(page, 'daybook');
    const r = await page.evaluate(() => ({ titles: [...document.querySelectorAll('#panel-body .obj-fold')].map((s) => (s.querySelector('summary, [data-action="toggle-section"]')?.textContent ?? '').replace(/\d+$/, '').replace(/^[▸▾►▼\s]+/, '').trim()),
      bodies: [...document.querySelectorAll('#panel-body .obj-fold')].map((s) => s.textContent.trim().length), secs: [...document.querySelectorAll('#panel-body .obj-fold')].map((s) => s.dataset.obj), open: [...document.querySelectorAll('#panel-body .obj-fold details[open], #panel-body .obj-fold .open, #panel-body .obj-fold [aria-expanded="true"]')].map((e) => e.closest('.obj-fold').dataset.obj) }));
    const five = ['missions', 'daily', 'weekly', 'month', 'feats'];
    for (const id of ['now', 'today', ...five]) assert.ok(r.secs.includes(id), `${size} : section ${id}`);
    const at = (id) => r.secs.indexOf(id);
    five.forEach((id, k) => assert.ok(at(id) > at('today') && (k === 0 || at(id) > at(five[k - 1])), `${size} : ${id} sous « Aujourd'hui », dans l'ordre`));
    for (const [id, t] of [['missions', 'Missions'], ['daily', 'Journalières'], ['weekly', 'Semaine'], ['month', 'Mois'], ['feats', 'Hauts faits']]) assert.ok(r.titles[at(id)].startsWith(t), `${size} : titre « ${t} » (lu : ${r.titles[at(id)]})`);
    if (size.startsWith('1')) assert.ok(r.open.includes('today'), `${size} : « Aujourd'hui » ouvert sur PC`);
    // chaque section a son contenu : ouverte, elle montre plus que son titre
    for (const id of five) {
      const n = await page.evaluate((id) => { const s = document.querySelector(`#panel-body .obj-fold[data-obj="${id}"]`); if (!s.querySelector('details[open], .open, [aria-expanded="true"]')) s.querySelector('summary, [data-action="toggle-section"]')?.click(); return new Promise((r) => setTimeout(() => { const t = document.querySelector(`#panel-body .obj-fold[data-obj="${id}"]`); const h = t.querySelector('summary, [data-action="toggle-section"]'); r(t.textContent.trim().length - (h?.textContent.trim().length ?? 0)); }, 1000)); }, id);
      assert.ok(n > 20, `${size} : la section ${id} a du contenu (${n})`);
    }
  });
});

test('10 — Un seul nom : « Collections » (titre, barre, message), plus « Encyclopédie » à l\'écran', async () => {
  const P = await panel('encyclopedia');
  for (const phone of [false, true]) {
    const html = P.render(ui(phone), fin());
    assert.doesNotMatch(html, /Encyclopédie/, phone ? 'téléphone' : 'PC');
    assert.match(html, /Collections/);
  }
  assert.match(read('src/main.js'), /`Collections : \$\{rewardText\(given\)\}`/);
  assert.equal(tr(en, 'Collections complétées'), 'Collections completed');
  assert.equal(tr(ko, 'Collections complétées'), '컬렉션 완성');
});

test('11 — Aucun conseil de compagnon ni d\'Invocation avant la fin de la mini-quête « Premier compagnon »', async () => {
  const M = await import('../src/core/mentor.js');
  const { nextAction } = await import('../src/core/guide.js');
  const s = createNewState(Date.UTC(2026, 11, 9, 12));
  s.unlocks = { done: ['equipment', 'upgrades', 'skills'], base: { ...s.records } };
  s.ui.menusOpen = ['hero', 'goals', 'summon'];
  s.maxStage = s.stage = 9; s.records.bestStage = 9; s.level = 9; s.gems = 5000; s.records.bossesDefeated = 1;
  for (const el of ['red', 'green', 'blue']) {
    const tips = M.mentorTips(s, { element: el, wall: true });
    assert.ok(!tips.some((t) => t.id === 'element' || t.tab === 'summon'), `aucun conseil d'Invocation (ennemi ${el}) : ${tips.map((t) => t.text)}`);
  }
  assert.equal(M.sealMentorTip(s, {})?.tab === 'summon', false);
  const n = nextAction(s, { visible: {} });
  assert.notEqual(n?.tab, 'summon', `le Sceau : ${n?.text}`);
  s.unlocks.done.push('companion');
  assert.ok(M.companionQuestDone(s));
  assert.ok(M.mentorTips(s, { element: 'green', wall: true }).some((t) => t.id === 'element'), 'après la mini-quête : le conseil revient');
});

test('12 — Expéditions (téléphone) : la raison du bouton grisé est écrite une fois', { timeout: 180000 }, async () => {
  assert.match(read('src/ui/gold-dock.js'), /export function dedupeWhy\(dock\)/);
  await inGame([['endgame', 390, 844]], async (page) => {
    await open(page, 'expeditions');
    await page.evaluate(() => [...document.querySelectorAll('button')].find((x) => /Tout envoyer/.test(x.textContent))?.click());
    await page.waitForTimeout(1500);
    const texts = await page.evaluate(() => [...document.querySelectorAll('#panel-foot .dock-why, #panel-foot .why-off, #panel .why-off')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => e.textContent.trim()));
    assert.ok(texts.length >= 1, 'une raison sous « Tout envoyer » grisé');
    assert.equal(new Set(texts).size, texts.length, `raison en double : ${texts}`);
    assert.ok(!texts.includes('Pas disponible pour l\'instant'), 'la vraie raison');
  });
});

test('13 — Boutique › Abonnements : « 15 tickets de bannière limitée » et « 15 tickets permanents » (Pass premium : 30)', async () => {
  const P = await panel('shop');
  for (const phone of [false, true]) {
    const html = P.render(ui(phone, { shopCat: 'subs' }), fin()).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    for (const n of [15, 30]) {
      assert.match(html, new RegExp(`${n} tickets de bannière limitée`), `${n} limités`);
      assert.match(html, new RegExp(`${n} tickets permanents`), `${n} permanents`);
    }
  }
  assert.equal(tr(en, 'tickets de bannière limitée'), 'limited banner tickets');
  assert.equal(tr(ko, 'tickets permanents'), '상시 티켓');
});

test('14 — Compagnons › Familiers : « Niv. des familiers », plus « Niv. d\'équipe »', async () => {
  const P = await panel('companions');
  const pets = P.render(ui(true, { compTab: 'pet' }), fin());
  assert.match(pets, /Niv\. des familiers \d+\/\d+/);
  assert.doesNotMatch(pets, /Niv\. d'équipe/);
  assert.match(P.render(ui(true, { compTab: 'ally' }), fin()), /Niv\. d'équipe \d+\/\d+/, 'les compagnons gardent « Niv. d\'équipe »');
  assert.equal(tr(en, 'Niv. des familiers 3/20'), 'Pets lv. 3/20');
  assert.equal(tr(ko, 'Niv. des familiers 3/20'), '펫 레벨 3/20');
  // téléphone : la pastille, plus longue, passe sous le titre « Ton équipe » (elle le touchait)
  assert.match(read('src/ui/panels/companions.js'), /kind === 'pet' \? ' pet' : ''/);
  assert.match(read('src/ui/v1041-test-debutant.css'), /#app\.m-phone \.mt-team \.mt-tlv-pill\.pet { top: 34px; left: auto; right: 8px; transform: none; }/);
});

test('15 — Téléphone : « Nouveau : Gemmes », « Nouveau : Héros » et « Le héros s\'entraîne… » ne s\'affichent jamais ensemble (une bulle à la fois, les autres attendent)', { timeout: 540000 }, async () => {
  const { mkdirSync } = await import('node:fs');
  const dir = '/tmp/claude-0/-home-user-idleproject/77b7c0c5-f0e1-537d-878c-becb1427f562/scratchpad/v1041/bulles';
  mkdirSync(dir, { recursive: true });
  // Les trois bulles sont prêtes en même temps : Héros (menu qui vient de s'ouvrir), Gemmes (1er boss battu, écran Invocation vu), chasse en « entraînement ».
  const pre = `(() => { const st = __idle.state;
    st.stage = st.maxStage = 3; st.records.bestStage = 3; st.records.bossesDefeated = 1; st.gems = 60;
    st.ui.menusOpen = ['hero']; st.ui.menusNew = ['hero']; st.ui.seenTabs = [...new Set([...(st.ui.seenTabs ?? []), 'summon'])]; st.ui.seenRes = [];
    st.ui.learnSlots = []; __idle.ui.learnAt = -1e12; st.hints = st.hints ?? [];
    st.smartHunt = { phase: 'farm', stage: 2, record: 3, since: 0, retryAt: (st.playSeconds ?? 0) + 3000, power: 0, manualUntil: 0, recordKills: 0, nudge: false };
    __idle.ui.invalidate?.(); })()`;
  const probe = () => {
    const shown = (e) => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return b.width > 0 && b.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !e.closest('.hidden, [hidden]'); };
    const vis = (sel) => [...document.querySelectorAll(sel)].filter(shown);
    const box = (e) => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; };
    const out = {};
    const bubbleEls = {};
    for (const [k, sel] of [['gems', '.res-bubble'], ['hero', '#tuto-layer .tuto-bubble'], ['hunt', '#hunt-banner']]) { const e = vis(sel)[0]; if (e) { out[k] = box(e); bubbleEls[k] = e; } }
    const finger = vis('#tuto-layer .tuto-finger')[0];
    const tab = document.querySelector('#tabs [data-menu="hero"]');
    // boutons visibles (hors boutons des bulles elles-mêmes) : « Tout récupérer », Boosts, barre du bas…
    const buttons = vis('button, .btn').filter((b) => !Object.values(bubbleEls).some((e) => e.contains(b)) && !b.closest('#tuto-layer')).map((b) => ({ name: (b.textContent || b.getAttribute('aria-label') || b.className).trim().slice(0, 20), ...box(b) }));
    const ok = vis('#tuto-layer .tuto-ok')[0];
    const label = tab && [...tab.querySelectorAll('*')].filter((e) => shown(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))[0];
    const icon = tab?.querySelector('img');
    return { out, buttons, finger: finger ? box(finger) : null, ok: ok ? box(ok) : null, label: label ? box(label) : null, icon: icon ? box(icon) : null };
  };
  const cases = [390, 360, 347].map((w) => ['new', w, 844, pre]);
  await inGame(cases, async (page, size) => {
    await page.evaluate(() => [...document.querySelectorAll('style')].filter((s) => /tuto.*display: none/.test(s.textContent)).forEach((s) => s.remove())); // lib-1013 cache les bulles du tutoriel : ici on les veut
    await page.waitForTimeout(700); // le calque du tutoriel était masqué par cette feuille : un tick (0,5 s) pour que le jeu le voie
    const seen = new Set(); let last = '', shots = 0, fingerSeen = 0;
    for (let i = 0; i < 500 && seen.size < 3; i++) {
      await page.evaluate(() => document.querySelectorAll('.best-card').forEach((e) => e.remove())); // carte « meilleur objet » (butin au hasard) : hors sujet, elle bloquerait la file
      const { out: p, buttons, finger, ok, label, icon } = await page.evaluate(probe);
      const keys = Object.keys(p);
      assert.ok(keys.length <= 1, `${size} : plus d'une bulle à la fois : ${keys} ${JSON.stringify(p)}`);
      for (const k of keys) {
        seen.add(k);
        for (const b of buttons) assert.ok(!cross(p[k], b), `${size} : la bulle « ${k} » touche le bouton « ${b.name} »`);
        if (ok) assert.ok(!cross(p[k], ok) || k === 'hero', `${size} : la bulle « ${k} » touche OK`);
        if (finger) assert.ok(!cross(p[k], finger), `${size} : la bulle « ${k} » touche la main`);
      }
      if (finger) {
        fingerSeen++;
        assert.ok(!cross(finger, label), `${size} : la main cache le libellé de l'onglet`);
        assert.ok(!cross(finger, icon), `${size} : la main cache l'icône de l'onglet`);
      }
      const sig = keys.join('+');
      if (sig !== last) { last = sig; if (sig && shots < 6) await page.screenshot({ path: `${dir}/bulle-${size}-${++shots}-${sig}.png` }); }
      await page.waitForTimeout(150);
    }
    assert.ok(fingerSeen > 0, `${size} : la main du tutoriel a été vue`);
    const dbg = await page.evaluate(() => JSON.stringify({ seenRes: __idle.state.ui.seenRes, slots: __idle.state.ui.learnSlots, cards: [...document.querySelectorAll('.learn-card,.howto-card,.best-card,#modal:not(.hidden),.road-bubble')].map((e) => e.className) }));
    assert.deepEqual([...seen].sort(), ['gems', 'hero', 'hunt'], `${size} : les trois bulles finissent par s'afficher (vues : ${[...seen]}) ${dbg}`);
  });
});
