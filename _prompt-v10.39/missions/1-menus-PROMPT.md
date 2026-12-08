# PROMPT v10.38.1 : menus et illustrations (PC et téléphone)

## Agents et modèles
- **1 seul agent suffit : Claude Sonnet 5.5.** Le correctif est déjà écrit et vérifié (fichier `correctifs-v10.38.1-menus.diff`, ou le code complet plus bas) : il s'agit de l'appliquer, de lancer les tests et de refaire les captures de contrôle.
- Passe à **Claude Opus 5.5** seulement si le diff ne s'applique pas (par exemple si la v10.39.0 « profil » a déjà déplacé les feuilles de style) : il faudra alors recaser les règles à la main et revérifier les chevauchements en photo.
- Pas besoin d'un 2e agent : les 4 fichiers touchés ne se recoupent avec aucun autre chantier (Bram, Bastion, Événement, rétention).

## Point de départ
Dépôt `ErwannL/idleproject`, `main` @ 83171d4f (**v10.38.0**). Passe la version à **10.38.1** (`package.json`, `package-lock.json`, `src/version.js`). Écris en français, comme le reste du jeu.
Si la v10.39.0 (profil) est appliquée avant : `v10381-menus.css` reste juste avant `v1038-cadres.css` ; `tel1029-lisible.css` reste la dernière.

Méthode la plus simple : `git apply correctifs-v10.38.1-menus.diff` (dans `test-menus-v10.38.1/`), puis les étapes « Vérifications ».

## Règles
- **Aucune valeur de jeu**, aucun texte, aucune animation : seulement de la mise en page.
- Ne touche pas à `v1038-cadres.css` : toutes les retouches vont dans la nouvelle feuille `src/ui/v10381-menus.css`.
- Cibles tactiles ≥ 44 px sur téléphone ; images `pixelated`, jamais `cover` pour un personnage.

## Ce qui est corrigé (trouvé en testant 237 écrans : PC 1920 et 1366, téléphone 390 et 347)
1. 🔴 Téléphone : le ✕ rouge recouvrait le « ? » de 17 menus, « Abonnements » (Boutique), « Familiers » (Invocation), « Renaissance » (Talents). → « ? » à gauche de la plaque (comme l'écran Équipement), ✕ sur la ligne du titre dans Boutique et Invocation, titre gardé visible au-dessus des onglets des Talents (`keep-tabs.js`). Talents : le « ? » reste à droite (le compteur de fragments est à gauche).
2. 🔴 Téléphone › Plus : 2 rangées d'onglets qui se chevauchaient, 1re rangée sous la scène. → rangées de 58 px, 6 px d'écart, onglet actif de même hauteur, ✕ sous les rangées.
3. 🔴 Téléphone › barre du bas : l'onglet actif (casque, pastille « ✦ 152 ») coupé par le panneau ouvert. → `#tabs` en z-index 51 quand un panneau est ouvert (les fiches, en 52, restent devant).
4. 🟠 Téléphone › Équipement : « Puissance 1,8×10⁹³ » sous le bandeau « Le meilleur est porté ✓ ». → le mot « Puissance » est masqué à l'écran, l'épée reste devant le nombre.
5. 🔴 Téléphone ≤ 370 px (347 du joueur) › Compagnons / Familiers : 2 colonnes géantes, demi-carte sans nom. → 3 colonnes, portraits de 84 px.
6. 🟠 PC › Tour : dessin prolongé par des bandes unies (raccords). → dessin net au centre, fondu sur les bords, fond flouté du même dessin.
7. 🟠 PC › Boutique › Apparences : héros coupés en haut et en bas. → image à 100 % de la case.
8. 🟠 PC › Compétences : « ▶ Aperçu en combat » sur la tête du héros. → dessin dans sa case, étiquette en haut à droite.
9. 🟠 PC › onglets du haut : icône 30 px / nom 12 px dans des onglets très larges. → sur grand écran (≥ 1600 × 900) : icône 36 px, nom `clamp(12px, 1.05vw, 17px)`. En 1366 × 768, rien ne change (la vitrine des Apparences doit garder sa hauteur).

## Code complet

### `src/ui/v10381-menus.css` (nouvelle)
```css
/* v10.38.1 : test des menus et des illustrations (PC 1920 × 1080 et 1366 × 768, téléphone 390 × 844 et 347 × 768).
   Chargée juste avant v1038-cadres.css (v1038-cadres → v1037-tel-onglets → tel1029-lisible restent collées, tel1029 la dernière).
   Toutes les règles ont 6 × #app : elles passent devant v1038-cadres (5 × #app) quel que soit l'ordre.
   Rien d'autre que de la mise en page : aucune valeur de jeu, aucun texte. */

/* ── 1. Téléphone : le ✕ rouge ne cache plus le « ? », un onglet ou une catégorie ──
   Le ✕ est posé à une place fixe, en haut à droite du panneau (v10.38). Il recouvrait le « ? » de 17 menus
   (14 px sur 44), la catégorie « Abonnements » de la Boutique, l'onglet « Familiers » de l'Invocation et
   « Renaissance » dans les Talents. */
/* « ? » : il passe à gauche de la plaque, comme sur l'écran Équipement (maquette v10.38). Le ✕ garde le coin droit.
   Exception : les cadres qui ont déjà quelque chose à gauche du titre (Talents : compteur de fragments) gardent le « ? »
   à droite, décalé à gauche du ✕. */
#app#app#app#app#app#app.m-phone #panel #panel-body > .m-frame:not(.em) > .m-title .m-help,
#app#app#app#app#app#app.m-phone #panel #panel-body > .m-frame > .ar-scroll > .m-title .m-help { left: 8px !important; right: auto !important; }
#app#app#app#app#app#app.m-phone #panel #panel-body > .m-frame:not(.em) > .m-title:has(> :not(.m-title-in, .m-help, .m-close)) .m-help,
#app#app#app#app#app#app.m-phone #panel #panel-body > .m-frame.m-tr > .m-title .m-help { left: auto !important; right: 50px !important; }
/* Talents : compteur de fragments à gauche, « ? » à droite : la plaque se centre entre les deux. */
#app#app#app#app#app#app.m-phone #panel #panel-body > .m-frame.m-tr > .m-title { padding-left: 64px !important; padding-right: 92px !important; }
#app#app#app#app#app#app.m-phone #panel #panel-body > .m-frame.m-tr > .m-title .m-title-in { flex-shrink: 0 !important; }
/* La plaque reste centrée : la ligne du titre garde déjà 48 px libres de chaque côté (le « ? » à gauche, le ✕ à droite). */
/* Menus sans rangée d'onglets en haut (Boutique, Invocation) : le ✕ se met sur la ligne du titre, pas sur les catégories. */
#app#app#app#app#app#app.m-phone #panel:has(> #panel-subtabs.hidden) > header { top: 28px !important; }
/* Menu « Plus » (7 onglets sur 2 rangées) : le ✕ se met sous les deux rangées, sur la ligne du titre. */
#app#app#app#app#app#app.m-phone #panel:has(> #panel-subtabs.m-many:not(.hidden)) > header { top: 142px !important; }
/* Talents › Arbre avancé et Renaissance, Bastion : le titre reste visible au-dessus des onglets (voir keep-tabs.js),
   et la rangée d'onglets du Bastion (sans titre) laisse la place du ✕. */
#app#app#app#app#app#app.m-phone #panel #panel-body > .m-frame.mt-bastion > .m-modes:first-of-type { margin-top: 14px !important; }

/* ── 2. Téléphone, menu « Plus » : 2 rangées d'onglets qui se chevauchaient ──
   Les rangées faisaient 50 px pour des tuiles de 58 px (66 px pour l'onglet actif, qui montait sur l'étiquette du dessus),
   et la première rangée passait de 8 px sous la scène de combat. */
#app#app#app#app#app#app.m-phone #panel > #panel-subtabs.m-many:has(.subtab) { grid-auto-rows: 58px !important; row-gap: 6px !important; padding-top: 6px !important; align-items: stretch !important; align-content: start !important; }
#app#app#app#app#app#app.m-phone #panel > #panel-subtabs.m-many .subtab,
#app#app#app#app#app#app.m-phone #panel > #panel-subtabs.m-many .subtab.active { height: 58px !important; min-height: 58px !important; }
#app#app#app#app#app#app.m-phone #panel > #panel-subtabs.m-many .subtab.active img { width: 34px !important; height: 34px !important; margin-top: 0 !important; }

/* ── 3. Téléphone, barre du bas : l'onglet actif qui monte n'est plus coupé ──
   La tuile jaune monte de 10 px et l'icône de 26 px, mais le panneau ouvert (z-index 50) passait devant la barre (20) :
   le haut du casque et la pastille « ✦ 152 » étaient coupés net. Les fiches (z-index 52) restent devant. */
#app#app#app#app#app#app.m-phone:has(#panel:not(.hidden)) #tabs { z-index: 51 !important; }

/* ── 4. Téléphone, Équipement : la puissance n'est plus cachée par « Le meilleur est porté ✓ » ──
   « Puissance 1,8×10⁹³ » ne passait pas à la ligne et filait sous le bandeau vert. L'épée suffit à dire « puissance »
   (comme sur PC) : le mot est masqué à l'écran, le nombre garde toute la place. */
#app#app#app#app#app#app.m-phone #panel-body > .m-frame.em .em-line-pow { font-size: 0 !important; overflow: hidden; text-overflow: clip; }
#app#app#app#app#app#app.m-phone #panel-body > .m-frame.em .em-line-pow > img { width: 18px !important; height: 18px !important; margin-right: 4px; vertical-align: -3px; }
#app#app#app#app#app#app.m-phone #panel-body > .m-frame.em .em-line-pow .m-power { font-size: 17px !important; }

/* ── 5. Téléphone étroit (≤ 370 px, dont le 347 px du joueur) : Compagnons et Familiers en 3 colonnes ──
   À 347 px, la grille passait à 2 colonnes avec des portraits de 120 px : on ne voyait qu'une demi-carte, sans le nom. */
@media (max-width: 370px) {
  #app#app#app#app#app#app.m-phone .mt-comp .mt-grid3 { grid-template-columns: repeat(3, minmax(0, 1fr)) !important; gap: 6px !important; }
  #app#app#app#app#app#app.m-phone .mt-ucard .mt-art { height: 84px !important; }
  #app#app#app#app#app#app.m-phone .mt-ucard .mt-art > img.mt-hd { height: 160% !important; }
  #app#app#app#app#app#app.m-phone .mt-ucard .mt-art img:not(.mt-hd) { width: 80px !important; height: 80px !important; max-width: 80px !important; max-height: 80px !important; }
  #app#app#app#app#app#app.m-phone .mt-comp .mt-ucard .mt-name { font-size: 12px !important; letter-spacing: -.4px; }
}

/* ── 6. PC, Tour : le bandeau illustré n'a plus de raccords ──
   Le dessin (192 × 96) était prolongé par des bandes de couleur unie : les nuages et les montagnes s'arrêtaient net
   sur les côtés. Le dessin est maintenant net au centre, fondu sur les bords, sur un fond du même dessin flouté. */
#app#app#app#app#app#app:not(.m-phone) #panel .tw-art { position: relative; isolation: isolate; overflow: hidden; height: 140px !important; background: #0b1030 !important; }
#app#app#app#app#app#app:not(.m-phone) #panel .tw-art::before { content: ""; position: absolute; inset: -24px; z-index: -2;
  background: url(../../assets/ui/art98/tower.png) center 62% / cover no-repeat; filter: blur(6px) brightness(.7); }
#app#app#app#app#app#app:not(.m-phone) #panel .tw-art::after { content: ""; position: absolute; top: 0; bottom: 0; left: 50%; z-index: -1; width: 280px; transform: translateX(-50%);
  background: url(../../assets/ui/art98/tower.png) center / auto 100% no-repeat; image-rendering: pixelated;
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 18%, #000 82%, transparent); mask-image: linear-gradient(90deg, transparent, #000 18%, #000 82%, transparent); }
@media (max-height: 800px) { #app#app#app#app#app#app:not(.m-phone) #panel .tw-art { height: 110px !important; } #app#app#app#app#app#app:not(.m-phone) #panel .tw-art::after { width: 220px; } }

/* ── 7. PC, Boutique › Apparences : les héros ne sont plus coupés en haut et en bas ──
   L'image faisait 140 à 175 px dans une case de 104 à 139 px : plumet et pieds coupés de 14 à 18 px. */
#app#app#app#app#app#app:not(.m-phone) #panel .m-offer-art .shop-skin-art img.shop-skin-hd { height: 100% !important; max-height: 100% !important; width: auto !important; }

/* ── 8. PC, Compétences : « ▶ Aperçu en combat » ne cache plus la tête du héros ──
   Le dessin (180 à 225 px) dépassait de sa case (138 px) par le haut et passait sous l'étiquette (en haut à gauche).
   Le dessin tient dans sa case, l'étiquette passe en haut à droite, au-dessus des monstres. */
#app#app#app#app#app#app:not(.m-phone) #panel .m-dsk .dsk-prev canvas.sk-vignette { width: 132px !important; height: 132px !important; bottom: 0 !important; left: 20% !important; }
#app#app#app#app#app#app:not(.m-phone) #panel .m-dsk .dsk-prev .dsk-play { top: 8px !important; bottom: auto !important; left: auto !important; right: 8px !important; font-size: 12px !important; }

/* ── 9. PC : icônes et noms des onglets du haut plus grands ──
   Onglets de 140 à 490 px de large, mais icône de 30 px et nom de 12 px : l'onglet paraissait vide.
   Grands écrans seulement (≥ 1600 × 900) : en 1366 × 768, la hauteur gagnée sert aux menus (vitrine des Apparences). */
@media (min-width: 1600px) and (min-height: 900px) {
  #app#app#app#app#app#app:not(.m-phone) #panel #panel-subtabs .subtab img { width: 36px !important; height: 36px !important; }
  #app#app#app#app#app#app:not(.m-phone) #panel #panel-subtabs .subtab :is(.sub-long, .sub-short) { font-size: clamp(12px, 1.05vw, 17px) !important; line-height: 1.15 !important; }
}
```

### `index.html` : juste **avant** la ligne de `v1038-cadres.css`
(Les tests v10.37.1 et v10.38 demandent que `v1038-cadres.css` → `v1037-tel-onglets.css` → `tel1029-lisible.css` restent collées. Toutes les règles de la nouvelle feuille ont 6 × `#app` : elles passent devant `v1038-cadres.css` (5 × `#app`) malgré l'ordre.)
```html
  <link rel="stylesheet" href="src/ui/v10381-menus.css"> <!-- v10.38.1 : test des menus et illustrations (✕ et « ? », menu Plus, barre du bas, Compagnons en 347, Tour, Boutique, Compétences, onglets PC) -->
```

### `src/ui/keep-tabs.js` (fichier complet)
```js
// v10.35 : remonte la zone qui défile pour que la rangée d'onglets active (role="tablist") ne soit pas cachée sous le titre.
// v10.36 (test des menus) : sortie de ui.js. Le Bastion (carte montrée entière, téléphone) et les Talents (arbre avancé centré
// sur le prochain nœud) faisaient défiler la page après ce contrôle : le titre et les onglets Carte / Recherches / Ouvriers
// ou Talents / Arbre avancé / Renaissance passaient sous le haut de l'écran. Ils l'appellent maintenant après leur propre défilement.
export function keepTabsVisible(body) {
  if (!body?.querySelector) return;
  const row = body.querySelector('[role="tablist"]:has(> .active)') ?? body.querySelector('[role="tablist"]');
  if (!row) return;
  for (let sc = row.parentElement; sc && sc !== document.body; sc = sc.parentElement) {
    const cs = getComputedStyle(sc);
    if (!/(auto|scroll)/.test(cs.overflowY) || sc.scrollHeight <= sc.clientHeight + 4) { if (sc === body) break; continue; }
    const head = sc.querySelector(':scope > .m-title, :scope > header');
    const headH = head && /sticky|fixed/.test(getComputedStyle(head).position) ? head.getBoundingClientRect().height : 0;
    // v10.38.1 : sur téléphone, le titre du cadre (plaque, « ? », ✕ posé à côté) reste visible au-dessus des onglets
    // quand les deux tiennent dans le haut de la zone : sinon le ✕ se posait sur le dernier onglet (Talents › Renaissance).
    const title = row.closest('.m-frame')?.querySelector(':scope > .m-title');
    const lead = title && !/absolute|fixed|sticky/.test(getComputedStyle(title).position) && (title.compareDocumentPosition(row) & 4)
      && row.getBoundingClientRect().bottom - title.getBoundingClientRect().top < sc.clientHeight * 0.6 ? title : row;
    const gap = lead.getBoundingClientRect().top - (sc.getBoundingClientRect().top + headH + 4);
    if (gap < 0) sc.scrollTop = Math.max(0, sc.scrollTop + gap);
    break;
  }
}
```

### `tests/v10381-menus.test.js` (nouveau)
```js
// v10.38.1 : test des menus et des illustrations (✕ et « ? », menu Plus, barre du bas, Compagnons en 347, Tour, Boutique, Compétences, onglets PC).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const css = read('src/ui/v10381-menus.css');
const html = read('index.html');

test('v10381-menus.css est chargée juste avant v1038-cadres.css, et tel1029-lisible.css reste la dernière', () => {
  const links = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
  const i = links.indexOf('src/ui/v10381-menus.css');
  assert.ok(i > 0, 'feuille chargée');
  assert.equal(links[i + 1], 'src/ui/v1038-cadres.css');
  assert.equal(links.at(-1), 'src/ui/tel1029-lisible.css');
  // 6 × #app partout : passe devant v1038-cadres (5 × #app) malgré l'ordre
  for (const sel of css.replace(/\/\*[\s\S]*?\*\//g, '').match(/[^{}@]+(?=\{)/g).filter((s) => s.includes('#app'))) assert.match(sel.trim(), /^#app#app#app#app#app#app[.:]/, sel.trim());
});

test('aucune animation, aucune valeur de jeu : seulement de la mise en page', () => {
  assert.doesNotMatch(css, /@keyframes|animation\s*:/);
  assert.doesNotMatch(css, /content:\s*"[^"]+"/, 'aucun texte ajouté en CSS');
});

test('téléphone : le « ? » quitte le coin du ✕, la Boutique et l\'Invocation posent le ✕ sur la ligne du titre', () => {
  assert.match(css, /\.m-frame:not\(\.em\) > \.m-title \.m-help,[\s\S]*?left: 8px !important/);
  assert.match(css, /\.m-frame\.m-tr > \.m-title \.m-help \{ left: auto !important; right: 50px !important; \}/);
  assert.match(css, /#panel:has\(> #panel-subtabs\.hidden\) > header \{ top: 28px !important; \}/);
});

test('téléphone : menu Plus en 2 rangées de 58 px, sans onglet actif plus haut que les autres', () => {
  assert.match(css, /#panel-subtabs\.m-many:has\(\.subtab\) \{ grid-auto-rows: 58px !important;/);
  assert.match(css, /#panel-subtabs\.m-many \.subtab\.active \{ height: 58px !important;/);
});

test('téléphone : la barre du bas passe devant le panneau ouvert, mais pas devant les fiches (z-index 52)', () => {
  const z = Number(css.match(/:has\(#panel:not\(\.hidden\)\) #tabs \{ z-index: (\d+) !important; \}/)?.[1]);
  assert.ok(z > 50 && z < 52, `z-index ${z}`);
});

test('téléphone ≤ 370 px : Compagnons et Familiers en 3 colonnes', () => {
  assert.match(css, /@media \(max-width: 370px\) \{[\s\S]*?\.mt-comp \.mt-grid3 \{ grid-template-columns: repeat\(3, minmax\(0, 1fr\)\) !important;/);
});

test('PC : Tour sans raccords, héros de la Boutique entiers, étiquette des Compétences en haut à droite', () => {
  assert.match(css, /\.tw-art::after \{[\s\S]*?mask-image: linear-gradient\(90deg, transparent/);
  assert.match(css, /tower\.png\) center 62% \/ cover/);
  assert.match(css, /img\.shop-skin-hd \{ height: 100% !important; max-height: 100% !important;/);
  assert.match(css, /\.dsk-play \{ top: 8px !important; bottom: auto !important; left: auto !important; right: 8px !important;/);
});

test('keep-tabs.js garde le titre du cadre visible au-dessus de la rangée d\'onglets quand les deux tiennent', () => {
  const js = read('src/ui/keep-tabs.js');
  assert.match(js, /querySelector\(':scope > \.m-title'\)/);
  assert.match(js, /const gap = lead\.getBoundingClientRect\(\)\.top/);
});
```

## Vérifications (à faire, dans cet ordre)
1. `npm test` : tout passe. Ici, la suite complète a dépassé 10 min (des tests appellent ascendrya.com, bloqué dans mon environnement) : j'ai lancé les 66 fichiers de tests liés aux menus et aux feuilles de style, **tout passe** (dont les 8 nouveaux).
2. Captures : `node tools/capture-1038-menus.mjs --sizes 390x844,347x768,1366x768,1920x1080 --tabs upgrades,skills,tree,forge,companions,camp,shop,summon,dungeons,arena,tower,daybook,stats` et regarde : aucun « ? » ni onglet sous le ✕, menu Plus en 2 rangées propres, casque de l'onglet Héros entier, 3 colonnes de compagnons en 347, Tour sans raccords, héros de la Boutique entiers.
3. Contrôle automatique conseillé (téléphone 390 et 347, chaque menu et chaque sous-onglet) : le rectangle de `#panel-close` ne recoupe aucun bouton ni `.m-title-in`, et le `b` de la plaque n'est pas coupé (`scrollWidth ≤ clientWidth`). Résultat attendu : 0 sur 110 vues (seul l'onglet « Sets » de l'Équipement touche le coin du ✕ sur 5 × 11 px : c'est voulu par la maquette).
4. 0 erreur dans la console.

## Pas dans ce prompt (traité ailleurs)
Bram (contour et cadrage), lisibilité de la carte du Bastion, grand événement, rétention.
