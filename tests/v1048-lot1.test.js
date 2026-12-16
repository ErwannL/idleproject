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
