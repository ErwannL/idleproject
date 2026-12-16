// v10.48 (audit v10.47, lot 1) : finitions de sortie, sans mécanique touchée.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('n° 14 : tous les chiffres flottants de la scène passent par formatCombatNumber (plus d\'exposant « ×10¹⁰² »)', async () => {
  const src = read('src/render/scene.js');
  const calls = [...src.matchAll(/this\.addText\(([^,]+),/g)].map((m) => m[1].trim());
  const numeric = calls.filter((c) => /format|damage|sum|value/i.test(c));
  assert.ok(numeric.length >= 4);
  for (const c of numeric) assert.match(c, /^formatCombatNumber\(/, c);
  const { formatCombatNumber } = await import('../src/core/format.js');
  assert.equal(formatCombatNumber(5e102), '5e102');
  assert.doesNotMatch(formatCombatNumber(2.5e102), /×10|[⁰¹²³⁴⁵⁶⁷⁸⁹]/);
});

test('n° 14 : deux chiffres simultanés au même endroit ne se chevauchent pas (taille réelle, coups finaux et garde compris)', async () => {
  const { Scene } = await import('../src/render/scene.js').catch(() => ({}));
  const proto = Scene?.prototype ?? Object.values(await import('../src/render/scene.js')).find((v) => typeof v === 'function' && v.prototype?.addText)?.prototype;
  assert.ok(proto?.addText, 'addText');
  const s = Object.create(proto); s.effects = []; s.time = 0; s.veiled = false;
  s.addText('5e102', 100, 50, '#fff', '#fff', true, null, 'guard', 1.7);
  s.addText('2,5e102', 100, 50, '#fff', '#fff', true, null, 'hero', 1.4);
  s.addText('1,2e101', 100, 50, '#fff', '#fff', false, null, 'ally', 1);
  const t = s.effects.filter((e) => e.kind === 'text');
  assert.equal(t.length, 3);
  for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) {
    const h = 9 * Math.max(t[i].scale, t[j].scale);
    assert.ok(Math.abs(t[i].y - t[j].y) >= h, `${t[i].text} / ${t[j].text} : ${t[i].y} vs ${t[j].y}`);
  }
});

test('n° 15 : sauvegarde illisible — secours d\'abord, copie gardée, phrase simple sans nom technique, bouton Importer (FR, EN, KO)', async () => {
  const { loadGame, SAVE_KEY, BACKUP_KEY, BROKEN_KEY, saveGame } = await import('../src/core/save.js');
  const { createNewState } = await import('../src/core/state.js');
  const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; };
  // Principale illisible, secours sain : la partie reprend sur le secours.
  const a = mem(); const st = createNewState(1000); st.maxStage = 77; saveGame(st, a, 2000); saveGame(st, a, 3000);
  a.setItem(SAVE_KEY, '{cassé');
  const ra = loadGame(a, undefined, 4000);
  assert.equal(ra.source, 'backup'); assert.equal(ra.state.maxStage, 77); assert.equal(a.getItem(BROKEN_KEY), '{cassé');
  // Les deux illisibles : nouvelle partie, copie gardée, signalée.
  const b = mem(); b.setItem(SAVE_KEY, '{x'); b.setItem(BACKUP_KEY, 'zz');
  const rb = loadGame(b, undefined, 4000);
  assert.equal(rb.source, 'new'); assert.equal(rb.damaged, true); assert.equal(b.getItem(BROKEN_KEY), '{x');
  // Message : plus de nom technique, fenêtre avec « Importer une sauvegarde ».
  const main = read('src/main.js'); const ui = read('src/ui/ui.js');
  assert.doesNotMatch(main, /toast\([^)]*idle-rpg\.save\.broken/);
  assert.match(main, /loaded\.damaged\) setTimeout\(\(\) => ui\.showBrokenSave\(\)/);
  assert.match(ui, /Ta sauvegarde n'a pas pu être lue\. Une copie est gardée\./);
  assert.match(ui, /data-action="broken-import">Importer une sauvegarde/);
  assert.match(ui, /case 'broken-import': [^\n]*importOpen = true; this\.openTab\('options'\)/);
  const { t, setLang } = await import('../src/i18n/i18n.js');
  for (const lang of ['en', 'ko']) {
    setLang(lang);
    for (const fr of ['Ta sauvegarde n\'a pas pu être lue. Une copie est gardée.', 'Importer une sauvegarde', 'Sauvegarde illisible']) assert.notEqual(t(fr), fr, `${lang} : ${fr}`);
  }
  setLang('fr');
});

test('n° 4 : téléphone couché dans le navigateur → « Tourne ton téléphone » (FR, EN, KO) ; l\'appli Android reste verrouillée en vertical', async () => {
  const html = read('index.html'); const css = read('src/ui/v1048-finitions.css');
  assert.match(html, /<div id="rotate-hint"[^>]*>.*<b>Tourne ton téléphone<\/b>/);
  assert.match(css, /@media \(orientation: landscape\) and \(max-height: 500px\) and \(pointer: coarse\) \{\s*#rotate-hint \{ display: flex;/);
  assert.match(read('android/app/src/main/java/com/ascendrya/app/MainActivity.java'), /SCREEN_ORIENTATION_USER_PORTRAIT/);
  const { t, setLang } = await import('../src/i18n/i18n.js');
  for (const lang of ['en', 'ko']) { setLang(lang); assert.notEqual(t('Tourne ton téléphone'), 'Tourne ton téléphone'); assert.notEqual(t('Ascendrya se joue en vertical, d\'une main.'), 'Ascendrya se joue en vertical, d\'une main.'); }
  setLang('fr');
});

test('n° 11 : fenêtre PC de moins de 700 px de haut → mise en page compacte (hud-narrow), bandeau « Moment fort » sous les événements', () => {
  assert.match(read('src/ui/ui.js'), /const narrow = !this\.root\.classList\.contains\('m-phone'\) && \(area\.clientWidth < 820 \|\| window\.innerHeight < 700\);/);
  assert.match(read('src/ui/v1048-finitions.css'), /@media \(max-height: 699px\) \{\s*#app#app#app:not\(\.m-phone\)\.hud-narrow #stage-area \.cinematic\.banner \{ top: 110px/);
});

test('n° 18 : pastille « ✦ n » de l\'onglet Héros (téléphone) entièrement au-dessus de la barre du bas', () => {
  assert.match(read('src/ui/v1048-finitions.css'), /\.m-phone #tabs > button > \.nav-pts:not\(\.hidden\) \{ top: -28px !important; \}/);
});

test('n° 17 : icônes de gemmes toutes différentes, transparentes, du plus petit lot au plus grand ; anciennes gardées dans _variantes', async () => {
  const { createHash } = await import('node:crypto');
  const { existsSync } = await import('node:fs');
  const ids = ['mini', 'discovery', 'small', 'medium', 'large', 'premium'];
  const hashes = new Set();
  for (const id of ids) for (const suf of ['', '_s']) {
    const buf = readFileSync(new URL(`../assets/ui/shop/crystal_${id}${suf}.png`, import.meta.url));
    assert.equal(buf.readUInt32BE(12), 0x49484452); assert.equal(buf[25], 6, `${id}${suf} : PNG RGBA (transparence)`);
    hashes.add(createHash('sha1').update(buf).digest('hex'));
    assert.ok(existsSync(new URL(`../assets/ui/shop/_variantes/crystal_${id}${suf}-v10.47.png`, import.meta.url)), `${id}${suf} v10.47 gardé`);
  }
  assert.equal(hashes.size, 12, 'aucune icône en double');
});

test('n° 16 : Équipement bleu nuit = essai désactivé par défaut (classe equip-nuit seulement si idle-rpg.equip-nuit = 1)', () => {
  const css = read('src/ui/v1048-equipement-nuit.css');
  for (const rule of css.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map((r) => r.trim()).filter(Boolean)) {
    const sel = rule.split('{')[0];
    for (const part of sel.split(',')) assert.match(part, /\.equip-nuit/, `règle hors essai : ${part.trim()}`);
  }
  assert.match(read('src/ui/ui.js'), /this\.equipNight = localStorage\.getItem\('idle-rpg\.equip-nuit'\) === '1'/);
});
