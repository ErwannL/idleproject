// v10.22 (3.4) : sprites PROVISOIRES (aucun dessin n'existe encore) : copies recolorées des sprites d'alliés existants
// (data/festival-units.js, FESTIVAL_RECOLOR ; data/event-units.js, EVENT_RECOLOR : sprite source, rotation de teinte,
// saturation). v10.39 : Ysolde et Nouki ont leurs vrais sprites (plus de copie) ; Pompon et les personnages du mois restent.
// Toutes les images de la source sont copiées (repos, marche, attaque, sort…) sous le nouveau nom, palette recolorée ;
// les animations (ALLY_ANIMS) suivent. Appelé au chargement des animations et quand les animations en plus arrivent
// (render/ally-anim.js). Les vrais sprites, une fois dessinés, prennent le pas (une image déjà présente n'est jamais
// remplacée).
import { SPRITES } from './sprites.js';
import { FESTIVAL_RECOLOR } from '../data/festival-units.js';
import { EVENT_RECOLOR } from '../data/event-units.js'; // v10.23 lot C-4 : sprites provisoires des personnages du mois

function hsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function rgb([h, s, l]) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r, g, b].map((v) => Math.round(Math.max(0, Math.min(1, v + m)) * 255));
}
// `range` : teintes touchées [de, à] (en degrés, peut passer par 0) ; les autres (peau, métal, cuir) restent.
export function recolorHex(hex, { hue = 0, sat = 1, light = 0, range = null }) {
  if (typeof hex !== 'string' || !/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const [h, s, l] = hsl([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));
  if (range && (s < 0.18 || !(range[0] <= range[1] ? h >= range[0] && h <= range[1] : h >= range[0] || h <= range[1]))) return hex;
  const out = rgb([(h + hue + 360) % 360, Math.min(1, s * sat), Math.min(1, l + light * (1 - l))]);
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
const recolorPal = (pal, rule) => (pal ? Object.fromEntries(Object.entries(pal).map(([k, v]) => [k, recolorHex(v, rule)])) : pal);

// Animations des copies (à part : ALLY_ANIMS reste la liste des planches dessinées).
export const RECOLOR_ANIMS = {};
export function recolorUnits(anims = null) {
  let n = 0;
  for (const [to, rule] of Object.entries({ ...FESTIVAL_RECOLOR, ...EVENT_RECOLOR /* v10.23 lot C-4 */ })) {
    const from = rule.from;
    for (const key of Object.keys(SPRITES)) {
      if (key !== from && !key.startsWith(`${from}_`)) continue;
      const name = to + key.slice(from.length);
      if (SPRITES[name]) continue;
      SPRITES[name] = { ...SPRITES[key], pal: recolorPal(SPRITES[key].pal, rule) };
      n++;
    }
    if (anims?.[from]) {
      RECOLOR_ANIMS[to] ??= {};
      for (const [k, a] of Object.entries(anims[from])) RECOLOR_ANIMS[to][k] ??= { ...a, frames: a.frames.map((f) => to + f.slice(from.length)) };
    }
  }
  return n;
}
