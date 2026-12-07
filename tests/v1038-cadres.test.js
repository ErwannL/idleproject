// v10.38.0 : nouveaux cadres de menus (style « Autocollant »). Habillage seulement : la feuille v1038-cadres.css.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const css = readFileSync('src/ui/v1038-cadres.css', 'utf8');
const html = readFileSync('index.html', 'utf8');
const links = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
const noComments = css.replace(/\/\*[^]*?\*\//g, '');
const rules = [...noComments.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));

test('v10.38 : la feuille existe et est chargée juste avant v1037-tel-onglets.css (tel1029 reste la dernière)', () => {
  assert.ok(existsSync('src/ui/v1038-cadres.css'));
  assert.equal(links.at(-1), 'src/ui/tel1029-lisible.css');
  assert.equal(links.at(-2), 'src/ui/v1037-tel-onglets.css');
  assert.equal(links.at(-3), 'src/ui/v1038-cadres.css');
});

test('v10.38 : aucune animation (le jeu redessine les fiches chaque seconde) ; seul l\'appui bouge', () => {
  assert.doesNotMatch(noComments, /animation\s*:/);
  assert.doesNotMatch(noComments, /animation-[a-z]+\s*:/);
  assert.doesNotMatch(noComments, /@keyframes/);
  for (const r of rules) if (/translateY\(3px\)/.test(r.body)) assert.match(r.sel, /:active/, `translateY hors appui : ${r.sel}`);
});

test('v10.38 : les onglets du haut gardent la taille de texte, l\'espacement et la largeur de v1037-tel-onglets.css', () => {
  for (const r of rules.filter((x) => /m-phone/.test(x.sel) && /#panel-subtabs/.test(x.sel.replace(/:has\([^)]*\)/g, '')))) {
    assert.doesNotMatch(r.body, /(^|[;\s])(font-size|letter-spacing|flex|padding-left|padding-right)\s*:/, `règle qui touche la taille des onglets : ${r.sel}`);
    assert.doesNotMatch(r.body, /(^|[;\s])font\s*:/, `raccourci font sur les onglets : ${r.sel}`);
  }
});

test('v10.38 : le ✕ quitte la rangée d\'onglets (posé sur le coin du panneau), les onglets prennent toute la largeur', () => {
  assert.match(css, /#panel:has\(> #panel-subtabs \.subtab\) > header \{ position: absolute !important;/);
  assert.match(css, /#panel:has\(> #panel-subtabs \.subtab\) \{ grid-template-columns: minmax\(0, 1fr\) !important; \}/);
  assert.match(css, /#panel > #panel-subtabs:has\(\.subtab\) \{ grid-column: 1 \/ -1 !important; width: 100% !important;/);
});

test('v10.38 : fiche objet : seule la zone des stats défile, le bouton principal est dans le bloc « atelier » fixe', () => {
  assert.match(css, /#eq-sheet:has\(\.em-sheet-scroll\) > \.m-sheet-body \{ display: flex !important; flex-direction: column !important; overflow: hidden !important;/);
  assert.match(css, /#eq-sheet \.em-sheet-scroll \{ flex: 1 1 auto !important;[^}]*overflow-y: auto !important;/);
  assert.match(css, /#eq-sheet \.em-dock \{ flex: none !important; \}/);
  assert.match(css, /#eq-sheet \.em-panel > \.m-btn-gold \{ position: relative !important; bottom: auto !important;/);
  // Le bouton est rendu dans .em-panel, lui-même dans .em-dock, en dehors de .em-sheet-scroll (première classe stable, v10.37.1).
  const src = readFileSync('src/ui/panels/equip-phone.js', 'utf8');
  assert.match(src, /class="em-sheet-scroll"/);
  assert.match(src, /class="em-dock"/);
});

test('v10.38 : illustrations nettes et entières ; l\'icône active déborde sans être coupée', () => {
  assert.match(css, /image-rendering: pixelated/);
  assert.doesNotMatch(noComments, /object-fit:\s*cover/);
  assert.match(css, /\.m-tile > img\.m-tile-img \{[^}]*object-fit: contain !important;[^}]*image-rendering: pixelated;/);
  assert.match(css, /#panel-subtabs \.subtab img \{[^}]*object-fit: contain !important;[^}]*image-rendering: pixelated;/);
  assert.match(css, /:is\(\.em-mini, \.em-who\) :is\(img, canvas\) \{ object-fit: contain !important; image-rendering: pixelated; \}/);
  assert.match(css, /#panel-subtabs \.subtab\.active \{ overflow: visible !important;/);
  assert.match(css, /#tabs > button\.active \{ overflow: visible !important;/);
  assert.match(css, /#tabs \{ overflow: visible !important;/);
});

test('v10.38 : polices en local (le jeu marche hors ligne) et coûts « requis / tu as »', () => {
  assert.match(css, /url\("\.\.\/\.\.\/assets\/fonts\/lilita-one-latin-400-normal\.woff2"\)/);
  assert.ok(existsSync('assets/fonts/lilita-one-latin-400-normal.woff2'));
  assert.ok(existsSync('assets/fonts/LilitaOne-OFL.txt'));
  const kit = readFileSync('src/ui/mobile-kit.js', 'utf8');
  assert.match(kit, /<span class="m-cost-have">\$\{e\(txt\(have\)\)\}<\/span><i class="m-cost-sep">\/<\/i><span class="m-cost-need">/);
});
