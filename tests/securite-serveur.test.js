// Sécurité du serveur public : adresses illisibles, limites de tentatives derrière un proxy, en-têtes des pages.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import { createServer, request } from 'node:http';
import { connect } from 'node:net';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LIMITS, clientIp, createApp, createRateLimiter, hashPassword, networkOf } from '../server/app.mjs';
import { openDatabase } from '../server/db.mjs';

const PASSWORD = 'mot-de-passe-admin';
const adminPasswordHash = await hashPassword(PASSWORD);

async function setup(extra = {}) {
  const db = openDatabase(':memory:');
  const logs = [];
  const app = createApp({ db, siteDir: 'site', webDir: '', adminPasswordHash, log: (l) => logs.push(l), ...extra });
  const pending = [];
  const server = createServer((req, res) => { pending.push(app(req, res)); });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  return {
    db, logs, pending, port, base: `http://127.0.0.1:${port}`,
    close: async () => { server.closeAllConnections(); server.close(); await once(server, 'close').catch(() => {}); db.close(); },
  };
}

// Requête écrite telle quelle : fetch corrigerait l'adresse avant de l'envoyer.
function raw(port, target) {
  return new Promise((resolve, reject) => {
    const socket = connect(port, '127.0.0.1', () => socket.write(`GET ${target} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`));
    let text = '';
    socket.on('data', (d) => { text += d; });
    socket.on('end', () => resolve(Number(text.split(' ')[1])));
    socket.on('error', reject);
  });
}

test('une adresse illisible reçoit une réponse et n\'arrête jamais le serveur', async (t) => {
  const s = await setup();
  t.after(() => s.close());
  for (const target of ['//', '///', '//x:99999/', 'http://[', '/%', '/assets/%zz', '/%00', '*']) {
    const status = await raw(s.port, target);
    assert.ok(status >= 200 && status < 500, `${target} → ${status}`);
  }
  await Promise.all(s.pending); // une seule promesse rejetée ici arrêterait le processus en production
  assert.equal((await fetch(`${s.base}/api/health`)).status, 200);
});

test('adresse du visiteur : la fin de X-Forwarded-For fait foi, le début peut être inventé', () => {
  const req = (forwarded, remoteAddress = '127.0.0.1') => ({ headers: forwarded === undefined ? {} : { 'x-forwarded-for': forwarded }, socket: { remoteAddress } });
  assert.equal(clientIp(req('203.0.113.7'), true), '203.0.113.7');
  assert.equal(clientIp(req('1.1.1.1, 203.0.113.7'), true), '203.0.113.7', 'début inventé par le visiteur');
  assert.equal(clientIp(req('1.1.1.1, 203.0.113.7, 127.0.0.1'), true), '203.0.113.7', 'relais local sauté');
  assert.equal(clientIp(req('::ffff:203.0.113.7'), true), '203.0.113.7');
  assert.equal(clientIp(req('203.0.113.7, n\'importe quoi'), true), '127.0.0.1', 'valeur illisible : adresse de la connexion');
  assert.equal(clientIp(req(undefined, '::ffff:198.51.100.4'), true), '198.51.100.4');
  assert.equal(clientIp(req('203.0.113.7', '198.51.100.4'), false), '198.51.100.4', 'sans proxy de confiance : en-tête ignoré');
});

test('limites en IPv6 : tout le réseau /64 d\'un abonné compte pour un', () => {
  assert.equal(networkOf('2001:db8:1:2:aaaa::1'), networkOf('2001:0db8:0001:0002:bbbb:cccc:dddd:eeee'));
  assert.notEqual(networkOf('2001:db8:1:2::1'), networkOf('2001:db8:1:3::1'));
  assert.equal(networkOf('2001:db8::1'), '2001:db8:0:0::/64');
  assert.equal(networkOf('::1'), '0:0:0:0::/64');
  assert.equal(networkOf('203.0.113.7'), '203.0.113.7');
});

test('connexion admin : inventer X-Forwarded-For ne contourne plus la limite', async (t) => {
  const s = await setup({ trustProxy: true });
  t.after(() => s.close());
  const login = (password, forwarded) => fetch(`${s.base}/api/admin/login`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': forwarded }, body: JSON.stringify({ username: 'erwann', password }) }).then((r) => r.status);
  for (let i = 0; i < LIMITS.authAttempts.max; i++) assert.equal(await login('mauvais', `10.0.0.${i}, 203.0.113.7`), 401);
  assert.equal(await login(PASSWORD, '10.9.9.9, 203.0.113.7'), 429);
  assert.equal(await login(PASSWORD, '198.51.100.4'), 200, 'les autres ne sont pas bloqués');
});

test('connexion admin : un compte visé depuis beaucoup d\'adresses est bloqué, sauf là où son propriétaire s\'est déjà connecté', async (t) => {
  let clock = Date.UTC(2026, 11, 24);
  const s = await setup({ trustProxy: true, now: () => clock });
  t.after(() => s.close());
  const login = (password, ip, username = 'erwann') => fetch(`${s.base}/api/admin/login`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip }, body: JSON.stringify({ username, password }) }).then((r) => r.status);
  assert.equal(await login(PASSWORD, '198.51.100.4'), 200);
  for (let i = 0; i < LIMITS.adminAccountAttempts.max; i++) assert.equal(await login('mauvais', `203.0.113.${i}`, i % 2 ? 'erwann' : 'ERWANN'), 401);
  assert.equal(await login(PASSWORD, '203.0.113.200'), 429, 'nouvelle adresse : bloquée');
  assert.equal(await login(PASSWORD, '198.51.100.4'), 200, 'adresse déjà connue : jamais bloquée');
  clock += LIMITS.adminAccountAttempts.windowMs + 1;
  assert.equal(await login(PASSWORD, '203.0.113.200'), 200, 'débloqué après la fenêtre');
});

test('limiteur : les clés périmées sont oubliées', () => {
  let clock = 1e6;
  const allow = createRateLimiter({ max: 1, windowMs: 1000 }, () => clock);
  assert.equal(allow('a'), true);
  assert.equal(allow('a'), false);
  clock += 1001;
  assert.equal(allow('b'), true);
  assert.equal(allow('a'), true);
});

test('TRUST_PROXY=0 derrière un proxy : signalé une fois dans le journal', async (t) => {
  const s = await setup();
  t.after(() => s.close());
  for (let i = 0; i < 3; i++) await fetch(`${s.base}/api/health`, { headers: { 'X-Forwarded-For': '203.0.113.7' } });
  assert.equal(s.logs.filter((l) => /TRUST_PROXY=0/.test(l)).length, 1);
});

test('en-têtes : chaque page du site a sa politique de sécurité, à jour avec ses scripts', async (t) => {
  const s = await setup();
  t.after(() => s.close());
  for (const page of ['/', '/confidentialite.html', '/classement/', '/admin/']) {
    const res = await fetch(s.base + page);
    const policy = res.headers.get('content-security-policy');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    const scripts = /script-src ([^;]*)/.exec(policy)[1];
    assert.ok(!scripts.includes('unsafe'), `${page} : aucun script libre`);
    const html = await res.text();
    for (const [, code] of html.matchAll(/<script(?:\s+type="module")?>([\s\S]*?)<\/script>/g)) {
      assert.ok(scripts.includes(`'sha256-${createHash('sha256').update(code).digest('base64')}'`), `${page} : script de la page autorisé`);
    }
    assert.doesNotMatch(html, /<[^>]+\son(?:click|load|error|change|input|submit)=/i, `${page} : un attribut onclick/onload serait refusé par la politique`);
  }
  const admin = (await fetch(`${s.base}/admin/`)).headers.get('content-security-policy');
  assert.match(admin, /frame-ancestors 'none'/);
  assert.match(admin, /connect-src 'self';/);
  assert.equal((await fetch(`${s.base}/api/health`)).headers.get('x-content-type-options'), 'nosniff');
});

test('fichier statique : refermé quand le visiteur coupe au milieu', { skip: process.platform !== 'linux' && '/proc absent' }, async (t) => {
  const { readdirSync, readlinkSync } = await import('node:fs');
  const dir = mkdtempSync(join(tmpdir(), 'idle-flux-'));
  const file = join(dir, 'gros.mp4');
  writeFileSync(file, Buffer.alloc(16 * 1024 * 1024));
  const s = await setup({ siteDir: dir });
  t.after(() => s.close());
  for (let i = 0; i < 5; i++) {
    await new Promise((resolve) => {
      const req = request(`${s.base}/gros.mp4`, (res) => { res.once('data', () => { req.destroy(); resolve(); }); });
      req.on('error', () => {});
      req.end();
    });
  }
  const open = () => readdirSync('/proc/self/fd').filter((fd) => { try { return readlinkSync(`/proc/self/fd/${fd}`) === file; } catch { return false; } }).length;
  for (let i = 0; i < 50 && open() > 0; i++) await new Promise((r) => setTimeout(r, 20));
  assert.equal(open(), 0);
});
