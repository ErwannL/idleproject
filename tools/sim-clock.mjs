// v10.40 : horloge des comptes test. Le jeu lit Date.now() à beaucoup d'endroits (jour du Carnet, Tour, Arène, contenus
// du Sceau, bannière, week-end…). Sans cette horloge, la partie simulée vivait le 7 décembre (T0) pendant que ces
// fonctions lisaient la vraie date : le résultat changeait selon le jour où l'on lançait l'outil (graine 1 : monde 4 en
// 2 h 48 le 7 décembre, jamais atteint en 4 h le 8). Ici, Date.now() et new Date() suivent l'heure de la partie simulée.
const RealDate = Date;
let current = RealDate.now();
class SimDate extends RealDate {
  constructor(...a) { if (a.length === 0) super(current); else super(...a); }
  static now() { return current; }
}
globalThis.Date = SimDate;
export const simClock = {
  set(ms) { if (Number.isFinite(ms)) current = ms; },
  get now() { return current; },
};
