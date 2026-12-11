// v10.42 (B-5) : le boss qui bat le héros 2 fois de suite reçoit UN conseil chiffré, calculé par le jeu, et le bouton
// « Retenter » se cache jusqu'à ce que le conseil soit suivi ou que 3 minutes de jeu passent.
// État : state.bossTip = { stage, losses, at, [kind, key, n, base, gain, farm] } (voir migrations-v1042.js).
//  - stage : étape du boss ; losses : défaites d'affilée contre lui ; at : temps de jeu (playSeconds) de la dernière défaite.
//  - kind/key/n/base/gain/farm : le conseil, figé à la première lecture après la 2e défaite (le texte ne bouge plus).
import { BALANCE } from '../data/balance.js';
import { heroPower, stageLabel } from './combat.js';
import { bulkPlan } from './economy.js';
import { upgradeOpen } from './unlocks.js';
import { canEquip } from './classes.js';
import { heroSlot } from '../data/items.js';
import { withInherited } from './forge.js';
import { formatNumber } from './format.js';
import { computeHeroStats } from './stats.js';
import { isUpgrade } from './inventory.js';

export const BOSS_TIP = { afterLosses: 2, hideSeconds: 180, maxLevels: 60 } // v10.45 : jusqu'à 60 niveaux (le coût en or tranche);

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

// v10.45 (audit v10.43, P1 n° 5) : le conseil dit COMBIEN de dégâts il manque et choisit le moyen le plus rentable.
//  - L'écart vient du combat perdu : le boss d'étape avait encore `left` % de vie à la mort du héros (bossRetry.left, noté
//    par core/combat.js). Avec la même survie, il fallait environ 1 / (1 − left) fois plus de dégâts, avec la marge de 15 %
//    du « Retenter » automatique. Sans `left` (vieille sauvegarde), on retombe sur cette marge seule (×1,15).
//  - Ce qui a été gagné depuis la défaite (puissance du moteur, heroPower) réduit d'autant l'écart.
//  - On compte en DÉGÂTS/S, pas en puissance : vérifié avec le moteur (tools/audit-v1045/mur.mjs), des PV en plus ne font
//    pas tomber un boss qui gagne à l'usure, des dégâts si.
export const TIP_MARGIN = 1.15;
export function bossGap(state, balance = BALANCE) {
  const r = state.bossRetry;
  if (!r) return null;
  const left = Number.isFinite(r.left) ? r.left : r.hpPct; // left : boss d'étape (v10.45) ; hpPct : modes à boss final
  const hp = Number.isFinite(left) ? Math.min(95, Math.max(0, left)) : 0;
  const atLoss = TIP_MARGIN / (1 - hp / 100); // dégâts/s qu'il fallait, en multiple de ceux du combat perdu
  const powNow = heroPower(state, balance);
  const grown = r.power > 0 && powNow > 0 ? powNow / r.power : 1;
  const ratio = Math.max(1, atLoss / Math.max(1, grown));
  const cur = computeHeroStats(state, balance).dps;
  return { cur, need: cur * ratio, ratio };
}
const dpsOf = (state, balance) => computeHeroStats(state, balance).dps;
// Assez fort pour retenter : l'écart chiffré est comblé (dégâts/s), ou la puissance du « Retenter » automatique est là.
function gapClosed(state, balance) {
  const r = state.bossRetry;
  if (!r) return false;
  const g = bossGap(state, balance);
  return g.ratio <= 1.0001;
}

// Nombre de niveaux qui suffisent pour atteindre les dégâts/s demandés (null si trop nombreux ou ligne fermée).
function levelsToReach(state, key, needed, balance, max = BOSS_TIP.maxLevels) {
  if (!balance.upgrades[key] || !upgradeOpen(state, key, balance)) return null;
  const lv = state.upgrades[key] ?? 0;
  const cap = balance.upgrades[key].maxLevel ?? Infinity;
  for (let n = 1; n <= max && lv + n <= cap; n++) {
    if (dpsOf({ ...state, upgrades: { ...state.upgrades, [key]: lv + n } }, balance) >= needed) return n;
  }
  return null;
}

// Le meilleur objet du Sac pour les dégâts du héros (renforts hérités compris), seulement s'il est meilleur au total
// (même verdict que la fiche et le Sceau : isUpgrade). null sinon.
function bestBagItem(state, balance) {
  const cur = dpsOf(state, balance);
  let best = null;
  for (const item of state.inventory ?? []) {
    if (!canEquip(state, item) || !isUpgrade(state, item, balance)) continue;
    const slot = heroSlot(item);
    const d = dpsOf({ ...state, equipment: { ...state.equipment, [slot]: withInherited(state, item, balance) } }, balance);
    if (d > cur * 1.01 && (!best || d > best.dps)) best = { item, dps: d };
  }
  return best;
}

// Les moyens possibles. Un objet du Sac est gratuit ; des niveaux de Dégâts coûtent de l'or.
// Règle : d'abord ce qui SUFFIT (gratuit d'abord, puis le moins cher) ; sinon ce qui rapproche le plus (au moins +10 %) ;
// sinon farmer l'étape d'avant (l'or manque).
function computeTip(state, balance) {
  const cur = dpsOf(state, balance);
  const gap = bossGap(state, balance) ?? { need: cur, ratio: 1 };
  const need = gap.need;
  const ratio = Math.round(Math.max(1, gap.ratio) * 100) / 100;
  const opts = [];
  const bag = bestBagItem(state, balance);
  if (bag) opts.push({ kind: 'equip', id: bag.item.id, name: bag.item.name, cost: 0, dps: bag.dps, enough: bag.dps >= need });
  const key = 'damage';
  const lv = state.upgrades[key] ?? 0;
  const n = levelsToReach(state, key, need, balance);
  const cost = n !== null ? bulkPlan(state, key, n, balance).cost : Infinity;
  if (n !== null && cost <= (state.gold ?? 0)) opts.push({ kind: 'upgrade', key, n, base: lv, cost, dps: dpsOf({ ...state, upgrades: { ...state.upgrades, [key]: lv + n } }, balance), enough: true });
  else if (balance.upgrades[key] && upgradeOpen(state, key, balance)) {
    const plan = bulkPlan(state, key, 'max', balance); // tout ce que l'or permet
    if (plan.count > 0) {
      const d = dpsOf({ ...state, upgrades: { ...state.upgrades, [key]: lv + plan.count } }, balance);
      opts.push({ kind: 'upgrade', key, n: plan.count, base: lv, cost: plan.cost, dps: d, enough: d >= need });
    }
  }
  const enough = opts.filter((o) => o.enough).sort((a, b) => a.cost - b.cost || b.dps - a.dps);
  const closer = opts.filter((o) => o.dps >= cur * 1.1).sort((a, b) => b.dps - a.dps);
  const pick = enough[0] ?? closer[0] ?? null;
  const farm = Math.max(1, (state.bossRetry?.stage ?? state.stage + 1) - 1);
  if (!pick) return { kind: 'farm', farm, ratio };
  const gain = Math.max(1, Math.round((pick.dps / cur - 1) * 100));
  const out = { kind: pick.kind, gain, ratio, cost: pick.cost };
  if (!pick.enough) Object.assign(out, { part: true, farm }); // ne suffit pas seul : « …, puis farme l'étape X »
  if (pick.kind === 'equip') Object.assign(out, { id: pick.id, name: pick.name });
  else Object.assign(out, { key: pick.key, n: pick.n, base: pick.base });
  return out;
}

// Le conseil (créé et figé à la première demande après la 2e défaite). null : pas de conseil à donner.
export function bossTip(state, balance = BALANCE) {
  const t = bossTipState(state);
  if (!t || t.losses < BOSS_TIP.afterLosses || !state.bossRetry) return null;
  if (!t.kind) Object.assign(t, computeTip(state, balance));
  return t;
}

const UPGRADE_NAMES = { damage: 'Dégâts', vitality: 'Points de vie' };
// « Il te manque environ ×3 » (×2 et plus) ou « 40 % » (moins de ×2).
export function gapText(ratio) {
  if (!(ratio > 1.0001)) return null;
  if (ratio < 2) return `${Math.max(1, Math.round((ratio - 1) * 100))} %`;
  return `×${ratio < 10 ? String(Math.round(ratio * 10) / 10).replace('.', ',') : formatNumber(Math.round(ratio))}`;
}
const tipLine = (tip, state, balance) => {
  const body = tipBody(tip, state, balance);
  const g = gapText(tip.ratio);
  return g ? `Il te manque environ ${g} de dégâts : ${body}` : body[0].toUpperCase() + body.slice(1);
};
const then = (tip, balance) => (tip.part && tip.farm ? `, puis farme l'étape ${stageLabel(tip.farm, balance)}` : '');
const tipBody = (tip, state, balance) => {
  const head = '';
  if (tip.kind === 'upgrade') {
    const left = Math.max(1, tip.base + tip.n - (state.upgrades[tip.key] ?? 0));
    const name = UPGRADE_NAMES[tip.key] ?? tip.key;
    const cost = Number.isFinite(tip.cost) && tip.cost > 0 ? `, ${formatNumber(tip.cost)} or` : '';
    return `${head}monte ${name} de ${left} niveau${left > 1 ? 'x' : ''} (+${tip.gain} %${cost})${then(tip, balance)}`;
  }
  if (tip.kind === 'equip') return `${head}équipe ${tip.name} (+${tip.gain} %)${then(tip, balance)}`;
  return `${head}farme l'étape ${stageLabel(tip.farm, balance)} pendant ${Math.round(BOSS_TIP.hideSeconds / 60)} min pour l'or`;
};

// v10.45 : le bouton qui mène au conseil (même action que le Sceau). null : pas de bouton (farmer se fait seul).
export function bossTipAction(state, balance = BALANCE) {
  const t = bossTip(state, balance);
  if (!t) return null;
  if (t.kind === 'upgrade') {
    const left = Math.max(1, t.base + t.n - (state.upgrades[t.key] ?? 0));
    return { action: 'buy', key: t.key, amount: String(left), label: `+${left} ${UPGRADE_NAMES[t.key] ?? t.key}` };
  }
  if (t.kind === 'equip' && (state.inventory ?? []).some((i) => i.id === t.id)) return { action: 'equip', id: t.id, label: 'Équiper' };
  return null;
}

// Texte du conseil figé (le texte ne bouge plus tant que « Retenter » est caché).
export function bossTipText(state, balance = BALANCE) {
  const t = bossTip(state, balance);
  return t ? tipLine(t, state, balance) : null;
}

// Texte du Sceau une fois « Retenter » revenu : toujours un conseil (recalculé), jamais « Boss trop fort » ; null avant la 2e défaite.
export function bossTipTextNow(state, balance = BALANCE) {
  const t = bossTip(state, balance);
  if (!t) return null;
  if (retryHidden(state, balance)) return tipLine(t, state, balance);
  if (gapClosed(state, balance)) return 'Retenter le boss (prêt)';
  return tipLine(liveTip(state, balance), state, balance);
}

// v10.45 : le conseil recalculé (Sceau, à chaque rafraîchissement) passe le Sac et 2 × 60 niveaux au moteur : gardé tant que
// rien d'utile ne change (seconde de jeu, or, niveaux, équipement, taille du Sac).
let live = { key: '', tip: null };
function liveTip(state, balance) {
  const key = `${Math.floor(state.playSeconds ?? 0)}|${state.gold}|${state.upgrades?.damage}|${state.upgrades?.vitality}|${(state.inventory ?? []).length}|${Object.values(state.equipment ?? {}).map((i) => i?.id).join()}|${state.bossRetry?.stage}`;
  if (live.key !== key) live = { key, tip: computeTip(state, balance) };
  return live.tip;
}

// Le conseil a-t-il été suivi (niveaux achetés, puissance atteinte) ou le délai de 3 min est-il passé ?
export function bossTipFollowed(state, balance = BALANCE) {
  const t = bossTipState(state);
  if (!t || t.losses < BOSS_TIP.afterLosses) return true;
  if (play(state) - t.at >= BOSS_TIP.hideSeconds) return true;
  if (gapClosed(state, balance)) return true;
  if (t.kind === 'upgrade' && (state.upgrades[t.key] ?? 0) >= t.base + t.n) return true;
  if (t.kind === 'equip' && !(state.inventory ?? []).some((i) => i.id === t.id)) return true; // objet équipé (ou recyclé)
  return false;
}

// Le bouton « Retenter » est caché : 2 défaites ou plus, conseil pas suivi, moins de 3 min.
export function retryHidden(state, balance = BALANCE) {
  if (!bossTip(state, balance)) return false; // fige le conseil au passage
  return !bossTipFollowed(state, balance);
}
