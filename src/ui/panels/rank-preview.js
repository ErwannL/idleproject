// v10.25.0 (C3 PC, E téléphone) : Classement et Guilde sans compte — un aperçu illustré au-dessus de « Créer mon compte » :
// un podium d'exemple (v10.28.0 E : portraits HD de héros du jeu ; silhouette « Dessin à faire » sans portrait) et les récompenses de rang.
// Le jeu n'a pas encore de récompenses de rang (rien dans src/data ni server/) : elles sont affichées comme des EXEMPLES, dits tels.
import { escapeHtml as e, img } from '../common.js';

export const RANK_PREVIEW = {
  ranking: {
    podiumTitle: 'Le podium (exemple)',
    names: ['Joueur 2', 'Joueur 1', 'Joueur 3'],
    art: ['seraphine', 'kael', 'orin'], // v10.28.0 E : vrais portraits HD (assets/hd/px), plus de « Dessin à faire »
    values: ['Étape 5-38', 'Étape 6-12', 'Étape 5-21'],
    rewardsTitle: 'Récompenses de rang (exemples, pas encore définitives)',
    rewards: [
      ['icon_trophy', '1re place', 'Cadre doré et titre « Champion »'],
      ['icon_crown', '2e et 3e places', 'Cadre argenté et 500 gemmes'],
      ['icon_star', 'Top 10', '300 gemmes'],
      ['icon_gem', 'Top 100', '100 gemmes'],
    ],
  },
  guild: {
    podiumTitle: 'Le podium des guildes (exemple)',
    names: ['Guilde 2', 'Guilde 1', 'Guilde 3'],
    art: ['azure_paladin', 'sylvan_guardian', 'dwarf'], // v10.28.0 E : le chef de chaque guilde d'exemple
    values: ['Boss niv. 41', 'Boss niv. 47', 'Boss niv. 38'],
    rewardsTitle: 'Récompenses de rang des guildes (exemples, pas encore définitives)',
    rewards: [
      ['icon_trophy', '1re guilde', 'Bannière dorée pour tous les membres'],
      ['icon_crown', '2e et 3e guildes', 'Bannière argentée et 400 gemmes chacun'],
      ['icon_boss', 'Top 10', '+5 % de dégâts sur le boss commun'],
      ['icon_gem', 'Chaque semaine', 'Gemmes selon les dégâts faits au boss'],
    ],
  },
};

// Une place du podium : portrait HD d'un héros du jeu (v10.28.0 E ; buste), rang, nom et valeur d'exemple.
// Sans portrait : silhouette + « Dessin à faire » (jamais un faux dessin).
const place = (rank, name, value, art) => `<li class="rp-place rp-p${rank}">${art
  ? `<span class="rp-sil rp-drawn"><img class="rp-art" src="assets/hd/px/ally_${e(art)}.webp" alt="" loading="lazy" decoding="async"></span>`
  : '<span class="rp-sil" role="img" aria-label="Silhouette : dessin à faire"><i class="rp-head"></i><i class="rp-body"></i><small class="rp-todo">Dessin à faire</small></span>'}
  <b class="rp-name">${e(name)}</b><small class="rp-val">${e(value)}</small><span class="rp-step"><b>${rank}</b></span></li>`;

export function rankPreview(kind) {
  const p = RANK_PREVIEW[kind];
  if (!p) return '';
  const [n2, n1, n3] = p.names; const [v2, v1, v3] = p.values; const [a2, a1, a3] = p.art ?? [];
  return `<div class="m-card rp-card" data-rank-preview="${kind}">
    <div class="rp-podium-wrap"><div class="rp-k">${e(p.podiumTitle)}</div><ol class="rp-podium">${place(2, n2, v2, a2)}${place(1, n1, v1, a1)}${place(3, n3, v3, a3)}</ol></div>
    <div class="rp-rewards"><div class="rp-k">${e(p.rewardsTitle)}</div><ul>${p.rewards.map(([ic, who, what]) => `<li>${img(ic)}<b>${e(who)}</b><span>${e(what)}</span></li>`).join('')}</ul></div></div>`;
}
