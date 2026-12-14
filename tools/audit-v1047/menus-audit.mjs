// v10.47 : audit des menus (téléphone et PC) : textes coupés, débordements hors du cadre, contours noirs épais, ✕ hors du cadre,
// sous-onglets de largeurs différentes.   node tools/audit-v1047/menus-audit.mjs [--sizes 360x740,...] [--tabs ...] [--json out.json]
import { writeFile } from 'node:fs/promises';
import { makeOpt, parseSizes, parseList, startApp, openGame, openTab, closeAll } from '../lib-1013.mjs';
const opt = makeOpt(process.argv.slice(2));
const TABS = parseList(opt('tabs', 'inventory,upgrades,skills,tree,forge,companions,camp,expeditions,summon,shop,event,daybook,contracts'));
export const probe = () => {
  const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 2 && r.height > 2 && s.visibility !== 'hidden' && +s.opacity > 0.05; };
  const name = (e) => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${[...e.classList].slice(0, 3).map((c) => '.' + c).join('')}`;
  const panel = document.querySelector('#panel'); const body = document.querySelector('#panel-body');
  const out = { cut: [], over: [], black: [], close: null, subtabs: null };
  if (!panel || !body) return out;
  const vb = { top: 0, bottom: innerHeight };
  for (const e of body.querySelectorAll('*')) {
    if (!vis(e)) continue;
    const r = e.getBoundingClientRect(); if (r.bottom < vb.top || r.top > vb.bottom) continue;
    const s = getComputedStyle(e);
    // Texte coupé : un bloc de texte qui déborde de sa boîte (ellipsis ou caché).
    const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (own && (s.textOverflow === 'ellipsis' || s.overflow === 'hidden' || s.overflowX === 'hidden') && e.scrollWidth > e.clientWidth + 1) out.cut.push(`${name(e)} « ${e.textContent.trim().slice(0, 24)} »`);
    // Contour noir épais : bordure ≥ 2 px presque noire, ou ombre pleine noire.
    const dark = (c) => { const m = c.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/); return m && +m[1] + +m[2] + +m[3] < 70 && (m[4] === undefined || +m[4] > 0.6); };
    if (parseFloat(s.borderTopWidth) >= 2 && s.borderTopStyle !== 'none' && dark(s.borderTopColor) && e.querySelector('img, canvas, .px')) out.black.push(name(e));
  }
  // Débordement : un enfant qui sort à droite ou à gauche d'une carte (élément à fond ou bordure) de plus de 2 px.
  for (const c of body.querySelectorAll('.m-card, .m-row, .m-frame, .up-row, .card, [class*="-card"], [class*="-row"]')) {
    if (!vis(c)) continue; const cr = c.getBoundingClientRect(); const cs = getComputedStyle(c);
    if (cs.overflowX !== 'visible' && cs.overflowX !== 'clip') continue;
    for (const k of c.querySelectorAll(':scope > *, :scope > * > *')) {
      if (!vis(k) || getComputedStyle(k).position === 'absolute') continue;
      const kr = k.getBoundingClientRect();
      if (kr.right > cr.right + 2 || kr.left < cr.left - 2) { out.over.push(`${name(k)} dans ${name(c)} (${Math.round(kr.left - cr.left)} / ${Math.round(cr.right - kr.right)})`); break; }
    }
  }
  const x = panel.querySelector(':scope > header [data-action="close-panel"], :scope > header button:last-of-type');
  const fr = body.querySelector('.m-frame') ?? body.firstElementChild;
  if (x && vis(x) && fr) { const a = x.getBoundingClientRect(), b = fr.getBoundingClientRect(); out.close = { outRight: Math.round(a.right - b.right), outTop: Math.round(b.top - a.top) }; }
  const subs = [...document.querySelectorAll('#panel-subtabs:not(.hidden) .subtab')].filter(vis).map((b) => Math.round(b.getBoundingClientRect().width));
  if (subs.length) out.subtabs = subs;
  out.cut = [...new Set(out.cut)]; out.black = [...new Set(out.black)]; out.over = [...new Set(out.over)];
  return out;
};
if (import.meta.url === `file://${process.argv[1]}`) {
  const app = await startApp();
  const all = {};
  for (const [w, h] of parseSizes(opt('sizes', '360x740,390x844,412x915,1366x768,1920x1080'))) {
    const g = await openGame(app, 'endgame', w, h);
    for (const tab of TABS) {
      await closeAll(g.page); await openTab(g.page, tab); await g.page.waitForTimeout(300);
      const r = await g.page.evaluate(probe); all[`${w}x${h} ${tab}`] = r;
      const subs = r.subtabs && (Math.max(...r.subtabs) - Math.min(...r.subtabs) > 4) ? ` sous-onglets ${r.subtabs.join('/')}` : '';
      const cl = r.close && (r.close.outRight > 0) ? ` ✕ hors cadre ${r.close.outRight}px` : '';
      console.log(`${w}x${h} ${tab}: coupés ${r.cut.length}, débords ${r.over.length}, noirs ${r.black.length}${subs}${cl}`);
      for (const k of ['cut', 'over', 'black']) for (const v of r[k].slice(0, 6)) console.log(`   ${k}: ${v}`);
    }
    await g.ctx.close();
  }
  await app.close();
  if (opt('json')) await writeFile(opt('json'), JSON.stringify(all, null, 1));
}
