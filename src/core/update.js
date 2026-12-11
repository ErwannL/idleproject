// Mises à jour (v7.8) : comparaison de versions et lecture de la dernière release GitHub.
export const RELEASES_API = 'https://api.github.com/repos/ErwannL/idleproject/releases/latest';
export const RELEASES_PAGE = 'https://github.com/ErwannL/idleproject/releases/latest';
// Source de secours (v8.1) si l'API GitHub est bloquée ou limitée : la liste des tags vue par jsDelivr.
export const TAGS_FALLBACK_API = 'https://data.jsdelivr.com/v1/packages/gh/ErwannL/idleproject';

// « v7.10.0 » > « 7.9.2 » : comparaison numérique champ par champ.
export function compareVersions(a, b) {
  const pa = String(a).replace(/^v/i, '').split('.').map((n) => Number.parseInt(n, 10) || 0);
  const pb = String(b).replace(/^v/i, '').split('.').map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return Math.sign(d);
  }
  return 0;
}

// Réponse de l'API GitHub → { version, url, notes, setup } (setup = installateur Windows s'il existe).
export function parseRelease(json) {
  if (!json || typeof json.tag_name !== 'string') return null;
  const version = json.tag_name.replace(/^v/i, '');
  const setup = (json.assets ?? []).find((a) => /^IdleRPG-[\d.]+-setup\.exe$/.test(a?.name ?? ''));
  return {
    version,
    url: typeof json.html_url === 'string' ? json.html_url : RELEASES_PAGE,
    notes: typeof json.body === 'string' ? json.body.slice(0, 1500) : '',
    setup: setup ? { name: setup.name, url: setup.browser_download_url, size: setup.size ?? 0 } : null,
  };
}

export function updateStatus(current, release) {
  if (!release) return 'error';
  return compareVersions(release.version, current) > 0 ? 'available' : 'uptodate';
}

// Réponse jsDelivr ({ versions: [{ version: '8.0.0' }, …] }) → même forme que parseRelease.
export function parseTagList(json) {
  const versions = (json?.versions ?? []).map((v) => String(v?.version ?? v ?? '').replace(/^v/i, ''))
    .filter((v) => /^\d+\.\d+\.\d+$/.test(v));
  if (!versions.length) return null;
  const version = versions.sort(compareVersions).at(-1);
  const name = `IdleRPG-${version}-setup.exe`;
  return {
    version,
    url: `https://github.com/ErwannL/idleproject/releases/tag/v${version}`,
    notes: '',
    setup: { name, url: `https://github.com/ErwannL/idleproject/releases/download/v${version}/${name}`, size: 0 },
  };
}

// v10.27.0 (G) : la release « latest » de GitHub n'est publiée qu'une fois l'installateur construit. Un tag plus
// récent (ou une release sans installateur) signifie « version en préparation ». On lit donc aussi les tags.
export const TAGS_API = 'https://api.github.com/repos/ErwannL/idleproject/tags?per_page=30';

// Liste de tags GitHub ([{ name: 'v10.26.1' }, …]) ou réponse jsDelivr ({ versions: […] }) → plus haute version.
export function latestTagVersion(json) {
  const list = Array.isArray(json) ? json.map((t) => t?.name) : (json?.versions ?? []).map((v) => v?.version ?? v);
  const versions = list.map((v) => String(v ?? '').replace(/^v/i, '')).filter((v) => /^\d+\.\d+\.\d+$/.test(v));
  return versions.length ? versions.sort(compareVersions).at(-1) : null;
}

// Synthèse affichée dans Paramètres : status = 'available' | 'preparing' | 'uptodate' | 'error'.
// latest = plus haute version vue sur GitHub (release ou tag), preparing = version taguée sans installateur.
export function resolveUpdate(current, release, tagVersion = null) {
  const candidates = [release?.version, tagVersion].filter(Boolean);
  if (!candidates.length) return { status: 'error', latest: null, preparing: null };
  const latest = candidates.sort(compareVersions).at(-1);
  if (compareVersions(latest, current) <= 0) return { status: 'uptodate', latest, preparing: null };
  const releaseReady = release && compareVersions(release.version, latest) === 0 && release.setup;
  if (releaseReady) return { status: 'available', latest, preparing: null };
  return { status: 'preparing', latest, preparing: latest };
}

// Vérification complète, réseau injecté (testable) : fetchJson(url, opts) → json ou { error }, desktopCheck(token)
// → json de la release (version bureau : requête du processus principal). Ne lève jamais.
export async function runUpdateCheck({ current, token = null, fetchJson, desktopCheck = null, now = Date.now() }) {
  const errors = [];
  let release = null;
  let tagVersion = null;
  const auth = token ? { headers: { Authorization: `Bearer ${token}` } } : {};
  try {
    const json = desktopCheck ? await desktopCheck(token) : await fetchJson(RELEASES_API, auth);
    if (json?.error) errors.push(String(json.error));
    else release = parseRelease(json);
    if (json?.latest_tag) tagVersion = String(json.latest_tag).replace(/^v/i, '');
    if (!release && json && !json.error) errors.push('Réponse GitHub illisible');
  } catch (e) { errors.push(`GitHub : ${e?.message ?? e}`); }
  if (!desktopCheck) {
    try {
      const tags = await fetchJson(TAGS_API, auth);
      if (!tags?.error) tagVersion = latestTagVersion(tags) ?? tagVersion;
    } catch { /* tags facultatifs */ }
    if (!release && !tagVersion) {
      try {
        const json = await fetchJson(TAGS_FALLBACK_API, {});
        if (json?.error) errors.push(`secours : ${json.error}`);
        else tagVersion = latestTagVersion(json);
      } catch (e) { errors.push(`secours : ${e?.message ?? e}`); }
    }
  }
  const r = resolveUpdate(current, release, tagVersion);
  return { busy: false, release, ...r, checkedAt: now, error: r.status === 'error' ? (errors.join(' · ') || 'GitHub injoignable') : null };
}

// fetch → json, ou { error: 'GitHub 404 …' } (utilisé par runUpdateCheck dans le navigateur).
export const fetchJsonWith = (fetchFn) => async (url, opts) => {
  const res = await fetchFn(url, opts);
  if (!res.ok) return { error: `${url.includes('jsdelivr') ? 'jsDelivr' : 'GitHub'} ${res.status}${res.status === 404 ? ' (dépôt privé ?)' : ''}` };
  return res.json();
};

// « 14:05 » : heure de la dernière vérification.
export const checkTime = (ts) => (ts ? new Date(ts).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '');

// Phrase d'état (même texte PC et téléphone).
export function updateMessage(u) {
  if (!u || u.busy) return u?.busy ? 'Vérification…' : 'Pas encore vérifié.';
  const at = u.checkedAt ? ` (vérifié à ${checkTime(u.checkedAt)})` : '';
  if (u.status === 'uptodate') return `À jour : dernière version publiée ${u.latest ?? u.release?.version}${at}.`;
  if (u.status === 'available') return `Nouvelle version ${u.latest ?? u.release?.version} disponible${at}.`;
  if (u.status === 'preparing') return `${u.preparing} en préparation, réessaie dans quelques minutes${at}.`;
  const offline = /fetch|network|internet|ERR_|ENOTFOUND|ECONN|timed? ?out/i.test(u.error ?? '');
  return `Vérification impossible${offline ? ' (pas de connexion ?)' : ''}${u.error ? ` : ${u.error}` : ''}${at}.`;
}
