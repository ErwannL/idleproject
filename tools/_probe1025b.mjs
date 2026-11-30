import { startApp, openGame, openTab } from './lib-1013.mjs';
const app = await startApp();
const g = await openGame(app, 'endgame', 1366, 768);
for (const t of process.argv[2].split(',')) { await openTab(g.page, t);
  console.log(t, JSON.stringify(await g.page.evaluate(() => {
    const out=[]; const walk=(e,d)=>{ if(d>5) return; for(const c of e.children){ const r=c.getBoundingClientRect(); if(r.height<8) continue; const s=getComputedStyle(c);
      out.push(' '.repeat(d)+c.tagName.toLowerCase()+'.'+c.className.toString().split(' ').slice(0,3).join('.')+` ${Math.round(r.top)}-${Math.round(r.bottom)} ${s.overflowY!=='visible'?s.overflowY:''} ${s.position!=='static'?s.position:''} sh${c.scrollHeight}/ch${c.clientHeight}`); if (c.children.length<12) walk(c,d+1);} };
    walk(document.getElementById('panel-body'),0); return out.slice(0,45); }), null, 0).replace(/","/g,'\n')); }
await g.ctx.close(); await app.close();
