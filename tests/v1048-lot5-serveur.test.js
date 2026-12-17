// v10.48 (lot 5, n° 2 et n° 3) : portefeuille serveur, invocations tirées par le serveur, reçus vérifiés, remboursements.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createHmac, generateKeyPairSync } from 'node:crypto';
import { createApp } from '../server/app.mjs';
import { openDatabase } from '../server/db.mjs';
import { createEconomy, CLAIM_RULES, seededRng, summonSeed } from '../server/economy.mjs';
import { createGoogleVerifier, createStripeVerifier } from '../server/payments.mjs';

function setup(opts = {}) {
  const db = openDatabase(':memory:');
  let clock = Date.UTC(2026, 11, 17, 12);
  const now = () => clock;
  const eco = createEconomy({ db, now, secret: 'test-secret', enabled: true, ...opts });
  const account = (pseudo, save = null) => {
    const id = Number(db.prepare("INSERT INTO accounts (pseudo, password_hash, created_at) VALUES (?, 'x', ?)").run(pseudo, clock).lastInsertRowid);
    if (save) db.prepare('INSERT INTO saves (account_id, data, version, updated_at) VALUES (?, ?, 1, ?)').run(id, JSON.stringify(save), clock);
    return id;
  };
  return { db, eco, account, tick: (ms) => { clock += ms; }, now };
}

test('portefeuille : créé depuis la dernière sauvegarde, rien n\'est retiré', () => {
  const { eco, account } = setup();
  const id = account('a', { gems: 4321, economy: { wallet: { ticketLimited: 7, ticketPet: 2 } }, summon: { pity: { limited: { ssr: 33, sr: 2, guaranteed: true } } } });
  const w = eco.wallet(id);
  assert.equal(w.gems, 4321);
  assert.equal(w.ticketLimited, 7);
  assert.equal(w.ticketPet, 2);
  assert.equal(w.pity.limited.ssr, 33);
  assert.equal(w.pity.limited.guaranteed, true);
  assert.equal(eco.ledger(id)[0].kind, 'migration');
});

test('sauvegarde : gains de jeu acceptés dans la réserve, valeur absurde corrigée, dépenses acceptées', () => {
  const { eco, account, tick } = setup();
  const id = account('b', { gems: 1000 });
  eco.wallet(id);
  let r = eco.reconcileSave(id, { gems: 1500, economy: { wallet: {} }, summon: { pity: eco.wallet(id).pity } });
  assert.equal(r.corrected, false);
  assert.equal(r.wallet.gems, 1500);
  // un million de gemmes écrites à la main : seule la réserve passe
  r = eco.reconcileSave(id, { gems: 1_000_000, economy: { wallet: { ticketLimited: 5000 } }, summon: {} });
  assert.equal(r.corrected, true);
  assert.equal(r.parsed.gems, 1500 + CLAIM_RULES.gems.max - 500);
  assert.equal(r.parsed.economy.wallet.ticketLimited, CLAIM_RULES.tickets.max);
  // la réserve se remplit avec le temps réel
  tick(3600000);
  r = eco.reconcileSave(id, { gems: r.wallet.gems + 2000, economy: { wallet: r.parsed.economy.wallet }, summon: { pity: r.wallet.pity } });
  assert.equal(r.corrected, false);
  // dépense hors invocation (Marchand, réinitialisation…) : acceptée
  r = eco.reconcileSave(id, { gems: 10, economy: { wallet: r.parsed.economy.wallet }, summon: { pity: r.wallet.pity } });
  assert.equal(r.wallet.gems, 10);
  assert.ok(eco.ledger(id).some((l) => l.kind === 'play-capped'));
});

test('invocation serveur : débit, pitié gardée, graine reproductible, fonds et monnaie contrôlés', () => {
  const { eco, account } = setup();
  const id = account('c', { gems: 5000, economy: { wallet: { ticketPet: 1 } } });
  const r = eco.summon(id, { pool: 'limited', count: 10, currency: 'gems' });
  assert.equal(r.rolls.length, 10);
  assert.equal(r.wallet.gems, 5000 - r.cost);
  assert.equal(r.seq, 1);
  assert.ok(r.rolls.every((x) => typeof x.id === 'string' && ['R', 'SR', 'SSR'].includes(x.tier)));
  // pitié : 10 tirages sans SSR → compteur à 10 ; avec un SSR → remis à zéro après lui
  const lastSsr = r.rolls.map((x) => x.tier).lastIndexOf('SSR');
  assert.equal(r.wallet.pity.limited.ssr, lastSsr < 0 ? 10 : 9 - lastSsr);
  // même graine = même suite (contrôle possible a posteriori avec SUMMON_SECRET)
  const a = seededRng(summonSeed('test-secret', id, 1)), b = seededRng(summonSeed('test-secret', id, 1));
  assert.equal(a.next(), b.next());
  assert.notEqual(summonSeed('test-secret', id, 1), summonSeed('autre', id, 1));
  assert.throws(() => eco.summon(id, { pool: 'pet', count: 1, currency: 'gems' }), (e) => e.status === 400);
  const before = eco.wallet(id).gems;
  try { eco.summon(id, { pool: 'limited', count: 10, currency: 'ticketLimited' }); assert.fail('sans ticket'); } catch (e) { assert.equal(e.status, 402); }
  assert.equal(eco.wallet(id).gems, before, 'un tirage refusé ne débite rien');
  assert.equal(eco.summon(id, { pool: 'pet', count: 1, currency: 'ticketPet' }).wallet.ticketPet, 0);
});

test('invocation désactivée sans ECONOMY_AUTHORITY', () => {
  const { eco, account } = setup({ enabled: false });
  const id = account('d', { gems: 5000 });
  assert.throws(() => eco.summon(id, { pool: 'limited', count: 1 }), (e) => e.status === 404);
});

test('achat : crédit idempotent, bonus de premier achat, reçu d\'un autre compte refusé, remboursement jamais négatif', () => {
  const { eco, account } = setup();
  const id = account('e', { gems: 0 });
  const other = account('f', { gems: 0 });
  const r1 = eco.creditPurchase(id, { transactionId: 'gp:1', productId: 'crystal_mini', platform: 'google' });
  assert.equal(r1.duplicate, false);
  const mini = r1.give.gems;
  assert.ok(mini >= 150, 'au moins le contenu de base');
  const again = eco.creditPurchase(id, { transactionId: 'gp:1', productId: 'crystal_mini', platform: 'google' });
  assert.equal(again.duplicate, true);
  assert.equal(eco.wallet(id).gems, mini, 'reçu rejoué : rien de plus');
  assert.throws(() => eco.creditPurchase(other, { transactionId: 'gp:1', productId: 'crystal_mini', platform: 'google' }), (e) => e.status === 409);
  const r2 = eco.creditPurchase(id, { transactionId: 'gp:2', productId: 'crystal_mini', platform: 'google' });
  assert.equal(r2.give.gems, 150, 'deuxième achat : sans bonus');
  // le joueur a dépensé presque tout : le remboursement reprend ce qui reste, sans passer sous zéro
  eco.reconcileSave(id, { gems: 20, economy: { wallet: {} }, summon: {} });
  const rf = eco.refund('gp:2');
  assert.equal(rf.ok, true);
  assert.equal(rf.taken.gems, 20);
  assert.equal(eco.wallet(id).gems, 0);
  assert.equal(eco.refund('gp:2').reason, 'already');
  assert.equal(eco.purchases(id).find((p) => p.transaction_id === 'gp:2').status, 'refunded');
  assert.throws(() => eco.creditPurchase(id, { transactionId: 'x', productId: 'nope', platform: 'google' }), (e) => e.status === 400);
});

test('Google Play : jeton OAuth signé, achat payé seulement, accusé de réception, notification d\'annulation', async () => {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const calls = [];
  let state = 0;
  const fetchImpl = async (url, init = {}) => {
    calls.push([url, init.method ?? 'GET']);
    if (url.startsWith('https://oauth2')) {
      const assertion = new URLSearchParams(init.body).get('assertion');
      assert.equal(assertion.split('.').length, 3);
      return { ok: true, status: 200, json: async () => ({ access_token: 'tok', expires_in: 3600 }) };
    }
    if (url.endsWith(':acknowledge')) return { ok: true, status: 204, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => ({ purchaseState: state, acknowledgementState: 0, orderId: 'GPA.1234' }) };
  };
  const g = createGoogleVerifier({ packageName: 'com.ascendrya.app', serviceAccount: { client_email: 'svc@x.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) }, fetchImpl });
  assert.equal(g.configured, true);
  const r = await g.verify({ productId: 'crystal_mini', purchaseToken: 'abc' });
  assert.deepEqual(r, { transactionId: 'gp:GPA.1234', productId: 'crystal_mini' });
  assert.ok(calls.some(([u, m]) => u.endsWith(':acknowledge') && m === 'POST'));
  state = 1;
  await assert.rejects(g.verify({ productId: 'crystal_mini', purchaseToken: 'abc' }), (e) => e.status === 402);
  const none = createGoogleVerifier();
  assert.equal(none.configured, false);
  await assert.rejects(none.verify({ productId: 'crystal_mini', purchaseToken: 'abc' }), (e) => e.status === 503);
  const data = Buffer.from(JSON.stringify({ voidedPurchaseNotification: { orderId: 'GPA.1234', purchaseToken: 'abc' } })).toString('base64');
  assert.deepEqual(g.voided({ message: { data } }), { transactionId: 'gp:GPA.1234' });
  assert.equal(g.voided({ message: { data: 'bad' } }), null);
});

const stripeSig = (secret, body, t) => `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}`;

test('Stripe : signature du webhook contrôlée (valide, fausse, périmée)', () => {
  const t = Math.floor(Date.now() / 1000);
  const s = createStripeVerifier({ secretKey: 'sk_test', webhookSecret: 'whsec' });
  const body = JSON.stringify({ type: 'checkout.session.completed', data: { object: { payment_status: 'paid', payment_intent: 'pi_1', metadata: { accountId: '5', productId: 'crystal_mini' } } } });
  assert.deepEqual(s.event(body, stripeSig('whsec', body, t)), { type: 'paid', accountId: 5, productId: 'crystal_mini', transactionId: 'st:pi_1' });
  assert.throws(() => s.event(body, stripeSig('autre', body, t)), (e) => e.status === 400);
  assert.throws(() => s.event(body, stripeSig('whsec', body, t - 3600)), (e) => e.status === 400);
  assert.throws(() => createStripeVerifier().event(body, ''), (e) => e.status === 503);
});

async function startApi(t, opts) {
  const db = openDatabase(':memory:');
  const server = createServer(createApp({ db, siteDir: '', webDir: '', ...opts }));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.close(); db.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, { body, token, raw, headers = {} } = {}) => {
    const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers }, body: raw ?? (body ? JSON.stringify(body) : undefined) });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  };
  return { call, db };
}

test('API : sauvegarde alignée, invocation en ligne, achat PC par webhook, liste des achats', async (t) => {
  const stripe = createStripeVerifier({ secretKey: 'sk_test', webhookSecret: 'whsec' });
  const { call } = await startApi(t, { economyAuthority: true, summonSecret: 'x', stripe });
  const reg = await call('POST', '/api/register', { body: { pseudo: 'Joueur_9', password: 'motdepasse1' } });
  const token = reg.body.token;
  const save = { lastSaved: 1, level: 3, maxStage: 5, gold: 10, gems: 3000, economy: { wallet: { ticketLimited: 2 } }, summon: {} };
  let r = await call('PUT', '/api/save', { token, body: { version: 0, data: JSON.stringify(save) } });
  assert.equal(r.status, 200);
  assert.equal(r.body.wallet.gems, 3000);
  r = await call('GET', '/api/economy', { token });
  assert.equal(r.body.authority, true);
  assert.deepEqual(r.body.payments, { google: false, stripe: true });
  r = await call('POST', '/api/summon', { token, body: { pool: 'limited', count: 1, currency: 'ticketLimited' } });
  assert.equal(r.status, 200);
  assert.equal(r.body.rolls.length, 1);
  assert.equal(r.body.wallet.ticketLimited, 1);
  // une sauvegarde qui s'écrit 9 999 tickets est corrigée : seule la réserve de gains de jeu passe
  r = await call('PUT', '/api/save', { token, body: { version: 1, data: JSON.stringify({ ...save, playSeconds: 10, economy: { wallet: { ticketLimited: 9999 } } }) } });
  assert.equal(r.body.corrected, true);
  assert.equal(r.body.wallet.ticketLimited, 1 + CLAIM_RULES.tickets.max);
  const pulled = await call('GET', '/api/save', { token });
  assert.equal(JSON.parse(pulled.body.data).economy.wallet.ticketLimited, 1 + CLAIM_RULES.tickets.max, 'la sauvegarde rangée est la sauvegarde corrigée');
  // achat PC : seul le webhook signé crédite
  const ev = JSON.stringify({ type: 'checkout.session.completed', data: { object: { payment_status: 'paid', payment_intent: 'pi_9', metadata: { accountId: '1', productId: 'crystal_small' } } } });
  r = await call('POST', '/api/store/notify/stripe', { raw: ev, headers: { 'stripe-signature': stripeSig('whsec', ev, Math.floor(Date.now() / 1000)) } });
  assert.equal(r.status, 200);
  r = await call('POST', '/api/store/notify/stripe', { raw: ev, headers: { 'stripe-signature': 't=1,v1=00' } });
  assert.equal(r.status, 400);
  r = await call('GET', '/api/store/purchases', { token });
  assert.equal(r.body.purchases.length, 1);
  assert.equal(r.body.purchases[0].product_id, 'crystal_small');
  assert.ok(r.body.wallet.gems >= 3000 + 1800);
  // Google non configuré : 503, rien de crédité
  r = await call('POST', '/api/store/verify', { token, body: { platform: 'google', productId: 'crystal_mini', purchaseToken: 'x' } });
  assert.equal(r.status, 503);
  // notifications Google sans le bon jeton : refusées
  r = await call('POST', '/api/store/notify/google?token=faux', { body: {} });
  assert.equal(r.status, 403);
});

test('API : économie serveur désactivée par défaut, invités exclus', async (t) => {
  const { call } = await startApi(t, {});
  const reg = await call('POST', '/api/register', { body: { pseudo: 'Joueur_8', password: 'motdepasse1' } });
  let r = await call('GET', '/api/economy', { token: reg.body.token });
  assert.equal(r.body.authority, false);
  r = await call('POST', '/api/summon', { token: reg.body.token, body: { pool: 'limited', count: 1 } });
  assert.equal(r.status, 404);
  r = await call('PUT', '/api/save', { token: reg.body.token, body: { version: 0, data: JSON.stringify({ lastSaved: 1, level: 1, maxStage: 1, gold: 0, gems: 999999 }) } });
  assert.equal(r.status, 200);
  assert.equal(r.body.wallet, undefined, 'désactivée : sauvegarde inchangée, comme avant');
});

// ---- Côté jeu -------------------------------------------------------------------------------------------------------
import { createNewState, sanitizeState } from '../src/core/state.js';
import { applyServerSummon } from '../src/core/gacha.js';
import { applyWalletCorrection, deliverServerPurchases, serverPaymentProvider, setServerEconomy } from '../src/core/server-economy.js';
import { deliver } from '../src/core/store.js';
import { walletOfSave } from '../src/core/cloud-save.js';

test('jeu : tirage du serveur appliqué (prix, pitié du serveur, exemplaires), unité inconnue refusée', () => {
  const { eco, account } = setup();
  const s = createNewState(Date.UTC(2026, 11, 17), 7);
  s.gems = 5000;
  const id = account('g', { gems: s.gems, summon: s.summon, economy: s.economy });
  const res = eco.summon(id, { pool: 'limited', count: 10, currency: 'gems' });
  const out = applyServerSummon(s, res, Date.UTC(2026, 11, 17));
  assert.equal(out.length, 10);
  assert.equal(s.gems, 5000 - res.cost);
  assert.deepEqual(s.summon.pity.limited, res.wallet.pity.limited);
  const owned = Object.values(s.companions.owned).reduce((t, o) => t + (o.stars ?? 0), 0);
  assert.ok(owned >= 1, 'les exemplaires tirés sont ajoutés');
  assert.equal(out.map((r) => r.id).join(), res.rolls.map((r) => r.id).join());
  const before = s.gems;
  assert.equal(applyServerSummon(s, { ...res, rolls: [{ id: 'inconnu_zz', tier: 'R' }] }), null);
  assert.equal(s.gems, before, 'rien n\'est retiré pour un tirage refusé');
});

test('jeu : correction du serveur appliquée en écart (les gains depuis l\'envoi restent)', () => {
  const s = createNewState(Date.UTC(2026, 11, 17), 3);
  const sent = walletOfSave(JSON.stringify({ gems: 900000, economy: { wallet: { ticketLimited: 500 } } }));
  s.gems = 900050; // 50 gemmes gagnées pendant l'envoi
  s.economy.wallet.ticketLimited = 500;
  applyWalletCorrection(s, { wallet: { gems: 31000, ticketLimited: 120, ticketPermanent: 0, ticketPet: 0, pity: { limited: { ssr: 4, sr: 1, guaranteed: false } } }, sent });
  assert.equal(s.gems, 31050);
  assert.equal(s.economy.wallet.ticketLimited, 120);
  assert.equal(s.summon.pity.limited.ssr, 4);
});

test('jeu : achats payés sur le serveur livrés une seule fois, gardés dans la sauvegarde ; anciennes sauvegardes sans champ', () => {
  const s = createNewState(Date.UTC(2026, 11, 17), 4);
  const gems0 = s.gems;
  const list = [{ transaction_id: 'st:pi_1', product_id: 'crystal_small', status: 'paid' }, { transaction_id: 'st:pi_2', product_id: 'crystal_mini', status: 'refunded' }];
  const got = deliverServerPurchases(s, list, deliver);
  assert.equal(got.length, 1);
  assert.ok(s.gems > gems0);
  assert.equal(deliverServerPurchases(s, list, deliver).length, 0, 'jamais deux fois');
  const back = sanitizeState(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(back.economy.store.delivered, ['st:pi_1']);
  const old = sanitizeState(JSON.parse(JSON.stringify({ ...s, economy: { ...s.economy, store: { purchases: {}, spentCents: 0, subs: {} } } })));
  assert.equal(old.economy.store.delivered, undefined);
});

test('jeu : fournisseur de paiement selon la plateforme et ce que le serveur a branché', () => {
  const cloud = { isLoggedIn: () => true, isGuest: () => false, storeVerify: async () => ({ productId: 'crystal_mini', transactionId: 'gp:1', duplicate: false }), storeCheckout: async () => ({ url: 'https://checkout.stripe.com/x' }) };
  setServerEconomy({ authority: true, payments: { google: true, stripe: true } });
  const win = { Capacitor: { Plugins: { NativePurchases: { purchaseProduct: async () => ({ purchaseToken: 'tok' }) } } } };
  assert.equal(serverPaymentProvider({ cloud, platform: 'android', win }).kind, 'google');
  assert.equal(serverPaymentProvider({ cloud, platform: 'android', win: {} }), null, 'Android sans greffon de facturation : rien');
  const opened = [];
  assert.equal(serverPaymentProvider({ cloud, platform: 'web', openUrl: (u) => opened.push(u) }).kind, 'stripe');
  assert.equal(serverPaymentProvider({ cloud: { ...cloud, isGuest: () => true }, platform: 'web', openUrl: () => {} }), null, 'invité : pas d\'achat');
  setServerEconomy({ authority: true, payments: { google: false, stripe: false } });
  assert.equal(serverPaymentProvider({ cloud, platform: 'web', openUrl: () => {} }), null, 'rien de branché sur le serveur');
  setServerEconomy(null);
});
