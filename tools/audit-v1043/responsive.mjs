// Audit du cadrage : chaque écran demandé, plusieurs formats. Captures + sonde (débordements, boutons masqués, inaccessibles,
// textes qui se chevauchent, cibles trop petites). Usage : node responsive.mjs <label> <WxH,...> [écrans]
import { start, page, closeAll, REPO, OUT } from './common.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
// v10.43 : étiquette et formats nettoyés (ils servent de noms de dossiers sous OUT).
const label = (process.argv[2] ?? 'avant').replace(/[^\w.-]/g, '_').replace(/^\.+/, '_');
const sizes = (process.argv[3] ?? '360x640,390x844').split(',').filter((s) => /^\d+x\d+$/.test(s));
const only = process.argv[4]?.split(',');
const save = readFileSync(`${REPO}/tests/fixtures/endgame.json`, 'utf8');
const click = (sel) => (p) => p.evaluate((s) => { const b = [...document.querySelectorAll(s)].find((e) => e.offsetParent !== null); if (b) { b.click(); return true; } return false; }, sel);
const tab = (t, v = null) => (p) => p.evaluate(([t, v]) => __idle.ui.openTab(t, v), [t, v]);
const seq = (...fs) => async (p) => { let r; for (const f of fs) { r = await f(p); await p.waitForTimeout(700); } return r; };
const SCREENS = {
  combat: (p) => p.evaluate(() => __idle.ui.closePanel()),
  equipement: tab('inventory'),
  'fiche-objet': seq(tab('inventory'), click('#panel [data-action="select-item"]')),
  'objet-plus': seq(tab('inventory'), click('#panel [data-action="select-item"]'), click('[data-action="item-more"], .eq-more, [data-action="m-more"]')),
  'filtres': seq(tab('inventory'), click('#panel [data-action="gear-filter"], #panel [data-action="filter"], #panel [data-action="m-filter"], #panel [data-action*="filter"]')),
  'tri': seq(tab('inventory'), click('#panel [data-action*="sort"]')),
  ameliorations: tab('upgrades'),
  competences: tab('skills'),
  talents: tab('tree'),
  forge: tab('forge'),
  compagnons: tab('companions'),
  'fiche-compagnon': seq(tab('companions'), click('#panel [data-action="companion-sel"]')),
  heros: tab('looks'),
  invocation: tab('summon'),
  boutique: tab('shop'),
  evenements: tab('event', { eventDoors: true }),
  missions: tab('contracts'),
  carnet: tab('daybook'),
  'world-boss': seq(tab('event'), click('[data-action="event-boss"]')),
  donjons: tab('dungeons'),
  bastion: tab('camp'),
  expeditions: tab('expeditions'),
  options: tab('options'),
};
const probe = () => {
  const vw = innerWidth, vh = innerHeight;
  const vis = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 1 && r.height > 1 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05; };
  const name = (e) => { const t = (e.textContent || e.getAttribute('aria-label') || e.title || '').trim().replace(/\s+/g, ' ').slice(0, 30); return `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}.${[...e.classList].slice(0, 2).join('.')}${t ? ` «${t}»` : ''}`; };
  const scroller = (e, axis) => { for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { const cs = getComputedStyle(a); const o = axis === 'x' ? cs.overflowX : cs.overflowY; if (/(auto|scroll)/.test(o) && (axis === 'x' ? a.scrollWidth > a.clientWidth + 1 : a.scrollHeight > a.clientHeight + 1)) return a; if (/(hidden|clip)/.test(o)) return 'clip'; } return null; };
  const roots = [...document.querySelectorAll('#panel, #modal:not(.hidden), .unit-pop, .wb-overlay, .ev-screen, #events-screen, .pg-side.is-open, .m-sheet')].filter(vis);
  const tabs = document.getElementById('tabs');
  const tabsTop = tabs && vis(tabs) ? tabs.getBoundingClientRect().top : vh;
  const out = { offX: [], unreachable: [], covered: [], overlap: [], small: [], tiny: [], clippedText: [], edge: [] };
  const inter = new Set();
  for (const r of roots) for (const b of r.querySelectorAll('button, [data-action], [role="button"], a[href], input, select')) if (vis(b)) inter.add(b);
  for (const b of inter) {
    const r = b.getBoundingClientRect();
    const sx = scroller(b, 'x'), sy = scroller(b, 'y');
    if ((r.right > vw + 1 || r.left < -1) && !sx) out.offX.push(name(b));
    if ((r.bottom > vh + 1 || r.top < -1) && !sy) out.unreachable.push(name(b));
    if (Math.min(r.width, r.height) < 36 && r.width > 4 && innerWidth <= 600 && r.bottom > 0 && r.top < vh) out.small.push(`${name(b)} ${Math.round(r.width)}×${Math.round(r.height)}`);
    if (r.top >= 0 && r.bottom <= vh && r.left >= 0 && r.right <= vw) {
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const top = document.elementFromPoint(cx, cy);
      if (top && top !== b && !b.contains(top) && !top.contains(b)) {
        // masqué seulement si le haut de la pile n'est pas un voile de défilement transparent
        const c = top.closest('button,[data-action]') || top;
        if (!(sy && sy !== 'clip' && !sy.contains(top))) out.covered.push(`${name(b)} ⟵ ${name(c)}`);
        else out.covered.push(`${name(b)} ⟵ ${name(c)} (hors zone de défilement)`);
      }
    }
  }
  // dernier élément de chaque zone de défilement : visible au-dessus de la barre du bas une fois défilé tout en bas ?
  const scrolls = [];
  for (const r of roots) for (const s of [r, ...r.querySelectorAll('*')]) { const cs = getComputedStyle(s); if (/(auto|scroll)/.test(cs.overflowY) && s.scrollHeight > s.clientHeight + 4 && vis(s)) scrolls.push(s); }
  out.scrollers = scrolls.length;
  out.lastHidden = [];
  for (const s of scrolls) {
    const keep = s.scrollTop; s.scrollTop = s.scrollHeight;
    const items = [...s.querySelectorAll('button, [data-action]')].filter(vis);
    const last = items.sort((a, b) => b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom)[0];
    if (last) { const r = last.getBoundingClientRect(); const sr = s.getBoundingClientRect(); const limit = Math.min(vh, tabsTop, sr.bottom); if (r.bottom > limit + 2) out.lastHidden.push(`${name(last)} bas=${Math.round(r.bottom)} limite=${Math.round(limit)} (${name(s).slice(0, 40)})`); }
    s.scrollTop = keep;
  }
  // textes qui se chevauchent (feuilles de texte visibles)
  const leaves = [];
  for (const r of roots) for (const e of r.querySelectorAll('*')) { if (e.children.length || !e.textContent.trim() || !vis(e)) continue; const q = e.getBoundingClientRect(); if (q.bottom < 0 || q.top > vh) continue; leaves.push([e, q]);
    const cs = getComputedStyle(e); if (parseFloat(cs.fontSize) < 10) out.tiny.push(`${parseFloat(cs.fontSize)}px ${name(e)}`);
    if ((e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 3) && /(hidden|clip)/.test(cs.overflow) && cs.textOverflow !== 'ellipsis' && e.clientWidth > 0) out.clippedText.push(name(e)); }
  for (let i = 0; i < leaves.length && i < 600; i++) for (let j = i + 1; j < leaves.length && j < 600; j++) {
    const [ea, a] = leaves[i], [eb, b] = leaves[j];
    if (ea.contains(eb) || eb.contains(ea)) continue;
    const ix = Math.min(a.right, b.right) - Math.max(a.left, b.left), iy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (ix > 4 && iy > 4 && ix * iy > 0.25 * Math.min(a.width * a.height, b.width * b.height)) out.overlap.push(`${name(ea)} ✕ ${name(eb)}`);
  }
  // fenêtres / feuilles collées aux bords
  for (const e of document.querySelectorAll('#modal:not(.hidden) .modal-box, #modal:not(.hidden) > div, .unit-pop > *, .pg-side.is-open, .m-sheet')) { if (!vis(e)) continue; const r = e.getBoundingClientRect(); if (r.width < vw - 1 && (r.left < 4 || vw - r.right < 4)) out.edge.push(`${name(e)} g=${Math.round(r.left)} d=${Math.round(vw - r.right)}`); if (r.height > vh - 2) out.edge.push(`${name(e)} plus haute que l'écran (${Math.round(r.height)} px)`); }
  for (const k of Object.keys(out)) if (Array.isArray(out[k])) out[k] = [...new Set(out[k])];
  out.counts = Object.fromEntries(Object.entries(out).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, v.length]));
  return out;
};

const app = await start();
const report = {};
for (const sz of sizes) {
  const [w, h] = sz.split('x').map(Number);
  const dir = `${OUT}/shots-${label}/${sz}`; mkdirSync(dir, { recursive: true });
  const { p, ctx, errors } = await page(app, w, h, { save, phone: w <= 600 || (h <= 500 && w <= 950) });
  await p.waitForTimeout(6000); await closeAll(p); await p.waitForTimeout(500); await closeAll(p);
  report[sz] = {};
  for (const [nm, fn] of Object.entries(SCREENS)) {
    if (only && !only.includes(nm)) continue;
    try {
      await p.evaluate(() => { try { __idle.ui.closePanel(); } catch {} try { __idle.ui.closeModal(); } catch {} document.querySelectorAll('.wb-overlay [data-action="wb-close"], .wb-overlay .wb-close').forEach((b) => b.click()); document.querySelectorAll('[data-action="events-close"]').forEach((b) => b.click()); });
      await p.waitForTimeout(300);
      const r = await fn(p); await p.waitForTimeout(900);
      await p.screenshot({ path: `${dir}/${nm}.png` });
      const pr = await p.evaluate(probe);
      report[sz][nm] = { opened: r !== false, tab: await p.evaluate(() => __idle.ui.tab), ...pr };
      console.log(sz, nm, r === false ? '(élément non trouvé)' : '', JSON.stringify(pr.counts));
    } catch (e) { report[sz][nm] = { error: String(e).slice(0, 200) }; console.log(sz, nm, 'ERREUR', String(e).slice(0, 120)); }
  }
  report[sz].errors = errors;
  await ctx.close();
}
writeFileSync(`${OUT}/responsive-${label}.json`, JSON.stringify(report, null, 1));
await app.close();
