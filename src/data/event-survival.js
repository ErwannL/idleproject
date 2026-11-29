// v10.23 lot C-3 : SURVIE DES COMPAGNONS (grand événement du mois, jours 1 à 14 ; docs/plan-v1023.md §3 lot C-3).
// Un compagnon choisi par le joueur affronte des vagues de plus en plus fortes, résolues une par une comme la Brèche
// (core/fest.js riftFight) : dégâts du compagnon × durée contre les PV de la vague. Entre deux vagues : 1 amélioration
// au choix sur 3. 3 essais par jour. Score = meilleure vague. Récompenses aux vagues 10 à 70 (une fois par mois).
// Récompenses : seulement des monnaies existantes (gemmes, tickets, or, grimoires, pierres d'ascension, éclats).

export const SURVIVAL_RULES = {
  triesPerDay: 3,
  lives: 3, // une vague perdue coûte une vie ; plus de vie : l'essai est fini
  fightSeconds: 20,
  maxWave: 70,
  // Niveau de la vague n : record × (from + per × n). Vague 1 ≈ 0,32 × record, vague 70 ≈ 2,1 × record.
  scale: { from: 0.3, per: 0.026 },
  // Part des dégâts du héros portée par un seul compagnon (× son multiplicateur de compagnon, core/companions.js).
  unitShare: 0.25,
  featuredMult: 2, // compagnons du mois (vedette de la bannière, héros gratuit) : comptent double
};

// Améliorations (1 au choix sur 3 après chaque vague gagnée). dmg : +% de dégâts ; secs : secondes en plus ;
// lives : vie en plus ; heal : vies rendues (plafonnées au départ) ; armor : PV de la vague réduits.
export const SURVIVAL_UPGRADES = {
  fury: { name: 'Furie', text: 'Dégâts +20 %', dmg: 0.2 },
  edge: { name: 'Lame affûtée', text: 'Dégâts +12 %, +2 s', dmg: 0.12, secs: 2 },
  focus: { name: 'Concentration', text: 'Combat +4 s', secs: 4 },
  heart: { name: 'Second souffle', text: '+1 vie', lives: 1 },
  mend: { name: 'Pansement', text: 'Rend 1 vie perdue', heal: 1 },
  ward: { name: 'Garde', text: 'Vagues −8 % de PV', armor: 0.08 },
  frenzy: { name: 'Frénésie', text: 'Dégâts +35 %, −3 s', dmg: 0.35, secs: -3 },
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
    day: typeof s.day === 'string' ? s.day.slice(0, 10) : '', tries: int(s.tries, 99), best: int(s.best, SURVIVAL_RULES.maxWave),
    bestUnit: typeof s.bestUnit === 'string' ? s.bestUnit.slice(0, 32) : '',
    claimed: Array.isArray(s.claimed) ? [...new Set(s.claimed.filter((w) => SURVIVAL_REWARDS[w]))] : [],
    run: r ? { unit: r.unit, wave: Math.max(1, int(r.wave, SURVIVAL_RULES.maxWave + 1)), hp: int(r.hp, 20), max: Math.max(1, int(r.max, 20)),
      upgrades: ups(r.upgrades, SURVIVAL_RULES.maxWave), offer: Array.isArray(r.offer) ? ups(r.offer, 3) : null, seed: int(r.seed, 2 ** 32) } : null,
  };
}
