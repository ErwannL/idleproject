// v10.42 (B-7) : les récompenses récupérées s'affichent en petits toasts d'angle qui s'empilent (3 au plus, regroupés),
// au lieu d'une fenêtre « N récompenses récupérées… Super ! » toutes les 25 s. Une vraie fenêtre seulement pour ce qui compte.
import { RARITIES } from '../data/items.js';
import { mergeReward } from './missions.js';

export const MAX_TOASTS = 3;
export const TOAST_MS = 5000;
export const GROUP_MS = 4000; // un toast du même groupe plus récent que ça absorbe le suivant

// Pile de toasts : [{ group, count, total, items, left, at }], du plus ancien au plus récent.
export function pushRewardToast(list, { group = 'claim', total = {}, count = 1, items = 0, left = 0 } = {}, now = Date.now()) {
  const live = list.filter((t) => now - t.at < TOAST_MS);
  const same = live.find((t) => t.group === group && now - t.at < GROUP_MS);
  if (same) {
    mergeReward(same.total, total);
    same.count += count; same.items += items; same.left = left; same.at = now;
  } else live.push({ group, total: mergeReward({}, total), count, items, left, at: now });
  while (live.length > MAX_TOASTS) live.shift();
  return live;
}

const rarityIndex = (id) => RARITIES.findIndex((r) => r.id === id);
const LEGENDARY = rarityIndex('legendary');

// Ce qui mérite une vraie fenêtre : nouveau héros ou compagnon, objet Légendaire ou mieux, nouveau monde, palier de piste.
// ctx = { newUnits (héros/compagnons gagnés), bestRarity (id de la meilleure rareté d'objet reçue), newWorld, trackTier }
export function recapNeedsModal(ctx = {}) {
  return Boolean(ctx.newUnits > 0 || ctx.newWorld || ctx.trackTier || (ctx.bestRarity && rarityIndex(ctx.bestRarity) >= LEGENDARY));
}

// Nouveau monde : le monde du record (maxStage) est plus loin que celui vu au dernier récapitulatif. `seen` = { zone } gardé par l'appelant
// (en mémoire, sans sauvegarde : au lancement il part du monde en cours, donc pas de fenêtre pour un monde déjà atteint avant).
export function newWorldSince(seen, zoneNow) {
  const fresh = seen.zone !== null && zoneNow > seen.zone;
  seen.zone = seen.zone === null ? zoneNow : Math.max(seen.zone, zoneNow);
  return fresh;
}
