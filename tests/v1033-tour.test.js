// v10.33.0 (TOUR) : défauts trouvés au tour complet du jeu (téléphone 360/390, PC 1366/1920) — un test par défaut corrigé.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const css = read('src/ui/v1033-tour.css');
const bare = css.replace(/\/\*[\s\S]*?\*\//g, '');
const rules = bare.split('}').map((r) => r.trim()).filter(Boolean);

test('la feuille est chargée avant tel1029-lisible.css (qui reste la dernière)', () => {
  const links = [...read('index.html').matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(links.at(-1), 'src/ui/tel1029-lisible.css');
  assert.ok(links.indexOf('src/ui/v1033-tour.css') > -1 && links.indexOf('src/ui/v1033-tour.css') < links.length - 1);
});

test('téléphone et PC séparés : chaque sélecteur est sous #app…m-phone ou #app…:not(.m-phone)', () => {
  for (const r of rules) for (const sel of r.replace(/^@(media|supports)[^{]*\{\s*/, '').split('{')[0].split(/,(?![^(]*\))/)) {
    const s = sel.trim(); if (/^@keyframes/.test(s) || s === '') continue;
    assert.ok(/^(#app)+\.m-phone /.test(s) || /^body:has\(#app\.m-phone\) /.test(s) || /^(#app)+:not\(\.m-phone\) /.test(s) || /^(#app)+ ?:not\(\.m-phone\)/.test(s), s);
  }
});

test('aucun texte sous 12 px dans la feuille', () => {
  for (const m of bare.matchAll(/font-size:\s*([\d.]+)px/g)) assert.ok(Number(m[1]) >= 12, `police ${m[1]} px`);
});

test('Forge › Fusionner (téléphone) : la raison « Il faut 5 objets… » n\'est plus écrite deux fois', () => {
  const src = read('src/ui/panels/forge.js');
  const start = src.indexOf('function phoneFuse'); const fn = src.slice(start, src.indexOf('const keep = fusionKeep', start));
  assert.doesNotMatch(fn, /m-note">Il faut/);
  assert.match(fn, /mBtnGold\('Fusionner', \{ disabled: true \}\)/);
});

test('Équipement › Améliorer (téléphone) : « Tout améliorer » grisé donne sa vraie raison (data-why)', () => {
  const src = read('src/ui/panels/equip-phone.js');
  assert.match(src, /mBtnGold\('Tout améliorer'[^\n]*data-why=/);
});

test('l\'audit PC : « Où en trouver » (lien) et les boutons de prix ne comptent pas comme des styles de bouton', async () => {
  const { BTN_EXCLUDE } = await import('../tools/audit-1017.mjs');
  assert.match(BTN_EXCLUDE, /\.why-go/); assert.match(BTN_EXCLUDE, /\.btn-buy/);
});

// ---------------------------------------------------------------------------------------------------------------------
// Rendu réel (Playwright)
const withApp = async (fn) => {
  const { startApp } = await import('../tools/lib-1013.mjs');
  const app = await startApp();
  try { await fn(app); } finally { await app.close(); }
};
const tab = async (page, t) => { await page.evaluate((x) => __idle.ui.openTab(x), t); await page.waitForTimeout(1200); await page.evaluate(() => { try { __idle.ui.closeModal(); } catch { /* rien */ } document.querySelectorAll('.prologue2, #boot, .tour, .learn-card').forEach((e) => e.remove()); }); };

test('téléphone 360 et 390 : carte de zone sans « … », « Moment fort » sous le Chemin du héros, textes du combat à 12 px', { timeout: 180000 }, async () => {
  const { openGame } = await import('../tools/lib-1013.mjs');
  await withApp(async (app) => {
    for (const w of [360, 390]) {
      const g = await openGame(app, 'endgame', w, 800);
      const r = await g.page.evaluate(() => {
        const t = document.querySelector('#zone-name .zn-t'); const x = document.querySelector('#zone-name .zn-x');
        const path = document.querySelector('#hq-path')?.getBoundingClientRect();
        return { clipped: t.scrollHeight > t.clientHeight + 1, name: t.textContent, xTop: x ? x.getBoundingClientRect().top : null, cardTop: document.querySelector('#zone-card').getBoundingClientRect().top, pathBottom: path?.bottom ?? 0, tiny: [...document.querySelectorAll('.hq-ev-timer, .pb-line, .bw-sub')].filter((e) => e.getBoundingClientRect().width > 0 && parseFloat(getComputedStyle(e).fontSize) < 12).map((e) => e.className) };
      });
      assert.equal(r.clipped, false, `${w} : nom de zone coupé « ${r.name} »`);
      // v10.47 : la pastille ×n est rangée DANS la carte (en bas à droite, à côté des étapes), plus à cheval sur le bord haut.
      if (r.xTop !== null) assert.ok(r.xTop >= r.cardTop, `${w} : pastille ×n dans la carte`);
      assert.deepEqual(r.tiny, [], `${w} : textes < 12 px`);
      const banner = await g.page.evaluate(() => { const b = document.createElement('div'); b.className = 'cinematic banner'; document.querySelector('#app').appendChild(b); const top = parseFloat(getComputedStyle(b).top); b.remove(); return top; });
      const pb = r.pathBottom; assert.ok(banner >= pb - 2, `${w} : bandeau Moment fort à ${banner} px, sous le Chemin du héros (${pb} px)`);
      await g.ctx.close();
    }
  });
});

test('téléphone 360 : Bastion (Ouvriers, Constructions), Donjons, Boutique, Encyclopédie, Ensembles — rien ne se chevauche ni ne sort', { timeout: 240000 }, async () => {
  const { openGame } = await import('../tools/lib-1013.mjs');
  await withApp(async (app) => {
    const g = await openGame(app, 'endgame', 360, 800); const { page } = g;
    // Bastion › Ouvriers : 3 par rangée ; Constructions : nom entier
    await tab(page, 'camp');
    await page.evaluate(() => document.querySelector('[data-action=bastion-view][data-value=workers]').click()); await page.waitForTimeout(700);
    const cols = await page.evaluate(() => { const g2 = document.querySelector('.mt-free .m-grid'); return getComputedStyle(g2).gridTemplateColumns.split(' ').length; });
    assert.equal(cols, 3, 'compagnons libres : 3 colonnes');
    const brow = await page.evaluate(() => [...document.querySelectorAll('.mt-brow')].map((b) => { const t = b.querySelector('.mt-btxt b'); const w = b.querySelector('.mt-bw'); const bb = b.getBoundingClientRect(); return { name: t.textContent, over: t.scrollWidth > t.clientWidth + 1, wOut: w ? w.getBoundingClientRect().right > bb.right + 1 : false }; }));
    for (const b of brow) { assert.equal(b.over, false, b.name); assert.equal(b.wOut, false, `${b.name} : ouvrier sort de la rangée`); }
    // Donjons : « Essences de maîtrise » ne passe pas sous « Entrer »
    await tab(page, 'dungeons');
    const dg = await page.evaluate(() => [...document.querySelectorAll('.dgm')].map((c) => { const g2 = c.querySelector('.dgm-gain'); const i = c.querySelector('.dgm-info').getBoundingClientRect(); return g2.getBoundingClientRect().right <= i.right + 1; }));
    assert.ok(dg.length > 0 && dg.every(Boolean), 'gain de donjon dans sa colonne');
    // Boutique : 8 onglets sur 3 colonnes, mot entier
    await tab(page, 'shop');
    const sh = await page.evaluate(() => [...document.querySelectorAll('#panel-body .m-tabs > .m-tab')].map((b) => ({ t: b.textContent.trim(), cut: b.scrollWidth > b.clientWidth + 1, fs: parseFloat(getComputedStyle(b).fontSize) })));
    assert.ok(sh.length >= 8);
    for (const b of sh) { assert.equal(b.cut, false, `onglet Boutique « ${b.t} » coupé`); assert.ok(b.fs >= 12, b.t); }
    // Encyclopédie : « Compagnons et familiers » entier (retour à la ligne)
    await tab(page, 'encyclopedia');
    const en = await page.evaluate(() => [...document.querySelectorAll('#panel-body .m-modes > .m-mode')].map((b) => ({ t: b.textContent.trim(), cut: b.scrollWidth > b.clientWidth + 1 || [...b.querySelectorAll('span')].some((s) => s.scrollWidth > s.clientWidth + 1) })));
    for (const b of en) assert.equal(b.cut, false, `Encyclopédie « ${b.t} » coupé`);
    // Équipement › Ensembles : stats sans chevauchement
    await tab(page, 'inventory');
    await page.evaluate(() => document.querySelector('[data-action=eq-tab][data-value=sets]').click()); await page.waitForTimeout(700);
    const st = await page.evaluate(() => [...document.querySelectorAll('.m-stats2 .m-stat')].map((s) => { const k = s.querySelector('.m-k').getBoundingClientRect(); const v = s.querySelector('.m-v').getBoundingClientRect(); return { t: s.textContent.trim(), overlap: k.right > v.left + 0.5 }; }));
    for (const s of st) assert.equal(s.overlap, false, `stat « ${s.t} » : libellé sur la valeur`);
    // Équipement › Améliorer : la raison est dite une fois, dans le pied doré (pas « Pas disponible pour l'instant »)
    await page.evaluate(() => document.querySelector('[data-action=eq-tab][data-value=up]').click()); await page.waitForTimeout(2000);
    const why = await page.evaluate(() => [...document.querySelectorAll('.dock-why, .em-why')].filter((e) => e.getBoundingClientRect().height > 0).map((e) => e.textContent.trim()));
    assert.ok(why.every((t) => !/Pas disponible pour l'instant/.test(t)), `raison générique : ${why}`);
    assert.ok(why.length <= 1, `raison dite plusieurs fois : ${why}`);
    await g.ctx.close();
  });
});

test('PC 1366 et 1920 : Apparences — la vitrine tient dans son cadre ; Compétences — bouton pt en bas de la fiche ; pastilles et sous-onglets à 12 px', { timeout: 240000 }, async () => {
  const { openGame } = await import('../tools/lib-1013.mjs');
  await withApp(async (app) => {
    for (const [w, h] of [[1366, 768], [1920, 1080]]) {
      const g = await openGame(app, 'endgame', w, h); const { page } = g;
      await tab(page, 'looks');
      const lk = await page.evaluate(() => { const c = document.querySelector('.d-look-show'); const ch = c.querySelector('.sc-chips'); const cr = c.getBoundingClientRect(); const r = ch.getBoundingClientRect(); return { chipsIn: r.bottom <= cr.bottom + 1 && r.right <= cr.right + 1, hScroll: ch.scrollWidth > ch.clientWidth + 1, contentIn: c.scrollHeight <= c.clientHeight + 2 }; });
      assert.equal(lk.hScroll, false, `${w} : boutons d'animation qui défilent en largeur`);
      assert.ok(lk.chipsIn && lk.contentIn, `${w} : vitrine dans son cadre`);
      const tiny = await page.evaluate(() => [...document.querySelectorAll('.badge.count, .badge-count, .badge-better, #panel-subtabs .subtab span')].filter((e) => e.getBoundingClientRect().width > 0 && parseFloat(getComputedStyle(e).fontSize) < 12).map((e) => e.className));
      assert.deepEqual(tiny, [], `${w} : pastilles / sous-onglets < 12 px`);
      await tab(page, 'skills');
      const gold = await page.evaluate(() => { const b = document.querySelector('.dsk-btns'); const d = document.querySelector('.dsk-detail').getBoundingClientRect(); const r = b.getBoundingClientRect(); return { fromBottom: d.bottom - r.bottom, sticky: getComputedStyle(b).position }; });
      assert.equal(gold.sticky, 'sticky'); assert.ok(gold.fromBottom < 50, `${w} : boutons à ${gold.fromBottom} px du bas de la fiche`);
      await g.ctx.close();
    }
  });
});

test('Reforger (PC et téléphone) : une carte grisée dit sa raison (lock-why), le filet n\'ajoute plus « Pas disponible pour l\'instant »', () => {
  for (const f of ['src/ui/panels/equip-desk.js', 'src/ui/panels/equip-phone.js']) assert.match(read(f), /<small\$\{(disabledNote|note) \? ' class="lock-why"' : ''\}>/, f);
});

// ---------------------------------------------------------------------------------------------------------------------
// Essai 2
test('Forge › Fusionner (PC) : « Il faut 5 objets… » n\'est écrit qu\'une fois (carte), la grande zone dit seulement ce qui change', () => {
  const src = read('src/ui/panels/forge.js');
  const start = src.indexOf('function fuseBody'); const fn = src.slice(start, src.indexOf('const keyOf', start));
  // v10.33.1 (fin) : la carte 3 se cache quand l'atelier est ouvert (et à 1366 elle est cachée par la hauteur) : la règle est dans la grande zone, une fois.
  assert.match(fn, /Il faut \$\{count\} objets de la même place et de la même rareté\. Ils deviennent 1 objet de la rareté au-dessus\./);
  assert.match(read('src/ui/v1033-fin-boutique.css'), /\.fg-step\.on\[data-value="fuse"\] \.fg-rule \{ display: none; \}/);
  for (const f of ['src/i18n/en-103-equip.js', 'src/i18n/ko-103-equip.js']) assert.match(read(f), /\^Ils deviennent 1 objet de la rareté au-dessus\\\.\$/, f);
});

test('feuille : Bastion court en hauteur, « Ça dort » en dernier, losanges effacés au défilement, pastilles téléphone à 12 px', () => {
  assert.match(css, /@media \(max-height: 800px\)[\s\S]*\.d-bs \.d-bs-side \.bs-hero:not\(\.lib\) \{ height: 104px/);
  assert.match(css, /\.obj-sec > \.mp-sleep \{ order: 9/);
  assert.match(css, /animation-timeline: --tour-orn/);
  assert.match(css, /#drawer-btn \.badge\.count \{ font-size: 12px/);
  assert.match(css, /\.hq-dot:not\(\.quiet\) \{ font-size: 12px/);
});

test('PC 1366x768 : Bastion › Ouvriers — la fiche de l\'ouvrier tient en entier et le « ? » ne recouvre pas la ligne d\'XP ; Objectifs — « Ça dort » après les tâches', { timeout: 180000 }, async () => {
  const { openGame, openTab, listModes, clickMode } = await import('../tools/lib-1013.mjs');
  await withApp(async (app) => {
    const g = await openGame(app, 'endgame', 1366, 768); const { page } = g;
    await page.evaluate(() => { try { __idle.ui.closePanel?.(); } catch { /* rien */ } });
    await openTab(page, 'camp'); const ms = await listModes(page); await clickMode(page, ms.find((m) => /Ouvriers/.test(m.label))); await page.waitForTimeout(800);
    const r = await page.evaluate(() => { const side = document.querySelector('.d-bs-side').getBoundingClientRect(); const card = document.querySelector('.bs-worker-now').getBoundingClientRect(); const q = document.querySelector('.bs-whelp').getBoundingClientRect(); const s = document.querySelector('.bs-wrate small').getBoundingClientRect();
      return { cardIn: card.bottom <= side.bottom - 4, qRight: q.left >= s.right - 1, qIn: q.bottom <= side.bottom - 4 }; });
    assert.ok(r.cardIn && r.qIn, 'fiche ouvrier coupée par le bas de la colonne');
    assert.ok(r.qRight, '« ? » sur le texte d\'XP');
    await openTab(page, 'daybook'); await page.waitForTimeout(800);
    const o = await page.evaluate(() => { const s = document.querySelector('.obj-sec .mp-sleep'); if (!s) return null; const kids = [...s.parentElement.children].filter((c) => !c.classList.contains('mp-sleep')); return { sleepOrder: getComputedStyle(s).order, maxOther: Math.max(...kids.map((c) => Number(getComputedStyle(c).order))) }; });
    if (o) assert.ok(Number(o.sleepOrder) > o.maxOther, 'Ça dort doit venir après les autres blocs');
    await g.ctx.close();
  });
});

test('téléphone 360 et 390 : pastille du menu et pastille d\'événement à 12 px', { timeout: 180000 }, async () => {
  const { openGame } = await import('../tools/lib-1013.mjs');
  await withApp(async (app) => {
    for (const w of [360, 390]) {
      const g = await openGame(app, 'endgame', w, 800); await g.page.waitForTimeout(800);
      const tiny = await g.page.evaluate(() => [...document.querySelectorAll('#drawer-btn .badge.count, #hq-events .hq-dot:not(.quiet)')].filter((e) => e.getBoundingClientRect().width > 0 && parseFloat(getComputedStyle(e).fontSize) < 12).map((e) => e.className));
      assert.deepEqual(tiny, [], `${w} : pastilles < 12 px`);
      await g.ctx.close();
    }
  });
});

test('le scan tour-1033 ne signale plus les faux positifs (fil dessous défilable, portraits, « Choisir… »)', () => {
  const s = read('tools/tour-1033.mjs');
  assert.match(s, /atEnd/); assert.match(s, /Choisir\|Connexion/); assert.match(s, /objectFit === 'fill'/);
});

test('T16 : carte du Bastion (téléphone 360/390/412) : les noms de bâtiments ne se touchent pas', async () => {
  const { openGame, openTab } = await import('../tools/lib-1013.mjs');
  await withApp(async (app) => {
    for (const w of [360, 390, 412]) {
      const g = await openGame(app, 'endgame', w, 800);
      await openTab(g.page, 'camp'); await g.page.waitForTimeout(800);
      const hits = await g.page.evaluate(() => {
        const t = [...document.querySelectorAll('.mt-bs .bs-plot .bs-tag')].map((e) => ({ n: e.textContent.trim(), b: e.getBoundingClientRect() })).filter((x) => x.b.width > 0);
        const out = [];
        for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) { const a = t[i].b, b = t[j].b; if (a.left < b.right + 1 && b.left < a.right + 1 && a.top < b.bottom && b.top < a.bottom) out.push(`${t[i].n}/${t[j].n}`); }
        return out;
      });
      assert.deepEqual(hits, [], `${w} : noms qui se touchent`);
      await g.ctx.close();
    }
  });
});

test('P13 : PC 1366/1920, Boutique : le pied doré ne coupe plus aucune carte (posé à la fin du contenu)', async () => {
  const { openGame, openTab } = await import('../tools/lib-1013.mjs');
  await withApp(async (app) => {
    for (const [w, h] of [[1366, 768], [1920, 1080]]) {
      const g = await openGame(app, 'endgame', w, h);
      await openTab(g.page, 'shop'); await g.page.waitForTimeout(800);
      const r = await g.page.evaluate(() => { const d = document.querySelector('.d-shop > .gold-dock'); return d ? getComputedStyle(d).position : 'absent'; });
      assert.notEqual(r, 'sticky', `${w} : pied doré collant`); assert.notEqual(r, 'fixed');
      await g.ctx.close();
    }
  });
});

test('P14 : PC 1366/1920, partie neuve étape 21 : « Avancer ▶ » et tout bouton de la Carte/Options à 12 px minimum', async () => {
  const { openGame } = await import('../tools/lib-1013.mjs');
  await withApp(async (app) => {
    for (const [w, h] of [[1366, 768], [1920, 1080]]) {
      const g = await openGame(app, 'new', w, h);
      await g.page.evaluate(() => { const st = __idle.state; st.stage = 21; st.maxStage = Math.max(st.maxStage, 21); st.autoAdvance = false; __idle.ui.render?.(); });
      await g.page.waitForTimeout(1000);
      const tiny = await g.page.evaluate(() => [...document.querySelectorAll('#app button')].filter((e) => e.getBoundingClientRect().width > 0 && /Avancer/.test(e.textContent) && parseFloat(getComputedStyle(e).fontSize) < 12).map((e) => e.textContent.trim()));
      assert.deepEqual(tiny, [], `${w} : Avancer < 12 px`);
      await g.ctx.close();
    }
  });
});
