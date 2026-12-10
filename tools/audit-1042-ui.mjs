// v10.42 (audit v10.41, B-12, J-3, défaut v10.40 « ? » / Records) : vérification dans le vrai jeu, 390×844, 360×640 et 1366×768.
// Usage : node tools/audit-1042-ui.mjs   (captures dans docs/captures-v10.42/, sortie 0 si tout va bien)
import { mkdir } from 'node:fs/promises';
import { startApp, openGame, openTab } from './lib-1013.mjs';

const OUT = 'docs/captures-v10.42';
await mkdir(OUT, { recursive: true });
const app = await startApp();
const fails = [];
const check = (ok, msg) => { console.log(`${ok ? 'OK ' : 'KO '} ${msg}`); if (!ok) fails.push(msg); };
const rect = (el) => el && { l: el.left, t: el.top, r: el.right, b: el.bottom };

for (const [w, h] of [[390, 844], [360, 640], [1366, 768]]) {
  const phone = w <= 600;
  const tag = `${w}x${h}`;
  const g = await openGame(app, 'endgame', w, h);
  const p = g.page;
  // 1. pastilles de l'icône Héros (B-12) : rien ne recouvre l'icône (phone) / ni la pastille ni la flèche ne la touchent
  const nav = await p.evaluate(() => {
    const b = document.querySelector('#tabs > button[data-menu="hero"]');
    const ic = b.querySelector('img.px, img'); const r = (e) => { const q = e.getBoundingClientRect(); return { l: q.left, t: q.top, r: q.right, b: q.bottom, w: q.width }; };
    const out = { icon: r(ic), badges: [] };
    for (const c of b.children) { if (c === ic || c.tagName === 'SPAN' || c.classList.contains('hidden')) continue; const q = r(c); if (q.w > 1) out.badges.push({ cls: c.className, ...q }); }
    return out;
  });
  const hit = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
  console.log(JSON.stringify(nav)); check(nav.badges.every((bd) => !hit(bd, nav.icon)), `${tag} Héros : pastilles hors de l'icône (${nav.badges.map((x) => x.cls.split(' ')[0]).join(', ') || 'aucune visible'})`);
  await p.screenshot({ path: `${OUT}/nav-${tag}.png`, clip: { x: 0, y: h - 110, width: w, height: 110 } });

  // 2. fiche d'objet
  await openTab(p, 'inventory');
  // le jeu peut avoir équipé ou recyclé les objets du sac tout seul : sans objet du sac, on ouvre la fiche d'un objet porté (pas de ligne avant » après à contrôler)
  const hasBag = await p.waitForSelector('[data-action="select-item"]', { timeout: 8000 }).then(() => true, () => false);
  if (!hasBag) { console.log(`--  ${tag} sac vide : fiche d'un objet porté, contrôle des lignes en % ignoré`); await p.evaluate(() => [...document.querySelectorAll('[data-action="eq-slot"]')].find((b) => b.getBoundingClientRect().width > 0 && !/slot_empty/.test(b.innerHTML))?.click()); await p.waitForTimeout(900); }
  // un objet du sac qui change quelque chose pour le héros (au moins une ligne avant » après)
  const nTiles = !hasBag ? 0 : await p.evaluate(() => [...document.querySelectorAll('[data-action="select-item"]')].filter((b) => b.getBoundingClientRect().width > 0).length);
  let anyRows = false;
  for (let k = 0; k < Math.max(1, nTiles); k++) {
    await p.evaluate((k) => [...document.querySelectorAll('[data-action="select-item"]')].filter((b) => b.getBoundingClientRect().width > 0)[k]?.click(), k);
    await p.waitForTimeout(900);
    if (await p.evaluate(() => document.querySelectorAll('.em-ba-pct').length > 0)) { anyRows = true; break; }
  }
  if (phone) {
    const s = await p.evaluate(() => {
      const sh = document.querySelector('#eq-sheet'); const r = sh.getBoundingClientRect();
      const btns = [...sh.querySelectorAll('button.m-btn, button.m-btn-gold')].filter((b) => b.getBoundingClientRect().width > 0 && !b.closest('.em-menu') && !b.closest('.m-title'));
      const rows = [...sh.querySelectorAll('.em-ba-pct')].map((e) => ({ down: Boolean(e.querySelector('.em-d.down')), txt: e.textContent.replace(/\s+/g, ' ').trim(), col: getComputedStyle(e.querySelector('.em-d')).color }));
      const closeVisible = [...document.querySelectorAll('#panel-close, #eq-sheet .m-close')].filter((b) => b.getBoundingClientRect().width > 0 && getComputedStyle(b).display !== 'none').length;
      return { top: r.top, bottom: r.bottom, vh: innerHeight, n: btns.length, rows, closeVisible, scrollH: sh.querySelector('.em-sheet-scroll').getBoundingClientRect().height };
    });
    check(s.top >= s.vh * 0.28 && s.top <= s.vh * 0.5, `${tag} fiche à mi-hauteur : haut à ${Math.round(s.top)} px sur ${s.vh}`);
    check(s.closeVisible === 1, `${tag} un seul ✕ visible (${s.closeVisible})`);
    check(!anyRows || s.scrollH >= 4 * 40, `${tag} zone de chiffres : ${Math.round(s.scrollH)} px (au moins 4 lignes)`);
    check(s.n <= 3, `${tag} fiche : ${s.n} boutons au plus 3`);
    check((!anyRows || s.rows.length > 0) && s.rows.every((r) => /[▲▼]/.test(r.txt) && !/×/.test(r.txt.split(/[▲▼]/)[1] ?? '')), `${tag} lignes avant » après en % (${s.rows.length})`);
    const combat = await p.evaluate(() => { const c = document.querySelector('#game, #stage, canvas'); const q = c?.getBoundingClientRect(); const sh = document.querySelector('#eq-sheet').getBoundingClientRect(); return q ? { bottom: q.bottom, top: q.top, sheet: sh.top } : null; });
    check(combat && combat.top < combat.sheet - 100, `${tag} le combat reste visible au-dessus de la fiche`);
    await p.screenshot({ path: `${OUT}/fiche-objet-${tag}.png` });
    await p.evaluate(() => document.querySelector('#eq-sheet [data-action="item-more"]')?.click());
    await p.waitForTimeout(500);
    await p.screenshot({ path: `${OUT}/fiche-objet-menu-${tag}.png` });
    // objet porté : même hauteur de zone de chiffres (3 lignes complètes au moins, 120 px)
    await p.evaluate(() => document.querySelector('#eq-sheet [data-action="close-sheet"]')?.click());
    await p.waitForTimeout(500);
    const worn = await p.evaluate(() => { const b = [...document.querySelectorAll('[data-action="eq-slot"]')].find((x) => x.getBoundingClientRect().width > 0 && !/slot_empty/.test(x.innerHTML)); if (!b) return false; b.click(); return true; });
    await p.waitForTimeout(900);
    if (worn) {
      const wz = await p.evaluate(() => { const sh = document.querySelector('#eq-sheet'); if (!sh) return { top: 0, h: 0, n: 0, vh: innerHeight, none: true }; const r = sh.getBoundingClientRect(); return { top: r.top, h: sh.querySelector('.em-sheet-scroll')?.getBoundingClientRect().height ?? 0, n: [...sh.querySelectorAll('button.m-btn, button.m-btn-gold')].filter((b) => b.getBoundingClientRect().width > 0 && !b.closest('.em-menu') && !b.closest('.m-title')).length, vh: innerHeight }; });
      check(wz.h >= 120, `${tag} objet porté : zone de chiffres ${Math.round(wz.h)} px (sheet à ${Math.round(wz.top)}/${wz.vh})`);
      check(wz.n <= 3, `${tag} objet porté : ${wz.n} boutons`);
      await p.screenshot({ path: `${OUT}/fiche-objet-porte-${tag}.png` });
    }
  } else {
    const d = await p.evaluate(() => { const rows = [...document.querySelectorAll('.em-ba-pct')]; return { n: rows.length, ok: rows.every((e) => /[▲▼]/.test(e.textContent)) }; });
    check((!anyRows || d.n > 0) && d.ok, `${tag} PC : fiche avec avant » après en % (${d.n} lignes)`);
    await p.screenshot({ path: `${OUT}/fiche-objet-${tag}.png` });
  }

  const fg = await p.evaluate(() => Math.min(99, ...[...document.querySelectorAll('.fusion-gauge .fg-text')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => parseFloat(getComputedStyle(e).fontSize))));
  check(fg >= 12, `${tag} jauge de fusion : texte ${fg === 99 ? 'absent' : fg + ' px'}`);
  // 3. « ? » et Records de la fiche Héros
  const ok = await openTab(p, 'hero');
  await p.waitForTimeout(500);
  const rec = await p.evaluate(() => {
    const b = [...document.querySelectorAll('[data-action="hero-tab"]')].find((x) => x.dataset.value === 'records');
    if (!b) return null; const q = b.getBoundingClientRect();
    const pts = [[q.left + 6, q.top + q.height / 2], [q.left + q.width / 2, q.top + q.height / 2], [q.right - 6, q.top + q.height / 2]];
    return pts.every(([x, y]) => { const e = document.elementFromPoint(x, y); return e && b.contains(e); });
  });
  check(ok && rec === true, `${tag} fiche Héros : l'onglet Records est entièrement touchable (rien ne le cache)`);
  await p.screenshot({ path: `${OUT}/heros-records-${tag}.png` });
  check(g.jsErrors.length === 0, `${tag} 0 erreur JavaScript ${g.jsErrors.join(' | ')}`);
  await g.ctx.close();
}
await app.close();
console.log(fails.length ? `ÉCHEC : ${fails.length}` : 'TOUT VA BIEN');
process.exit(fails.length ? 1 : 0);
