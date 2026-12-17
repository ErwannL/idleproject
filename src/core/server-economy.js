// v10.48 (audit v10.47, lot 5, n° 2 et n° 3) : côté jeu de l'économie serveur (server/economy.mjs, server/payments.mjs).
// - Compte en ligne et serveur en autorité (GET /api/economy → authority) : les invocations sont tirées par le serveur
//   (gacha.applyServerSummon) ; hors ligne, elles sont refusées (« Connexion nécessaire »). Invité, compte local ou
//   serveur sans autorité : rien ne change (tirage sur l'appareil, comme avant).
// - Sauvegarde corrigée par le serveur : seul l'écart est appliqué (les gains faits depuis l'envoi restent).
// - Achats : fournisseur « serveur » pour core/store.js. Android : achat natif (greffon Capacitor de facturation
//   Google Play, à installer : voir docs/plans/v10.48-lot5-serveur-paiements.md), reçu vérifié par le serveur. PC : page de
//   paiement Stripe ; l'achat arrive à la synchronisation suivante (liste des achats du serveur).
import { addWallet, ensureEconomy } from './wallet.js';
import { emptyPity } from './invocation.js';

export const serverEconomy = { authority: false, payments: { google: false, stripe: false }, checkedAt: 0 };
const TICKETS = ['ticketLimited', 'ticketPermanent', 'ticketPet'];

export function setServerEconomy(info, now = Date.now()) {
  serverEconomy.authority = Boolean(info?.authority);
  serverEconomy.payments = { google: Boolean(info?.payments?.google), stripe: Boolean(info?.payments?.stripe) };
  serverEconomy.checkedAt = now;
  return serverEconomy;
}
export function resetServerEconomy() { setServerEconomy(null, 0); }

// Correction renvoyée par le serveur après une sauvegarde : écart entre ce qui a été envoyé et le portefeuille serveur.
export function applyWalletCorrection(state, { wallet, sent } = {}) {
  if (!wallet || !sent) return false;
  const d = Math.floor((wallet.gems ?? 0) - (sent.gems ?? 0));
  if (d) state.gems = Math.max(0, state.gems + d);
  for (const k of TICKETS) { const dk = Math.floor((wallet[k] ?? 0) - (sent[k] ?? 0)); if (dk) addWallet(state, k, dk); }
  if (wallet.pity && typeof wallet.pity === 'object') { state.summon ??= {}; state.summon.pity = { ...emptyPity(), ...wallet.pity }; }
  return true;
}

// Achats payés sur le serveur pas encore livrés dans cette partie (PC : paiement fini dans le navigateur ; autre appareil).
// deliverFn = store.deliver. Les gemmes et tickets livrés ici sont déjà dans le portefeuille serveur : la sauvegarde
// suivante ne les déclare pas comme gains de jeu (même total des deux côtés).
export function deliverServerPurchases(state, purchases, deliverFn, now = Date.now()) {
  const store = ensureEconomy(state).store;
  const done = new Set(Array.isArray(store.delivered) ? store.delivered : []);
  const out = [];
  for (const p of purchases ?? []) {
    if (p?.status !== 'paid' || !p.transaction_id || done.has(p.transaction_id)) continue;
    const r = deliverFn(state, p.product_id, { verified: true, productId: p.product_id, transactionId: p.transaction_id }, now);
    done.add(p.transaction_id); // livré, ou refusé pour de bon (déjà possédé) : jamais deux fois
    if (r?.ok) out.push({ productId: p.product_id, given: r.given });
  }
  store.delivered = [...done].slice(-200);
  return out;
}

// Greffon natif de facturation (Android). Forme attendue : purchaseProduct({ productIdentifier }) → { purchaseToken, transactionId }.
export function nativeBilling(win = globalThis) {
  return win?.Capacitor?.Plugins?.NativePurchases ?? null;
}

// Fournisseur de paiement « serveur » pour setPaymentProvider (core/store.js). null s'il n'y a rien à brancher ici.
// openUrl : ouvre la page de paiement (navigateur ou application de bureau).
export function serverPaymentProvider({ cloud, platform, openUrl, win = globalThis } = {}) {
  if (!cloud?.isLoggedIn?.() || cloud.isGuest?.()) return null;
  const native = platform === 'android' ? nativeBilling(win) : null;
  if (native && serverEconomy.payments.google) {
    return {
      kind: 'google',
      async buy(offer) {
        const r = await native.purchaseProduct({ productIdentifier: offer.id });
        return r?.purchaseToken ? { productId: offer.id, purchaseToken: r.purchaseToken } : null;
      },
      async verify(receipt) {
        const res = await cloud.storeVerify({ platform: 'google', productId: receipt.productId, purchaseToken: receipt.purchaseToken });
        if (!res?.productId || !res.transactionId) return false;
        receipt.transactionId = res.transactionId; // numéro du serveur : la liste des achats ne le relivrera pas
        return !res.duplicate; // déjà crédité (reçu rejoué) : livré par la liste des achats s'il manque ici
      },
    };
  }
  if (platform !== 'android' && serverEconomy.payments.stripe && typeof openUrl === 'function') {
    return {
      kind: 'stripe',
      // Ouvre la page de paiement ; rien n'est livré ici (pas de reçu) : l'achat arrive par la liste des achats du serveur.
      async buy(offer) {
        const s = await cloud.storeCheckout(offer.id);
        if (s?.url) openUrl(s.url);
        return null;
      },
      async verify() { return false; },
    };
  }
  return null;
}
