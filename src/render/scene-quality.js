// v10.44 : qualité automatique de la scène de combat (rapport v10.43, B-6 n° 3).
// Sur un téléphone modeste, le combat seul tourne à 11–21 images/s : le dessin de la scène en pleine résolution
// (≈ 1000 × 1900 pixels) coûte 140 à 190 ms par seconde. Quand les images/s restent sous 30 pendant 5 s en combat, la
// toile est dessinée avec moins de pixels (un cran), et remonte d'un cran après 30 s stables au-dessus de 50 images/s.
// La taille à l'écran ne change pas : seule la finesse des pixels baisse (le navigateur agrandit la toile).
// RIEN ICI NE TOUCHE À LA SIMULATION : tick(), les dégâts, les récompenses et le hors ligne n'en dépendent pas.

// Part de la densité de pixels gardée à chaque cran (1 = pleine résolution).
export const QUALITY_STEPS = [1, 0.75, 0.5];
export const QUALITY_NAMES = ['haute', 'moyenne', 'basse'];
export const QUALITY_PREFS = ['auto', 'high', 'medium', 'low'];
export const QUALITY_RULES = {
  lowFps: 30, lowSeconds: 5, // sous 30 i/s pendant 5 s → un cran plus bas
  highFps: 50, highSeconds: 30, // au-dessus de 50 i/s pendant 30 s → un cran plus haut
  bounceMs: 60000, holdMs: 300000, // redescendu moins d'1 min après une remontée : plus de remontée pendant 5 min
};

// Pixels de toile par pixel du jeu pour un cran donné : toujours un entier (pixels nets), au moins 1, et chaque cran en
// dessous du précédent tant que c'est possible.
export function qualityK(k, level = 0) {
  const lv = Math.max(0, Math.min(QUALITY_STEPS.length - 1, level | 0));
  if (lv === 0 || k <= 1) return Math.max(1, k);
  let kq = Math.max(1, Math.round(k * QUALITY_STEPS[lv]));
  const above = qualityK(k, lv - 1);
  if (kq >= above) kq = Math.max(1, above - 1);
  return kq;
}

// Cran affiché en ce moment (posé par main.js) : Paramètres › Interface le montre (« actuellement : … »).
export const sceneQualityNow = { level: 0 };

// Cran imposé par le réglage (Paramètres › Interface › Qualité de la scène), ou null en automatique.
export function fixedLevel(pref) {
  const i = QUALITY_PREFS.indexOf(pref);
  return i > 0 ? i - 1 : null;
}

// Régulateur : appeler sample() à chaque image avec le temps écoulé et « en combat » (scène visible, pas de menu en page,
// pas d'écran couvrant, fenêtre visible). Renvoie le nouveau cran quand il change, sinon null.
export function createQualityGovernor(rules = QUALITY_RULES) {
  const g = {
    level: 0, frames: 0, ms: 0, low: 0, high: 0, raisedAt: -Infinity, holdUntil: -Infinity, changes: 0,
    reset() { g.frames = 0; g.ms = 0; g.low = 0; g.high = 0; },
    sample(dtMs, inCombat, now) {
      if (!inCombat || !(dtMs > 0)) { g.reset(); return null; }
      // une image de plus d'une seconde (onglet en arrière-plan, gros ralentissement ponctuel) : on repart de zéro
      if (dtMs > 1000) { g.reset(); return null; }
      g.frames += 1; g.ms += dtMs;
      if (g.ms < 1000) return null;
      const fps = (g.frames * 1000) / g.ms;
      g.frames = 0; g.ms = 0;
      g.low = fps < rules.lowFps ? g.low + 1 : 0;
      g.high = fps > rules.highFps ? g.high + 1 : 0;
      if (g.low >= rules.lowSeconds && g.level < QUALITY_STEPS.length - 1) {
        if (now - g.raisedAt < rules.bounceMs) g.holdUntil = now + rules.holdMs;
        g.level += 1; g.changes += 1; g.low = 0; g.high = 0;
        return g.level;
      }
      if (g.high >= rules.highSeconds && g.level > 0 && now >= g.holdUntil) {
        g.level -= 1; g.changes += 1; g.raisedAt = now; g.low = 0; g.high = 0;
        return g.level;
      }
      return null;
    },
  };
  return g;
}
