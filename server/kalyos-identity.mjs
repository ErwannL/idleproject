// Compte unique du studio : client de l'API d'identité interne de Kalyos (serveur à serveur, sur la même machine).
// Contrat : routes POST /api/internal/identity/{verify,register,link,unlink,rename,import}, en-tête
// « Authorization: Bearer <KALYOS_IDENTITY_SECRET> ». Sans URL ou sans secret, aucun client : le serveur garde son
// comportement d'avant (comptes purement locaux).
//
// Jamais de mot de passe dans les messages d'erreur ni dans les journaux : seuls la route et le code HTTP y figurent.

export const KALYOS_GAME = 'ascendrya';
export const KALYOS_TIMEOUT_MS = 4000;

// Kalyos injoignable, trop lent, en erreur 5xx ou qui refuse notre secret : l'appelant se replie (connexion) ou
// répond 503 (inscription, changement de nom).
export class KalyosUnavailable extends Error {}

export function createKalyosIdentity({ url, secret, timeoutMs = KALYOS_TIMEOUT_MS, game = KALYOS_GAME } = {}) {
  if (!url || !secret) return null;
  const base = String(url).replace(/\/+$/, '');

  async function post(route, body, { timeout = timeoutMs } = {}) {
    let status;
    let text;
    try {
      const res = await fetch(`${base}/api/internal/identity/${route}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${secret}` },
        body: JSON.stringify(body),
        redirect: 'error',
        signal: AbortSignal.timeout(timeout),
      });
      status = res.status;
      text = await res.text();
    } catch (error) {
      throw new KalyosUnavailable(`${route} : ${error?.name === 'TimeoutError' ? 'délai dépassé' : 'injoignable'}`);
    }
    let data = {};
    if (text) {
      try {
        const parsed = JSON.parse(text);
        if (parsed && typeof parsed === 'object') data = parsed;
      } catch { /* corps illisible : traité selon le code */ }
    }
    if (status >= 500) throw new KalyosUnavailable(`${route} : HTTP ${status}${data.error ? ` (${String(data.error).slice(0, 40)})` : ''}`);
    // 401 « unauthorized » = notre secret est refusé (configuration), à ne pas confondre avec « invalid_credentials ».
    if (status === 401 && data.error === 'unauthorized') throw new KalyosUnavailable(`${route} : secret refusé par Kalyos`);
    return { status, body: data };
  }

  return {
    game,
    verify: (login, password) => post('verify', { login, password, game }),
    register: (username, password, externalId) => post('register', { username, password, game, externalId: String(externalId) }),
    link: (playerId, externalId) => post('link', { playerId, game, externalId: String(externalId) }),
    unlink: (playerId) => post('unlink', { playerId, game }),
    rename: (playerId, username) => post('rename', { playerId, username }),
    importAccounts: ({ accounts, preregistrations }, { timeout = 60_000 } = {}) => post('import', { game, accounts, preregistrations }, { timeout }),
  };
}
