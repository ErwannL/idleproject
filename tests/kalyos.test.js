// Compte unique du studio : le serveur du jeu délègue l'identité à Kalyos (faux serveur Kalyos local).
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../server/app.mjs';
import { openDatabase, accountReferences } from '../server/db.mjs';
import { startFakeKalyos, deadUrl, FAKE_SECRET } from './helpers/fake-kalyos.mjs';

const PASSWORDS = ['motdepasse1', 'nouveaumdp2', 'mauvais-mdp', 'mdpkalyos99', 'autremdp123'];

async function startApp({ db, kalyosIdentityUrl = '', kalyosIdentitySecret = '' } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'idle-kalyos-'));
  const siteDir = join(dir, 'site');
  const webDir = join(dir, 'web');
  mkdirSync(siteDir);
  mkdirSync(webDir);
  writeFileSync(join(siteDir, 'index.html'), '<!doctype html><p>accueil</p>');
  const logs = [];
  const app = createApp({ db, siteDir, webDir, log: (l) => logs.push(l), kalyosIdentityUrl, kalyosIdentitySecret, kalyosTimeoutMs: 1500 });
  const server = createServer(app);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    logs,
    base: `http://127.0.0.1:${server.address().port}`,
    close: async () => {
      server.closeAllConnections?.();
      server.close();
      await once(server, 'close').catch(() => {});
    },
  };
}

async function setup(t, { kalyos = true } = {}) {
  const db = openDatabase(':memory:');
  const fake = await startFakeKalyos();
  const app = await startApp({ db, ...(kalyos ? { kalyosIdentityUrl: fake.url, kalyosIdentitySecret: FAKE_SECRET } : {}) });
  t.after(async () => {
    await app.close();
    await fake.close();
    db.close();
  });
  return { db, fake, app, base: app.base, logs: app.logs };
}

async function call(base, method, path, body, token, headers = {}) {
  const h = { 'Content-Type': 'application/json', ...headers };
  if (token) h.Authorization = `Bearer ${token}`;
  const res = await fetch(base + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

const local = (db, pseudo) => db.prepare('SELECT id, pseudo, guest, kalyos_player_id, password_hash FROM accounts WHERE pseudo = ?').get(pseudo);
const noPasswordIn = (lines) => {
  for (const line of lines) for (const p of PASSWORDS) assert.ok(!line.includes(p), `mot de passe dans le journal : ${line}`);
};
const pushSave = (base, token, version = 0) => call(base, 'PUT', '/api/save', { version, data: JSON.stringify({ lastSaved: 1 + version, gold: 10, level: 1, maxStage: 1 }) }, token);

test('Kalyos : inscription via register, compte local lié, connexion via verify', async (t) => {
  const { db, fake, base, logs } = await setup(t);
  const reg = await call(base, 'POST', '/api/register', { pseudo: 'Ayla_01', password: 'motdepasse1' });
  assert.equal(reg.status, 201);
  assert.deepEqual(Object.keys(reg.body).sort(), ['guest', 'pseudo', 'token']);
  assert.equal(reg.body.guest, false);
  const row = local(db, 'Ayla_01');
  const p = fake.players.find((x) => x.username === 'Ayla_01');
  assert.equal(row.kalyos_player_id, p.id);
  assert.ok(row.password_hash.startsWith('scrypt$'), 'hash local gardé (secours)');
  const regCall = fake.calls.find((c) => c.route === 'register');
  assert.deepEqual(regCall.body, { username: 'Ayla_01', game: 'ascendrya', externalId: String(row.id) });
  assert.ok(regCall.hasPassword);

  const ok = await call(base, 'POST', '/api/login', { pseudo: 'ayla_01', password: 'motdepasse1' });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.pseudo, 'Ayla_01');
  assert.equal(fake.calls.at(-1).route, 'verify');
  assert.deepEqual(fake.calls.at(-1).body, { login: 'ayla_01', game: 'ascendrya' });
  const bad = await call(base, 'POST', '/api/login', { pseudo: 'Ayla_01', password: 'mauvais-mdp' });
  assert.equal(bad.status, 401);
  assert.equal(bad.body.error, "Nom d'utilisateur ou mot de passe incorrect");
  assert.equal((await call(base, 'GET', '/api/account', undefined, ok.body.token)).body.pseudo, 'Ayla_01');
  noPasswordIn(logs);
});

test('Kalyos : 409 si le nom est pris sur Kalyos, 503 si Kalyos est injoignable ou en erreur, rien de créé', async (t) => {
  const { db, fake, base } = await setup(t);
  fake.addPlayer({ username: 'Zed', email: 'zed@example.com', password: 'mdpkalyos99' });
  const taken = await call(base, 'POST', '/api/register', { pseudo: 'zed', password: 'motdepasse1' });
  assert.equal(taken.status, 409);
  assert.equal(taken.body.error, 'Ce nom est déjà pris');
  assert.equal(local(db, 'zed'), undefined);

  fake.state.mode = '500';
  const down = await call(base, 'POST', '/api/register', { pseudo: 'Bora', password: 'motdepasse1' });
  assert.equal(down.status, 503);
  assert.equal(local(db, 'Bora'), undefined);
  fake.state.mode = 'ok';

  const db2 = openDatabase(':memory:');
  const dead = await startApp({ db: db2, kalyosIdentityUrl: await deadUrl(), kalyosIdentitySecret: FAKE_SECRET });
  t.after(async () => { await dead.close(); db2.close(); });
  const unreachable = await call(dead.base, 'POST', '/api/register', { pseudo: 'Bora', password: 'motdepasse1' });
  assert.equal(unreachable.status, 503);
  assert.equal(db2.prepare('SELECT COUNT(*) AS n FROM accounts').get().n, 0, 'rien de créé');
  assert.ok(dead.logs.some((l) => l.includes('Kalyos indisponible')));
  // Les validations locales passent avant Kalyos (mêmes 400 qu'avant).
  assert.equal((await call(base, 'POST', '/api/register', { pseudo: 'a b', password: 'motdepasse1' })).status, 400);
  assert.equal((await call(base, 'POST', '/api/register', { pseudo: 'joueur123456', password: 'motdepasse1' })).status, 400);
});

test('Kalyos : invité -> compte joueur (claim) via register, sauvegarde gardée sur le même compte', async (t) => {
  const { db, fake, base } = await setup(t);
  const guest = await call(base, 'POST', '/api/guest', {});
  assert.equal(guest.status, 201);
  assert.equal(fake.calls.length, 0, 'invité : aucun appel à Kalyos');
  assert.equal((await pushSave(base, guest.body.token)).status, 200);
  const id = local(db, guest.body.pseudo).id;

  fake.addPlayer({ username: 'Pris', password: 'mdpkalyos99' });
  const taken = await call(base, 'POST', '/api/account/claim', { pseudo: 'Pris', password: 'motdepasse1' }, guest.body.token);
  assert.equal(taken.status, 409);
  assert.equal(local(db, guest.body.pseudo).guest, 1, 'toujours invité');

  fake.state.mode = '500';
  assert.equal((await call(base, 'POST', '/api/account/claim', { pseudo: 'Nala', password: 'motdepasse1' }, guest.body.token)).status, 503);
  assert.equal(local(db, guest.body.pseudo).guest, 1);
  fake.state.mode = 'ok';

  const claim = await call(base, 'POST', '/api/account/claim', { pseudo: 'Nala', password: 'motdepasse1' }, guest.body.token);
  assert.equal(claim.status, 200);
  assert.deepEqual(claim.body, { pseudo: 'Nala', guest: false });
  const row = local(db, 'Nala');
  assert.equal(row.id, id);
  assert.equal(row.guest, 0);
  assert.equal(row.kalyos_player_id, fake.players.find((p) => p.username === 'Nala').id);
  assert.ok(fake.links.some((l) => l.externalId === String(id) && l.game === 'ascendrya'));
  const save = await call(base, 'GET', '/api/save', undefined, guest.body.token);
  assert.equal(save.body.version, 1, 'session et sauvegarde inchangées');
});

test('Kalyos : connexion par e-mail d\'un compte créé sur Kalyos -> compte local créé et lié', async (t) => {
  const { db, fake, base, logs } = await setup(t);
  const p = fake.addPlayer({ username: 'Zed', email: 'Zed@Example.com', password: 'mdpkalyos99' });
  const first = await call(base, 'POST', '/api/login', { pseudo: 'zed@example.com', password: 'mdpkalyos99' });
  assert.equal(first.status, 200);
  assert.equal(first.body.pseudo, 'Zed');
  assert.equal(first.body.guest, false);
  const row = local(db, 'Zed');
  assert.equal(row.kalyos_player_id, p.id);
  assert.ok(fake.links.some((l) => l.playerId === p.id && l.externalId === String(row.id)), 'lien (game, externalId) créé');
  const again = await call(base, 'POST', '/api/login', { pseudo: 'Zed', password: 'mdpkalyos99' });
  assert.equal(again.status, 200);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM accounts').get().n, 1, 'même compte à la connexion suivante');
  noPasswordIn(logs);
});

test('Kalyos : repli sur la vérification locale si Kalyos est injoignable ou en 5xx, hash local remis à jour', async (t) => {
  const { db, fake, base, logs } = await setup(t);
  const reg = await call(base, 'POST', '/api/register', { pseudo: 'Ayla', password: 'motdepasse1' });
  assert.equal(reg.status, 201);
  // Mot de passe changé sur Kalyos : la connexion via Kalyos remet à jour le hash local.
  fake.players.find((x) => x.username === 'Ayla').password = 'nouveaumdp2';
  assert.equal((await call(base, 'POST', '/api/login', { pseudo: 'Ayla', password: 'nouveaumdp2' })).status, 200);

  fake.state.mode = '500';
  const fallback = await call(base, 'POST', '/api/login', { pseudo: 'Ayla', password: 'nouveaumdp2' });
  assert.equal(fallback.status, 200, 'dernier mot de passe connu accepté en local');
  assert.equal((await call(base, 'POST', '/api/login', { pseudo: 'Ayla', password: 'motdepasse1' })).status, 401, 'ancien mot de passe refusé');
  assert.ok(logs.some((l) => l.includes('Kalyos indisponible') && l.includes('vérification locale')), 'repli journalisé');

  fake.state.mode = 'ok';
  const dead = await startApp({ db, kalyosIdentityUrl: await deadUrl(), kalyosIdentitySecret: FAKE_SECRET });
  t.after(() => dead.close());
  assert.equal((await call(dead.base, 'POST', '/api/login', { pseudo: 'Ayla', password: 'nouveaumdp2' })).status, 200);
  assert.equal((await call(dead.base, 'POST', '/api/login', { pseudo: 'Ayla', password: 'mauvais-mdp' })).status, 401);
  assert.ok(dead.logs.some((l) => /connexion : Kalyos indisponible \(verify : injoignable\), vérification locale/.test(l)));
  // Secret refusé par Kalyos : traité comme une panne (repli), jamais comme un mauvais mot de passe.
  fake.state.mode = 'badsecret';
  assert.equal((await call(base, 'POST', '/api/login', { pseudo: 'Ayla', password: 'nouveaumdp2' })).status, 200);
  noPasswordIn([...logs, ...dead.logs]);
});

test('Kalyos : compte local pas encore importé, homonyme Kalyos', async (t) => {
  const { db, fake, base } = await setup(t);
  // Compte créé avant la mise en service de Kalyos (même base, serveur sans Kalyos).
  const old = await startApp({ db });
  t.after(() => old.close());
  const reg = await call(old.base, 'POST', '/api/register', { pseudo: 'Ancien', password: 'motdepasse1' });
  assert.equal(reg.status, 201);
  assert.equal(local(db, 'Ancien').kalyos_player_id, null);
  // Kalyos ne le connaît pas : 401 côté Kalyos, connexion locale gardée.
  assert.equal((await call(base, 'POST', '/api/login', { pseudo: 'Ancien', password: 'motdepasse1' })).status, 200);
  assert.equal((await call(base, 'POST', '/api/login', { pseudo: 'Ancien', password: 'mauvais-mdp' })).status, 401);

  // Un autre joueur prend « Ancien » sur Kalyos : il ne récupère pas la partie du compte local.
  fake.addPlayer({ username: 'Ancien', password: 'autremdp123' });
  const intruder = await call(base, 'POST', '/api/login', { pseudo: 'Ancien', password: 'autremdp123' });
  assert.equal(intruder.status, 409);
  assert.equal(local(db, 'Ancien').kalyos_player_id, null);
  // Même nom et même mot de passe des deux côtés : c'est le même joueur, le compte est lié.
  fake.players.find((p) => p.username === 'Ancien').password = 'motdepasse1';
  assert.equal((await call(base, 'POST', '/api/login', { pseudo: 'Ancien', password: 'motdepasse1' })).status, 200);
  assert.equal(local(db, 'Ancien').kalyos_player_id, fake.players.find((p) => p.username === 'Ancien').id);
});

test('Kalyos : changement de nom via rename (409, 503), suppression avec unlink', async (t) => {
  const { db, fake, base, logs } = await setup(t);
  const { token } = (await call(base, 'POST', '/api/register', { pseudo: 'Ayla', password: 'motdepasse1' })).body;
  const p = fake.players.find((x) => x.username === 'Ayla');
  fake.addPlayer({ username: 'Pris', password: 'mdpkalyos99' });

  assert.equal((await call(base, 'PUT', '/api/account/pseudo', { pseudo: 'Ayla2', password: 'mauvais-mdp' }, token)).status, 401);
  const taken = await call(base, 'PUT', '/api/account/pseudo', { pseudo: 'Pris', password: 'motdepasse1' }, token);
  assert.equal(taken.status, 409);
  assert.equal(taken.body.error, 'Ce nom est déjà pris');
  fake.state.mode = '500';
  assert.equal((await call(base, 'PUT', '/api/account/pseudo', { pseudo: 'Ayla2', password: 'motdepasse1' }, token)).status, 503);
  assert.equal(local(db, 'Ayla').pseudo, 'Ayla', 'rien de changé');
  fake.state.mode = 'ok';
  const renamed = await call(base, 'PUT', '/api/account/pseudo', { pseudo: 'Ayla2', password: 'motdepasse1' }, token);
  assert.equal(renamed.status, 200);
  assert.deepEqual(renamed.body, { pseudo: 'Ayla2', guest: false });
  assert.equal(p.username, 'Ayla2');
  assert.deepEqual(fake.calls.findLast((c) => c.route === 'rename').body, { playerId: p.id, username: 'Ayla2' });

  // Mot de passe changé sur Kalyos depuis la dernière connexion : accepté pour la suppression (même joueur).
  p.password = 'nouveaumdp2';
  assert.equal((await pushSave(base, token)).status, 200);
  const id = local(db, 'Ayla2').id;
  assert.equal((await call(base, 'DELETE', '/api/account', { password: 'mauvais-mdp' }, token)).status, 401);
  const del = await call(base, 'DELETE', '/api/account', { password: 'nouveaumdp2' }, token);
  assert.equal(del.status, 204);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM accounts WHERE id = ?').get(id).n, 0);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM saves WHERE account_id = ?').get(id).n, 0);
  assert.ok(fake.calls.some((c) => c.route === 'unlink' && c.body.playerId === p.id && c.body.game === 'ascendrya'));
  assert.equal(fake.links.filter((l) => l.playerId === p.id).length, 0);
  assert.ok(fake.players.includes(p) && !p.deleted, 'le compte Kalyos reste');
  noPasswordIn(logs);
});

test('player-deleted : 503 sans configuration, 401 si secret faux, cascade, idempotent, admins intacts', async (t) => {
  const off = await setup(t, { kalyos: false });
  const r503 = await call(off.base, 'POST', '/api/internal/kalyos/player-deleted', { playerId: 'x' }, FAKE_SECRET);
  assert.equal(r503.status, 503);
  assert.deepEqual(r503.body, { error: 'not_configured' });

  const { db, fake, base } = await setup(t);
  // Table d'une ancienne version, sans ON DELETE CASCADE : la suppression doit quand même passer.
  db.exec('CREATE TABLE legacy_notes (account_id INTEGER NOT NULL REFERENCES accounts(id), note TEXT)');
  db.prepare("INSERT INTO admin_users (username, password_hash, must_change, created_at) VALUES ('erwann', 'x', 0, 1)").run();
  const a = (await call(base, 'POST', '/api/register', { pseudo: 'Ayla', password: 'motdepasse1' })).body;
  const b = (await call(base, 'POST', '/api/register', { pseudo: 'Bora', password: 'motdepasse1' })).body;
  const idA = local(db, 'Ayla').id;
  const idB = local(db, 'Bora').id;
  await pushSave(base, a.token);
  await pushSave(base, b.token);
  db.prepare("INSERT INTO world_scores (account_id, unit, damage, stars, level, at) VALUES (?, 'hero', 1, 1, 1, 1)").run(idA);
  db.prepare("INSERT INTO friendships (requester_id, addressee_id, status, created_at) VALUES (?, ?, 'accepted', 1)").run(idB, idA);
  db.prepare("INSERT INTO guilds (id, name, emblem, created_at) VALUES (1, 'Guilde', 'x', 1)").run();
  db.prepare("INSERT INTO guild_members (account_id, guild_id, role, joined_at) VALUES (?, 1, 'leader', 1)").run(idA);
  db.prepare("INSERT INTO wb_scores (account_id, mode, period, day, damage, at) VALUES (?, 'global', 'p', 'd', 1, 1)").run(idA);
  db.prepare('INSERT INTO legacy_notes (account_id, note) VALUES (?, ?)').run(idA, 'n');
  const count = (id) => accountReferences(db).reduce((n, { table, column }) => n + db.prepare(`SELECT COUNT(*) AS n FROM "${table}" WHERE "${column}" = ?`).get(id).n, 0);
  const initial = count(idA);
  assert.ok(initial >= 7, 'données rattachées à Ayla dans plusieurs tables');
  const refs = accountReferences(db).map((r) => `${r.table}.${r.column}`);
  for (const ref of ['saves.account_id', 'sessions.account_id', 'activity.account_id', 'world_scores.account_id', 'friendships.requester_id', 'friendships.addressee_id', 'guild_members.account_id', 'wb_scores.account_id', 'legacy_notes.account_id']) {
    assert.ok(refs.includes(ref), `référence lue dans la base : ${ref}`);
  }
  assert.ok(!refs.some((r) => r.startsWith('admin_users.')));

  const playerId = local(db, 'Ayla').kalyos_player_id;
  const path = '/api/internal/kalyos/player-deleted';
  assert.equal((await call(base, 'POST', path, { playerId })).status, 401);
  const wrong = await call(base, 'POST', path, { playerId }, 'mauvais-secret');
  assert.equal(wrong.status, 401);
  assert.deepEqual(wrong.body, { error: 'unauthorized' });
  assert.equal((await call(base, 'POST', path, {}, FAKE_SECRET)).status, 400);
  assert.equal(count(idA), initial, 'rien de supprimé sans le bon secret');

  const done = await call(base, 'POST', path, { playerId }, FAKE_SECRET);
  assert.equal(done.status, 200);
  assert.deepEqual(done.body, { deleted: 1 });
  assert.equal(local(db, 'Ayla'), undefined);
  assert.equal(count(idA), 0, 'cascade complète, sauvegardes comprises');
  assert.equal((await call(base, 'GET', '/api/save', undefined, a.token)).status, 401, 'session supprimée');
  assert.equal(count(idB) > 0, true, 'les autres comptes sont intacts');
  assert.equal((await call(base, 'GET', '/api/save', undefined, b.token)).body.version, 1);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM admin_users').get().n, 1);
  const again = await call(base, 'POST', path, { playerId }, FAKE_SECRET);
  assert.deepEqual(again.body, { deleted: 0 }, 'idempotent');
  assert.equal(fake.calls.filter((c) => c.route === 'unlink').length, 0, 'Kalyos supprime lui-même : pas de unlink');
});

test('sans Kalyos : aucune requête sortante, routes inchangées', async (t) => {
  const { fake, base, db } = await setup(t, { kalyos: false });
  const reg = await call(base, 'POST', '/api/register', { pseudo: 'Ayla', password: 'motdepasse1' });
  assert.equal(reg.status, 201);
  assert.equal((await call(base, 'POST', '/api/login', { pseudo: 'Ayla', password: 'motdepasse1' })).status, 200);
  assert.equal((await call(base, 'PUT', '/api/account/pseudo', { pseudo: 'Ayla2', password: 'motdepasse1' }, reg.body.token)).status, 200);
  assert.equal((await call(base, 'DELETE', '/api/account', { password: 'motdepasse1' }, reg.body.token)).status, 204);
  assert.equal(fake.calls.length, 0);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM accounts WHERE kalyos_player_id IS NOT NULL').get().n, 0);
});

test('Kalyos : compte du jeu effacé sans que Kalyos ait retiré le lien -> la connexion recrée un compte et refait le lien', async (t) => {
  const { db, fake, base, logs } = await setup(t);
  const p = fake.addPlayer({ username: 'Ghost', email: 'ghost@example.com', password: 'mdpkalyos99' });
  assert.equal((await call(base, 'POST', '/api/login', { pseudo: 'Ghost', password: 'mdpkalyos99' })).status, 200);
  assert.ok(local(db, 'Ghost'));
  // Un autre compte créé ensuite : le compte recréé n'aura pas le même identifiant (sinon l'ancien lien resterait valable).
  db.prepare("INSERT INTO accounts (pseudo, password_hash, created_at) VALUES ('Filler', '', 0)").run();
  // Effacement côté jeu seulement (ex. player-deleted reçu, puis échec de la suppression chez Kalyos).
  const del = await call(base, 'POST', '/api/internal/kalyos/player-deleted', { playerId: p.id }, FAKE_SECRET);
  assert.equal(del.status, 200);
  assert.equal(local(db, 'Ghost'), undefined);
  const again = await call(base, 'POST', '/api/login', { pseudo: 'Ghost', password: 'mdpkalyos99' });
  assert.equal(again.status, 200);
  const row = local(db, 'Ghost');
  assert.equal(row.kalyos_player_id, p.id);
  assert.deepEqual(fake.links.filter((l) => l.playerId === p.id).map((l) => l.externalId), [String(row.id)]);
  assert.ok(logs.some((l) => /ancien lien Kalyos périmé retiré/.test(l)));
  noPasswordIn(logs);
});
