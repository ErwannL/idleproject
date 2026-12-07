// v10.35 : remonte la zone qui défile pour que la rangée d'onglets active (role="tablist") ne soit pas cachée sous le titre.
// v10.36 (test des menus) : sortie de ui.js. Le Bastion (carte montrée entière, téléphone) et les Talents (arbre avancé centré
// sur le prochain nœud) faisaient défiler la page après ce contrôle : le titre et les onglets Carte / Recherches / Ouvriers
// ou Talents / Arbre avancé / Renaissance passaient sous le haut de l'écran. Ils l'appellent maintenant après leur propre défilement.
export function keepTabsVisible(body) {
  if (!body?.querySelector) return;
  const row = body.querySelector('[role="tablist"]:has(> .active)') ?? body.querySelector('[role="tablist"]');
  if (!row) return;
  for (let sc = row.parentElement; sc && sc !== document.body; sc = sc.parentElement) {
    const cs = getComputedStyle(sc);
    if (!/(auto|scroll)/.test(cs.overflowY) || sc.scrollHeight <= sc.clientHeight + 4) { if (sc === body) break; continue; }
    const head = sc.querySelector(':scope > .m-title, :scope > header');
    const headH = head && /sticky|fixed/.test(getComputedStyle(head).position) ? head.getBoundingClientRect().height : 0;
    const gap = row.getBoundingClientRect().top - (sc.getBoundingClientRect().top + headH + 4);
    if (gap < 0) sc.scrollTop = Math.max(0, sc.scrollTop + gap);
    break;
  }
}
