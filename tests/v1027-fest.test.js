// v10.27.0 (B, D) : Expédition = vrai combat à l'écran (même issue que festFight, récompense donnée une fois), Combat
// rapide seulement à 3 étoiles, 3 régions en entier, tuile Expédition illustrée ; Défis en page, « Préparer l'équipe »,
// « Gardien : X PV · tu fais Y en N s ».
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resetLive } from '../src/core/live.js';
import { createNewState } from '../src/core/state.js';
import { festFight, festFightPreview, festRecord } from '../src/core/fest.js';
import { challengePreview, challengeStatus, startEventChallenge, teamProblem } from '../src/core/event-challenges.js';
import { FestBattleSim, MIN_SHOW, OUTRO, festGuardian } from '../src/render/fest-battle-scene.js';
import { festBattleSpec } from '../src/ui/fest-battle.js';
import { challengeRule } from '../src/ui/fest-hub.js';
import { EVENT_CHALLENGES } from '../src/data/event-relics.js';
import { BOSSES, ENEMIES } from '../src/data/enemies.js';
import { ZONES } from '../src/data/zones.js';

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
const D1 = at(2027, 1, 1);
const D8 = at(2027, 1, 8);
const fresh = () => { resetLive(); const s = createNewState(); s.maxStage = 100; return s; };
const read = (f) => readFileSync(f, 'utf8');
const ICE = ZONES.findIndex((z) => z.id === 'mountains');

test('B1 : gardiens de glace, mini-boss plus grands aux étapes 10, 20 et 30', () => {
  for (let n = 1; n <= 30; n++) {
    const g = festGuardian('mountains', n);
    if (n % 10 === 0) { assert.equal(g.boss, true, `étape ${n}`); assert.ok(BOSSES[g.type]); }
    else { assert.equal(g.boss, false); assert.ok(ENEMIES[g.type]); assert.ok(ZONES[ICE].enemies.includes(g.type)); assert.notEqual(g.type, 'ogre'); }
  }
  assert.deepEqual([10, 20, 30].map((n) => festGuardian('mountains', n).type), ['mini_frost_witch', 'mid_mammoth', 'hard_frost_giant']);
});

test('B1 : la barre de vie du combat suit le calcul de la fête (même issue que festFight)', () => {
  for (const [dps, old] of [[5, 1e9], [40, 1e9], [200, 1e9], [5000, 100], [60, 1000]]) {
    const s = fresh();
    festFight(s, 1, { dps: 100, hpOf: () => 1e12 }, D1); // force de référence
    const n = festRecord(s, D1).cleared + 1;
    const power = { dps, hpOf: () => old };
    const p = festFightPreview(s, n, power, D1);
    const sim = new FestBattleSim(s, { type: 'ice_wolf', boss: false, zone: ICE, level: 10, seconds: 30, need: p.need, have: p.have, seed: 7 });
    assert.equal(sim.win, p.win);
    let guard = 0;
    while (!sim.done && guard++ < 60 * 40) sim.tick();
    assert.ok(sim.done);
    if (p.win) {
      assert.equal(sim.frac, 0, 'gardien vaincu');
      assert.ok(sim.killAt >= Math.min(30, MIN_SHOW) && sim.killAt <= 30);
      assert.ok(Math.abs(sim.realKill - (30 * p.need) / p.have) < 1e-9);
      assert.ok(sim.time >= sim.killAt + OUTRO - 1e-9);
    } else {
      assert.ok(Math.abs(sim.frac - (1 - p.have / p.need)) < 1e-6, 'PV restants = 1 - dégâts / PV');
      assert.equal(sim.timeLeft, 0);
    }
    const r = festFight(s, n, power, D1);
    assert.equal(r.won, p.win);
  }
});

test('B1 : la copie du combat ne touche pas à la partie ; Passer donne la même fin', () => {
  const s = fresh();
  const before = JSON.stringify({ gold: s.gold, stage: s.stage, kills: s.stats?.kills });
  const sim = new FestBattleSim(s, { type: 'yeti', boss: false, zone: ICE, level: 5, seconds: 30, need: 100, have: 1000, seed: 1 });
  for (let i = 0; i < 120; i++) sim.tick();
  assert.equal(JSON.stringify({ gold: s.gold, stage: s.stage, kills: s.stats?.kills }), before);
  const a = new FestBattleSim(s, { type: 'yeti', boss: false, zone: ICE, level: 5, seconds: 30, need: 900, have: 1000, seed: 1 });
  a.finish();
  assert.ok(a.done && a.killed && a.frac === 0);
  const b = new FestBattleSim(s, { type: 'yeti', boss: false, zone: ICE, level: 5, seconds: 30, need: 2000, have: 1000, seed: 1 });
  b.finish();
  assert.ok(b.done && !b.killed && Math.abs(b.frac - 0.5) < 1e-9);
});

test('B1 : la récompense est donnée une seule fois, à la fin, par l\'action habituelle', () => {
  const src = read('src/ui/fest-battle.js');
  const calls = src.match(/ui\.actions\.fest(Fight|Challenge)\(/g) ?? [];
  assert.equal(calls.length, 2, 'un appel pour l\'étape, un pour le défi');
  const end = src.slice(src.indexOf('const end = () => {'), src.indexOf('const skip = () => {'));
  assert.ok(/if \(ctx\.ended\) return;\s*ctx\.ended = true;/.test(end), 'garde : une seule fin');
  assert.ok(end.includes('ui.actions.festFight(s.n)'));
  // Fermer en plein combat ou Échap : la fin est montrée (même issue), jamais un 2e appel.
  assert.ok(/if \(!ctx\.ended\) \{ skip\(\); return; \}/.test(src));
  assert.ok(/ev\.key !== 'Escape'/.test(src) && /stopImmediatePropagation/.test(src));
  // « Réduire les animations » : pas de combat animé.
  assert.ok(/if \(calm\) \{ skip\(\); return/.test(src));
});

test('B1 : fiche de combat (étape et défi) : PV, durée, décor de la région, gardien', () => {
  const s = fresh();
  const spec = festBattleSpec(s, { kind: 'stage', n: 1 }, D1);
  assert.equal(spec.kind, 'stage');
  assert.equal(spec.seconds, 30);
  assert.ok(spec.need > 0 && spec.have >= 0);
  assert.match(spec.art ?? '', /region1\.png$/);
  assert.equal(spec.region, 'Avant-poste gelé');
  assert.deepEqual(festBattleSpec(s, { kind: 'stage', n: 3 }, D1), { error: 'locked' });
  assert.deepEqual(festBattleSpec(s, { kind: 'challenge', id: 'sixty' }, D1), { error: 'locked' });
  const c = festBattleSpec(s, { kind: 'challenge', id: 'mages_only' }, D1);
  assert.equal(c.error, 'team');
  s.companions.owned.hivria = { stars: 1, level: 1 };
  s.companions.equipped = ['hivria'];
  const ok = festBattleSpec(s, { kind: 'challenge', id: 'mages_only' }, D1);
  assert.equal(ok.kind, 'challenge');
  assert.equal(ok.stars, false);
});

test('B2, B3 : la Carte recule, le héros marche, « Combat rapide » seulement à 3 étoiles, plus de « Enchaîner »', () => {
  const hub = read('src/ui/fest-hub.js');
  assert.ok(/fh-recede/.test(hub) && /fh-walker/.test(hub) && /WALK_MS/.test(hub));
  const adv = hub.slice(hub.indexOf('function adventure('), hub.indexOf('// ---- v10.27.0 (D)'));
  assert.ok(!/fest-chain/.test(adv), 'plus de calcul instantané des nouvelles étapes');
  assert.ok(/replay && stars >= 3 \? `<button type="button" class="m-btn fh-quick" data-action="fest-quick"/.test(adv));
  const fight = adv.slice(adv.indexOf('const fight ='), adv.indexOf('Carte terminée'));
  assert.equal((fight.match(/m-btn-gold/g) ?? []).length, 1, 'un seul bouton doré');
  const act = hub.slice(hub.indexOf("case 'fest-quick'"), hub.indexOf("case 'fest-stage-sel'"));
  assert.ok(/< 3\) \{ ui\.toast/.test(act), 'refus sous 3 étoiles');
  // La marche : après une 1re victoire seulement (pas en rejouant)
  assert.ok(/if \(res\?\.won && !res\.replay\) \{ ui\.festHub\.walk =/.test(hub));
  assert.ok(/!w \|\| reduceMotion\(\)/.test(hub), 'pas de marche en « Réduire les animations »');
});

test('B4 : les 3 régions en entier (PC : fiche de combat à droite ; hauteurs prises dans la zone de la fête)', () => {
  const hub = read('src/ui/fest-hub.js');
  assert.ok(/\$\{pc \? '' : `\$\{fight\}/.test(hub));
  assert.ok(/\$\{pc \? `\$\{fight\}\$\{expeditionBar\(state\)\}` : ''\}/.test(hub));
  const pc = read('src/ui/pc1027-fest.css');
  assert.ok(/\.fh-map \.fh-region \{ flex: 1 1 0; min-height: 0; \}/.test(pc));
  assert.ok(!/100vh/.test(pc), 'pas de vh : l\'écran du jeu peut être mis à l\'échelle');
  const tel = read('src/ui/tel1027-fest.css');
  assert.ok(/#app#app\.m-phone \.fest-hub \.fh-stage \{ height: 112px; \}/.test(tel));
});

test('B5 (remplacé en 10.32.0 C) : tuile « Expédition » = un vrai dessin de scène, plus le collage des 3 régions', () => {
  const ev = read('src/ui/event-page.js');
  assert.ok(!/ev-exp-prev|ev-exp-road/.test(ev));
  assert.ok(/t-\$\{id\}\$\{art \? ' drawn'/.test(ev) || /const art = T\[id\]/.test(ev));
});

test('D : aperçu d\'un défi = chiffres du combat ; un familier ne casse pas « Mages seulement »', () => {
  const s = fresh();
  festFight(s, 1, { dps: 100, hpOf: () => 1e12 }, D1);
  s.companions.owned.hivria = { stars: 1, level: 1 };
  s.companions.equipped = ['hivria', 'cat'];
  const c = EVENT_CHALLENGES.find((x) => x.id === 'mages_only');
  assert.equal(teamProblem(s, c), null, 'le familier ne compte pas');
  s.companions.equipped = ['hivria', 'squire'];
  assert.match(teamProblem(s, c), /Mages seulement/);
  s.companions.equipped = ['hivria'];
  for (const dps of [10, 100, 1e4]) {
    const power = { dps, hpOf: () => 1e6 };
    const p = challengePreview(s, 'mages_only', power, D1);
    const r = startEventChallenge(s, 'mages_only', power, D1);
    assert.equal(p.win, r.won);
    assert.equal(Math.round(p.need), Math.round(r.hp));
    assert.equal(Math.round(p.have), Math.round(r.dealt));
    assert.equal(p.seconds, 30);
  }
  // Récompense une seule fois
  const done = challengeStatus(s, D1).list.find((x) => x.id === 'mages_only').done;
  if (done) assert.equal(startEventChallenge(s, 'mages_only', { dps: 1e9, hpOf: () => 1 }, D1).again, true);
  assert.equal(challengePreview(s, 'nope', { dps: 1, hpOf: () => 1 }, D1), null);
  assert.ok(challengeStatus(s, D8).list.filter((x) => x.open).length === 3);
});

test('D : page des Défis : règle en une phrase, icônes avec bulle, jauge, Préparer l\'équipe, cadenas', () => {
  assert.equal(challengeRule(EVENT_CHALLENGES[0]), 'Seulement des Mages dans l\'équipe');
  assert.equal(challengeRule(EVENT_CHALLENGES[1]), 'Aucun Soutien dans l\'équipe');
  const hub = read('src/ui/fest-hub.js');
  const page = hub.slice(hub.indexOf('function challengesTab('), hub.indexOf('// ---- v10.27.0 : actions'));
  assert.ok(/Gardien : <b class="num">\$\{formatNumber\(p\.need\)\} PV<\/b> · tu fais <b class="num">\$\{formatNumber\(p\.have\)\}<\/b> en \$\{secs\} s/.test(hub));
  assert.ok(!/gardien niv\./.test(page));
  assert.ok(/fd-tip" role="tooltip"/.test(page));
  assert.ok(/Ouvre le jour \$\{c\.day\}/.test(page) && /icon_lock/.test(page));
  assert.ok(/data-action="fest-team-prep"/.test(page) && /Préparer l'équipe/.test(page));
  assert.ok(/const gold = c === first;/.test(page), 'un seul bouton doré sur la page');
  // « Préparer l'équipe » : v10.39, compose l'équipe du défi (challengeTeamPlan) et reste sur la page ; le filtre de rôle des Compagnons (PC et téléphone) reste disponible
  assert.ok(/challengeTeamPlan\(ui\.state, value\)/.test(hub));
  const desk = read('src/ui/panels/companions-desk.js');
  assert.ok(/COMPANION_ROLES\[c\.id\] === cr/.test(desk) && /role\|all/.test(desk));
  const phone = read('src/ui/panels/companions.js');
  assert.ok(/ui\.view\.compRole/.test(phone));
  assert.ok(/else if \(k === 'role'\) v\.compRole/.test(read('src/ui/ui.js')));
});

test('PC ≥ 12 px, PC et téléphone séparés, « Réduire les animations »', () => {
  const pc = (read('src/ui/pc1027-fest.css') + read('src/ui/pc1027-boss.css')).replace(/\/\*[\s\S]*?\*\//g, ''); // la règle reduce-motion PC vit dans pc1027-boss.css (hors garde pc-guard)
  const tel = read('src/ui/tel1027-fest.css').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of pc.matchAll(/font-size:\s*(\d+)px/g)) assert.ok(Number(m[1]) >= 12, `PC : ${m[0]}`);
  for (const m of pc.matchAll(/font:\s*\d+\s+(\d+)px/g)) assert.ok(Number(m[1]) >= 12, `PC : ${m[0]}`);
  const sels = (src) => [...src.replace(/@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '').matchAll(/([^{}]+)\{[^{}]*\}/g)].flatMap((m) => m[1].split(',').map((x) => x.trim()).filter(Boolean));
  for (const s of sels(pc)) assert.ok(/^(html\.reduce-motion )?#app(#app)?:not\(\.m-phone\)/.test(s), `PC : ${s}`);
  for (const s of sels(tel)) assert.ok(/^(html\.reduce-motion )?#app(#app)?\.m-phone/.test(s), `téléphone : ${s}`);
  assert.ok(/html\.reduce-motion #app:not\(\.m-phone\) \.fb-star\.on/.test(pc));
  assert.ok(/html\.reduce-motion #app\.m-phone \.fb-star\.on/.test(tel));
});
