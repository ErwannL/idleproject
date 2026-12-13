// v10.42 (B-5) : le boss qui bat le héros 2 fois de suite reçoit UN conseil chiffré, calculé par le jeu, et le bouton
// « Retenter » se cache jusqu'à ce que le conseil soit suivi ou que 3 minutes de jeu passent.
// État : state.bossTip = { stage, losses, at, [kind, key, n, base, gain, farm] } (voir migrations-v1042.js).
//  - stage : étape du boss ; losses : défaites d'affilée contre lui ; at : temps de jeu (playSeconds) de la dernière défaite.
//  - kind/key/n/base/gain/farm : le conseil, figé à la première lecture après la 2e défaite (le texte ne bouge plus).
import { BALANCE } from '../data/balance.js';
import { bossesForStage, currentEnvironment, enemyStats, heroPower, hitsToFall, levelForStage, stageLabel, zoneIndexForStage } from './combat.js';
import { applyEnvironment } from './environment.js';
import { bulkPlan } from './economy.js';
import { upgradeOpen } from './unlocks.js';
import { canEquip } from './classes.js';
import { heroSlot } from '../data/items.js';
import { withInherited } from './forge.js';
import { formatNumber } from './format.js';
import { computeHeroStats } from './stats.js';
import { isUpgrade } from './inventory.js';

export const BOSS_TIP = { afterLosses: 2, hideSeconds: 180, maxLevels: 60, weakLevelPct: 1 }; // v10.45 : jusqu'à 60 niveaux (le coût en or tranche) ; v10.46 : sous 1 % par niveau, plus de « farme »

const play = (state) => state.playSeconds ?? 0;

// Le suivi de défaites de CE boss, encore d'actualité (boss pas encore battu).
export function bossTipState(state) {
  const t = state?.bossTip;
  if (!t || !(t.losses >= 1) || (state.maxStage ?? 1) !== t.stage) return null;
  return t;
}

// Appelé par le combat à chaque défaite contre un boss d'étape (core/combat.js).
// v10.46 (audit v10.45, § 1.3 n° 2) : garde le MEILLEUR des combats perdus contre ce boss (le moins de vie restante au boss),
// avec la puissance du héros contre ce boss à ce moment-là (fp). Avant : le dernier, souvent le pire (héros arrivé épuisé).
export function recordBossLoss(state, stage, balance = BALANCE) {
  const prev = state.bossTip;
  const same = prev && prev.stage === stage && (state.maxStage ?? 1) === stage;
  const losses = same ? prev.losses + 1 : 1;
  const next = { stage, losses, at: play(state) };
  const r = state.bossRetry;
  const left = r && r.stage === stage && Number.isFinite(r.left) ? r.left : null;
  let fp = null;
  try { fp = bossFightPower(state, stage, balance); } catch { fp = null; }
  if (same && Number.isFinite(prev.left) && prev.fp > 0 && (left === null || prev.left <= left)) Object.assign(next, { left: prev.left, fp: prev.fp });
  else if (left !== null && fp > 0) Object.assign(next, { left, fp });
  state.bossTip = next;
}

// v10.45 (audit v10.43, P1 n° 5) : le conseil dit COMBIEN il manque et choisit le moyen le plus rentable.
// v10.46 (audit v10.45, B-4 et B-6) : l'écart se compte en PUISSANCE DE COMBAT CONTRE CE BOSS (bossFightPower), pas en
// dégâts/s seuls. Au moteur, 4 murs sur 5 venaient d'un héros arrivé au boss avec 6 à 30 % de ses PV (corrigé par le souffle
// avant le boss, core/combat.js recordBossBreath) ; et des PV seuls faisaient passer le conseil à « prêt » alors que le texte
// parlait de dégâts. La puissance contre le boss = dégâts/s × temps de survie face à ses coups (PV, Régénération, armure,
// Défense, plafond des coups) : Dégâts, Points de vie et Régénération se comparent avec la même mesure.
//  - L'écart vient du MEILLEUR des combats perdus contre ce boss (le moins de vie restante au boss, bossTip.left) : avec la
//    même puissance, il fallait environ 1 / (1 − left) fois plus, avec la marge de 15 % du « Retenter » automatique.
//  - Ce qui a été gagné depuis ce combat (bossTip.fp, puissance contre le boss à ce moment-là) réduit d'autant l'écart.
//    Vieille sauvegarde sans fp : la puissance globale du moteur (heroPower), comme en 10.45.
export const TIP_MARGIN = 1.15;
export const TIP_LEVERS = ['damage', 'vitality', 'regen'];

// Coups du boss de l'étape `stage` : dégâts d'un coup ordinaire avant plafond (armure, Défense, malus du monde compris),
// secondes entre deux coups, rage (mondes 3 et plus).
function fightStats(state, stage, balance) {
  const s0 = { ...state, stage, dungeon: null, tower: null, challenge: null, worldRun: null, worldBossRun: null };
  return applyEnvironment(computeHeroStats(s0, balance), currentEnvironment(s0, balance));
}
function bossBlows(state, stage, balance) {
  const h = hitsToFall(state, stage, balance);
  const bs = h.bossStage;
  const lvl = levelForStage(bs, balance);
  const interval = Math.min(...bossesForStage(bs, balance).map((b) => enemyStats(lvl, b, true, balance).attackInterval).filter((v) => v > 0));
  const sv = balance.survival;
  const wall = sv?.enabled && bs === sv.wallBoss?.stage ? sv.wallBoss.damage : 1;
  return { hit: h.bossHit * wall, interval: Number.isFinite(interval) && interval > 0 ? interval : 1, rage: zoneIndexForStage(bs, balance) >= 2 };
}
// Secondes de survie face au boss : ses coups un à un, comme le combat (core/combat.js) : coup lourd ×2,5 toutes les 8 s,
// plafonds en % des PV (30 %, lourd 40 %, montent avec la rage), Régénération entre deux coups, Second souffle une fois.
// (Au moteur, un calcul en dégâts/s continus surestimait la Régénération et les PV : coups lourds et coup fatal oubliés.)
const HEAVY = { every: 8, mult: 2.5 };
export function survivalSeconds(maxHp, regen, { hit, interval, rage }, balance = BALANCE) {
  const sv = balance.survival?.enabled ? balance.survival : null;
  const st = balance.stages;
  let hp = maxHp, t = 0, phase = 0, wind = Boolean(sv?.secondWind);
  for (let k = 0; k < 600; k++) {
    t += interval;
    phase += interval;
    const heavy = phase >= HEAVY.every;
    if (heavy) phase %= HEAVY.every;
    hp = Math.min(maxHp, hp + regen * interval);
    const r = rage && t > st.enrageSeconds ? (1 + st.enragePct / 100) ** (1 + Math.floor((t - st.enrageSeconds) / st.enrageStepSeconds)) : 1;
    let d = hit * r * (heavy ? HEAVY.mult : 1);
    if (sv) d = Math.min(d, (maxHp * (heavy ? sv.hitCapPct.heavy : sv.hitCapPct.boss) * r) / 100);
    if (wind && hp - d <= 0 && hp > maxHp * sv.secondWind.above) { hp = 1; wind = false; t += sv.secondWind.invulnSeconds; continue; }
    hp -= d;
    if (hp <= 0) return t;
  }
  return t;
}
// Puissance du héros contre le boss de l'étape `stage` : dégâts/s × secondes de survie.
export function bossFightPower(state, stage, balance = BALANCE) {
  const st = fightStats(state, stage, balance);
  const blows = bossBlows(state, stage, balance);
  if (!(blows.hit > 0)) return st.dps * st.maxHp;
  return st.dps * survivalSeconds(st.maxHp, st.regenPerSecond ?? 0, blows, balance);
}

export function bossGap(state, balance = BALANCE) {
  const r = state.bossRetry;
  if (!r) return null;
  const t = state.bossTip && state.bossTip.stage === r.stage ? state.bossTip : null;
  const left = Number.isFinite(t?.left) ? t.left : Number.isFinite(r.left) ? r.left : r.hpPct; // left : boss d'étape (v10.45) ; hpPct : modes à boss final
  const hp = Number.isFinite(left) ? Math.min(95, Math.max(0, left)) : 0;
  const atLoss = TIP_MARGIN / (1 - hp / 100); // puissance qu'il fallait, en multiple de celle du combat perdu
  const cur = bossFightPower(state, r.stage, balance);
  let grown = 1;
  if (t?.fp > 0) grown = Math.max(1, cur / t.fp);
  else { const powNow = heroPower(state, balance); grown = r.power > 0 && powNow > 0 ? Math.max(1, powNow / r.power) : 1; }
  const ratio = Math.max(1, atLoss / Math.max(1e-9, grown));
  return { cur, need: cur * ratio, ratio };
}
// Assez fort pour retenter : l'écart chiffré est comblé.
function gapClosed(state, balance) {
  if (!state.bossRetry) return false;
  return bossGap(state, balance).ratio <= 1.0001;
}

const withLevels = (state, key, n) => ({ ...state, upgrades: { ...state.upgrades, [key]: (state.upgrades[key] ?? 0) + n } });
// Nombre de niveaux qui suffisent pour atteindre la puissance demandée (null si trop nombreux ou ligne fermée).
function levelsToReach(state, stage, key, needed, balance, max = BOSS_TIP.maxLevels) {
  if (!balance.upgrades[key] || !upgradeOpen(state, key, balance)) return null;
  const lv = state.upgrades[key] ?? 0;
  const cap = balance.upgrades[key].maxLevel ?? Infinity;
  const top = Math.min(max, cap - lv);
  if (!(top >= 1)) return null;
  const ok = (n) => bossFightPower(withLevels(state, key, n), stage, balance) >= needed;
  if (!ok(top)) return null;
  let lo = 0, hi = top; // la puissance monte avec les niveaux : recherche par moitiés (7 calculs au lieu de 60)
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (ok(mid)) hi = mid; else lo = mid; }
  return hi;
}

// Le meilleur objet du Sac contre ce boss (renforts hérités compris), seulement s'il est meilleur au total
// (même verdict que la fiche et le Sceau : isUpgrade). null sinon.
function bestBagItem(state, stage, cur, balance) {
  let best = null;
  for (const item of state.inventory ?? []) {
    if (!canEquip(state, item) || !isUpgrade(state, item, balance)) continue;
    const slot = heroSlot(item);
    const p = bossFightPower({ ...state, equipment: { ...state.equipment, [slot]: withInherited(state, item, balance) } }, stage, balance);
    if (p > cur * 1.01 && (!best || p > best.p)) best = { item, p };
  }
  return best;
}

// Les moyens possibles : un objet du Sac (gratuit), des niveaux de Dégâts, de Points de vie ou de Régénération (or).
// Règle : d'abord ce qui SUFFIT (gratuit d'abord, puis le moins cher) ; sinon ce qui rapproche le plus (au moins +10 %) ;
// sinon farmer l'étape d'avant (l'or manque) ; mais si un niveau ne rapporte plus 1 % (fin de partie), farmer ne sert à
// rien : le conseil renvoie vers la Renaissance, la Forge et l'équipe (kind 'late').
function computeTip(state, balance) {
  const stage = state.bossRetry?.stage ?? state.bossTip?.stage ?? state.maxStage;
  const cur = bossFightPower(state, stage, balance);
  const gap = bossGap(state, balance) ?? { need: cur, ratio: 1 };
  const need = gap.need;
  const ratio = Math.round(Math.max(1, gap.ratio) * 100) / 100;
  const opts = [];
  const bag = bestBagItem(state, stage, cur, balance);
  if (bag) opts.push({ kind: 'equip', id: bag.item.id, name: bag.item.name, cost: 0, p: bag.p, enough: bag.p >= need });
  let bestStep = 0; // gain d'un seul niveau, sur la meilleure ligne (en part de la puissance)
  for (const key of TIP_LEVERS) {
    if (!balance.upgrades[key] || !upgradeOpen(state, key, balance)) continue;
    const lv = state.upgrades[key] ?? 0;
    if (lv >= (balance.upgrades[key].maxLevel ?? Infinity)) continue;
    bestStep = Math.max(bestStep, bossFightPower(withLevels(state, key, 1), stage, balance) / cur - 1);
    const n = levelsToReach(state, stage, key, need, balance);
    const cost = n !== null ? bulkPlan(state, key, n, balance).cost : Infinity;
    if (n !== null && cost <= (state.gold ?? 0)) { opts.push({ kind: 'upgrade', key, n, base: lv, cost, p: bossFightPower(withLevels(state, key, n), stage, balance), enough: true }); continue; }
    const plan = bulkPlan(state, key, 'max', balance); // tout ce que l'or permet
    if (plan.count > 0) {
      const p = bossFightPower(withLevels(state, key, plan.count), stage, balance);
      opts.push({ kind: 'upgrade', key, n: plan.count, base: lv, cost: plan.cost, p, enough: p >= need });
    }
  }
  const enough = opts.filter((o) => o.enough).sort((a, b) => a.cost - b.cost || b.p - a.p);
  const closer = opts.filter((o) => o.p >= cur * 1.1).sort((a, b) => b.p - a.p);
  const pick = enough[0] ?? closer[0] ?? null;
  const farm = Math.max(1, stage - 1);
  if (!pick) return bestStep * 100 < BOSS_TIP.weakLevelPct ? { kind: 'late', ratio } : { kind: 'farm', farm, ratio };
  const gain = Math.max(1, Math.round((pick.p / cur - 1) * 100));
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

const UPGRADE_NAMES = { damage: 'Dégâts', vitality: 'Points de vie', regen: 'Régénération' };
// « Il te manque environ ×3 » (×2 et plus) ou « 40 % » (moins de ×2).
export function gapText(ratio) {
  if (!(ratio > 1.0001)) return null;
  if (ratio < 2) return `${Math.max(1, Math.round((ratio - 1) * 100))} %`;
  return `×${ratio < 10 ? String(Math.round(ratio * 10) / 10).replace('.', ',') : formatNumber(Math.round(ratio))}`;
}
// v10.46 (B-6) : « de puissance » (dégâts et survie contre ce boss), le levier est nommé ensuite.
const tipLine = (tip, state, balance) => {
  const body = tipBody(tip, state, balance);
  const g = gapText(tip.ratio);
  return g ? `Il te manque environ ${g} de puissance : ${body}` : body[0].toUpperCase() + body.slice(1);
};
// v10.46 (B-7) : conseil suivi en partie : prix et gain des niveaux qui restent, pas ceux du conseil entier.
function remaining(tip, state, balance) {
  const left = Math.max(1, tip.base + tip.n - (state.upgrades[tip.key] ?? 0));
  if (left >= tip.n || !balance.upgrades[tip.key]) return { left, gain: tip.gain, cost: tip.cost };
  const stage = state.bossTip?.stage ?? state.bossRetry?.stage ?? state.maxStage;
  const cur = bossFightPower(state, stage, balance);
  const gain = Math.max(1, Math.round((bossFightPower(withLevels(state, tip.key, left), stage, balance) / cur - 1) * 100));
  return { left, gain, cost: bulkPlan(state, tip.key, left, balance).cost };
}
const then = (tip, balance) => (tip.part && tip.farm ? `, puis farme l'étape ${stageLabel(tip.farm, balance)}` : '');
const tipBody = (tip, state, balance) => {
  const head = '';
  if (tip.kind === 'upgrade') {
    const { left, gain, cost: price } = remaining(tip, state, balance);
    const name = UPGRADE_NAMES[tip.key] ?? tip.key;
    const cost = Number.isFinite(price) && price > 0 ? `, ${formatNumber(price)} or` : '';
    return `${head}monte ${name} de ${left} niveau${left > 1 ? 'x' : ''} (+${gain} %${cost})${then(tip, balance)}`;
  }
  if (tip.kind === 'equip') return `${head}équipe ${tip.name} (+${tip.gain} %)${then(tip, balance)}`;
  if (tip.kind === 'late') return `${head}les améliorations n'y suffisent plus, passe par la Renaissance, la Forge ou tes compagnons`;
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
  const key = `${Math.floor(state.playSeconds ?? 0)}|${state.gold}|${state.upgrades?.damage}|${state.upgrades?.vitality}|${state.upgrades?.regen}|${(state.inventory ?? []).length}|${Object.values(state.equipment ?? {}).map((i) => i?.id).join()}|${state.bossRetry?.stage}`;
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

// v10.46 (audit v10.45, § 1.3 n° 5) : secondes avant le retour de « Retenter » (null : bouton déjà là, ou pas de conseil).
export function retryInSeconds(state, balance = BALANCE) {
  if (!retryHidden(state, balance)) return null;
  return Math.max(0, Math.ceil(BOSS_TIP.hideSeconds - (play(state) - state.bossTip.at)));
}
export function retryInText(state, balance = BALANCE) {
  const s = retryInSeconds(state, balance);
  if (s === null) return null;
  return `Retenter dans ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// v10.46 (audit v10.45, § 1.3 n° 7) : un seul conseil par boss. La fenêtre « Défaite » (1re défaite) donne le conseil que le
// jeu calculerait maintenant, avec la même phrase que la Carte et le Sceau (le conseil figé n'arrive qu'à la 2e défaite).
export function bossTipPreview(state, balance = BALANCE) {
  if (!state?.bossRetry) return null;
  const tip = computeTip(state, balance);
  return { tip, text: tipLine(tip, state, balance) };
}
