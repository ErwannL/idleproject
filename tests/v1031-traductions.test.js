// v10.31 (point F) : traductions.
// 1. Grands nombres : Qa, Qi, Sx, Sp, Oc, No, Dc et aa…zz acceptés partout (virgule française -> point en anglais et en coréen).
// 2. Phrases restées en français (audit i18n) : traduites en anglais et en coréen.
// 3. Dans le vrai jeu lancé en anglais (idle-rpg.lang=en), tous les onglets : aucune phrase française visible
//    (mots français fréquents, accents) hors liste blanche de noms propres.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { translate as en } from '../src/i18n/en.js';
import { translate as ko } from '../src/i18n/ko.js';
import { startApp, openGame, openTab, closeAll, ALL_TABS } from '../tools/lib-1013.mjs';

test('Grands nombres : « 1,9 Sx » et « Coffre : +296,2 T or »', () => {
  assert.equal(en('1,9 Sx'), '1.9 Sx');
  assert.equal(en('Coffre : +296,2 T or'), 'Chest: +296.2 T gold');
  assert.equal(ko('1,9 Sx'), '1.9 Sx');
  assert.equal(ko('Coffre : +296,2 T or'), '상자: 골드 +296.2 T');
});

test('Unités Qa Qi Sx Sp Oc No Dc et aa…zz acceptées', () => {
  for (const u of ['K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc', 'aa', 'ab', 'zz']) {
    assert.equal(en(`3,5 ${u}`), `3.5 ${u}`, u);
    assert.equal(ko(`3,5 ${u}`), `3.5 ${u}`, u);
    assert.equal(en(`Puissance +3,5 ${u}`), `Power +3.5 ${u}`, u);
    assert.equal(en(`Il manque 3,5 ${u} or`), `Missing 3.5 ${u} gold`, u);
    assert.equal(en(`Dégâts 3,5 ${u} · PV 1,2 ${u}`), `Damage 3.5 ${u} · HP 1.2 ${u}`, u);
    assert.equal(ko(`Dégâts 3,5 ${u} · PV 1,2 ${u}`), `피해 3.5 ${u} · HP 1.2 ${u}`, "ko " + u);
  }
  assert.equal(en('Acheter Dégâts : 8,5×10²²³ or'), 'Buy Damage: 8.5×10²²³ gold');
});

test('Phrases de l\'audit traduites en EN et KO', () => {
  const cas = [
    ['Coffre du jour', 'Daily chest', '오늘의 상자'],
    ['Mission du jour', 'Daily mission', '오늘의 미션'],
    ['2,3 K gemmes et 24 autres récompenses', '2.3 K gems and 24 more rewards', '젬 2.3 K 외 보상 24개'],
    ['Veillée automatique', 'Automatic vigil', '자동 철야'],
    ['Acheter +10 Coup critique : 254,1 Qa or', 'Buy +10 Critical hit: 254.1 Qa gold', '구매 +10 치명타: 골드 254.1 Qa'],
  ];
  for (const [fr, e, k] of cas) { assert.equal(en(fr), e); assert.equal(ko(fr), k); }
});

// Mots français fréquents (hors mots aussi anglais) et lettres accentuées.
const FR_WORDS = /\b(peu utile|il manque|copier|avance|ultime|il y a|ta|mon|ma|mes|et|de|du|un|en|ou|connexion|donjons?|les|des|du|une|pour|avec|sans|dans|sur|votre|vos|pas|niveaux?|gemmes?|encore|déjà|jours|toutes?|tous|chaque|cette|aux|est|ton|tes|sont|où|qui|mais|donc|ces|au|la|le)\b/;
const FR_ACCENTS = /[àâçèéêëîïôûùœÀÂÇÈÉÊËÎÏÔÛÙŒ«»]/;
// Noms propres et mots qui restent tels quels (liste blanche).
const WHITELIST = [/Français/, /Pokémon/i, /\bEn\b/];

for (const [save, w, h] of [['endgame', 1920, 1080], ['new', 1920, 1080], ['endgame', 412, 915]]) test(`Aucune phrase française visible en EN (tous les onglets, vrai jeu, ${save} ${w}x${h})`, { timeout: 900000 }, async () => {
  const app = await startApp();
  try {
    const { page, jsErrors } = await openGame(app, save, w, h);
    await page.evaluate(() => localStorage.setItem('idle-rpg.lang', 'en'));
    await page.reload();
    await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
    await page.waitForTimeout(4000);
    await closeAll(page);
    const hits = new Map();
    // v10.32 (G) : on attend que l'écran soit stable (deux lectures identiques à 500 ms d'écart) avant de juger le texte,
    // sinon une phrase en cours de traduction ou de rendu fait échouer le test au hasard.
    const lire = () => page.evaluate(() => {
        const out = [];
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = w.nextNode())) {
          const t = n.nodeValue.replace(/\s+/g, ' ').trim();
          if (!t || !/\p{L}/u.test(t)) continue;
          const p = n.parentElement;
          if (!p || ['SCRIPT', 'STYLE'].includes(p.tagName)) continue;
          const r = p.getBoundingClientRect();
          const cs = getComputedStyle(p);
          if (r.width < 1 || r.height < 1 || cs.visibility === 'hidden' || cs.display === 'none') continue;
          out.push(t);
        }
        for (const el of document.querySelectorAll('[title],[aria-label],[placeholder]')) for (const a of ['title', 'aria-label', 'placeholder']) { const t = el.getAttribute(a); if (t) out.push(t); }
        return out;
      });
    const collect = async (nom) => {
      await page.waitForTimeout(800);
      let textes = await lire();
      for (let i = 0; i < 6; i += 1) {
        await page.waitForTimeout(500);
        const suite = await lire();
        const stable = suite.length === textes.length && suite.every((t, k) => t === textes[k]);
        textes = suite;
        if (stable) break;
      }
      for (const t of textes) {
        if (WHITELIST.some((re) => re.test(t))) continue;
        if (FR_ACCENTS.test(t) || FR_WORDS.test(t)) {
          if (!hits.has(t)) hits.set(t, new Set());
          hits.get(t).add(nom);
        }
      }
    };
    await collect('main');
    for (const tab of ALL_TABS) {
      if (!(await openTab(page, tab))) continue;
      await collect(tab);
    }
    assert.equal(jsErrors.length, 0, jsErrors.join('\n'));
    const liste = [...hits].map(([t, s]) => `[${[...s].join(',')}] ${t}`);
    assert.deepEqual(liste, [], `Phrases françaises encore visibles en anglais (${liste.length}) :\n${liste.join('\n')}`);
  } finally {
    await app.close();
  }
});
