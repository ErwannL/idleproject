// v10.44 : « même rendu avant/après » pour chaque menu. Pour chaque onglet : capture du panneau, et empreinte de sa structure
// (balises, classes, attributs de mise en page des onglets du haut, variables CSS de placement de la page), sans les chiffres
// (l'or et les compteurs avancent pendant la mesure). Comparer deux étiquettes avec `node same-render.mjs --diff avant apres`.
// Usage : node same-render.mjs <étiquette> <WxH,...> [onglets]   (REPO=<dossier> pour une autre copie du jeu ; OUT=dossier)
import { start, page, closeAll, REPO, OUT } from './common.mjs';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

if (process.argv[2] === '--diff') {
  const [a, b] = process.argv.slice(3);
  const A = JSON.parse(readFileSync(`${OUT}/same-${a}.json`, 'utf8')), B = JSON.parse(readFileSync(`${OUT}/same-${b}.json`, 'utf8'));
  let bad = 0;
  for (const [k, va] of Object.entries(A)) {
    const vb = B[k];
    if (!vb) { console.log(`${k} : absent de ${b}`); bad++; continue; }
    for (const f of Object.keys(va)) {
      if (JSON.stringify(va[f]) === JSON.stringify(vb[f])) continue;
      bad++;
      const x = String(va[f]), y = String(vb[f]); let i = 0; while (i < x.length && x[i] === y[i]) i++;
      console.log(`${k} ${f} : diffère à ${i}\n  ${a} : …${x.slice(Math.max(0, i - 80), i + 120)}\n  ${b} : …${y.slice(Math.max(0, i - 80), i + 120)}`);
    }
  }
  console.log(bad ? `${bad} différence(s)` : 'identique');
  process.exit(0);
}

const label = process.argv[2] ?? 'x';
const sizes = (process.argv[3] ?? '390x844,1366x768').split(',');
const TABS = (process.argv[4] ?? 'inventory,upgrades,looks,contracts,daybook,skills,tree,forge,companions,summon,shop,dungeons,expeditions,camp,options').split(',');
const save = readFileSync(`${REPO}/tests/fixtures/endgame.json`, 'utf8');
const app = await start();
const res = {};
const errors = [];
const sig = () => {
  const strip = (s) => s.replace(/[0-9]/g, '#');
  const walk = (el) => {
    if (el.nodeType !== 1) return '';
    const cls = [...el.classList].filter((c) => !/^vfx-|^ic-anim|^on$|^anim|^cascade/.test(c)).sort().join('.');
    return `<${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${cls ? `.${cls}` : ''}${el.hidden ? ' hidden' : ''}>${[...el.children].map(walk).join('')}`;
  };
  const root = document.getElementById('app');
  const sub = document.getElementById('panel-subtabs');
  const cs = getComputedStyle(root);
  return {
    body: strip(walk(document.getElementById('panel-body'))),
    sheets: strip([...document.querySelectorAll('#panel > .m-sheet')].map(walk).join('')),
    subtabs: [...(sub?.querySelectorAll('.subtab') ?? [])].map((b) => `${b.dataset.sub ?? b.dataset.value}:${b.classList.contains('active') ? 'A' : ''}${b.classList.contains('use-short') ? 'S' : ''}`).join(' '),
    rootClass: [...root.classList].filter((c) => c !== 'panel-open').sort().join(' '),
    vars: ['--page-bottom', '--page-left', '--pg-top-h', '--m-sheet-top', '--m-sheet-bottom'].map((v) => `${v}=${cs.getPropertyValue(v).trim()}`).join(' '),
    scrollTop: Math.round(document.getElementById('panel-body').scrollTop),
  };
};
for (const sz of sizes) {
  const [w, h] = sz.split('x').map(Number);
  const { p, ctx, errors: errs } = await page(app, w, h, { save });
  await p.waitForTimeout(6000); await closeAll(p); await p.waitForTimeout(500); await closeAll(p);
  const dir = `${REPO}/docs/captures-v1044/${label}/${sz}`; mkdirSync(dir, { recursive: true });
  // deux passages : le 1er ouvre chaque onglet une première fois (mesures « à froid »), le 2e est comparé (à chaud)
  for (const pass of [0, 1]) {
    for (const t of TABS) {
      await p.evaluate((t) => { __idle.ui.userAt = performance.now(); __idle.ui.openTab(t); }, t);
      await p.waitForTimeout(1100);
      if (pass === 0) continue;
      res[`${sz} ${t}`] = await p.evaluate(sig);
      const panel = await p.$('#panel');
      if (panel && !existsSync(`${dir}/${t}.png`) || process.env.SHOTS !== '0') await p.screenshot({ path: `${dir}/${t}.png`, animations: 'disabled' }).catch(() => {});
    }
    await p.evaluate(() => __idle.ui.closePanel()); await p.waitForTimeout(300);
  }
  errors.push(...errs.map((e) => `${sz} ${e}`));
  await ctx.close();
}
mkdirSync(OUT, { recursive: true });
writeFileSync(`${OUT}/same-${label}.json`, JSON.stringify(res, null, 1));
console.log(`${Object.keys(res).length} écrans, erreurs JS : ${errors.length ? errors.join(' | ') : 0}`);
await app.close();
