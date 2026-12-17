// v10.23 lot C-1 : vue de l'Expédition (Carte de la grande fête) : étoiles des étapes, coffres « ? », coffres d'étoiles,
// boutons latéraux Reliques / Effets / Infos, et la fenêtre des Défis. Appelée par ui/fest-hub.js (adventure, bloc C-1) et
// par ui/ui.js (actions fest-exp-*, fest-relic-*, fest-challenge). Les reliques n'ont pas encore de dessin : case
// « Dessin à faire » avec l'icône de leur effet, jamais une fausse image.
import { EXPEDITION, RELIC_RULES } from '../data/event-relics.js';
import { expeditionStatus } from '../core/event-expedition.js';
import { relicEffects, relicsStatus } from '../core/event-relics.js';
import { challengeStatus } from '../core/event-challenges.js';
import { currentFest } from '../core/fest.js';
import { SEASONS } from '../data/seasons/index.js';
import { stageLabel } from '../core/combat.js';
import { escapeHtml, formatNumber, img, rewardIcons } from './common.js';

const starRow = (n, max = 3, cls = '') => `<span class="ex-stars ${cls}" role="img" aria-label="${n} étoile${n > 1 ? 's' : ''} sur ${max}">${
  Array.from({ length: max }, (_, i) => img('icon_star', `ex-star${i < n ? ' on' : ''}`)).join('')}</span>`;
const todo = (icon) => `<span class="ex-todo" title="Dessin à faire">${img(icon, 'ex-todo-ico')}<small>Dessin à faire</small></span>`;
// v10.24 lot 4 : icône dessinée de la relique (art.relics du mois, PixelLab), sinon la case « Dessin à faire ».
// Test du grand événement : un mois sans dessin propre (avant-première de décembre) reprend le dessin de la même relique
// fait pour un autre mois (data/seasons), au lieu d'afficher « Dessin à faire » au joueur.
const RELIC_ART_ANY = Object.assign({}, ...Object.values(SEASONS).map((s) => s.art?.relics ?? {}));
const relicArt = (r) => { const u = currentFest()?.art?.relics?.[r.id] ?? RELIC_ART_ANY[r.id]; return u ? `<span class="ex-todo drawn"><img class="px ex-relic-ico" src="${u}" alt=""></span>` : todo(r.icon); };

// Marques d'une étape de la Carte : étoiles (étape franchie) et coffre « ? » (étapes 5, 15, 25).
export function expNodeMarks(state, n) {
  const st = expeditionStatus(state);
  if (!st) return '';
  const s = st.byStage[n] ?? 0;
  const myst = st.mystery.find((m) => m.at === n);
  const stars = n > st.cleared ? '' : s >= 3 ? starRow(s, 3, 'ex-node-stars')
    : `<button type="button" class="ex-replay" data-action="fest-fight" data-value="${n}" title="Rejouer l'étape ${n} pour plus d'étoiles" aria-label="Rejouer l'étape ${n} (${s} étoile${s > 1 ? 's' : ''} sur 3)">${starRow(s, 3, 'ex-node-stars')}</button>`;
  return `${stars}${myst ? `<span class="ex-myst${myst.opened ? ' open' : ''}" title="Coffre « ? » : une relique">?</span>` : ''}`;
}

// Bandeau sous la Carte : étoiles, 3 coffres d'étoiles, boutons latéraux et Défis.
export function expeditionBar(state) {
  const st = expeditionStatus(state);
  if (!st) return '';
  const top = EXPEDITION.chests[EXPEDITION.chests.length - 1].at;
  const fill = Math.min(100, (st.stars / top) * 100);
  const chests = st.chests.map((c) => `<button type="button" class="ex-chest${c.ready ? ' ready' : ''}${c.claimed ? ' got' : ''}" style="left:${(c.at / top) * 100}%"
      data-action="fest-exp-chest" data-value="${c.at}" ${c.ready ? '' : 'disabled'} title="${c.at} étoiles : relique + récompense">
      ${img('icon_chest', 'ex-chest-ico')}<b class="num">${c.at}</b>${c.ready ? '<i class="ex-dot" aria-label="à récupérer"></i>' : ''}${c.claimed ? '<i class="ex-ok">✓</i>' : ''}</button>`).join('');
  const ch = challengeStatus(state);
  const chReady = ch ? ch.list.filter((c) => c.open && !c.done).length : 0;
  const side = [['relics', 'icon_chest', 'Reliques'], ['effects', 'icon_upgrade', 'Effets'], ['infos', 'icon_book', 'Infos']]
    .map(([v, ic, label]) => `<button type="button" class="m-btn ex-side-btn" data-action="fest-exp-side" data-value="${v}">${img(ic)}<span>${label}</span></button>`).join('');
  return `<div class="ex-bar">
    <div class="ex-starline"><span class="ex-total">${img('icon_star')}<b class="num">${st.stars}</b><small>/ ${st.total}</small></span>
      <div class="ex-track" role="progressbar" aria-valuenow="${st.stars}" aria-valuemin="0" aria-valuemax="${top}"><i class="ex-fill" style="width:${fill.toFixed(1)}%"></i>${chests}</div></div>
    <div class="ex-side">${side}<button type="button" class="m-btn ex-side-btn" data-action="fest-challenge" data-value="">${img('icon_star')}<span>Défis ${ch ? `${ch.cleared}/${ch.list.length}` : ''}</span>${chReady ? `<i class="ex-dot" aria-label="${chReady} défi${chReady > 1 ? 's' : ''} ouvert${chReady > 1 ? 's' : ''}"></i>` : ''}</button></div>
  </div>`;
}

function relicsHtml(state) {
  const st = relicsStatus(state);
  if (!st) return '<p>Les reliques ne servent que pendant le grand événement.</p>';
  const slots = st.equipped.map((id, i) => {
    const r = st.list.find((x) => x.id === id);
    return `<span class="ex-slot${r ? ' full' : ''}">${r ? `${relicArt(r)}<b>${escapeHtml(r.name)}</b><small>Niv. ${r.level}</small><button type="button" class="m-btn" data-action="fest-relic-equip" data-value="|${i}">Retirer</button>` : `<small>Place ${i + 1} libre</small>`}</span>`;
  }).join('');
  const free = st.equipped.indexOf(null);
  const rows = st.list.map((r) => {
    const where = r.source[0] === 's' ? `coffre « ? » de l'étape ${r.source.slice(1)}` : `coffre des ${r.source.slice(1)} étoiles`;
    if (!r.owned) return `<li class="ex-relic off">${relicArt(r)}<span><b>${escapeHtml(r.name)}</b><small>${escapeHtml(r.text)}</small><small>À trouver : ${where}</small></span></li>`;
    const equip = r.equipped >= 0 ? `<span class="ex-tag">Équipée</span>`
      : `<button type="button" class="m-btn" data-action="fest-relic-equip" data-value="${r.id}|${free >= 0 ? free : 0}">${free >= 0 ? 'Équiper' : 'Remplacer la place 1'}</button>`;
    const up = r.cost !== null ? `<button type="button" class="m-btn" data-action="fest-relic-up" data-value="${r.id}" ${r.canUp ? '' : 'disabled'}>Niv. ${r.level + 1} : ${formatNumber(r.cost)} ${escapeHtml(st.currency ?? '')}</button>` : '<span class="ex-tag">Niv. max</span>';
    return `<li class="ex-relic">${relicArt(r)}<span><b>${escapeHtml(r.name)} · niv. ${r.level}/${RELIC_RULES.maxLevel}</b><small>${escapeHtml(r.text)}</small>${r.next ? `<small>Niv. suivant : ${escapeHtml(r.next)}</small>` : ''}</span><span class="ex-relic-act">${equip}${up}</span></li>`;
  }).join('');
  return `<h2 id="modal-title">Reliques du mois</h2>
    <p class="ex-note">${RELIC_RULES.slots} équipées à la fois · actives seulement pendant le grand événement, perdues à la fin · ${formatNumber(st.coins)} ${escapeHtml(st.currency ?? '')}</p>
    <div class="ex-slots">${slots}</div><ul class="ex-relics">${rows}</ul>`;
}

function effectsHtml(state) {
  const fx = relicEffects(state);
  const list = fx.length ? fx.map((e) => `<li class="ex-relic">${relicArt(e)}<span><b>${escapeHtml(e.name)}</b><small>${escapeHtml(e.text)}${e.active ? '' : ' (inactif pendant l\'échange)'}</small></span></li>`).join('')
    : '<li class="ex-relic off"><span><b>Aucune relique équipée</b><small>Ouvre les coffres « ? » de la Carte et les coffres d\'étoiles.</small></span></li>';
  return `<h2 id="modal-title">Effets actifs</h2><ul class="ex-relics">${list}</ul>`;
}

function infosHtml() {
  const [a, b] = EXPEDITION.starCuts;
  const lines = [
    ['Étoiles', `3 étoiles si le gardien tombe en moins de ${Math.round(a * 100)} % du combat, 2 en moins de ${Math.round(b * 100)} %, sinon 1. Rejoue une étape pour en gagner plus.`],
    ['Coffres d\'étoiles', `À ${EXPEDITION.chests.map((c) => c.at).join(', ')} étoiles : une relique et une récompense.`],
    ['Coffres « ? »', `Étapes ${EXPEDITION.mysteryStages.join(', ')} : une relique du mois.`],
    ['Héros gratuit', `Étape ${EXPEDITION.freeHeroStages[0]} : le héros du mois, puis une copie aux étapes ${EXPEDITION.freeHeroStages.slice(1).join(' et ')}.`],
    ['Défis', 'Un nouveau défi tous les 3 jours, avec une condition. Récompense à la première victoire.'],
  ];
  return `<h2 id="modal-title">Expédition</h2><ul class="fh-help-list">${lines.map(([k, t]) => `<li><b>${k}</b> ${escapeHtml(t)}</li>`).join('')}</ul>`;
}

function challengesHtml(state) {
  const st = challengeStatus(state);
  if (!st) return '<h2 id="modal-title">Défis</h2><p>Les Défis ont lieu pendant le grand événement.</p>';
  const rows = st.list.map((c) => {
    const mods = c.mods.map((m) => `<span class="ex-tag${m.good ? ' good' : ''}" title="${escapeHtml(m.text)}">${escapeHtml(m.name)}</span>`).join('');
    const act = !c.open ? `<span class="ex-tag">Jour ${c.day}</span>`
      : c.done ? '<span class="ex-tag good">Réussi ✓</span>'
        : c.problem ? `<span class="ex-tag bad">${escapeHtml(c.problem)}</span>`
          : `<button type="button" class="m-btn" data-action="fest-challenge" data-value="${c.id}" ${st.play ? '' : 'disabled'}>Combattre</button>`;
    return `<li class="ex-chal${c.open ? '' : ' off'}"><span><b>${escapeHtml(c.name)}</b><small>${escapeHtml(c.text)} · gardien niv. ${stageLabel(c.level)} · ${c.seconds} s</small>
      <span class="ex-mods">${mods}</span>${c.best && !c.done ? `<small>Meilleur essai : ${c.best} % des PV</small>` : ''}</span>
      <span class="ex-chal-gift">${rewardIcons(c.give)}</span><span class="ex-relic-act">${act}</span></li>`;
  }).join('');
  return `<h2 id="modal-title">Défis de l'événement · ${st.cleared}/${st.list.length}</h2>
    <p class="ex-note">${st.nextDay ? `Prochain défi : jour ${st.nextDay}` : 'Tous les défis sont ouverts'}</p><ul class="ex-chals">${rows}</ul>`;
}

// Fenêtres (bouton latéral ou Défis) ; redessinées après chaque action tant qu'elles sont ouvertes.
export function openExpSide(ui, which) {
  const body = which === 'relics' ? relicsHtml(ui.state) : which === 'effects' ? effectsHtml(ui.state) : which === 'challenges' ? challengesHtml(ui.state) : infosHtml();
  ui.expSide = which;
  ui.openModal(`<div class="ex-modal">${body}<div class="detail-actions"><button class="btn" data-action="close-modal">Fermer</button></div></div>`);
}
export function refreshExpSide(ui) {
  if (ui.expSide && currentFest()?.kind === 'grand') openExpSide(ui, ui.expSide);
}
