// v10.45 (audit v10.43, prompt 3, points 1 et 2) : partie neuve jouée par script jusqu'au premier mur.
// Même protocole que docs/audit-v10.41/scripts/beginner.mjs : le robot touche le doigt du tutoriel, les fenêtres et le Sceau ;
// vitesse ×1 pendant 4 min réelles puis ×5. Relève (en temps de JEU, state.playSeconds) :
//  - chaque fenêtre (#modal) ouverte et son texte, chaque toast de récompense ;
//  - le conseil du boss (« Il te manque… ») : quand il apparaît, ce que fait le Sceau, et si le boss tombe ensuite.
// Usage : node tools/audit-v1045/debut.mjs 390x844 [minutes réelles = 13] ; REPO=<dossier> mesure une autre copie (avant).
import { start, page, OUT } from '../audit-v1043/common.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const [w, h] = (process.argv[2] ?? '390x844').split('x').map(Number);
const MIN = Number(process.argv[3] ?? 13);
const tag = `${process.env.TAG ?? 'apres'}-${w}x${h}`;
const dir = `${OUT}/v1045-debut`; mkdirSync(dir, { recursive: true });
const app = await start();
const { p, errors } = await page(app, w, h);
const t0 = Date.now(); let sped = false;
const bossLog = []; let lastTipKey = '';
const modals = []; const toasts = []; const seals = []; const tips = []; const stages = [];
let lastSeal = ''; let lastToast = ''; let lastMax = 0; let shots = 0;
await p.waitForTimeout(2500);
while (Date.now() - t0 < MIN * 60000) {
  await p.waitForTimeout(1500);
  const el = Math.round((Date.now() - t0) / 1000);
  if (!sped && el > 4 * 60) { await p.evaluate(() => { const s = __idle.state; s.cheats ??= {}; s.cheats.speeds = [2, 5]; s.ui.speed = 5; }); sped = true; }
  const r = await p.evaluate(() => {
    const out = { clicked: [] };
    const s = __idle.state;
    const play = Math.round(s.playSeconds ?? 0);
    const sfx = document.querySelector('.summon-fx'); if (sfx) { sfx.click(); sfx.click(); }
    const layer = document.getElementById('tuto-layer');
    const f = layer?.querySelector('.tuto-finger:not([hidden])');
    if (f && layer.target && layer.target.isConnected) { layer.target.click(); out.clicked.push('finger'); }
    const seal = document.querySelector('#next-action:not(.hidden)');
    out.seal = seal ? (document.getElementById('next-action-text')?.textContent || seal.textContent).trim().replace(/\s+/g, ' ') : '';
    const modal = document.querySelector('#modal:not(.hidden)');
    if (modal) {
      out.modal = modal.textContent.trim().replace(/\s+/g, ' ').slice(0, 110);
      const mb = [...modal.querySelectorAll('button, [data-action]')].filter((b) => b.offsetParent && /^(Super|OK|Continuer|Récupérer|Fermer|J'ai compris|Compris|Suivant|Génial|Merci|Tout récupérer|C'est parti|Allons-y|Équiper|Plus tard)/i.test(b.textContent.trim()));
      if (!f && mb.length) mb[0].click();
      else if (!f) { try { __idle.ui.closeModal(); } catch {} }
    } else if (seal && !f) { seal.click(); out.clicked.push('seal'); }
    // Le Sceau « Équiper [compagnon] : objet » ouvre la fiche : le robot touche le bouton vert (sinon il boucle, voir B-6 v10.41).
    for (const b of document.querySelectorAll('[data-action="gear-equip"]')) { if (b.offsetParent) { b.click(); out.clicked.push('gear-equip'); break; } }
    for (const b of document.querySelectorAll('[data-action="offline-claim"], .best-card.first-item button, .howto-card button, .learn-card button')) { if (b.offsetParent) { b.click(); break; } }
    out.toast = [...document.querySelectorAll('#reward-toasts > *')].map((e) => e.textContent.trim().replace(/\s+/g, ' ')).join(' | ').slice(0, 120);
    const tipCard = document.querySelector('.retry-tip');
    out.tipCard = tipCard ? tipCard.textContent.trim().replace(/\s+/g, ' ') : '';
    out.st = { play, stage: s.stage, max: s.maxStage, lvl: s.level, gold: Math.round(s.gold), dmg: s.upgrades?.damage ?? 0, tip: s.bossTip ? { ...s.bossTip } : null, retry: s.bossRetry ? { ...s.bossRetry } : null };
    return out;
  });
  const play = r.st.play;
  if (r.modal) modals.push({ play, el, text: r.modal });
  if (r.toast && r.toast !== lastToast) { toasts.push({ play, text: r.toast }); }
  lastToast = r.toast;
  if (r.seal !== lastSeal) { seals.push({ play, stage: r.st.stage, text: r.seal }); lastSeal = r.seal; }
  if (/Il te manque|Monte Dégâts|Farme/.test(r.seal) || r.tipCard) tips.push({ play, stage: r.st.stage, max: r.st.max, seal: r.seal, card: r.tipCard, tip: r.st.tip });
  { const t = r.st.tip; const key = t ? `${t.stage}|${t.losses}|${t.kind ?? ''}` : ''; if (key !== lastTipKey) { bossLog.push({ play, stage: r.st.stage, max: r.st.max, tip: t, retry: r.st.retry, seal: r.seal }); lastTipKey = key; } }
  if (r.st.max > lastMax) { stages.push({ play, max: r.st.max }); lastMax = r.st.max; }
  if (r.tipCard && shots < 3) { shots++; await p.screenshot({ path: `${dir}/${tag}-conseil-${shots}.png` }); }
}
const out = { tag, w, h, minutes: MIN, playEnd: stages.at(-1)?.play, errors, modals, toasts, seals, tips, stages, bossLog };
writeFileSync(`${dir}/${tag}.json`, JSON.stringify(out, null, 1));
const m20 = modals.filter((m) => m.play <= 1200);
console.log(JSON.stringify({ tag, finalMax: lastMax, modals20: new Set(m20.map((m) => m.text)).size, modalsAll: modals.length, tips: tips.length, errors: errors.length }));
await app.close();
