// v10.48 (audit v10.47, lot 5, n° 2) : autorité du serveur sur les gemmes, les tickets de héros et les invocations des
// comptes en ligne. Plan : docs/plans/v10.48-lot5-serveur-paiements.md.
//
// - Portefeuille serveur (table `wallets`) : gemmes, tickets (limités, permanents, familiers) et pitié des 3 bannières.
//   Seul le serveur l'écrit. Créé à partir de la dernière sauvegarde acceptée (rien n'est retiré au joueur).
// - Journal (`ledger`) : chaque mouvement, avec une référence unique (un reçu rejoué ne crédite jamais deux fois).
// - Invocations : tirées ICI (générateur à graine secrète par compte, pitié gardée ici) ; le client applique le résultat.
// - Gains de jeu : le combat se joue sur l'appareil (idle, hors ligne). À chaque sauvegarde, la hausse des gemmes et des
//   tickets depuis le portefeuille est acceptée dans la limite d'une réserve qui se remplit avec le temps réel (seau à
//   jetons). Au-delà, la sauvegarde est corrigée (le client se réaligne sur le portefeuille). Cela bloque les valeurs
//   absurdes (un million de gemmes écrites à la main), pas un petit écart.
// - Achats : reçus vérifiés par le serveur (server/payments.mjs), crédit idempotent par numéro de transaction,
//   remboursement : reprise dans la limite du solde (jamais négatif).
//
// Activé par ECONOMY_AUTHORITY=1 (server/index.mjs) : sans lui, rien ne change (les routes répondent « désactivé »).
import { createHmac, randomBytes } from 'node:crypto';
import { BANNERS, GEM_RULES } from '../src/data/economy.js';
import { offerById } from '../src/core/store.js';
import { BALANCE } from '../src/data/balance.js';
import { emptyPity, rollOne } from '../src/core/invocation.js';
import { normalizePool, poolContext, summonCost } from '../src/core/gacha.js';

export const SERVER_TICKETS = ['ticketLimited', 'ticketPermanent', 'ticketPet'];

// Réserve de gains de jeu (seau à jetons, temps réel). Ordres de grandeur (docs/mesures/v10.48) : un joueur très actif
// gagne quelques milliers de gemmes par jour, plus le bonus de début (13 gemmes par minute de combat, 60 jours) et des
// rentrées groupées (succès, retour hors ligne, événement). Réserve large : 30 000 gemmes, +2 000 par heure ; tickets :
// 120, +6 par heure.
export const CLAIM_RULES = {
  gems: { perHour: 2000 + GEM_RULES.startBonus.perMinute * 60, max: 30000 },
  tickets: { perHour: 6, max: 120 },
};

export const ECONOMY_SCHEMA = `
CREATE TABLE IF NOT EXISTS wallets (
  account_id INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  gems INTEGER NOT NULL,
  tickets TEXT NOT NULL,
  pity TEXT NOT NULL,
  seq INTEGER NOT NULL DEFAULT 0,
  allow_gems REAL NOT NULL,
  allow_tickets REAL NOT NULL,
  allow_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS ledger (
  id INTEGER PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  delta TEXT NOT NULL,
  ref TEXT UNIQUE,
  note TEXT NOT NULL DEFAULT '',
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ledger_account ON ledger (account_id, at);
CREATE TABLE IF NOT EXISTS purchases (
  transaction_id TEXT PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL,
  platform TEXT NOT NULL,
  status TEXT NOT NULL,
  give TEXT NOT NULL,
  at INTEGER NOT NULL,
  refunded_at INTEGER
);
CREATE INDEX IF NOT EXISTS purchases_account ON purchases (account_id, at);
`;

export class EconomyError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code; }
}

const int = (v) => (Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);
const ticketsOf = (o) => Object.fromEntries(SERVER_TICKETS.map((k) => [k, int(o?.[k])]));
const pityOf = (p) => {
  const base = emptyPity();
  if (!p || typeof p !== 'object') return base;
  for (const k of Object.keys(base)) if (p[k] && typeof p[k] === 'object') base[k] = { ...base[k], ...Object.fromEntries(Object.entries(p[k]).filter(([, v]) => typeof v === 'number' || typeof v === 'boolean')) };
  return base;
};

// Générateur pseudo-aléatoire (mulberry32) à partir d'une graine de 32 bits ; même forme que le générateur du jeu ({ next }).
export function seededRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next };
}
// Graine d'un tirage : HMAC(secret, compte:numéro) : imprévisible sans le secret, reproductible pour un contrôle.
export function summonSeed(secret, accountId, seq) {
  return createHmac('sha256', secret).update(`${accountId}:${seq}`).digest().readUInt32LE(0);
}

// Gemmes et tickets d'un produit (bonus de première acquisition compris, comme offerContent du jeu). Le reste
// (apparences, thèmes, éclats, clés, durée d'abonnement) est appliqué par le jeu à la réception de l'achat.
export function productGive(productId, first = false) {
  const p = offerById(productId);
  if (!p) return null;
  const k = first && p.firstBonus > 0 ? 1 + p.firstBonus : 1;
  return { gems: Math.floor(int(p.give?.gems) * k), ...Object.fromEntries(SERVER_TICKETS.map((t) => [t, Math.floor(int(p.give?.[t]) * k)])) };
}

export function createEconomy({ db, now = () => Date.now(), secret = '', enabled = false, applyLive = null, log = () => {} }) {
  db.exec(ECONOMY_SCHEMA);
  const key = secret || randomBytes(32).toString('hex'); // sans SUMMON_SECRET : secret de session (tirages non rejouables après redémarrage)
  if (enabled && !secret) log('économie serveur : SUMMON_SECRET absent, secret temporaire (à fournir en production)');
  const q = {
    get: db.prepare('SELECT * FROM wallets WHERE account_id = ?'),
    insert: db.prepare('INSERT INTO wallets (account_id, gems, tickets, pity, seq, allow_gems, allow_tickets, allow_at, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?)'),
    update: db.prepare('UPDATE wallets SET gems = ?, tickets = ?, pity = ?, seq = ?, allow_gems = ?, allow_tickets = ?, allow_at = ?, updated_at = ? WHERE account_id = ?'),
    log: db.prepare('INSERT INTO ledger (account_id, kind, delta, ref, note, at) VALUES (?, ?, ?, ?, ?, ?)'),
    hasRef: db.prepare('SELECT id FROM ledger WHERE ref = ?'),
    ledger: db.prepare('SELECT kind, delta, ref, note, at FROM ledger WHERE account_id = ? ORDER BY id DESC LIMIT ?'),
    save: db.prepare('SELECT data FROM saves WHERE account_id = ?'),
    purchase: db.prepare('SELECT * FROM purchases WHERE transaction_id = ?'),
    addPurchase: db.prepare('INSERT INTO purchases (transaction_id, account_id, product_id, platform, status, give, at) VALUES (?, ?, ?, ?, ?, ?, ?)'),
    refundPurchase: db.prepare("UPDATE purchases SET status = 'refunded', refunded_at = ? WHERE transaction_id = ?"),
    boughtBefore: db.prepare('SELECT 1 FROM purchases WHERE account_id = ? AND product_id = ? LIMIT 1'),
    purchases: db.prepare('SELECT transaction_id, product_id, platform, status, at, refunded_at FROM purchases WHERE account_id = ? ORDER BY at DESC LIMIT 200'),
  };

  function tx(fn) {
    db.exec('BEGIN IMMEDIATE');
    try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
  }

  const toWallet = (row) => ({ accountId: row.account_id, gems: row.gems, tickets: JSON.parse(row.tickets), pity: JSON.parse(row.pity), seq: row.seq,
    allowGems: row.allow_gems, allowTickets: row.allow_tickets, allowAt: row.allow_at });
  const write = (w) => q.update.run(w.gems, JSON.stringify(w.tickets), JSON.stringify(w.pity), w.seq, w.allowGems, w.allowTickets, w.allowAt, now(), w.accountId);
  const entry = (w, kind, delta, ref = null, note = '') => q.log.run(w.accountId, kind, JSON.stringify(delta), ref, note, now());

  // Portefeuille d'un compte, créé à partir de sa dernière sauvegarde acceptée (migration : rien n'est retiré).
  function wallet(accountId, fromSave = null) {
    const row = q.get.get(accountId);
    if (row) return toWallet(row);
    let parsed = fromSave;
    if (!parsed) { try { parsed = JSON.parse(q.save.get(accountId)?.data ?? 'null'); } catch { parsed = null; } }
    const t = now();
    const gems = int(parsed?.gems), tickets = ticketsOf(parsed?.economy?.wallet), pity = pityOf(parsed?.summon?.pity);
    q.insert.run(accountId, gems, JSON.stringify(tickets), JSON.stringify(pity), CLAIM_RULES.gems.max, CLAIM_RULES.tickets.max, t, t, t);
    q.log.run(accountId, 'migration', JSON.stringify({ gems, ...tickets }), null, 'portefeuille créé depuis la sauvegarde', t);
    return toWallet(q.get.get(accountId));
  }

  // Réserve de gains de jeu remplie selon le temps écoulé.
  function refill(w) {
    const t = now();
    const h = Math.max(0, (t - w.allowAt) / 3600000);
    w.allowGems = Math.min(CLAIM_RULES.gems.max, w.allowGems + h * CLAIM_RULES.gems.perHour);
    w.allowTickets = Math.min(CLAIM_RULES.tickets.max, w.allowTickets + h * CLAIM_RULES.tickets.perHour);
    w.allowAt = t;
  }

  const publicWallet = (w) => ({ gems: w.gems, ...w.tickets, pity: w.pity });

  // Sauvegarde envoyée : les gemmes et tickets gagnés en jouant (hausse depuis le portefeuille) sont acceptés dans la
  // limite de la réserve ; les baisses (dépenses du jeu hors invocation) sont acceptées. La sauvegarde est corrigée
  // (gemmes, tickets, pitié du serveur) : `corrected` dit au client de se réaligner.
  function reconcileSave(accountId, parsed) {
    return tx(() => {
      const fresh = !q.get.get(accountId);
      const w = wallet(accountId, fresh ? parsed : null);
      if (fresh) return { parsed, corrected: false, wallet: publicWallet(w) };
      refill(w);
      const notes = [];
      const gems = int(parsed.gems);
      let outGems = gems;
      if (gems > w.gems) {
        const ok = Math.min(gems - w.gems, Math.floor(w.allowGems));
        w.allowGems -= ok;
        if (ok < gems - w.gems) notes.push(`gemmes : +${gems - w.gems} demandées, +${ok} acceptées`);
        outGems = w.gems + ok;
      }
      const delta = { gems: outGems - w.gems };
      w.gems = outGems;
      const tIn = ticketsOf(parsed.economy?.wallet);
      for (const k of SERVER_TICKETS) {
        let v = tIn[k];
        if (v > w.tickets[k]) {
          const ok = Math.min(v - w.tickets[k], Math.floor(w.allowTickets));
          w.allowTickets -= ok;
          if (ok < v - w.tickets[k]) notes.push(`${k} : +${v - w.tickets[k]} demandés, +${ok} acceptés`);
          v = w.tickets[k] + ok;
        }
        if (v !== w.tickets[k]) delta[k] = v - w.tickets[k];
        w.tickets[k] = v;
      }
      write(w);
      if (Object.values(delta).some((x) => x !== 0)) entry(w, notes.length ? 'play-capped' : 'play', delta, null, notes.join(' ; '));
      if (notes.length) log(`économie : compte ${accountId}, gains plafonnés (${notes.join(' ; ')})`);
      const samePity = JSON.stringify(pityOf(parsed.summon?.pity)) === JSON.stringify(w.pity);
      const corrected = outGems !== gems || SERVER_TICKETS.some((k) => w.tickets[k] !== tIn[k]) || !samePity;
      if (corrected) {
        parsed.gems = w.gems;
        parsed.economy ??= {}; parsed.economy.wallet ??= {};
        Object.assign(parsed.economy.wallet, w.tickets);
        parsed.summon ??= {}; parsed.summon.pity = w.pity;
      }
      return { parsed, corrected, wallet: publicWallet(w) };
    });
  }

  // Invocation tirée par le serveur. pool : limited | permanent | pet ; count : 1 ou 10 ; currency : gems ou un ticket.
  // wishlist (bannière permanente) : choix du joueur, nettoyé par poolContext. Renvoie les tirages (unité, rareté,
  // drapeaux) ; le client les applique (exemplaires, conversions, missions).
  function summon(accountId, { pool, count, currency = 'gems', wishlist = [] } = {}) {
    if (!enabled) throw new EconomyError(404, 'Économie serveur désactivée', 'disabled');
    const p = normalizePool(pool);
    const n = count === 10 ? 10 : 1;
    const banner = BANNERS[p];
    if (!banner.pay.includes(currency)) throw new EconomyError(400, 'Monnaie refusée pour cette bannière', 'currency');
    applyLive?.();
    const t = now();
    const ctx = poolContext(p, { summon: { wishlist } }, t);
    if (!ctx.SSR.length) throw new EconomyError(409, 'Bannière vide', 'empty');
    const cost = summonCost(n, currency, BALANCE);
    return tx(() => {
      const w = wallet(accountId);
      const have = currency === 'gems' ? w.gems : w.tickets[currency] ?? 0;
      if (have < cost) throw new EconomyError(402, 'Pas assez de gemmes ou de tickets', 'funds');
      if (currency === 'gems') w.gems -= cost; else w.tickets[currency] -= cost;
      w.seq += 1;
      const rng = seededRng(summonSeed(key, accountId, w.seq));
      const pity = (w.pity[banner.pity] ??= emptyPity()[banner.pity]);
      const rolls = [];
      for (let i = 0; i < n; i++) {
        const r = rollOne(banner, pity, ctx, rng);
        rolls.push({ id: r.unit.id, tier: r.tier, featured: Boolean(r.featured), lost: Boolean(r.lost), viaGuarantee: Boolean(r.viaGuarantee), hard: Boolean(r.hard) });
      }
      write(w);
      entry(w, 'summon', { [currency]: -cost }, `summon:${accountId}:${w.seq}`, `${p} ×${n} : ${rolls.map((r) => `${r.id}/${r.tier}`).join(',')}`);
      return { pool: p, count: n, currency, cost, seq: w.seq, rolls, wallet: publicWallet(w) };
    });
  }

  // Achat vérifié (le reçu a déjà été contrôlé par le vérificateur du fournisseur). Idempotent par transaction.
  function creditPurchase(accountId, { transactionId, productId, platform }) {
    if (!offerById(productId)) throw new EconomyError(400, 'Produit inconnu', 'product');
    return tx(() => {
      const prev = q.purchase.get(transactionId);
      const w = wallet(accountId);
      if (prev) {
        if (prev.account_id !== accountId) throw new EconomyError(409, 'Reçu déjà utilisé par un autre compte', 'replay');
        return { duplicate: true, transactionId, productId: prev.product_id, give: JSON.parse(prev.give), wallet: publicWallet(w) };
      }
      const first = !q.boughtBefore.get(accountId, productId);
      const give = productGive(productId, first);
      w.gems += give.gems;
      for (const k of SERVER_TICKETS) w.tickets[k] += give[k];
      write(w);
      q.addPurchase.run(transactionId, accountId, productId, platform, 'paid', JSON.stringify(give), now());
      entry(w, 'purchase', give, `purchase:${transactionId}`, `${platform} ${productId}`);
      return { duplicate: false, transactionId, productId, give, wallet: publicWallet(w) };
    });
  }

  // Remboursement (notification du fournisseur) : reprise dans la limite du solde, jamais négatif.
  function refund(transactionId, note = '') {
    return tx(() => {
      const prev = q.purchase.get(transactionId);
      if (!prev || prev.status === 'refunded') return { ok: false, reason: prev ? 'already' : 'unknown' };
      const w = wallet(prev.account_id);
      const give = JSON.parse(prev.give);
      const taken = { gems: Math.min(w.gems, give.gems ?? 0) };
      w.gems -= taken.gems;
      for (const k of SERVER_TICKETS) { taken[k] = Math.min(w.tickets[k], give[k] ?? 0); w.tickets[k] -= taken[k]; }
      write(w);
      q.refundPurchase.run(now(), transactionId);
      entry(w, 'refund', Object.fromEntries(Object.entries(taken).map(([k, v]) => [k, -v])), `refund:${transactionId}`, note);
      return { ok: true, accountId: prev.account_id, taken };
    });
  }

  return {
    enabled,
    wallet: (id) => publicWallet(wallet(id)),
    reconcileSave, summon, creditPurchase, refund,
    purchases: (id) => q.purchases.all(id),
    ledger: (id, limit = 50) => q.ledger.all(id, Math.min(200, limit)).map((r) => ({ ...r, delta: JSON.parse(r.delta) })),
  };
}
