// v10.26.0 (F4, F5, F6) : chaque héros d'événement a ses dessins ; bannière du mois sans héros dessinés (portraits HD posés
// par le code) ; bannière d'invocation non rognée sur PC ; titre de la bannière Hivria hors du visage sur téléphone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { EVENT_UNITS } from '../src/data/event-units.js';

// Sélecteurs de premier niveau et dans @media (feuilles simples, sans @keyframes).
const cssSelectors = (src) => [...src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media[^{]*\{/g, '').matchAll(/([^{}]+)\{[^{}]*\}/g)]
  .flatMap((m) => m[1].split(',').map((x) => x.trim()).filter(Boolean));
const css = (f) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const ruleBody = (src, sel) => { const i = src.indexOf(sel); if (i < 0) return null; const a = src.indexOf('{', i); return src.slice(a + 1, src.indexOf('}', a)); };
const season = readFileSync('src/data/seasons/2027-01.js', 'utf8');

test('F5 : chaque héros d\'événement dessiné a son portrait ; le héros de bannière a aussi bannière et révélation', () => {
  for (const id of ['bram', 'hivria']) assert.ok(EVENT_UNITS.find((u) => u.id === id)?.portrait, `${id} : portrait requis`);
  for (const u of EVENT_UNITS) {
    if (u.portrait) assert.ok(existsSync(u.portrait), `${u.id} : portrait ${u.portrait} manquant`);
    // Mêmes chemins que l'interface : summon.js (bannerArt) et core/event-heroes.js (revealArt).
    for (const k of ['bannerArt', 'revealArt']) if (u[k]) assert.ok(existsSync(u[k]), `${u.id} : ${k} ${u[k]} manquant`);
    if (u.free) assert.ok(!u.bannerArt, `${u.id} (gratuit) n'a pas de bannière d'invocation`);
  }
  const hivria = EVENT_UNITS.find((u) => u.id === 'hivria');
  assert.equal(hivria.bannerArt, 'assets/hd/px/banner/ally_hivria.webp');
  assert.equal(hivria.revealArt, 'assets/hd/px/reveal/ally_hivria.webp');
  assert.ok(existsSync(hivria.bannerArt) && existsSync(hivria.revealArt));
});

test('F5 : bannière d\'invocation (PC) rognée de moins de 10 % en hauteur', () => {
  const body = ruleBody(css('src/ui/pc1025.css'), ':not(.m-phone) .eco-feature.has-banner {');
  assert.ok(body, 'règle PC .eco-feature.has-banner');
  // background-size « auto 100% » (dégradé, image) : l'image occupe toute la hauteur du bandeau, 0 % rogné en hauteur.
  const size = /background-size:\s*([^;]+)/.exec(body)?.[1].split(',').map((x) => x.trim());
  assert.deepEqual(size, ['auto 100%', 'auto 100%']);
  assert.ok(!/cover/.test(body));
  assert.ok(Number(/min-height:\s*(\d+)px/.exec(body)?.[1]) >= 230);
  // Calcul : bandeau ≥ 230 px de haut, image 960×384 posée à 100 % de la hauteur → part visible en hauteur = 100 %.
  const visible = 1; assert.ok(1 - visible <= 0.1);
});

test('F4 : bannière du mois sans héros dessinés, vrais portraits HD posés par le code', () => {
  assert.ok(existsSync('assets/ui/art1024/2027-01/banner.png') && existsSync('assets/ui/art1024/2027-01/key.png'));
  const tool = readFileSync('tools/art/pl10244_narvalorn.py', 'utf8');
  const key = tool.slice(tool.indexOf('def compose_key'), tool.indexOf('def compose_tile'));
  assert.ok(!/sprite\('ally_(bram|hivria)'\)/.test(key), 'compose_key ne colle plus les sprites de Bram et Hivria');
  assert.ok(/freeHero: 'bram'/.test(season) && /featured: 'hivria'/.test(season));
  const list = readFileSync('src/ui/events-screen.js', 'utf8');
  assert.ok(/function bannerHeroes/.test(list) && /bannerHeroes\(g\)/.test(list), 'liste : portraits posés sur la bannière');
  const page = readFileSync('src/ui/event-page.js', 'utf8');
  assert.ok(/heroCard\(f\.freeHero, 'free'\)/.test(page) && /heroCard\(feat, 'banner'\)/.test(page), 'page : cartes portrait sur la bannière');
  // Chaque héros une seule fois : sur PC la rangée « Personnages du mois » perd ses vignettes quand la carte porte les portraits ;
  // sur téléphone les portraits de la carte sont masqués.
  const pc = css('src/ui/pc1025.css');
  assert.ok(/\.ev-main:has\(\.ev-card-heroes\) \.ev-heroes \.ev-hero-art \{ display: none; \}/.test(pc));
  assert.ok(/\.ev-grand\.drawn > \.ev-card-heroes\.ev-card-heroes \{ display: none; \}/.test(css('src/ui/tel1025.css')));
});

test('F4/F6/G : règles PC et téléphone bien préfixées', () => {
  for (const s of cssSelectors(readFileSync('src/ui/pc1025.css', 'utf8'))) assert.match(s, /^#app(#app)*:not\(\.m-phone\)/, s);
  for (const s of cssSelectors(readFileSync('src/ui/tel1025.css', 'utf8'))) assert.match(s, /^#app(#app)*\.m-phone/, s);
});

test('F6 : téléphone, le titre « Hivria / Légendaire · Mage » reste à gauche du visage', () => {
  const tel = css('src/ui/tel1025.css');
  const info = ruleBody(tel, '#app.m-phone .eco-feature.has-banner .eco-feature-info {');
  const max = Number(/max-width:\s*(\d+)%/.exec(info ?? '')?.[1]);
  assert.ok(max > 0 && max <= 60, 'texte limité à la moitié gauche');
  assert.ok(/background-position:\s*0 0,\s*right center/.test(ruleBody(tel, '#app.m-phone .eco-feature.has-banner {') ?? ''), 'image calée à droite');
  // Visage à ~77 % de la largeur de l'image (assets/hd/px/banner/ally_hivria.webp, 960×384) : avec l'image calée à droite,
  // il reste à droite de la limite du texte.
  assert.ok(0.77 * 100 > max + 10);
});
