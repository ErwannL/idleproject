// v10.47 : captures de l'écran de combat (téléphone 360×740, 390×844, 412×915 ; PC 1366×768, 1920×1080).
//   node tools/audit-v1047/captures.mjs --tag avant|apres [--out docs/screenshots/v10.47] [--game endgame|new]
// Pour « avant », lancer ce fichier depuis une copie de la v10.46.0 (le serveur sert le dossier courant).
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { makeOpt, parseSizes, startApp, openGame } from '../lib-1013.mjs';
const opt = makeOpt(process.argv.slice(2));
const tag = opt('tag', 'apres'), out = resolve(opt('out', 'docs/screenshots/v10.47')), game = opt('game', 'endgame');
await mkdir(out, { recursive: true });
const app = await startApp();
const errs = [];
for (const [w, h] of parseSizes(opt('sizes', '360x740,390x844,412x915,1366x768,1920x1080'))) {
  const g = await openGame(app, game, w, h);
  await g.page.waitForTimeout(1500);
  await g.page.screenshot({ path: `${out}/${tag}-${game}-${w}x${h}.jpg`, type: 'jpeg', quality: 82 });
  errs.push(...g.jsErrors.map((e) => `${w}x${h}: ${e}`));
  await g.ctx.close();
}
await app.close();
console.log(errs.length ? `ERREURS:\n${errs.join('\n')}` : '0 erreur JS', '\ncaptures :', out);
