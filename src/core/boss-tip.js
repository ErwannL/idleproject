// v10.42 (B-5) : le boss qui bat le héros 2 fois de suite reçoit UN conseil chiffré, calculé par le jeu, et le bouton
// « Retenter » se cache jusqu'à ce que le conseil soit suivi ou que 3 minutes de jeu passent.
// État : state.bossTip = { stage, losses, at, [kind, key, n, base, gain, farm] } (voir migrations-v1042.js).
//  - stage : étape du boss ; losses : défaites d'affilée contre lui ; at : temps de jeu (playSeconds) de la dernière défaite.
//  - kind/key/n/base/gain/farm : le conseil, figé à la première lecture après la 2e défaite (le texte ne bouge plus).
import { BALANCE } from '../data/balance.js';
import { heroPower, stageLabel } from './combat.js';
import { bulkPlan } from './economy.js';
import { upgradeOpen } from './unlocks.js';

export const BOSS_TIP = { afterLosses: 2, hideSeconds: 180, maxLevels: 25 };

const play = (state) => state.playSeconds ?? 0;

// Le suivi de défaites de CE boss, encore d'actualité (boss pas encore battu).
export function bossTipState(state) {
  const t = state?.bossTip;
  if (!t || !(t.losses >= 1) || (state.maxStage ?? 1) !== t.stage) return null;
  return t;
}

// Appelé par le combat à chaque défaite contre un boss d'étape (core/combat.js).
export function recordBossLoss(state, stage) {
  const prev = state.bossTip;
  const losses = prev && prev.stage === stage && (state.maxStage ?? 1) === stage ? prev.losses + 1 : 1;
  state.bossTip = { stage, losses, at: play(state) };
}

const powerNeeded = (state, balance) => {
  const r = state.bossRetry;
  return r ? r.power * balance.stages.bossRetryPower : null;
};

// Nombre de niveaux de Dégâts qui suffisent pour atteindre la puissance demandée (null si trop nombreux ou ligne fermée).
function levelsToReach(state, key, needed, balance, max = BOSS_TIP.maxLevels) {
  if (!balance.upgrades[key] || !upgradeOpen(state, key, balance)) return null;
  const lv = state.upgrades[key] ?? 0;
  for (let n = 1; n <= max; n++) {
    const s = { ...state, upgrades: { ...state.upgrades, [key]: lv + n } };
    if (heroPower(s, balance) >= needed) return n;
  }
  return null;
}

// Le conseil (créé et figé à la première demande après la 2e défaite). null : pas de conseil à donner.
export function bossTip(state, balance = BALANCE) {
  const t = bossTipState(state);
  if (!t || t.losses < BOSS_TIP.afterLosses || !state.bossRetry) return null;
  if (!t.kind) {
    const cur = heroPower(state, balance);
    const need = powerNeeded(state, balance) ?? cur;
    const key = 'damage';
    const n = levelsToReach(state, key, need, balance);
    const lv = state.upgrades[key] ?? 0;
    const affordable = n !== null && bulkPlan(state, key, n, balance).cost <= (state.gold ?? 0);
    if (n !== null && affordable) {
      const s = { ...state, upgrades: { ...state.upgrades, [key]: lv + n } };
      t.kind = 'upgrade'; t.key = key; t.n = n; t.base = lv;
      t.gain = Math.max(1, Math.round((heroPower(s, balance) / cur - 1) * 100));
    } else {
      t.kind = 'farm'; t.farm = Math.max(1, (state.bossRetry.stage ?? state.stage + 1) - 1);
    }
  }
  return t;
}

// Chiffre le conseil dans un objet {kind, key, n, gain, farm, minutes} (le texte est fait par l'écran, en français).
export function bossTipText(state, balance = BALANCE) {
  const t = bossTip(state, balance);
  if (!t) return null;
  const mins = Math.round(BOSS_TIP.hideSeconds / 60);
  if (t.kind === 'upgrade') {
    const left = Math.max(1, t.base + t.n - (state.upgrades[t.key] ?? 0));
    return `Monte Dégâts de ${left} niveau${left > 1 ? 'x' : ''} : +${t.gain} %`;
  }
  return `Farme l'étape ${stageLabel(t.farm, balance)} pendant ${mins} min`;
}

// Le conseil a-t-il été suivi (niveaux achetés, puissance atteinte) ou le délai de 3 min est-il passé ?
export function bossTipFollowed(state, balance = BALANCE) {
  const t = bossTipState(state);
  if (!t || t.losses < BOSS_TIP.afterLosses) return true;
  if (play(state) - t.at >= BOSS_TIP.hideSeconds) return true;
  const need = powerNeeded(state, balance);
  if (need !== null && heroPower(state, balance) >= need) return true;
  if (t.kind === 'upgrade' && (state.upgrades[t.key] ?? 0) >= t.base + t.n) return true;
  return false;
}

// Le bouton « Retenter » est caché : 2 défaites ou plus, conseil pas suivi, moins de 3 min.
export function retryHidden(state, balance = BALANCE) {
  if (!bossTip(state, balance)) return false; // fige le conseil au passage
  return !bossTipFollowed(state, balance);
}
