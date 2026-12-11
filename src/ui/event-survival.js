// v10.23 lot C-3 : SURVIE DES COMPAGNONS — onglet « Survie » de l'écran de la fête (grand événement).
// Sans essai en cours : choix du compagnon (ceux du mois comptent double).
// v10.34.0 : VRAIE SURVIE. Choisir un compagnon lance tout de suite le combat continu (vagues sans fin) ; il ne
// s'arrête qu'à la chute du compagnon, ou toutes les 3 vagues pour choisir 1 amélioration sur 3 (le choix relance
// le combat). Plus de vies ni de « vague 70 ». En bas : paliers 10 à 70 (des récompenses, pas une fin).
// Actions (ui.js) : fest-survival (start|<id>, fight, pick|<id>, quit, claim|<vague>).
// Mise en page : PC = deux colonnes (#app:not(.m-phone)), téléphone = une colonne (#app.m-phone) ; règles séparées.
import { SURVIVAL_RULES, SURVIVAL_UPGRADES } from '../data/event-survival.js';
import { UNITS } from '../data/banners.js';
import {
  survivalArmor, survivalDamageMult, survivalRegen, survivalStatus, survivalTough, survivalWaveLevel,
} from '../core/event-survival.js';
import { companionMultiplier, teamKind } from '../core/companions.js';
import { stageLabel } from '../core/combat.js';
import { escapeHtml, formatNumber, img } from './common.js';
import { survivalMapHtml } from './survival-arena.js';
import { festGive, unitArt, unitName } from './panels/event.js';

const CSS = `
#app .fest-hub .sv { display: grid; gap: 10px; }
#app .fest-hub .sv-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; }
#app .fest-hub .sv-head small { opacity: .85; }
#app .fest-hub .sv-units { display: grid; gap: 6px; }
#app .fest-hub .sv-unit { position: relative; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 6px 4px; border-radius: 10px;
  border: 2px solid rgba(255,255,255,.15); background: rgba(10,16,34,.75); color: inherit; font: inherit; cursor: pointer; min-width: 0; }
#app .fest-hub .sv-unit.feat { border-color: var(--fh-accent, #c9a14a); }
#app .fest-hub .sv-unit .fest-unit-art { width: 56px; height: 56px; object-fit: contain; }
#app .fest-hub .sv-unit b { font-size: 12px; max-width: 100%; line-height: 1.15; text-align: center; overflow-wrap: break-word; white-space: normal; hyphens: manual; }
#app .fest-hub .sv-unit i { position: absolute; top: 2px; right: 4px; font-style: normal; font-weight: 700; color: #ffd76a; font-size: 12px; }
#app .fest-hub .sv-unit:disabled { opacity: .45; cursor: default; }
#app .fest-hub .sv-card { display: grid; gap: 8px; padding: 10px; border-radius: 12px; background: rgba(10,16,34,.8); }
#app .fest-hub .sv-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
#app .fest-hub .sv-row img { width: 20px; height: 20px; vertical-align: -4px; object-fit: contain; } /* v10.34.0 : icônes à la taille du texte (PC : 48 px avant) */
#app .fest-hub .sv-lives i { display: inline-block; width: 14px; height: 14px; margin-right: 2px; border-radius: 50%; background: #3a2230; }
#app .fest-hub .sv-lives i.on { background: #ff5d7a; }
#app .fest-hub .sv-ups { display: grid; gap: 8px; }
#app .fest-hub .sv-up { display: grid; gap: 2px; padding: 10px; border-radius: 10px; border: 2px solid var(--fh-accent, #c9a14a); background: rgba(20,26,52,.9); color: inherit; font: inherit; text-align: left; cursor: pointer; }
#app .fest-hub .sv-taken { display: flex; flex-wrap: wrap; gap: 4px; }
#app .fest-hub .sv-taken span { padding: 2px 6px; border-radius: 8px; background: rgba(255,255,255,.08); font-size: 12px; }
#app .fest-hub .sv-tiers { display: grid; gap: 6px; }
#app .fest-hub .sv-tier { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 10px; background: rgba(10,16,34,.7); }
#app .fest-hub .sv-tier.claimed { opacity: .55; }
#app .fest-hub .sv-tier b.num { min-width: 52px; }
#app .fest-hub .sv-tier .sv-give { flex: 1; display: flex; flex-wrap: wrap; gap: 4px; }
#app:not(.m-phone) .fest-hub .sv { grid-template-columns: minmax(0, 2fr) minmax(240px, 1fr); align-items: start; }
#app:not(.m-phone) .fest-hub .sv-head, #app:not(.m-phone) .fest-hub .sv-main { grid-column: 1; }
#app:not(.m-phone) .fest-hub .sv-tiers { grid-column: 2; grid-row: 1 / span 2; }
#app:not(.m-phone) .fest-hub .sv-units { grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); }
#app:not(.m-phone) .fest-hub .sv-ups { grid-template-columns: repeat(3, minmax(0, 1fr)); }
#app.m-phone .fest-hub .sv { grid-template-columns: minmax(0, 1fr); font-size: 14px; }
#app.m-phone .fest-hub .sv-units { grid-template-columns: repeat(3, minmax(0, 1fr)); }
#app.m-phone .fest-hub .sv-unit .fest-unit-art { width: 44px; height: 44px; }
#app.m-phone .fest-hub .sv-ups { grid-template-columns: minmax(0, 1fr); }
#app.m-phone .fest-hub .sv-row .m-btn, #app.m-phone .fest-hub .sv-row .m-btn-gold { flex: 1 1 0; min-height: 44px; }
`;
function ensureCss() {
  if (typeof document === 'undefined' || document.getElementById('sv-css')) return;
  const el = document.createElement('style');
  el.id = 'sv-css';
  el.textContent = CSS;
  document.head.appendChild(el);
}

const comma = (x) => (Math.round(x * 100) / 100).toLocaleString('fr-FR');
const pctHp = (hp) => Math.max(0, Math.min(100, Math.round((hp ?? 1000) / 10)));

function picker(state, st) {
  const owned = state.companions?.owned ?? {};
  const list = UNITS.filter((c) => owned[c.id] && !owned[c.id].trial && teamKind(c) !== 'pet') // v10.30 : compagnons seulement, pas les familiers
    .map((c) => ({ c, feat: st.featured.includes(c.id), m: companionMultiplier(state, c.id) }))
    .sort((a, b) => Number(b.feat) - Number(a.feat) || b.m - a.m);
  if (!list.length) return '<div class="sv-card">Aucun compagnon : invoque-en un pour jouer.</div>';
  const can = st.open && st.triesLeft > 0;
  return `<div class="sv-units" role="group" aria-label="Choisis ton compagnon">${list.map(({ c, feat }) => `<button type="button" class="sv-unit${feat ? ' feat' : ''}" data-action="fest-survival" data-value="start|${c.id}" ${can ? '' : 'disabled'} title="${escapeHtml(c.name)}${feat ? ' · compagnon du mois : compte double' : ''}">
    ${unitArt(c.id)}<b>${escapeHtml(c.name)}</b>${feat ? '<i>×2</i>' : ''}</button>`).join('')}</div>`;
}

function runView(state, st) {
  const run = st.run;
  const feat = st.featured.includes(run.unit);
  const taken = run.upgrades.length ? `<div class="sv-taken" aria-label="Améliorations prises">${run.upgrades.map((id) => `<span>${escapeHtml(SURVIVAL_UPGRADES[id].name)}</span>`).join('')}</div>` : '';
  const tough = survivalTough(run);
  const stats = `<div class="sv-row"><span>${img('icon_damage')} dégâts ×${comma(survivalDamageMult(run))}${feat ? ' · ×2 du mois' : ''}</span><span>${img('icon_heart')} soin ${Math.round(survivalRegen(run) * 100)} % par vague</span>${tough ? `<span>${img('icon_defense')} dégâts reçus ${tough > 0 ? '−' : '+'}${Math.round(Math.abs(tough) * 100)} %</span>` : ''}${survivalArmor(run) ? `<span>vagues −${Math.round(survivalArmor(run) * 100)} %</span>` : ''}</div>`;
  const u = UNITS.find((x) => x.id === run.unit);
  const who = `${survivalMapHtml({ sprite: u?.sprite ?? 'hero_idle', name: unitName(run.unit), wave: run.wave, hp: run.hp })}<div class="sv-row"><b>${escapeHtml(unitName(run.unit))}</b><span>PV <b class="num">${pctHp(run.hp)} %</b></span><span>${run.wave - 1} vague${run.wave - 1 > 1 ? 's' : ''} tenue${run.wave - 1 > 1 ? 's' : ''}</span></div>`;
  const quit = '<button type="button" class="m-btn" data-action="fest-survival" data-value="quit">Abandonner</button>';
  if (run.offer) {
    const cards = run.offer.map((id) => `<button type="button" class="sv-up" data-action="fest-survival" data-value="pick|${id}"><b>${escapeHtml(SURVIVAL_UPGRADES[id].name)}</b><small>${escapeHtml(SURVIVAL_UPGRADES[id].text)}</small></button>`).join('');
    return `<div class="sv-card">${who}<b>Vague ${run.wave - 1} tenue : choisis une amélioration, le combat reprend aussitôt</b><div class="sv-ups">${cards}</div>${stats}${taken}<div class="sv-row">${quit}</div></div>`;
  }
  return `<div class="sv-card">${who}<b>Prochaine vague : ${run.wave}</b><small>Ennemis niv. ${stageLabel(survivalWaveLevel(state, run.wave))}</small>${stats}${taken}
    <div class="sv-row">${quit}
    <button type="button" class="m-btn-gold" data-action="fest-survival" data-value="fight" ${st.open ? '' : 'disabled'}>${img('icon_damage')}<span>Reprendre le combat</span></button></div></div>`;
}

function tiers(st) {
  return `<div class="sv-tiers" aria-label="Récompenses de vague">${st.rewards.map((t) => `<div class="sv-tier${t.claimed ? ' claimed' : ''}"><b class="num">Vague ${t.wave}</b><span class="sv-give">${festGive(t.give)}</span>
    ${t.claimed ? '<small>Reçue ✓</small>' : t.ready ? `<button type="button" class="m-btn-gold" data-action="fest-survival" data-value="claim|${t.wave}">Récupérer</button>` : '<small>À atteindre</small>'}</div>`).join('')}</div>`;
}

export function survivalTab(state) {
  ensureCss();
  const st = survivalStatus(state);
  if (!st) return '';
  const feat = st.featured.length ? ` · ${st.featured.map((id) => escapeHtml(unitName(id))).join(' et ')} comptent double` : '';
  const head = `<div class="sv-head"><b class="fh-h">Survie des Compagnons</b><small>Essais : <b class="num">${st.triesLeft} / ${st.triesMax}</b> aujourd'hui · record : vague <b class="num">${st.best}</b>${st.bestUnit ? ` (${escapeHtml(unitName(st.bestUnit))})` : ''}${feat}</small></div>`;
  let main;
  if (!st.open) main = `<div class="sv-card">${img('icon_lock')} Fermée en dehors du grand événement.</div>`;
  else if (st.run) main = runView(state, st);
  else main = `<div class="sv-card"><b>${st.triesLeft > 0 ? 'Choisis un compagnon' : 'Plus d\'essai aujourd\'hui : reviens demain'}</b><small>Ton compagnon affronte seul des vagues sans fin, jusqu'à sa chute. Il perd des PV pendant chaque vague et n'en récupère qu'un peu entre deux. Toutes les ${SURVIVAL_RULES.pickEvery} vagues : 1 amélioration au choix sur 3.</small></div>${picker(state, st)}`;
  return `<div class="sv">${head}<div class="sv-main">${main}</div>${tiers(st)}</div>`;
}

// Fin d'essai : fenêtre courte (vagues atteintes, record).
export function survivalEnd(ui, end, quit = false) {
  const st = survivalStatus(ui.state);
  ui.openModal(`<div class="fh-end"><h2 id="modal-title">Survie terminée</h2>
    <div class="fh-end-floor"><small>${escapeHtml(unitName(end.unit))} ${quit ? 'a abandonné après' : 'est tombé après'}</small><b class="num">${formatNumber(end.waves)} vague${end.waves > 1 ? 's' : ''}</b><small>Record : <b class="num">${st?.best ?? end.best}</b></small></div>
    <div class="detail-actions"><button class="btn" data-action="close-modal">Fermer</button></div></div>`);
}
