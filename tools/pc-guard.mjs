// v10.20 (partie 8) : garde-fou PC / téléphone. Partie de fin de jeu, chaque onglet de Héros, Équipe, Aventure et Objectifs :
//   PC (> 600 px)   : la page fait au moins 90 % de la largeur de la fenêtre ; #panel-body ne défile pas
//                     (scrollHeight <= clientHeight + 2) ; aucun bouton recouvert par un autre au point de clic.
//   Téléphone       : (partie 6) #panel-body défile de 0 px ou d'au moins 80 px ; aucun bouton recouvert.
//   node tools/pc-guard.mjs [--sizes 1280x720,1366x768,1920x1080,2560x1440,1170x1350,405x896] [--tabs inventory,…]
// Les modes de chaque onglet (sous-vues) sont contrôlés aussi. Code de sortie 1 au moindre défaut.
// tests/pc-guard.test.js en lance l'essentiel (1366×768, 1920×1080, 405×896) avec node --test.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeOpt, parseSizes, parseList, startApp, openGame, openTab, listModes, clickMode, closeAll, isPhoneSize } from './lib-1013.mjs';

export const GUARD_TABS = ['inventory', 'upgrades', 'skills', 'tree', 'forge', 'companions', 'camp', 'expeditions', 'campaign', 'dungeons', 'arena', 'tower', 'event', 'daybook'];
export const GUARD_SIZES = '1280x720,1366x768,1920x1080,2560x1440,1170x1350,405x896';

// Contrôles exécutés dans la page. Renvoie une liste de messages.
export function guardInPage(phone) {
  const out = [];
  const body = document.querySelector('#panel-body');
  const panel = document.querySelector('#panel');
  if (!body || !panel || panel.classList.contains('hidden')) return ['panneau fermé'];
  const over = body.scrollHeight - body.clientHeight;
  if (phone) {
    const sheet = document.querySelector('.pg-side.is-open, .m-sheet.open, #modal:not(.hidden)');
    if (!sheet && over > 2 && over < 80) out.push(`#panel-body défile pour ${over} px seulement (0 ou au moins 80)`);
  } else {
    const w = panel.getBoundingClientRect().width;
    if (w < innerWidth * 0.9) out.push(`page de ${Math.round(w)} px pour une fenêtre de ${innerWidth} (moins de 90 %)`);
    if (over > 2) out.push(`#panel-body défile : scrollHeight ${body.scrollHeight} > clientHeight ${body.clientHeight} + 2`);
  }
  for (const m of window.__touchCover?.([panel]) ?? []) out.push(`bouton recouvert : ${m}`);
  return out;
}

async function settle(page) {
  await closeAll(page);
  await page.waitForTimeout(250);
}

// Contrôle une taille ; renvoie [{ size, view, msg }].
export async function guardSize(app, w, h, tabs = GUARD_TABS, { modes = true } = {}) {
  const phone = isPhoneSize(w);
  const g = await openGame(app, 'endgame', w, h);
  const found = [];
  const check = async (view) => { await settle(g.page); for (const msg of await g.page.evaluate(guardInPage, phone)) found.push({ size: `${w}x${h}`, view, msg }); };
  for (const tab of tabs) {
    if (!await openTab(g.page, tab)) { found.push({ size: `${w}x${h}`, view: tab, msg: 'onglet impossible à ouvrir' }); continue; }
    await check(tab);
    if (!modes) continue;
    const list = await listModes(g.page);
    for (const m of list) {
      if (!await clickMode(g.page, m) && !(list[0] !== m && await clickMode(g.page, list[0]) && await clickMode(g.page, m))) continue;
      await check(`${tab}/${m.value || m.label}`);
    }
  }
  for (const e of new Set(g.jsErrors)) found.push({ size: `${w}x${h}`, view: '(page)', msg: `erreur JS : ${e}` });
  await g.ctx.close();
  return found;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isMain) {
  const opt = makeOpt(process.argv.slice(2));
  const sizes = parseSizes(opt('sizes', GUARD_SIZES));
  const tabs = parseList(opt('tabs', GUARD_TABS.join(',')));
  const app = await startApp();
  let n = 0;
  for (const [w, h] of sizes) {
    const f = await guardSize(app, w, h, tabs);
    n += f.length;
    console.log(`${w}x${h} : ${f.length} défaut(s)`);
    for (const x of f) console.log(`  ✘ ${x.view} : ${x.msg}`);
  }
  await app.close();
  console.log(`\nGarde-fou PC / téléphone : ${n} défaut(s)`);
  process.exit(n ? 1 : 0);
}
