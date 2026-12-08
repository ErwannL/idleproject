// v9.2.4 : illustrations HD pixel générées (PixelLab, generate-image-v2, sprite du jeu en référence),
// agrandies au plus proche voisin : assets/hd/px/<id>.webp (≥ 1024 px de haut) et assets/hd/px/thumb/<id>.webp
// (taille d'origine, pour les vignettes). Le jeu les préfère à l'ancienne version pixel faite à la main.
// v9.2.5 : toutes régénérées dans le style de l'archange et du paladin azur (références de style), en 224×256
// natif (meilleur rapport coût/rendu : la vitrine affiche au plus 330 px), agrandies ×3 au plus proche voisin.
// v9.2.9 : + 5 nouveaux familiers (même méthode : 224×256, ×3, vignette).
export const HD_PX = new Set(['grombar', 'seraph', 'demoness', 'valkyrie', 'fairy', 'ally_archangel', 'ally_azure_paladin', 'ally_barbarian', 'ally_bram', 'ally_hivria', 'ally_orin', 'ally_nyx', 'ally_demon_queen', 'ally_dwarf', 'ally_elf_archer', 'ally_high_priest', 'ally_ice_empress', 'ally_lancer', 'ally_mercenary', 'ally_ninja', 'ally_priestess', 'ally_pyromancer', 'ally_ranger', 'ally_rose_blade', 'ally_shadow', 'ally_shadow_lord', 'ally_squire', 'ally_sylvan_guardian', 'ally_witch', 'hero_berserker', 'hero_dragon_knight', 'hero_fortune_knight', 'hero_guardian', 'hero_knight', 'hero_paladin', 'ninja', 'pet_cat', 'pet_crystal_hedgehog', 'pet_dragonling', 'pet_fairy', 'pet_golden_slime', 'pet_golem', 'pet_jade_turtle', 'pet_kitsune', 'pet_owl', 'pet_phoenix', 'pet_wisp', 'vampire', 'witch', 'ally_kael', 'ally_seraphine', 'ally_moussette', 'ally_lysandre', 'ally_aurora_blade', 'ally_snow_hunter']);

// v10.39 : éveils disponibles (assets/hd/px/awake/<id>.webp). Un éveil absent ne doit jamais donner une case vide :
// `awakeArtUrl` renvoie null et l'écran affiche l'illustration normale (ou le portrait).
export const AWAKE_PX = new Set(['ally_archangel', 'ally_azure_paladin', 'ally_barbarian', 'ally_bram', 'ally_demon_queen', 'ally_dwarf', 'ally_elf_archer', 'ally_high_priest', 'ally_hivria', 'ally_ice_empress', 'ally_kael', 'ally_lancer', 'ally_lysandre', 'ally_mercenary', 'ally_moussette', 'ally_ninja', 'ally_nyx', 'ally_orin', 'ally_priestess', 'ally_pyromancer', 'ally_ranger', 'ally_rose_blade', 'ally_seraphine', 'ally_shadow', 'ally_shadow_lord', 'ally_squire', 'ally_sylvan_guardian', 'ally_witch', 'ally_aurora_blade', 'ally_snow_hunter']);
// `id` = identifiant du compagnon (« kael »), pas celui du sprite.
export function awakeArtUrl(id) { return AWAKE_PX.has(`ally_${id}`) ? `assets/hd/px/awake/ally_${id}.webp` : null; }

// v10.39 : Ysolde (ally_aurora_blade) et Nouki (ally_snow_hunter). Leurs images (illustration, vignette thumb/, éveil
// awake/) sont dessinées à part. Tant qu'un fichier manque, le jeu garde le repli (sprite recoloré, illustration normale) ;
// dès qu'il existe, il est détecté ici au démarrage et utilisé, sans autre changement de code.
// v10.39 (fusion) : fichiers livrés par l'agent 3, identifiants ajoutés à HD_PX et AWAKE_PX ci-dessus.
export const HD_PX_PENDING = ['ally_aurora_blade', 'ally_snow_hunter'];
function probe(url) {
  return new Promise((res) => { const im = new Image(); im.onload = () => res(true); im.onerror = () => res(false); im.src = url; });
}
export function detectPendingArt() {
  if (typeof Image === 'undefined') return Promise.resolve();
  return Promise.all(HD_PX_PENDING.map(async (id) => {
    if (!HD_PX.has(id) && (await probe(`assets/hd/px/${id}.webp`)) && (await probe(`assets/hd/px/thumb/${id}.webp`))) HD_PX.add(id);
    if (!AWAKE_PX.has(id) && (await probe(`assets/hd/px/awake/${id}.webp`))) AWAKE_PX.add(id);
  }));
}
detectPendingArt();
