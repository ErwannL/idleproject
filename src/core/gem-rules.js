// v10.48 (lot 4 B, audit v10.47 n° 1) : règles de gains de gemmes réglées par simulation (docs/mesures/v10.48/, variante V4).
// Deux règles, chiffres dans GEM_RULES (data/economy.js) :
//  - gemmes du combat (étapes, niveaux, monstres, élites, boss) dégressives avec le record : × (ref / record), entre floor et 1 ;
//    avant, elles grandissaient sans fin avec le record (51 à 66 % des gemmes d'un joueur très actif au 6e mois) ;
//  - bonus de début : perMinute gemmes par minute de combat joué, pendant les `days` premiers jours du compte
//    (sépare un joueur régulier d'un joueur occasionnel dès le 1er mois).
import { GEM_RULES } from '../data/economy.js';

const DAY = 86400000;

export function combatGemFactor(state, rules = GEM_RULES) {
  const c = rules.combat;
  if (!c?.ref) return 1;
  // v10.48.4 : record de toujours (records.bestStage) et pas seulement l'étape max depuis la Renaissance : remonter après une
  // Renaissance redonnait les gemmes du combat à plein (simulation : 300 à 500 invocations par mois au lieu de 200 à 300).
  const record = Math.max(1, state.maxStage ?? 1, state.records?.bestStage ?? 1);
  return Math.min(1, Math.max(c.floor ?? 0, c.ref / record));
}

// Gemmes d'une source de combat, arrondies (au moins 1 quand la source en donnait).
export function combatGems(state, n, rules = GEM_RULES) {
  if (!(n > 0)) return 0;
  return Math.max(1, Math.round(n * combatGemFactor(state, rules)));
}

export function startBonusDaysLeft(state, now = Date.now(), rules = GEM_RULES) {
  const b = rules.startBonus;
  if (!b?.perMinute) return 0;
  const left = b.days - (now - (state.createdAt ?? now)) / DAY;
  return left > 0 ? Math.ceil(left) : 0;
}

// Appelé à chaque pas de combat joué (pas les combats de mesure) ; renvoie les gemmes versées.
export function startBonusTick(state, dt, now = Date.now(), rules = GEM_RULES) {
  if (!(dt > 0) || !startBonusDaysLeft(state, now, rules)) return 0;
  const b = (state.startBonus ??= { acc: 0, given: 0 });
  b.acc += dt;
  if (b.acc < 60) return 0;
  const minutes = Math.floor(b.acc / 60);
  b.acc -= minutes * 60;
  const gems = minutes * rules.startBonus.perMinute;
  state.gems += gems;
  b.given += gems;
  return gems;
}
