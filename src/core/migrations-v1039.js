// v10.39 (envie de revenir) : nouveaux champs de la sauvegarde, relus par sanitizeState (state.js, à la fin).
// - state.smartHunt : Chasse intelligente (core/smart-hunt.js) { phase, stage, record, since, retryAt, power, manualUntil, recordKills }.
//   La mesure en cache (cache) et la demande d'essai (nudge) ne sont pas gardées : elles se refont.
// - state.ui.smartHunt : false si le joueur a coupé la Chasse intelligente (absent = activée).
// - state.lootGuarantee : garantie d'amélioration { lastUpgradeAt } (temps de jeu de la dernière amélioration ramassée).
//   Partie d'avant la 10.39 : le compteur part du temps de jeu actuel (pas de cadeau dès le premier boss).
// Pas de montée de SAVE_VERSION : une sauvegarde d'avant la 10.39 se relit telle quelle, une sauvegarde 10.39 relue par
// une version plus ancienne perd seulement ces champs.
const PHASES = ['off', 'farm', 'retry'];
const nonNeg = (v, d = 0) => (Number.isFinite(v) && v >= 0 ? v : d);

export function sanitizeRetour1039(state, raw = {}) {
  const play = nonNeg(state.playSeconds);
  const h = raw?.smartHunt;
  if (h && typeof h === 'object' && PHASES.includes(h.phase)) {
    const record = Math.min(Math.floor(nonNeg(h.record)), state.maxStage ?? 1);
    const stage = Number.isInteger(h.stage) && h.stage >= 1 && h.stage <= (state.maxStage ?? 1) ? h.stage : null;
    const phase = h.phase === 'farm' && !stage ? 'off' : h.phase;
    state.smartHunt = {
      phase, stage: phase === 'farm' ? stage : null, record,
      since: Math.min(nonNeg(h.since), play), retryAt: nonNeg(h.retryAt), power: nonNeg(h.power),
      manualUntil: Math.floor(nonNeg(h.manualUntil)), recordKills: Math.min(Math.floor(nonNeg(h.recordKills)), 50), nudge: false,
    };
    // Partie en chasse : le héros est resté à son étape de chasse, avance coupée (sanitizeState l'a déjà relue).
    if (phase === 'farm' && state.stage !== stage) { state.smartHunt.phase = 'off'; state.smartHunt.stage = null; }
  }
  if (raw?.ui && raw.ui.smartHunt === false) state.ui.smartHunt = false;
  const g = raw?.lootGuarantee;
  state.lootGuarantee = { lastUpgradeAt: g && Number.isFinite(g.lastUpgradeAt) ? Math.min(Math.max(0, g.lastUpgradeAt), play) : play };
  return state;
}
