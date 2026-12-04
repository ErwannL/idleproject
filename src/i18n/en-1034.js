// v10.34.0 : anglais de la vraie Survie (barre de PV, vagues sans fin).
export const EXACT_1034 = {
  'Détail': 'Details', // v10.35 : Objectifs › « Voir » (liste de ce qui est à récupérer)
  'Voir le détail de ce qui est à récupérer': 'See the details of what you can claim',
  'Sac vide : aller combattre': 'Empty bag: go fight',
  'Sac vide : va combattre pour trouver des objets': 'Empty bag: go fight to find items',
  'sans fin': 'endless',
  "Jusqu'à la chute": 'Until they fall',
  'Choisis une amélioration': 'Pick an upgrade',
  'Abandonner': 'Give up',
  'Reprendre le combat': 'Resume the fight',
  'Peau de givre': 'Frost skin',
  'Dégâts reçus −15 %': 'Damage taken −15%',
  'Rend 50 % des PV': 'Restores 50% HP',
  'Soins +6 % par vague': 'Healing +6% per wave',
  'Dégâts +12 %, soins +3 % par vague': 'Damage +12%, healing +3% per wave',
  'Dégâts +35 %, dégâts reçus +10 %': 'Damage +35%, damage taken +10%',
  "Ton compagnon affronte seul des vagues sans fin, jusqu'à sa chute. Il perd des PV pendant chaque vague et n'en récupère qu'un peu entre deux. Toutes les 3 vagues : 1 amélioration au choix sur 3.":
    'Your companion faces endless waves alone, until they fall. They lose HP during each wave and only recover a little between waves. Every 3 waves: pick 1 upgrade out of 3.',
};
export function patterns1034() {
  const waves = (n) => `${n} wave${n === '1' ? '' : 's'}`;
  return [
    [/^PV (\d+) %$/, (m) => `HP ${m[1]}%`],
    [/^Vague (\d+) tenue !$/, (m) => `Wave ${m[1]} held!`],
    [/^Vague (\d+) tenue : choisis une amélioration, le combat reprend aussitôt$/, (m) => `Wave ${m[1]} held: pick an upgrade, the fight resumes right away`],
    [/^Vague (\d+) tenue( · nouveau record)?$/, (m) => `Wave ${m[1]} held${m[2] ? ' · new record' : ''}`],
    [/^Prochaine vague : (\d+)$/, (m) => `Next wave: ${m[1]}`],
    [/^(\d+) vagues? tenues?$/, (m) => `${waves(m[1])} held`],
    [/^Survie terminée : (\d+) vagues? tenues?( · nouveau record)?$/, (m) => `Survival over: ${waves(m[1])} held${m[2] ? ' · new record' : ''}`],
    [/^(.+) est tombé$/, (m) => `${m[1]} has fallen`],
    [/^(.+) est tombé après$/, (m) => `${m[1]} fell after`],
    [/^(.+) a abandonné après$/, (m) => `${m[1]} gave up after`],
    [/^soin (\d+) % par vague$/, (m) => `healing ${m[1]}% per wave`],
    [/^dégâts reçus ([−+])(\d+) %$/, (m) => `damage taken ${m[1]}${m[2]}%`],
  ];
}
