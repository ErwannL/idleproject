// v10.23 lot C-2 : fenêtre du World Boss du mois (core/event-boss.js). Une seule fenêtre (modale) pour PC et téléphone :
// elle n'ajoute aucune règle de mise en page aux écrans existants (styles limités à `.eb14`, dans la modale).
//   barre des PV du mois (repères 66 % et 33 %), phase, essais du jour, attaques, paliers de contribution, classement local.
// Dessins pas encore faits : la case dit « Dessin à faire » (le combat montre la silhouette), jamais un faux dessin.
// Actions : fest-boss14 (ouvrir), fest-boss14-fight, fest-boss14-tier (value = palier), fest-boss14-rank (classement).
import { eventBossStatus } from '../core/event-boss.js';
import { escapeHtml, formatNumber, rewardIcons } from './common.js';
import { currentFest } from '../core/fest.js';
import { bossArt } from './fest-hub.js';
import { festGive } from './panels/event.js';

const CSS = `<style>
.eb14{max-width:520px;margin:0 auto}
.eb14 h2{margin:0 0 2px}
.eb14-sub{opacity:.85;margin:0 0 8px}
.eb14-bar{position:relative;height:16px;border-radius:8px;background:#1b1d2c;overflow:hidden;border:1px solid #3a3d55}
.eb14-bar i{display:block;height:100%}
.eb14-bar b{position:absolute;top:0;bottom:0;width:2px;background:#fff8}
.eb14-row{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:6px 0}
.eb14-todo{border:1px dashed #6a6f90;border-radius:8px;padding:6px 8px;margin:8px 0;font-size:.9em;opacity:.85}
.eb14 ul{margin:4px 0 8px;padding-left:18px}
.eb14-tiers{display:grid;gap:6px;margin:6px 0}
.eb14-tier{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 6px;border-radius:6px;background:#ffffff0d}
.eb14-tier.done{opacity:.55}
.eb14-rank{width:100%;border-collapse:collapse}
.eb14-scene{position:relative;height:200px;margin:6px 0;border-radius:10px;overflow:hidden;background:#0b1124 center/cover no-repeat;border:1px solid #3a3d55}
.eb14-scene .fh-boss-art{position:absolute;right:4%;bottom:0;height:96%;width:auto;aspect-ratio:1;background-repeat:no-repeat;background-size:900% 100%;image-rendering:pixelated}
.eb14-icons{display:grid;grid-template-columns:repeat(auto-fit,minmax(78px,1fr));gap:6px;margin:6px 0}
.eb14-ic{position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 2px;border-radius:8px;border:1.5px solid #3a3d55;background:#ffffff0d;color:inherit;font:inherit;cursor:pointer}
.eb14-ic:disabled{cursor:default}
.eb14-ic.ready{border-color:#4cc46a;background:#1d5a3055}
.eb14-ic.got{opacity:.6}
.eb14-ic .rw-icons{display:flex;gap:4px;align-items:center}.eb14-ic .rw-icons img{width:28px;height:28px}
.eb14-ic small{font-size:12px}
.eb14-ic i{position:absolute;top:-4px;right:-4px;width:12px;height:12px;border-radius:50%;background:#e23b3b;border:2px solid #fff}
.eb14-ic em{position:absolute;top:2px;left:4px;font-style:normal;color:#7be08a;font-weight:700}
.eb14-rank td{padding:3px 4px;border-bottom:1px solid #ffffff14}
</style>`;

export function eventBossHtml(state, view = 'main') {
  const st = eventBossStatus(state);
  if (!st) return `<div class="eb14"><h2 id="modal-title">World Boss du mois</h2><p>Pas de World Boss du mois en ce moment.</p>
    <div class="detail-actions"><button class="btn" data-action="close-modal">Fermer</button></div></div>`;
  const b = st.boss;
  const pct = st.hpMax > 0 ? Math.max(0, Math.min(100, (st.hpLeft / st.hpMax) * 100)) : 100;
  const head = `<h2 id="modal-title" style="color:${b.color}">${escapeHtml(b.name)}${st.version ? ` <small>v${st.version + 1}</small>` : ''}</h2>
    <p class="eb14-sub">${escapeHtml(b.elementName)} · ${escapeHtml(b.title)}</p>`;
  if (view === 'rank') {
    const rows = st.ranking.length
      ? st.ranking.map((r) => `<tr><td>${r.rank}</td><td class="num">${formatNumber(r.d)}</td><td>${escapeHtml(r.day)}</td></tr>`).join('')
      : '<tr><td colspan="3">Aucun essai pour l\'instant.</td></tr>';
    return `${CSS}<div class="eb14">${head}<p>Classement de tes meilleurs essais. Le classement entre joueurs viendra avec le serveur.</p>
      <table class="eb14-rank"><tbody>${rows}</tbody></table>
      <div class="detail-actions"><button class="btn" data-action="fest-boss14">Retour</button><button class="btn" data-action="close-modal">Fermer</button></div></div>`;
  }
  const phaseName = st.phase === 1 ? 'Phase 1' : `Phase ${st.phase} : ${escapeHtml(b.phases[st.phase === 2 ? 66 : 33].name)}`;
  const todo = b.drawn ? '' : '<div class="eb14-todo">Dessin à faire (assets/world-boss/' + escapeHtml(b.id) + '/) : le combat montre sa silhouette.</div>';
  // v10.24 lot 4 : paliers de contribution en icônes (pastille rouge = prêt, coche = récupéré).
  const tiers = st.tiers.map((t) => `<button type="button" class="eb14-ic${t.claimed ? ' got' : t.ready ? ' ready' : ''}" data-action="fest-boss14-tier" data-value="${t.at}" ${t.ready && !t.claimed ? '' : 'disabled'} title="${t.claimed ? 'Récupéré' : t.ready ? 'Récupérer' : 'À atteindre'}">
    <span class="rw-icons">${festGive(t.give)}</span><small class="num">${formatNumber(t.at)}</small>${t.ready && !t.claimed ? '<i aria-label="prêt"></i>' : ''}${t.claimed ? '<em>✓</em>' : ''}</button>`).join('');
  // v10.24 lot 4 : le boss dans son décor (dernière région de la Carte du mois, PixelLab).
  const f = currentFest();
  const decor = f?.art?.regions?.[2] ?? f?.art?.key ?? null;
  let fig = '';
  try { fig = bossArt(b.id, 'eb14-fig'); } catch { fig = ''; }
  const scene = decor ? `<div class="eb14-scene" style="background-image:url(${decor})">${fig}</div>` : '';
  const why = st.defeated ? 'Boss vaincu ce mois-ci' : !st.playing ? 'Grand événement fini' : !st.unlocked ? `Finis l'étape ${st.unlockStage} de la Carte` : st.triesLeft ? `Attaquer (${st.triesLeft}/${st.perDay})` : 'Reviens demain';
  return `${CSS}<div class="eb14">${head}${scene}${todo}
    <div class="eb14-bar" role="img" aria-label="PV restants : ${Math.round(pct)} %"><i style="width:${pct}%;background:${b.color}"></i><b style="left:66%"></b><b style="left:33%"></b></div>
    <div class="eb14-row"><span class="num">${formatNumber(st.hpLeft)} / ${formatNumber(st.hpMax)} PV</span><span>${phaseName}</span></div>
    <div class="eb14-row"><span>Tes dégâts : <b class="num">${formatNumber(st.dealt)}</b></span><span>Essais du jour : <b class="num">${st.triesLeft}/${st.perDay}</b></span></div>
    <ul>${b.attacks.map((x) => `<li>${escapeHtml(x.name)}</li>`).join('')}<li>66 % : ${escapeHtml(b.phases[66].name)}</li><li>33 % : ${escapeHtml(b.phases[33].name)}</li></ul>
    <h3>Paliers de contribution</h3>${st.scaled ? '' : '<p class="eb14-sub">Ajustés à ta force au premier essai.</p>'}
    <div class="eb14-icons">${tiers}</div>
    <div class="detail-actions"><button class="btn btn-gold" data-action="fest-boss14-fight" ${st.open && st.triesLeft ? '' : 'disabled'}>${why}</button>
      <button class="btn" data-action="fest-boss14-rank">Classement</button><button class="btn" data-action="close-modal">Fermer</button></div></div>`;
}

export function openEventBoss(ui, view = 'main') { ui.openModal(eventBossHtml(ui.state, view)); }
