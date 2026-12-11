// Animation d'invocation (v8.1), façon jeux gacha : portail qui tourne, faisceau de la couleur de la
// meilleure rareté, puis cartes retournées une à une (éclat doré pour un SSR / Légendaire).
// Un clic révèle tout d'un coup, un second clic ferme. Pas d'animation pendant un clic maintenu.
import { companionById } from '../core/companions.js';
import { animCanvas } from './animator.js';
import { escapeHtml, rarityLabel } from './common.js';
import { calm, playOn, sprite } from './ui-vfx.js'; // v9.2.6 : portail, rayon et explosion en pixel art (PixelLab)
// v10.23 lot C-4 : révélation soignée d'un Légendaire (grande image, nom, titre, rôle, élément).
import { revealInfo } from '../core/event-heroes.js';
import { img } from './common.js';
import { ensureAnimExtras } from '../render/anim-lazy.js'; // v10.31 (E5) : animations supplémentaires à la demande

// v10.23 lot C-4 : grand panneau du premier héros Légendaire obtenu. Le sprite affiché est celui du combat ; s'il n'est que
// provisoire (personnage du mois ou du Festival), le panneau le dit (« Portrait à faire ») : jamais un faux dessin.
function heroSpotlight(results) {
  const r = results.find((u) => u.rarity === 'legendary' && u.kind !== 'hero' && revealInfo(u.id));
  const info = r ? revealInfo(r.id) : null;
  if (!info) return '';
  const tag = (o, cls) => (o ? `<span class="sfx-hero-tag ${cls}" style="--c:${o.color}">${cls === 'role' ? img(o.icon) : `<i>${o.icon}</i>`}${escapeHtml(o.label ?? o.name)}</span>` : '');
  return `<div class="sfx-hero" style="--hc:${info.fx}" data-unit="${escapeHtml(info.id)}">
      <div class="sfx-hero-art">${info.reveal ? `<img class="px sfx-hero-reveal" src="${info.reveal}" alt="">` /* v10.24 lot 3 */ : animCanvas(`foe:${info.sprite}`, 64, 56, 4)}${info.portraitTodo ? '<span class="sfx-hero-todo">Portrait à faire · sprite provisoire</span>' : ''}</div>
      <div class="sfx-hero-txt">
        <span class="sfx-hero-rar"><span>${rarityLabel(info.rarity)}</span>${info.limited ? ' · <span>Bannière limitée</span>' : ''}</span>
        <b class="sfx-hero-name">${escapeHtml(info.name)}</b>${info.title ? `<span class="sfx-hero-title">${escapeHtml(info.title)}</span>` : ''}
        <div class="sfx-hero-tags">${tag(info.role, 'role')}${tag(info.element, 'elem')}</div>
        ${r.isNew ? '<em class="sfx-hero-new">Nouveau !</em>' : ''}
      </div>
    </div>`;
}

const ORDER = ['common', 'rare', 'epic', 'legendary'];

function portrait(r) {
  if (r.kind === 'hero') return animCanvas(`hero:${r.id}`, 48, 52, 2);
  const c = companionById(r.id);
  return c.kind === 'ally' ? animCanvas(`foe:${c.sprite}`, 64, 56, 2) : animCanvas(`pet:${c.sprite}`, 24, 24, 4);
}

function grade(r) {
  const c = r.kind === 'hero' ? null : companionById(r.id);
  return rarityLabel(r.rarity);
}

export function playSummonReveal(results) {
  ensureAnimExtras();
  // v8.9 : animation à chaque invocation (un clic la passe) — sauf pendant un clic maintenu (invocations en continu).
  if (!results?.length || document.body.classList.contains('hold-repeating')) return;
  document.querySelector('.summon-fx')?.remove();
  const best = ORDER.filter((r) => results.some((u) => u.rarity === r)).at(-1) ?? 'common';
  const el = document.createElement('div');
  el.className = `summon-fx best-${best}${document.getElementById('app')?.classList.contains('m-phone') ? ' sfx-phone' : ''}`; // v10.23 lot C-4 : mise en page téléphone / PC
  el.innerHTML = `<div class="sfx-portal"><i></i><i></i><i></i></div><div class="sfx-beam"></div><div class="sfx-flash"></div>
    <div class="sfx-cards count-${Math.min(results.length, 10)}">${results.map((r, i) => `
      <div class="sfx-card r-${r.rarity}" style="--i:${i}">
        <div class="sfx-back"><span>?</span></div>
        <div class="sfx-face">${portrait(r)}<b>${escapeHtml(r.name)}</b><span class="sfx-grade">${grade(r)}</span>
          ${r.isNew ? '<em>Nouveau !</em>' : r.refund ? `<small>+${r.refund} gemmes</small>` : '<small>+1 ★</small>'}
          ${r.ultimateUnlocked ? '<em class="sfx-ult">Ultime débloquée</em>' : ''}</div>
      </div>`).join('')}</div>
    <div class="sfx-hint">Clique pour tout révéler</div>${heroSpotlight(results) /* v10.23 lot C-4 */}`;
  document.body.appendChild(el);
  // v9.2.6 : portail animé au centre, rayon de la meilleure rareté (sprites, rien en animations réduites).
  if (!calm()) {
    const portal = sprite('portal', { size: 216, loops: Infinity, cls: 'sfx-px-portal', parent: el });
    if (portal) el.prepend(portal);
    const beam = { rare: 'beam_rare', epic: 'beam_epic', legendary: 'beam_legend' }[best];
    if (beam) sprite(beam, { size: 246, loops: Infinity, cls: 'sfx-px-beam', parent: el });
  }
  const cards = [...el.querySelectorAll('.sfx-card')];
  const timers = [];
  const finish = () => { el.classList.add('done'); el.querySelector('.sfx-hint').textContent = 'Touche pour fermer'; el.querySelector('.sfx-hero')?.classList.add('show'); }; // v10.23 lot C-4 : le grand panneau du Légendaire après les cartes
  const flipAll = () => { timers.forEach(clearTimeout); cards.forEach((c) => c.classList.add('flipped')); finish(); };
  // Portail (0,9 s), faisceau, puis une carte toutes les 0,22 s (pause plus longue avant un SSR).
  let at = 1100;
  cards.forEach((card, i) => {
    const rarity = results[i].rarity;
    if (rarity === 'legendary') at += 450;
    timers.push(setTimeout(() => {
      card.classList.add('flipped');
      playOn(rarity === 'legendary' ? 'legend_blast' : 'spark', card, { size: rarity === 'legendary' ? 196 : 48 }); // v9.2.6
      if (rarity === 'legendary' || rarity === 'epic') {
        el.classList.remove('burst-epic', 'burst-legendary');
        void el.offsetWidth;
        el.classList.add(`burst-${rarity}`);
      }
    }, at));
    at += 220;
  });
  timers.push(setTimeout(finish, at));
  el.addEventListener('click', (e) => {
    const spot = el.querySelector('.sfx-hero.show'); // v10.23 lot C-4 : un clic ferme d'abord le panneau du Légendaire
    if (spot) { e.stopPropagation(); spot.remove(); return; }
    if (!el.classList.contains('done')) flipAll();
    else el.remove();
  });
  setTimeout(() => el.classList.add('open'), 20);
}
