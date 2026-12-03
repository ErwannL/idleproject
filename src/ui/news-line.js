// v10.33 (B.3) : sous la barre de vie, au plus UNE ligne d'info. Le message « Nouvel onglet : … » s'efface dès que l'onglet a été
// ouvert une fois ; tout message du fil s'efface de lui-même après NEWS_TTL_MS (la pastille « Nouveau » du menu reste, elle).
export const NEWS_TTL_MS = 12000;

// entry : { tab, at } (tab : onglet annoncé, ou null) ; renvoie true tant que la ligne doit rester affichée.
export function newsShown(entry, { now, openedTab = null }) {
  if (!entry) return false;
  if (entry.tab && openedTab === entry.tab) return false;
  return now - entry.at < NEWS_TTL_MS;
}

// Une rencontre de route (Sanctuaire…) ou une carte « Nouveau » attend tant qu'une autre carte d'info est posée sur la scène.
export const INFO_CARDS = '.road-bubble, .beh-card, .res-bubble, .learn-card, .howto-card, .tour-bubble, .best-card, #tuto-layer .tuto-bubble';
export function otherCardOpen(doc, except = null) {
  return [...doc.querySelectorAll(INFO_CARDS)].some((e) => e !== except);
}
