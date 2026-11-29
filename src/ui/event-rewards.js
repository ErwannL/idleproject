// v10.24 lot 4bis : ÉCRAN « RÉCOMPENSES » de la page du grand événement (prompt 10.24 § 2 bis), ouvert par event-page-rewards.
import { currentFest, festMissions, festSummonSteps } from '../core/fest.js';
import { freeHeroProgress } from '../core/event-heroes.js';
import { liveNow } from '../core/live.js';
import { escapeHtml, formatNumber, img } from './common.js';
import { festCoin, festGive } from './panels/event.js';
import { storyFace } from './fest-tabs.js';
import { pageClaimables } from './event-page.js';

const safe = (fn) => { try { return fn(); } catch { return null; } };
// v10.24 lot 4bis : écran « Récompenses » de l'événement, tout sur une page (prompt 10.24 § 2 bis) : coffres d'étoiles,
// paliers du boss, paliers de Survie, classement, jalons d'invocation, progression du héros gratuit. Chaque élément porte son
// état : à gagner, prêt (pastille rouge) ou récupéré (coche). « Tout récupérer » (event-rewards-all) ouvre chestReveal.
const rwCell = (label, give, st, attrs = '') => {
  const tag = st === 'ready' ? `<button type="button" class="ev-rc ready" ${attrs} aria-label="Récupérer : ${escapeHtml(label)}">` : `<span class="ev-rc ${st}">`;
  const end = st === 'ready' ? '</button>' : '</span>';
  return `${tag}<span class="ev-rc-give">${give}</span><small class="num">${escapeHtml(label)}</small>${st === 'ready' ? '<i class="ev-badge dot" aria-hidden="true"></i>' : st === 'got' ? '<i class="ev-rc-ok" aria-label="récupéré">✓</i>' : ''}${end}`;
};
const stOf = (ready, claimed) => (claimed ? 'got' : ready ? 'ready' : 'todo');
const rwBlock = (title, icon, cells, note = '') => (cells ? `<section class="ev-rw-sec"><b class="ev-h2">${img(icon)} ${title}</b>${note ? `<small>${note}</small>` : ''}<div class="ev-rw-row">${cells}</div></section>` : '');

export function rewardsHtml(state) {
  const now = liveNow();
  const c = pageClaimables(state, now);
  const f = safe(() => currentFest(now));
  const chests = (c.exp?.chests ?? []).map((x) => rwCell(`${x.at} ★`, festGive(x.give), stOf(x.ready, x.claimed), `data-action="fest-exp-chest" data-value="${x.at}"`)).join('');
  const tiers = (c.boss?.tiers ?? []).map((x) => rwCell(formatNumber(x.at), festGive(x.give), stOf(x.ready && !x.claimed, x.claimed), `data-action="fest-boss14-tier" data-value="${x.at}"`)).join('');
  const waves = (c.sv?.rewards ?? []).map((x) => rwCell(`Vague ${x.wave}`, festGive(x.give), stOf(x.ready, x.claimed), `data-action="fest-survival" data-value="claim|${x.wave}"`)).join('');
  const rank = (c.boss?.ranking ?? []).slice(0, 3).map((r) => `<span class="ev-rk"><b class="num">#${r.rank}</b><span class="num">${formatNumber(r.d)}</span><small>${escapeHtml(r.day)}</small></span>`).join('');
  const steps = safe(() => festSummonSteps(state, now)) ?? [];
  const summ = steps.map((x) => rwCell(`${x.at} invoc.`, festGive(x.give), stOf(x.reached && !x.claimed, x.claimed), `data-action="fest-step" data-value="s${x.index}"`)).join('');
  const hero = safe(() => freeHeroProgress(state, now));
  const m = safe(() => festMissions(state, now));
  const q7 = m?.story?.find((q) => q.copy);
  const face = hero ? storyFace(hero.id, 'mini') : '';
  const heroCells = hero ? [
    ...hero.steps.map((x) => rwCell(x.at === 'shop' ? 'Boutique' : `Étape ${x.at}`, face, x.got ? 'got' : 'todo')),
    ...(q7 ? [rwCell('Quête 7', face, stOf(q7.ready, q7.done), `data-action="fest-story" data-value="${q7.id}"`)] : []),
  ].join('') : '';
  const ready = c.total + steps.filter((x) => x.reached && !x.claimed).length;
  const coins = f ? festCoin(f) : '';
  return `<div class="ev-rewards ev-rw-page"><h2 id="modal-title">Récompenses</h2>
    ${rwBlock('Coffres d\'étoiles', 'icon_star', chests, 'Expédition')}
    ${rwBlock('Paliers du World Boss', 'icon_boss', tiers, 'Dégâts cumulés')}
    ${rwBlock('Paliers de Survie', 'icon_heart', waves, 'Record de vague')}
    ${rank ? rwBlock('Classement', 'icon_trophy', rank, 'Tes meilleurs essais sur le boss') : ''}
    ${rwBlock('Jalons d\'invocation', 'icon_summon', summ, 'Bannière limitée')}
    ${hero ? rwBlock(`Obtenir ${escapeHtml(hero.name)} · ${hero.got + (q7?.done ? 1 : 0)}/${hero.total + (q7 ? 1 : 0)}`, 'icon_crown', heroCells, 'Étapes, boutique et quête 7') : ''}
    ${c.missions ? `<div class="ev-rw"><span>${coins} ${c.missions} mission${c.missions > 1 ? 's' : ''} ou quête${c.missions > 1 ? 's' : ''} prête${c.missions > 1 ? 's' : ''}</span><span></span><button type="button" class="btn" data-action="fest-go" data-value="hub:missions">Voir</button></div>` : ''}
    <div class="detail-actions">${ready > 0 ? `<button type="button" class="btn btn-gold" data-action="event-rewards-all">Tout récupérer (${ready})</button>` : '<span class="ev-rw-none">Rien à récupérer pour l\'instant.</span>'}<button type="button" class="btn" data-action="close-modal">Fermer</button></div></div>`;
}
// fin v10.24 lot 4bis
