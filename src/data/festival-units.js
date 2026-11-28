// v10.22 (3.4) : les 2 personnages du Festival des Aurores.
//   Ysolde (`aurora_blade`) : Légendaire, Lumière, Assassin — bannière limitée (créneau du 14/12, page de l'événement).
//   Nouki (`snow_hunter`)   : Épique, Eau, Archère — donnée par la carte « Terres boréales » (étapes 10, 25, 40).
// Ils ne sont pas dans le bassin permanent (COMPANIONS reste gelé) : `bannerOnly`, ajoutés aux unités connues du jeu
// (data/banners.js, UNITS) pour qu'une copie obtenue se garde, s'équipe et se batte.
// Rôles : data/synergies.js ; éléments : core/elements.js ; liens : data/bonds.js ; auras : data/auras.js ;
// style de combat (Nouki tire) : data/ally-style.js. Textes anglais / coréen : i18n/en-1022-boss.js, ko-1022-boss.js.
// Sprites : AUCUN dessin n'existe encore (PixelLab à faire) : sprites d'alliés existants RECOLORÉS au chargement
// (render/recolor-units.js) — Lame rose → Ysolde (argent et aurore), Archère elfe → Nouki (bleu glacier).
// Équilibrage : valeurs du document du producteur ; aucune ne tue un boss d'un coup (tests/v1022-boss.test.js).
export const FESTIVAL_UNITS = [
  {
    id: 'aurora_blade', name: 'Ysolde', title: 'Lame des Aurores', rarity: 'legendary', sprite: 'ally_aurora_blade', kind: 'ally', fx: '#8cffd2',
    bannerOnly: true, festival: 'aurores',
    passive: { damagePct: 16, critChance: 4 },
    // Danse boréale : 3 coups à 140 % des dégâts du héros, toutes les 6 s (core/combat.js : `hits`).
    skill: { name: 'Danse boréale', type: 'hit', every: 6, value: 1.4, hits: 3, text: 'Frappe 3 fois à 140 % des dégâts du héros' },
    // Ultime « Aurore tranchante » : +20 % de dégâts pour toute l'équipe pendant 8 s (valeur fixe : `fixed`).
    ultimate: { name: 'Aurore tranchante', type: 'rally', every: 30, value: 20, duration: 8, fixed: true },
  },
  {
    id: 'snow_hunter', name: 'Nouki', title: 'Chasseuse des neiges', rarity: 'epic', sprite: 'ally_snow_hunter', kind: 'ally', fx: '#9fdcff',
    bannerOnly: true, festival: 'aurores',
    // Passif +10 % dégâts, +8 % or ; familier inclus Pompon (renard des neiges) : +5 % de butin (chance d'objet).
    passive: { damagePct: 10, goldPct: 8, dropChance: 5 },
    pet: { name: 'Pompon', text: 'Renard des neiges : +5 % de butin' },
    // Flèche de givre : ralentit le boss de 15 % pendant 4 s (ses coups arrivent moins vite ; core/combat.js : `slow`).
    skill: { name: 'Flèche de givre', type: 'hit', every: 5, value: 1, slow: { pct: 15, seconds: 4 }, text: 'Tire à 100 % des dégâts du héros et ralentit la cible de 15 % pendant 4 s' },
  },
  // v10.22 (intégration) : Pompon, le renard des neiges de Nouki, en familier à part (boutique du Festival, semaine 1).
  // Familier Épique : +5 % de butin, comme le familier inclus de Nouki. Sprite provisoire : Renard céleste recoloré.
  {
    id: 'pompon', name: 'Pompon', title: 'Renard des neiges', rarity: 'epic', sprite: 'pet_pompon',
    bannerOnly: true, festival: 'aurores',
    passive: { dropChance: 5 },
    skill: { name: 'Bond neigeux', type: 'hit', every: 7, value: 0.6, text: 'Frappe à 60 % des dégâts du héros' },
  },
];

// Recoloration provisoire des sprites (render/recolor-units.js) : sprite source, rotation de teinte (degrés), saturation.
export const FESTIVAL_RECOLOR = {
  ally_aurora_blade: { from: 'ally_rose_blade', hue: 160, sat: 0.7, light: 0.1, range: [270, 15] }, // roses → vert d'aurore
  pet_pompon: { from: 'pet_kitsune', hue: 180, sat: 0.35, light: 0.45, range: [0, 60] }, // orangés → blanc bleuté (renard des neiges)
  ally_snow_hunter: { from: 'ally_elf_archer', hue: 95, sat: 0.75, light: 0.1, range: [65, 180] }, // verts → bleu glacier
};
