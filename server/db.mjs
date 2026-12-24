// Base SQLite (node:sqlite, intégré à Node 22 : aucune dépendance native).
// Tables : comptes, sessions, sauvegardes de parties, préinscriptions.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { ensureSiteStatsSchema } from './sitestats.mjs'; // mesure d'audience du site (tables site_*, colonnes s_* des préinscriptions)

const SCHEMA = `
CREATE TABLE IF NOT EXISTS accounts (
  id INTEGER PRIMARY KEY,
  pseudo TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  last_seen_at INTEGER
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS saves (
  account_id INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  data TEXT NOT NULL,
  version INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  level INTEGER NOT NULL DEFAULT 0,
  max_stage INTEGER NOT NULL DEFAULT 0,
  gold REAL NOT NULL DEFAULT 0,
  gems INTEGER NOT NULL DEFAULT 0,
  kills INTEGER NOT NULL DEFAULT 0,
  bosses_defeated INTEGER NOT NULL DEFAULT 0
);
-- Activité par jour (v9.1.1) : un ping ≈ une minute de jeu (synchronisation toutes les minutes).
CREATE TABLE IF NOT EXISTS activity (
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  pings INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (account_id, day)
);
CREATE TABLE IF NOT EXISTS admin_users (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  must_change INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  last_login_at INTEGER
);
-- v9.1.3 (doc4 lot 7) : meilleur score par perso (mode monde, 60 s), extrait et validé de la sauvegarde envoyée.
CREATE TABLE IF NOT EXISTS world_scores (
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  unit TEXT NOT NULL,
  damage REAL NOT NULL,
  stars INTEGER NOT NULL,
  level INTEGER NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (account_id, unit)
);
-- Amis (v9.1.6) : une ligne par demande ; status 'pending' puis 'accepted'. Supprimée au refus ou au retrait.
CREATE TABLE IF NOT EXISTS friendships (
  requester_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  addressee_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL,
  PRIMARY KEY (requester_id, addressee_id)
);
CREATE INDEX IF NOT EXISTS friendships_addressee ON friendships (addressee_id);
CREATE TABLE IF NOT EXISTS preregistrations (
  email TEXT PRIMARY KEY,
  consent_version TEXT NOT NULL,
  consent_at INTEGER NOT NULL
);
`;

// Ajoute une colonne absente (migration légère d'une base déjà en place).
function addColumnIfMissing(db, table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some((c) => c.name === column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}

export function openDatabase(file) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
  db.exec(SCHEMA);
  addColumnIfMissing(db, 'accounts', 'last_seen_at', 'INTEGER');
  addColumnIfMissing(db, 'accounts', 'listed', 'INTEGER NOT NULL DEFAULT 1');
  for (const col of ['level', 'max_stage', 'kills', 'bosses_defeated']) addColumnIfMissing(db, 'saves', col, 'INTEGER NOT NULL DEFAULT 0');
  addColumnIfMissing(db, 'saves', 'gold', 'REAL NOT NULL DEFAULT 0');
  // v9.1.1 : comptes invités « joueurXXXXXX », plateforme et version du jeu, date de création du compte joueur.
  addColumnIfMissing(db, 'accounts', 'guest', 'INTEGER NOT NULL DEFAULT 0');
  addColumnIfMissing(db, 'accounts', 'platform', 'TEXT');
  addColumnIfMissing(db, 'accounts', 'game_version', 'TEXT');
  addColumnIfMissing(db, 'accounts', 'claimed_at', 'INTEGER');
  // v10.8 (site) : parrainage de la préinscription. ref = code court du préinscrit, referrer = code du parrain,
  // confirm_token / confirmed_at = confirmation de l'email (un filleul ne compte qu'une fois confirmé), ip_hash = anti-autoparrainage.
  for (const col of ['ref', 'referrer', 'confirm_token', 'ip_hash', 'utm_source']) addColumnIfMissing(db, 'preregistrations', col, 'TEXT');
  addColumnIfMissing(db, 'preregistrations', 'confirmed_at', 'INTEGER');
  // Emails : langue de l'inscrit, date du dernier email de confirmation, dernier email « un ami t'a rejoint ».
  addColumnIfMissing(db, 'preregistrations', 'lang', 'TEXT');
  // Préinscrits d'avant l'enregistrement de la langue (tous inscrits sur le site en français) : langue « fr ». Toute nouvelle
  // préinscription reçoit « fr » ou « en » ; sans effet une fois faite.
  db.exec("UPDATE preregistrations SET lang = 'fr' WHERE lang IS NULL OR lang = ''");
  for (const col of ['mailed_at', 'friend_mailed_at']) addColumnIfMissing(db, 'preregistrations', col, 'INTEGER');
  addColumnIfMissing(db, 'preregistrations', 'mail_count', 'INTEGER NOT NULL DEFAULT 0'); // emails de confirmation déjà envoyés
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS preregistrations_ref ON preregistrations (ref)');
  addColumnIfMissing(db, 'saves', 'gems', 'INTEGER NOT NULL DEFAULT 0');
  // v9.1.3 : temps de jeu cumulé de la dernière sauvegarde (refus d'une partie plus ancienne, survit aux renaissances).
  addColumnIfMissing(db, 'saves', 'play_seconds', 'REAL NOT NULL DEFAULT 0');
  // v9.1.6 : statistiques du classement.
  for (const col of ['rebirths', 'tower_best']) addColumnIfMissing(db, 'saves', col, 'INTEGER NOT NULL DEFAULT 0');
  addColumnIfMissing(db, 'saves', 'gold_earned', 'REAL NOT NULL DEFAULT 0');
  // v9.1.7 : classements de temps (0 = inconnu) ; first_zone = JSON { monde: secondes de jeu au premier passage }.
  for (const col of ['best_rebirth', 'best_transcend']) addColumnIfMissing(db, 'saves', col, 'REAL NOT NULL DEFAULT 0');
  addColumnIfMissing(db, 'saves', 'first_zone', "TEXT NOT NULL DEFAULT '{}'");
  ensureKalyosSchema(db);
  ensureSiteStatsSchema(db);
  return db;
}

// Compte unique du studio (Kalyos) : identifiant du joueur Kalyos lié au compte, unique quand il est renseigné.
// Aussi appelé par tools/kalyos-import.mjs (sans les autres migrations).
export function ensureKalyosSchema(db) {
  addColumnIfMissing(db, 'accounts', 'kalyos_player_id', 'TEXT');
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS accounts_kalyos_player_id ON accounts (kalyos_player_id) WHERE kalyos_player_id IS NOT NULL');
}

// Colonnes qui désignent un compte joueur, lues dans la base réelle (et pas dans le schéma ci-dessus) : toute clé
// étrangère vers accounts(id), plus toute colonne « account_id » sans clé étrangère (table créée par une ancienne
// version). admin_users n'a aucun lien avec accounts : jamais concerné.
export function accountReferences(db) {
  const refs = [];
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name != 'accounts'").all();
  for (const { name } of tables) {
    const quoted = `"${name.replaceAll('"', '""')}"`;
    const cols = new Set();
    for (const fk of db.prepare(`PRAGMA foreign_key_list(${quoted})`).all()) {
      if (String(fk.table).toLowerCase() === 'accounts' && (fk.to === null || fk.to === 'id')) cols.add(fk.from);
    }
    if (db.prepare(`PRAGMA table_info(${quoted})`).all().some((c) => c.name === 'account_id')) cols.add('account_id');
    for (const column of cols) refs.push({ table: name, column });
  }
  return refs;
}

// Supprime un compte et tout ce qui s'y rattache, table par table, dans une transaction : le résultat ne dépend ni de
// la présence de ON DELETE CASCADE dans la table réelle, ni de PRAGMA foreign_keys. Renvoie le nombre de comptes
// supprimés (0 ou 1).
export function deleteAccountCascade(db, accountId) {
  const refs = accountReferences(db);
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const { table, column } of refs) {
      db.prepare(`DELETE FROM "${table.replaceAll('"', '""')}" WHERE "${column.replaceAll('"', '""')}" = ?`).run(accountId);
    }
    const n = Number(db.prepare('DELETE FROM accounts WHERE id = ?').run(accountId).changes);
    db.exec('COMMIT');
    return n;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
