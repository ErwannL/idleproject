// v10.23 lot C-3 : SURVIE DES COMPAGNONS — onglet « Survie » de l'écran de la fête (grand événement).
// Sans essai en cours : choix du compagnon (ceux du mois comptent double). Pendant l'essai : vague en cours, vies,
// améliorations prises, « Combattre » / « Quitter » ; après une victoire : 1 amélioration sur 3. En bas : paliers 10 à 70.
// Actions (ui.js) : fest-survival (start|<id>, fight, pick|<id>, quit, claim|<vague>).
// Mise en page : PC = deux colonnes (#app:not(.m-phone)), téléphone = une colonne (#app.m-phone) ; règles séparées.
import { SURVIVAL_RULES, SURVIVAL_UPGRADES } from '../data/event-survival.js';
import { UNITS } from '../data/banners.js';
import {
  survivalArmor, survivalDamageMult, survivalSeconds, survivalStatus, survivalWaveLevel,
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
const lives = (n, max) => `<span class="sv-lives" aria-label="${n} vie${n > 1 ? 's' : ''} sur ${max}">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;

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
  const stats = `<div class="sv-row"><span>${img('icon_damage')} dégâts ×${comma(survivalDamageMult(run))}${feat ? ' · ×2 du mois' : ''}</span><span>${img('icon_timer')} ${survivalSeconds(run)} s</span>${survivalArmor(run) ? `<span>${img('icon_defense')} vagues −${Math.round(survivalArmor(run) * 100)} %</span>` : ''}</div>`;
  const u = UNITS.find((x) => x.id === run.unit);
  const who = `${survivalMapHtml({ sprite: u?.sprite ?? 'hero_idle', name: unitName(run.unit), wave: run.wave, maxWave: st.maxWave, hp: run.hp, max: run.max })}<div class="sv-row"><b>${escapeHtml(unitName(run.unit))}</b><span>${lives(run.hp, run.max)} ${run.hp} vie${run.hp > 1 ? 's' : ''}</span></div>`;
  if (run.offer) {
    const cards = run.offer.map((id) => `<button type="button" class="sv-up" data-action="fest-survival" data-value="pick|${id}"><b>${escapeHtml(SURVIVAL_UPGRADES[id].name)}</b><small>${escapeHtml(SURVIVAL_UPGRADES[id].text)}</small></button>`).join('');
    return `<div class="sv-card">${who}<b>Vague ${run.wave} repoussée : choisis une amélioration</b><div class="sv-ups">${cards}</div>${stats}${taken}</div>`;
  }
  return `<div class="sv-card">${who}<b>Vague ${run.wave} / ${st.maxWave}</b><small>Ennemis niv. ${stageLabel(survivalWaveLevel(state, run.wave))}</small>${stats}${taken}
    <div class="sv-row"><button type="button" class="m-btn" data-action="fest-survival" data-value="quit">Quitter</button>
    <button type="button" class="m-btn-gold" data-action="fest-survival" data-value="fight" ${st.open ? '' : 'disabled'}>${img('icon_damage')}<span>Combattre</span></button></div></div>`;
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
  else main = `<div class="sv-card"><b>${st.triesLeft > 0 ? 'Choisis un compagnon' : 'Plus d\'essai aujourd\'hui : reviens demain'}</b><small>Seul contre des vagues de plus en plus fortes. ${SURVIVAL_RULES.lives} vies, 1 amélioration sur 3 après chaque vague.</small></div>${picker(state, st)}`;
  return `<div class="sv">${head}<div class="sv-main">${main}</div>${tiers(st)}</div>`;
}

// Fin d'essai : fenêtre courte (vagues atteintes, record).
export function survivalEnd(ui, end) {
  const st = survivalStatus(ui.state);
  ui.openModal(`<div class="fh-end"><h2 id="modal-title">Survie terminée</h2>
    <div class="fh-end-floor"><small>${escapeHtml(unitName(end.unit))} a tenu</small><b class="num">${formatNumber(end.waves)} vague${end.waves > 1 ? 's' : ''}</b><small>Record : <b class="num">${st?.best ?? end.best}</b></small></div>
    <div class="detail-actions"><button class="btn" data-action="close-modal">Fermer</button></div></div>`);
}
