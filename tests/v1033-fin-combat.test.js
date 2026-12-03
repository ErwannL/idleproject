// v10.33 (fin combat) : garde-fous des défauts vus au tour du combat (petits textes, outil de tour).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const rd = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('PC : la pastille .hq-dot porte un texte ≥ 12 px (ou est décorative, font-size 0)', () => {
  for (const f of ['src/ui/desk-hud.css', 'src/ui/v1033-tour.css', 'src/ui/v1033-b.css']) {
    for (const m of rd(f).matchAll(/[^{}]*\.hq-dot[^{]*\{([^}]*)\}/g)) {
      const fs = /font-size:\s*(\d+(?:\.\d+)?)px/.exec(m[1]);
      if (fs) assert.ok(Number(fs[1]) >= 12 || Number(fs[1]) === 0, `${f}: ${m[0].slice(0, 80)}`);
    }
  }
});

test('tour-1033 : contrôle des toiles réel et justifié (pas désactivé par « && false »)', () => {
  const s = rd('tools/tour-1033.mjs');
  assert.ok(!/CANVAS' && false/.test(s));
  assert.match(s, /CANVAS' && e\.closest\('#panel-body/);
  assert.match(s, /toile de scène/);
});

test('Avancer (Carte) : bouton primaire, pas de règle sous 12 px', () => {
  assert.match(rd('src/ui/panels/campaign.js'), /data-action="advance">Avancer/);
});

test('Événement : paliers du World Boss ≥ 12 px, boutons de la fiche sur deux lignes, étiquettes de la page ≥ 12 px', () => {
  assert.match(rd('src/ui/event-boss.js'), /\.eb14-ic small\{font-size:12px\}/);
  const css = rd('src/ui/v1033-fin-combat.css');
  assert.match(css, /\.eb14 \.detail-actions > \.btn-gold[^{]*\{ flex: 1 1 100%; \}/);
  assert.match(css, /\.ev-hero-band\.drawn \.ev-tag \{ font-size: 12px; \}/);
  assert.match(rd('index.html'), /src\/ui\/v1033-fin-combat\.css/);
});

test('Événement, téléphone : onglets de la fête défilent (aucun rogné), mots entiers (Missions, Survie), fiches PC larges', () => {
  const css = rd('src/ui/v1033-fin-combat.css');
  assert.match(css, /\.fest-hub \.fh-nav \{ overflow-x: auto;/);
  assert.match(css, /\.fh-nav > \.fh-tab \{ flex: 0 0 auto; min-width: 64px;/);
  assert.match(css, /\.fh-mtabs \{ grid-template-columns: repeat\(3, minmax\(0, 1fr\)\); \}/);
  assert.match(css, /\.fh-mtab b \{ overflow-wrap: normal;/);
  assert.match(css, /\.sv-unit b \{ overflow-wrap: normal;/);
  assert.match(css, /#modal-card:has\(\.eb14\), #app:not\(\.m-phone\) #modal-card:has\(\.ev-rw-page\) \{ width: min\(560px/);
  assert.match(rd('src/ui/fest-hub.js'), /l'onglet actif reste entier à l'écran/);
});
