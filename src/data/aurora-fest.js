// v10.22 : FESTIVAL DES AURORES (aurora_fest), du lundi 14 au dimanche 27 décembre 2026 — une fête « hors série » branchée
// sur le système des Fêtes du mois (data/fest.js, core/fest.js) : même enregistrement de progression
// (state.economy.events.aurora_fest), même écran plein cadre (ui/fest-hub.js → ui/aurora-hub.js), même World Boss, même
// Brèche (RIFT_BLESSINGS), mêmes missions ; seules les règles propres au Festival sont ici.
//   - semaine 1 : 14 → 20/12 ; semaine 2 : 21 → 27/12 (régions 3 et 4 de la Carte, Pêche, boutique de la semaine 2) ;
//   - monnaie `aurora` (« Aurores ») : les Aurores non dépensées passent d'une semaine à l'autre ; le 27/12 à minuit (le 28 à
//     0 h, heure locale), celles qui restent sont changées en or (settleFests) ;
//   - bannière limitée du 14/12 : Ysolde (`aurora_blade`) ; héros gratuit : Nouki (`snow_hunter`), à l'étape 10 de la Carte,
//     une copie de plus aux étapes 25 et 40.
// Données pures (lues par le jeu, le serveur et les tests). Les personnages (data/companions.js) et les 4 World Boss
// (data/grand-bosses.js : grimgel, brasko, glaceris, aurorax) sont livrés à part : tant qu'ils manquent, l'écran garde ses
// silhouettes et la boutique grise les copies introuvables.

const localMs = (y, m, d) => new Date(y, m - 1, d).getTime(); // minuit, heure locale (comme data/fest.js)
const ms = (iso) => { const [y, m, d] = iso.split('-').map(Number); return localMs(y, m, d); };
const DAY = 86400000;

export const AURORA_ID = 'aurora_fest';

export const AURORA_FEST = {
  id: AURORA_ID,
  sheet: AURORA_ID, // paramètre `sheet` du type live « fest »
  kind: 'aurora',
  title: 'Festival des Aurores',
  tagline: 'Ysolde danse sous les aurores ; Nouki t\'attend dans la forêt de givre.',
  currency: 'Aurores',
  currencyKey: 'aurora',
  accent: '#7ff0c8',
  from: '2026-12-14', // premier jour (inclus)
  to: '2026-12-27', // dernier jour (inclus) : conversion en or à minuit
  weeks: [
    { n: 1, from: '2026-12-14', to: '2026-12-20' },
    { n: 2, from: '2026-12-21', to: '2026-12-27' },
  ],
  featured: 'aurora_blade', // Ysolde, Lame des Aurores (bannière limitée du 14/12)
  freeHero: 'snow_hunter', // Nouki
  pauseDays: 0, // pas d'échange : la boutique ferme avec la fête
  zone: 4,
  // Images : celles du Festival (assets/ui/art1022/, à dessiner) remplacent ces décors existants dès qu'elles sont posées.
  art: {
    key: 'assets/ui/art1014/fest_2027-06-g_key.png',
    ysolde: 'assets/ui/art1022/aurora_ysolde.png',
    aurorax: 'assets/ui/art1022/aurora_aurorax.png',
    currency: 'assets/ui/art1014/fest_2027-06-g_coin.png',
    arena: 'assets/ui/art1014/fest_2027-06-g_arena.png',
    regions: ['assets/bg/forest_far.png', 'assets/ui/art1014/fest_2027-06-g_r2.png', 'assets/ui/art1014/fest_2027-06-g_r1.png', 'assets/ui/art1014/fest_2027-06-g_r3.png'],
  },
  // Carte « Terres boréales » : 4 régions × 10 étapes. Étape 5 de chaque région : coffre « ? » (sans combat). Étape 10 :
  // le World Boss de la région (gardien plus solide), qui ouvre ses tentatives au World Boss.
  regions: [
    { id: 'frost_forest', name: 'Forêt de givre', boss: 'grimgel', bossName: 'Mammouth-Forteresse', week: 1, bg: 'forest' },
    { id: 'lantern_village', name: 'Village des lanternes', boss: 'brasko', bossName: 'Ogre aux lanternes', week: 1, bg: 'mountains' },
    { id: 'frozen_lake', name: 'Lac gelé', boss: 'glaceris', bossName: 'Kraken des glaces', week: 2, bg: 'ocean' },
    { id: 'aurora_citadel', name: 'Citadelle des Aurores', boss: 'aurorax', bossName: 'Aurorax (Colosse)', week: 2, bg: 'sky' },
  ],
  map: {
    stagesPerRegion: 10, chestAt: 5, fightSeconds: 30,
    stageScale: { from: 0.55, per: 0.018 }, // étape n : record × (0,55 + 0,018 n) → de 0,57 à 1,27 × le record
    bossHp: 1.3, // gardien de fin de région (le World Boss de la région) : PV × 1,3
    stageCoins: 12, chestCoins: 40, bossCoins: 60,
    nouki: [10, 25, 40], // Nouki rejoint la troupe à l'étape 10, une copie de plus aux étapes 25 et 40
    // Coffres « ? » (étapes 5, 15, 25, 35) : contenu dévoilé à l'ouverture.
    chests: [
      { gems: 150, ticketPermanent: 1 },
      { ticketLimited: 1, shards: 300 },
      { gems: 200, keys: 2 },
      { ticketLimited: 2, grimoire: 5 },
    ],
  },
  // World Boss du Festival (fenêtres du calendrier, image 08). Ouvert quand la fin de sa région est franchie sur la Carte.
  bosses: [
    { id: 'grimgel', region: 0, from: '2026-12-15', to: '2026-12-20' },
    { id: 'brasko', region: 1, from: '2026-12-17', to: '2026-12-27' },
    { id: 'glaceris', region: 2, from: '2026-12-22', to: '2026-12-27' },
    { id: 'aurorax', region: 3, from: '2026-12-24', to: '2026-12-27', ranking: true },
  ],
  // Passe du Festival : 30 paliers, un palier toutes les 60 Aurores GAGNÉES (dépenser ne fait pas reculer).
  pass: { tiers: 30, per: 60, premiumGems: 1280 },
  // Boutique en deux semaines (image 07). `copy` : un exemplaire d'un compagnon ; `look` : un cosmétique du Festival.
  shop: [
    { id: 'w1_nouki', week: 1, copy: 'snow_hunter', label: 'Copie de Nouki', price: 120, stock: 2 },
    { id: 'w1_pompon', week: 1, copy: 'pompon', label: 'Pompon (familier)', price: 100, stock: 2 },
    { id: 'w1_lim', week: 1, give: { ticketLimited: 1 }, label: 'Ticket limité', price: 40, stock: 10 },
    { id: 'w1_perm', week: 1, give: { ticketPermanent: 1 }, label: 'Ticket permanent', price: 30, stock: 10 },
    { id: 'w1_grim', week: 1, give: { grimoire: 10 }, label: 'Grimoires', price: 15, stock: 8 },
    { id: 'w1_keys', week: 1, give: { keys: 2 }, label: 'Clés de donjon', price: 15, stock: 5 },
    { id: 'w1_frame', week: 1, look: 'frame_frost', label: 'Cadre « Givre »', price: 80, stock: 1 },
    { id: 'w1_shards', week: 1, give: { shards: 300 }, label: 'Éclats', price: 10, stock: 10 },
    { id: 'w2_ysolde', week: 2, copy: 'aurora_blade', label: 'Fragment d\'Ysolde', price: 300, stock: 1 },
    { id: 'w2_lim5', week: 2, give: { ticketLimited: 5 }, label: 'Ticket limité', price: 180, stock: 2 },
    { id: 'w2_skin', week: 2, look: 'skin_aurora', label: 'Apparence « Aurore »', price: 400, stock: 1 },
    { id: 'w2_awake', week: 2, give: { ascension: 3 }, label: 'Pierre d\'éveil', price: 60, stock: 5 },
  ],
  // Cadeaux du calendrier : 1 ticket limité par jour du 24 au 26/12 (à récupérer le jour même).
  gifts: [
    { day: '2026-12-24', give: { ticketLimited: 1 } },
    { day: '2026-12-25', give: { ticketLimited: 1 } },
    { day: '2026-12-26', give: { ticketLimited: 1 } },
  ],
  // Week-end du 19-20/12 : butin ×2. C'est le bonus de week-end du jeu (core/boost.js, chance de butin doublée le samedi et
  // le dimanche), mis en avant dans le calendrier : aucun multiplicateur de plus.
  lootWeekend: { from: '2026-12-19', to: '2026-12-20', mult: 2 },
  // Or de conversion : 1 Aurore restante = l'or de 5 monstres de l'étape record (killGoldAt).
  leftoverGoldKills: 5,
  // Barres du calendrier (image 08) : libellé, dates (incluses), couleur.
  calendar: [
    { id: 'banner', label: 'Bannière Ysolde', from: '2026-12-14', to: '2026-12-27', color: '#ffc85a' },
    { id: 'map12', label: 'Carte · régions 1-2', from: '2026-12-14', to: '2026-12-27', color: '#8affc8' },
    { id: 'map34', label: 'Carte · régions 3-4', from: '2026-12-21', to: '2026-12-27', color: '#58a6ff' },
    { id: 'grimgel', label: 'Grimgel (R1)', from: '2026-12-15', to: '2026-12-20', color: '#7cc8ff' },
    { id: 'brasko', label: 'Brasko (R2)', from: '2026-12-17', to: '2026-12-27', color: '#ffa64d' },
    { id: 'glaceris', label: 'Glacéris (R3)', from: '2026-12-22', to: '2026-12-27', color: '#58a6ff' },
    { id: 'aurorax', label: 'Aurorax (Colosse, classement)', from: '2026-12-24', to: '2026-12-27', color: '#8affc8' },
    { id: 'rift', label: 'Brèche des Aurores', from: '2026-12-14', to: '2026-12-27', color: '#b998ff' },
    { id: 'fishing', label: 'Pêche sur glace', from: '2026-12-21', to: '2026-12-27', color: '#7fd4ff' },
    { id: 'story1', label: 'Histoire : Nouki (1-7)', from: '2026-12-14', to: '2026-12-20', color: '#f0be3c' },
    { id: 'story2', label: 'Histoire : Ysolde (8-14)', from: '2026-12-21', to: '2026-12-27', color: '#f0be3c' },
    { id: 'shop1', label: 'Boutique semaine 1', from: '2026-12-14', to: '2026-12-20', color: '#ffbe5a' },
    { id: 'shop2', label: 'Boutique semaine 2', from: '2026-12-21', to: '2026-12-27', color: '#ffbe5a' },
    { id: 'gifts', label: 'Noël : 1 ticket/jour', from: '2026-12-24', to: '2026-12-26', color: '#ff6e6e' },
    { id: 'weekend', label: 'Week-end ×2 butin', from: '2026-12-19', to: '2026-12-20', color: '#c8c8c8' },
  ],
};

// Récompenses du passe (gratuit + premium), palier 1 à 30.
export const AURORA_PASS = Array.from({ length: AURORA_FEST.pass.tiers }, (_, i) => {
  const t = i + 1;
  const free = t % 10 === 0 ? { ticketLimited: 2 } : t % 5 === 0 ? { ticketLimited: 1 } : t % 3 === 0 ? { ticketPermanent: 1 } : t % 2 === 0 ? { shards: 200 } : { gems: 50 };
  const premium = t === 30 ? { ssrFragment: 1 } : t % 5 === 0 ? { ticketLimited: 2 } : t % 3 === 0 ? { grimoire: 10 } : t % 2 === 0 ? { ascension: 2 } : { gems: 120 };
  return { tier: t, at: t * AURORA_FEST.pass.per, free, premium };
});

// ---- Dates ---------------------------------------------------------------------------------------------------------
export const auroraStart = () => ms(AURORA_FEST.from);
export const auroraEnd = () => ms(AURORA_FEST.to) + DAY; // le 28/12 à 0 h : fin et conversion en or
export const dayStart = (iso) => ms(iso);
export const dayEnd = (iso) => ms(iso) + DAY;
export const auroraOpen = (t) => auroraStart() <= t && t < auroraEnd();
// Semaine du Festival à l'instant t : 1, 2, ou 0 (avant / après).
export function auroraWeek(t) {
  for (const w of AURORA_FEST.weeks) if (dayStart(w.from) <= t && t < dayEnd(w.to)) return w.n;
  return 0;
}
export const weekOf = (n) => AURORA_FEST.weeks.find((w) => w.n === n);
// Région i (0..3) ouverte à l'instant t (régions de la semaine 2 : à partir du 21/12).
export const regionOpenAt = (i) => dayStart(weekOf(AURORA_FEST.regions[i].week).from);
export const regionOpen = (i, t) => auroraOpen(t) && t >= regionOpenAt(i);
// Nature d'une étape n (1..40) : 'chest' (5e de la région), 'boss' (10e), sinon 'fight'.
export function auroraStageKind(n) {
  const k = ((n - 1) % AURORA_FEST.map.stagesPerRegion) + 1;
  return k === AURORA_FEST.map.chestAt ? 'chest' : k === AURORA_FEST.map.stagesPerRegion ? 'boss' : 'fight';
}
export const auroraTotalStages = () => AURORA_FEST.regions.length * AURORA_FEST.map.stagesPerRegion;
// World Boss du Festival dans sa fenêtre à l'instant t.
export const bossWindowOpen = (b, t) => dayStart(b.from) <= t && t < dayEnd(b.to);

// Feuille de fête (forme de festMonth().grand) pour le moteur des Fêtes : `start`/`end` en ms.
export function auroraSheet() {
  const f = AURORA_FEST;
  return { ...f, regionNames: f.regions.map((r) => r.name), boss: f.bosses[0].id, start: auroraStart(), playEnd: auroraEnd(), end: auroraEnd() };
}
