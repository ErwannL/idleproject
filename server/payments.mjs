// v10.48 (audit v10.47, lot 5, n° 3) : vérification des achats par le serveur. Aucune clé dans le dépôt : tout vient des
// variables d'environnement (server/index.mjs, docs/plans/v10.48-lot5-serveur-paiements.md). Sans elles, chaque
// vérificateur répond « non configuré » et rien n'est jamais crédité.
//
// - Google Play (Android) : le jeu envoie le jeton d'achat ; le serveur lit l'achat avec l'API Google Play Developer
//   (compte de service, OAuth2 signé RS256), ne crédite que `purchaseState = 0`, puis accuse réception.
//   Remboursements : notifications temps réel (Pub/Sub, `voidedPurchaseNotification`).
// - Stripe (PC) : le serveur crée la session de paiement (prix du catalogue, jamais celui du client) ; le crédit vient
//   seulement du webhook signé `checkout.session.completed` ; remboursement : `charge.refunded`.
import { createHmac, createSign, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';

export class PaymentError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code; }
}
const notConfigured = (what) => new PaymentError(503, `Paiement ${what} non configuré sur le serveur`, 'not-configured');

const b64url = (buf) => Buffer.from(buf).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');

// ---- Google Play -------------------------------------------------------------------------------------------------
export function createGoogleVerifier({ packageName = '', serviceAccount = null, serviceAccountFile = '', fetchImpl = globalThis.fetch, now = () => Date.now() } = {}) {
  let account = serviceAccount;
  if (!account && serviceAccountFile) {
    try { account = JSON.parse(readFileSync(serviceAccountFile, 'utf8')); } catch { account = null; }
  }
  const configured = Boolean(packageName && account?.client_email && account?.private_key);
  let cached = null; // { token, exp }

  async function accessToken() {
    if (cached && cached.exp - 60000 > now()) return cached.token;
    const iat = Math.floor(now() / 1000);
    const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const claim = b64url(JSON.stringify({ iss: account.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: 'https://oauth2.googleapis.com/token', iat, exp: iat + 3600 }));
    const sig = b64url(createSign('RSA-SHA256').update(`${head}.${claim}`).sign(account.private_key));
    const res = await fetchImpl('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${sig}` }).toString(),
    });
    if (!res.ok) throw new PaymentError(502, 'Google : jeton refusé', 'google-auth');
    const data = await res.json();
    cached = { token: data.access_token, exp: now() + (data.expires_in ?? 3600) * 1000 };
    return cached.token;
  }

  const base = () => `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(packageName)}/purchases/products`;

  return {
    configured,
    // Renvoie { transactionId, productId } d'un achat payé, sinon lève une PaymentError.
    async verify({ productId, purchaseToken }) {
      if (!configured) throw notConfigured('Google Play');
      if (typeof productId !== 'string' || typeof purchaseToken !== 'string' || !purchaseToken) throw new PaymentError(400, 'Reçu incomplet', 'receipt');
      const token = await accessToken();
      const url = `${base()}/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(purchaseToken)}`;
      const res = await fetchImpl(url, { headers: { authorization: `Bearer ${token}` } });
      if (res.status === 404 || res.status === 400) throw new PaymentError(402, 'Achat introuvable chez Google', 'receipt');
      if (!res.ok) throw new PaymentError(502, 'Google : vérification impossible', 'google');
      const p = await res.json();
      if (p.purchaseState !== 0) throw new PaymentError(402, 'Achat non payé ou annulé', 'unpaid');
      if (p.acknowledgementState !== 1) {
        await fetchImpl(`${url}:acknowledge`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: '{}' }).catch(() => {});
      }
      return { transactionId: `gp:${p.orderId ?? purchaseToken}`, productId };
    },
    // Notification temps réel (Pub/Sub, poussée) : { message: { data: base64(JSON) } }. Renvoie l'achat annulé, ou null.
    voided(body) {
      try {
        const data = JSON.parse(Buffer.from(body?.message?.data ?? '', 'base64').toString('utf8'));
        const v = data.voidedPurchaseNotification;
        return v?.orderId ? { transactionId: `gp:${v.orderId}` } : null;
      } catch { return null; }
    },
  };
}

// ---- Stripe ------------------------------------------------------------------------------------------------------
export function createStripeVerifier({ secretKey = '', webhookSecret = '', fetchImpl = globalThis.fetch, now = () => Date.now(), toleranceS = 300 } = {}) {
  const configured = Boolean(secretKey && webhookSecret);
  return {
    configured,
    // Session de paiement Stripe Checkout pour une offre du catalogue (prix en centimes d'euro du catalogue).
    async checkout({ accountId, offer, successUrl, cancelUrl }) {
      if (!configured) throw notConfigured('PC (Stripe)');
      const form = new URLSearchParams({
        mode: 'payment', success_url: successUrl, cancel_url: cancelUrl, client_reference_id: String(accountId),
        'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': 'eur',
        'line_items[0][price_data][unit_amount]': String(offer.price), 'line_items[0][price_data][product_data][name]': offer.name ?? offer.id,
        'metadata[accountId]': String(accountId), 'metadata[productId]': offer.id,
        'payment_intent_data[metadata][accountId]': String(accountId), 'payment_intent_data[metadata][productId]': offer.id,
      });
      const res = await fetchImpl('https://api.stripe.com/v1/checkout/sessions', { method: 'POST', headers: { authorization: `Bearer ${secretKey}`, 'content-type': 'application/x-www-form-urlencoded' }, body: form.toString() });
      if (!res.ok) throw new PaymentError(502, 'Stripe : session refusée', 'stripe');
      const s = await res.json();
      return { id: s.id, url: s.url };
    },
    // Webhook : vérifie la signature (en-tête Stripe-Signature : t=…,v1=…) sur le corps brut, puis renvoie l'événement utile.
    event(rawBody, signature) {
      if (!configured) throw notConfigured('PC (Stripe)');
      const parts = Object.fromEntries(String(signature ?? '').split(',').map((kv) => kv.split('=')).filter((x) => x.length === 2));
      const t = Number(parts.t);
      if (!t || Math.abs(now() / 1000 - t) > toleranceS) throw new PaymentError(400, 'Signature Stripe périmée', 'signature');
      const expected = createHmac('sha256', webhookSecret).update(`${t}.${rawBody}`).digest('hex');
      const got = Buffer.from(String(parts.v1 ?? ''), 'hex');
      if (got.length !== 32 || !timingSafeEqual(got, Buffer.from(expected, 'hex'))) throw new PaymentError(400, 'Signature Stripe invalide', 'signature');
      const ev = JSON.parse(rawBody);
      const o = ev.data?.object ?? {};
      if (ev.type === 'checkout.session.completed' && o.payment_status === 'paid') {
        return { type: 'paid', accountId: Number(o.metadata?.accountId), productId: o.metadata?.productId, transactionId: `st:${o.payment_intent ?? o.id}` };
      }
      if (ev.type === 'charge.refunded' && o.payment_intent) return { type: 'refund', transactionId: `st:${o.payment_intent}` };
      return { type: 'ignored' };
    },
  };
}
