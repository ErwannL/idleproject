// Compare deux sorties de menus.mjs (audit v10.47) : avant / après, par format.
// Usage : node tools/audit-v1048/compare-menus.mjs avant.json apres.json > comparaison.md
import { readFileSync } from 'node:fs';
const [a, b] = process.argv.slice(2).map((f) => JSON.parse(readFileSync(f, 'utf8')));
const sum = (r) => {
  const all = [r.combat, ...Object.values(r.tabs).filter((t) => t.open)];
  const s = { small: 0, covered: 0, clipped: 0, tiny: 0, off: 0, overlaps: 0, closed: 0, ms: [] };
  for (const t of all) {
    s.small += t.ui.smallN; s.covered += t.ui.coveredN; s.clipped += t.ui.clippedN; s.tiny += t.ui.tinyN;
    s.off += t.ui.off.length; s.overlaps += t.ov.overlaps.length; if (t.ms) s.ms.push(t.ms);
  }
  s.closed = Object.values(r.tabs).filter((t) => !t.open).length;
  s.ms = s.ms.length ? Math.round(s.ms.reduce((x, y) => x + y, 0) / s.ms.length) : 0;
  s.errors = (r.errors || []).length;
  return s;
};
const cols = ['small', 'covered', 'clipped', 'tiny', 'off', 'overlaps', 'closed', 'errors', 'ms'];
const lbl = { small: 'Petites cibles', covered: 'Boutons couverts', clipped: 'Textes coupés', tiny: 'Textes minuscules', off: 'Hors écran', overlaps: 'Chevauchements', closed: 'Onglets non ouverts', errors: 'Erreurs JS', ms: 'Ouverture moy. (ms)' };
console.log('| Format | ' + cols.map((c) => lbl[c]).join(' | ') + ' |');
console.log('|---|' + cols.map(() => '---:').join('|') + '|');
for (const sz of Object.keys(a)) {
  if (!b[sz]) continue;
  const x = sum(a[sz]), y = sum(b[sz]);
  console.log(`| ${sz} | ` + cols.map((c) => (x[c] === y[c] ? `${y[c]}` : `${x[c]} → ${y[c]}`)).join(' | ') + ' |');
}
