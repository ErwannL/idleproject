import { existsSync } from 'node:fs';
// v10.25.0 (partie C 1-4, 5 (prix), 7 ; partie E Classement / Guilde) : pages PC remplies, Donjons sans « Essences » de forge.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const ctx2d = new Proxy({}, {
  get: (t, k) => (k === 'getImageData' || k === 'createImageData'
    ? (x, y, w = 1, h = 1) => ({ data: new Uint8ClampedArray(Math.max(1, (w | 0) * (h | 0)) * 4), width: w, height: h })
    : k === 'measureText' ? () => ({ width: 1 }) : k in t ? t[k] : () => {}),
  set: (t, k, v) => { t[k] = v; return true; },
});
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx2d, toDataURL: () => 'data:' }) };
const { DUNGEON_GAIN } = await import('../src/core/dungeon-plus.js');
const { RANK_PREVIEW, rankPreview } = await import('../src/ui/panels/rank-preview.js');
const { wornCompare } = await import('../src/ui/panels/equip-desk.js');
// Sélecteurs des règles (commentaires retirés ; @media / @container ouverts).
const cssSelectors = (css) => [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}@;]+)\{[^{}]*\}/g)].flatMap((m) => m[1].split(/,(?![^(]*\))/).map((x) => x.trim())).filter(Boolean);

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('C7 : Glacier éternel donne des « Essences de maîtrise », plus les « Essences » supprimées en 9.1.3', () => {
  assert.equal(DUNGEON_GAIN.glacier.key, 'mastery');
  assert.equal(DUNGEON_GAIN.glacier.label, 'Essences de maîtrise');
  for (const g of Object.values(DUNGEON_GAIN)) assert.notEqual(g.label, 'Essences');
});

test('C3 / E : aperçu Classement et Guilde (podium en portraits HD depuis la 10.28.0, récompenses dites exemples)', () => {
  for (const kind of ['ranking', 'guild']) {
    const html = rankPreview(kind);
    assert.equal((html.match(/class="rp-place/g) ?? []).length, 3);
    // v10.28.0 E : vrais portraits HD (fichiers présents), plus de « Dessin à faire »
    assert.equal((html.match(/Dessin à faire/g) ?? []).length, 0);
    for (const [, f] of html.matchAll(/src="(assets\/hd\/px\/[^"]+)"/g)) assert.ok(existsSync(new URL(`../${f}`, import.meta.url)), f);
    assert.equal((html.match(/class="rp-art"/g) ?? []).length, 3);
    assert.match(html, /exemple/i);
    assert.equal(RANK_PREVIEW[kind].rewards.length, 4);
  }
  assert.equal(rankPreview('autre'), '');
});

test('C3 : « Créer mon compte » reste après l\'aperçu (en bas)', () => {
  for (const [file, kind] of [['src/ui/panels/ranking.js', 'ranking'], ['src/ui/panels/guild.js', 'guild']]) {
    const src = read(file);
    const i = src.search(new RegExp(`(rankTeaser|rankPreview)\\('${kind}'\\)\\}\\$\\{accountGate\\('${kind}'`));
    assert.ok(i > 0, `${file} : aperçu puis accountGate`);
  }
});

test('C4 : comparaison avec l\'objet porté (écart par statistique, rien si c\'est le même objet)', () => {
  const worn = { id: 'a', name: 'Tabard', rarity: 'epic', level: 160, stats: { maxHp: 100, armor: 10 }, affixes: [] };
  const item = { id: 'b', name: 'Cuirasse', rarity: 'legendary', level: 171, stats: { maxHp: 150, armor: 8 }, affixes: [] };
  const state = { equipment: { armor: worn } };
  const html = wornCompare(state, item, 'armor');
  assert.match(html, /Porté : .*Tabard/);
  assert.match(html, /de-vs-c up[^>]*>[^<]*<b>\+50 %<\/b>/);
  assert.match(html, /de-vs-c down[^>]*>[^<]*<b>-20 %<\/b>/);
  assert.equal(wornCompare(state, worn, 'armor'), '');
  assert.equal(wornCompare({ equipment: {} }, item, 'armor'), '');
});

test('C2 : la Forge PC montre jusqu\'à 60 objets à recycler', () => {
  assert.match(read('src/ui/panels/forge.js'), /p\.list\.slice\(0, 60\)/);
});

test('PC / téléphone séparés : pc1025-pages.css tout PC, bloc Classement/Guilde de tel1025.css tout téléphone', () => {
  const pc = cssSelectors(read('src/ui/pc1025-pages.css'));
  assert.ok(pc.length > 20);
  for (const s of pc) assert.match(s, /^#app(#app)*:not\(\.m-phone\)/, s);
  const tel = read('src/ui/tel1025.css');
  const block = tel.slice(tel.indexOf('Classement et Guilde sans compte'));
  const sel = cssSelectors(`/*${block}`);
  assert.ok(sel.some((s) => s.includes('.rp-card')));
  for (const s of sel) assert.match(s, /^#app\.m-phone /, s);
  // C5 : prix en bas de chaque carte de la Boutique (PC)
  assert.match(read('src/ui/pc1025-pages.css'), /\.m-offer > \.m-offer-act \{ margin-top: auto;/);
});
