import { startApp, openGame, openTab, ALL_TABS, listModes, clickMode } from '/home/user/idleproject/tools/lib-1013.mjs';
import { writeFileSync } from 'node:fs';
const W=process.env.OUT ?? '/tmp/gold-1031'; import { mkdirSync } from 'node:fs'; mkdirSync(W,{recursive:true});
const tag = process.argv[2]; process.env.PHONE_DPR='2.625';
const SIZES = (process.argv[3] ?? '412x915,1920x1080').split(',').map(x=>x.split('x').map(Number));
const app = await startApp(); const rep = {};
const scan = () => {
    const VERBRE = /(acheter|améliorer|entrer|lancer|ouvrir|réclamer|récupérer|équiper|invoquer|gagner|apprendre|forger|fabriquer|fusionner|renforcer|combattre|partir|envoyer|choisir|activer|renaître|renaitre|jouer|commencer|affronter|collecter|recruter|débloquer|aller|voir|utiliser|vendre|mettre|accepter|valider|confirmer|essayer|continuer|déployer|attaquer|défier|recommencer|reprendre|prendre|tenter|ajouter|construire|assigner|payer|nourrir|libérer|terminer|rejoindre|changer|retirer|répéter|tout acheter|renaî|tirer|relancer|monter|dépenser|évoluer|éveiller|cuisiner|miser|chasser|explorer|trouver|ramasser|encaisser)/i;
    const isGold = (e) => { const cs=getComputedStyle(e); const s=cs.backgroundImage+' '+cs.backgroundColor; return [...s.matchAll(/rgba?\((\d+), (\d+), (\d+)/g)].some(m=>+m[1]>200&&+m[2]>140&&+m[3]<140); };
    const roots=[...document.querySelectorAll('#panel, #modal:not(.hidden), .unit-pop, #panel-foot, .gold-dock, .m-btn-gold, .btn-gold')];
    const seen=new Set(); const res={main:[],price:[],dis:[],chip:[]};
    for (const r of roots) for (const b of r.querySelectorAll('button, a.btn, [data-action]')) {
      if (seen.has(b)) continue; seen.add(b); const bb=b.getBoundingClientRect(); if (bb.width<20||bb.height<20||!b.offsetParent) continue;
      if (!isGold(b)) continue; const t=b.textContent.trim().replace(/\s+/g,' ').slice(0,28);
      const price = b.matches('.m-buy, .upg-buy .btn, .cost-wrap .btn'); const chip=b.matches('[data-action="talent-sel"], [data-action="companion-sel"], .chip-btn, .m-chip, [role=tab], .m-mode, .on, .active, [aria-pressed]');
      (price?res.price:chip?res.chip:(b.disabled?res.dis:res.main)).push(t+' ['+Math.round(bb.height)+'px'+(price||chip||b.disabled||VERBRE.test(t)?'':' SANS VERBE')+']');
    } return res; };
for (const [w,h] of SIZES) {
  const g = await openGame(app,'endgame',w,h); const p=g.page; const out=[];
  for (const t of ALL_TABS) {
    if (!(await openTab(p,t))) continue;
    const modes = await listModes(p); const shots=[{n:t}];
    const list=[null, ...modes.slice(1,6)];
    for (const md of list) {
      if (md && !(await clickMode(p,md))) continue;
      const name = t+(md?'-'+md.label.replace(/[^a-zA-Z0-9]+/g,'_').slice(0,12):'');
      await p.waitForTimeout(900); const r = await p.evaluate(scan);
      out.push({ name, ...r });
      if (process.env.SHOTS) await p.screenshot({ path:`${W}/${tag}-${w}-${name}.png` });
    }
  }
  rep[w]=out; console.log(w, 'erreurs', g.jsErrors.slice(0,3));
  await g.ctx.close();
}
writeFileSync(`${W}/gold-${tag}.json`, JSON.stringify(rep,null,1));
for (const w of Object.keys(rep)) { const bad=rep[w].filter(r=>r.main.length!==1); console.log(w, rep[w].length,'écrans;', bad.length,'sans exactement 1 doré'); for (const r of bad) console.log('  ',r.name, JSON.stringify(r.main)); }
await app.close();
