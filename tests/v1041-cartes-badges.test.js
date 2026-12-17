// v10.41 : cartes Compagnons et Familiers (PC et téléphone), mesurées dans le vrai navigateur à 1920 x 1080, 1366 x 768 et 390 x 844 :
// aucun badge (« Niv. », « Équipe », « ! ») ni aucun nom ne recouvre la case du dessin ; chaque nom tient dans sa carte avec au moins 4 px
// de marge ; badges et noms font au moins 12 px ; le dessin tient dans sa case ; à 1366 x 768 il fait au moins 48 px de haut.
import test from 'node:test';
import assert from 'node:assert/strict';

const MARGE = 4;

// Mesures faites dans la page : une liste de défauts en texte (vide = tout va bien) + le nombre de cartes vues.
const mesure = (phone, minH = 0) => ({ phone, minH, sel: phone
  ? { card: '.mt-comp .mt-ucard:not(.unowned)', pic: '.mt-art', badges: '.mt-lvl, .mt-in, .mt-bang', name: '.mt-name' }
  : { card: '.dc-grid > .dc-card:not(.locked)', pic: '.dc-pic', badges: '.dc-lv, .dc-in, .dc-bang', name: '.dc-name' } });

function dansLaPage({ sel, minH }) {
  const defauts = [];
  const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
  const cards = [...document.querySelectorAll(sel.card)];
  for (const card of cards) {
    const nom = card.querySelector(sel.name)?.textContent.replace(/­/g, '').trim() || card.getAttribute('aria-label');
    const cr = card.getBoundingClientRect(); const pic = card.querySelector(sel.pic); const pr = pic.getBoundingClientRect();
    for (const b of card.querySelectorAll(sel.badges)) {
      const br = b.getBoundingClientRect();
      if (br.width && hit(br, pr)) defauts.push(`${nom} : le badge « ${b.textContent.trim() || '!'} » recouvre la case du dessin`);
      const fs = parseFloat(getComputedStyle(b).fontSize); if (br.width && fs < 12) defauts.push(`${nom} : badge à ${fs} px`);
    }
    const n = card.querySelector(sel.name); const range = document.createRange(); range.selectNodeContents(n);
    const fs = parseFloat(getComputedStyle(n).fontSize); if (fs < 12) defauts.push(`${nom} : nom à ${fs} px`);
    for (const r of range.getClientRects()) {
      if (hit(r, pr)) defauts.push(`${nom} : le nom recouvre la case du dessin`);
      if (r.left < cr.left + 4 - 0.5 || r.right > cr.right - 4 + 0.5) defauts.push(`${nom} : le nom touche le bord de la carte (marge ${Math.round(Math.min(r.left - cr.left, cr.right - r.right))} px)`);
    }
    if (n.scrollWidth > n.clientWidth + 1) defauts.push(`${nom} : nom coupé`);
    for (const img of pic.querySelectorAll('img')) {
      const ir = img.getBoundingClientRect();
      if (ir.width && ir.height < minH) defauts.push(`${nom} : dessin de ${Math.round(ir.height)} px de haut (au moins ${minH})`);
      if (ir.width && (ir.left < pr.left - 0.5 || ir.right > pr.right + 0.5 || ir.top < pr.top - 0.5 || ir.bottom > pr.bottom + 0.5)) defauts.push(`${nom} : le dessin sort de sa case`);
    }
  }
  return { n: cards.length, defauts };
}

test('v10.41 : badges et noms hors de la case du dessin, nom avec 4 px de marge (1920, 1366, 390)', { timeout: 300000 }, async () => {
  const { startApp, openGame, openTab, closeAll } = await import('../tools/lib-1013.mjs');
  const app = await startApp();
  try {
    for (const [w, h] of [[1920, 1080], [1366, 768], [390, 844]]) {
      const g = await openGame(app, 'endgame', w, h);
      await openTab(g.page, 'companions');
      for (const [tab, attendu] of [['ally', 9], ['pet', 11]]) {
        // v10.48 : appui complet (pointerdown / pointerup puis click), comme un joueur : un .click() seul laissait le panneau
        // se redessiner après le délai normal (1 s), après l'attente de 600 ms (« 9 cartes vues, 11 attendues » sur la CI).
        await g.page.evaluate((t) => { const b = document.querySelector(`[data-action="comp-tab"][data-value="${t}"]`); if (!b) return;
          for (const type of ['pointerdown', 'pointerup']) b.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, isPrimary: true })); b.click(); }, tab);
        await closeAll(g.page);
        await g.page.waitForTimeout(600);
        const r = await g.page.evaluate(dansLaPage, mesure(w < 600, w === 1366 ? 48 : 0));
        assert.equal(r.n, attendu, `${w}x${h} ${tab} : ${r.n} cartes vues, ${attendu} attendues`);
        assert.deepEqual(r.defauts, [], `${w}x${h} ${tab}`);
      }
      assert.deepEqual(g.jsErrors, [], `${w}x${h} : erreurs JavaScript`);
      await g.ctx.close();
    }
  } finally { await app.close(); }
});
