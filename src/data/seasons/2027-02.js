// v10.23 (B) : configuration du mois de février 2027 (voir 2027-01.js pour le schéma).
// Titres et monnaie : propositions à valider (le prompt 10.23 ne les donne pas) ; la monnaie reprend celle de février 2027
// déjà écrite en 10.14 (Cœurs de braise), qui colle au thème du feu.
export default {
  month: '2027-02',
  boss: 'ash_king', // Ignarok, la Manticore des Cendres (Feu, ×2,3, colossal ; v10.24)
  featured: 'seraphine', // Séraphine, Flamme écarlate (Légendaire, Feu, Berserker ; lot C6)
  freeHero: 'kael', // Kael, Chevalier des Braises (Épique, Feu, Guerrier ; lot C6)
  secondaryMode: 'tower', // Tour des Épreuves (lot D)
  titles: {
    grand: 'Le Règne des Cendres',
    grandTagline: 'Les cendres retombent sur le royaume.',
    secondary: 'Tour des Épreuves',
    secondaryTagline: '20 étages, une règle par étage.',
  },
  currency: { name: 'Cœurs de braise' },
  art: { key: null, banner: null, currency: 'assets/ui/art1014/fest_2027-02-g_coin.png' },
  todo: [
    'Bannière du grand événement : Ignarok, la Manticore des Cendres',
    'World Boss : assets/world-boss/ash_king/ (idle, attack, death, transform)',
    'Portraits et sprites : Kael, Séraphine',
  ],
  missions: null,
  shop: null,
  dates: null, // février 2027 a 28 jours : pas de jours d'échange (le secondaire va jusqu'au 28 inclus)
};
