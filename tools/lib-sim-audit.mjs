// v10.42 (audit v10.41, lot L1) : orchestration de tools/sim-audit.mjs.
// Lance un processus par (profil, graine), quatre en parallèle, puis assemble les tableaux (jours 30 / 90 / 180) et le JSON
// pour comparer avant/après (docs/mesures/). Les fonctions pures (groupGemSources, metricsAt, summarize, toMarkdown) sont
// testées dans tests/v1042-audit-sim.test.js.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks'; // Date est figée par tools/sim-clock.mjs dans le processus de sim-audit

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(HERE, '..');
export const CHECKPOINTS = [30, 90, 180];

// Profils de l'audit : connexions par jour × minutes par connexion (voir RAPPORT-AUDIT.md § E-2).
export const AUDIT_PROFILES = {
  occasionnel: { name: 'F2P occasionnel (1 × 10 min/jour)', per: 1, session: 10 },
  regulier: { name: 'F2P régulier (2 × 20 min/jour)', per: 2, session: 20 },
  'tres-actif': { name: 'F2P très actif (4 × 20 min/jour)', per: 4, session: 20 },
};

// Regroupe les piles d'appel de GEMTRACE en sources lisibles (une pile = qui a ajouté des gemmes).
export function groupGemSources(raw) {
  const out = {};
  for (const [key, v] of Object.entries(raw ?? {})) {
    const frames = key.split(' < ');
    const first = /rewards\.js/.test(frames[0]) ? frames[1] ?? frames[0] : frames[0];
    let label;
    if (/payerGrant/.test(key)) label = 'Achats (boutique)';
    else if (/playBonusGrant/.test(key)) label = 'Bonus de temps de jeu (V4)';
    else if (/startBonusTick/.test(key) || /gem-rules\.js/.test(first)) label = 'Bonus de début (jeu)'; // v10.48 (lot 4 B) : core/gem-rules.js // v10.48 : profils payants (PAYER)
    else if (/Object\.missionBonus/.test(key)) label = 'Bonus de missions';
    else if (/Object\.mission\b/.test(key)) label = 'Missions';
    else if (/Object\.track/.test(key)) label = 'Piste du mois';
    else if (/Object\.login/.test(key)) label = 'Connexion quotidienne';
    else if (/Object\.achievement/.test(key)) label = 'Succès';
    else if (/expeditions\.js/.test(first)) label = 'Expéditions';
    else if (/dungeon\.js/.test(first)) label = 'Donjons';
    else if (/offline\.js/.test(first)) label = 'Gains hors ligne';
    else if (/gacha\.js/.test(first)) label = 'Remboursement des doublons';
    else if (/achievements\.js/.test(first)) label = 'Succès';
    else if (/combat\.js|powers\.js/.test(first)) label = 'Combat (boss, événements)';
    else if (/missions\.js/.test(first)) label = 'Missions';
    else label = `Autres (${first})`;
    out[label] = (out[label] ?? 0) + v;
  }
  return out;
}

const isPet = (pool) => pool === 'pet';

// Relevé d'une partie au jour `day` (ou au dernier jour joué si la partie est plus courte).
export function metricsAt(run, day) {
  const snaps = run.snaps ?? [];
  const snap = snaps.find((s) => s.label === `J${day}`) ?? snaps.at(-1);
  if (!snap) return null;
  const d = Number(snap.label.slice(1));
  const eco = snap.eco;
  const pullsHeroes = (eco.pulls.limited ?? 0) + (eco.pulls.permanent ?? 0);
  const pullsPets = eco.pulls.pet ?? 0;
  const ssr = (run.ssr ?? []).filter((x) => x.d <= d);
  const reb = (run.rebirths ?? []).filter((x) => x.day <= d);
  const src = eco.gemSrc ?? {};
  const total = Object.values(src).reduce((a, b) => a + b, 0);
  return {
    day: d,
    pullsHeroes, pullsPets, pullsTotal: pullsHeroes + pullsPets,
    legendaryHeroPulls: ssr.filter((x) => !isPet(x.pool)).length,
    legendaryPetPulls: ssr.filter((x) => isPet(x.pool)).length,
    legendaryHeroesOwned: eco.legend?.H ?? 0, legendaryPetsOwned: eco.legend?.P ?? 0,
    maxedHeroes: eco.maxed?.H ?? 0, maxedPets: eco.maxed?.P ?? 0,
    stage: snap.stage, world: snap.world, level: snap.level,
    rebirths: reb.length, rebirthsWorth: reb.filter((x) => x.worth).length, rebirthsNotWorth: reb.filter((x) => !x.worth).length,
    gemsGained: total,
    gemShare: Object.fromEntries(Object.entries(src).map(([k, v]) => [k, total ? v / total : 0])),
  };
}

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const SCALARS = ['pullsHeroes', 'pullsPets', 'pullsTotal', 'legendaryHeroPulls', 'legendaryPetPulls', 'legendaryHeroesOwned', 'legendaryPetsOwned', 'maxedHeroes', 'maxedPets', 'stage', 'world', 'level', 'rebirths', 'rebirthsWorth', 'rebirthsNotWorth', 'gemsGained'];

// Moyenne sur les graines pour chaque jalon.
export function summarize(runsByProfile, checkpoints = CHECKPOINTS) {
  const out = {};
  for (const [pid, runs] of Object.entries(runsByProfile)) {
    out[pid] = { name: AUDIT_PROFILES[pid]?.name ?? pid, seeds: runs.map((r) => r.seed), checkpoints: {} };
    for (const day of checkpoints) {
      const ms = runs.map((r) => metricsAt(r, day)).filter(Boolean);
      if (!ms.length) continue;
      const cp = { day: ms[0].day, perSeed: ms };
      for (const k of SCALARS) { const xs = ms.map((m) => m[k]); cp[k] = mean(xs); cp[`${k}Min`] = Math.min(...xs); cp[`${k}Max`] = Math.max(...xs); }
      const labels = new Set(ms.flatMap((m) => Object.keys(m.gemShare)));
      cp.gemShare = Object.fromEntries([...labels].map((l) => [l, mean(ms.map((m) => m.gemShare[l] ?? 0))]));
      out[pid].checkpoints[day] = cp;
    }
  }
  return out;
}

const n0 = (x) => Math.round(x).toLocaleString('fr-FR');
const n1 = (x) => (Math.round(x * 10) / 10).toLocaleString('fr-FR');
const rng = (cp, k, f = n0) => (cp[`${k}Min`] === cp[`${k}Max`] ? f(cp[k]) : `${f(cp[k])} (${f(cp[`${k}Min`])}–${f(cp[`${k}Max`])})`);

export function toMarkdown(summary, meta = {}) {
  const lines = [];
  lines.push(`# Mesure AVANT (v10.42) : revenu gratuit et invocations, vrai moteur`, '');
  lines.push(`Outil : \`node tools/sim-audit.mjs --profiles ${meta.profiles ?? 'occasionnel,regulier,tres-actif'} --seeds ${meta.seeds ?? '1,2,3'} --days ${meta.days ?? 180}${meta.fast ? ' --fast' : ''}\``);
  lines.push(`Le joueur dépense tickets et gemmes à chaque connexion (SPEND=1) ; chaque source de gemmes est comptée (GEMTRACE=1). Chaque case est la **moyenne des graines** (min–max entre parenthèses). Invocations de héros = bannières limitée + permanente ; familiers = bannière familiers. « Légendaires obtenus » = tirages SSR (doublons compris) ; « distincts » = Légendaires différents possédés, héros et familiers comptés séparément (l'audit les additionnait : 5 + 5 = « 10 différents »).`, '');
  for (const [pid, p] of Object.entries(summary)) {
    const days = Object.keys(p.checkpoints).map(Number).sort((a, b) => a - b);
    lines.push(`## ${p.name}`, '', `Graines : ${p.seeds.join(', ')}`, '');
    lines.push(`| Mesure | ${days.map((d) => `Jour ${d}`).join(' | ')} |`, `|---|${days.map(() => '---').join('|')}|`);
    const row = (label, f) => lines.push(`| ${label} | ${days.map((d) => f(p.checkpoints[d])).join(' | ')} |`);
    row('Invocations de héros', (c) => rng(c, 'pullsHeroes'));
    row('Invocations de familiers', (c) => rng(c, 'pullsPets'));
    row('Légendaires héros obtenus (tirages SSR)', (c) => rng(c, 'legendaryHeroPulls'));
    row('Légendaires familiers obtenus', (c) => rng(c, 'legendaryPetPulls'));
    row('Légendaires héros distincts', (c) => rng(c, 'legendaryHeroesOwned', n1));
    row('Légendaires familiers distincts', (c) => rng(c, 'legendaryPetsOwned', n1));
    row('Héros au maximum de copies', (c) => rng(c, 'maxedHeroes', n1));
    row('Familiers au maximum de copies', (c) => rng(c, 'maxedPets', n1));
    row('Étape (record)', (c) => rng(c, 'stage'));
    row('Monde', (c) => rng(c, 'world'));
    row('Renaissances', (c) => rng(c, 'rebirths', n1));
    row('… dont jugées rentables par le jeu', (c) => rng(c, 'rebirthsWorth', n1));
    row('… dont jugées PAS rentables', (c) => rng(c, 'rebirthsNotWorth', n1));
    row('Gemmes gagnées (cumul)', (c) => rng(c, 'gemsGained'));
    const labels = [...new Set(days.flatMap((d) => Object.keys(p.checkpoints[d].gemShare)))].sort((a, b) => (p.checkpoints[days.at(-1)].gemShare[b] ?? 0) - (p.checkpoints[days.at(-1)].gemShare[a] ?? 0));
    for (const l of labels) row(`Part des gemmes : ${l}`, (c) => `${n1((c.gemShare[l] ?? 0) * 100)} %`);
    lines.push('');
  }
  return lines.join('\n');
}

// v10.42 : gemmes gagnées par mois et par profil, lues dans la mesure (docs/mesures/v10.42-avant.json) pour
// tools/sim-economy.mjs. Renvoie null si le fichier manque ou n'a pas la forme attendue (l'outil retombe alors sur ses estimations).
export const MEASURE_TO_ACT = { occasional: 'occasionnel', regular: 'regulier', active: 'tres-actif' };
export function gemsPerMonthFromMeasure(path = join(ROOT, 'docs/mesures/v10.42-avant.json')) {
  try {
    const { summary } = JSON.parse(readFileSync(path, 'utf8'));
    const out = {};
    for (const [act, pid] of Object.entries(MEASURE_TO_ACT)) {
      const cps = Object.values(summary?.[pid]?.checkpoints ?? {});
      const cp = cps.sort((a, b) => b.day - a.day)[0];
      if (!cp || !(cp.gemsGained > 0) || !(cp.day > 0)) return null;
      out[act] = Math.round(cp.gemsGained / (cp.day / 30));
    }
    return out;
  } catch { return null; }
}

// ---------- Lancement des processus ----------
function runWorker({ pid, seed, days, hours, fast, tickMult, lookEvery, file }) {
  const prof = AUDIT_PROFILES[pid];
  const a = [join(ROOT, 'tools/sim-audit.mjs'), '--quiet', '--audit-json', file, '--per', prof.per, '--session', prof.session, '--seed', seed, '--days', days, '--hours', hours];
  if (fast) a.push('--fast', '--tick-mult', tickMult, '--look-every', lookEvery);
  return new Promise((res, rej) => {
    const t0 = performance.now();
    const ch = spawn(process.execPath, a.map(String), { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, SPEND: '1', GEMTRACE: '1' } });
    ch.on('exit', (code) => (code === 0 ? res(performance.now() - t0) : rej(new Error(`${pid} graine ${seed} : code ${code}`))));
  });
}

export async function collectRuns({ profiles, seeds, days, hours = 4, fast = false, tickMult = 1, lookEvery = 5, dir, concurrency = Math.max(1, Math.min(4, cpus().length)), log = console.log }) {
  mkdirSync(dir, { recursive: true });
  const jobs = [];
  for (const pid of profiles) for (const seed of seeds) jobs.push({ pid, seed, days, hours, fast, tickMult, lookEvery, file: join(dir, `${pid}-s${seed}-${days}j${fast ? `-fast${tickMult}-${lookEvery}` : ''}.json`) });
  // Les plus lents d'abord (très actif), pour finir en même temps.
  jobs.sort((a, b) => AUDIT_PROFILES[b.pid].per * AUDIT_PROFILES[b.pid].session - AUDIT_PROFILES[a.pid].per * AUDIT_PROFILES[a.pid].session);
  const times = {};
  let next = 0;
  const lane = async () => {
    while (next < jobs.length) {
      const j = jobs[next++];
      if (existsSync(j.file)) { log(`déjà fait : ${j.pid} graine ${j.seed}`); continue; }
      log(`départ : ${j.pid} graine ${j.seed} (${days} jours${fast ? ', rapide' : ''})`);
      times[`${j.pid}-s${j.seed}`] = await runWorker(j);
      log(`fini : ${j.pid} graine ${j.seed} en ${Math.round(times[`${j.pid}-s${j.seed}`] / 1000)} s`);
    }
  };
  await Promise.all(Array.from({ length: concurrency }, lane));
  const runs = {};
  for (const j of jobs) (runs[j.pid] ??= []).push(JSON.parse(readFileSync(j.file, 'utf8')));
  for (const pid of Object.keys(runs)) runs[pid].sort((a, b) => a.seed - b.seed);
  return { runs, times };
}

// Écart relatif entre deux résumés (mode rapide contre mode normal) sur les mesures principales.
export function compareSummaries(a, b, day) {
  const keys = ['pullsHeroes', 'pullsPets', 'legendaryHeroPulls', 'legendaryPetPulls', 'maxedHeroes', 'stage', 'rebirths', 'gemsGained'];
  const rows = [];
  for (const pid of Object.keys(a)) {
    const ca = a[pid].checkpoints[day], cb = b[pid]?.checkpoints[day];
    if (!ca || !cb) continue;
    for (const k of keys) rows.push({ profile: pid, key: k, normal: ca[k], fast: cb[k], rel: ca[k] === 0 ? (cb[k] === 0 ? 0 : 1) : (cb[k] - ca[k]) / ca[k] });
  }
  return rows;
}

// Sortie par défaut : un dossier daté, jamais la mesure versionnée.
export function defaultOut(now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\..*/, '').replace('T', '-');
  return `docs/mesures/essai-${stamp}/mesure`;
}

export async function runAudit(args) {
  const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
  const profiles = opt('--profiles', 'occasionnel,regulier,tres-actif').split(',').map((s) => s.trim()).filter(Boolean);
  for (const p of profiles) if (!AUDIT_PROFILES[p]) throw new Error(`profil inconnu : ${p} (attendu : ${Object.keys(AUDIT_PROFILES).join(', ')})`);
  const seeds = opt('--seeds', '1,2,3').split(',').map(Number);
  const days = Number(opt('--days', 180));
  const hours = Number(opt('--hours', 4));
  const fast = args.includes('--fast');
  const tickMult = fast ? Number(opt('--tick-mult', 2)) : 1;
  const lookEvery = fast ? Number(opt('--look-every', 5)) : 5;
  // Par défaut : un dossier daté, pour ne jamais écraser la mesure versionnée (docs/mesures/v10.42-avant). Passer --out pour la remplacer exprès.
  const out = resolve(ROOT, opt('--out', defaultOut()));
  const concurrency = Number(opt('--jobs', Math.max(1, Math.min(4, cpus().length))));
  const checkpoints = CHECKPOINTS.filter((d) => d <= days + 1);
  if (!checkpoints.includes(days) && days < CHECKPOINTS.at(-1)) checkpoints.push(days);
  mkdirSync(dirname(out), { recursive: true });
  const { runs, times } = await collectRuns({ profiles, seeds, days, hours, fast, tickMult, lookEvery, dir: `${out}-runs`, concurrency });
  const summary = summarize(runs, checkpoints);
  const meta = { version: 'v10.42', profiles: profiles.join(','), seeds: seeds.join(','), days, hours, fast, tickMult, lookEvery, secondsPerRun: Object.fromEntries(Object.entries(times).map(([k, v]) => [k, Math.round(v / 1000)])) };
  writeFileSync(`${out}.json`, JSON.stringify({ meta, summary }, null, 1));
  const md = toMarkdown(summary, meta);
  writeFileSync(`${out}.md`, md + '\n');
  console.log(md);
  console.log(`\nÉcrit : ${out}.json et ${out}.md`);
}
