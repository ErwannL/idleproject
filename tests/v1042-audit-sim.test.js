// v10.42 (audit v10.41, partie A : outils de mesure). pullsOf suit le coût réel d'une invocation (B-10), tools/sim-audit.mjs
// tourne (quelques jours), ses tableaux se calculent à partir des relevés, et tools/sim-economy.mjs lit la mesure au lieu de
// supposer les gemmes. Aucun chiffre d'économie n'est touché.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { pullsOf } = await import('../src/core/store.js');
const { GEMS_PER_PULL } = await import('../src/data/economy.js');
const { BALANCE } = await import('../src/data/balance.js');
const lib = await import('../tools/lib-sim-audit.mjs');

test('B-10 : pullsOf utilise GEMS_PER_PULL (150), pas 100', () => {
  assert.equal(GEMS_PER_PULL, 150);
  assert.equal(GEMS_PER_PULL, BALANCE.summon.gemCost);
  assert.equal(pullsOf({ gems: 1500 }), 10);
  assert.equal(pullsOf({ gems: 1500, ticketLimited: 2, ticketPermanent: 1 }), 13);
  assert.equal(pullsOf({ gems: 100 }, 100), 1); // le paramètre reste réglable
  const src = readFileSync('src/core/store.js', 'utf8');
  assert.match(src, /import \{[^}]*\bGEMS_PER_PULL\b[^}]*\} from '\.\.\/data\/economy\.js'/);
  assert.doesNotMatch(src, /gemsPerPull = 100/);
});

test('sim-audit : les piles GEMTRACE sont regroupées en sources lisibles', () => {
  const g = lib.groupGemSources({
    'core/rewards.js:27:40 < core/expeditions.js:145:15 < file:///x/tools/sim-lib.mjs:119:79': 100,
    'core/rewards.js:27:40 < core/missions.js:142:22 < Object.track (file:///x/tools/sim-audit.mjs:98:16': 50,
    'core/rewards.js:27:40 < core/missions.js:162:10 < Object.mission (file:///x/tools/sim-audit.mjs:97:51': 20,
    'core/rewards.js:27:40 < core/missions.js:181:17 < Object.missionBonus (file:///x/tools/sim-audit.mjs:97:109': 10,
    'core/rewards.js:27:40 < core/gacha.js:191:35 < pull (file:///x/tools/sim-audit.mjs:70:48': 5,
    'core/offline.js:194:14 < file:///x/tools/sim-audit.mjs:244:18': 7,
  });
  assert.deepEqual(g, { 'Expéditions': 100, 'Piste du mois': 50, 'Missions': 20, 'Bonus de missions': 10, 'Remboursement des doublons': 5, 'Gains hors ligne': 7 });
});

const fakeRun = (seed, k = 1) => ({
  seed,
  ssr: [{ d: 3, pool: 'limited' }, { d: 20, pool: 'pet' }, { d: 50, pool: 'permanent' }],
  rebirths: [{ day: 10, worth: true }, { day: 60, worth: false }],
  snaps: [30, 90].map((d) => ({ label: `J${d}`, stage: 100 * k * d, world: 3, level: 10, eco: {
    pulls: { limited: 10 * d * k, permanent: d, pet: 2 * d }, maxed: { H: 4, P: 1 }, legend: { H: 3, P: 1 }, gemSrc: { 'Expéditions': 600 * d, 'Missions': 400 * d },
  } })),
});

test('sim-audit : relevé aux jours 30 / 90 et moyenne des graines', () => {
  const m = lib.metricsAt(fakeRun(1), 30);
  assert.equal(m.pullsHeroes, 330);
  assert.equal(m.pullsPets, 60);
  assert.equal(m.legendaryHeroPulls, 1);
  assert.equal(m.legendaryPetPulls, 1);
  assert.equal(m.rebirths, 1);
  assert.equal(m.rebirthsWorth, 1);
  assert.equal(m.gemShare['Expéditions'], 0.6);
  assert.equal(lib.metricsAt(fakeRun(1), 90).rebirthsNotWorth, 1);
  const s = lib.summarize({ regulier: [fakeRun(1, 1), fakeRun(2, 3)] }, [30, 90]);
  assert.equal(s.regulier.checkpoints[30].pullsHeroes, 630);
  assert.equal(s.regulier.checkpoints[30].pullsHeroesMin, 330);
  assert.equal(s.regulier.checkpoints[30].pullsHeroesMax, 930);
  const md = lib.toMarkdown(s);
  assert.match(md, /F2P régulier/);
  assert.match(md, /Jour 30 \| Jour 90/);
  assert.match(md, /Part des gemmes : Expéditions/);
});

test('sim-audit : le profil très actif existe et les trois profils ont le bon rythme', () => {
  assert.deepEqual(Object.keys(lib.AUDIT_PROFILES), ['occasionnel', 'regulier', 'tres-actif']);
  const t = (id) => lib.AUDIT_PROFILES[id].per * lib.AUDIT_PROFILES[id].session;
  assert.equal(t('occasionnel'), 10);
  assert.equal(t('regulier'), 40);
  assert.equal(t('tres-actif'), 80);
});

test('sim-audit : une vraie partie de quelques jours tourne, en mode normal et en mode rapide (même moteur)', { timeout: 280000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'simaudit-'));
  try {
    const run = (extra, name) => {
      const file = join(dir, name);
      execFileSync(process.execPath, ['tools/sim-audit.mjs', '--quiet', '--audit-json', file, '--hours', '0', '--days', '2', '--per', '1', '--session', '5', '--seed', '1', ...extra], { stdio: 'pipe', timeout: 120000 });
      assert.ok(existsSync(file));
      return JSON.parse(readFileSync(file, 'utf8'));
    };
    const a = run([], 'normal.json');
    const b = run(['--fast', '--tick-mult', '1', '--look-every', '5'], 'fast.json');
    const c = run(['--fast'], 'fast2.json'); // réglage par défaut du mode rapide : pas ×2, regard toutes les 5 s
    assert.equal(a.snaps.length, 2);
    assert.equal(a.snaps.at(-1).label, 'J2');
    const eco = a.snaps.at(-1).eco;
    assert.ok(eco.summonTotal > 0, 'le joueur dépense ses invocations');
    assert.ok(Object.keys(eco.gemSrc).length >= 3, 'les sources de gemmes sont comptées');
    assert.ok(eco.maxed && eco.legend);
    // Mode rapide réglé au pas et au regard normaux : mêmes tirages, même moteur : résultat identique.
    assert.equal(b.snaps.at(-1).eco.summonTotal, eco.summonTotal);
    assert.equal(b.snaps.at(-1).stage, a.snaps.at(-1).stage);
    assert.equal(c.fast, true);
    assert.equal(c.tickMult, 2);
    assert.equal(c.lookEvery, 5);
    assert.ok(c.snaps.at(-1).eco.summonTotal > 0);
    const m = lib.metricsAt(a, 30);
    assert.equal(m.day, 2); // moins de jours que le jalon : dernier jour joué
    assert.ok(m.gemsGained > 0);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('sim-economy : lit les gemmes par mois dans la mesure, avec repli si le fichier manque', { timeout: 280000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'simeco-'));
  try {
    const cp = (day, gems) => ({ [day]: { day, gemsGained: gems } });
    const measure = { meta: {}, summary: {
      occasionnel: { checkpoints: cp(180, 60000) }, regulier: { checkpoints: cp(180, 120000) }, 'tres-actif': { checkpoints: cp(180, 240000) },
    } };
    const f = join(dir, 'mesure.json');
    writeFileSync(f, JSON.stringify(measure));
    assert.deepEqual(lib.gemsPerMonthFromMeasure(f), { occasional: 10000, regular: 20000, active: 40000 });
    assert.equal(lib.gemsPerMonthFromMeasure(join(dir, 'absent.json')), null);
    writeFileSync(join(dir, 'casse.json'), '{ pas du json');
    assert.equal(lib.gemsPerMonthFromMeasure(join(dir, 'casse.json')), null);

    const runEco = (gemsJson) => {
      const out = join(dir, `eco-${gemsJson ? 'mesure' : 'repli'}.json`);
      execFileSync(process.execPath, ['tools/sim-economy.mjs', '5', '--json', out], { stdio: 'pipe', timeout: 200000, env: { ...process.env, SIM_GEMS_JSON: gemsJson } });
      return JSON.parse(readFileSync(out, 'utf8'));
    };
    const withMeasure = runEco(f);
    assert.equal(withMeasure.gemsPerMonth.occasional, 10000);
    assert.equal(withMeasure.gemsPerMonth.active, 40000);
    assert.match(withMeasure.gemsPerMonth.source, /mesure/);
    const fallback = runEco(join(dir, 'absent.json'));
    assert.deepEqual([fallback.gemsPerMonth.occasional, fallback.gemsPerMonth.regular, fallback.gemsPerMonth.active], [8000, 14000, 20000]);
    assert.match(fallback.gemsPerMonth.source, /absente/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('sim-audit : sans --out, la sortie va dans un dossier daté et jamais sur la mesure versionnée', () => {
  const a = lib.defaultOut(new Date('2026-03-04T05:06:07.890Z'));
  assert.equal(a, 'docs/mesures/essai-20260304-050607/mesure');
  assert.ok(!a.includes('v10.42-avant'));
  assert.notEqual(lib.defaultOut(new Date('2026-03-04T05:06:08Z')), a);
  const src = readFileSync('tools/lib-sim-audit.mjs', 'utf8');
  assert.match(src, /opt\('--out', defaultOut\(\)\)/);
});
