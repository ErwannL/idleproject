// v10.23 lot D-1 : onglet de l'ÉVÉNEMENT SECONDAIRE dans l'écran de la fête (ui/fest-hub.js, feuille « light »).
//   - Faille dimensionnelle : l'onglet Brèche existant (ui/fest-tabs.js riftTab), actions `rift-*` inchangées ;
//   - Tour des Épreuves : étage en cours, sa règle, son gardien, récompenses tous les 5 étages, ascensions du jour.
// Dessous : les missions « Semaine 2 » du mode. Mêmes classes que les autres onglets (fh-*) : rien de propre au PC ou au
// téléphone ici, la mise en page reste celle de l'écran de la fête sur chacun. Un seul bouton doré (l'action principale).
// Classement de la quinzaine : pas encore de serveur, on le dit (« bientôt ») au lieu d'afficher un faux classement.
import { secondaryStatus, towerStatus, week2Missions } from '../core/event-tower.js';
import { EVENT_TOWER } from '../data/event-tower.js';
import { stageLabel } from '../core/combat.js';
import { escapeHtml, formatNumber, icon, img, rewardIcons } from './common.js';
import { festCoin, festGive } from './panels/event.js';
import { riftTab } from './fest-tabs.js';

export const SECONDARY_TAB_IDS = ['rift', 'tower']; // modes affichés par cet onglet (lot D-1)
// Onglet à ajouter aux onglets de la petite fête, ou null (mode pas encore jouable : Escouade, Chasse → 10.24).
export function secondaryTabDef(state, f) {
  if (f?.kind !== 'light' || !SECONDARY_TAB_IDS.includes(f.secondaryMode)) return null;
  const s = secondaryStatus(state);
  if (!s?.ready) return null;
  return { id: 'secondary', label: f.secondaryMode === 'tower' ? 'Tour' : 'Faille', art: f.secondaryMode === 'tower' ? icon('icon_tower') : 'assets/ui/art1014/fest_tab_rift.png' };
}

function week2Html(state, f) {
  const list = week2Missions(state);
  if (!list.length) return '';
  const rows = list.map((m) => {
    const pct = Math.round(Math.min(1, m.p / m.n) * 100);
    const btn = m.done ? '<span class="fh-stamp">Faite ✓</span>'
      : m.ready ? `<button type="button" class="m-btn fh-claim" data-action="fest-week2" data-value="${m.id}">Récupérer</button>` : '';
    return `<div class="fh-mission${m.done ? ' done' : ''}${m.ready ? ' ready' : ''}"><span class="fh-mission-art">${img(m.type === 'best' ? 'icon_trophy' : 'icon_star')}</span>
      <span class="fh-mission-body"><b>${escapeHtml(m.label)}</b><span class="fh-bar"><i style="width:${pct}%"></i><small class="num">${formatNumber(m.p)} / ${formatNumber(m.n)}</small></span>
        <span class="fh-mission-gift">${festCoin(f)}<b class="num">+${m.coins}</b>${festGive(m.give)}</span></span>${btn}</div>`;
  }).join('');
  return `<b class="fh-h">Semaine 2</b>${rows}`;
}

function towerHtml(state, f) {
  const t = towerStatus(state);
  if (!t) return '';
  const head = `<div class="fh-rift-head"><b class="fh-h">Tour des Épreuves</b><small>${t.floors} étages · une règle par étage · record ${t.best}/${t.floors}</small>
    <small>Ascensions : <b class="num">${t.triesLeft}/${t.perDay}</b> aujourd'hui</small></div>`;
  const rule = `<span class="fh-bigchip">${img('icon_tower')}<b>${escapeHtml(t.rule.name)}</b></span><small>${escapeHtml(t.rule.text)}</small>`;
  let main;
  if (!t.open) main = `<div class="fh-card"><span><b>Échange en cours</b><small>Les ascensions sont fermées ; les récompenses restent à récupérer.</small></span></div>`;
  else if (!t.run) {
    main = `<div class="fh-card fh-rift-start">${img('icon_tower', 'fh-rift-door')}<span><b>Étage 1 : ${escapeHtml(t.boss.name)}</b><small>Gardien niv. ${stageLabel(t.level)} · ${t.seconds} s</small>${rule}</span>
      <button type="button" class="m-btn-gold" data-action="fest-tower" data-value="start" ${t.triesLeft > 0 ? '' : 'disabled'}>${img('icon_damage')}<span>${t.triesLeft > 0 ? 'Monter (1 ascension)' : 'Plus d\'ascension aujourd\'hui'}</span></button></div>`;
  } else {
    main = `<div class="fh-card fh-rift-fight"><span class="fh-rf-info"><b>Étage ${t.floor}/${t.floors} : ${escapeHtml(t.boss.name)}</b><small>Gardien niv. ${stageLabel(t.level)} · ${t.seconds} s</small>
        <span class="fh-bigchips">${rule}</span><small>Victoire : ${festCoin(f)} +${t.coins} · gagné dans cette ascension : ${t.run.coins}</small></span>
      <button type="button" class="m-btn" data-action="fest-tower" data-value="quit">Redescendre</button>
      <button type="button" class="m-btn-gold" data-action="fest-tower" data-value="fight">${img('icon_damage')}<span>Combattre</span></button></div>`;
  }
  const miles = t.milestones.map((m) => `<div class="fh-mission${m.claimed ? ' done' : ''}${m.ready ? ' ready' : ''}"><span class="fh-mission-art">${img('icon_chest')}</span>
    <span class="fh-mission-body"><b>Étage ${m.at}</b><span class="fh-mission-gift">${rewardIcons(m.give)}</span></span>
    ${m.claimed ? '<span class="fh-stamp">Récupéré ✓</span>' : m.ready ? `<button type="button" class="m-btn fh-claim" data-action="fest-tower" data-value="claim|${m.at}">Récupérer</button>` : ''}</div>`).join('');
  return `${head}${main}<b class="fh-h">Tous les 5 étages</b>${miles}<small class="fh-help">Classement de la quinzaine : bientôt (avec le serveur).</small>`;
}

// Corps de l'onglet « secondary » de l'écran de la fête.
export function secondaryTab(state, f, hub) {
  const body = f.secondaryMode === 'rift' ? riftTab(state, f, hub) : towerHtml(state, f);
  return `${body}${week2Html(state, f)}`;
}

// Fin d'une ascension : étage atteint, record, monnaie gagnée.
export function towerEnd(ui, end) {
  const t = towerStatus(ui.state);
  ui.openModal(`<div class="fh-end"><h2 id="modal-title">Ascension terminée</h2>
    <div class="fh-end-floor"><small>Étage atteint</small><b class="num">${end.reached} / ${EVENT_TOWER.floors}</b><small>Record : <b class="num">${t?.best ?? end.best}</b></small></div>
    <div class="fh-end-coins"><b class="num">+${formatNumber(end.coins)}</b><small>gagnés pendant l'ascension</small></div>
    <div class="detail-actions"><button class="btn" data-action="close-modal">Fermer</button></div></div>`);
}
