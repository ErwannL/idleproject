// v10.39.0 (partie C) : Ysolde et Nouki dans le vrai jeu (fiche Compagnons au niveau 1 et 20, page du Festival des Aurores).
//   node tools/art/pixellab1039/ysolde/capture.mjs avant|apres [dossier]
// « apres » simule la déclaration des nouvelles images (faite par l'agent 4 dans src/data/hd-px.js et ui/common.js) en
// servant ces deux fichiers modifiés à la volée : aucun fichier du dépôt n'est changé par ce script.
// Partie : tests/fixtures/endgame.json + Ysolde et Nouki possédés ; date : 15/12/2026 (Festival ouvert).
import { mkdir, writeFile } from 'node:fs/promises';
import { startApp, closeAll } from '../../../lib-1013.mjs';

const mode = process.argv[2] === 'apres' ? 'apres' : 'avant';
const OUT = process.argv[3] ?? '_prompt-v10.39/captures/compagnons-ysolde-nouki';
const SIZES = [[1920, 1080], [1366, 768], [390, 844], [347, 768]];
const KEYS = ['ally_aurora_blade', 'ally_snow_hunter'];

const act = (page, action, value = '') => page.evaluate(([a, v]) => {
  const b = document.createElement('button'); b.dataset.action = a; b.dataset.value = v;
  (document.querySelector('#panel-body') ?? document.querySelector('.fest-hub') ?? document.querySelector('#app')).appendChild(b); b.click(); b.remove();
}, [action, value]);

async function open(app, w, h, level) {
  const phone = w <= 600;
  const ctx = await app.browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...(phone ? { isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  if (mode === 'apres') {
    await page.route('**/src/data/hd-px.js', async (route) => {
      const r = await route.fetch(); let body = await r.text();
      body = body.replace("export const HD_PX = new Set([", `export const HD_PX = new Set([${KEYS.map((k) => `'${k}', `).join('')}`);
      await route.fulfill({ response: r, body });
    });
    await page.route('**/src/ui/common.js', async (route) => {
      const r = await route.fetch(); let body = await r.text();
      body = body.replace("if (unit.festival) return null;", "if (unit.festival && unit.kind !== 'ally') return null;");
      await route.fulfill({ response: r, body });
    });
  }
  await page.clock.install({ time: new Date(2026, 11, 15, 15) });
  // Niveau 1 : tous les compagnons ramenés au niveau 1 (le niveau d'équipe suit le plus haut niveau possédé).
  const owned = Object.fromEntries(Object.entries(app.fixture.companions.owned).map(([id, o]) => [id, level === 1 ? { ...o, level: 1 } : o]));
  const save = { ...app.fixture, companions: { ...app.fixture.companions, owned: { ...owned, aurora_blade: { stars: 3, level }, snow_hunter: { stars: 3, level } } } };
  await page.addInitScript((s) => { if (!sessionStorage.getItem('audit')) { localStorage.setItem('idle-rpg.save', s); sessionStorage.setItem('audit', '1'); } }, JSON.stringify(save));
  await page.goto(app.url);
  await page.waitForFunction(() => window.__idle?.ui, null, { timeout: 30000 });
  await page.clock.runFor(6000);
  await page.addStyleTag({ content: '[class*="tuto"], .tour { display: none !important; }' });
  await closeAll(page);
  return { ctx, page, errors };
}

const app = await startApp();
await mkdir(OUT, { recursive: true });
const report = [];
try {
  for (const [w, h] of SIZES) {
    for (const level of [1, 20]) {
      const { ctx, page, errors } = await open(app, w, h, level);
      await page.evaluate(() => window.__idle.ui.openTab('companions'));
      await page.clock.runFor(1500); await closeAll(page);
      for (const id of ['aurora_blade', 'snow_hunter']) {
        await act(page, 'companion-sel', id);
        await page.clock.runFor(1200); await closeAll(page);
        await page.waitForTimeout(400);
        const info = await page.evaluate(() => [...document.querySelectorAll('#panel img')].filter((i) => /aurora_blade|snow_hunter|rose_blade|elf_archer/.test(i.src) || i.closest('.dc-art-in, .eq-art, .ep-art'))
          .map((i) => ({ src: i.src.replace(/^.*?assets/, 'assets'), ok: i.complete && i.naturalWidth > 0, w: Math.round(i.getBoundingClientRect().width), h: Math.round(i.getBoundingClientRect().height) })));
        report.push({ mode, size: `${w}x${h}`, level, id, imgs: info });
        await page.screenshot({ path: `${OUT}/${mode}-compagnons-${id}-nv${level}-${w}x${h}.png` });
      }
      if (level === 20) {
        await closeAll(page);
        await page.evaluate(() => window.__idle.ui.openTab('event'));
        await page.clock.runFor(1500); await closeAll(page);
        await page.waitForTimeout(500);
        const src = await page.evaluate(() => document.querySelector('.au-ysolde img')?.getAttribute('src') ?? null);
        report.push({ mode, size: `${w}x${h}`, page: 'festival', ysolde: src });
        await page.screenshot({ path: `${OUT}/${mode}-festival-${w}x${h}.png` });
      }
      report.push({ mode, size: `${w}x${h}`, level, errors });
      await ctx.close();
    }
  }
} finally {
  await writeFile(`${OUT}/${mode}-rapport.json`, JSON.stringify(report, null, 1));
  await app.close();
}
console.log(JSON.stringify(report.filter((r) => r.errors?.length || r.page || r.imgs?.some((i) => !i.ok)), null, 1));
