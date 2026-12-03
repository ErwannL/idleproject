// v10.33 (TOUR) : tour complet du jeu (onglets, modes, fiches) à 4 tailles, partie neuve (étapes 1, 10, 21) et partie de fin.
//   node tools/tour-1033.mjs --out <dossier> [--sizes 360x800,390x844,1366x768,1920x1080] [--games fresh1,fresh10,fresh21,endgame] [--tabs a,b] [--lang en]
import { mkdir, writeFile } from 'node:fs/promises';
import { ALL_TABS, makeOpt, parseSizes, parseList, startApp, openGame, openTab, listModes, clickMode } from './lib-1013.mjs';
const opt = makeOpt(process.argv);
const OUT = opt('out', '/tmp/tour-1033');
const sizes = parseSizes(opt('sizes', '360x800,390x844,1366x768,1920x1080'));
const games = parseList(opt('games', 'fresh1,fresh10,fresh21,endgame'));
const tabs = parseList(opt('tabs', ALL_TABS.join(',')));
const lang = opt('lang', '');
await mkdir(OUT, { recursive: true });
export const scan = () => {
  const out = []; const vw = innerWidth, vh = innerHeight;
  const nm = (e) => `${e.tagName.toLowerCase()}${e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : ''}`;
  const tx = (e) => (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30);
  const vis = (e) => { const b = e.getBoundingClientRect(); if (b.width < 2 || b.height < 2) return false; const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) < 0.05) return false; for (let n = e; n; n = n.parentElement) { if (n.hidden || getComputedStyle(n).display === 'none') return false; } return true; };
  const bar = document.querySelector('#bottom-bar, #bottombar, .bottom-bar, #dock, nav');
  const barB = [...document.querySelectorAll('#app *')].filter((e) => /bottom|tabbar|dock/i.test(e.id + ' ' + e.className) && getComputedStyle(e).position === 'fixed').map((e) => e.getBoundingClientRect()).filter((b) => b.width > vw * 0.5 && b.bottom >= vh - 2)[0];
  for (const e of document.querySelectorAll('#app *')) {
    if (!vis(e)) continue; const b = e.getBoundingClientRect(); if (b.bottom < 0 || b.top > vh) continue;
    const cs = getComputedStyle(e);
    const leaf = [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim());
    if (leaf) {
      if (parseFloat(cs.fontSize) < 12 && parseFloat(cs.fontSize) > 0) out.push(['petit', nm(e), tx(e), cs.fontSize]);
      if (e.scrollWidth > e.clientWidth + 2 && /(hidden|clip)/.test(cs.overflowX)) out.push(['coupé', nm(e), tx(e), `${e.scrollWidth}>${e.clientWidth}`]);
      if (cs.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1) out.push(['ellipsis', nm(e), tx(e)]);
      if (/\S…$/.test(e.textContent.trim()) && !/^(Choisir|Connexion|Chargement|Recherche|Envoi)/.test(e.textContent.trim())) out.push(['points', nm(e), tx(e)]);
      // mot coupé en deux (césure auto ou break-word) : un mot plus large que son cadre
    }
    if (b.right > vw + 2 || b.left < -2) { if (!/(hidden|clip)/.test(getComputedStyle(document.documentElement).overflowX) || true) { let p = e.parentElement, clipped = false; for (; p && p !== document.body; p = p.parentElement) { const c = getComputedStyle(p); if (/(hidden|clip|auto|scroll)/.test(c.overflowX)) { const pb = p.getBoundingClientRect(); if (pb.right <= vw + 2 && pb.left >= -2) { clipped = true; break; } } } if (!clipped && leaf) out.push(['hors-écran', nm(e), tx(e), `${Math.round(b.left)}..${Math.round(b.right)}`]); } }
    if (e.matches('button,[data-action],a')) {
      const cx = Math.min(vw - 1, Math.max(0, b.left + b.width / 2)), cy = Math.min(vh - 1, Math.max(0, b.top + b.height / 2));
      let inClip = true; for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) { const c = getComputedStyle(n); if (/(hidden|clip|auto|scroll)/.test(c.overflowY + c.overflowX)) { const pb = n.getBoundingClientRect(); if (cx < pb.left || cx > pb.right || cy < pb.top || cy > pb.bottom) { inClip = false; break; } } }
      if (inClip && b.top < vh && b.bottom > 0 && cx >= 0) { const hit = document.elementFromPoint(cx, cy); const sc = (() => { for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) { const c = getComputedStyle(n); if (/(auto|scroll)/.test(c.overflowY) && n.scrollHeight > n.clientHeight + 4) return n; } return null; })(); const atEnd = !sc || sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 4; const scrolled = hit && (hit.closest('.m-title,.m-title-in') || (hit.closest('.gold-dock,.mp-claimbar,.d-dock') && !atEnd) || hit.closest('#modal,.modal,[role=dialog]')); if (hit && !scrolled && !e.contains(hit) && !hit.contains(e) && getComputedStyle(hit).pointerEvents !== 'none') out.push(['recouvert', nm(e), tx(e), 'par ' + nm(hit) + ' ' + tx(hit)]); }
      if (barB && b.bottom > barB.top + 3 && b.top < barB.top - 1 && !e.closest('#bottom-bar,#bottombar,nav')) out.push(['sous-barre', nm(e), tx(e)]);
    }
    if (e.tagName === 'IMG' && (!e.complete || e.naturalWidth === 0)) out.push(['image-cassée', nm(e), e.src.slice(-40)]);
    // Toiles : la toile de scène (#scene, plein cadre, 1366/1920) mesure exactement son cadre .scene-wrap (écart 0 px à droite, -2 px en bas, vérifié v10.33) :
    // les ~275 « canvas qui déborde » venaient de la comparaison au viewport/barre, pas d'un débordement visible. On ne contrôle donc que les toiles
    // incrustées dans un panneau ou une fenêtre (aperçus), qui, elles, pourraient sortir de leur carte.
    if ((e.tagName === 'IMG' && getComputedStyle(e).objectFit === 'fill' && !e.closest('.bs-wport,.mt-art,.eco-feature-art,[class*=port],[class*=avatar]')) || (e.tagName === 'CANVAS' && e.closest('#panel-body,.modal,[role=dialog]'))) { const p = e.parentElement; if (p) { const pb = p.getBoundingClientRect(); const pc = getComputedStyle(p); if (!/(visible)/.test(pc.overflow) && (b.right > pb.right + 3 || b.bottom > pb.bottom + 3) && pb.width > 0) out.push(['image-déborde', nm(e), nm(p)]); } }
  }
  if (document.documentElement.scrollWidth > vw + 2) out.push(['scroll-horizontal', 'html', `${document.documentElement.scrollWidth}>${vw}`]);
  const seen = new Set(); return out.filter((o) => { const k = o.join('|'); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 30);
};
const app = await startApp();
const report = [];
for (const [w, h] of sizes) for (const game of games) {
  const stage = game.startsWith('fresh') ? Number(game.slice(5)) : 0;
  const g = await openGame(app, game === 'endgame' ? 'endgame' : 'new', w, h);
  const { page } = g;
  if (lang) await page.evaluate((l) => { try { __idle.state.ui.lang = l; __idle.ui.setLang?.(l); } catch {} }, lang);
  if (stage > 1) { await page.evaluate((s) => { const st = __idle.state; st.stage = s; st.maxStage = Math.max(st.maxStage, s); st.records.bestStage = Math.max(st.records.bestStage ?? 0, s); }, stage); await page.waitForTimeout(3500); }
  const tag = `${w}x${h}-${game}`; const rows = [];
  const shot = async (name) => { const f = `${OUT}/${tag}-${name}.jpg`; await page.screenshot({ path: f, type: 'jpeg', quality: 62 }); const issues = await page.evaluate(scan); if (issues.length) rows.push({ view: name, issues }); };
  await page.evaluate(() => { try { __idle.ui.closePanel?.(); } catch {} }); await page.waitForTimeout(800);
  await shot('combat');
  for (const t of tabs) {
    const ok = await openTab(page, t); if (!ok) continue;
    await shot(t);
    for (const md of (await listModes(page)).slice(1, 6)) { if (await clickMode(page, md)) await shot(`${t}-${md.label.replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 12)}`); }
    await page.evaluate(() => { for (const b of document.querySelectorAll('#panel-body, #panel-body > *')) if (b.scrollHeight > b.clientHeight + 20 && /(auto|scroll)/.test(getComputedStyle(b).overflowY)) b.scrollTop = 1e6; }); await page.waitForTimeout(300); await shot(`${t}-bas`);
  }
  report.push({ tag, errors: g.jsErrors.slice(0, 5), rows });
  console.log(tag, 'erreurs JS', g.jsErrors.length, 'vues avec défauts', rows.length);
  await g.ctx.close();
}
await writeFile(`${OUT}/report.json`, JSON.stringify(report, null, 1));
await app.close();
