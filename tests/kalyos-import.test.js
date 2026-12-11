// tools/kalyos-import.mjs : import des comptes joueurs et des préinscriptions dans Kalyos (faux /import local).
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from '../server/db.mjs';
import { hashPassword } from '../server/app.mjs';
import { startFakeKalyos, deadUrl, FAKE_SECRET } from './helpers/fake-kalyos.mjs';

const run = promisify(execFile);
const SCRIPT = fileURLToPath(new URL('../tools/kalyos-import.mjs', import.meta.url));

async function script(args, env = {}) {
  const clean = { ...process.env };
  delete clean.KALYOS_IDENTITY_URL;
  delete clean.KALYOS_IDENTITY_SECRET;
  try {
    const r = await run(process.execPath, ['--disable-warning=ExperimentalWarning', SCRIPT, ...args], { env: { ...clean, ...env } });
    return { code: 0, out: r.stdout + r.stderr };
  } catch (e) {
    return { code: e.code, out: (e.stdout ?? '') + (e.stderr ?? '') };
  }
}

// Base de test : 2 comptes joueurs (dont un en conflit de nom sur Kalyos), 1 invité, 1 admin, 2 préinscriptions.
async function makeDb() {
  const file = join(mkdtempSync(join(tmpdir(), 'kalyos-import-')), 'games.sqlite');
  const db = openDatabase(file);
  const hash = await hashPassword('motdepasse1');
  const add = db.prepare('INSERT INTO accounts (pseudo, password_hash, created_at, last_seen_at, guest) VALUES (?, ?, ?, ?, ?)');
  const ayla = Number(add.run('Ayla', hash, 1000, 2000, 0).lastInsertRowid);
  const bora = Number(add.run('Bora', hash, 1100, null, 0).lastInsertRowid);
  const guest = Number(add.run('joueur123456', '', 1200, 1300, 1).lastInsertRowid);
  const save = db.prepare("INSERT INTO saves (account_id, data, version, updated_at) VALUES (?, '{}', ?, 1)");
  save.run(ayla, 7);
  save.run(guest, 3);
  db.prepare("INSERT INTO admin_users (username, password_hash, must_change, created_at) VALUES ('erwann', 'scrypt$admin', 0, 1)").run();
  db.prepare("INSERT INTO preregistrations (email, consent_version, consent_at, confirmed_at, lang) VALUES ('alice@example.com', '2026-10-31', 10, 20, 'fr')").run();
  db.prepare("INSERT INTO preregistrations (email, consent_version, consent_at, lang) VALUES ('bob@example.com', '2026-10-31', 11, 'en')").run();
  // Base « de prod » d'avant la mise à jour : pas encore de colonne kalyos_player_id.
  db.exec('DROP INDEX accounts_kalyos_player_id; ALTER TABLE accounts DROP COLUMN kalyos_player_id');
  db.close();
  return { file, ids: { ayla, bora, guest } };
}

const snapshot = (file) => {
  const db = openDatabase(file);
  try {
    return {
      accounts: db.prepare('SELECT id, pseudo, password_hash, guest, kalyos_player_id FROM accounts ORDER BY id').all().map((r) => ({ ...r })),
      saves: db.prepare('SELECT account_id, version FROM saves ORDER BY account_id').all().map((r) => ({ ...r })),
      admins: db.prepare('SELECT * FROM admin_users').all().map((r) => ({ ...r })),
    };
  } finally {
    db.close();
  }
};

test('import --dry-run : affiche sans hash ni e-mail en clair, n\'appelle pas Kalyos, n\'écrit rien', async (t) => {
  const fake = await startFakeKalyos();
  t.after(() => fake.close());
  const { file } = await makeDb();
  const bytes = readFileSync(file);
  const r = await script(['--db', file, '--dry-run'], { KALYOS_IDENTITY_URL: fake.url, KALYOS_IDENTITY_SECRET: FAKE_SECRET });
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /2 compte\(s\) joueur\(s\) · 2 préinscription\(s\)/);
  assert.match(r.out, /#1 Ayla/);
  assert.match(r.out, /#2 Bora/);
  assert.doesNotMatch(r.out, /joueur123456|erwann/, 'ni invité ni admin');
  assert.doesNotMatch(r.out, /scrypt\$|alice@example\.com|bob@example\.com/, 'aucun hash, aucun e-mail en clair');
  assert.equal(fake.calls.length, 0);
  assert.ok(readFileSync(file).equals(bytes), 'base inchangée octet pour octet');
});

test('import : comptes joueurs et préinscriptions envoyés, liens écrits, bilan, sauvegardes contrôlées, idempotent', async (t) => {
  const fake = await startFakeKalyos();
  t.after(() => fake.close());
  const { file, ids } = await makeDb();
  fake.addPlayer({ username: 'bora', email: 'bob@example.com', password: 'autremdp123' }); // homonyme déjà sur Kalyos
  const env = { KALYOS_IDENTITY_URL: fake.url, KALYOS_IDENTITY_SECRET: FAKE_SECRET };
  const before = snapshot(file);

  const first = await script(['--db', file], env);
  assert.equal(first.code, 0, first.out);
  const sent = fake.calls.find((c) => c.route === 'import').body;
  assert.equal(sent.game, 'ascendrya');
  assert.deepEqual(sent.accounts.map((a) => a.externalId), [String(ids.ayla), String(ids.bora)], 'guest = 0 seulement');
  assert.ok(sent.accounts[0].passwordHash.startsWith('scrypt$16384$'), 'hash scrypt transmis tel quel');
  assert.deepEqual(Object.keys(sent.accounts[0]).sort(), ['createdAt', 'externalId', 'lastSeenAt', 'passwordHash', 'username']);
  assert.deepEqual(sent.preregistrations.map((p) => [p.email, p.confirmedAt]), [['alice@example.com', 20], ['bob@example.com', null]]);
  assert.match(first.out, /Comptes : 1 créé\(s\), 0 lié\(s\), 1 ignoré\(s\)/);
  assert.match(first.out, /ignoré #2 Bora : username_conflict/);
  assert.match(first.out, /Préinscriptions : 2 créée\(s\), 0 déjà présente\(s\), 1 rattachée\(s\) à un joueur/);
  assert.match(first.out, /Sauvegardes inchangées : 3 compte\(s\) contrôlé\(s\)/);
  assert.doesNotMatch(first.out, /scrypt\$|alice@example\.com/);

  const mid = snapshot(file);
  const aylaPlayer = fake.links.find((l) => l.externalId === String(ids.ayla)).playerId;
  assert.equal(mid.accounts.find((a) => a.id === ids.ayla).kalyos_player_id, aylaPlayer);
  assert.equal(mid.accounts.find((a) => a.id === ids.bora).kalyos_player_id, null, 'conflit : rien de lié');
  assert.equal(mid.accounts.find((a) => a.id === ids.guest).kalyos_player_id, null);
  assert.deepEqual(mid.saves, before.saves);
  assert.deepEqual(mid.admins, before.admins, 'admin_users intact');
  assert.deepEqual(mid.accounts.map((a) => [a.pseudo, a.password_hash, a.guest]), before.accounts.map((a) => [a.pseudo, a.password_hash, a.guest]));

  const second = await script(['--db', file], env);
  assert.equal(second.code, 0, second.out);
  assert.match(second.out, /Comptes : 0 créé\(s\), 1 lié\(s\), 1 ignoré\(s\)/);
  assert.match(second.out, /Préinscriptions : 0 créée\(s\), 2 déjà présente\(s\)/);
  assert.equal(fake.players.filter((p) => p.username === 'Ayla').length, 1, 'aucun doublon côté Kalyos');
  assert.deepEqual(snapshot(file), mid, 'relance sans effet');
});

test('import : URL et secret obligatoires (environnement), Kalyos injoignable ou secret refusé -> rien d\'écrit', async (t) => {
  const fake = await startFakeKalyos();
  t.after(() => fake.close());
  const { file } = await makeDb();
  const before = readFileSync(file);
  const missing = await script(['--db', file]);
  assert.equal(missing.code, 1);
  assert.match(missing.out, /KALYOS_IDENTITY_URL et KALYOS_IDENTITY_SECRET/);
  const dead = await script(['--db', file], { KALYOS_IDENTITY_URL: await deadUrl(), KALYOS_IDENTITY_SECRET: FAKE_SECRET });
  assert.equal(dead.code, 1);
  assert.match(dead.out, /rien n'est écrit/);
  const bad = await script(['--db', file], { KALYOS_IDENTITY_URL: fake.url, KALYOS_IDENTITY_SECRET: 'mauvais-secret' });
  assert.equal(bad.code, 1);
  assert.match(bad.out, /secret refusé/);
  assert.doesNotMatch(bad.out, /mauvais-secret/);
  const db = openDatabase(file);
  t.after(() => db.close());
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM accounts WHERE kalyos_player_id IS NOT NULL').get().n, 0);
  assert.ok(before.length > 0);
  assert.equal((await script([])).code, 1, '--db obligatoire');
});

test('import : une sauvegarde modifiée pendant l\'import est signalée (code 2)', async (t) => {
  const fake = await startFakeKalyos();
  t.after(() => fake.close());
  const { file, ids } = await makeDb();
  // Le faux Kalyos « joue » une synchronisation pendant l'import.
  const db = openDatabase(file);
  t.after(() => db.close());
  const timer = setInterval(() => { try { db.prepare('UPDATE saves SET version = version + 1 WHERE account_id = ?').run(ids.ayla); } catch { /* base occupée */ } }, 5);
  fake.state.delayMs = 300;
  const r = await script(['--db', file], { KALYOS_IDENTITY_URL: fake.url, KALYOS_IDENTITY_SECRET: FAKE_SECRET });
  clearInterval(timer);
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, new RegExp(`ATTENTION : sauvegardes modifiées pendant l'import .*#${ids.ayla} 1:\\d+ -> 1:\\d+`));
});
