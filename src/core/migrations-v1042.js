// v10.42 (lisibilité) : nouveaux champs de la sauvegarde, relus par sanitizeState (state.js, à la fin).
// - state.bossTip : { stage, losses, at, [kind, key, n, base, gain, farm] } — défaites d'affilée contre le même boss et conseil chiffré
//   (core/boss-tip.js). Absent dans une partie d'avant la 10.42 : le compteur repart à la prochaine défaite.
// v10.45 : conseil « equip » (id, name), ratio et cost en plus (même champ bossTip, relu ici).
// v10.46 : conseil « late » (fin de partie), left et fp (meilleur combat perdu).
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
  } else if (t.kind === 'late') { // v10.46 : fin de partie, les niveaux ne suffisent plus
    out.kind = 'late';
  } else if (t.kind === 'farm' && Number.isInteger(t.farm) && t.farm >= 1) {
    Object.assign(out, { kind: 'farm', farm: t.farm });
  } else if (t.kind === 'equip' && typeof t.id === 'string' && t.id.length <= 80 && typeof t.name === 'string') { // v10.45
    Object.assign(out, { kind: 'equip', id: t.id, name: t.name.slice(0, 80), gain: Math.min(Math.max(1, Math.round(nonNeg(t.gain, 1))), 9999) });
  }
  // v10.45 (P1 n° 5) : écart chiffré (ratio de puissance qui manque) et coût en or du conseil.
  if (out.kind && Number.isFinite(t.ratio) && t.ratio >= 1) out.ratio = Math.min(t.ratio, 1e6);
  if (out.kind && Number.isFinite(t.cost) && t.cost >= 0) out.cost = t.cost;
  if ((out.kind === 'upgrade' || out.kind === 'equip') && t.part === true && Number.isInteger(t.farm) && t.farm >= 1) Object.assign(out, { part: true, farm: t.farm }); // v10.45 : ne suffit pas seul
  // v10.46 (audit v10.45) : meilleur combat perdu contre ce boss (vie restante au boss, puissance du héros contre lui).
  if (Number.isFinite(t.left) && t.left >= 0 && t.left <= 100 && Number.isFinite(t.fp) && t.fp > 0) Object.assign(out, { left: Math.round(t.left), fp: t.fp });
  state.bossTip = out;
  return state;
}
