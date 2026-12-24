// v10.44 : lectures de taille faites APRÈS l'image affichée.
// Lire une taille (getBoundingClientRect, offsetWidth, clientWidth, getComputedStyle…) juste après avoir changé une classe
// oblige le navigateur à recalculer tout de suite les styles et la mise en page. À l'ouverture d'un menu, openTab()
// enchaînait 5 à 8 de ces recalculs (≈ 20–30 ms chacun sur un téléphone modeste). Après l'image, la mise en page est
// déjà faite : la même lecture ne coûte presque rien. `key` évite d'empiler deux fois la même mesure dans une image.
const pending = new Map();
let scheduled = false;

function flush() {
  scheduled = false;
  const jobs = [...pending.values()];
  pending.clear();
  for (const fn of jobs) { try { fn(); } catch { /* jamais bloquant */ } }
}

export function afterPaint(key, fn) {
  if (typeof requestAnimationFrame !== 'function') { fn(); return; }
  pending.set(key, fn);
  if (scheduled) return;
  scheduled = true;
  // requestAnimationFrame : juste avant la prochaine image ; setTimeout(0) depuis là : juste après qu'elle est affichée.
  requestAnimationFrame(() => setTimeout(flush, 0));
}

// Pose une variable CSS seulement si sa valeur change (une écriture identique peut quand même invalider les styles).
export function setVar(el, name, value) {
  if (!el) return;
  const memo = (el.__vars ??= {});
  if (memo[name] === value) return;
  memo[name] = value;
  el.style.setProperty(name, value);
}
