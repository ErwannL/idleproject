// v10.33.0 (B.1 à B.5) : un seul message à la fois autour du combat.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const ctx2d = new Proxy({}, { get: (t, k) => (k === 'getImageData' || k === 'createImageData' ? (x, y, w = 1, h = 1) => ({ data: new Uint8ClampedArray(Math.max(1, (w | 0) * (h | 0)) * 4), width: w, height: h }) : k === 'measureText' ? () => ({ width: 1 }) : k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx2d, toDataURL: () => 'data:' }) };
const { loudDot } = await import('../src/ui/hud-quests.js');
const { newsShown, NEWS_TTL_MS, INFO_CARDS, otherCardOpen } = await import('../src/ui/news-line.js');
const text = (p) => readFileSync(p, 'utf8');

test('B.2 : une seule pastille rouge chiffrée parmi les 7 icônes (la « chaude », sinon la première prête)', () => {
  const items = [{ id: 'market', badge: 3 }, { id: 'rift', badge: 1 }, { id: 'wheel', badge: 1, ready: true }, { id: 'arena', badge: 1 }, { id: 'bastion', badge: 2, ready: true }, { id: 'chest', badge: 0 }];
  assert.equal(loudDot(items).id, 'wheel', 'première icône prête');
  items[3].hot = true;
  assert.equal(loudDot(items).id, 'arena', 'l\'icône chaude passe avant');
  assert.equal(loudDot([{ id: 'a', badge: 0 }]), null, 'aucun badge : aucune pastille');
  assert.equal(loudDot([{ id: 'a', badge: 0 }, { id: 'b', badge: 4 }]).id, 'b');
});

test('B.2 : le HUD ne rend qu\'un badge numéroté, les autres sont des points discrets (.quiet)', () => {
  const src = text('src/ui/hud-quests.js');
  assert.match(src, /x === loud \? `<b class="hq-dot">/);
  assert.match(src, /class="hq-dot quiet"/);
  const css = text('src/ui/v1033-b.css');
  assert.match(css, /#hq-events \.hq-dot\.quiet \{[^}]*width: 9px; height: 9px/);
});

test('B.3 : « Nouvel onglet » disparaît dès que l\'onglet est ouvert ; tout message s\'efface seul', () => {
  const entry = { tab: 'tree', at: 1000 };
  assert.equal(newsShown(entry, { now: 1500 }), true);
  assert.equal(newsShown(entry, { now: 1500, openedTab: 'forge' }), true, 'un autre onglet ne l\'efface pas');
  assert.equal(newsShown(entry, { now: 1500, openedTab: 'tree' }), false, 'onglet ouvert : le message part');
  assert.equal(newsShown({ tab: null, at: 0 }, { now: NEWS_TTL_MS - 1 }), true);
  assert.equal(newsShown({ tab: null, at: 0 }, { now: NEWS_TTL_MS }), false);
  assert.equal(newsShown(null, { now: 0 }), false);
  const ui = text('src/ui/ui.js');
  assert.match(ui, /this\.news\(`Nouvel onglet : \$\{navPath\(tab\)\}`, '#7fe0a0', 1, tab\)/);
  assert.match(ui, /this\.newTabs\.delete\(tab\);\n\s+this\.clearNewsLine\(tab\)/);
  // une seule ligne : le message du fil passe devant la ligne d'environnement (PC ; sur téléphone le fil est masqué)
  assert.match(text('src/ui/v1033-b.css'), /#app:not\(\.m-phone\) #combat-console:has\(#news:not\(\.empty\)\) #env-chip \{ display: none !important; \}/);
});

test('B.1 : une rencontre de route attend toute autre carte d\'info ; PC fusionné, téléphone en bandeau', () => {
  const live = [];
  const doc = { querySelectorAll: (sel) => (sel === INFO_CARDS ? live : []) };
  assert.equal(otherCardOpen(doc), false);
  live.push({ id: 'beh' });
  assert.equal(otherCardOpen(doc), true);
  assert.equal(otherCardOpen(doc, live[0]), false);
  const ui = text('src/ui/ui.js');
  assert.match(ui, /if \(otherCardOpen\(document\) || this\.announcer\?\.current\?\.kind === 'moment'\) return;/);
  assert.match(text('src/ui/tutorial.js'), /\.howto-card, \.learn-card, \.road-bubble'\)\) return null;/);
  const css = text('src/ui/v1033-b.css');
  assert.match(css, /#app\.m-phone \.road-bubble \{ left: 6px !important; right: 6px !important; top: var\(--under-h/);
  assert.match(css, /#app:not\(\.m-phone\) \.road-bubble \{ left: 12px !important;[^}]*top: calc\(8px \+ var\(--zone-h/);
  assert.match(css, /body:has\(\.road-bubble, \.beh-card, \.res-bubble, \.learn-card, \.howto-card, #tuto-layer \.tuto-bubble\) #hq-path \{ display: none/);
  assert.match(css, /#zone-card::before \{ border-radius: 14px 14px 0 0; border-bottom-width: 0/); // un seul cadre : zone + chemin
});

test('B.4 : le conseil du gros bouton tient sur 2 lignes sans « … » (sinon mot court + texte entier en infobulle)', () => {
  const css = text('src/ui/v1033-b.css');
  assert.match(css, /not\(\.m-phone\) #combat-console #next-action #next-action-text \{[^}]*-webkit-line-clamp: 2;[^}]*text-overflow: clip/);
  assert.match(css, /\.m-phone #combat-console #next-action #next-action-text \{[^}]*-webkit-line-clamp: 2;[^}]*text-overflow: clip/);
  const ui = text('src/ui/ui.js');
  assert.match(ui, /fitSeal\(btn, n\) \{/);
  assert.match(ui, /btn\.title = n\.text; btn\.setAttribute\('aria-label', n\.text\)/);
});

test('B.5 : la bulle « Nouveau : … » + OK se pose au-dessus de la console du bas, à gauche (téléphone)', () => {
  const src = text('src/ui/tutorial.js');
  assert.match(src, /placeAboveConsole\(bubble, step, panelOpen, Z, innerHeight\);/);
  assert.match(src, /bubble\.style\.left = '8px';/);
  assert.match(src, /document\.getElementById\('combat-console'\)/);
  assert.match(text('index.html'), /v1033-b\.css/);
});

test('B.1 : un « Moment fort » attend toute carte d\'info (rencontre de route, comportement, bulle) au lieu de se poser par-dessus', async () => {
  const { AnnounceQueue } = await import('../src/ui/announce-queue.js');
  const q = new AnnounceQueue();
  q.push({ kind: 'moment', title: 'Monde 12 terminé !' });
  assert.equal(q.tick(1000, { cardOpen: true }).start, null);
  assert.equal(q.tick(2000, { cardOpen: true }).start, null);
  assert.equal(q.tick(3000, { cardOpen: false }).start?.kind, 'moment');
  const ui = text('src/ui/ui.js');
  assert.match(ui, /\.tour, \.road-bubble, \.beh-card, #tuto-layer \.tuto-bubble'\)\); \/\/ v10\.33 \(B\.6, B\.1\)/);
});

test('B.1 : ni la rencontre de route ni la carte de comportement ne se posent pendant un « Moment fort »', () => {
  const ui = text('src/ui/ui.js');
  assert.equal((ui.match(/otherCardOpen\(document\) \|\| this\.announcer\?\.current\?\.kind === 'moment'/g) ?? []).length, 2);
});
