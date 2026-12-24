// API de sauvegarde cloud, comptes, préinscription et administration ; service des pages statiques.
// Aucune dépendance : node:http, node:crypto, node:sqlite.
// Ne jamais journaliser de corps de requête, d'email, de mot de passe ni de jeton.
import { randomBytes, createHash, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { createReadStream, createWriteStream, closeSync, mkdirSync, openSync, readSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { once } from 'node:events';
import { isIP } from 'node:net';
import { pipeline } from 'node:stream';
import { stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import { gzipSync } from 'node:zlib'; // site : fichiers texte compressés (temps de chargement)
import { readFile } from 'node:fs/promises';
import { realTools, summarizeProbe, videoAdvice, versionedUrl, resolveVideo, videoVersion, phoneIsStale } from './video.mjs';
import { createLive, LiveError, LIVE_MAX_AGE_S } from './live.mjs'; // v9.3.0 : live-ops
import { createGuilds, GuildError } from './guilds.mjs'; // v9.3.2 : guildes et World Boss
import { createSiteStats, SITE_LIMITS } from './sitestats.mjs'; // mesure d'audience du site (admin > Site)
import { MAIL_LIMITS, confirmationEmail, friendJoinedEmail } from './mailer.mjs'; // emails de la préinscription (Brevo)
import { createKalyosIdentity, KalyosUnavailable, KALYOS_TIMEOUT_MS } from './kalyos-identity.mjs'; // compte unique du studio
import { deleteAccountCascade } from './db.mjs';
import { createEconomy, EconomyError } from './economy.mjs'; // v10.48 (lot 5) : portefeuille serveur, invocations
import { createGoogleVerifier, createStripeVerifier, PaymentError } from './payments.mjs'; // v10.48 (lot 5) : reçus vérifiés
import { applyLive as applyLiveContent } from '../src/core/live.js'; // vedette de la bannière tirée par le serveur
import { offerById } from '../src/core/store.js'; // catalogue (prix, contenu) : le même que le jeu

const scrypt = promisify(scryptCb);

export const LIMITS = {
  jsonBody: 4 * 1024,
  saveBody: 2 * 1024 * 1024,
  sessionMs: 30 * 24 * 3600 * 1000,
  adminSessionMs: 12 * 3600 * 1000,
  authAttempts: { max: 10, windowMs: 15 * 60 * 1000 },
  adminAccountAttempts: { max: 30, windowMs: 15 * 60 * 1000 }, // échecs sur un même compte admin, toutes adresses confondues
  preregAttempts: { max: 20, windowMs: 60 * 60 * 1000 },
  guestAttempts: { max: 30, windowMs: 60 * 60 * 1000 },
};

export const CONSENT_VERSION = '2026-10-31';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.webm': 'video/webm',
  '.mp4': 'video/mp4',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.jpeg': 'image/jpeg',
};
// Envoi d'images par l'admin : 3 Mo au plus, type réel vérifié par sa signature (pas seulement l'extension).
export const ASSET_MAX_BYTES = 3 * 1024 * 1024;
export function detectImageType(buf) {
  if (buf.length >= 8 && buf[0] === 0x89 && buf.toString('latin1', 1, 4) === 'PNG') return 'png';
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length >= 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  if (buf.length >= 6 && ['GIF87a', 'GIF89a'].includes(buf.toString('latin1', 0, 6))) return 'gif';
  return null;
}
// Nom sûr : minuscules, chiffres et tirets, 40 caractères au plus.
export function safeAssetName(original) {
  const base = String(original ?? '').replace(/\.[^.]*$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return base || 'image';
}
// Vidéo du site (admin) : MP4 ou WebM jusqu'à 80 Mo, image d'aperçu jusqu'à 3 Mo ; type réel vérifié par sa signature.
export const VIDEO_MAX_BYTES = 80 * 1024 * 1024;
export const SITE_VIDEO_DEFAULT = { mp4: 'assets/trailer.mp4', webm: 'assets/trailer.webm', phone: 'assets/trailer-phone.mp4', poster: 'assets/trailer-poster.webp' };
export function detectVideoType(buf) {
  if (buf.length >= 12 && buf.toString('latin1', 4, 8) === 'ftyp') return 'mp4';
  if (buf.length >= 4 && buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return 'webm';
  return null;
}
async function readRaw(req, limit) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new HttpError(413, limit > ASSET_MAX_BYTES ? `Fichier trop lourd (${Math.round(limit / 1048576)} Mo au plus)` : 'Image trop lourde (3 Mo au plus)');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

// Envoi en flux (rien en mémoire) : le corps est écrit dans un fichier temporaire du dossier `dir`, taille comptée au fil
// de l'eau. Au-delà de `limit` : le reste est lu puis jeté (la réponse 413 peut ainsi arriver), coupé net plus loin.
async function receiveFile(req, dir, limit, tooBig) {
  mkdirSync(dir, { recursive: true });
  const tmp = join(dir, `tmp-${randomBytes(8).toString('hex')}.part`);
  const ws = createWriteStream(tmp, { flags: 'wx' });
  let size = 0;
  const fail = (err) => { ws.destroy(); try { unlinkSync(tmp); } catch { /* déjà parti */ } throw err; };
  try {
    for await (const chunk of req) {
      size += chunk.length;
      if (size > limit + 64 * 1048576) { req.destroy(); break; }
      if (size > limit) continue;
      if (!ws.write(chunk)) await once(ws, 'drain');
    }
    ws.end();
    await once(ws, 'finish');
  } catch (err) { return fail(err); }
  if (size > limit) return fail(new HttpError(413, tooBig(size)));
  if (size === 0) return fail(new HttpError(400, 'Fichier vide'));
  const head = Buffer.alloc(16);
  const fd = openSync(tmp, 'r');
  try { readSync(fd, head, 0, 16, 0); } finally { closeSync(fd); }
  return { tmp, size, head };
}
const MIME_OF = { mp4: 'video/mp4', webm: 'video/webm', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };

// Tris du classement : liste fermée, jamais de texte de requête dans le SQL.
const LEADERBOARD_SORTS = {
  stage: 's.max_stage DESC, s.level DESC, s.updated_at ASC',
  level: 's.level DESC, s.max_stage DESC, s.updated_at ASC',
  bosses: 's.bosses_defeated DESC, s.max_stage DESC, s.updated_at ASC',
  kills: 's.kills DESC, s.max_stage DESC, s.updated_at ASC',
  gold: 's.gold_earned DESC, s.max_stage DESC, s.updated_at ASC',
  rebirths: 's.rebirths DESC, s.max_stage DESC, s.updated_at ASC',
  tower: 's.tower_best DESC, s.max_stage DESC, s.updated_at ASC',
  playtime: 's.play_seconds DESC, s.max_stage DESC, s.updated_at ASC',
  // v9.1.7 : temps, le plus court gagne (0 = jamais fait, exclu).
  rebirthFast: 's.best_rebirth ASC, s.updated_at ASC',
  transcendFast: 's.best_transcend ASC, s.updated_at ASC',
  reach: 'reach ASC, s.updated_at ASC',
};
// Filtre propre à chaque tri de temps (les joueurs sans valeur n'y figurent pas).
const LEADERBOARD_FILTER = { rebirthFast: 's.best_rebirth > 0', transcendFast: 's.best_transcend > 0', reach: 'reach IS NOT NULL AND reach >= 0' };
// Valeur affichée pour chaque tri (colonne de la table saves).
const LEADERBOARD_VALUE = {
  stage: 'max_stage', level: 'level', bosses: 'bosses_defeated', kills: 'kills', gold: 'gold_earned', rebirths: 'rebirths', tower: 'tower_best', playtime: 'play_seconds', rebirthFast: 'best_rebirth', transcendFast: 'best_transcend', reach: 'reach',
};
const MAX_FRIENDS = 100;

const PSEUDO_RE = /^[A-Za-z0-9_-]{3,20}$/;
// Noms automatiques des comptes invités (v9.1.1) : réservés, un joueur ne peut pas les choisir.
const GUEST_RE = /^joueur\d{6}$/i;
const PLATFORMS = new Set(['windows', 'android', 'web', 'mac', 'linux']);
const VERSION_RE = /^\d{1,3}\.\d{1,3}\.\d{1,3}$/;

// Valide un pseudo choisi par le joueur ; renvoie le message d'erreur ou null.
function pseudoError(pseudo) {
  if (typeof pseudo !== 'string' || !PSEUDO_RE.test(pseudo)) return "Nom d'utilisateur : 3 à 20 caractères (lettres, chiffres, _ ou -)";
  if (GUEST_RE.test(pseudo)) return 'Ce nom est réservé aux comptes automatiques : choisissez-en un autre';
  return null;
}

function passwordError(password) {
  if (typeof password !== 'string' || password.length < 8 || password.length > 200) return 'Mot de passe : 8 caractères minimum';
  return null;
}

// Jour civil UTC (AAAA-MM-JJ) pour l'activité quotidienne.
export function dayOf(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}
const ADMIN_NAME_RE = /^[A-Za-z]{2,20}$/;

// Mot de passe temporaire : 12 caractères, communiqué une seule fois. Doit être changé au premier login.
function temporaryPassword() {
  return randomBytes(9).toString('base64url');
}
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;
// Adresse masquée recopiée telle quelle (« m*********s@hotmail.fr ») : deux étoiles ou plus d'affilée, jamais une vraie adresse.
export const MASKED_EMAIL_RE = /\*{2,}/;
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 };

// Contrôles anti-triche côté serveur. Ils ne peuvent pas tout voir (le navigateur reste modifiable) :
// ils refusent ce qui est impossible dans la version publique, et ce qui régresse.
// Renvoie la raison du refus, ou null si la sauvegarde est acceptable.
export function checkSave(parsed, summary, current) {
  const cheats = parsed.cheats;
  if (cheats && typeof cheats === 'object') {
    const used = Object.values(cheats).some((v) => (Array.isArray(v) ? v.length > 0 : typeof v === 'object' && v !== null ? Object.keys(v).length > 0 : Boolean(v)));
    if (used) return 'Sauvegarde refusée : codes de triche détectés';
  }
  const inRange = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
  if (!inRange(summary.level, LIMITS_GAME.maxLevel) || summary.level < 1) return 'Sauvegarde refusée : niveau impossible';
  if (!inRange(summary.maxStage, LIMITS_GAME.maxStage) || summary.maxStage < 1) return 'Sauvegarde refusée : étape impossible';
  if (!Number.isFinite(summary.gold) || summary.gold < 0 || summary.gold > LIMITS_GAME.maxCurrency) return 'Sauvegarde refusée : or impossible';
  if (!Number.isFinite(summary.gems) || summary.gems < 0 || summary.gems > LIMITS_GAME.maxCurrency) return 'Sauvegarde refusée : gemmes impossibles';
  // Partie plus ancienne que celle du serveur : le temps de jeu cumulé ne recule jamais (il survit aux renaissances et
  // transcendances, contrairement au niveau, remis à 1 : en 9.1.2 toute sauvegarde après une renaissance était refusée).
  // Une minute de marge (arrondis, sauvegarde envoyée pendant un pas de jeu).
  if (current && (current.play_seconds ?? 0) > 0 && summary.playSeconds + 60 < current.play_seconds) {
    return 'Sauvegarde refusée : partie plus ancienne que celle du serveur';
  }
  // v9.1.3 : format de sauvegarde (SAVE_VERSION) plus ancien que celui du serveur : un jeu non mis à jour (9.1.2,
  // format 7) écraserait une partie déjà migrée (format 8). Refusé ; ce jeu garde sa copie locale.
  if (current && saveFormat(parsed) < saveFormat(current.data)) return 'Sauvegarde refusée : version du jeu trop ancienne, mettez le jeu à jour';
  return null;
}

// Bornes du jeu (version publique). À garder alignées sur src/data/balance.js (level.maxLevel).
// Étape, or et gemmes n'ont pas de plafond dans le jeu (cycles de difficulté ×2, ×3… sans fin ; croissance
// exponentielle d'un idle) : seulement entiers / finis et positifs. En 9.1.2, l'étape 2001 (6-11 ×10) était refusée.
const LIMITS_GAME = { maxLevel: 1000, maxStage: Number.MAX_SAFE_INTEGER, maxCurrency: Number.MAX_VALUE };

// v9.1.3 (doc4 lot 7) : scores du mode monde (un par perso). Le serveur ne rejoue pas le combat : il refuse ce qui est
// impossible ou incohérent avec la sauvegarde envoyée. Un score refusé n'empêche jamais la sauvegarde (il est ignoré).
// À garder alignées sur le jeu : 6 exemplaires au plus (0★ à 5★), niveau 20 (data/companions.js), croissance des PV
// des ennemis 1,075 par étape (data/balance.js enemyScaling.hpGrowth). Plafond des dégâts : 1e10 × 1,075^étape record,
// soit environ 3e6 fois les PV du boss de cette étape, 5 000 à 200 000 fois les scores mesurés (comptes de référence de tests/helpers, mode monde) (marge large : Renaissances, Transcendance).
export const SCORE_RULES = { maxUnits: 50, maxStars: 5, maxLevel: 20, unitRe: /^[a-z0-9_]{2,32}$/, damageBase: 1e10, hpGrowth: 1.075, futureMs: 24 * 3600 * 1000 };
export function scoreCap(bestStage) {
  return SCORE_RULES.damageBase * SCORE_RULES.hpGrowth ** Math.max(1, Math.min(LIMITS_GAME.maxStage, bestStage));
}

// Extrait les scores valides d'une sauvegarde (objet de jeu). Renvoie [{ unit, damage, stars, level, at }].
export function extractScores(parsed, now = Date.now()) {
  const worlds = parsed?.worlds;
  if (!worlds || typeof worlds !== 'object' || Array.isArray(worlds)) return [];
  const owned = parsed.companions?.owned && typeof parsed.companions.owned === 'object' ? parsed.companions.owned : {};
  const best = Math.max(Number(parsed.records?.bestStage) || 0, Number(parsed.maxStage) || 0, 1);
  const out = [];
  for (const [unit, rec] of Object.entries(worlds).slice(0, SCORE_RULES.maxUnits)) {
    const s = rec?.score;
    if (!SCORE_RULES.unitRe.test(unit) || !s || typeof s !== 'object') continue;
    const o = owned[unit];
    if (!o || typeof o !== 'object' || o.trial === true) continue; // perso possédé (l'essai gratuit ne compte pas)
    const copies = Number(o.stars);
    const { damage, stars, level, at } = s;
    if (!Number.isFinite(damage) || damage <= 0 || damage > scoreCap(best)) continue;
    if (!Number.isInteger(stars) || stars < 0 || stars > SCORE_RULES.maxStars || stars > copies - 1) continue; // étoiles ≤ doublons possédés
    if (!Number.isInteger(level) || level < 1 || level > SCORE_RULES.maxLevel || level > Number(o.level)) continue;
    if (!Number.isFinite(at) || at <= 0 || at > now + SCORE_RULES.futureMs) continue;
    if (Array.isArray(s.team) && !s.team.includes(unit)) continue; // le perso était dans l'équipe
    out.push({ unit, damage: Math.floor(damage), stars, level, at: Math.floor(at) });
  }
  return out;
}

export class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

// v10.8 (site) : codes de parrainage, 6 caractères sans 0/O ni 1/I.
const REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const REF_RE = /^[A-HJ-NP-Z2-9]{5,6}$/;
export function newRefCode() {
  const b = randomBytes(6);
  return [...b].map((x) => REF_ALPHABET[x % REF_ALPHABET.length]).join('');
}
export function maskEmail(email) {
  const [user, domain = ''] = String(email).split('@');
  return `${user.slice(0, 2)}***@${domain.slice(0, 1)}***`;
}

export function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64, SCRYPT_PARAMS);
  return `scrypt$${SCRYPT_PARAMS.N}$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password, stored) {
  const [scheme, , saltB64, keyB64] = (stored ?? '').split('$');
  if (scheme !== 'scrypt' || !saltB64 || !keyB64) return false;
  const expected = Buffer.from(keyB64, 'base64');
  const key = await scrypt(password, Buffer.from(saltB64, 'base64'), expected.length, SCRYPT_PARAMS);
  return key.length === expected.length && timingSafeEqual(key, expected);
}

// Oublie les clés périmées d'un limiteur (au plus un passage par fenêtre) : la mémoire ne grossit pas sans fin.
function createSweeper(map, windowMs) {
  let last = 0;
  return (t) => {
    if (t - last <= windowMs) return;
    last = t;
    for (const [key, entry] of map) if (t - entry.start > windowMs) map.delete(key);
  };
}

// Limiteur simple en mémoire par clé (IP + route). Suffisant pour une seule instance.
export function createRateLimiter({ max, windowMs }, now = () => Date.now()) {
  const hits = new Map();
  const sweep = createSweeper(hits, windowMs);
  return (key) => {
    const t = now();
    sweep(t);
    const entry = hits.get(key);
    if (!entry || t - entry.start > windowMs) {
      hits.set(key, { start: t, count: 1 });
      return true;
    }
    entry.count += 1;
    return entry.count <= max;
  };
}

// Compte uniquement les ÉCHECS : une connexion réussie ne consomme pas de tentative.
export function createFailureLimiter({ max, windowMs }, now = () => Date.now()) {
  const fails = new Map();
  const sweep = createSweeper(fails, windowMs);
  const current = (key) => {
    const entry = fails.get(key);
    if (!entry || now() - entry.start > windowMs) return null;
    return entry;
  };
  return {
    blocked: (key) => (current(key)?.count ?? 0) >= max,
    fail: (key) => {
      sweep(now());
      const entry = current(key);
      if (entry) entry.count += 1;
      else fails.set(key, { start: now(), count: 1 });
    },
    clear: (key) => fails.delete(key),
  };
}

// Libellé d'étape du jeu (« 7-6 ×8 » = monde 7, étape 6, difficulté ×8), comme src/core/combat.js stageLabel.
// Étapes par monde de src/data/zones.js (tests/server.test.js vérifie l'égalité avec le jeu).
// v9.2.0 (monde marin) : Royaume englouti inséré en monde 11 (20 étapes), l'Abysse devient le monde 12.
export const ZONE_STAGES = [20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20, 10];
export function stageLabel(stage) {
  const cycle = ZONE_STAGES.reduce((a, b) => a + b, 0);
  if (!Number.isInteger(stage) || stage < 1) return '—';
  let s = (stage - 1) % cycle;
  let zone = 0;
  while (s >= ZONE_STAGES[zone]) { s -= ZONE_STAGES[zone]; zone += 1; }
  const d = Math.floor((stage - 1) / cycle) + 1;
  return `${zone + 1}-${s + 1}${d > 1 ? ` ×${d}` : ''}`;
}

// Extrait les champs de suivi d'une partie (format du jeu) ; tout champ absent vaut 0.
// v9.1.3 : format (SAVE_VERSION) d'une partie, objet ou chaîne JSON ; 0 si illisible.
export function saveFormat(data) {
  try {
    const v = Number((typeof data === 'string' ? JSON.parse(data) : data)?.version);
    return Number.isFinite(v) ? v : 0;
  } catch {
    return 0;
  }
}

export function summarizeSave(parsed) {
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  return {
    level: num(parsed.level),
    maxStage: num(parsed.maxStage),
    gold: num(parsed.gold),
    gems: num(parsed.gems),
    kills: Math.max(num(parsed.kills), num(parsed.records?.kills)), // total cumulé (survit aux renaissances)
    bossesDefeated: num(parsed.records?.bossesDefeated),
    playSeconds: num(parsed.playSeconds),
    rebirths: num(parsed.records?.rebirths),
    towerBest: num(parsed.towerBest),
    goldEarned: num(parsed.records?.goldEarned),
    bestRebirth: num(parsed.times?.bestRebirth),
    bestTranscend: num(parsed.times?.bestTranscend),
    firstZone: JSON.stringify(Object.fromEntries(Object.entries(parsed.times?.firstZone ?? {})
      .filter(([k, v]) => /^\d{1,2}$/.test(k) && Number.isFinite(v) && v >= 0).slice(0, 20))),
  };
}

function send(res, status, body, headers = {}) {
  const payload = body === undefined ? '' : JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store',
    ...headers,
  });
  res.end(payload);
}

function sendText(res, status, text, type, headers = {}) {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', ...headers });
  res.end(text);
}

async function readBody(req, limit) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new HttpError(413, 'Requête trop volumineuse');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function readJson(req, limit = LIMITS.jsonBody) {
  const text = await readBody(req, limit);
  if (!text) return {};
  try {
    const value = JSON.parse(text);
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('not object');
    return value;
  } catch {
    throw new HttpError(400, 'JSON invalide');
  }
}

// Adresse sans décoration : IPv4 écrite en IPv6 (::ffff:1.2.3.4) ramenée en IPv4, zone (%eth0) retirée.
const plainIp = (ip) => String(ip ?? '').trim().replace(/%.*$/, '').replace(/^::ffff:(?=\d+\.)/i, '');
const isLoopback = (ip) => ip === '::1' || ip.startsWith('127.');

// Adresse du visiteur. Derrière un proxy (TRUST_PROXY=1), chaque proxy ajoute À LA FIN de X-Forwarded-For l'adresse
// qu'il a vue ; tout ce qui précède vient du visiteur et peut être inventé. On lit donc depuis la fin, en sautant les
// relais de la machine (127.0.0.1).
export function clientIp(req, trustProxy) {
  const direct = plainIp(req.socket.remoteAddress) || 'unknown';
  if (!trustProxy) return direct;
  const hops = String(req.headers['x-forwarded-for'] ?? '').split(',').map(plainIp);
  for (let i = hops.length - 1; i >= 0 && isIP(hops[i]); i--) if (!isLoopback(hops[i])) return hops[i];
  return direct;
}

// Clé des limiteurs : en IPv6, un abonné dispose de tout un réseau /64 ; le compter adresse par adresse ne limite rien.
export function networkOf(ip) {
  if (isIP(ip) !== 6) return ip;
  const [head, tail] = ip.split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const groups = tail === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return `${groups.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(':')}::/64`;
}

function bearer(req) {
  const header = req.headers.authorization ?? '';
  return header.startsWith('Bearer ') ? header.slice(7) : '';
}

// Routes : { method, path: RegExp, handler(ctx) } ; ctx = { req, res, params, url }.
export function createApp({
  db,
  siteDir,
  webDir,
  // Envois de l'admin : hors du dossier du site (le déploiement le recrée à chaque mise à jour).
  uploadsDir = join(siteDir, 'assets', 'uploads'),
  adminPasswordHash = '',
  gameWeb = false,
  trustProxy = false,
  now = () => Date.now(),
  log = () => {},
  videoMaxBytes = VIDEO_MAX_BYTES, // poids maximal d'une vidéo envoyée (VIDEO_MAX_MB dans server/index.mjs)
  tools = realTools(), // ffprobe / ffmpeg (remplaçables dans les tests)
  mailer = null, // service d'envoi des emails (server/mailer.mjs) ; absent : aucun email
  siteStatsRetentionDays = SITE_LIMITS.retentionDays, // purge des événements bruts de la mesure d'audience (13 mois par défaut)
  // Compte unique du studio : identité déléguée à Kalyos (KALYOS_IDENTITY_URL / KALYOS_IDENTITY_SECRET). Sans les deux,
  // comptes purement locaux, comme avant.
  kalyosIdentityUrl = '',
  kalyosIdentitySecret = '',
  kalyosTimeoutMs = KALYOS_TIMEOUT_MS,
  // v10.48 (lot 5) : autorité du serveur sur les gemmes, tickets et invocations (ECONOMY_AUTHORITY=1) et vérificateurs de
  // reçus (server/payments.mjs). Sans configuration : désactivé, comme avant.
  economyAuthority = false,
  summonSecret = '',
  google = createGoogleVerifier(),
  stripe = createStripeVerifier(),
  googleNotifyToken = '',
  publicBaseUrl = 'https://ascendrya.com',
}) {
  const authLimit = createRateLimiter(LIMITS.authAttempts, now);
  const failures = createFailureLimiter(LIMITS.authAttempts, now);
  const adminFailures = createFailureLimiter(LIMITS.adminAccountAttempts, now);
  const adminNetworks = new Set(); // « compte|réseau » déjà connectés : jamais bloqués par les échecs venus d'ailleurs
  const netOf = (req) => networkOf(clientIp(req, trustProxy));
  const preregLimit = createRateLimiter(LIMITS.preregAttempts, now);
  const guestLimit = createRateLimiter(LIMITS.guestAttempts, now);
  // Sessions admin (en mémoire : perdues au redémarrage) : hash du jeton -> { username, mustChange, expires }.
  const adminSessions = new Map();
  const live = createLive({ db, now }); // v9.3.0 : live-ops (server/live.mjs)
  const guilds = createGuilds({ db, now }); // v9.3.2 (server/guilds.mjs)
  const economy = createEconomy({ db, now, secret: summonSecret, enabled: economyAuthority, log,
    applyLive: () => { try { applyLiveContent(live.publicPayload().content, now(), { local: now() }); } catch { /* vedette par défaut */ } } });
  const ecoGuard = (fn) => { try { return fn(); } catch (e) { if (e instanceof EconomyError || e instanceof PaymentError) throw new HttpError(e.status, e.message, { code: e.code }); throw e; } };
  const siteStats = createSiteStats({ db, now, retentionDays: siteStatsRetentionDays, maskEmail, baseUrl: mailer?.baseUrl ?? 'https://ascendrya.com', log });

  // Premier démarrage : le mot de passe admin historique devient le compte « erwann ».
  if (adminPasswordHash && db.prepare('SELECT COUNT(*) AS n FROM admin_users').get().n === 0) {
    db.prepare('INSERT INTO admin_users (username, password_hash, must_change, created_at) VALUES (?, ?, 0, ?)')
      .run('erwann', adminPasswordHash, now());
  }

  const q = {
    findAdmin: db.prepare('SELECT id, username, password_hash, must_change FROM admin_users WHERE username = ?'),
    touchAdmin: db.prepare('UPDATE admin_users SET last_login_at = ? WHERE id = ?'),
    insertAdmin: db.prepare('INSERT INTO admin_users (username, password_hash, must_change, created_at) VALUES (?, ?, ?, ?)'),
    setAdminPassword: db.prepare('UPDATE admin_users SET password_hash = ?, must_change = ? WHERE id = ?'),
    insertSession: db.prepare('INSERT INTO sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)'),
    findSession: db.prepare(
      'SELECT a.id AS id, a.pseudo AS pseudo, a.guest AS guest, a.listed AS listed FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token_hash = ? AND s.expires_at > ?',
    ),
    deleteSession: db.prepare('DELETE FROM sessions WHERE token_hash = ?'),
    extendSession: db.prepare('UPDATE sessions SET expires_at = ? WHERE token_hash = ?'),
    findAccount: db.prepare('SELECT id, pseudo, password_hash, guest, kalyos_player_id FROM accounts WHERE pseudo = ?'),
    findAccountById: db.prepare('SELECT id, pseudo, password_hash, guest, kalyos_player_id FROM accounts WHERE id = ?'),
    findAccountByKalyos: db.prepare('SELECT id, pseudo, password_hash, guest, kalyos_player_id FROM accounts WHERE kalyos_player_id = ?'),
    findAccountsByKalyos: db.prepare('SELECT id FROM accounts WHERE kalyos_player_id = ?'),
    setKalyos: db.prepare('UPDATE accounts SET kalyos_player_id = ? WHERE id = ?'),
    setPassword: db.prepare('UPDATE accounts SET password_hash = ? WHERE id = ?'),
    insertGuest: db.prepare("INSERT INTO accounts (pseudo, password_hash, created_at, last_seen_at, guest, platform, game_version) VALUES (?, '', ?, ?, 1, ?, ?)"),
    claimAccount: db.prepare('UPDATE accounts SET pseudo = ?, password_hash = ?, guest = 0, claimed_at = ? WHERE id = ? AND guest = 1'),
    renameAccount: db.prepare('UPDATE accounts SET pseudo = ? WHERE id = ?'),
    setClient: db.prepare('UPDATE accounts SET platform = COALESCE(?, platform), game_version = COALESCE(?, game_version) WHERE id = ?'),
    ping: db.prepare(`INSERT INTO activity (account_id, day, pings) VALUES (?, ?, 1)
      ON CONFLICT(account_id, day) DO UPDATE SET pings = activity.pings + 1`),
    insertAccount: db.prepare('INSERT INTO accounts (pseudo, password_hash, created_at, last_seen_at, claimed_at) VALUES (?, ?, ?, ?, ?)'),
    touchAccount: db.prepare('UPDATE accounts SET last_seen_at = ? WHERE id = ?'),
    findSave: db.prepare('SELECT data, version, updated_at, level, play_seconds FROM saves WHERE account_id = ?'),
    upsertSave: db.prepare(`INSERT INTO saves (account_id, data, version, updated_at, level, max_stage, gold, gems, kills, bosses_defeated, play_seconds, rebirths, tower_best, gold_earned, best_rebirth, best_transcend, first_zone)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(account_id) DO UPDATE SET data = excluded.data, version = excluded.version, updated_at = excluded.updated_at,
        level = MAX(saves.level, excluded.level), max_stage = MAX(saves.max_stage, excluded.max_stage), gold = excluded.gold, gems = excluded.gems,
        kills = excluded.kills, bosses_defeated = excluded.bosses_defeated, play_seconds = excluded.play_seconds,
        rebirths = excluded.rebirths, tower_best = MAX(saves.tower_best, excluded.tower_best), gold_earned = excluded.gold_earned,
        best_rebirth = excluded.best_rebirth, best_transcend = excluded.best_transcend, first_zone = excluded.first_zone`),
    upsertPrereg: db.prepare('INSERT INTO preregistrations (email, consent_version, consent_at) VALUES (?, ?, ?) ON CONFLICT(email) DO NOTHING'),
    deletePrereg: db.prepare('DELETE FROM preregistrations WHERE email = ?'),
    countPrereg: db.prepare('SELECT COUNT(*) AS n FROM preregistrations'),
    findPrereg: db.prepare('SELECT email, ref, referrer, ip_hash, consent_at, confirmed_at, confirm_token, mailed_at, mail_count, lang FROM preregistrations WHERE email = ?'),
    findPreregByToken: db.prepare('SELECT email, ref, referrer, lang FROM preregistrations WHERE confirm_token = ?'),
    findSponsorMail: db.prepare('SELECT email, ref, lang, friend_mailed_at FROM preregistrations WHERE ref = ?'),
    setMailed: db.prepare('UPDATE preregistrations SET mailed_at = ?, mail_count = mail_count + 1 WHERE email = ?'),
    setFriendMailed: db.prepare('UPDATE preregistrations SET friend_mailed_at = ? WHERE email = ?'),
    setPreregLang: db.prepare('UPDATE preregistrations SET lang = ? WHERE email = ? AND lang IS NULL'),
    deletePreregByToken: db.prepare('DELETE FROM preregistrations WHERE confirm_token = ?'),
    findPreregByRef: db.prepare('SELECT email, ref, ip_hash, consent_at FROM preregistrations WHERE ref = ?'),
    insertPrereg: db.prepare(`INSERT INTO preregistrations (email, consent_version, consent_at, ref, referrer, confirm_token, ip_hash, utm_source,
      s_sid, s_channel, s_source, s_medium, s_campaign, s_content, s_term, s_referrer, s_device, s_country, s_first_ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(email) DO NOTHING`),
    setPreregRef: db.prepare('UPDATE preregistrations SET ref = ?, confirm_token = COALESCE(confirm_token, ?) WHERE email = ? AND ref IS NULL'),
    confirmPrereg: db.prepare('UPDATE preregistrations SET confirmed_at = ? WHERE confirm_token = ? AND confirmed_at IS NULL'),
    countReferrals: db.prepare('SELECT COUNT(*) AS n FROM preregistrations WHERE referrer = ? AND confirmed_at IS NOT NULL'),
    topReferrers: db.prepare(`SELECT p.email, p.ref, COUNT(f.email) AS n FROM preregistrations p JOIN preregistrations f ON f.referrer = p.ref AND f.confirmed_at IS NOT NULL
      GROUP BY p.ref ORDER BY n DESC, MIN(f.confirmed_at) ASC LIMIT 10`),
    // v9.1.3 (doc4 lot 7) : meilleur score par perso (on ne garde que le plus haut).
    upsertScore: db.prepare(`INSERT INTO world_scores (account_id, unit, damage, stars, level, at) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(account_id, unit) DO UPDATE SET damage = excluded.damage, stars = excluded.stars, level = excluded.level, at = excluded.at
      WHERE excluded.damage > world_scores.damage`),
  };

  // Plateforme et version annoncées par le jeu (en-têtes), filtrées : jamais de texte libre en base.
  function clientInfo(req, body = {}) {
    const platform = String(req.headers['x-platform'] ?? body.platform ?? '').toLowerCase();
    const version = String(req.headers['x-game-version'] ?? body.gameVersion ?? '');
    return { platform: PLATFORMS.has(platform) ? platform : null, version: VERSION_RE.test(version) ? version : null };
  }

  function authenticate(req) {
    const token = bearer(req);
    if (!token) throw new HttpError(401, 'Connexion requise');
    const row = q.findSession.get(hashToken(token), now());
    if (!row) throw new HttpError(401, 'Session expirée');
    q.touchAccount.run(now(), row.id);
    // Session glissante (v9.1.1) : un compte invité n'a pas de mot de passe, sa session ne doit pas expirer
    // tant que le joueur revient au moins une fois tous les 30 jours.
    q.extendSession.run(now() + LIMITS.sessionMs, hashToken(token));
    const info = clientInfo(req);
    if (info.platform || info.version) q.setClient.run(info.platform, info.version, row.id);
    return row;
  }

  // Nom libre « joueur » + 6 chiffres (quelques essais en cas de collision).
  function freeGuestName() {
    for (let i = 0; i < 20; i += 1) {
      const name = `joueur${String(randomBytes(4).readUInt32BE(0) % 1e6).padStart(6, '0')}`;
      if (!q.findAccount.get(name)) return name;
    }
    throw new HttpError(503, 'Réessayez dans un instant');
  }

  const accountBody = (a) => ({ pseudo: a.pseudo, guest: a.guest === 1, listed: a.listed !== 0 });

  function issueSession(accountId) {
    const token = randomBytes(32).toString('base64url');
    q.insertSession.run(hashToken(token), accountId, now() + LIMITS.sessionMs);
    return token;
  }

  function issueAdminToken(admin) {
    const token = randomBytes(32).toString('base64url');
    adminSessions.set(hashToken(token), { username: admin.username, mustChange: admin.must_change === 1, expires: now() + LIMITS.adminSessionMs });
    return token;
  }

  // Tant que le mot de passe est temporaire, seule la route de changement de mot de passe répond.
  let metrics = { reports: 0, byVersion: {}, byWorld: {} }; // v9.6.5 (10.11)
  function requireAdmin(req, { allowChange = false } = {}) {
    const token = bearer(req);
    const session = token ? adminSessions.get(hashToken(token)) : undefined;
    if (!session || session.expires < now()) throw new HttpError(401, 'Accès administrateur requis');
    if (session.mustChange && !allowChange) throw new HttpError(403, 'Changez votre mot de passe temporaire avant de continuer');
    return session;
  }

  function rateLimit(limiter, key) {
    if (!limiter(key)) throw new HttpError(429, 'Trop de tentatives, réessayez plus tard');
  }

  // ---- Compte unique du studio (Kalyos, fournisseur d'identité appelé de serveur à serveur) ----
  // null sans KALYOS_IDENTITY_URL et KALYOS_IDENTITY_SECRET : toutes les routes gardent leur comportement local.
  const kalyos = createKalyosIdentity({ url: kalyosIdentityUrl, secret: kalyosIdentitySecret, timeoutMs: kalyosTimeoutMs });
  const KALYOS_DOWN = 'Service de comptes indisponible, réessayez dans un instant';
  // Secret des routes internes : comparé à temps constant (empreintes SHA-256 de même longueur).
  const internalSecretHash = kalyosIdentitySecret ? createHash('sha256').update(String(kalyosIdentitySecret)).digest() : null;
  const kalyosIdOf = (v) => ((typeof v === 'string' && v.length > 0 && v.length <= 128) || (Number.isSafeInteger(v) && v >= 0) ? String(v) : null);
  const errCode = (body) => (body?.error ? ` ${String(body.error).slice(0, 40)}` : '');

  function checkInternalSecret(req) {
    if (!internalSecretHash) throw new HttpError(503, 'not_configured');
    const given = bearer(req);
    const ok = timingSafeEqual(createHash('sha256').update(given).digest(), internalSecretHash);
    if (!given || !ok) throw new HttpError(401, 'unauthorized');
  }

  // Kalyos « register » (inscription, ou invité qui devient compte joueur) : renvoie l'identifiant du joueur Kalyos,
  // ou lève l'erreur à renvoyer au jeu. Le mot de passe n'apparaît dans aucun journal.
  async function kalyosRegister(pseudo, password, accountId, what) {
    let r;
    try {
      r = await kalyos.register(pseudo, password, accountId);
    } catch (error) {
      if (!(error instanceof KalyosUnavailable)) throw error;
      log(`${what} : Kalyos indisponible (${error.message}), compte ${accountId} non lié`);
      throw new HttpError(503, KALYOS_DOWN);
    }
    const playerId = r.status === 201 ? kalyosIdOf(r.body.playerId) : null;
    if (playerId) return playerId;
    if (r.status === 409 && r.body.error === 'username_taken') throw new HttpError(409, 'Ce nom est déjà pris');
    if (r.status === 400) throw new HttpError(400, typeof r.body.message === 'string' && r.body.message ? r.body.message.slice(0, 200) : "Nom d'utilisateur ou mot de passe refusé");
    if (r.status === 429) throw new HttpError(429, 'Trop de tentatives, réessayez plus tard');
    log(`${what} : réponse inattendue de Kalyos (HTTP ${r.status}${errCode(r.body)}), compte ${accountId} non lié`);
    throw new HttpError(503, KALYOS_DOWN);
  }

  // Kalyos « link » / « unlink » : true si Kalyos a confirmé ; un échec est journalisé, jamais renvoyé au joueur.
  async function kalyosLink(playerId, accountId, what) {
    try {
      let r = await kalyos.link(playerId, accountId);
      // Lien périmé : Kalyos rattache encore ce joueur à un compte du jeu qui n'existe plus ici (supprimé côté jeu sans que
      // Kalyos ait été prévenu). Aucun compte local ne porte ce joueur : on retire l'ancien lien, puis on relie.
      if (r.status === 409 && !db.prepare('SELECT 1 FROM accounts WHERE kalyos_player_id = ? AND id <> ?').get(playerId, accountId)) {
        const u = await kalyos.unlink(playerId);
        if (u.status === 204 || u.status === 200) {
          log(`${what} : ancien lien Kalyos périmé retiré pour le compte ${accountId}`);
          r = await kalyos.link(playerId, accountId);
        }
      }
      if (r.status === 204 || r.status === 200) return true;
      log(`${what} : lien Kalyos refusé pour le compte ${accountId} (HTTP ${r.status}${errCode(r.body)})`);
    } catch (error) {
      if (!(error instanceof KalyosUnavailable)) throw error;
      log(`${what} : lien Kalyos impossible pour le compte ${accountId} (${error.message})`);
    }
    return false;
  }
  async function kalyosUnlink(playerId, accountId, what) {
    try {
      const r = await kalyos.unlink(playerId);
      if (r.status === 204 || r.status === 200) return true;
      log(`${what} : unlink Kalyos refusé pour l'ancien compte ${accountId} (HTTP ${r.status}${errCode(r.body)})`);
    } catch (error) {
      if (!(error instanceof KalyosUnavailable)) throw error;
      log(`${what} : unlink Kalyos impossible pour l'ancien compte ${accountId} (${error.message})`);
    }
    return false;
  }

  // Vérification locale (comportement historique) : scrypt du dernier mot de passe connu.
  async function localLogin(pseudo, password) {
    const account = q.findAccount.get(pseudo);
    return account && (await verifyPassword(password, account.password_hash)) ? account : null;
  }

  // Connexion déléguée à Kalyos : « login » = nom d'utilisateur OU e-mail. Renvoie le compte local, ou null (401).
  async function kalyosLogin(login, password) {
    let r;
    try {
      r = await kalyos.verify(login, password);
    } catch (error) {
      if (!(error instanceof KalyosUnavailable)) throw error;
      log(`connexion : Kalyos indisponible (${error.message}), vérification locale`);
      return localLogin(login, password);
    }
    if (r.status === 200) {
      const playerId = kalyosIdOf(r.body.playerId);
      if (playerId && typeof r.body.username === 'string') return accountForKalyosPlayer(playerId, r.body.username, password);
      log('connexion : réponse de Kalyos incomplète, vérification locale');
      return localLogin(login, password);
    }
    if (r.status === 401) {
      // Compte joueur que Kalyos ne connaît pas encore (import pas encore lancé, ou nom déjà pris sur Kalyos par un
      // autre joueur : « skipped ») : il garde sa connexion avec son mot de passe local, comme avant.
      const local = q.findAccount.get(login);
      if (local && local.guest === 0 && local.kalyos_player_id == null && (await verifyPassword(password, local.password_hash))) {
        log(`connexion : compte ${local.id} non lié à Kalyos, vérification locale`);
        return local;
      }
      return null;
    }
    if (r.status === 429) {
      const retryAfter = Number(r.body.retryAfter);
      throw new HttpError(429, 'Trop de tentatives, réessayez plus tard', Number.isFinite(retryAfter) && retryAfter > 0 ? { retryAfter } : {});
    }
    log(`connexion : réponse inattendue de Kalyos (HTTP ${r.status}${errCode(r.body)}), vérification locale`);
    return localLogin(login, password);
  }

  // Joueur Kalyos authentifié -> compte local : par kalyos_player_id, sinon compte joueur non lié du même nom (et du
  // même mot de passe : un homonyme ne récupère jamais la partie d'un autre), sinon nouveau compte local au nom Kalyos.
  // Le hash scrypt local est remis à jour (secours si Kalyos devient injoignable).
  async function accountForKalyosPlayer(playerId, username, password) {
    let account = q.findAccountByKalyos.get(playerId);
    if (!account) {
      const same = q.findAccount.get(username);
      if (same) {
        if (same.guest !== 0 || same.kalyos_player_id != null || !(await verifyPassword(password, same.password_hash))) {
          log(`connexion : le nom du joueur Kalyos est déjà celui du compte local ${same.id}, non lié`);
          throw new HttpError(409, 'Ce nom est déjà utilisé par un autre compte du jeu : contactez le support');
        }
        if (await kalyosLink(playerId, same.id, 'connexion')) {
          q.setKalyos.run(playerId, same.id);
          log(`connexion : compte ${same.id} lié à Kalyos`);
        }
        account = same;
      } else {
        if (pseudoError(username)) {
          log('connexion : nom du joueur Kalyos refusé par les règles du jeu');
          throw new HttpError(503, KALYOS_DOWN);
        }
        const id = Number(q.insertAccount.run(username, await hashPassword(password), now(), now(), now()).lastInsertRowid);
        if (!(await kalyosLink(playerId, id, 'connexion'))) {
          deleteAccountCascade(db, id);
          throw new HttpError(503, KALYOS_DOWN);
        }
        q.setKalyos.run(playerId, id);
        log(`connexion : compte ${id} créé pour un joueur Kalyos`);
        return q.findAccountById.get(id);
      }
    }
    // Nom changé sur Kalyos : repris ici s'il est libre.
    if (account.pseudo !== username && !pseudoError(username)) {
      const other = q.findAccount.get(username);
      if (!other || other.id === account.id) {
        q.renameAccount.run(username, account.id);
        account = { ...account, pseudo: username };
      }
    }
    q.setPassword.run(await hashPassword(password), account.id);
    return account;
  }

  // Mot de passe d'un compte joueur (changement de nom, suppression) : hash local, sinon Kalyos (mot de passe changé
  // sur Kalyos depuis la dernière connexion au jeu), qui doit désigner le même joueur.
  async function passwordMatches(full, password) {
    if (typeof password !== 'string' || !full) return false;
    if (await verifyPassword(password, full.password_hash)) return true;
    if (!kalyos || full.kalyos_player_id == null) return false;
    try {
      const r = await kalyos.verify(full.pseudo, password);
      if (r.status === 200 && kalyosIdOf(r.body.playerId) === full.kalyos_player_id) {
        q.setPassword.run(await hashPassword(password), full.id);
        return true;
      }
    } catch (error) {
      if (!(error instanceof KalyosUnavailable)) throw error;
      log(`mot de passe : Kalyos indisponible (${error.message}), vérification locale seulement`);
    }
    return false;
  }

  // Liste de joueurs : tri et recherche, pour le panneau admin.
  const SORTS = {
    recent: 'COALESCE(a.last_seen_at, a.created_at) DESC',
    created: 'a.created_at DESC',
    level: 's.level DESC, s.max_stage DESC',
    stage: 's.max_stage DESC, s.level DESC',
    gold: 's.gold DESC',
  };

  const playerRow = (r) => ({
    id: r.id,
    pseudo: r.pseudo,
    guest: r.guest === 1,
    platform: r.platform ?? null,
    gameVersion: r.game_version ?? null,
    claimedAt: r.claimed_at ?? null,
    createdAt: r.created_at,
    lastSeenAt: r.last_seen_at,
    hasSave: r.version !== null,
    saveUpdatedAt: r.updated_at ?? null,
    level: r.level ?? 0,
    maxStage: r.max_stage ?? 0,
    stageLabel: stageLabel(r.max_stage ?? 0),
    gold: r.gold ?? 0,
    gems: r.gems ?? 0,
    kills: r.kills ?? 0,
    bossesDefeated: r.bosses_defeated ?? 0,
  });

  const routes = [
    { method: 'POST', path: /^\/api\/register$/, handler: async ({ req }) => {
      rateLimit(authLimit, `register:${netOf(req)}`);
      const { pseudo, password } = await readJson(req);
      const bad = pseudoError(pseudo) ?? passwordError(password);
      if (bad) throw new HttpError(400, bad);
      if (q.findAccount.get(pseudo)) throw new HttpError(409, 'Ce nom est déjà pris');
      const info = q.insertAccount.run(pseudo, await hashPassword(password), now(), now(), now());
      const id = Number(info.lastInsertRowid);
      if (kalyos) {
        // Compte Kalyos d'abord (l'identifiant local sert d'externalId) ; tout refus annule le compte local.
        try {
          q.setKalyos.run(await kalyosRegister(pseudo, password, id, 'inscription'), id);
        } catch (error) {
          deleteAccountCascade(db, id);
          throw error;
        }
      }
      return { status: 201, body: { token: issueSession(id), pseudo, guest: false } };
    } },

    // Compte invité automatique (v9.1.1) : créé au premier lancement, sans mot de passe (connexion impossible
    // ailleurs). La progression est sauvegardée sur le serveur dès le début ; le joueur le transforme ensuite
    // en compte joueur (nom + mot de passe) pour la retrouver sur un autre appareil ou changer de nom.
    { method: 'POST', path: /^\/api\/guest$/, handler: async ({ req }) => {
      rateLimit(guestLimit, `guest:${netOf(req)}`);
      const body = await readJson(req);
      const info = clientInfo(req, body);
      const pseudo = freeGuestName();
      const row = q.insertGuest.run(pseudo, now(), now(), info.platform, info.version);
      const id = Number(row.lastInsertRowid);
      q.ping.run(id, dayOf(now()));
      return { status: 201, body: { token: issueSession(id), pseudo, guest: true } };
    } },

    { method: 'GET', path: /^\/api\/account$/, handler: ({ req }) => ({ body: accountBody(authenticate(req)) }) },

    // Compte invité -> compte joueur : choisit son nom d'utilisateur et un mot de passe. La progression suit.
    { method: 'POST', path: /^\/api\/account\/claim$/, handler: async ({ req }) => {
      rateLimit(authLimit, `claim:${netOf(req)}`);
      const account = authenticate(req);
      if (account.guest !== 1) throw new HttpError(409, 'Ce compte a déjà un nom et un mot de passe');
      const { pseudo, password } = await readJson(req);
      const bad = pseudoError(pseudo) ?? passwordError(password);
      if (bad) throw new HttpError(400, bad);
      const taken = q.findAccount.get(pseudo);
      if (taken && taken.id !== account.id) throw new HttpError(409, 'Ce nom est déjà pris');
      const hash = await hashPassword(password);
      if (kalyos) {
        const playerId = await kalyosRegister(pseudo, password, account.id, 'compte joueur');
        let changed = 0;
        try {
          changed = Number(q.claimAccount.run(pseudo, hash, now(), account.id).changes);
          if (changed) q.setKalyos.run(playerId, account.id);
        } catch (error) {
          await kalyosUnlink(playerId, account.id, 'compte joueur');
          throw error;
        }
        if (!changed) {
          await kalyosUnlink(playerId, account.id, 'compte joueur');
          throw new HttpError(409, 'Ce compte a déjà un nom et un mot de passe');
        }
        return { body: { pseudo, guest: false } };
      }
      q.claimAccount.run(pseudo, hash, now(), account.id);
      return { body: { pseudo, guest: false } };
    } },

    // Changer de nom (compte joueur seulement) : mot de passe demandé.
    { method: 'PUT', path: /^\/api\/account\/pseudo$/, handler: async ({ req }) => {
      rateLimit(authLimit, `rename:${netOf(req)}`);
      const account = authenticate(req);
      if (account.guest === 1) throw new HttpError(403, "Créez d'abord votre compte joueur (nom d'utilisateur et mot de passe)");
      const { pseudo, password } = await readJson(req);
      const bad = pseudoError(pseudo);
      if (bad) throw new HttpError(400, bad);
      const full = q.findAccountById.get(account.id);
      if (!(await passwordMatches(full, password))) {
        throw new HttpError(401, 'Mot de passe incorrect');
      }
      const taken = q.findAccount.get(pseudo);
      if (taken && taken.id !== account.id) throw new HttpError(409, 'Ce nom est déjà pris');
      if (kalyos && full.kalyos_player_id != null) {
        // Nom unique pour tous les jeux du studio : Kalyos d'abord, puis le compte local.
        let r;
        try {
          r = await kalyos.rename(full.kalyos_player_id, pseudo);
        } catch (error) {
          if (!(error instanceof KalyosUnavailable)) throw error;
          log(`changement de nom : Kalyos indisponible (${error.message})`);
          throw new HttpError(503, KALYOS_DOWN);
        }
        if (r.status === 409) throw new HttpError(409, 'Ce nom est déjà pris');
        if (r.status === 400) throw new HttpError(400, typeof r.body.message === 'string' && r.body.message ? r.body.message.slice(0, 200) : pseudoError('') );
        if (r.status !== 200) {
          log(`changement de nom : réponse inattendue de Kalyos (HTTP ${r.status}${errCode(r.body)})`);
          throw new HttpError(503, KALYOS_DOWN);
        }
      }
      q.renameAccount.run(pseudo, account.id);
      return { body: { pseudo, guest: false } };
    } },

    { method: 'POST', path: /^\/api\/login$/, handler: async ({ req }) => {
      const key = `login:${netOf(req)}`;
      if (failures.blocked(key)) throw new HttpError(429, 'Trop de tentatives, réessayez plus tard');
      const { pseudo, password } = await readJson(req);
      // Avec Kalyos, « pseudo » accepte aussi l'e-mail du compte Kalyos.
      let account = null;
      if (typeof pseudo === 'string' && typeof password === 'string') {
        account = kalyos ? await kalyosLogin(pseudo, password) : await localLogin(pseudo, password);
      }
      if (!account) {
        failures.fail(key);
        throw new HttpError(401, "Nom d'utilisateur ou mot de passe incorrect");
      }
      failures.clear(key);
      q.touchAccount.run(now(), account.id);
      return { body: { token: issueSession(account.id), pseudo: account.pseudo, guest: false } };
    } },

    { method: 'POST', path: /^\/api\/logout$/, handler: ({ req }) => {
      const token = bearer(req);
      if (token) q.deleteSession.run(hashToken(token));
      return { status: 204 };
    } },

    { method: 'GET', path: /^\/api\/save$/, handler: ({ req }) => {
      const account = authenticate(req);
      q.ping.run(account.id, dayOf(now()));
      const row = q.findSave.get(account.id);
      if (!row) return { body: { data: null, version: 0 } };
      return { body: { data: row.data, version: row.version, updatedAt: row.updated_at } };
    } },

    // Corps : { version, data } ; data = chaîne JSON de la partie. 409 si la version serveur a changé.
    { method: 'PUT', path: /^\/api\/save$/, handler: async ({ req }) => {
      const account = authenticate(req);
      const body = await readJson(req, LIMITS.saveBody);
      const info = clientInfo(req, body);
      if (info.platform || info.version) q.setClient.run(info.platform, info.version, account.id);
      const { version, data } = body;
      if (typeof data !== 'string' || data.length === 0) throw new HttpError(400, 'Sauvegarde manquante');
      let parsed;
      try {
        parsed = JSON.parse(data);
      } catch {
        throw new HttpError(400, 'Sauvegarde invalide');
      }
      if (!parsed || typeof parsed !== 'object') throw new HttpError(400, 'Sauvegarde invalide');
      const current = q.findSave.get(account.id);
      const currentVersion = current?.version ?? 0;
      if (version !== currentVersion) {
        throw new HttpError(409, 'Sauvegarde plus récente sur le serveur', { version: currentVersion });
      }
      const next = currentVersion + 1;
      const s = summarizeSave(parsed);
      const reason = checkSave(parsed, s, current);
      if (reason) {
        log(`sauvegarde refusée pour le compte ${account.id} : ${reason}`);
        throw new HttpError(422, reason);
      }
      // v10.48 (lot 5) : économie serveur active → gemmes, tickets et pitié de la sauvegarde alignés sur le portefeuille
      // (gains de jeu acceptés dans la limite de la réserve). La sauvegarde rangée est la sauvegarde corrigée.
      let stored = data, eco = null;
      if (economy.enabled && account.guest !== 1) {
        eco = economy.reconcileSave(account.id, parsed);
        if (eco.corrected) { stored = JSON.stringify(eco.parsed); s.gems = eco.parsed.gems; }
      }
      q.upsertSave.run(account.id, stored, next, now(), s.level, s.maxStage, s.gold, s.gems, s.kills, s.bossesDefeated, s.playSeconds, s.rebirths, s.towerBest, s.goldEarned, s.bestRebirth, s.bestTranscend, s.firstZone);
      for (const sc of extractScores(parsed, now())) q.upsertScore.run(account.id, sc.unit, sc.damage, sc.stars, sc.level, sc.at);
      return { body: { version: next, ...(eco ? { wallet: eco.wallet, corrected: eco.corrected } : {}) } };
    } },

    // ---- v10.48 (lot 5) : économie serveur et achats ----------------------------------------------------------------
    // État : le client sait si les invocations passent par le serveur et quels moyens de paiement sont branchés.
    { method: 'GET', path: /^\/api\/economy$/, handler: ({ req }) => {
      const account = authenticate(req);
      const online = economy.enabled && account.guest !== 1;
      return { body: { authority: online, wallet: online ? economy.wallet(account.id) : null, payments: { google: google.configured, stripe: stripe.configured } } };
    } },
    { method: 'POST', path: /^\/api\/summon$/, handler: async ({ req }) => {
      const account = authenticate(req);
      if (account.guest === 1) throw new HttpError(403, 'Invocation en ligne réservée aux comptes', { code: 'guest' });
      const { pool, count, currency, wishlist } = await readJson(req);
      return { body: ecoGuard(() => economy.summon(account.id, { pool, count: Number(count), currency, wishlist: Array.isArray(wishlist) ? wishlist.slice(0, 10) : [] })) };
    } },
    // Android : reçu Google Play { productId, purchaseToken } vérifié ici, puis crédit idempotent.
    { method: 'POST', path: /^\/api\/store\/verify$/, handler: async ({ req }) => {
      const account = authenticate(req);
      if (account.guest === 1) throw new HttpError(403, 'Achat réservé aux comptes', { code: 'guest' });
      const { platform, productId, purchaseToken } = await readJson(req);
      if (platform !== 'google') throw new HttpError(400, 'Plateforme inconnue', { code: 'platform' });
      if (!offerById(productId)) throw new HttpError(400, 'Produit inconnu', { code: 'product' });
      let r;
      try { r = await google.verify({ productId, purchaseToken }); } catch (e) { if (e instanceof PaymentError) throw new HttpError(e.status, e.message, { code: e.code }); throw e; }
      return { body: ecoGuard(() => economy.creditPurchase(account.id, { ...r, platform: 'google' })) };
    } },
    // PC : session Stripe Checkout (prix du catalogue) ; le crédit arrive par le webhook.
    { method: 'POST', path: /^\/api\/store\/checkout$/, handler: async ({ req }) => {
      const account = authenticate(req);
      if (account.guest === 1) throw new HttpError(403, 'Achat réservé aux comptes', { code: 'guest' });
      const { productId } = await readJson(req);
      const offer = offerById(productId);
      if (!offer || !(offer.price > 0)) throw new HttpError(400, 'Produit inconnu', { code: 'product' });
      try {
        return { body: await stripe.checkout({ accountId: account.id, offer, successUrl: `${publicBaseUrl}/jeu/?achat=ok`, cancelUrl: `${publicBaseUrl}/jeu/?achat=annule` }) };
      } catch (e) { if (e instanceof PaymentError) throw new HttpError(e.status, e.message, { code: e.code }); throw e; }
    } },
    { method: 'GET', path: /^\/api\/store\/purchases$/, handler: ({ req }) => {
      const account = authenticate(req);
      return { body: { purchases: economy.purchases(account.id), wallet: economy.enabled && account.guest !== 1 ? economy.wallet(account.id) : null } };
    } },
    // Google Play : notifications temps réel (Pub/Sub, URL de poussée avec ?token=GOOGLE_PLAY_RTDN_TOKEN).
    { method: 'POST', path: /^\/api\/store\/notify\/google$/, handler: async ({ req, url }) => {
      const tok = url.searchParams.get('token') ?? '';
      if (!googleNotifyToken || tok.length !== googleNotifyToken.length || !timingSafeEqual(Buffer.from(tok), Buffer.from(googleNotifyToken))) throw new HttpError(403, 'Refusé');
      const v = google.voided(await readJson(req));
      if (v) { const r = economy.refund(v.transactionId, 'Google Play : achat annulé'); log(`achat annulé (Google) : ${r.ok ? 'repris' : r.reason}`); }
      return { status: 204 };
    } },
    // Stripe : webhook signé (corps brut).
    { method: 'POST', path: /^\/api\/store\/notify\/stripe$/, handler: async ({ req }) => {
      const raw = await readBody(req, 256 * 1024);
      let ev;
      try { ev = stripe.event(raw, req.headers['stripe-signature']); } catch (e) { if (e instanceof PaymentError) throw new HttpError(e.status, e.message); throw e; }
      if (ev.type === 'paid' && ev.accountId && offerById(ev.productId)) ecoGuard(() => economy.creditPurchase(ev.accountId, { transactionId: ev.transactionId, productId: ev.productId, platform: 'stripe' }));
      if (ev.type === 'refund') { const r = economy.refund(ev.transactionId, 'Stripe : remboursé'); log(`achat remboursé (Stripe) : ${r.ok ? 'repris' : r.reason}`); }
      return { body: { received: true } };
    } },

    // Suppression du compte et de toutes ses données (RGPD). Mot de passe requis.
    { method: 'DELETE', path: /^\/api\/account$/, handler: async ({ req }) => {
      const account = authenticate(req);
      const { password } = await readJson(req);
      const full = q.findAccountById.get(account.id);
      if (full?.guest !== 1 && !(await passwordMatches(full, password))) {
        throw new HttpError(401, 'Mot de passe incorrect');
      }
      deleteAccountCascade(db, account.id);
      // Le compte Kalyos reste (il se supprime depuis Kalyos) : seul le lien avec ce jeu est retiré.
      if (kalyos && full?.kalyos_player_id != null) await kalyosUnlink(full.kalyos_player_id, account.id, 'suppression du compte');
      return { status: 204 };
    } },

    // Kalyos -> jeu : le joueur a supprimé son compte Kalyos ; on efface le(s) compte(s) lié(s) et tout ce qui s'y
    // rattache. Machine à machine (bloquée par Caddy côté Internet) : secret partagé, pas de contrôle d'origine.
    { method: 'POST', path: /^\/api\/internal\/kalyos\/player-deleted$/, handler: async ({ req }) => {
      checkInternalSecret(req);
      const { playerId } = await readJson(req);
      const id = kalyosIdOf(playerId);
      if (!id) throw new HttpError(400, 'invalid');
      let deleted = 0;
      for (const row of q.findAccountsByKalyos.all(id)) deleted += deleteAccountCascade(db, row.id);
      log(`Kalyos : joueur supprimé, ${deleted} compte(s) effacé(s)`);
      return { body: { deleted } };
    } },

    { method: 'POST', path: /^\/api\/preregister$/, handler: async ({ req }) => {
      rateLimit(preregLimit, `prereg:${netOf(req)}`);
      const { email, consent, ref, utm, sid, lang: lang0 } = await readJson(req);
      const lang = lang0 === 'en' ? 'en' : 'fr';
      if (typeof email !== 'string' || email.length > 254 || !EMAIL_RE.test(email.trim())) {
        throw new HttpError(400, 'Adresse email invalide');
      }
      if (MASKED_EMAIL_RE.test(email)) throw new HttpError(400, 'Adresse email masquée : écris ton adresse complète');
      if (consent !== true) throw new HttpError(400, 'Le consentement est requis');
      // v10.8 (site) : code de parrainage court, lien de confirmation, parrain (jamais soi-même : même email ou même IP dans l'heure).
      const mail = email.trim().toLowerCase();
      const ipHash = hashToken(`prereg:${netOf(req)}`);
      const sponsor = typeof ref === 'string' && REF_RE.test(ref.toUpperCase()) ? q.findPreregByRef.get(ref.toUpperCase()) : undefined;
      const referrer = sponsor && sponsor.email !== mail && !(sponsor.ip_hash === ipHash && now() - sponsor.consent_at < 3600_000) ? sponsor.ref : null;
      const source = typeof utm === 'string' && /^[\w.-]{1,40}$/.test(utm) ? utm : null;
      const token = randomBytes(24).toString('base64url');
      const existing = q.findPrereg.get(mail);
      // Mesure d'audience : provenance (canal, utm, referrer, appareil) copiée côté serveur depuis la session du visiteur.
      const at = siteStats.attribute({ sid, utm: source });
      if (!existing) {
        for (let i = 0; i < 8; i++) {
          try { q.insertPrereg.run(mail, CONSENT_VERSION, now(), newRefCode(), referrer, token, ipHash, source, at.sid, at.channel, at.source, at.medium, at.campaign, at.content, at.term, at.referrer, at.device, at.country, at.firstTs); break; } catch (e) { if (i === 7) throw e; }
        }
      } else if (!existing.ref) {
        for (let i = 0; i < 8; i++) { try { q.setPreregRef.run(newRefCode(), token, mail); break; } catch (e) { if (i === 7) throw e; } }
      }
      siteStats.markPrereg(at.sid, { duplicate: !!existing });
      q.setPreregLang.run(lang, mail);
      const row = q.findPrereg.get(mail);
      // Email de confirmation (avec le lien de parrainage) : pas si l'adresse est déjà confirmée, et de plus en plus espacé
      // (une heure, un jour, puis une semaine) : personne ne peut s'en servir pour harceler une adresse.
      // Un envoi raté ne fait jamais échouer l'inscription.
      const wait = MAIL_LIMITS.perAddressMs[Math.min(Math.max(row.mail_count - 1, 0), MAIL_LIMITS.perAddressMs.length - 1)];
      if (mailer && !row.confirmed_at && row.confirm_token && !(row.mailed_at && now() - row.mailed_at < wait)) {
        q.setMailed.run(now(), mail);
        const m = confirmationEmail({ lang: row.lang ?? lang, baseUrl: mailer.baseUrl, token: row.confirm_token, ref: row.ref, count: q.countReferrals.get(row.ref).n });
        await mailer.send({ to: mail, ...m });
      }
      return { status: 202, body: { ok: true, ref: row.ref } };
    } },

    // Mesure d'audience du site (stats.js) : envoi groupé, sans cookie. Voir server/sitestats.mjs et confidentialite.html.
    { method: 'POST', path: /^\/api\/site\/track$/, handler: async ({ req }) => {
      let body;
      try { body = await readJson(req, SITE_LIMITS.body); } catch (e) { throw e instanceof HttpError && e.status === 413 ? e : new HttpError(400, 'Requête invalide'); }
      const out = siteStats.ingest({ ip: clientIp(req, trustProxy), ua: String(req.headers['user-agent'] ?? ''), headers: req.headers }, body);
      if (out.status === 429) throw new HttpError(429, 'Trop de requêtes');
      if (out.status !== 204) throw new HttpError(out.status, 'Requête invalide');
      return { status: 204 };
    } },

    // Désinscription par le lien de l'email (jeton de confirmation) : l'adresse et ses données sont supprimées. Seul moyen
    // public : l'adresse seule ne prouve rien (n'importe qui pourrait désinscrire quelqu'un d'autre).
    { method: 'POST', path: /^\/api\/preregister\/unsubscribe$/, handler: async ({ req }) => {
      rateLimit(preregLimit, `prereg:${netOf(req)}`);
      const { token } = await readJson(req);
      const done = typeof token === 'string' && token.length >= 16 && q.deletePreregByToken.run(token).changes > 0;
      return { status: 202, body: { ok: done } };
    } },

    // Compteur public (agrégé) pour la barre de progression de la page d'accueil.
    // v10.8 (site) : confirmation de l'email (lien de l'email de confirmation) ; le parrain gagne +1 à ce moment-là.
    { method: 'GET', path: /^\/api\/preregister\/confirm$/, handler: ({ url }) => {
      const token = url.searchParams.get('token') ?? '';
      const done = token.length >= 16 && q.confirmPrereg.run(now(), token).changes > 0;
      // Le parrain est prévenu (au plus un email par jour et par parrain).
      if (done && mailer) {
        const me = q.findPreregByToken.get(token);
        const sp = me?.referrer ? q.findSponsorMail.get(me.referrer) : null;
        if (sp && !(sp.friend_mailed_at && now() - sp.friend_mailed_at < 24 * 3600_000)) {
          q.setFriendMailed.run(now(), sp.email);
          mailer.send({ to: sp.email, ...friendJoinedEmail({ lang: sp.lang ?? 'fr', baseUrl: mailer.baseUrl, ref: sp.ref, count: q.countReferrals.get(sp.ref).n }) });
        }
      }
      return { body: { ok: done } };
    } },
    // v10.8 (site) : nombre de filleuls confirmés d'un code de parrainage.
    { method: 'GET', path: /^\/api\/preregister\/ref\/([A-Za-z0-9]{4,8})$/, handler: ({ params }) => {
      const code = String(params[0]).toUpperCase();
      if (!REF_RE.test(code)) throw new HttpError(404, 'Code inconnu');
      return { body: { count: q.countReferrals.get(code).n } };
    } },
    // Mesure d'audience du site (onglet « Site » de l'admin).
    { method: 'GET', path: /^\/api\/admin\/site-stats$/, handler: ({ req, url }) => {
      requireAdmin(req);
      return { body: siteStats.report(Object.fromEntries(url.searchParams)) };
    } },
    { method: 'GET', path: /^\/api\/admin\/site-stats\/live$/, handler: ({ req }) => {
      requireAdmin(req);
      return { body: siteStats.live() };
    } },
    { method: 'GET', path: /^\/api\/admin\/site-stats\/csv$/, handler: ({ req, url }) => {
      requireAdmin(req);
      const out = siteStats.csv(Object.fromEntries(url.searchParams));
      if (!out) throw new HttpError(400, 'Tableau inconnu');
      return { raw: out.text, type: 'text/csv; charset=utf-8', headers: { 'Content-Disposition': `attachment; filename="ascendrya-site-${out.name}.csv"` } };
    } },
    { method: 'GET', path: /^\/api\/admin\/site-campaigns$/, handler: ({ req }) => {
      requireAdmin(req);
      return { body: { presets: siteStats.campaigns.presets, campaigns: siteStats.campaigns.list(), baseUrl: mailer?.baseUrl ?? 'https://ascendrya.com' } };
    } },
    { method: 'POST', path: /^\/api\/admin\/site-campaigns$/, handler: async ({ req }) => {
      requireAdmin(req);
      const made = siteStats.campaigns.create(await readJson(req));
      if (!made) throw new HttpError(400, 'Source, support et campagne sont requis (lettres, chiffres, - _ .)');
      if (made.error) throw new HttpError(409, made.error);
      return { status: made.existed ? 200 : 201, body: made };
    } },
    { method: 'DELETE', path: /^\/api\/admin\/site-campaigns\/(\d+)$/, handler: ({ req, params }) => {
      requireAdmin(req);
      if (!siteStats.campaigns.remove(params[0])) throw new HttpError(404, 'Campagne inconnue');
      return { status: 204 };
    } },
    // v10.8 (site) : les 10 meilleurs parrains (email masqué) pour l'admin.
    { method: 'GET', path: /^\/api\/admin\/referrers$/, handler: ({ req }) => {
      requireAdmin(req);
      return { body: { referrers: q.topReferrers.all().map((r, i) => ({ rank: i + 1, who: maskEmail(r.email), ref: r.ref, count: r.n })) } };
    } },

    { method: 'GET', path: /^\/api\/preregister\/count$/, handler: () => ({ body: { count: q.countPrereg.get().n } }) },

    // v9.1.3 (doc4 lot 7) : score en ligne d'un perso (mode monde, 60 s) : dégâts, étoiles, niveau ; joueurs listés.
    { method: 'GET', path: /^\/api\/scores$/, handler: ({ url }) => {
      const unit = url.searchParams.get('unit') ?? '';
      if (!SCORE_RULES.unitRe.test(unit)) throw new HttpError(400, 'Perso inconnu');
      const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || 50, 1), 100);
      const rows = db.prepare(`SELECT a.pseudo, w.damage, w.stars, w.level, w.at FROM world_scores w JOIN accounts a ON a.id = w.account_id
        WHERE a.listed = 1 AND w.unit = ? ORDER BY w.damage DESC, w.at ASC LIMIT ?`).all(unit, limit);
      return { body: { unit, players: rows.map((r, i) => ({ rank: i + 1, pseudo: r.pseudo, damage: r.damage, stars: r.stars, level: r.level, at: r.at })) } };
    } },

    // Classement (v9.1.6) : tous les joueurs (comptes créés, listed = 1) ou soi et ses amis (scope=friends, connecté).
    // Connecté : `me` donne aussi votre propre rang, même hors des 100 premiers.
    { method: 'GET', path: /^\/api\/leaderboard$/, handler: ({ req, url }) => {
      const sort = LEADERBOARD_SORTS[url.searchParams.get('sort')] ? url.searchParams.get('sort') : 'stage';
      const scope = url.searchParams.get('scope') === 'friends' ? 'friends' : 'all';
      const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || 100, 1), 100);
      let viewer = null;
      try {
        if (req.headers.authorization || scope === 'friends') viewer = authenticate(req);
      } catch (err) {
        if (scope === 'friends') throw err; // classement public : une session expirée n'empêche pas de le voir
      }
      const where = scope === 'friends'
        ? `(a.id = :me OR a.id IN (SELECT addressee_id FROM friendships WHERE requester_id = :me AND status = 'accepted'
            UNION SELECT requester_id FROM friendships WHERE addressee_id = :me AND status = 'accepted'))`
        : 'a.listed = 1 AND a.guest = 0 AND (s.level > 1 OR s.max_stage > 1 OR s.bosses_defeated > 0)';
      // Temps pour atteindre le monde n (2..12, v9.2.0 : monde marin) : index n - 1 dans first_zone. Nombre validé, jamais de texte libre.
      const world = Math.min(12, Math.max(2, Math.floor(Number(url.searchParams.get('world')) || 2)));
      const reachSql = `json_extract(s.first_zone, '$."${world - 1}"')`;
      const filter = LEADERBOARD_FILTER[sort] ? ` AND ${LEADERBOARD_FILTER[sort].replaceAll('reach', reachSql)}` : '';
      const base = `FROM saves s JOIN accounts a ON a.id = s.account_id WHERE (${where})${filter} ORDER BY ${LEADERBOARD_SORTS[sort].replace('reach', reachSql)}`;
      const params = scope === 'friends' ? { me: viewer.id } : {};
      const rows = db.prepare(`SELECT a.id AS aid, a.pseudo, s.*, ${reachSql} AS reach ${base} LIMIT :limit`).all({ ...params, limit });
      const row = (r, rank) => ({
        rank, pseudo: r.pseudo, level: r.level, maxStage: r.max_stage, stageLabel: stageLabel(r.max_stage), bossesDefeated: r.bosses_defeated,
        value: r[LEADERBOARD_VALUE[sort]], me: viewer ? r.aid === viewer.id : false, updatedAt: r.updated_at,
      });
      let me = null;
      if (viewer && scope === 'all' && !viewer.guest && !rows.some((r) => r.aid === viewer.id)) {
        const ids = db.prepare(`SELECT a.id AS aid ${base}`).all();
        const i = ids.findIndex((r) => r.aid === viewer.id);
        if (i >= 0) me = row(db.prepare(`SELECT a.id AS aid, a.pseudo, s.*, ${reachSql} AS reach FROM saves s JOIN accounts a ON a.id = s.account_id WHERE a.id = ?`).get(viewer.id), i + 1);
      }
      return { body: { sort, scope, world: sort === 'reach' ? world : undefined, players: rows.map((r, i) => row(r, i + 1)), me } };
    } },

    // ---- Amis (v9.1.6) ---- Réservé aux comptes créés (pas aux invités joueurXXXXXX).
    { method: 'GET', path: /^\/api\/friends$/, handler: ({ req }) => {
      const me = authenticate(req);
      const friends = db.prepare(`SELECT a.pseudo, s.level, s.max_stage FROM friendships f
        JOIN accounts a ON a.id = CASE WHEN f.requester_id = :me THEN f.addressee_id ELSE f.requester_id END
        LEFT JOIN saves s ON s.account_id = a.id
        WHERE f.status = 'accepted' AND (f.requester_id = :me OR f.addressee_id = :me) ORDER BY a.pseudo`).all({ me: me.id });
      const incoming = db.prepare("SELECT a.pseudo FROM friendships f JOIN accounts a ON a.id = f.requester_id WHERE f.addressee_id = ? AND f.status = 'pending' ORDER BY f.created_at").all(me.id);
      const outgoing = db.prepare("SELECT a.pseudo FROM friendships f JOIN accounts a ON a.id = f.addressee_id WHERE f.requester_id = ? AND f.status = 'pending' ORDER BY f.created_at").all(me.id);
      return { body: {
        friends: friends.map((f) => ({ pseudo: f.pseudo, level: f.level ?? 0, stageLabel: stageLabel(f.max_stage || 1) })),
        incoming: incoming.map((r) => r.pseudo), outgoing: outgoing.map((r) => r.pseudo),
      } };
    } },
    // Demande d'ami par nom ; si l'autre vous avait déjà demandé, vous devenez amis directement.
    { method: 'POST', path: /^\/api\/friends$/, handler: async ({ req }) => {
      const me = authenticate(req);
      if (me.guest) throw new HttpError(403, 'Créez votre compte pour ajouter des amis');
      const { pseudo } = await readJson(req);
      const other = typeof pseudo === 'string' ? q.findAccount.get(pseudo.trim()) : null;
      if (!other || other.guest) throw new HttpError(404, 'Joueur introuvable');
      if (other.id === me.id) throw new HttpError(400, 'Vous ne pouvez pas vous ajouter vous-même');
      const link = db.prepare('SELECT requester_id, status FROM friendships WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)')
        .get(me.id, other.id, other.id, me.id);
      if (link?.status === 'accepted') return { body: { status: 'friends', pseudo: other.pseudo } };
      if (link && link.requester_id === me.id) return { body: { status: 'sent', pseudo: other.pseudo } };
      if (link) {
        db.prepare("UPDATE friendships SET status = 'accepted' WHERE requester_id = ? AND addressee_id = ?").run(other.id, me.id);
        return { body: { status: 'friends', pseudo: other.pseudo } };
      }
      const count = db.prepare('SELECT COUNT(*) AS n FROM friendships WHERE requester_id = ? OR addressee_id = ?').get(me.id, me.id).n;
      if (count >= MAX_FRIENDS) throw new HttpError(409, `Limite de ${MAX_FRIENDS} amis et demandes atteinte`);
      db.prepare("INSERT INTO friendships (requester_id, addressee_id, status, created_at) VALUES (?, ?, 'pending', ?)").run(me.id, other.id, now());
      return { status: 201, body: { status: 'sent', pseudo: other.pseudo } };
    } },
    { method: 'POST', path: /^\/api\/friends\/accept$/, handler: async ({ req }) => {
      const me = authenticate(req);
      const { pseudo } = await readJson(req);
      const other = typeof pseudo === 'string' ? q.findAccount.get(pseudo.trim()) : null;
      const info = other
        ? db.prepare("UPDATE friendships SET status = 'accepted' WHERE requester_id = ? AND addressee_id = ? AND status = 'pending'").run(other.id, me.id)
        : { changes: 0 };
      if (!info.changes) throw new HttpError(404, 'Demande introuvable');
      return { body: { status: 'friends', pseudo: other.pseudo } };
    } },
    // Retirer un ami, refuser une demande reçue ou annuler une demande envoyée.
    { method: 'DELETE', path: /^\/api\/friends\/([^/]+)$/, handler: ({ req, params }) => {
      const me = authenticate(req);
      const other = q.findAccount.get(decodeURIComponent(params[0]));
      if (other) {
        db.prepare('DELETE FROM friendships WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)')
          .run(me.id, other.id, other.id, me.id);
      }
      return { status: 204 };
    } },

    // Visibilité au classement (par défaut : oui). Authentifié.
    { method: 'PUT', path: /^\/api\/account\/listed$/, handler: async ({ req }) => {
      const account = authenticate(req);
      const { listed } = await readJson(req);
      if (typeof listed !== 'boolean') throw new HttpError(400, 'Valeur attendue : true ou false');
      db.prepare('UPDATE accounts SET listed = ? WHERE id = ?').run(listed ? 1 : 0, account.id);
      return { body: { listed } };
    } },

    // ---- v9.3.2 : World Boss (rapports de tentative, barre mondiale, classements) et guildes ----
    { method: 'POST', path: /^\/api\/worldboss\/report$/, handler: async ({ req }) => ({ body: guilds.report(authenticate(req), await readJson(req)) }) },
    { method: 'GET', path: /^\/api\/worldboss\/global$/, handler: () => ({ body: guilds.globalBoss() }) },
    { method: 'GET', path: /^\/api\/worldboss\/ranking$/, handler: ({ req, url }) => {
      let me = null; try { me = authenticate(req); } catch { /* classement public */ }
      const mode = url.searchParams.get('mode') === 'event' ? 'event' : 'global';
      return { body: guilds.ranking(mode, url.searchParams.get('period'), me) };
    } },
    { method: 'GET', path: /^\/api\/worldboss\/aurora$/, handler: ({ req, url }) => ({ body: guilds.auroraStanding(authenticate(req), url.searchParams.get('period')) }) }, // v10.22 : Aurorax (meilleur score, tranche, essais restants)
    { method: 'GET', path: /^\/api\/worldboss\/bracket$/, handler: ({ req, url }) => ({ body: guilds.eventBracket(authenticate(req), url.searchParams.get('period')) }) }, // v10.14.1 : tranche de la fête
    { method: 'GET', path: /^\/api\/guild$/, handler: ({ req }) => ({ body: guilds.mine(authenticate(req)) }) },
    { method: 'GET', path: /^\/api\/guilds$/, handler: ({ url }) => ({ body: { guilds: guilds.search(url.searchParams.get('q')) } }) },
    { method: 'POST', path: /^\/api\/guilds$/, handler: async ({ req }) => ({ status: 201, body: guilds.create(authenticate(req), await readJson(req)) }) },
    { method: 'POST', path: /^\/api\/guild\/(join|accept|leave|kick|role|settings)$/, handler: async ({ req, params }) => {
      const me = authenticate(req); const b = await readJson(req).catch(() => ({}));
      switch (params[0]) {
        case 'join': return { body: guilds.apply(me, b.name) };
        case 'accept': return { body: guilds.accept(me, b.pseudo) };
        case 'leave': return { body: guilds.leave(me) };
        case 'kick': return { body: guilds.kick(me, b.pseudo) };
        case 'role': return { body: guilds.setRole(me, b.pseudo, b.role) };
        default: return { body: guilds.settings(me, b) };
      }
    } },
    { method: 'GET', path: /^\/api\/health$/, handler: () => ({ body: { ok: true } }) },
    // v9.6.5 (10.11) : mesures anonymes, envoyées seulement si le joueur l'a accepté (Options). Aucun identifiant :
    // version, monde atteint, niveau, minutes de jeu. Agrégées en mémoire (compteurs bornés), lues par l'admin.
    { method: 'POST', path: /^\/api\/metrics$/, handler: async ({ req }) => {
      const m = await readJson(req, 2048);
      const int = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
      const version = String(m.version ?? '?').replace(/[^0-9.]/g, '').slice(0, 12) || '?';
      const world = int(m.world, 99), minutes = int(m.minutes, 1e7), level = int(m.level, 1e5);
      metrics.reports += 1;
      metrics.byVersion[version] = (metrics.byVersion[version] ?? 0) + 1;
      if (Object.keys(metrics.byVersion).length > 200) metrics.byVersion = {};
      const w = (metrics.byWorld[world] ??= { n: 0, minutes: 0, level: 0 });
      w.n += 1; w.minutes += minutes; w.level += level;
      return { status: 204 };
    } },
    { method: 'GET', path: /^\/api\/admin\/metrics$/, handler: ({ req }) => {
      requireAdmin(req);
      const byWorld = Object.fromEntries(Object.entries(metrics.byWorld).map(([k, v]) => [k, { reports: v.n, avgMinutes: Math.round(v.minutes / v.n), avgLevel: Math.round(v.level / v.n) }]));
      return { body: { reports: metrics.reports, byVersion: metrics.byVersion, byWorld } };
    } },

    // ---- Administration ----
    // Connexion d'un membre de l'équipe : pseudo + mot de passe. mustChange = mot de passe temporaire.
    { method: 'POST', path: /^\/api\/admin\/login$/, handler: async ({ req }) => {
      const key = `admin:${netOf(req)}`;
      if (failures.blocked(key)) throw new HttpError(429, 'Trop de tentatives, réessayez plus tard');
      const { username, password } = await readJson(req);
      const account = `admin:${String(username ?? '').toLowerCase().slice(0, 40)}`;
      const known = `${account}|${netOf(req)}`;
      if (adminFailures.blocked(account) && !adminNetworks.has(known)) throw new HttpError(429, 'Trop de tentatives, réessayez plus tard');
      const admin = typeof username === 'string' ? q.findAdmin.get(username) : undefined;
      if (typeof password !== 'string' || !admin || !(await verifyPassword(password, admin.password_hash))) {
        failures.fail(key);
        adminFailures.fail(account);
        throw new HttpError(401, 'Identifiant ou mot de passe incorrect');
      }
      failures.clear(key);
      adminNetworks.add(known);
      q.touchAdmin.run(now(), admin.id);
      const token = issueAdminToken(admin);
      return { body: { token, username: admin.username, mustChange: admin.must_change === 1 } };
    } },

    // Changement du mot de passe (obligatoire au premier login). Autorisé même si mustChange.
    { method: 'POST', path: /^\/api\/admin\/password$/, handler: async ({ req }) => {
      const session = requireAdmin(req, { allowChange: true });
      const { password, newPassword } = await readJson(req);
      const admin = q.findAdmin.get(session.username);
      // 403 et non 401 : le 401 signifie « session expirée » pour l'interface.
      if (typeof password !== 'string' || !admin || !(await verifyPassword(password, admin.password_hash))) {
        throw new HttpError(403, 'Mot de passe actuel incorrect');
      }
      if (typeof newPassword !== 'string' || newPassword.length < 12 || newPassword.length > 200) {
        throw new HttpError(400, 'Nouveau mot de passe : 12 caractères minimum');
      }
      if (newPassword === password) throw new HttpError(400, 'Le nouveau mot de passe doit être différent');
      q.setAdminPassword.run(await hashPassword(newPassword), 0, admin.id);
      session.mustChange = false;
      return { status: 204 };
    } },

    // Équipe : liste, création et réinitialisation avec mot de passe temporaire (affiché une seule fois).
    { method: 'GET', path: /^\/api\/admin\/users$/, handler: ({ req }) => {
      requireAdmin(req);
      const rows = db.prepare('SELECT id, username, must_change, created_at, last_login_at FROM admin_users ORDER BY username').all();
      return { body: { users: rows.map((r) => ({ id: r.id, username: r.username, mustChange: r.must_change === 1, createdAt: r.created_at, lastLoginAt: r.last_login_at })) } };
    } },

    { method: 'POST', path: /^\/api\/admin\/users$/, handler: async ({ req }) => {
      requireAdmin(req);
      const { username } = await readJson(req);
      if (typeof username !== 'string' || !ADMIN_NAME_RE.test(username)) throw new HttpError(400, 'Nom : 2 à 20 lettres ou chiffres');
      if (q.findAdmin.get(username)) throw new HttpError(409, 'Ce nom existe déjà');
      const temp = temporaryPassword();
      q.insertAdmin.run(username, await hashPassword(temp), 1, now());
      return { status: 201, body: { username, temporaryPassword: temp } };
    } },

    { method: 'POST', path: /^\/api\/admin\/users\/(\d+)\/reset$/, handler: async ({ req, params }) => {
      requireAdmin(req);
      const admin = db.prepare('SELECT id, username FROM admin_users WHERE id = ?').get(Number(params[0]));
      if (!admin) throw new HttpError(404, 'Membre introuvable');
      const temp = temporaryPassword();
      q.setAdminPassword.run(await hashPassword(temp), 1, admin.id);
      for (const [hash, s] of adminSessions) if (s.username === admin.username) adminSessions.delete(hash);
      return { body: { username: admin.username, temporaryPassword: temp } };
    } },

    { method: 'DELETE', path: /^\/api\/admin\/users\/(\d+)$/, handler: ({ req, params }) => {
      const session = requireAdmin(req);
      const admin = db.prepare('SELECT id, username FROM admin_users WHERE id = ?').get(Number(params[0]));
      if (!admin) throw new HttpError(404, 'Membre introuvable');
      if (admin.username === session.username) throw new HttpError(400, 'Vous ne pouvez pas supprimer votre propre compte');
      db.prepare('DELETE FROM admin_users WHERE id = ?').run(admin.id);
      for (const [hash, s] of adminSessions) if (s.username === admin.username) adminSessions.delete(hash);
      return { status: 204 };
    } },

    { method: 'GET', path: /^\/api\/admin\/stats$/, handler: ({ req }) => {
      requireAdmin(req);
      const t = now();
      const day = 24 * 3600 * 1000;
      const row = db.prepare(`SELECT
          (SELECT COUNT(*) FROM accounts) AS accounts,
          (SELECT COUNT(*) FROM accounts WHERE last_seen_at > ?) AS active24h,
          (SELECT COUNT(*) FROM accounts WHERE last_seen_at > ?) AS active7d,
          (SELECT COUNT(*) FROM accounts WHERE created_at > ?) AS new7d,
          (SELECT COUNT(*) FROM saves) AS withSave,
          (SELECT COUNT(*) FROM preregistrations) AS preregistrations,
          (SELECT COUNT(*) FROM preregistrations WHERE consent_at > ?) AS preregistrations7d,
          (SELECT COALESCE(MAX(level), 0) FROM saves) AS maxLevel,
          (SELECT COALESCE(MAX(max_stage), 0) FROM saves) AS maxStage,
          (SELECT COALESCE(AVG(level), 0) FROM saves) AS avgLevel,
          (SELECT COALESCE(AVG(max_stage), 0) FROM saves) AS avgStage`).get(t - day, t - 7 * day, t - 7 * day, t - 7 * day);
      const bySize = db.prepare(`SELECT
          SUM(CASE WHEN max_stage >= 10 THEN 1 ELSE 0 END) AS atStage10,
          SUM(CASE WHEN max_stage >= 25 THEN 1 ELSE 0 END) AS atStage25,
          SUM(CASE WHEN max_stage >= 50 THEN 1 ELSE 0 END) AS atStage50,
          SUM(CASE WHEN bosses_defeated >= 1 THEN 1 ELSE 0 END) AS withBoss
        FROM saves`).get();
      return { body: { ...row, ...bySize, now: t } };
    } },

    // Analytique (v9.1.1) : activité par jour, rétention, plateformes, versions, répartition de la progression.
    { method: 'GET', path: /^\/api\/admin\/analytics$/, handler: ({ req, url }) => {
      requireAdmin(req);
      const days = Math.min(Math.max(Number(url.searchParams.get('days')) || 30, 7), 90);
      const DAY = 24 * 3600 * 1000;
      const t = now();
      const from = dayOf(t - (days - 1) * DAY);
      const fromMs = Date.parse(`${from}T00:00:00Z`);
      const series = [];
      for (let i = 0; i < days; i += 1) series.push({ day: dayOf(fromMs + i * DAY), active: 0, minutes: 0, newAccounts: 0, newPlayers: 0 });
      const byDay = new Map(series.map((d) => [d.day, d]));
      for (const r of db.prepare('SELECT day, COUNT(*) AS n, SUM(pings) AS m FROM activity WHERE day >= ? GROUP BY day').all(from)) {
        const d = byDay.get(r.day);
        if (d) { d.active = r.n; d.minutes = r.m; }
      }
      for (const r of db.prepare('SELECT created_at FROM accounts WHERE created_at >= ?').all(fromMs)) {
        const d = byDay.get(dayOf(r.created_at));
        if (d) d.newAccounts += 1;
      }
      for (const r of db.prepare('SELECT claimed_at FROM accounts WHERE claimed_at >= ?').all(fromMs)) {
        const d = byDay.get(dayOf(r.claimed_at));
        if (d) d.newPlayers += 1;
      }
      // Rétention J1 / J7 / J30 : part des comptes revenus ce jour-là, parmi ceux assez anciens.
      const retention = {};
      for (const n of [1, 7, 30]) {
        const row = db.prepare(`SELECT COUNT(*) AS cohort, SUM(CASE WHEN EXISTS (
            SELECT 1 FROM activity v WHERE v.account_id = a.id AND v.day = strftime('%Y-%m-%d', a.created_at / 1000 + ?, 'unixepoch')
          ) THEN 1 ELSE 0 END) AS back FROM accounts a WHERE a.created_at <= ?`).get(n * 86400, t - n * DAY);
        retention[`d${n}`] = { cohort: row.cohort, back: row.back ?? 0, rate: row.cohort ? (row.back ?? 0) / row.cohort : 0 };
      }
      const group = (sql) => db.prepare(sql).all().map((r) => ({ key: r.k ?? 'inconnu', count: r.n }));
      const platforms = group('SELECT platform AS k, COUNT(*) AS n FROM accounts GROUP BY platform ORDER BY n DESC');
      const versions = group('SELECT game_version AS k, COUNT(*) AS n FROM accounts GROUP BY game_version ORDER BY n DESC LIMIT 12');
      const accountsKind = db.prepare('SELECT SUM(guest) AS guests, COUNT(*) - SUM(guest) AS registered FROM accounts').get();
      const STAGE_BUCKETS = [[1, 9], [10, 24], [25, 49], [50, 99], [100, 199], [200, 499], [500, 1e9]];
      const stageDist = STAGE_BUCKETS.map(([a, b]) => ({
        key: b >= 1e9 ? `${a}+` : `${a}–${b}`,
        count: db.prepare('SELECT COUNT(*) AS n FROM saves WHERE max_stage BETWEEN ? AND ?').get(a, b).n,
      }));
      const LEVEL_BUCKETS = [[1, 9], [10, 49], [50, 99], [100, 249], [250, 499], [500, 1000]];
      const levelDist = LEVEL_BUCKETS.map(([a, b]) => ({
        key: `${a}–${b}`, count: db.prepare('SELECT COUNT(*) AS n FROM saves WHERE level BETWEEN ? AND ?').get(a, b).n,
      }));
      const play = db.prepare(`SELECT COUNT(*) AS players, COALESCE(AVG(m), 0) AS avgMinutes, COALESCE(AVG(d), 0) AS avgDays FROM
        (SELECT account_id, SUM(pings) AS m, COUNT(*) AS d FROM activity GROUP BY account_id)`).get();
      const today = byDay.get(dayOf(t));
      return {
        body: {
          now: t, days, series, retention, platforms, versions, stageDist, levelDist,
          guests: accountsKind.guests ?? 0, registered: accountsKind.registered ?? 0,
          dau: today?.active ?? 0,
          wau: db.prepare('SELECT COUNT(DISTINCT account_id) AS n FROM activity WHERE day >= ?').get(dayOf(t - 6 * DAY)).n,
          mau: db.prepare('SELECT COUNT(DISTINCT account_id) AS n FROM activity WHERE day >= ?').get(dayOf(t - 29 * DAY)).n,
          avgMinutesPerPlayer: play.avgMinutes, avgDaysPerPlayer: play.avgDays,
        },
      };
    } },

    { method: 'GET', path: /^\/api\/admin\/players$/, handler: ({ req, url }) => {
      requireAdmin(req);
      const sort = SORTS[url.searchParams.get('sort')] ? url.searchParams.get('sort') : 'recent';
      const search = (url.searchParams.get('q') ?? '').slice(0, 20).replace(/[%_]/g, '');
      const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || 50, 1), 200);
      const offset = Math.max(Number(url.searchParams.get('offset')) || 0, 0);
      const kind = url.searchParams.get('kind');
      const conds = [];
      const args = [];
      if (search) { conds.push('a.pseudo LIKE ?'); args.push(`%${search}%`); }
      if (kind === 'guest') conds.push('a.guest = 1');
      if (kind === 'registered') conds.push('a.guest = 0');
      const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
      const rows = db.prepare(`SELECT a.id, a.pseudo, a.guest, a.platform, a.game_version, a.claimed_at, a.created_at, a.last_seen_at, s.version, s.updated_at,
          s.level, s.max_stage, s.gold, s.gems, s.kills, s.bosses_defeated
        FROM accounts a LEFT JOIN saves s ON s.account_id = a.id ${where}
        ORDER BY ${SORTS[sort]} LIMIT ? OFFSET ?`).all(...args, limit, offset);
      const total = db.prepare(`SELECT COUNT(*) AS n FROM accounts a ${where}`).get(...args).n;
      return { body: { total, players: rows.map(playerRow) } };
    } },

    { method: 'GET', path: /^\/api\/admin\/players\/(\d+)$/, handler: ({ req, params }) => {
      requireAdmin(req);
      const r = db.prepare(`SELECT a.id, a.pseudo, a.guest, a.platform, a.game_version, a.claimed_at, a.created_at, a.last_seen_at, s.version, s.updated_at,
          s.level, s.max_stage, s.gold, s.gems, s.kills, s.bosses_defeated
        FROM accounts a LEFT JOIN saves s ON s.account_id = a.id WHERE a.id = ?`).get(Number(params[0]));
      if (!r) throw new HttpError(404, 'Joueur introuvable');
      const player = playerRow(r);
      // Activité des 30 derniers jours (jours joués, minutes ≈ pings) et au total.
      const since = dayOf(now() - 29 * 24 * 3600 * 1000);
      const act = db.prepare('SELECT day, pings FROM activity WHERE account_id = ? AND day >= ? ORDER BY day').all(r.id, since);
      const total = db.prepare('SELECT COUNT(*) AS days, COALESCE(SUM(pings), 0) AS pings FROM activity WHERE account_id = ?').get(r.id);
      player.activity = { days30: act.map((a) => ({ day: a.day, minutes: a.pings })), daysPlayed: total.days, minutesPlayed: total.pings };
      const save = q.findSave.get(r.id);
      if (save) {
        const parsed = JSON.parse(save.data);
        player.progress = {
          stage: parsed.stage ?? null,
          heroes: Object.keys(parsed.heroes?.owned ?? {}).length,
          companions: Object.keys(parsed.companions?.owned ?? {}).length,
          rebirths: parsed.records?.rebirths ?? 0,
          summons: parsed.records?.summons ?? 0,
          createdAt: parsed.createdAt ?? null,
          lastSaved: parsed.lastSaved ?? null,
          gameVersion: parsed.version ?? null,
        };
      }
      return { body: player };
    } },

    { method: 'DELETE', path: /^\/api\/admin\/players\/(\d+)$/, handler: async ({ req, params }) => {
      requireAdmin(req);
      const full = q.findAccountById.get(Number(params[0]));
      if (!full || !deleteAccountCascade(db, full.id)) throw new HttpError(404, 'Joueur introuvable');
      if (kalyos && full.kalyos_player_id != null) await kalyosUnlink(full.kalyos_player_id, full.id, 'suppression admin');
      return { status: 204 };
    } },

    { method: 'GET', path: /^\/api\/admin\/preregistrations$/, handler: ({ req, url }) => {
      requireAdmin(req);
      const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || 100, 1), 1000);
      const offset = Math.max(Number(url.searchParams.get('offset')) || 0, 0);
      // Langue du site au moment de l'inscription (fr / en ; null pour les inscriptions d'avant la 10.8). Filtre optionnel ?lang=fr|en|unknown.
      const lang = url.searchParams.get('lang');
      const where = lang === 'fr' || lang === 'en' ? 'WHERE lang = ?' : lang === 'unknown' ? "WHERE lang IS NULL OR lang NOT IN ('fr', 'en')" : '';
      const args = lang === 'fr' || lang === 'en' ? [lang] : [];
      const rows = db.prepare(`SELECT email, consent_version, consent_at, lang FROM preregistrations ${where} ORDER BY consent_at DESC LIMIT ? OFFSET ?`)
        .all(...args, limit, offset);
      const byLang = { fr: 0, en: 0, unknown: 0 };
      for (const r of db.prepare('SELECT lang, COUNT(*) AS n FROM preregistrations GROUP BY lang').all()) byLang[r.lang === 'fr' || r.lang === 'en' ? r.lang : 'unknown'] += r.n;
      const total = q.countPrereg.get().n;
      const matching = lang === 'fr' || lang === 'en' || lang === 'unknown' ? byLang[lang] : total;
      return { body: { total, matching, byLang, items: rows.map((r) => ({ email: r.email, consentVersion: r.consent_version, consentAt: r.consent_at, lang: r.lang ?? null })) } };
    } },

    { method: 'GET', path: /^\/api\/admin\/preregistrations\.csv$/, handler: ({ req }) => {
      requireAdmin(req);
      const rows = db.prepare('SELECT email, consent_version, consent_at, lang FROM preregistrations ORDER BY consent_at').all();
      const lines = ['email,consent_version,consent_at_iso,lang', ...rows.map((r) => `${r.email},${r.consent_version},${new Date(r.consent_at).toISOString()},${r.lang ?? ''}`)];
      return { raw: lines.join('\n') + '\n', type: 'text/csv; charset=utf-8' };
    } },

    { method: 'DELETE', path: /^\/api\/admin\/preregistrations\/([^/]+)$/, handler: ({ req, params }) => {
      requireAdmin(req);
      q.deletePrereg.run(decodeURIComponent(params[0]).trim().toLowerCase());
      return { status: 204 };
    } },

    // v9.3.0 : LIVE-OPS. Lecture publique (jeu et site), ETag + cache court ; l'heure du serveur est dans la réponse
    // (serverTime) et dans l'en-tête X-Server-Time (aussi sur un 304) : le jeu n'utilise jamais son horloge locale.
    { method: 'GET', path: /^\/api\/live$/, handler: ({ req }) => {
      const { content, etag } = live.publicPayload();
      const headers = { ETag: etag, 'Cache-Control': `public, max-age=${LIVE_MAX_AGE_S}`, 'X-Server-Time': String(now()) };
      if (req.headers['if-none-match'] === etag) return { status: 304, headers };
      return { body: { ...content, serverTime: now() }, headers };
    } },
    { method: 'GET', path: /^\/api\/live\/goals$/, handler: () => ({ body: live.publicGoals(), headers: { 'Cache-Control': `public, max-age=${LIVE_MAX_AGE_S}` } }) },
    // Images du site envoyées depuis l'admin (assets/uploads/) : envoi par fichier, liste pour le choix.
    { method: 'POST', path: /^\/api\/admin\/assets$/, handler: async ({ req }) => {
      requireAdmin(req);
      const data = await readRaw(req, ASSET_MAX_BYTES);
      const ext = detectImageType(data);
      if (!ext) throw new HttpError(415, 'Format refusé : PNG, JPEG, WebP ou GIF uniquement');
      const original = typeof req.headers['x-filename'] === 'string' ? decodeURIComponent(req.headers['x-filename']) : 'image';
      const file = `${Date.now().toString(36)}-${safeAssetName(original)}.${ext}`;
      const dir = uploadsDir;
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, file), data, { flag: 'wx' });
      return { status: 201, body: { path: `assets/uploads/${file}`, size: data.length } };
    } },
    // Vidéo de l'accueil du site (admin) : deux modes (une vidéo + version téléphone faite par le serveur, ou deux vidéos),
    // aperçu automatique ou envoyé, analyse + conseils, état de chaque variante. Lecture publique libre.
    { method: 'GET', path: /^\/api\/site\/video$/, handler: () => ({ body: siteVideo(), headers: { 'Cache-Control': 'public, max-age=60' } }) },
    { method: 'GET', path: /^\/api\/admin\/video$/, handler: async ({ req }) => { requireAdmin(req); return { body: await videoState() }; } },
    { method: 'POST', path: /^\/api\/admin\/video$/, handler: async ({ req }) => {
      requireAdmin(req);
      // Le client ne donne que le genre d'envoi : le nom et le dossier du fichier sont toujours fabriqués ici.
      const kind = String(req.headers['x-kind'] ?? '');
      if (!['video', 'mp4', 'webm', 'phone', 'poster'].includes(kind)) throw new HttpError(400, 'Choisis la vidéo PC, la vidéo téléphone ou l\'image d\'aperçu');
      const isImage = kind === 'poster';
      const limit = isImage ? ASSET_MAX_BYTES : videoMaxBytes;
      const mo = (n) => (n / 1048576).toFixed(n >= 10 * 1048576 ? 0 : 1).replace(/\.0$/, '').replace('.', ',');
      const dir = join(uploadsDir, 'video');
      const got = await receiveFile(req, dir, limit, (size) => (isImage ? `Image trop lourde (${mo(size)} Mo, 3 Mo au plus)`
        : `Vidéo trop lourde (${mo(size)} Mo, ${mo(limit)} Mo au plus). Allège-la, ou augmente la limite du serveur (VIDEO_MAX_MB).`));
      const cleanup = () => { try { unlinkSync(got.tmp); } catch { /* déjà parti */ } };
      const ext = isImage ? detectImageType(got.head) : detectVideoType(got.head);
      const declared = String(req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
      if (!ext) { cleanup(); throw new HttpError(415, isImage ? 'Format refusé : PNG, JPEG, WebP ou GIF' : 'Format refusé : MP4 ou WebM uniquement'); }
      if (declared && !['application/octet-stream', MIME_OF[ext]].includes(declared) && !(ext === 'jpg' && declared === 'image/jpg')) { cleanup(); throw new HttpError(415, `Le fichier annonce « ${declared} » mais ressemble à du ${MIME_OF[ext]}`); }
      if ((kind === 'mp4' || kind === 'phone') && ext !== 'mp4') { cleanup(); throw new HttpError(415, kind === 'phone' ? 'La version téléphone doit être un MP4 (H.264)' : 'Ici, un MP4 est attendu'); }
      if (kind === 'webm' && ext !== 'webm') { cleanup(); throw new HttpError(415, 'Ici, un WebM est attendu'); }
      const id = `${now().toString(36)}${randomBytes(2).toString('hex')}`;
      const file = `${id}-${isImage ? 'poster' : kind === 'phone' ? 'tel' : 'site'}.${ext}`;
      renameSync(got.tmp, join(dir, file));
      const path = `assets/uploads/video/${file}`;
      const info = isImage ? null : summarizeProbe(await tools.probe(join(dir, file)), got.size);
      const cur = readVideoMeta() ?? {};
      const next = { ...cur, mode: cur.mode ?? 'single', posterMode: cur.posterMode ?? 'auto', src: { ...cur.src }, at: { ...cur.at }, info: { ...cur.info }, updated: now() };
      const drop = [];
      const set = (key, p, source, i) => { if (next[key]) drop.push(next[key]); next[key] = p; next.src[key] = source; next.at[key] = now(); if (i) next.info[key] = i; else delete next.info[key]; };
      const clear = (key) => { if (next[key]) drop.push(next[key]); next[key] = null; delete next.src[key]; delete next.at[key]; delete next.info[key]; };
      let jobs = [];
      if (kind === 'poster') { set('poster', path, 'envoyée', null); next.posterMode = 'manual'; }
      else if (kind === 'phone') { set('phone', path, 'envoyée', info); delete next.phoneFrom; }
      else {
        // Nouvelle vidéo PC : « video » remplace MP4 et WebM ; « mp4 » / « webm » ne remplace que celle-là.
        if (kind === 'video') { clear(ext === 'mp4' ? 'webm' : 'mp4'); set(ext, path, 'envoyée', info); }
        else { if (!(cur.mp4 || cur.webm)) clear(kind === 'mp4' ? 'webm' : 'mp4'); set(kind, path, 'envoyée', info); }
        next.pcId = id;
        // Mode une vidéo : l'ancienne version téléphone est retirée puis refaite ; mode deux vidéos : gardée, signalée « en retard ».
        if (next.mode === 'single') { clear('phone'); delete next.phoneFrom; }
        if (next.posterMode === 'auto') clear('poster');
        if (next.mode === 'single') jobs.push('phone');
        // Une seule vidéo MP4 envoyée : le serveur fait aussi la version WebM (VP9), plus légère pour les navigateurs qui la lisent.
        if (next.mode === 'single' && next.mp4 && !next.webm) jobs.push('webm');
        if (next.posterMode === 'auto') jobs.push('poster');
      }
      writeVideoMeta(next);
      removeUploads(drop, next);
      for (const j of jobs) startJob(j);
      return { status: 201, body: { ...(await videoState()), size: got.size } };
    } },
    { method: 'PUT', path: /^\/api\/admin\/video\/mode$/, handler: async ({ req }) => {
      requireAdmin(req);
      const body = await readJson(req);
      const next = { ...(readVideoMeta() ?? {}) };
      if (body.mode !== undefined) {
        if (!['single', 'dual'].includes(body.mode)) throw new HttpError(400, 'Mode inconnu');
        next.mode = body.mode;
      }
      if (body.posterMode !== undefined) {
        if (!['auto', 'manual'].includes(body.posterMode)) throw new HttpError(400, 'Mode d\'aperçu inconnu');
        next.posterMode = body.posterMode;
      }
      next.updated = now();
      writeVideoMeta(next);
      if (body.posterMode === 'auto' && !next.poster) await requireRebuild('poster');
      return { body: await videoState() };
    } },
    { method: 'POST', path: /^\/api\/admin\/video\/rebuild$/, handler: async ({ req }) => {
      requireAdmin(req);
      const what = String((await readJson(req)).what ?? '');
      if (!['phone', 'poster', 'webm'].includes(what)) throw new HttpError(400, 'Choisis la version téléphone, la version WebM ou l\'aperçu');
      await requireRebuild(what);
      return { status: 202, body: await videoState() };
    } },
    { method: 'DELETE', path: /^\/api\/admin\/video\/(mp4|webm|phone|poster)$/, handler: async ({ req, params }) => {
      requireAdmin(req);
      const key = params[0];
      const cur = readVideoMeta();
      if (!cur) throw new HttpError(409, 'Cette variante est déjà celle d\'origine');
      const next = { ...cur, src: { ...cur.src }, at: { ...cur.at }, info: { ...cur.info }, updated: now() };
      const drop = [next[key]].filter(Boolean);
      next[key] = null; delete next.src[key]; delete next.at[key]; delete next.info[key];
      if (key === 'phone') delete next.phoneFrom;
      if (key === 'poster') next.posterMode = 'auto';
      // Le WebM fabriqué à partir du MP4 part avec lui.
      if (key === 'mp4' && next.webm && next.src.webm === 'fabriquée') { drop.push(next.webm); next.webm = null; delete next.src.webm; delete next.at.webm; delete next.info.webm; }
      // Plus aucune vidéo PC envoyée : retour complet à l'origine (jamais un mélange nouvelle/ancienne vidéo).
      if ((key === 'mp4' || key === 'webm') && !next.mp4 && !next.webm) {
        for (const k of ['phone', 'poster']) if (next[k]) drop.push(next[k]);
        writeVideoMeta(null);
      } else writeVideoMeta(next);
      removeUploads(drop, readVideoMeta());
      if (key === 'poster' && readVideoMeta() && (await tools.has?.())?.ffmpeg) startJob('poster');
      return { body: await videoState() };
    } },
    { method: 'DELETE', path: /^\/api\/admin\/video$/, handler: async ({ req }) => {
      requireAdmin(req);
      const cur = readVideoMeta();
      writeVideoMeta(null);
      if (cur) removeUploads([cur.mp4, cur.webm, cur.phone, cur.poster].filter(Boolean), null);
      return { body: await videoState() };
    } },
    { method: 'GET', path: /^\/api\/admin\/assets$/, handler: ({ req }) => {
      requireAdmin(req);
      // Images déjà présentes sur le serveur (dossier du site, sous-dossiers compris) puis envois de l'admin.
      const found = [];
      const walk = (dir, rel, depth) => {
        if (depth > 4 || found.length >= 4000) return;
        let entries = [];
        try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
        for (const e of entries) {
          if (e.isDirectory()) { if (!(rel === 'assets/' && e.name === 'uploads')) walk(join(dir, e.name), `${rel}${e.name}/`, depth + 1); }
          else if (/\.(png|webp|jpe?g|gif)$/i.test(e.name)) found.push({ path: `${rel}${e.name}`, size: statSync(join(dir, e.name)).size, source: rel.startsWith('assets/uploads') ? 'envoi' : 'site' });
        }
      };
      walk(join(siteDir, 'assets'), 'assets/', 0);
      walk(uploadsDir, 'assets/uploads/', 0);
      return { body: { files: found.sort((a, b) => a.path.localeCompare(b.path)) } };
    } },
    { method: 'GET', path: /^\/api\/admin\/live$/, handler: ({ req }) => { requireAdmin(req); return { body: live.adminState() }; } },
    { method: 'GET', path: /^\/api\/admin\/live\/preview$/, handler: ({ req }) => {
      requireAdmin(req);
      return { body: { ...live.publicPayload().content, serverTime: now() } };
    } },
    { method: 'GET', path: /^\/api\/admin\/live\/history\/(\d+)$/, handler: ({ req, params }) => { requireAdmin(req); return { body: live.historyEntry(Number(params[0])) }; } },
    { method: 'POST', path: /^\/api\/admin\/live\/items$/, handler: async ({ req }) => {
      const s = requireAdmin(req);
      return { status: 201, body: live.create(s.username, await readJson(req, 32 * 1024)) };
    } },
    // v10.14 : programme le calendrier des Fêtes du mois (data/fest.js) sur N mois, sans écraser l'existant.
    { method: 'POST', path: /^\/api\/admin\/live\/fest-import$/, handler: async ({ req }) => {
      const s = requireAdmin(req);
      return { body: live.festImport(s.username, await readJson(req)) };
    } },
    { method: 'PUT', path: /^\/api\/admin\/live\/items\/(\d+)$/, handler: async ({ req, params }) => {
      const s = requireAdmin(req);
      return { body: live.update(s.username, Number(params[0]), await readJson(req, 32 * 1024)) };
    } },
    { method: 'POST', path: /^\/api\/admin\/live\/items\/(\d+)\/(activate|stop|schedule|draft)$/, handler: async ({ req, params }) => {
      const s = requireAdmin(req);
      return { body: live.act(s.username, Number(params[0]), params[1], await readJson(req)) };
    } },
    { method: 'DELETE', path: /^\/api\/admin\/live\/items\/(\d+)$/, handler: ({ req, params }) => {
      const s = requireAdmin(req);
      live.remove(s.username, Number(params[0]));
      return { status: 204 };
    } },
    { method: 'PUT', path: /^\/api\/admin\/live\/goals$/, handler: async ({ req }) => {
      const s = requireAdmin(req);
      return { body: live.setGoals(s.username, await readJson(req, 32 * 1024)) };
    } },
  ];

  // ---- Vidéo du site (table live_meta, clé site_video) ----
  // Réglage : { mode: 'single'|'dual', posterMode: 'auto'|'manual', mp4, webm, phone, poster (chemins), src, at, info, pcId,
  // phoneFrom, updated }. Absent = vidéos d'origine du dépôt. Les chemins ne viennent jamais du client.
  function readVideoMeta() {
    try { const r = db.prepare("SELECT value FROM live_meta WHERE key = 'site_video'").get(); return r ? JSON.parse(r.value) : null; } catch { return null; }
  }
  function writeVideoMeta(v) {
    if (!v) db.prepare("DELETE FROM live_meta WHERE key = 'site_video'").run();
    else db.prepare("INSERT INTO live_meta (key, value) VALUES ('site_video', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(JSON.stringify(v));
  }
  // Chemin disque d'un fichier envoyé (nom fabriqué ici, jamais un chemin libre) ou d'origine (liste fermée).
  function videoFile(p) {
    if (!p) return null;
    const m = /^assets\/uploads\/video\/([a-z0-9-]+\.(?:mp4|webm|jpg|png|webp|gif))$/.exec(p);
    if (m) return join(uploadsDir, 'video', m[1]);
    return siteDir && Object.values(SITE_VIDEO_DEFAULT).includes(p) ? join(siteDir, p) : null;
  }
  // Supprime les fichiers envoyés qui ne sont plus utilisés par le réglage `meta`.
  function removeUploads(paths, meta) {
    const used = new Set(meta ? [meta.mp4, meta.webm, meta.phone, meta.poster] : []);
    for (const p of paths) {
      if (!p || used.has(p) || !p.startsWith('assets/uploads/video/')) continue;
      const f = videoFile(p);
      if (f) try { unlinkSync(f); } catch { /* déjà parti */ }
    }
  }
  const stampOf = (p) => { const f = videoFile(p); try { return f ? Math.round(statSync(f).mtimeMs) : 0; } catch { return 0; } };
  // Ce que le site montre : les 4 adresses + `version` (empreinte : change dès qu'un fichier change, pour le cache des téléphones).
  function siteVideo() {
    const m = readVideoMeta();
    const urls = resolveVideo(m, SITE_VIDEO_DEFAULT);
    const stamps = {};
    for (const p of Object.values(urls)) if (p && !p.startsWith('assets/uploads/')) stamps[p] = stampOf(p);
    return { ...urls, version: videoVersion(m, urls, stamps) };
  }
  // Analyse d'un fichier (mémorisée par chemin + date + poids pour les vidéos d'origine).
  const probeCache = new Map();
  async function analyze(p) {
    const f = videoFile(p);
    if (!f) return null;
    let st;
    try { st = statSync(f); } catch { return null; }
    const key = `${f}:${st.mtimeMs}:${st.size}`;
    if (!probeCache.has(key)) probeCache.set(key, summarizeProbe(await tools.probe(f), st.size));
    return probeCache.get(key);
  }
  const busy = new Set();
  const srcOf = (m, key, path) => {
    if (!path) return 'absente';
    if (!path.startsWith('assets/uploads/')) return 'défaut du dépôt';
    return m?.src?.[key] ?? (/-(phone|poster)\.\w+$/.test(path) && key !== 'mp4' && key !== 'webm' ? 'fabriquée' : 'envoyée');
  };
  const LABELS = { mp4: 'Vidéo PC (MP4)', webm: 'Vidéo PC (WebM)', phone: 'Version téléphone', poster: 'Image d\'aperçu' };
  // État complet pour l'admin : tableau des variantes (source, poids, définition, conseils) et conseils généraux.
  async function videoState() {
    const m = readVideoMeta();
    const pub = siteVideo();
    const has = (await tools.has?.()) ?? { ffmpeg: true, ffprobe: true };
    const rows = [];
    for (const key of ['mp4', 'webm', 'phone', 'poster']) {
      const path = pub[key];
      const info = path ? (m?.info?.[key] && path.startsWith('assets/uploads/') ? m.info[key] : await analyze(path)) : null;
      let size = info?.size ?? 0;
      const f = videoFile(path);
      if (f && !size) try { size = statSync(f).size; } catch { /* absent */ }
      rows.push({ key, label: LABELS[key], path, url: versionedUrl(path, pub.version), source: srcOf(m, key, path), exists: Boolean(f && existsSafe(f)), size, info });
    }
    const [pc, phoneRow] = [rows.find((r) => r.key === 'mp4' && r.path) ?? rows.find((r) => r.key === 'webm' && r.path), rows[2]];
    const webmRow = rows[1];
    const ctx = { hasPhone: Boolean(phoneRow.path), mode: m?.mode ?? 'single', ffmpeg: has.ffmpeg, webmOk: Boolean(webmRow.path && webmRow.info?.analyzed && ['vp8', 'vp9', 'av1'].includes(webmRow.info.codec)) };
    for (const r of rows) {
      if (r.key === 'poster') r.advice = [];
      else r.advice = videoAdvice(r.info, r.key === 'phone' ? 'phone' : 'pc', ctx);
    }
    // Défauts du dépôt : le téléphone vient-il de la même vidéo que le PC ? (durées très différentes = non)
    let defaultMismatch = false;
    if (!(m?.mp4 || m?.webm)) {
      const [a, b] = [await analyze(SITE_VIDEO_DEFAULT.mp4), await analyze(SITE_VIDEO_DEFAULT.phone)];
      defaultMismatch = Boolean(a?.analyzed && b?.analyzed && Math.abs(a.duration - b.duration) > 1.5);
    }
    const stale = phoneIsStale(m, defaultMismatch);
    phoneRow.stale = stale;
    if (stale) phoneRow.advice.unshift({ level: 'bad', text: 'Cette version téléphone est plus ancienne que la vidéo PC (elle montre une autre vidéo). Refais-la depuis la vidéo PC.' });
    const advice = [];
    if (!has.ffprobe) advice.push({ level: 'info', text: 'ffprobe n\'est pas installé sur le serveur : pas d\'analyse automatique des vidéos.' });
    if (!has.ffmpeg) advice.push({ level: 'warn', text: 'ffmpeg n\'est pas installé sur le serveur : il ne peut pas fabriquer la version téléphone ni l\'aperçu. Envoie-les toi-même (mode « Deux vidéos »).' });
    return {
      ...pub, custom: Boolean(m && (m.mp4 || m.webm || m.phone || m.poster)), defaults: SITE_VIDEO_DEFAULT,
      mode: m?.mode ?? 'single', posterMode: m?.posterMode ?? 'auto',
      limits: { videoMaxMb: Math.round(videoMaxBytes / 1048576), posterMaxMb: Math.round(ASSET_MAX_BYTES / 1048576) },
      tools: has, busy: [...busy], stale, variants: rows, advice, hasPc: Boolean(pc),
    };
  }
  const existsSafe = (f) => { try { return statSync(f).isFile(); } catch { return false; } };

  // Lance (ou refuse) la fabrication à la demande depuis la vidéo PC.
  async function requireRebuild(what) {
    if (!(await tools.has?.() ?? { ffmpeg: true }).ffmpeg) throw new HttpError(503, 'ffmpeg n\'est pas installé sur le serveur : envoie le fichier toi-même.');
    if (!videoSource()) throw new HttpError(409, 'Pas de vidéo PC à partir de laquelle fabriquer');
    startJob(what);
  }
  const videoSource = () => {
    const m = readVideoMeta();
    const p = (m?.mp4 || m?.webm) ? (m.mp4 ?? m.webm) : SITE_VIDEO_DEFAULT.mp4;
    return { path: p, file: videoFile(p), pcId: m?.pcId ?? 'origine' };
  };
  // Fabrication en tâche de fond par ffmpeg : version téléphone (540 p, 30 i/s, H.264, sans son) ou aperçu tiré de la vidéo.
  // Le résultat n'est gardé que si la vidéo PC n'a pas changé entre-temps.
  function startJob(what) {
    const src = videoSource();
    if (!src.file || busy.has(what)) return;
    busy.add(what);
    const dir = join(uploadsDir, 'video');
    mkdirSync(dir, { recursive: true });
    (async () => {
      const id = `${now().toString(36)}${randomBytes(2).toString('hex')}`;
      let name, ok;
      if (what === 'webm') {
        name = `${id}-site.webm`;
        ok = await tools.run(['-loglevel', 'error', '-y', '-i', src.file, '-an', '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '34', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '4', '-pix_fmt', 'yuv420p', join(dir, name)]);
      } else if (what === 'phone') {
        name = `${id}-phone.mp4`;
        ok = await tools.run(['-loglevel', 'error', '-y', '-i', src.file, '-an', '-vf', 'scale=-2:540,fps=30', '-c:v', 'libx264', '-profile:v', 'main', '-preset', 'veryfast', '-crf', '28', '-maxrate', '1500k', '-bufsize', '3000k', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(dir, name)]);
      } else {
        name = `${id}-poster.jpg`;
        const still = (t) => tools.run(['-loglevel', 'error', '-y', '-ss', t, '-i', src.file, '-frames:v', '1', '-vf', 'scale=1280:-2', '-q:v', '4', join(dir, name)]);
        ok = (await still('1')) || (await still('0'));
      }
      const path = `assets/uploads/video/${name}`;
      const out = join(dir, name);
      const info = ok && (what === 'phone' || what === 'webm') ? summarizeProbe(await tools.probe(out), existsSafe(out) ? statSync(out).size : 0) : null;
      busy.delete(what);
      const cur = readVideoMeta();
      if (!ok || (cur?.pcId ?? 'origine') !== src.pcId || (what === 'poster' && cur?.posterMode === 'manual' && cur?.poster)) {
        try { unlinkSync(out); } catch { /* rien à retirer */ }
        log(`vidéo du site : ${what === 'phone' ? 'version téléphone' : what === 'webm' ? 'version WebM' : 'aperçu'} ${ok ? 'abandonné (autre vidéo envoyée entre-temps)' : 'non fait (ffmpeg absent ou vidéo illisible)'}`);
        return;
      }
      const next = { mode: 'single', posterMode: 'auto', ...cur, src: { ...cur?.src, [what]: 'fabriquée' }, at: { ...cur?.at, [what]: now() }, info: { ...cur?.info }, updated: now() };
      const old = next[what];
      next[what] = path;
      if (info) next.info[what] = info;
      if (what === 'phone') next.phoneFrom = src.pcId; else if (what === 'poster') next.posterMode = 'auto';
      writeVideoMeta(next);
      removeUploads([old], next);
      log(`vidéo du site : ${what === 'phone' ? 'version téléphone faite' : what === 'webm' ? 'version WebM faite' : 'aperçu fait'}`);
    })().catch((err) => { busy.delete(what); log(`vidéo du site : échec (${err.message})`); });
  }

  async function serveStatic(req, res, pathname) {
    // /play/... sert le jeu compilé (webDir), le reste sert le site (siteDir).
    const isUpload = pathname.startsWith('/assets/uploads/');
    const isGame = pathname === '/play' || pathname.startsWith('/play/');
    // Le jeu se joue sur PC (exe) et téléphone (APK) uniquement : /play/ n'est servi qu'en local (GAME_WEB=1, tests).
    if (isGame && !gameWeb) return send(res, 404, { error: 'Introuvable' });
    const dir = isUpload ? uploadsDir : isGame ? webDir : siteDir;
    const rel = isUpload ? pathname.slice('/assets/uploads'.length) : isGame ? pathname.slice('/play'.length) || '/' : pathname;
    if (!dir) return send(res, 404, { error: 'Introuvable' });
    const root = resolve(dir);
    let decoded;
    try { decoded = decodeURIComponent(rel); } catch { throw new HttpError(400, 'Adresse invalide'); }
    let target = normalize(join(root, decoded));
    if (target !== root && !target.startsWith(root + sep)) return send(res, 403, { error: 'Interdit' });
    let info = await stat(target).catch(() => null);
    if (info?.isDirectory()) {
      target = join(target, 'index.html');
      info = await stat(target).catch(() => null);
    }
    if (!info?.isFile()) return send(res, 404, { error: 'Introuvable' });
    const type = TYPES[extname(target)];
    if (!type) return send(res, 403, { error: 'Interdit' });
    if (dir === siteDir && extname(target) === '.html') res.setHeader('Content-Security-Policy', await pagePolicy(target, info, pathname.startsWith('/admin')));
    // Lecture partielle (Range) : indispensable aux vidéos (lecture en continu, boucle, avance), surtout dans Safari et
    // pour un MP4 dont l'index est à la fin du fichier.
    const range = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? ''));
    if (range && (range[1] || range[2])) {
      let start = range[1] ? Number(range[1]) : Math.max(0, info.size - Number(range[2]));
      let end = range[1] && range[2] ? Number(range[2]) : info.size - 1;
      end = Math.min(end, info.size - 1);
      if (start > end || start >= info.size) {
        res.writeHead(416, { 'Content-Range': `bytes */${info.size}` });
        return res.end();
      }
      res.writeHead(206, { 'Content-Type': type, 'Cache-Control': 'public, max-age=300', 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${info.size}`, 'Content-Length': end - start + 1 });
      if (req.method === 'HEAD') return res.end();
      return sendFile(res, target, { start, end });
    }
    // Validation (ETag) : une visite suivante reçoit « 304 Non modifié » au lieu du fichier entier.
    const etag = `W/"${info.size.toString(36)}-${Math.floor(info.mtimeMs).toString(36)}"`;
    if (String(req.headers['if-none-match'] ?? '').split(/\s*,\s*/).includes(etag)) {
      res.writeHead(304, { ETag: etag, 'Cache-Control': 'public, max-age=300' });
      return res.end();
    }
    // Fichiers texte (HTML, JS, CSS, JSON, SVG) : envoyés compressés (gzip) si le navigateur l'accepte ; gardés en mémoire.
    if (GZIP_TYPES.test(type) && info.size >= 1024 && info.size <= 4e6 && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''))) {
      let z = gzCache.get(target);
      if (!z || z.etag !== etag) { z = { etag, body: gzipSync(await readFile(target), { level: 9 }) }; gzCache.set(target, z); if (gzCache.size > 300) gzCache.delete(gzCache.keys().next().value); }
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'public, max-age=300', 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding', ETag: etag, 'Content-Length': z.body.length });
      return res.end(req.method === 'HEAD' ? undefined : z.body);
    }
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'public, max-age=300', 'Accept-Ranges': 'bytes', 'Content-Length': info.size, ETag: etag });
    if (req.method === 'HEAD') return res.end();
    return sendFile(res, target);
  }
  // `pipeline` et non `pipe` : le fichier est refermé si le visiteur coupe, et une erreur de lecture coupe la réponse.
  function sendFile(res, file, range) {
    pipeline(createReadStream(file, range), res, () => {});
  }
  // Politique de sécurité (CSP) d'une page du site : seuls s'exécutent nos fichiers et les scripts écrits dans la page
  // elle-même, reconnus par leur empreinte (calculée ici : rien à tenir à jour). L'admin n'accepte rien d'extérieur et ne
  // s'affiche dans le cadre d'aucun autre site.
  const policies = new Map();
  async function pagePolicy(file, info, isAdmin) {
    const stamp = `${info.size}-${info.mtimeMs}`;
    const cached = policies.get(file);
    if (cached?.stamp === stamp) return cached.value;
    const html = await readFile(file, 'utf8');
    const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => `'sha256-${createHash('sha256').update(m[1].replace(/\r\n?/g, '\n')).digest('base64')}'`);
    const pixels = isAdmin ? '' : ' https://connect.facebook.net https://*.facebook.com https://*.tiktok.com'; // site/config.js (pixels)
    const value = [
      "default-src 'self'",
      `script-src 'self' ${inline.join(' ')}${pixels}`,
      `connect-src 'self'${pixels}`,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data: blob: https:",
      "media-src 'self' blob:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      ...(isAdmin ? ["frame-ancestors 'none'"] : []),
    ].join('; ');
    policies.set(file, { stamp, value });
    return value;
  }

  const GZIP_TYPES = /^(text\/|application\/(javascript|json|manifest\+json|xml)|image\/svg)/;
  const gzCache = new Map();

  let proxyWarned = false;

  return async function handle(req, res) {
    const started = now();
    // Jetons en en-tête Authorization (pas de cookies) : CORS ouvert sans identifiants est sans risque.
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Game-Version, X-Platform, If-None-Match');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Expose-Headers', 'ETag, X-Server-Time'); // v9.3.0 : live-ops
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    let url = null;
    // Journal : méthode, chemin (sans requête), code, durée. Jamais de corps ni d'email.
    const finish = (code) => {
      log(`${req.method} ${url?.pathname ?? '(adresse invalide)'} ${code} ${now() - started}ms`);
      return code;
    };
    try {
      // Dans le `try` : une adresse illisible (« // ») doit donner une erreur 400, jamais arrêter le serveur.
      try { url = new URL(req.url.startsWith('/') ? `http://localhost${req.url}` : req.url, 'http://localhost'); } catch { throw new HttpError(400, 'Adresse invalide'); }
      if (!trustProxy && !proxyWarned && req.headers['x-forwarded-for'] && isLoopback(plainIp(req.socket.remoteAddress))) {
        proxyWarned = true;
        log('TRUST_PROXY=0 derrière un proxy : tous les visiteurs partagent la même limite de tentatives (mettre TRUST_PROXY=1)');
      }
      if (req.method === 'OPTIONS') {
        res.writeHead(204).end();
        return finish(204);
      }
      if (url.pathname.startsWith('/api/')) {
        for (const route of routes) {
          if (route.method !== req.method) continue;
          const match = route.path.exec(url.pathname);
          if (!match) continue;
          const result = await route.handler({ req, res, url, params: match.slice(1) });
          if (result?.raw !== undefined) {
            sendText(res, result.status ?? 200, result.raw, result.type, result.headers);
            return finish(result.status ?? 200);
          }
          const code = result?.status ?? 200;
          if (code === 304) {
            res.writeHead(304, result.headers ?? {});
            res.end();
            return finish(304);
          }
          send(res, code, result?.body, result?.headers);
          return finish(code);
        }
        send(res, 404, { error: 'Route inconnue' });
        return finish(404);
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        send(res, 405, { error: 'Méthode non autorisée' });
        return finish(405);
      }
      await serveStatic(req, res, url.pathname);
      return finish(res.statusCode);
    } catch (error) {
      if (error instanceof LiveError) error = new HttpError(error.status, error.message); // v9.3.0
      if (error instanceof GuildError) error = new HttpError(error.status, error.message); // v9.3.2
      // Réponse déjà commencée : impossible d'envoyer une erreur, on coupe (écrire à nouveau lèverait une exception).
      if (res.headersSent) {
        res.destroy();
        return finish(res.statusCode);
      }
      if (error instanceof HttpError) {
        send(res, error.status, { error: error.message, ...error.extra });
        return finish(error.status);
      }
      log(`${req.method} ${url?.pathname} erreur interne`);
      send(res, 500, { error: 'Erreur interne' });
      return finish(500);
    }
  };
}
