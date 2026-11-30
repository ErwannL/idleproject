// v10.24.3 : avant-première de décembre et calendrier de test.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PREVIEW_ID, festAt, festMonth, festSheet, previewOpen } from '../src/data/fest.js';
import { currentFest } from '../src/core/fest.js';
import { currentEvent } from '../src/core/ancients.js';
import { featuredUnit } from '../src/core/gacha.js';
import { applyLive, liveNow, resetLive, setLiveClientVersion, setTestShift } from '../src/core/live.js';
import { sanitizeCheats } from '../src/core/cheats.js';

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
const DAY = 86400000;

test('avant-première : du 30/11 au 13/12, la page de janvier remplace l\'Expédition des Anciens', () => {
  resetLive();
  assert.equal(previewOpen(at(2026, 11, 29)), false);
  assert.equal(previewOpen(at(2026, 11, 30, 0)), true);
  assert.equal(previewOpen(at(2026, 12, 13, 23)), true);
  assert.equal(previewOpen(at(2026, 12, 14, 0)), false, 'le Festival prend la suite');
  const f = currentFest(at(2026, 12, 1));
  const jan = festMonth(0).grand;
  assert.equal(f.kind, 'grand');
  assert.equal(f.sheet, PREVIEW_ID);
  assert.notEqual(f.id, jan.id, 'progression à part : janvier repart de zéro');
  assert.equal(f.title, jan.title);
  assert.equal(f.featured, jan.featured);
  assert.equal(f.boss, jan.boss);
  assert.equal(f.phase, 'play');
  assert.equal(f.day, 2);
  assert.equal(festSheet(PREVIEW_ID).end, at(2026, 12, 14, 0));
  assert.equal(currentEvent(at(2026, 12, 1)), null, 'plus d\'Expédition des Anciens');
  assert.ok(currentEvent(at(2026, 11, 29)), 'avant : l\'ancien cycle');
  assert.equal(featuredUnit('limited', at(2026, 12, 1)).id, jan.featured, 'vedette : le héros de janvier');
  assert.equal(festAt(at(2026, 12, 15)).sheet, 'aurora_fest');
});

test('avant-première : le serveur a encore l\'Expédition programmée → le jeu montre quand même l\'avant-première', () => {
  resetLive();
  setLiveClientVersion('9.3.0');
  const t = at(2026, 12, 2);
  const content = { schema: 1, validFor: 6 * 3600000, goals: null, banners: [], offers: [], announcements: [], flags: {},
    events: [{ id: 9, type: 'ancients', title: 'Expédition des Anciens n° 2', start: at(2026, 11, 30, 0), end: at(2026, 12, 14, 0), minClient: '9.3.0', params: {} }] };
  applyLive(content, t, { local: t });
  assert.equal(currentEvent(t), null);
  assert.equal(currentFest(t).sheet, PREVIEW_ID);
  resetLive();
});

test('calendrier de test : décale l\'heure des événements, gardé dans la sauvegarde de la version dev seulement', () => {
  resetLive();
  const now = at(2026, 12, 1);
  setTestShift(45 * DAY);
  assert.equal(liveNow(now), now + 45 * DAY);
  resetLive();
  assert.equal(liveNow(now), now, 'remis à zéro');
  assert.equal(sanitizeCheats({ dayShift: 10 * DAY }).dayShift, undefined, 'version publique : ignoré');
});
