// v10.24 lot 4bis : QUÊTES D'HISTOIRE du grand événement (prompt 10.24 § 2 bis).
// 7 quêtes par grand événement : la quête n s'ouvre le jour n (jours 1 à 7) et reste rattrapable jusqu'à la fin du jour 14
// (fin du jeu du grand événement). Données pures (sans import du jeu) : le mois les déclare dans data/seasons/AAAA-MM.js
// (`quests: [...]`), sinon le jeu générique ci-dessous sert de repli.
// Schéma d'une quête :
//   { id: 'q1'..'q7', day: 1..7, title, goal: { type, n }, talk: [{ who: 'free' | 'featured' | id d'unité, text }] (2 ou 3),
//     coins (monnaie du mois), give: { ticketLimited | ticketPermanent | grimoire | gems… }, copy: true (copie du héros gratuit) }
// Types d'objectif : progrès LU dans l'état du jeu (jamais un compteur à part, donc jamais compté deux fois) :
//   expedition_stage : étapes de l'Expédition franchies (rec.cleared)
//   boss_try         : essais terminés sur le World Boss du mois (rec.fest.story.p.boss_try, compté par core/event-boss.js)
//   survival_wave    : record de vague en Survie
//   challenge        : défis réussis
export const STORY_GOALS = {
  expedition_stage: { label: 'Franchir l\'étape {n} de l\'Expédition', go: 'hub:adventure', icon: 'icon_map' },
  boss_try: { label: 'Affronter le World Boss {n} fois', go: 'hub:boss', icon: 'icon_boss' },
  survival_wave: { label: 'Atteindre la vague {n} en Survie', go: 'hub:survival', icon: 'icon_heart' },
  challenge: { label: 'Réussir {n} défi{s}', go: 'hub:adventure', icon: 'icon_trophy' },
};
export const STORY_RULES = { count: 7, lastDay: 14 };

// Repli pour les mois sans histoire écrite : mêmes objectifs et mêmes gains, dialogue neutre.
export const GENERIC_QUESTS = [
  { id: 'q1', day: 1, title: 'Le départ', goal: { type: 'expedition_stage', n: 3 }, coins: 20, give: { ticketPermanent: 1, ascension: 5, mastery: 2 },
    talk: [{ who: 'free', text: 'Le grand événement commence. On part devant ?' }, { who: 'featured', text: 'Je te suis. Ouvre la route.' }] },
  { id: 'q2', day: 2, title: 'Premières traces', goal: { type: 'expedition_stage', n: 8 }, coins: 25, give: { grimoire: 10, ascension: 5, mastery: 2 },
    talk: [{ who: 'free', text: 'Des traces fraîches. Le boss n\'est pas loin.' }, { who: 'featured', text: 'Alors avançons encore.' }] },
  { id: 'q3', day: 3, title: 'Le défi', goal: { type: 'challenge', n: 1 }, coins: 30, give: { ticketLimited: 1, ascension: 5, mastery: 2 },
    talk: [{ who: 'featured', text: 'Montre-moi ce que tu vaux.' }, { who: 'free', text: 'Un défi ? Avec plaisir.' }] },
  { id: 'q4', day: 4, title: 'Tenir bon', goal: { type: 'survival_wave', n: 10 }, coins: 30, give: { grimoire: 15, ascension: 5, mastery: 2 },
    talk: [{ who: 'free', text: 'Ils arrivent par vagues. Tiens la ligne.' }, { who: 'featured', text: 'Je couvre ton flanc.' }] },
  { id: 'q5', day: 5, title: 'Plus loin', goal: { type: 'expedition_stage', n: 15 }, coins: 35, give: { ticketPermanent: 2, ascension: 5, mastery: 2 },
    talk: [{ who: 'featured', text: 'Le cœur de la région est tout proche.' }, { who: 'free', text: 'Encore un effort.' }] },
  { id: 'q6', day: 6, title: 'Sentir la menace', goal: { type: 'boss_try', n: 1 }, coins: 40, give: { ticketLimited: 1, ascension: 5, mastery: 2 },
    talk: [{ who: 'free', text: 'Le voilà. Un premier essai pour le jauger.' }, { who: 'featured', text: 'Regarde bien ses attaques.' }] },
  { id: 'q7', day: 7, title: 'Le vrai combat', goal: { type: 'boss_try', n: 3 }, coins: 60, give: { grimoire: 20, ascension: 5, mastery: 2 }, copy: true,
    talk: [{ who: 'free', text: 'Cette fois, on va jusqu\'au bout.' }, { who: 'featured', text: 'Ensemble.' }, { who: 'free', text: 'Je reste avec toi : compte sur moi.' }] },
];

// Contrôle d'une liste de quêtes (data/seasons/index.js seasonProblems). Renvoie la liste des problèmes.
export function questProblems(list) {
  const out = [];
  const str = (v) => typeof v === 'string' && v.trim() !== '';
  if (!Array.isArray(list) || list.length !== STORY_RULES.count) return ['quests : 7 quêtes attendues'];
  list.forEach((q, i) => {
    if (q.id !== `q${i + 1}` || q.day !== i + 1) out.push(`quests[${i}] : id q${i + 1}, jour ${i + 1}`);
    if (!str(q.title)) out.push(`quests[${i}].title`);
    if (!STORY_GOALS[q.goal?.type] || !(q.goal?.n > 0)) out.push(`quests[${i}].goal`);
    if (!Array.isArray(q.talk) || q.talk.length < 2 || q.talk.length > 3 || !q.talk.every((t) => str(t.who) && str(t.text))) out.push(`quests[${i}].talk`);
    if (!(q.coins >= 0) || (q.give != null && typeof q.give !== 'object')) out.push(`quests[${i}].gains`);
  });
  if (!list[6]?.copy) out.push('quests[6] : la quête 7 donne une copie du héros gratuit');
  return out;
}
