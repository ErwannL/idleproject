// v10.27.0 (F, G, H) : niveau d'équipe expliqué, vérification des mises à jour (réseau simulé), Vie (Arène) des unités d'événement.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createNewState } from '../src/core/state.js';
import { companionProfile } from '../src/core/arena.js';
import { EVENT_UNITS } from '../src/data/event-units.js';
import { UNITS } from '../src/data/banners.js';
import { companionProgress, teamLevelInfo } from '../src/core/companion-progress.js';
import { latestTagVersion, resolveUpdate, runUpdateCheck, updateMessage, fetchJsonWith, TAGS_API, RELEASES_API } from '../src/core/update.js';

const withUnits = (ids) => {
  const s = createNewState();
  for (const id of ids) s.companions.owned[id] = { stars: 3, level: 1 };
  s.companions.teamLevel = { ally: 20, pet: 20 };
  return s;
};

// ---- H : Vie (Arène) ----
test('H : toutes les unités (dont Bram et Hivria) ont une vraie vie en Arène', () => {
  const s = withUnits(UNITS.map((u) => u.id));
  for (const u of UNITS) {
    const p = companionProfile(s, u.id);
    assert.ok(p && p.maxHp > 0, `${u.id} : Vie (Arène) = ${p?.maxHp}`);
  }
  assert.ok(EVENT_UNITS.some((u) => u.id === 'bram'));
  assert.ok(companionProfile(s, 'bram').maxHp > 1000);
});

// ---- F : niveau d'équipe ----
test("F : niveau d'équipe 20/20 (max) expliqué, et ce qui reste à faire avec les vrais chiffres", () => {
  const s = withUnits(['bram']);
  s.companions.owned.bram.skills = { passive: 3, active: 2, ultimate: 1 };
  const t = teamLevelInfo(s, 'ally');
  assert.equal(t.text, "Niveau d'équipe 20/20 (max) : tous tes compagnons sont à ce niveau");
  assert.match(t.tip, /commun à toute l'équipe/);
  const p = companionProgress(s, 'bram');
  assert.equal(p.stars, 2); assert.equal(p.maxStars, 5);
  assert.equal(p.awakened, true);
  assert.equal(p.skillDone, 6); assert.equal(p.skillMax, 30);
  assert.equal(companionProgress(s, 'hivria'), null); // pas obtenu
  s.companions.teamLevel.ally = 7;
  assert.match(teamLevelInfo(s).text, /7\/20 : tous tes compagnons partagent/);
});

test('F : fiche PC et téléphone utilisent le niveau d\'équipe', () => {
  assert.match(readFileSync('src/ui/panels/companions-desk.js', 'utf8'), /teamLevelInfo\(state/);
  assert.match(readFileSync('src/ui/panels/unit-popup.js', 'utf8'), /teamLevelInfo\(state, teamKind\(c\)\)\.label/);
});

// ---- G : mises à jour ----
const release = (v, setup = true) => ({ tag_name: `v${v}`, html_url: 'https://github.com/x', body: '', assets: setup ? [{ name: `IdleRPG-${v}-setup.exe`, browser_download_url: 'https://github.com/d', size: 1 }] : [] });
const mockFetch = (routes) => fetchJsonWith(async (url) => {
  const key = Object.keys(routes).find((k) => url.includes(k));
  const r = key ? routes[key] : { status: 404 };
  if (r instanceof Error) throw r;
  return { ok: (r.status ?? 200) < 400, status: r.status ?? 200, json: async () => r.json };
});

test('G : tags GitHub et jsDelivr → plus haute version', () => {
  assert.equal(latestTagVersion([{ name: 'v10.26.0' }, { name: 'v10.26.1' }, { name: 'nightly' }]), '10.26.1');
  assert.equal(latestTagVersion({ versions: ['10.9.0', '10.10.0'] }), '10.10.0');
  assert.equal(latestTagVersion([]), null);
});

test('G : à jour → message avec la dernière version vue et l\'heure', async () => {
  const u = await runUpdateCheck({ current: '10.26.1', now: new Date(2026, 11, 1, 14, 5).getTime(),
    fetchJson: mockFetch({ '/releases/latest': { json: release('10.26.1') }, '/tags': { json: [{ name: 'v10.26.1' }] } }) });
  assert.equal(u.status, 'uptodate'); assert.equal(u.latest, '10.26.1'); assert.equal(u.error, null);
  assert.equal(updateMessage(u), 'À jour : dernière version publiée 10.26.1 (vérifié à 14:05).');
});

test('G : tag plus récent sans release → « en préparation »', async () => {
  const u = await runUpdateCheck({ current: '10.26.0',
    fetchJson: mockFetch({ '/releases/latest': { json: release('10.26.0') }, '/tags': { json: [{ name: 'v10.26.1' }, { name: 'v10.26.0' }] } }) });
  assert.equal(u.status, 'preparing');
  assert.match(updateMessage(u), /^10\.26\.1 en préparation, réessaie dans quelques minutes/);
});

test('G : release plus récente sans installateur → « en préparation » ; avec installateur → disponible', async () => {
  let u = await runUpdateCheck({ current: '10.26.0', fetchJson: mockFetch({ '/releases/latest': { json: release('10.26.1', false) }, '/tags': { json: [] } }) });
  assert.equal(u.status, 'preparing');
  u = await runUpdateCheck({ current: '10.26.0', fetchJson: mockFetch({ '/releases/latest': { json: release('10.26.1') }, '/tags': { json: [{ name: 'v10.26.1' }] } }) });
  assert.equal(u.status, 'available'); assert.match(updateMessage(u), /Nouvelle version 10\.26\.1 disponible/);
});

test('G : hors ligne → erreur affichée, jamais d\'exception', async () => {
  const u = await runUpdateCheck({ current: '10.26.0', fetchJson: mockFetch({ 'api.github.com': new Error('Failed to fetch'), jsdelivr: new Error('Failed to fetch') }) });
  assert.equal(u.status, 'error'); assert.equal(u.busy, false);
  assert.match(u.error, /Failed to fetch/);
  assert.match(updateMessage(u), /^Vérification impossible \(pas de connexion \?\) : GitHub : Failed to fetch/);
  const priv = await runUpdateCheck({ current: '10.26.0', fetchJson: mockFetch({}) });
  assert.match(priv.error, /GitHub 404 \(dépôt privé \?\)/);
});

test('G : version bureau (processus principal) : latest_tag transmis', async () => {
  const u = await runUpdateCheck({ current: '10.26.0', fetchJson: async () => { throw new Error('pas de fetch'); },
    desktopCheck: async () => ({ ...release('10.26.0'), latest_tag: '10.26.1' }) });
  assert.equal(u.status, 'preparing'); assert.equal(u.latest, '10.26.1');
  const off = await runUpdateCheck({ current: '10.26.0', fetchJson: null, desktopCheck: async () => ({ error: 'GitHub : net::ERR_INTERNET_DISCONNECTED' }) });
  assert.equal(off.status, 'error'); assert.match(off.error, /ERR_INTERNET_DISCONNECTED/);
  assert.ok(TAGS_API.includes('/tags') && RELEASES_API.includes('/releases/latest'));
});

test('G : bouton « Vérification… » et message toujours présent (PC et téléphone) ; dialogue de démarrage gardé', () => {
  const o = readFileSync('src/ui/panels/options.js', 'utf8');
  assert.match(o, /u\.busy \? 'Vérification…' : 'Vérifier'/);
  assert.equal((o.match(/updateMessage\(u\)/g) ?? []).length, 2);
  const m = readFileSync('desktop/main.cjs', 'utf8');
  assert.match(m, /Mise à jour disponible : \$\{version\}/);
  assert.match(m, /latest_tag: await latestTag\(token\)/);
  assert.equal(updateMessage({ busy: true }), 'Vérification…');
});
