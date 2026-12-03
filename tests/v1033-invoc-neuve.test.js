// v10.33.0 (D.1) : Invocation au téléphone en partie neuve (boss du monde 1 battu) : la raison sous les boutons
// vise le bouton grisé, dans la monnaie qu'il affiche (pas « Il te manque 1 ticket pour ×1 » quand ×1 se paie en gemmes).
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const ctx2d = new Proxy({}, { get: (t, k) => (k === 'getImageData' || k === 'createImageData' ? (x, y, w = 1, h = 1) => ({ data: new Uint8ClampedArray(Math.max(1, (w | 0) * (h | 0)) * 4), width: w, height: h }) : k === 'measureText' ? () => ({ width: 1 }) : k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx2d, toDataURL: () => 'data:' }) };
const { createNewState: newState } = await import('../src/core/state.js');
const { mPayOne } = await import('../src/ui/panels/summon.js');
const plain = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('D.1 neuve : gemmes seulement, ×1 en gemmes, la raison parle du ×10', () => {
  const st = newState(); st.gems = 320; st.economy.wallet.ticketLimited = 0;
  const t = plain(mPayOne(st, 'limited'));
  assert.match(t, /Il te manque 1 030 gemmes pour ×10/, 'manque exact, en gemmes (le ×10 montre son prix en gemmes)');
  assert.match(mPayOne(st, 'limited'), /data-value="10" data-currency="gems"/);
  assert.doesNotMatch(t, /pour ×1\b/, 'le ×1 se paie : pas de raison pour lui');
  assert.match(t, /pour ×10/);
  assert.match(mPayOne(st, 'limited'), /data-value="1" data-currency="gems"/);
});

test('D.1 neuve : 1 ticket, ×1 prend le ticket, la raison vise ×10', () => {
  const st = newState(); st.gems = 90; st.economy.wallet.ticketLimited = 1;
  const h = mPayOne(st, 'limited');
  assert.match(h, /data-value="1" data-currency="ticketLimited"/);
  assert.match(plain(h), /9 tickets pour ×10/);
});

test('D.1 neuve : PC, la bulle « Nouveau : Gemmes » part quand un panneau s\'ouvre ; téléphone non concerné', async () => {
  const { resBubbleHidden } = await import('../src/ui/learn.js');
  const pc = { root: { classList: { contains: () => false } } };
  assert.equal(resBubbleHidden({ ...pc, tab: null }), false);
  assert.equal(resBubbleHidden({ ...pc, tab: 'summon' }), true);
  assert.equal(resBubbleHidden({ root: { classList: { contains: (c) => c === 'm-phone' } }, tab: 'summon' }), false);
});

// v10.33.1 : rendu réel (navigateur), 4 tailles × 3 états d'un débutant qui vient de battre le boss du monde 1.
test('D.1 neuve, rendu réel : un bouton par tirage, ×1 et ×10 visibles sans défiler, raison juste, rien par-dessus', { timeout: 300000 }, async () => {
  const { startApp, openGame, openTab, closeAll } = await import('../tools/lib-1013.mjs');
  const app = await startApp();
  const fails = [];
  try {
    for (const [w, h] of [[1920, 1080], [1366, 768], [390, 844], [360, 800]]) {
      const g = await openGame(app, 'new', w, h);
      for (const [name, gems, tk, want] of [['debut', 320, 3, ['ticketLimited', 'ticketLimited', /7 tickets pour ×10/]], ['1ticket', 90, 1, ['ticketLimited', 'ticketLimited', /9 tickets pour ×10/]], ['gemmes', 320, 0, ['gems', 'gems', /^Il te manque \d{1,3}(?: \d{3})? gemmes pour ×10/]]]) {
        await g.page.evaluate(([gems, tk]) => {
          const s = __idle.state; s.stage = 21; s.maxStage = Math.max(s.maxStage ?? 1, 21);
          s.records ??= {}; s.records.bestStage = Math.max(s.records.bestStage ?? 1, 21); s.records.bossesDefeated = Math.max(s.records.bossesDefeated ?? 0, 1);
          s.unlocks ??= { done: [], base: {} };
          for (const id of ['equipment', 'upgrades', 'skills', 'companion', 'forge']) if (!s.unlocks.done.includes(id)) s.unlocks.done.push(id);
          s.gems = gems; s.economy ??= {}; s.economy.wallet ??= {}; s.economy.wallet.ticketLimited = tk; s.autoAdvance = false;
        }, [gems, tk]);
        await g.page.waitForTimeout(800); await closeAll(g.page);
        assert.ok(await openTab(g.page, 'summon'), `${w}x${h} ${name} : Invocation ouverte`);
        const r = await g.page.evaluate(() => {
          const box = (e) => e?.getBoundingClientRect();
          const rows = [...document.querySelectorAll('#panel .m-sum-row')].filter((e) => box(e).height > 0);
          const btns = [...document.querySelectorAll('#panel .m-sum-row.one > button')];
          const tabs = box(document.querySelector('#tabs')); const bottom = tabs && tabs.top > innerHeight / 2 && tabs.width > tabs.height ? tabs.top : innerHeight;
          const body = document.querySelector('#panel-body');
          const why = document.querySelector('#panel .m-sum-row.one + .why-off');
          const over = (a, b) => a && b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
          const vis = (e) => { const b = box(e); return b.width > 2 && b.height > 2 && getComputedStyle(e).visibility !== 'hidden'; };
          const boost = document.querySelector('#boost-group'), auto = document.getElementById('auto-toggle');
          return {
            rows: rows.length, cur: btns.map((b) => b.dataset.currency), text: btns.map((b) => b.textContent.replace(/\s+/g, ' ').trim()),
            inView: btns.length === 2 && btns.every((b) => { const x = box(b); return x.top >= 0 && x.bottom <= bottom + 1 && x.right <= innerWidth + 1; }) && (body?.scrollTop ?? 0) === 0,
            clipped: btns.some((b) => b.scrollWidth > b.clientWidth + 1),
            pcScroll: !document.querySelector('#app.m-phone') && body && body.scrollHeight > body.clientHeight + 2,
            whyOut: why && (() => { const a = box(why), c = box(why.closest('.m-card') ?? why.parentElement); return a.right > c.right + 1 || a.left < c.left - 1 || a.bottom > bottom + 1 || why.scrollWidth > why.clientWidth + 1 || [...why.children].some((k) => box(k).right > c.right + 1 || box(k).bottom > bottom + 1); })(),
            why: why?.textContent.replace(/\s+/g, ' ') ?? '', whyOver: btns.some((b) => over(box(b), box(why))),
            cards: [...document.querySelectorAll('.res-bubble, .learn-card, .howto-card')].filter(vis).length,
            beh: !document.querySelector('#app.m-phone') && [...document.querySelectorAll('.beh-card')].filter(vis).length,
            hud: boost && auto && vis(boost) && vis(auto) && over(box(boost), box(auto)),
          };
        });
        const tag = `${w}x${h} ${name}`;
        if (r.rows !== 1) fails.push(`${tag} : ${r.rows} rangées de boutons`);
        if (r.cur.join() !== want.slice(0, 2).join()) fails.push(`${tag} : monnaies ${r.cur} (attendu ${want.slice(0, 2)})`);
        if (!r.inView) fails.push(`${tag} : ×1/×10 pas visibles sans défiler`);
        if (r.clipped) fails.push(`${tag} : texte de bouton coupé ${r.text}`);
        if (r.pcScroll) fails.push(`${tag} : le panneau PC défile`);
        if (!want[2].test(r.why) || /pour ×1\b/.test(r.why)) fails.push(`${tag} : raison « ${r.why} »`);
        if (r.whyOut) fails.push(`${tag} : la raison sort de sa carte ou passe sous la barre`);
        if (r.whyOver) fails.push(`${tag} : la raison recouvre les boutons`);
        if (r.cards) fails.push(`${tag} : ${r.cards} carte(s) sur l'écran`);
        if (r.beh) fails.push(`${tag} : carte « Nouveau : … » d'un monstre sur l'écran ouvert`);
        if (r.hud) fails.push(`${tag} : « Reste sur l'étape » recouvre le chip des boosts`);
        await g.page.evaluate(() => { try { __idle.ui.closePanel(); } catch { /* rien */ } });
      }
      await g.ctx.close();
    }
  } finally { await app.close(); }
  assert.deepEqual(fails, []);
});
