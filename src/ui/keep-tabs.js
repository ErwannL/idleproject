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
    // v10.38.1 : sur téléphone, le titre du cadre (plaque, « ? », ✕ posé à côté) reste visible au-dessus des onglets
    // quand les deux tiennent dans le haut de la zone : sinon le ✕ se posait sur le dernier onglet (Talents › Renaissance).
    const frame = row.closest('.m-frame');
    // Le Bastion garde sa carte entière au-dessus du pied doré : ses onglets montent en haut, sans le titre.
    const title = frame && !frame.classList.contains('mt-bastion') ? frame.querySelector(':scope > .m-title') : null;
    const lead = title && !/absolute|fixed|sticky/.test(getComputedStyle(title).position) && (title.compareDocumentPosition(row) & 4)
      && row.getBoundingClientRect().bottom - title.getBoundingClientRect().top < sc.clientHeight * 0.6 ? title : row;
    const gap = lead.getBoundingClientRect().top - (sc.getBoundingClientRect().top + headH + 4);
    if (gap < 0) sc.scrollTop = Math.max(0, sc.scrollTop + gap);
    break;
  }
}
