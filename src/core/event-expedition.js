// v10.23 lot C-1 : Expédition du grand événement (C1) = la Carte de la fête (3 régions × 10 étapes, core/fest.js festFight)
// + 1 à 3 étoiles par étape selon le temps restant au combat + 3 coffres d'étoiles (10, 20, 30 étoiles).
// festFight appelle expeditionStars (étoiles) et expeditionStageWon (relique des coffres « ? », héros gratuit) dans son bloc C-1.
import { EXPEDITION } from '../data/event-relics.js';
import { FEST_RULES } from '../data/fest.js';
import { currentFest, festEnsure } from './fest.js';
import { grantReward } from './rewards.js';
import { liveNow } from './live.js';
import { trackMissions } from './missions.js';
import { expRecord, findRelic } from './event-relics.js';

// ---- Héros gratuit (lot C-4) -----------------------------------------------------------------------------------------
// Point d'appel isolé : core/event-heroes.js (lot C-4) fournit grantFreeHeroCopy(state, f, key), idempotente par `key`.
// Tant que le lot C-4 n'est pas fusionné, rien n'est donné (pas de faux héros). À la fusion, main.js (bloc C-4) appelle :
//   setFreeHeroGranter(grantFreeHeroCopy);
let freeHeroGranter = null;
export function setFreeHeroGranter(fn) { freeHeroGranter = typeof fn === 'function' ? fn : null; }
export function freeHeroAt(state, f, n) {
  if (!EXPEDITION.freeHeroStages.includes(n) || !freeHeroGranter) return null;
  return freeHeroGranter(state, f, n) ?? null;
}

// Étoiles d'un combat gagné : part du combat utilisée = PV / dégâts sur toute la durée.
export function starsFor(dealt, hp) {
  if (!(dealt > 0) || dealt < hp) return 0;
  const used = hp / dealt;
  const [a, b] = EXPEDITION.starCuts;
  return used <= a ? 3 : used <= b ? 2 : 1;
}

// Note les étoiles de l'étape n (on garde le meilleur) ; renvoie { stars, gained }.
export function expeditionStars(state, f, n, dealt, hp) {
  const e = expRecord(state, f);
  const s = starsFor(dealt, hp);
  const before = e.stars[n] ?? 0;
  if (s > before) e.stars[n] = s;
  const gained = Math.max(0, s - before);
  if (gained) trackMissions(state, 'expedition_stars', gained);
  return { stars: Math.max(s, before), got: s, gained };
}

// Première victoire sur l'étape n : compteur de missions, relique du coffre « ? », héros gratuit (étapes 10, 20, 30).
export function expeditionStageWon(state, f, n) {
  trackMissions(state, 'expedition_stages', 1);
  const out = {};
  if (EXPEDITION.mysteryStages.includes(n)) out.relic = findRelic(state, f, `s${n}`);
  const hero = freeHeroAt(state, f, n);
  if (hero) out.hero = hero;
  if (EXPEDITION.worldEndStages?.includes(n)) out.world = grantReward(state, EXPEDITION.worldEndGive); // v10.28.0 C
  return out;
}

export const totalStars = (e) => Object.values(e?.stars ?? {}).reduce((s, v) => s + v, 0);

export function expeditionStatus(state, now = liveNow()) {
  const f = currentFest(now);
  if (!f || f.kind !== 'grand') return null;
  const rec = festEnsure(state, f);
  const e = expRecord(state, f);
  const stars = totalStars(e);
  const M = FEST_RULES.map;
  return {
    stars, total: M.regions * M.stagesPerRegion * EXPEDITION.maxStars, cleared: rec.cleared, byStage: { ...e.stars },
    chests: EXPEDITION.chests.map((c) => ({ at: c.at, give: c.give, ready: stars >= c.at && !e.chests.includes(c.at), claimed: e.chests.includes(c.at) })),
    mystery: EXPEDITION.mysteryStages.map((n) => ({ at: n, opened: e.relics.found.includes(`s${n}`) })),
  };
}

export function claimStarChest(state, at, now = liveNow()) {
  const f = currentFest(now);
  if (!f || f.kind !== 'grand') return null;
  const c = EXPEDITION.chests.find((x) => x.at === Number(at));
  const e = expRecord(state, f);
  if (!c || e.chests.includes(c.at) || totalStars(e) < c.at) return null;
  e.chests.push(c.at);
  const given = grantReward(state, c.give);
  const relic = findRelic(state, f, `c${c.at}`);
  return { at: c.at, given, relic };
}
