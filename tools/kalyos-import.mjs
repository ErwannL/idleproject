// Compte unique du studio : envoie à Kalyos les comptes joueurs d'Ascendrya (guest = 0) et les préinscriptions
// (POST /api/internal/identity/import), puis écrit accounts.kalyos_player_id. Les invités ne sont pas envoyés (ils
// obtiennent leur compte Kalyos en choisissant leur nom), admin_users n'est jamais lu ni écrit.
//
//   node tools/kalyos-import.mjs --db /var/lib/idle-rpg/games.sqlite --dry-run   → affiche ce qui serait envoyé
//                                                                                (sans hash ni e-mail en clair), n'écrit rien,
//                                                                                n'appelle pas Kalyos
//   node tools/kalyos-import.mjs --db /var/lib/idle-rpg/games.sqlite             → import réel
//
// URL et secret : variables KALYOS_IDENTITY_URL et KALYOS_IDENTITY_SECRET (jamais en argument). Idempotent : relancer
// donne « liés » au lieu de « créés ». À la fin, contrôle que les sauvegardes (nombre de lignes de saves et version
// par compte) n'ont pas bougé. Mieux vaut arrêter le serveur pendant l'import : une partie synchronisée pendant ce
// temps change légitimement sa version et serait signalée.
// Codes de sortie : 0 = bon, 1 = erreur (rien d'écrit), 2 = écarts dans les sauvegardes ou liens refusés.
import { DatabaseSync } from 'node:sqlite';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureKalyosSchema } from '../server/db.mjs';
import { createKalyosIdentity, KalyosUnavailable } from '../server/kalyos-identity.mjs';

const maskEmail = (email) => {
  const [user, domain = ''] = String(email).split('@');
  return `${user.slice(0, 2)}***@${domain.slice(0, 1)}***`;
};

function savesSnapshot(db) {
  const rows = db.prepare('SELECT a.id AS id, COUNT(s.account_id) AS n, MAX(s.version) AS version FROM accounts a LEFT JOIN saves s ON s.account_id = a.id GROUP BY a.id').all();
  return new Map(rows.map((r) => [Number(r.id), `${r.n}:${r.version ?? '-'}`]));
}

export async function runImport({ dbFile, dryRun = false, url = '', secret = '', out = console.log } = {}) {
  if (!dbFile) throw new Error('--db <fichier> est obligatoire');
  if (!existsSync(dbFile)) throw new Error(`base introuvable : ${dbFile}`);
  const kalyos = dryRun ? null : createKalyosIdentity({ url, secret });
  if (!dryRun && !kalyos) throw new Error('KALYOS_IDENTITY_URL et KALYOS_IDENTITY_SECRET sont obligatoires (sauf --dry-run)');

  const db = new DatabaseSync(dbFile, dryRun ? { readOnly: true } : {});
  try {
    db.exec('PRAGMA busy_timeout = 5000;');
    const hasLink = db.prepare('PRAGMA table_info(accounts)').all().some((c) => c.name === 'kalyos_player_id');
    if (!dryRun && !hasLink) ensureKalyosSchema(db); // même migration que le serveur au démarrage
    const before = savesSnapshot(db);
    const accountsRows = db.prepare(`SELECT id, pseudo, password_hash, created_at, last_seen_at${hasLink || !dryRun ? ', kalyos_player_id' : ', NULL AS kalyos_player_id'}
      FROM accounts WHERE guest = 0 ORDER BY id`).all();
    const preregRows = db.prepare('SELECT email, consent_version, consent_at, confirmed_at, lang FROM preregistrations ORDER BY consent_at').all();
    const accounts = accountsRows.map((a) => ({
      externalId: String(a.id),
      username: a.pseudo,
      passwordHash: a.password_hash,
      createdAt: a.created_at,
      lastSeenAt: a.last_seen_at ?? null,
    }));
    const preregistrations = preregRows.map((p) => ({
      email: p.email,
      consentVersion: p.consent_version,
      consentAt: p.consent_at,
      confirmedAt: p.confirmed_at ?? null,
      lang: p.lang ?? null,
    }));

    out(`${accounts.length} compte(s) joueur(s) · ${preregistrations.length} préinscription(s) · invités non envoyés`);
    if (dryRun) {
      out('Simulation (--dry-run) : rien n\'est envoyé ni écrit. Comptes qui seraient envoyés :');
      for (const [i, a] of accounts.entries()) {
        const linked = accountsRows[i].kalyos_player_id ? ` · déjà lié (${accountsRows[i].kalyos_player_id})` : '';
        const hash = String(a.passwordHash ?? '').startsWith('scrypt$') ? 'scrypt' : 'absent ou inconnu';
        out(`  #${a.externalId} ${a.username} · créé ${new Date(a.createdAt).toISOString()} · mot de passe : ${hash}${linked}`);
      }
      out('Préinscriptions qui seraient envoyées :');
      for (const p of preregistrations) out(`  ${maskEmail(p.email)} · ${p.confirmedAt ? 'confirmée' : 'non confirmée'} · ${p.lang ?? '-'}`);
      return { dryRun: true, accounts: accounts.length, preregistrations: preregistrations.length, savesOk: true };
    }

    let r;
    try {
      r = await kalyos.importAccounts({ accounts, preregistrations });
    } catch (error) {
      if (error instanceof KalyosUnavailable) throw new Error(`Kalyos : ${error.message} ; rien n'est écrit`);
      throw error;
    }
    if (r.status !== 200 || !Array.isArray(r.body.accounts)) {
      throw new Error(`Kalyos a refusé l'import (HTTP ${r.status}${r.body?.error ? ` ${String(r.body.error).slice(0, 40)}` : ''}) ; rien n'est écrit`);
    }

    const byExternal = new Map(accountsRows.map((a) => [String(a.id), a]));
    const owner = db.prepare('SELECT id FROM accounts WHERE kalyos_player_id = ?');
    const setLink = db.prepare('UPDATE accounts SET kalyos_player_id = ? WHERE id = ? AND guest = 0 AND (kalyos_player_id IS NULL OR kalyos_player_id = ?)');
    const tally = { created: 0, linked: 0, skipped: [], refused: [] };
    db.exec('BEGIN IMMEDIATE');
    try {
      for (const item of r.body.accounts) {
        const local = byExternal.get(String(item?.externalId));
        if (!local) { tally.refused.push(`externalId ${String(item?.externalId).slice(0, 20)} inconnu ici`); continue; }
        if (item.status === 'skipped') { tally.skipped.push(`#${local.id} ${local.pseudo} : ${item.reason ?? 'sans raison'}`); continue; }
        if (item.status !== 'created' && item.status !== 'linked') { tally.refused.push(`#${local.id} ${local.pseudo} : statut inattendu`); continue; }
        const playerId = typeof item.playerId === 'string' || Number.isSafeInteger(item.playerId) ? String(item.playerId) : '';
        if (!playerId) { tally.refused.push(`#${local.id} ${local.pseudo} : playerId absent`); continue; }
        const other = owner.get(playerId);
        if (other && Number(other.id) !== Number(local.id)) { tally.refused.push(`#${local.id} ${local.pseudo} : joueur Kalyos déjà lié au compte #${other.id}`); continue; }
        if (!Number(setLink.run(playerId, local.id, playerId).changes)) { tally.refused.push(`#${local.id} ${local.pseudo} : déjà lié à un autre joueur Kalyos, rien d'écrasé`); continue; }
        tally[item.status] += 1;
      }
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    const answered = new Set(r.body.accounts.map((a) => String(a?.externalId)));
    for (const a of accountsRows) if (!answered.has(String(a.id))) tally.refused.push(`#${a.id} ${a.pseudo} : absent de la réponse`);

    const pre = r.body.preregistrations ?? {};
    out(`Comptes : ${tally.created} créé(s), ${tally.linked} lié(s), ${tally.skipped.length} ignoré(s)`);
    for (const line of tally.skipped) out(`  ignoré ${line}`);
    for (const line of tally.refused) out(`  non lié ${line}`);
    out(`Préinscriptions : ${Number(pre.created) || 0} créée(s), ${Number(pre.alreadyPresent) || 0} déjà présente(s), ${Number(pre.linkedToPlayer) || 0} rattachée(s) à un joueur`);

    const after = savesSnapshot(db);
    const moved = [];
    for (const [id, v] of before) if (after.get(id) !== v) moved.push(`#${id} ${v} -> ${after.get(id) ?? 'supprimé'}`);
    for (const [id, v] of after) if (!before.has(id)) moved.push(`#${id} nouveau ${v}`);
    if (moved.length) {
      out(`ATTENTION : sauvegardes modifiées pendant l'import (lignes:version) : ${moved.join(' ; ')}`);
    } else {
      out(`Sauvegardes inchangées : ${before.size} compte(s) contrôlé(s) (nombre de lignes et version)`);
    }
    return { dryRun: false, created: tally.created, linked: tally.linked, skipped: tally.skipped, refused: tally.refused, preregistrations: pre, savesOk: moved.length === 0 };
  } finally {
    db.close();
  }
}

function argValue(args, name) {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const dbFile = argValue(args, '--db');
  try {
    const result = await runImport({
      dbFile: dbFile ? resolve(dbFile) : '',
      dryRun: args.includes('--dry-run'),
      url: process.env.KALYOS_IDENTITY_URL || '',
      secret: process.env.KALYOS_IDENTITY_SECRET || '',
    });
    process.exitCode = result.savesOk && !(result.refused?.length) ? 0 : 2;
  } catch (error) {
    console.error(`Erreur : ${error.message}`);
    process.exitCode = 1;
  }
}
