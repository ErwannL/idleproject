// v10.27.0 (F) : le niveau des compagnons est un NIVEAU D'ÉQUIPE partagé, plafonné à COMPANION_RULES.maxLevel.
// Une fois au plafond, ce qui reste à faire pour un compagnon : étoiles (copies), éveil, niveaux de compétence.
import { COMPANION_RULES } from '../data/companions.js';
import { companionById, isAwakened, teamKind, unitLevel } from './companions.js';
import { SKILL_KINDS, skillCap, skillLevels } from './progression.js';
import { SKILL_CAPS } from '../data/progression.js';

export function teamLevelInfo(state, kind = 'ally') {
  const level = Math.min(COMPANION_RULES.maxLevel, state.companions?.teamLevel?.[kind] ?? 1);
  const max = COMPANION_RULES.maxLevel;
  const maxed = level >= max;
  const who = kind === 'pet' ? 'familiers' : 'compagnons';
  return {
    level, max, maxed,
    label: `Niveau d'équipe ${level}/${max}${maxed ? ' (max)' : ''}`,
    text: maxed ? `Niveau d'équipe ${level}/${max} (max) : tous tes ${who} sont à ce niveau`
      : `Niveau d'équipe ${level}/${max} : tous tes ${who} partagent ce niveau`,
    tip: `Le niveau est commun à toute l'équipe : chaque ${kind === 'pet' ? 'familier' : 'compagnon'} obtenu arrive directement au niveau ${level}.`
      + (maxed ? ' Pour progresser encore : les étoiles (copies), l\'éveil et les compétences.' : ''),
  };
}

// Ce qui reste à améliorer pour un compagnon possédé (vrais chiffres). null si pas encore obtenu.
export function companionProgress(state, id) {
  const owned = state.companions?.owned?.[id];
  const c = companionById(id);
  if (!owned || !c) return null;
  const kind = teamKind(c);
  const copies = Math.max(1, Math.min(COMPANION_RULES.maxCopies, owned.stars ?? 1));
  const lv = skillLevels(owned);
  // Plafond final des compétences (ultime : 10 seulement après assez de copies) : on compte vers le plafond final.
  const skills = SKILL_KINDS.map((k) => ({ kind: k, level: Math.min(lv[k], SKILL_CAPS[k]), cap: skillCap(owned, k), max: SKILL_CAPS[k] }));
  const skillDone = skills.reduce((t, s) => t + s.level, 0);
  const skillMax = skills.reduce((t, s) => t + s.max, 0);
  const awakenable = c.kind === 'ally';
  return {
    level: unitLevel(state, id), maxLevel: COMPANION_RULES.maxLevel, team: teamLevelInfo(state, kind),
    stars: copies - 1, maxStars: COMPANION_RULES.maxCopies - 1, copies, maxCopies: COMPANION_RULES.maxCopies,
    awakenable, awakened: awakenable && isAwakened(state, id),
    skills, skillDone, skillMax,
  };
}
