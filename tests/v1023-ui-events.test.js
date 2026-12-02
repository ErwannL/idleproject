// v10.23 lot E : écran Événements et page du grand événement (ui/events-screen.js, ui/event-page.js, ui/events1023.css).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { eventsMonth } from '../src/ui/events-screen.js';
import { EXACT_1023_EVENTS as EN, patterns1023Events as enP } from '../src/i18n/en-1023-events.js';
import { EXACT_1023_EVENTS as KO, patterns1023Events as koP } from '../src/i18n/ko-1023-events.js';

test('events1023.css : chaque règle est sous #app.m-phone ou #app:not(.m-phone), et la feuille est chargée', () => {
  const css = readFileSync('src/ui/events1023.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const sels = css.split('}').map((r) => r.split('{')[0].trim()).filter((s) => s && !s.startsWith('@'));
  assert.ok(sels.length > 40);
  for (const s of sels) for (const one of s.split(',')) assert.match(one.trim(), /^(body:has\()?#app(\.m-phone|:not\(\.m-phone\))\s/, one);
  assert.ok(readFileSync('index.html', 'utf8').includes('src/ui/events1023.css'));
});

test('eventsMonth suit le cycle : grand (1-14), secondaire (15-28), échange (29-fin), Festival en décembre', () => {
  const at = (y, m, d) => new Date(y, m - 1, d, 12).getTime();
  assert.equal(eventsMonth(at(2026, 12, 20))?.cycle.phase, 'aurora');
  const jan = eventsMonth(at(2027, 1, 5));
  assert.equal(jan.cycle.phase, 'grand');
  assert.equal(jan.grand.sheet, '2027-01-g');
  assert.equal(jan.light.sheet, '2027-01-l');
  assert.equal(jan.grand.freeHero, 'bram');
  assert.equal(jan.grand.featured, 'hivria');
  const mid = eventsMonth(at(2027, 1, 15));
  assert.equal(mid.cycle.phase, 'secondary');
  assert.equal(mid.grand.sheet, '2027-01-g');
  assert.equal(eventsMonth(at(2027, 1, 30)).cycle.phase, 'exchange');
  assert.equal(eventsMonth(at(2026, 11, 1)), null);
});

test('textes du lot E traduits en anglais et en coréen (mêmes clés, motifs)', () => {
  assert.deepEqual(Object.keys(EN).sort(), Object.keys(KO).sort());
  const all = ['src/ui/fest-hub.js', 'src/ui/events-screen.js', 'src/ui/event-page.js'].map((f) => readFileSync(f, 'utf8')).join('\n');
  const GONE = ["Étapes 10, 20 et 30 de l'Expédition, puis la boutique. Rien à payer."]; // blocs Bram retirés de l'accueil en 10.32.0 C
  for (const k of Object.keys(EN).filter((x) => x.length > 40 && !GONE.includes(x))) assert.ok(all.includes(k) || all.includes(k.replace(/'/g, "\\'")), k);
  for (const P of [enP(), koP()]) {
    const tr = (s) => { for (const [re, fn] of P) { const m = re.exec(s); if (m) return fn(m); } return null; };
    assert.ok(tr('🔒 Débute dans 3 j 4 h'));
    assert.ok(tr('⏳ Fin : 13 j 12 h'));
    assert.ok(tr('janvier 2027'));
    assert.ok(tr('Obtenir Bram (gratuit) · 1/4'));
    assert.ok(tr('ce qui reste à la fin du mois devient des éclats (5 par pièce). Tu ne perds rien.'));
  }
});

test('page du grand événement : 4 tuiles, 3 boutons, un seul bouton doré, actions des autres lots par leur nom', () => {
  const src = readFileSync('src/ui/event-page.js', 'utf8');
  for (const a of ['fest-boss14', 'fest-survival', 'fest-exp-side', 'fest-hub-open', 'fest-go', 'event-page-rewards', 'open-tab']) assert.ok(src.includes(`data-action="${a}"`), a);
  assert.equal((src.match(/m-btn-gold|btn-gold/g) ?? []).length, 1);
  const ui = readFileSync('src/ui/ui.js', 'utf8');
  for (const a of ['events-open', 'event-page-open', 'events-close', 'event-page-rewards']) assert.ok(ui.includes(`case '${a}'`), a);
});
