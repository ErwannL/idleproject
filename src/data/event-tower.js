// v10.23 lot D-1 : données de l'événement secondaire (jours 15 à 28) — Tour des Épreuves, missions « Semaine 2 ».
// Données pures (sans import du jeu) : lues par core/event-tower.js, core/fest.js et le nettoyage des sauvegardes (data/fest.js).
// La Faille dimensionnelle est la Brèche (FEST_RULES.rift, core/fest.js) ouverte au secondaire : rien à redéfinir ici.

// Tour des Épreuves : 20 étages, une règle par étage, combat résolu d'un coup comme la Brèche (dégâts × durée contre les PV
// du gardien). Une défaite termine l'ascension (comme la Tour de l'Éternité). 3 ascensions par jour, sans réserve.
export const EVENT_TOWER = {
  floors: 20, perDay: 3, fightSeconds: 30,
  scale: { from: 0.7, per: 0.04 }, // étage n : record × (0,7 + 0,04 n) → de 0,74 à 1,5 × le record
  coins: { base: 5, per: 1 }, // étage n gagné : 5 + n (monnaie du mois)
  // Récompense tous les 5 étages (une fois par quinzaine), à récupérer quand le record de la quinzaine l'atteint.
  milestones: { 5: { gems: 100, shards: 300 }, 10: { ticketLimited: 1, grimoire: 10 }, 15: { ascension: 5, ticketPermanent: 2 }, 20: { ticketLimited: 2, gems: 200 } },
};
// Effets des règles d'étage (noms et textes : TOWER_RULES de core/tower.js pour les 4 premières, reprises en lecture seule).
// hp : PV du gardien × ; secs : secondes de combat en plus / en moins ; dmg : dégâts du héros ×.
export const EVENT_TOWER_EFFECTS = {
  thick: { hp: 1.4 },
  fierce: { secs: -6 },
  noregen: { secs: -8 },
  swift: { secs: -5 },
  ward: { dmg: 0.8, name: 'Bouclier runique', text: 'Le héros fait 20 % de dégâts en moins.' },
  rush: { secs: -10, dmg: 1.15, name: 'Course contre la montre', text: 'Combat de 20 s, mais +15 % de dégâts.' },
};

// Missions « Semaine 2 » (onglet du même nom, lot C-5) : propres au mode du secondaire. Progrès compté au moment où il
// change (victoire d'un palier / d'un étage, fin d'une course) : jamais deux fois. `best` : lu dans le record du mode.
export const WEEK2_MISSIONS = {
  rift: [
    { id: 'w2_rift_floors', type: 'floors', n: 20, coins: 30, give: { ticketPermanent: 2 }, label: 'Gagner {n} paliers de la Faille' },
    { id: 'w2_rift_runs', type: 'runs', n: 8, coins: 25, give: { shards: 300 }, label: 'Terminer {n} courses dans la Faille' },
    { id: 'w2_rift_best', type: 'best', n: 10, coins: 40, give: { ticketLimited: 1 }, label: 'Atteindre le palier {n} de la Faille' },
  ],
  tower: [
    { id: 'w2_tower_floors', type: 'floors', n: 40, coins: 30, give: { ticketPermanent: 2 }, label: 'Gagner {n} étages de la Tour' },
    { id: 'w2_tower_runs', type: 'runs', n: 8, coins: 25, give: { shards: 300 }, label: 'Terminer {n} ascensions de la Tour' },
    { id: 'w2_tower_best', type: 'best', n: 20, coins: 40, give: { ticketLimited: 1 }, label: 'Atteindre l\'étage {n} de la Tour' },
  ],
};

// Boutique de la 2e partie (FEST_SHOPS.light, data/fest.js) : articles ajoutés au secondaire (en plus de ceux de la 10.14).
export const WEEK2_SHOP = [
  { id: 'grimoire', give: { grimoire: 10 }, price: 15, stock: 4 },
  { id: 'ascension', give: { ascension: 5 }, price: 20, stock: 3 },
];

// Nettoyage des sauvegardes (appelé par sanitizeFestRecord, data/fest.js) : rec.fest.tower et rec.fest.week2.
export function sanitizeSecondary(raw) {
  const out = {};
  const int = (v, max = 1e9) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
  const day = (v) => (typeof v === 'string' ? v.slice(0, 10) : '');
  const t = raw?.tower;
  if (t && typeof t === 'object') {
    const F = EVENT_TOWER.floors;
    const run = t.run && typeof t.run === 'object' ? t.run : null;
    out.tower = { day: day(t.day), used: int(t.used, EVENT_TOWER.perDay), best: int(t.best, F), floors: int(t.floors, 1e6), runs: int(t.runs, 1e6),
      claimed: Array.isArray(t.claimed) ? [...new Set(t.claimed.filter((x) => EVENT_TOWER.milestones[x]))] : [],
      run: run ? { floor: Math.max(1, int(run.floor, F)), coins: int(run.coins) } : null };
  }
  const w = raw?.week2;
  if (w && typeof w === 'object') {
    const ids = new Set(Object.values(WEEK2_MISSIONS).flat().map((m) => m.id));
    out.week2 = { p: { floors: int(w.p?.floors, 1e6), runs: int(w.p?.runs, 1e6) },
      claimed: Array.isArray(w.claimed) ? [...new Set(w.claimed.filter((x) => ids.has(x)))] : [] };
  }
  return out;
}
