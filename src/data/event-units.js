// v10.23 lot C-4 : les personnages du mois (prompt 10.23 § C6, image 07 ; docs/plan-v1023.md § 3 lot C-4).
// Deux par grand événement : un Épique GRATUIT (étape 10 de l'Expédition, +1 copie aux étapes 20 et 30, +1 en boutique ;
// core/event-heroes.js) et un Légendaire de la BANNIÈRE limitée du mois (règles actuelles : pitié, 50/50, garantie, jalons).
//
//   | Mois    | Gratuit (Épique)                      | Bannière (Légendaire)                     |
//   | Janvier | Bram, Brise-Glace (Eau, Gardien)      | Hivria, Sorcière du Blizzard (Eau, Mage)  |
//   | Février | Kael, Chevalier des Braises (Feu, Guerrier → rôle Berserker) | Séraphine, Flamme écarlate (Feu, Berserker) |
//   | Mars    | Moussette, druidesse (Plante, Soigneuse) | Lysandre, Archère des Ronces (Plante, Archer) |
//   | Avril   | Orin, Moine des étoiles (Lumière, Soutien) | Nyx, Faucheuse du Néant (Ombre, Assassin) |
//
// Comme le modèle data/festival-units.js : hors bassin permanent (`bannerOnly`), ajoutés aux unités connues du jeu
// (data/banners.js, UNITS) pour qu'une copie se garde, s'équipe et se batte. Rôles : data/synergies.js ; éléments :
// core/elements.js ; liens : data/bonds.js ; auras : data/auras.js ; style de combat : data/ally-style.js ; vedettes :
// data/live-catalog.js ; anglais / coréen : i18n/en-1023-units.js, ko-1023-units.js.
//
// Compétences : celles de l'image 07, ramenées aux effets que le moteur de combat sait VRAIMENT jouer (core/combat.js :
// coup, coups multiples `hits`, ralentissement `slow`, zone, soin, bouclier, cri `rally`). Le texte de chaque compétence dit
// ce qui se passe en jeu, rien de plus (pas d'effet affiché qui n'existe pas) ; les écarts avec l'image sont listés plus
// bas (`IMAGE_07_GAPS`) pour validation du producteur.
// Équilibrage : comparés à Ysolde / Nouki (10.22) et aux SSR / SR permanents ; le gratuit est utile (pas plus faible
// qu'un Épique permanent), aucun ne tue un boss d'un coup (tests/v1023-heroes.test.js, même contrôle que v1022-boss).
//
// v10.24 lot 3 : Bram et Hivria sont dessinés (PixelLab, tools/art/pl1024_heroes.py) ; pour les 6 autres :
// Dessins : AUCUN n'existe (8 portraits + 8 sprites à faire, docs/plan-v1023.md § 6). En attendant, le combat utilise un
// sprite d'allié existant RECOLORÉ (EVENT_RECOLOR, render/recolor-units.js), et l'interface affiche « Portrait à faire »
// (`portrait: null`) : jamais présenté comme un dessin fini.
export const EVENT_UNITS = [
  // ---- Janvier : Narvalorn ----
  {
    id: 'bram', name: 'Bram', title: 'Brise-Glace', rarity: 'epic', sprite: 'ally_bram', kind: 'ally', fx: '#8fd0ff',
    bannerOnly: true, month: '2027-01', free: true, portrait: 'assets/hd/px/ally_bram.webp', // v10.24 lot 3 : dessin PixelLab
    // Tank : PV et armure, +12 % contre les boss (image : +30 % contre les boss gelés, voir IMAGE_07_GAPS).
    passive: { maxHpPct: 10, armor: 5, damageVsBossPct: 12 },
    // Bouclier d'équipe 20 % toutes les 12 s (image 07), 4 s.
    skill: { name: 'Bouclier de glace', type: 'shield', every: 12, value: 20, duration: 4, text: 'Réduit les dégâts de l\'équipe de 20 % pendant 4 s' },
  },
  {
    id: 'hivria', name: 'Hivria', title: 'Sorcière du Blizzard', rarity: 'legendary', sprite: 'ally_hivria', kind: 'ally', fx: '#bfe6ff',
    bannerOnly: true, month: '2027-01', portrait: 'assets/hd/px/ally_hivria.webp', // v10.24 lot 3 : dessin PixelLab
    bannerArt: 'assets/hd/px/banner/ally_hivria.webp', revealArt: 'assets/hd/px/reveal/ally_hivria.webp', // bannière d'invocation, révélation
    passive: { damagePct: 14, critChance: 4 },
    // Blizzard : 4 frappes à 30 % et gel (ralentit la cible de 50 % pendant 1,5 s).
    skill: { name: 'Blizzard', type: 'hit', every: 6, value: 0.3, hits: 4, slow: { pct: 50, seconds: 1.5 }, text: 'Frappe 4 fois à 30 % des dégâts du héros et gèle la cible (−50 % de cadence) pendant 1,5 s' },
    // Ultime « Tempête » : +25 % de dégâts d'équipe pendant 6 s (image 07).
    ultimate: { name: 'Tempête du Blizzard', type: 'rally', every: 30, value: 25, duration: 6, fixed: true },
  },
  // ---- Février : Ignarok ----
  {
    id: 'kael', name: 'Kael', title: 'Chevalier des Braises', rarity: 'epic', sprite: 'ally_kael', kind: 'ally', fx: '#ffb04a',
    bannerOnly: true, month: '2027-02', free: true, portrait: 'assets/hd/px/ally_kael.webp', // v10.24.1 : dessin PixelLab
    passive: { damagePct: 10, lifesteal: 2 },
    // Combo de 3 coups (image 07) à 50 % chacun.
    skill: { name: 'Combo des braises', type: 'hit', every: 6, value: 0.5, hits: 3, text: 'Frappe 3 fois à 50 % des dégâts du héros' },
  },
  {
    id: 'seraphine', name: 'Séraphine', title: 'Flamme écarlate', rarity: 'legendary', sprite: 'ally_seraphine', kind: 'ally', fx: '#ff4a3a',
    bannerOnly: true, month: '2027-02', portrait: 'assets/hd/px/ally_seraphine.webp', // v10.24.1 : dessin PixelLab
    bannerArt: 'assets/hd/px/banner/ally_seraphine.webp', revealArt: 'assets/hd/px/reveal/ally_seraphine.webp', // bannière d'invocation, révélation
    passive: { damagePct: 16, lifesteal: 3 },
    skill: { name: 'Lame écarlate', type: 'hit', every: 5, value: 1.5, text: 'Frappe à 150 % des dégâts du héros' },
    // Ultime : 5 lames de feu (image 07), 70 % chacune.
    ultimate: { name: 'Cinq lames de feu', type: 'hit', every: 30, value: 0.7, hits: 5, text: 'Frappe 5 fois à 70 % des dégâts du héros' },
  },
  // ---- Mars : Sylvamante ----
  {
    id: 'moussette', name: 'Moussette', title: 'Druidesse', rarity: 'epic', sprite: 'ally_moussette', kind: 'ally', fx: '#8fe07a',
    bannerOnly: true, month: '2027-03', free: true, portrait: 'assets/hd/px/ally_moussette.webp', // v10.24.1 : dessin PixelLab
    passive: { maxHpPct: 10, regenPct: 0.5 }, // +10 % de vie d'équipe (image 07)
    skill: { name: 'Bourgeon de soin', type: 'heal', every: 6, value: 8, text: 'Soigne 8 % des PV' }, // 8 % toutes les 6 s (image 07)
  },
  {
    id: 'lysandre', name: 'Lysandre', title: 'Archère des Ronces', rarity: 'legendary', sprite: 'ally_lysandre', kind: 'ally', fx: '#5fd06a',
    bannerOnly: true, month: '2027-03', portrait: 'assets/hd/px/ally_lysandre.webp', // v10.24.1 : dessin PixelLab
    bannerArt: 'assets/hd/px/banner/ally_lysandre.webp', revealArt: 'assets/hd/px/reveal/ally_lysandre.webp', // bannière d'invocation, révélation
    passive: { damagePct: 12, critChance: 5, attackSpeedPct: 4 },
    // Flèches de ronces : 3 flèches à 45 % (image : la 3e perce, voir IMAGE_07_GAPS).
    skill: { name: 'Flèches de ronces', type: 'hit', every: 5, value: 0.45, hits: 3, text: 'Tire 3 flèches à 45 % des dégâts du héros' },
    // Ultime : pluie de 12 flèches sur tous les ennemis (même puissance qu'un ultime de Mage).
    ultimate: { name: 'Pluie de ronces', type: 'burst', every: 30, value: 1.85, text: 'Fait pleuvoir 12 flèches sur tous les ennemis (185 % des dégâts)' },
  },
  // ---- Avril : Nyxapode ----
  {
    id: 'orin', name: 'Orin', title: 'Moine des étoiles', rarity: 'epic', sprite: 'ally_orin', kind: 'ally', fx: '#ffe9a0',
    bannerOnly: true, month: '2027-04', free: true, portrait: 'assets/hd/px/ally_orin.webp', // v10.24.1 : dessin PixelLab
    passive: { critChance: 8, regenPct: 0.4 }, // image : +15 % critique d'équipe (voir IMAGE_07_GAPS : 8 de base, ×1,5 et plus avec les copies)
    skill: { name: 'Chapelet lumineux', type: 'rally', every: 18, value: 12, duration: 6, fixed: true, text: '+12 % de dégâts pour toute l\'équipe pendant 6 s' },
  },
  {
    id: 'nyx', name: 'Nyx', title: 'Faucheuse du Néant', rarity: 'legendary', sprite: 'ally_nyx', kind: 'ally', fx: '#b06bff',
    bannerOnly: true, month: '2027-04', portrait: 'assets/hd/px/ally_nyx.webp', // v10.24.1 : dessin PixelLab
    bannerArt: 'assets/hd/px/banner/ally_nyx.webp', revealArt: 'assets/hd/px/reveal/ally_nyx.webp', // bannière d'invocation, révélation
    passive: { damagePct: 14, damageVsBossPct: 8 }, // la marque (+20 % de dégâts sur la cible) devient +8 % contre les boss
    skill: { name: 'Frappe dans le dos', type: 'hit', every: 7, value: 2.5, text: 'Frappe à 250 % des dégâts du héros' }, // ×2,5 (image 07)
    ultimate: { name: 'Disparition', type: 'hit', every: 30, value: 3.5, text: 'Disparaît puis exécute : frappe à 350 % des dégâts du héros' },
  },
];

export const EVENT_UNIT_IDS = EVENT_UNITS.map((u) => u.id);

// Éléments (core/elements.js : red, blue, green, light, dark) et rôles (data/synergies.js ROLES). Kael « Guerrier » : pas
// de rôle Guerrier dans le jeu → Berserker (frappe au corps à corps) ; Orin « Soutien » = rôle healer (libellé Soutien).
export const EVENT_UNIT_ELEMENT = { bram: 'blue', hivria: 'blue', kael: 'red', seraphine: 'red', moussette: 'green', lysandre: 'green', orin: 'light', nyx: 'dark' };
export const EVENT_UNIT_ROLES = { bram: 'guardian', hivria: 'mage', kael: 'berserker', seraphine: 'berserker', moussette: 'healer', lysandre: 'archer', orin: 'healer', nyx: 'assassin' };

// Ce que l'image 07 demande et que le moteur de combat ne sait pas encore faire : remplacé par l'effet le plus proche
// (le texte en jeu décrit l'effet réel). À valider ou à coder plus tard dans core/combat.js.
export const IMAGE_07_GAPS = {
  bram: '+30 % contre les boss gelés → +12 % contre tous les boss (pas d\'état « gelé » sur les boss)',
  hivria: '4 frappes de zone → 4 frappes sur la cible de devant (le moteur ne gère pas plusieurs coups de zone)',
  kael: '+1 % de dégâts par coup (jusqu\'à 20) et retour à 30 % de vie → +10 % de dégâts et 2 % de vol de vie',
  seraphine: 'plus de dégâts quand elle perd de la vie (+60 % à 20 %) → +16 % de dégâts fixes et 3 % de vol de vie',
  moussette: 'retire le poison → pas d\'effet de poison sur l\'équipe dans le moteur',
  lysandre: 'flèches qui saignent, 3e flèche qui perce → 3 flèches sur la cible de devant',
  orin: '+15 % de critique, dissipe l\'Éclipse → +8 % de critique de base (≈ +12 à +17 % avec les copies) et cri +12 %',
  nyx: 'marque la cible (+20 % de dégâts) → +8 % contre les boss',
};

// Recoloration provisoire des sprites (render/recolor-units.js, bloc v10.23 lot C-4) : sprite source, rotation de teinte.
// Ce n'est PAS le dessin du personnage : l'interface garde « Portrait à faire ».
export const EVENT_RECOLOR = {
  // v10.24 lot 3 : Bram et Hivria ont leurs vrais sprites PixelLab (tools/art/pl1024_heroes.py) : plus de recoloration.
  ally_kael: { from: 'ally_squire', hue: 150, sat: 1.1, light: 0, range: [180, 260] }, // armure bleue → rouge et or
  ally_seraphine: { from: 'ally_barbarian', hue: 0, sat: 0.7, light: -0.1, range: [0, 40] }, // noir et rouge
  ally_moussette: { from: 'ally_priestess', hue: 80, sat: 0.8, light: 0, range: [30, 70] }, // robe de mousse
  ally_lysandre: { from: 'ally_elf_archer', hue: -110, sat: 0.9, light: -0.05, range: [65, 180] }, // cape de feuilles rouges
  // v10.24.1 : Orin et Nyx dessinés (PixelLab, tools/art/pl1024_heroes.py) : plus de recoloration.
  // v10.24.1 : Kael et Séraphine (février) dessinés par PixelLab : plus de recoloration.
  // v10.24.1 : Moussette et Lysandre (mars) dessinés par PixelLab : plus de recoloration.
  ally_orin: { from: 'ally_high_priest', hue: 0, sat: 1.1, light: 0.05, range: [40, 60] }, // or lumineux
  ally_nyx: { from: 'ally_shadow_lord', hue: -15, sat: 0.9, light: 0, range: [250, 300] }, // violet
};

// Copies du héros gratuit : étapes 10, 20, 30 de l'Expédition et 1 en boutique (core/event-heroes.js).
export const FREE_HERO_STEPS = [10, 20, 30, 'shop'];
// v10.24 lot 4bis : copie de la quête d'histoire n° 7 (clé propre, hors de la barre « Obtenir … » des étapes 10/20/30/boutique).
export const FREE_HERO_EXTRA_KEYS = ['quest'];

// Nettoyage d'une sauvegarde (data/fest.js sanitizeFestRecord, bloc v10.23 lot C-4) : `rec.fest.hero = { got: [...] }`.
export function sanitizeEventHero(raw) {
  if (!raw || typeof raw !== 'object') return undefined;
  const got = Array.isArray(raw.got) ? raw.got.map(String).filter((k) => [...FREE_HERO_STEPS, ...FREE_HERO_EXTRA_KEYS].map(String).includes(k)) : [];
  return { got: [...new Set(got)] };
}
