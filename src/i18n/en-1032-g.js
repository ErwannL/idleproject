// v10.32 (G) : anglais de l'XP d'ouvrier et de l'étiquette « équipe / expédition » des cartes d'ouvrier. Motifs en tête de liste.
export const EXACT_1032G = {
  'Comment monte un ouvrier ?': 'How does a worker level up?',
};
const dur = (s) => String(s).replace(/ h /, ' h ');
export const patterns1032G = (lookup) => {
  const t = (s) => lookup(s) ?? s;
  return [
    [/^\+1 XP par minute de travail · niveau maximal$/, () => '+1 XP per minute of work · max level'],
    [/^\+1 XP par minute de travail · niveau (\d+) dans (.+)$/, (m) => `+1 XP per minute of work · level ${m[1]} in ${dur(m[2])}`],
    [/^(.+) · (.+) · Niv\. (\d+) · \+(\d+) % de vitesse · (équipe|expédition)$/, (m) => `${t(m[1])} · ${t(m[2])} · Lv. ${m[3]} · +${m[4]}% speed · ${m[5] === 'équipe' ? 'team' : 'expedition'}`],
    [/^Un ouvrier gagne 1 XP par minute passée dans un bâtiment\. Chaque niveau donne \+(\d+) % de vitesse à ce bâtiment, jusqu'au niveau (\d+) \(soit \+(\d+) %\)\. Il garde son niveau s'il change de bâtiment\.$/,
      (m) => `A worker earns 1 XP per minute spent in a building. Each level gives +${m[1]}% speed to that building, up to level ${m[2]} (that is +${m[3]}%). They keep their level when changing buildings.`],
  ];
};
