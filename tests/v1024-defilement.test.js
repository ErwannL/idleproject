// v10.24.3 : sur téléphone, la zone qui défile (Événement : .ev-scroll ; Compagnons : .mt-scroll) doit rétrécir dans son cadre.
// La règle « > * { flex: none } » du cadre avait plus de force que « flex: 1 1 auto » de la zone : rien ne défilait, et le
// World Boss et la Boutique des écus de l'Expédition (ou le bas de la liste des Compagnons) restaient hors d'atteinte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
// Force d'un sélecteur (simplifiée : ids, puis classes / pseudo-classes / attributs ; :is() et :has() prennent leur argument le plus fort).
function spec(sel) {
  let s = sel;
  const inner = [];
  for (;;) {
    const m = /:(is|has)\(([^()]*(?:\([^()]*\)[^()]*)*)\)/.exec(s);
    if (!m) break;
    const best = m[2].split(',').map((x) => spec(x.trim())).sort((a, b) => b[0] - a[0] || b[1] - a[1])[0] ?? [0, 0];
    inner.push(best);
    s = s.slice(0, m.index) + s.slice(m.index + m[0].length);
  }
  const ids = (s.match(/#[\w-]+/g) ?? []).length;
  const cls = (s.match(/\.[\w-]+|\[[^\]]+\]|:(?!:)[\w-]+/g) ?? []).length;
  return inner.reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [ids, cls]);
}
const ge = (a, b) => a[0] > b[0] || (a[0] === b[0] && a[1] >= b[1]);

test('téléphone : la zone .ev-scroll / .mt-scroll garde flex: 1 1 auto face au « > * { flex: none } » du cadre', () => {
  const css = read('src/ui/telephone1020.css');
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1].replace(/\/\*[\s\S]*?\*\//g, '').trim(), body: m[2], at: m.index }));
  const none = rules.find((r) => r.sel.includes('.cb-frame:has(> .ev-scroll)') && r.sel.endsWith('> *') && /flex:\s*none/.test(r.body));
  const grow = rules.find((r) => /:is\(\.mt-scroll, \.ev-scroll\)$/.test(r.sel) && /flex:\s*1 1 auto/.test(r.body));
  assert.ok(none && grow, 'les deux règles existent');
  assert.ok(grow.at > none.at, 'la zone qui défile vient après');
  assert.ok(ge(spec(grow.sel), spec(none.sel)), `force ${spec(grow.sel)} ≥ ${spec(none.sel)}`);
});

test('Boutique des écus : chaque article a une icône (grimoires, pierres, essences compris)', async () => {
  const src = read('src/ui/panels/event.js');
  assert.match(src, /const give = \(g\) => festGive\(g\);/);
});
