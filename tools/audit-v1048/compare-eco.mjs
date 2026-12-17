// v10.48 (lot 4 étape A) : tableau de comparaison des variantes d'économie (sorties de tools/sim-audit.mjs --profiles … --out).
//   node tools/audit-v1048/compare-eco.mjs docs/mesures/v10.48 reference v1 v2 v3 [--payers payant-petit:regulier,payant-gros:tres-actif]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const dir = args[0];
const pi = args.indexOf('--payers');
const payers = pi >= 0 ? args[pi + 1].split(',').map((x) => x.split(':')) : [];
const names = args.slice(1, pi >= 0 ? pi : undefined);
const PROFILES = [['occasionnel', 'F2P occasionnel (1 × 10 min/j)', '150 à 200'], ['regulier', 'F2P régulier (2 × 20 min/j)', '300'], ['tres-actif', 'F2P très actif (4 × 20 min/j)', '500']];
const LABEL = { reference: 'Référence v10.47', v1: 'V1', v2: 'V2', v3: 'V3', v4: 'V4', v4b: 'V4b',  'payant-petit': 'Petit dépensier (15 €/mois, régulier)', 'payant-gros': 'Gros dépensier (≈ 470 €/mois, très actif)' };

const load = (n) => (existsSync(join(dir, `${n}.json`)) ? JSON.parse(readFileSync(join(dir, `${n}.json`), 'utf8')).summary : null);
const fmt = (x) => (Math.abs(x) >= 100 ? Math.round(x).toLocaleString('fr-FR').replace(/[  ]/g, ' ') : String(Math.round(x * 10) / 10).replace('.', ','));
const avg = (cp, k) => { const v = cp.perSeed.map((s) => s[k]); return v.reduce((a, b) => a + b, 0) / v.length; };
const range = (cp, k) => { const v = cp.perSeed.map((s) => s[k]); const lo = Math.min(...v), hi = Math.max(...v); return lo === hi ? '' : ` (${fmt(lo)}–${fmt(hi)})`; };
const cell = (cp, k) => (cp ? `${fmt(avg(cp, k))}${range(cp, k)}` : '–');
const pulls = (s, day) => (s.checkpoints[day] ? avg(s.checkpoints[day], 'pullsHeroes') : null);
const sharesOf = (cp) => {
  const acc = {};
  for (const s of cp.perSeed) for (const [k, v] of Object.entries(s.gemShare ?? {})) acc[k] = (acc[k] ?? 0) + v / cp.perSeed.length;
  return Object.entries(acc).sort((a, b) => b[1] - a[1]).filter(([, v]) => v >= 0.03).map(([k, v]) => `${k} ${Math.round(v * 100)} %`).join(', ');
};

const out = [];
for (const [pid, pname, target] of PROFILES) {
  out.push(`## ${pname} — cible : ${target} invocations de héros par mois\n`);
  out.push('| Variante | Invoc. héros, cumul J30 / J90 / J180 | Par mois : M1 · M2-3 · M4-6 | Légendaires héros tirés J30 / J180 | Légendaires distincts J180 (héros · familiers) | Héros au max J30 / J90 / J180 | Familiers au max J180 | Record d\'étape J30 / J90 / J180 | Gemmes gagnées J180 |');
  out.push('|---|---|---|---|---|---|---|---|---|');
  const rows = [...names.map((n) => [n, load(n)?.[pid]]), ...payers.filter(([, p]) => p === pid).map(([n]) => [n, load(n)?.[pid]])];
  for (const [n, s] of rows) {
    if (!s) { out.push(`| ${LABEL[n] ?? n} | pas encore simulée | | | | | | | |`); continue; }
    const c = s.checkpoints;
    const m1 = pulls(s, 30), m23 = (pulls(s, 90) - m1) / 2, m46 = (pulls(s, 180) - pulls(s, 90)) / 3;
    out.push(`| ${LABEL[n] ?? n} | ${cell(c[30], 'pullsHeroes')} / ${cell(c[90], 'pullsHeroes')} / ${cell(c[180], 'pullsHeroes')} | ${fmt(m1)} · ${fmt(m23)} · ${fmt(m46)} | ${cell(c[30], 'legendaryHeroPulls')} / ${cell(c[180], 'legendaryHeroPulls')} | ${cell(c[180], 'legendaryHeroesOwned')} · ${cell(c[180], 'legendaryPetsOwned')} | ${cell(c[30], 'maxedHeroes')} / ${cell(c[90], 'maxedHeroes')} / ${cell(c[180], 'maxedHeroes')} | ${cell(c[180], 'maxedPets')} | ${cell(c[30], 'stage')} / ${cell(c[90], 'stage')} / ${cell(c[180], 'stage')} | ${cell(c[180], 'gemsGained')} |`);
  }
  out.push('');
  out.push('Sources de gemmes au jour 180 (moyenne des graines, parts ≥ 3 %) :\n');
  for (const [n, s] of rows) if (s?.checkpoints?.[180]) out.push(`- **${LABEL[n] ?? n}** : ${sharesOf(s.checkpoints[180])}`);
  out.push('');
}
const file = join(dir, 'comparaison.md');
writeFileSync(file, `# v10.48 — Lot 4 étape A : variantes d'économie (simulation seulement, rien n'est changé dans le jeu)\n\n${out.join('\n')}\n`);
console.log('Écrit :', file);
