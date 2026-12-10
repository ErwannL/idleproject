// v10.42 (lisibilité) : nouveaux champs de la sauvegarde, relus par sanitizeState (state.js, à la fin).
// - state.bossTip : { stage, losses, at, [kind, key, n, base, gain, farm] } — défaites d'affilée contre le même boss et conseil chiffré
//   (core/boss-tip.js). Absent dans une partie d'avant la 10.42 : le compteur repart à la prochaine défaite.
// Pas de montée de SAVE_VERSION : une sauvegarde 10.42 relue plus tôt perd ces champs.
const nonNeg = (v, d = 0) => (Number.isFinite(v) && v >= 0 ? v : d);

export function sanitizeLisibilite1042(state, raw = {}) {
  const t = raw?.bossTip;
  delete state.bossTip;
  if (!t || typeof t !== 'object' || !Number.isInteger(t.stage) || t.stage < 1 || !Number.isInteger(t.losses) || t.losses < 1) return state;
  const play = nonNeg(state.playSeconds);
  const out = { stage: t.stage, losses: Math.min(t.losses, 999), at: Math.min(nonNeg(t.at), play) };
  if (t.kind === 'upgrade' && typeof t.key === 'string' && Number.isInteger(t.n) && t.n > 0 && Number.isInteger(t.base) && t.base >= 0) {
    Object.assign(out, { kind: 'upgrade', key: t.key, n: Math.min(t.n, 1000), base: t.base, gain: Math.min(Math.max(1, Math.round(nonNeg(t.gain, 1))), 9999) });
  } else if (t.kind === 'farm' && Number.isInteger(t.farm) && t.farm >= 1) {
    Object.assign(out, { kind: 'farm', farm: t.farm });
  }
  state.bossTip = out;
  return state;
}
