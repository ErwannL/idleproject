// v10.31.0 (J) : chaque écran a UN bouton doré d'action principale, avec un verbe. Quand l'écran n'en a pas d'actif (rien à faire
// ici, ou action impossible), un bouton doré « mène à ce qui débloque » (« Gagner des fragments », « Voir mon équipement »…) et,
// si l'action de l'écran était grisée, une ligne juste au-dessus dit pourquoi. Appelé avant dockGold : le bouton ajouté est
// ensuite rangé dans le pied doré (téléphone : #panel-foot, PC : bas du cadre). Fonction pure sur le HTML, testée.
import { disabledReason } from './why-off.js';

// [libellé, onglet à ouvrir, vue éventuelle, raison par défaut]
const GO = {
  inventory: ['Trouver des objets', 'campaign', null, 'Aucun objet à équiper pour l\'instant'],
  tree: ['Gagner des fragments', 'upgrades', null, 'Pas assez de fragments pour apprendre'],
  forgeCraft: ['Gagner des éclats', 'forge', { forgeSeg: 'recycle' }, 'Pas assez d\'éclats pour fabriquer'],
  forgeFuse: ['Voir mon équipement', 'inventory', null, 'Pas encore assez d\'objets pareils pour fusionner'], // v10.33.1 (fin) : la règle est dans la carte, pas ici
  forge: ['Voir mon équipement', 'inventory', null, 'Choisis d\'abord un objet à travailler'],
  camp: ['Voir mes compagnons', 'companions', null, ''],
  campaign: ['Voir les donjons', 'dungeons', null, ''],
  summon: ['Gagner des gemmes', 'shop', null, 'Pas assez pour invoquer'],
  shop: ['Gagner des gemmes', 'daybook', null, ''],
  encyclopedia: ['Combattre pour découvrir', 'campaign', null, 'Rien à récupérer pour l\'instant'],
  looks: ['Voir la boutique', 'shop', { shopCat: 'skins' }, ''],
  boss: ['Combattre un boss', 'arena', null, ''],
  stats: ['Voir le classement', 'ranking', null, ''],
  options: ['Sauvegarder', 'options', null, '', 'save'], // v10.41 (7) : le même bouton doré dans les 3 sous-onglets (plus « Voir mes récompenses »)
};
const NOTE = '.why-off, .why-auto, .cost-missing, .m-note.bad, .fg-now';
const KEEP = '.m-sheet, .unit-pop, [role="dialog"], .upg-buy, .m-uprow, .upg-card';

// v10.33 (A.3) : tant qu'aucun donjon n'est ouvert, la Carte n'a rien à proposer d'autre que d'avancer : « Avancer » (le héros reprend la route,
// la fenêtre se ferme ; si l'avance automatique est coupée, c'est l'action « advance »). « Voir les donjons » arrive avec l'onglet Donjons.
export const ADVANCE_RULE = ['Avancer', 'campaign', null, '', 'close-panel'];
export function primaryRule(tab, view = {}, opts = {}) {
  if (tab === 'campaign' && opts.dungeonsOpen === false) return opts.autoAdvance === false ? [...ADVANCE_RULE.slice(0, 4), 'advance'] : ADVANCE_RULE;
  if (tab === 'forge') return GO[view.forgeSeg === 'craft' ? 'forgeCraft' : view.forgeSeg === 'fuse' ? 'forgeFuse' : 'forge'];
  return GO[tab] ?? null;
}

export function withPrimary(html, { tab, view = {}, phone = true, dungeonsOpen = true, autoAdvance = true } = {}) {
  if (typeof document === 'undefined') return html;
  // v10.32 (PC) : l'Équipement a déjà ses actions (Améliorer, Équiper, Équipement rapide) : pas de « Trouver des objets » géant.
  if (!phone && tab === 'inventory') return html;
  const rule = primaryRule(tab, view, { dungeonsOpen, autoAdvance });
  if (!rule) return html;
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  const frame = tpl.content.querySelector('.m-frame, .mp-frame');
  if (!frame) return html;
  const golds = [...tpl.content.querySelectorAll('.m-btn-gold, .btn-gold')].filter((g) => !g.closest(KEEP));
  if (golds.some((g) => !g.disabled && g.getAttribute('aria-disabled') !== 'true')) return html; // déjà un doré actif
  // Doré grisé : il perd son doré (le doré est réservé à ce qu'on peut faire), la raison monte au-dessus du nouveau bouton.
  const [label, go, view2, dflt, act] = rule;
  let why = '';
  for (const g of golds) {
    const near = [g.nextElementSibling, g.parentElement?.nextElementSibling, g.closest('.m-card, .card')?.querySelector(NOTE)].find((n) => n?.matches?.(NOTE) || n?.querySelector?.(NOTE));
    const said = (near?.matches?.(NOTE) ? near : near?.querySelector?.(NOTE))?.textContent?.replace(/\s*Où en trouver.*$/, '').trim();
    why = why || g.dataset.why || said || dflt || disabledReason({ text: g.textContent ?? '', cls: g.className, title: g.getAttribute('title') ?? '' });
    g.classList.remove('m-btn-gold', 'btn-gold');
    g.classList.add(phone ? 'm-btn' : 'btn');
  }
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `${phone ? 'm-btn m-btn-gold' : 'btn btn-gold'} primary-go`;
  b.dataset.action = act ?? 'open-tab';
  if (!act) b.dataset.value = go;
  if (view2) b.dataset.view = JSON.stringify(view2);
  if (why) b.dataset.whyLine = why;
  b.textContent = act ? label : `${label} ›`;
  frame.appendChild(b);
  return tpl.innerHTML;
}
