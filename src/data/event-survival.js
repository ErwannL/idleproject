// v10.23 lot C-3 : SURVIE DES COMPAGNONS (grand événement du mois, jours 1 à 14 ; docs/plan-v1023.md §3 lot C-3).
// v10.34.0 : un compagnon choisi par le joueur tient jusqu'à sa chute contre des vagues sans fin (voir SURVIVAL_RULES).
// 3 essais par jour. Score = meilleure vague. Récompenses aux vagues 10 à 70 (une fois par mois).
// Récompenses : seulement des monnaies existantes (gemmes, tickets, or, grimoires, pierres d'ascension, éclats).

// v10.34.0 : VRAIE SURVIE. Plus de « 3 vies » ni de « vague 70 sur 70 » : le compagnon a une barre de PV et affronte des
// vagues sans fin, l'une après l'autre, jusqu'à sa chute. Chaque vague le blesse pendant qu'il la combat (plus elle
// dure, plus il perd de PV) ; entre deux vagues il ne récupère qu'un peu. Toutes les 3 vagues : 1 amélioration sur 3.
// Score = meilleure vague tenue. Les paliers 10 à 70 restent des récompenses, pas une fin.
export const SURVIVAL_RULES = {
  triesPerDay: 3,
  pickEvery: 3, // une amélioration au choix toutes les 3 vagues tenues
  // Niveau de la vague n : record × (from + per × n). Vague 1 ≈ 0,32 × record, vague 40 ≈ 1,3 × record.
  scale: { from: 0.3, per: 0.026 },
  // Part des dégâts du héros portée par un seul compagnon (× son multiplicateur de compagnon, core/companions.js).
  unitShare: 0.25,
  featuredMult: 2, // compagnons du mois (vedette de la bannière, héros gratuit) : comptent double
  // Pression des monstres : PV perdus par seconde de combat, en part des PV max. Elle monte avec la vague.
  pressure: { base: 0.02, per: 0.0012 },
  regen: 0.08, // PV rendus entre deux vagues (part des PV max)
  maxSegment: 400, // garde-fou : vagues jouées d'un coup au plus
};

// Améliorations (1 au choix sur 3 toutes les 3 vagues). dmg : +% de dégâts ; tough : dégâts reçus −x ;
// heal : PV rendus tout de suite ; regen : PV rendus en plus entre deux vagues ; armor : PV des vagues réduits.
export const SURVIVAL_UPGRADES = {
  fury: { name: 'Furie', text: 'Dégâts +20 %', dmg: 0.2 },
  edge: { name: 'Lame affûtée', text: 'Dégâts +12 %, soins +3 % par vague', dmg: 0.12, regen: 0.03 },
  focus: { name: 'Peau de givre', text: 'Dégâts reçus −15 %', tough: 0.15 },
  heart: { name: 'Second souffle', text: 'Rend 50 % des PV', heal: 0.5 },
  mend: { name: 'Pansement', text: 'Soins +6 % par vague', regen: 0.06 },
  ward: { name: 'Garde', text: 'Vagues −8 % de PV', armor: 0.08 },
  frenzy: { name: 'Frénésie', text: 'Dégâts +35 %, dégâts reçus +10 %', dmg: 0.35, tough: -0.1 },
};

// Récompenses de palier (une fois par mois, à récupérer quand le record atteint la vague).
export const SURVIVAL_REWARDS = {
  10: { gold: 50000, shards: 200 },
  20: { gems: 100, grimoire: 2 },
  30: { ticketPermanent: 1, shards: 400 },
  40: { gems: 200, ascension: 1 },
  50: { ticketLimited: 1, grimoire: 4 },
  60: { gems: 300, ascension: 2 },
  70: { ticketLimited: 2, gems: 300 },
};
export const SURVIVAL_WAVES = Object.keys(SURVIVAL_REWARDS).map(Number);

// Nettoyage d'une sauvegarde (data/fest.js sanitizeFestRecord) : champ `survival` de rec.fest.
export function sanitizeSurvival(s) {
  if (!s || typeof s !== 'object') return undefined;
  const int = (v, max) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
  const ups = (a, n) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string' && SURVIVAL_UPGRADES[x]).slice(0, n) : []);
  const r = s.run && typeof s.run === 'object' && typeof s.run.unit === 'string' && s.run.unit.length <= 32 ? s.run : null;
  return {
    day: typeof s.day === 'string' ? s.day.slice(0, 10) : '', tries: int(s.tries, 99), best: int(s.best, 9999),
    bestUnit: typeof s.bestUnit === 'string' ? s.bestUnit.slice(0, 32) : '',
    claimed: Array.isArray(s.claimed) ? [...new Set(s.claimed.filter((w) => SURVIVAL_REWARDS[w]))] : [],
    // v10.34.0 : `hp` en millièmes des PV max (1000 = plein). Un essai d'avant (3 vies, champ `v` absent) repart plein.
    run: r ? { v: 2, unit: r.unit, wave: Math.max(1, int(r.wave, 9999)), hp: r.v === 2 ? int(r.hp, 1000) : 1000,
      upgrades: ups(r.upgrades, 9999), offer: Array.isArray(r.offer) ? ups(r.offer, 3) : null, seed: int(r.seed, 2 ** 32) } : null,
  };
}
