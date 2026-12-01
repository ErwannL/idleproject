// v10.25.0 partie B : Événement (prompts/PROMPT-v10.25.0.md § B). Toutes les entrées mènent à la nouvelle page, plus de
// « Enchaîner » sur PC, message de mise à jour au démarrage (bureau), calendrier des 4 semaines, ✕ qui ferme + « ‹ Événements ».
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { eventsMonth } from '../src/ui/events-screen.js';
import { weeksHtml } from '../src/ui/event-page.js';

const read = (f) => readFileSync(f, 'utf8');
const at = (y, m, d) => new Date(y, m - 1, d, 12).getTime();

test('B1 : pas de « Enchaîner » sur la page Événement PC (page, ancienne page, fête, Festival)', () => {
  const page = read('src/ui/event-page.js');
  assert.doesNotMatch(page, /Enchaîner/);
  // panels/event.js : sur PC, l'ancienne page grand() renvoie à la nouvelle ; la carte n'a que « Combattre » (doré).
  const ev = read('src/ui/panels/event.js');
  assert.match(ev, /openEventPage\(ui, \{ direct: true \}\)/);
  assert.match(ev, /pc \? mBtnGold\('Combattre'/);
  // fest-hub / aurora-hub : « Enchaîner » seulement quand l'écran n'est pas PC.
  // v10.27.0 (B3) : la fête n'a plus « Enchaîner » nulle part (vrai combat à l'écran ; Combat rapide à 3 étoiles seulement).
  assert.doesNotMatch(read('src/ui/fest-hub.js'), /<span>Enchaîner<\/span>/);
  assert.match(read('src/ui/aurora-hub.js'), /pcScreen\(\) \? 'Combattre ›'[^\n]*'Enchaîner ›'/);
  // L'onglet Événement ouvre la page du grand événement ; `eventDoors` garde l'ancienne entrée (tools/lib-1013.mjs).
  const ui = read('src/ui/ui.js');
  assert.match(ui, /tab === 'event' && !view\?\.eventDoors[^\n]*kind === 'grand'/);
  assert.match(read('tools/lib-1013.mjs'), /eventDoors: true/);
});

test('B2 : au démarrage, « Mise à jour disponible : X » avec « Installer », sans planter hors ligne', () => {
  const m = read('desktop/main.cjs');
  assert.match(m, /Mise à jour disponible : \$\{version\}/);
  assert.match(m, /buttons: \['Installer'/);
  assert.match(m, /startupUpdateCheck\(\)\.catch\(\(\) => \{\}\)/);
  assert.match(m, /try \{ release = await latestRelease\(\); \} catch \{ return; \}/);
  assert.match(m, /dialog/);
});

test('B3 : calendrier des 4 semaines (vraies dates, World Boss du mois, semaine en cours en surbrillance)', () => {
  const mo = eventsMonth(at(2027, 1, 9));
  const g = mo.grand;
  const html = weeksHtml(g, mo.light, at(2027, 1, 9));
  assert.equal((html.match(/class="ev-wk /g) ?? []).length, 4);
  assert.equal((html.match(/ev-wk on/g) ?? []).length, 1);
  assert.match(html, /ev-wk on grand"[^>]*aria-current="true"><span class="ev-wk-h"><b>Semaine 2<\/b>/);
  assert.match(html, /Semaine 1<\/b><small class="num">01\/01 → 07\/01/);
  assert.equal((html.match(/World Boss/g) ?? []).length, 2); // semaines 1 et 2 : grand événement
  assert.equal((html.match(/Événement secondaire/g) ?? []).length, 2);
  assert.match(html, /Cette semaine/);
  assert.equal(weeksHtml(null, null), '');
});

test('B3/B4 : page PC seulement (calendrier, « ‹ Événements »), feuille PC sous #app:not(.m-phone)', () => {
  const page = read('src/ui/event-page.js');
  assert.match(page, /pc \? weeksHtml\(/);
  assert.match(page, /const back = pc \? '<button type="button" class="ev-back" data-action="events-open" data-value="now">‹ Événements<\/button>'/);
  assert.match(read('src/ui/events-screen.js'), /pc: !root\.classList\?\.contains\('m-phone'\)/);
  const css = read('src/ui/pc1025-event.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media[^{]*\{/g, '');
  const sels = css.split('}').map((r) => r.split('{')[0].trim()).filter(Boolean).flatMap((x) => x.split(',').map((y) => y.trim()));
  assert.ok(sels.length > 15);
  for (const s of sels) assert.match(s, /^#app(#app)*:not\(\.m-phone\)/, s);
  // tailles de police ≥ 12 px sur PC
  for (const [, px] of read('src/ui/pc1025-event.css').matchAll(/font-size:\s*(\d+)px/g)) assert.ok(Number(px) >= 12, px);
});

test('B4 : sur PC la croix ferme l\'écran ; le téléphone garde le retour à la liste', async () => {
  const { closeEventsScreen } = await import('../src/ui/events-screen.js');
  const pc = { root: { classList: { contains: () => false }, querySelector: () => null }, events: { view: 'page', direct: false } };
  closeEventsScreen(pc);
  assert.equal(pc.events, null);
  const tel = { root: { classList: { contains: (c) => c === 'm-phone' }, querySelector: () => null }, events: { view: 'page', direct: false } };
  closeEventsScreen(tel);
  assert.equal(tel.events?.view, 'list');
});

// v10.25.0 : sur PC, « Combattre » du Festival des Aurores joue une seule étape (auroraChain, opts.max).
test('Festival des Aurores : auroraChain respecte opts.max', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../src/core/aurora-fest.js', import.meta.url), 'utf8');
  assert.match(src, /opts\.max \?\? Infinity/);
  const ui = (await import('node:fs')).readFileSync(new URL('../src/ui/ui.js', import.meta.url), 'utf8');
  assert.match(ui, /a\.auroraChain\(this\.root\?\.classList\?\.contains\('m-phone'\) \? undefined : 1\)/);
});
