// v10.41 (test d'un débutant) : anglais des textes ajoutés ou changés (Talents : le Cœur d'abord, Abonnements, Familiers,
// Collections, Expéditions). Branché à la fin de ./en.js, sans écraser l'existant.
let LK = () => null;
const t = (s) => LK(s) ?? s;
export const EXACT_1041 = {
  "D'abord : Cœur du chevalier (commun aux 3 branches)": "First: Knight's Heart (shared by all 3 branches)",
  "D'abord le Cœur du chevalier": "Knight's Heart first",
  'Premier talent': 'First talent',
  'tickets de bannière limitée': 'limited banner tickets',
  'tickets permanents': 'permanent tickets',
  'Collections complétées': 'Collections completed',
  'Aucun compagnon libre à envoyer': 'No free companion to send',
  'Toutes les places sont en route': 'Every slot is already on the road',
  'Deux systèmes : les Collections (pourcentage global et paliers de chaque section) et le Musée (un objet ancestral par vitrine, bonus permanent, sans effet sur le pourcentage).':
    'Two systems: the Collections (overall percentage and tiers in each section) and the Museum (one ancestral item per showcase, permanent bonus, no effect on the percentage).',
};
export const patterns1041 = (lookup = () => null) => { LK = lookup; return [
  [/^Niv\. des familiers (\d+)\/(\d+)$/, 'Pets lv. $1/$2'],
  [/^Collections complétées à ([\d,]+) %$/, (m) => `Collections ${m[1].replace(',', '.')} % complete`],
  [/^Collections : (.+)$/, (m) => `Collections: ${t(m[1])}`],
]; };
