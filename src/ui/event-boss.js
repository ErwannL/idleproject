// v10.23 lot C-2 : fenêtre du World Boss du mois (core/event-boss.js). Une seule fenêtre (modale) pour PC et téléphone :
// elle n'ajoute aucune règle de mise en page aux écrans existants (styles limités à `.eb14`, dans la modale).
//   barre des PV du mois (repères 66 % et 33 %), phase, essais du jour, attaques, paliers de contribution, classement local.
// Dessins pas encore faits : la case dit « Dessin à faire » (le combat montre la silhouette), jamais un faux dessin.
// Actions : fest-boss14 (ouvrir), fest-boss14-fight, fest-boss14-tier (value = palier), fest-boss14-rank (classement).
import { eventBossStatus } from '../core/event-boss.js';
import { escapeHtml, formatNumber, rewardIcons } from './common.js';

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
  const tiers = st.tiers.map((t) => `<div class="eb14-tier${t.claimed ? ' done' : ''}"><span class="num">${formatNumber(t.at)}</span><span>${rewardIcons(t.give, 'named')}</span>
    ${t.claimed ? '<span>Récupéré</span>' : `<button class="btn${t.ready ? ' btn-gold' : ''}" data-action="fest-boss14-tier" data-value="${t.at}" ${t.ready ? '' : 'disabled'}>${t.ready ? 'Récupérer' : 'À atteindre'}</button>`}</div>`).join('');
  const why = st.defeated ? 'Boss vaincu ce mois-ci' : !st.playing ? 'Grand événement fini' : !st.unlocked ? `Finis l'étape ${st.unlockStage} de la Carte` : st.triesLeft ? `Attaquer (${st.triesLeft}/${st.perDay})` : 'Reviens demain';
  return `${CSS}<div class="eb14">${head}${todo}
    <div class="eb14-bar" role="img" aria-label="PV restants : ${Math.round(pct)} %"><i style="width:${pct}%;background:${b.color}"></i><b style="left:66%"></b><b style="left:33%"></b></div>
    <div class="eb14-row"><span class="num">${formatNumber(st.hpLeft)} / ${formatNumber(st.hpMax)} PV</span><span>${phaseName}</span></div>
    <div class="eb14-row"><span>Tes dégâts : <b class="num">${formatNumber(st.dealt)}</b></span><span>Essais du jour : <b class="num">${st.triesLeft}/${st.perDay}</b></span></div>
    <ul>${b.attacks.map((x) => `<li>${escapeHtml(x.name)}</li>`).join('')}<li>66 % : ${escapeHtml(b.phases[66].name)}</li><li>33 % : ${escapeHtml(b.phases[33].name)}</li></ul>
    <h3>Paliers de contribution</h3>${st.scaled ? '' : '<p class="eb14-sub">Ajustés à ta force au premier essai.</p>'}
    <div class="eb14-tiers">${tiers}</div>
    <div class="detail-actions"><button class="btn btn-gold" data-action="fest-boss14-fight" ${st.open && st.triesLeft ? '' : 'disabled'}>${why}</button>
      <button class="btn" data-action="fest-boss14-rank">Classement</button><button class="btn" data-action="close-modal">Fermer</button></div></div>`;
}

export function openEventBoss(ui, view = 'main') { ui.openModal(eventBossHtml(ui.state, view)); }
