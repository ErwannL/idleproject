// v10.48 (audit v10.47, n° 10 : combat à 13,9 images/s sur téléphone lent) : écritures DOM sans effet ignorées.
// L'interface est mise à jour à chaque image et répète souvent la même écriture : classList.add('hidden') sur un élément
// déjà caché, toggle() vers l'état déjà en place, setAttribute() avec la même valeur. Le navigateur les traite pourtant
// comme des changements : chaque écriture réveille les observateurs (traduction, textes défilants, mesure) et peut
// relancer le calcul des styles de toute la page (règles :has() sur body). Mesuré en combat (×4, 390×844) : 7 éléments
// réécrits à chaque image, ≈ 25 % du temps passé à recalculer les styles.
// Ici, seules les écritures qui ne changent RIEN sont sautées : le résultat visible et les valeurs lues sont identiques.
if (typeof DOMTokenList !== 'undefined' && !DOMTokenList.prototype.__calm) {
  const P = DOMTokenList.prototype;
  const add = P.add, remove = P.remove, toggle = P.toggle;
  P.add = function (...tokens) { for (const t of tokens) if (!this.contains(t)) return add.apply(this, tokens); };
  P.remove = function (...tokens) { for (const t of tokens) if (this.contains(t)) return remove.apply(this, tokens); };
  P.toggle = function (token, force) {
    if (force === undefined) return toggle.call(this, token);
    const want = Boolean(force);
    if (this.contains(token) === want) return want;
    return toggle.call(this, token, want);
  };
  Object.defineProperty(P, '__calm', { value: true });
}
if (typeof Element !== 'undefined' && !Element.prototype.__calm) {
  const set = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (name, value) {
    if (this.getAttribute(name) === String(value)) return undefined;
    return set.call(this, name, value);
  };
  Object.defineProperty(Element.prototype, '__calm', { value: true });
}
