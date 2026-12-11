// Faux serveur Kalyos (API d'identité interne du contrat « compte unique ») pour les tests du serveur et du script
// d'import. Mots de passe gardés en clair : c'est un faux, il ne sert qu'en mémoire pendant un test.
import { createServer } from 'node:http';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { verifyPassword } from '../../server/app.mjs';

export const FAKE_SECRET = 'secret-de-test-kalyos-0123456789abcdef';

export async function startFakeKalyos({ secret = FAKE_SECRET } = {}) {
  const players = []; // { id, username, email, password, passwordHash, deleted }
  const links = []; // { playerId, game, externalId }
  const subscriptions = []; // { email, confirmedAt, playerId }
  const calls = []; // { route, body (sans mot de passe) }
  const state = { mode: 'ok', delayMs: 0 }; // mode : ok | 500 | badsecret
  const byName = (name) => players.find((p) => !p.deleted && p.username.toLowerCase() === String(name).toLowerCase());
  const byLogin = (login) => players.find((p) => !p.deleted && (p.username.toLowerCase() === String(login).toLowerCase() || (p.email && p.email === String(login).toLowerCase())));

  const handlers = {
    verify: async ({ login, password }) => {
      const p = byLogin(login);
      // Joueur importé : ancien hash scrypt d'Ascendrya ; sinon mot de passe du faux.
      const ok = p && (p.passwordHash ? await verifyPassword(password, p.passwordHash) : p.password === password);
      if (!ok) return [401, { error: 'invalid_credentials' }];
      return [200, { playerId: p.id, username: p.username, email: p.email ?? null, emailVerified: false }];
    },
    register: ({ username, password, game, externalId }) => {
      if (byName(username)) return [409, { error: 'username_taken' }];
      if (links.some((l) => l.game === game && l.externalId === externalId)) return [409, { error: 'already_linked' }];
      const p = { id: randomUUID(), username, email: null, password };
      players.push(p);
      links.push({ playerId: p.id, game, externalId });
      return [201, { playerId: p.id, username }];
    },
    link: ({ playerId, game, externalId }) => {
      if (!players.some((p) => p.id === playerId && !p.deleted)) return [404, { error: 'not_found' }];
      const other = links.find((l) => l.game === game && l.externalId === externalId);
      if (other && other.playerId !== playerId) return [409, { error: 'already_linked' }];
      // Comme Kalyos : un joueur n'a qu'un compte par jeu.
      if (!other && links.some((l) => l.playerId === playerId && l.game === game)) return [409, { error: 'already_linked' }];
      if (!other) links.push({ playerId, game, externalId });
      return [204, null];
    },
    unlink: ({ playerId, game }) => {
      for (let i = links.length - 1; i >= 0; i -= 1) if (links[i].playerId === playerId && links[i].game === game) links.splice(i, 1);
      return [204, null];
    },
    rename: ({ playerId, username }) => {
      const p = players.find((x) => x.id === playerId);
      if (!p) return [404, { error: 'not_found' }];
      const other = byName(username);
      if (other && other !== p) return [409, { error: 'username_taken' }];
      p.username = username;
      return [200, { username }];
    },
    import: ({ game, accounts = [], preregistrations = [] }) => {
      const out = [];
      for (const a of accounts) {
        const link = links.find((l) => l.game === game && l.externalId === a.externalId);
        if (link) { out.push({ externalId: a.externalId, playerId: link.playerId, status: 'linked' }); continue; }
        if (byName(a.username)) { out.push({ externalId: a.externalId, playerId: null, status: 'skipped', reason: 'username_conflict' }); continue; }
        const p = { id: randomUUID(), username: a.username, email: null, password: null, passwordHash: a.passwordHash };
        players.push(p);
        links.push({ playerId: p.id, game, externalId: a.externalId });
        out.push({ externalId: a.externalId, playerId: p.id, status: 'created' });
      }
      const pre = { created: 0, alreadyPresent: 0, linkedToPlayer: 0 };
      for (const s of preregistrations) {
        if (subscriptions.some((x) => x.email === s.email)) { pre.alreadyPresent += 1; continue; }
        const owner = players.find((p) => p.email === s.email);
        subscriptions.push({ email: s.email, confirmedAt: s.confirmedAt, playerId: owner?.id ?? null });
        pre.created += 1;
        if (owner) pre.linkedToPlayer += 1;
      }
      return [200, { accounts: out, preregistrations: pre }];
    },
  };

  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const route = /^\/api\/internal\/identity\/([a-z]+)$/.exec(req.url)?.[1];
    const reply = (status, body) => {
      res.writeHead(status, body ? { 'Content-Type': 'application/json' } : {});
      res.end(body ? JSON.stringify(body) : undefined);
    };
    if (state.delayMs) await new Promise((r) => setTimeout(r, state.delayMs));
    if (req.method !== 'POST' || !handlers[route]) return reply(404, { error: 'not_found' });
    if (state.mode === '500') return reply(500, { error: 'internal' });
    if (state.mode === 'badsecret' || req.headers.authorization !== `Bearer ${secret}`) return reply(401, { error: 'unauthorized' });
    let body;
    try { body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { return reply(400, { error: 'invalid' }); }
    const { password, ...rest } = body;
    calls.push({ route, body: rest, hasPassword: typeof password === 'string' });
    const [status, payload] = await handlers[route](body);
    return reply(status, payload);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    secret,
    players,
    links,
    subscriptions,
    calls,
    state,
    addPlayer: ({ username, email = null, password }) => {
      const p = { id: randomUUID(), username, email: email?.toLowerCase() ?? null, password };
      players.push(p);
      return p;
    },
    close: async () => {
      server.closeAllConnections?.();
      server.close();
      await once(server, 'close').catch(() => {});
    },
  };
}

// Adresse sur laquelle rien n'écoute (serveur ouvert puis fermé) : Kalyos « injoignable ».
export async function deadUrl() {
  const s = createServer();
  s.listen(0, '127.0.0.1');
  await once(s, 'listening');
  const url = `http://127.0.0.1:${s.address().port}`;
  s.close();
  await once(s, 'close');
  return url;
}
