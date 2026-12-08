// v10.22 (3.3, 3.4) : 4 world boss du Festival des Aurores (Grimgel, Brasko, Glacéris, Aurorax), classement d'Aurorax
// (3 essais par jour, meilleur score gardé, tranches 1 / 10 / 50 %, ligue de guilde), personnages Ysolde et Nouki.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { once } from 'node:events';
import { createServer } from 'node:http';

globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const grad = { addColorStop: () => {} };
const ctx2d = new Proxy({}, {
  get: (t, k) => (k === 'getImageData' || k === 'createImageData'
    ? (...a) => { const [w = 1, h = 1] = k === 'getImageData' ? a.slice(2) : a; return { data: new Uint8ClampedArray(Math.max(1, (w | 0) * (h | 0)) * 4), width: w, height: h }; }
    : k === 'measureText' ? () => ({ width: 1 }) : k === 'getTransform' ? () => ({ a: 1, d: 1, e: 0, f: 0 })
      : k === 'createRadialGradient' || k === 'createLinearGradient' ? () => grad : k in t ? t[k] : () => {}),
  set: (t, k, v) => { t[k] = v; return true; },
});
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => ctx2d, toDataURL: () => 'data:' }) };
globalThis.window ??= globalThis;
globalThis.Image ??= class { constructor() { this.complete = false; this.naturalWidth = 0; } addEventListener() {} };

const { createNewState, sanitizeState } = await import('../src/core/state.js');
const { WorldBossFight, pickAbility } = await import('../src/core/world-boss.js');
const { AURORA_BOSSES, AURORA_BOSS_IDS, DAY_TITANS, GRAND_BOSSES, GRAND_BOSS_IDS } = await import('../src/data/grand-bosses.js');
const { AURORA_SKILLS, AURORA_SILHOUETTES } = await import('../src/render/aurora-skills.js');
const { TITAN_SKILLS } = await import('../src/render/titan-skills.js');
const { WorldBossScene, fitFestival, PHONE_HERO_CLEAR, artLook } = await import('../src/render/world-boss-scene.js');
const { EXACT_1022_BOSS: EN } = await import('../src/i18n/en-1022-boss.js');
const { EXACT_1022_BOSS: KO } = await import('../src/i18n/ko-1022-boss.js');
const { AURORA_RANKING, auroraxStatus, startAurorax, finishAurorax, auroraBracket, auroraxReport } = await import('../src/core/aurora-boss.js');
const { FESTIVAL_UNITS } = await import('../src/data/festival-units.js');
const { companionById, companionSkills } = await import('../src/core/companions.js');
const { COMPANION_ROLES } = await import('../src/data/synergies.js');
const { unitElement } = await import('../src/core/elements.js');
const { BONDS } = await import('../src/data/bonds.js');
const { createCombat } = await import('../src/core/combat.js');
const { computeHeroStats } = await import('../src/core/stats.js');
const { AURORA_RULES, auroraBracketOf } = await import('../server/guilds.mjs');

const kit = (b) => [...b.fight.abilities, ...b.fight.phases];
const titan = DAY_TITANS[0];
const probeState = () => { const s = createNewState(); s.stage = 120; s.maxStage = 120; return s; };

test('4 nouveaux boss distincts des Titans : ids, noms, éléments, échelle, dossier et planches propres', () => {
  assert.deepEqual(AURORA_BOSS_IDS, ['grimgel', 'brasko', 'glaceris', 'aurorax']);
  const expect = { grimgel: ['blue', 1.6], brasko: ['red', 1.7], glaceris: ['blue', 1.8], aurorax: ['light', 2.0] };
  for (const b of AURORA_BOSSES) {
    assert.equal(GRAND_BOSSES[b.id], b);
    assert.ok(GRAND_BOSS_IDS.includes(b.id));
    assert.deepEqual([b.element, b.art.scale], expect[b.id]);
    assert.ok(!b.titan, 'pas un Titan');
    assert.equal(b.art.dir, `assets/world-boss/${b.id}`);
    assert.notEqual(b.art.prefix, 'colossus_', 'pas la planche du Colosse');
    for (const anim of Object.keys(b.art.anims)) {
      const f = `${b.art.dir}/${b.art.prefix}${anim}.png`;
      assert.ok(existsSync(f), f);
    }
    const [bx, by, bw, bh] = b.art.box;
    assert.ok(bx >= 0 && by >= 0 && bx + bw <= b.art.frame && by + bh <= b.art.frame, `${b.id} : silhouette dans l'image`);
  }
  assert.equal(GRAND_BOSSES.aurorax.colossal, true);
  assert.equal(new Set(AURORA_BOSSES.map((b) => b.name)).size, 4);
  for (const b of AURORA_BOSSES) assert.ok(!DAY_TITANS.some((t) => t.name === b.name));
});

test('kits : 3 attaques (from 0/1/2) et 2 phases (60 %, 30 %), ids uniques, rendus et traductions', () => {
  const seen = new Set(DAY_TITANS.flatMap((t) => kit(t).map((a) => a.id)));
  for (const b of AURORA_BOSSES) {
    const f = b.fight;
    assert.deepEqual(f.abilities.map((a) => a.from), [0, 1, 2]);
    assert.deepEqual(f.phases.map((p) => p.at), [0.6, 0.3]);
    for (const a of kit(b)) {
      assert.ok(a.id.startsWith(`${b.id}_`), a.id);
      assert.ok(!seen.has(a.id), `id en double : ${a.id}`);
      seen.add(a.id);
      assert.equal(typeof AURORA_SKILLS[a.id], 'function', `rendu manquant : ${a.id}`);
      assert.ok(!TITAN_SKILLS[a.id], 'pas une compétence de Titan');
      for (const k of [a.name, a.text]) assert.ok(EN[k] && KO[k], `traduction manquante : ${k}`);
    }
    for (const k of [b.name, b.title, b.lore]) assert.ok(EN[k] && KO[k], `traduction manquante : ${k}`);
  }
  assert.deepEqual(Object.keys(AURORA_SKILLS).length, 20);
  assert.deepEqual(AURORA_SILHOUETTES, AURORA_BOSS_IDS);
  assert.deepEqual(GRAND_BOSSES.glaceris.fight.phases[0].weak, { mul: 2, seconds: 3 });
});

test('dégâts dans les bornes des Titans : mêmes parts de PV, cadences, PV du boss et coups reçus', () => {
  const s = probeState();
  for (const b of AURORA_BOSSES) {
    const f = b.fight;
    assert.deepEqual(f.abilities.map((a) => a.hit), titan.fight.abilities.map((a) => a.hit));
    assert.deepEqual(f.phases.map((p) => [p.hit, p.speed, p.power]), titan.fight.phases.map((p) => [p.hit, p.speed, p.power]));
    for (const k of ['abilityEvery', 'abilityGap', 'abilityFirst', 'attackInterval', 'hitPct', 'hpFactor', 'awaken', 'seconds', 'boss', 'sizeMul']) assert.deepEqual(f[k], titan.fight[k], `${b.id}.${k}`);
    for (let ph = 0; ph <= 2; ph++) for (let n = 0; n < 12; n++) assert.equal(pickAbility(ph, n, f).hit, pickAbility(ph, n, titan.fight).hit);
    // Mesure (sans barre) : identique au Titan ; coups reçus : jamais plus que le Titan (à 1 % près).
    assert.equal(new WorldBossFight(s, { bossId: b.id, seed: 7, maxHp: 0 }).finish().damage, new WorldBossFight(s, { bossId: titan.id, seed: 7, maxHp: 0 }).finish().damage);
    // (Glacéris : sans son point faible, qui n'aide que le joueur — la barre descend plus vite, les phases viennent plus tôt.)
    const taken = (id) => { const w = new WorldBossFight(s, { bossId: id, seed: 11, maxHp: 459 }); w.finish(); return w.out.reduce((a, e) => a + (e.damage ?? 0), 0); };
    const weak = f.phases[0].weak;
    delete f.phases[0].weak;
    try { assert.ok(taken(b.id) <= taken(titan.id) * 1.01, `${b.id} pas plus fort qu'un Titan`); } finally { if (weak) f.phases[0].weak = weak; }
    // Chaque coup reçu reste dans les bornes d'un Titan (part des PV max × Éveil × phase).
    const w = new WorldBossFight(s, { bossId: b.id, seed: 11, maxHp: 459 }); w.finish();
    const maxHp = w.world.heroStats.maxHp;
    for (const e of w.out.filter((x) => x.damage)) assert.ok(e.damage <= maxHp * 0.26 * f.awaken ** (w.layer) * 1.3 + 1e-6, `${b.id} : coup ${e.id} trop fort`);
  }
});

test('Glacéris : l\'œil ouvert double les dégâts reçus par le boss pendant 3 s seulement', () => {
  const s = probeState();
  const f = new WorldBossFight(s, { bossId: 'glaceris', seed: 3, maxHp: 400 });
  while (!f.weak && !f.done) f.tick();
  assert.ok(f.weak, 'phase 60 % atteinte');
  assert.ok(Math.abs(f.weak.until - f.time - 3) < 1e-6);
});

test('60 s de chaque boss (scène dessinée, PC et téléphone) : ses 5 compétences jouées, effets terminés', () => {
  const st = sanitizeState(JSON.parse(readFileSync('tests/fixtures/endgame.json', 'utf8')));
  const probe = new WorldBossFight(st, { seed: 7, maxHp: 0 }).finish().damage;
  for (const b of AURORA_BOSSES) {
    for (const phone of [false, true]) {
      // Glacéris : son point faible vide la barre plus vite ; barre un peu plus longue pour voir ses 5 compétences.
      const fight = new WorldBossFight(st, { bossId: b.id, seed: 21, maxHp: Math.max(1, probe * (b.id === 'glaceris' ? 0.4 : 0.3)) });
      const scene = new WorldBossScene({ width: 1, height: 1, style: {}, parentElement: null, getContext: () => ctx2d }, fight);
      scene.phone = phone;
      scene.r.resize?.(phone ? 1230 : 1366, phone ? 1500 : 520);
      while (!fight.done) { fight.tick(); scene.frame(1 / 60); }
      scene.settle(600);
      const ids = new Set(fight.out.filter((e) => e.id).map((e) => e.id));
      for (const a of kit(b)) assert.ok(ids.has(a.id), `${b.id} : ${a.id} jamais déclenchée`);
      assert.equal(scene.titanFx.list.length, 0, 'tous les effets se terminent');
      if (phone) { // le boss ne recouvre jamais le héros
        const d = scene.drawn, [bx] = artLook(b.art).box;
        assert.ok(d.x + bx * d.k >= scene.heroX() + PHONE_HERO_CLEAR - 1, `${b.id} : sur le héros`);
      }
    }
  }
});

test('téléphone : fitFestival ancre le boss à droite et ne passe jamais sur le héros (360 à 430 px)', () => {
  for (const b of AURORA_BOSSES) {
    const box = artLook(b.art).box;
    for (const sceneRight of [900, 1230]) {
      for (const k of [2, 4, 6]) {
        const heroRight = 300 + PHONE_HERO_CLEAR;
        const r = fitFestival({ k, box, sceneRight, heroRight, screen: 390 / 1230 });
        assert.ok(r.x + box[0] * r.k >= heroRight - 1, b.id);
        assert.ok(r.x + (box[0] + box[2]) * r.k <= sceneRight, b.id);
        assert.ok(r.k <= k);
      }
    }
  }
  // PC : la barre du boss et le cadrage ne changent pas (aucune règle téléphone appliquée hors portrait).
  const src = readFileSync('src/render/world-boss-scene.js', 'utf8');
  assert.ok(/this\.art\.festival && this\.phone/.test(src));
});

test('Aurorax : 3 essais par jour, meilleur score gardé, nouvelle journée = 3 essais', () => {
  const s = probeState();
  const day = Date.UTC(2026, 11, 22, 12);
  assert.equal(AURORA_RANKING.attemptsPerDay, 3);
  assert.equal(auroraxStatus(s, day).left, 3);
  const scores = [500, 1200, 800];
  for (const dmg of scores) {
    const setup = startAurorax(s, () => 1000, day);
    assert.ok(setup);
    assert.equal(setup.bossId, 'aurorax');
    assert.match(setup.event, /^aurora-/);
    finishAurorax(s, setup, { damage: dmg, tiers: 1 });
  }
  assert.equal(startAurorax(s, () => 1000, day), null, '4e essai refusé');
  assert.equal(auroraxStatus(s, day).best, 1200);
  assert.equal(auroraxStatus(s, day + 86400000).left, 3);
  const again = startAurorax(s, () => 1000, day + 86400000);
  assert.equal(finishAurorax(s, again, { damage: 900 }).best, 1200, 'meilleur score, pas de cumul');
  // Sauvegarde rechargée : record gardé.
  assert.equal(auroraxStatus(sanitizeState(JSON.parse(JSON.stringify(s))), day + 86400000).best, 1200);
  assert.equal(auroraxReport(again, { damage: 900 }, s).event, again.event);
  // Tranches identiques côté jeu et serveur.
  assert.deepEqual(AURORA_RANKING.brackets.map((b) => [b.id, b.max]), AURORA_RULES.brackets.map((b) => [b.id, b.max]));
  for (const [a, t] of [[0, 1], [0, 200], [1, 200], [2, 200], [19, 200], [20, 200], [99, 200], [100, 200]]) assert.equal(auroraBracket(a, t).id, auroraBracketOf(a, t).id);
  assert.equal(auroraBracketOf(1, 200).id, 'top1');
  assert.equal(auroraBracketOf(20, 200).id, 'top50');
  assert.equal(auroraBracketOf(100, 200).id, 'part');
});

test('serveur : Aurorax refuse le 4e essai du jour, garde le meilleur score, tranche et ligue de guilde', async (t) => {
  const { createApp, hashPassword } = await import('../server/app.mjs');
  const { openDatabase } = await import('../server/db.mjs');
  let clock = Date.UTC(2026, 11, 22, 12);
  const db = openDatabase(':memory:');
  const app = createApp({ db, siteDir: '', webDir: '', adminPasswordHash: await hashPassword('motdepasse-admin-1'), now: () => clock });
  const server = createServer(app); server.listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(async () => { server.close(); await once(server, 'close').catch(() => {}); db.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, body, token) => {
    const h = { 'Content-Type': 'application/json' }; if (token) h.Authorization = `Bearer ${token}`;
    const res = await fetch(base + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text(); return { status: res.status, body: text ? JSON.parse(text) : null };
  };
  const tokens = [];
  for (const n of ['Ayla_A', 'Bran_B', 'Cleo_C']) tokens.push((await call('POST', '/api/register', { pseudo: n, password: 'motdepasse1' })).body.token);
  assert.equal((await call('POST', '/api/guilds', { name: 'Aurores', emblem: 'icon_star', description: '', open: true }, tokens[0])).status, 201);
  const period = 'aurora-2026';
  const report = (i, damage) => call('POST', '/api/worldboss/report', { mode: 'event', event: period, damage, power: 1e6, tiers: 1 }, tokens[i]);
  assert.equal((await report(0, 3e9)).status, 200);
  const r2 = await report(0, 5e9);
  assert.equal(r2.body.left, 1);
  assert.equal((await report(0, 1e9)).body.left, 0);
  assert.equal((await report(0, 4.5e9)).status, 429, '4e essai du jour refusé');
  clock += 86400000;
  assert.equal((await report(0, 4e9)).status, 200, 'nouvelle journée');
  await report(1, 2e9);
  await report(2, 4.8e9);
  const me = (await call('GET', `/api/worldboss/aurora?period=${period}`, undefined, tokens[0])).body;
  assert.equal(me.best, 5e9, 'meilleur score gardé (pas de cumul : 5e9, pas 13e9)');
  assert.equal(me.left, 2);
  assert.equal(me.players, 3);
  const rk = (await call('GET', `/api/worldboss/ranking?mode=event&period=${period}`, undefined, tokens[0])).body;
  assert.deepEqual(rk.players.map((p) => p.pseudo), ['Ayla_A', 'Cleo_C', 'Bran_B']);
  assert.equal(rk.guilds[0].name, 'Aurores');
  assert.equal(rk.guilds[0].score, Math.floor(5e9 / AURORA_RULES.guildTopN));
  assert.ok(rk.guilds[0].league);
  // Les fêtes gardent leurs règles (pas de limite de 3 essais).
  for (let i = 0; i < 5; i++) assert.equal((await call('POST', '/api/worldboss/report', { mode: 'event', event: 'fest-2027-02-g', damage: 1e9, power: 1e6 }, tokens[1])).status, 200);
});

test('Ysolde et Nouki : fiches, rôles, éléments, liens, sprites (v10.39 : vrais dessins, plus recolorés)', async () => {
  const ys = companionById('aurora_blade'), no = companionById('snow_hunter');
  assert.ok(ys && no);
  assert.deepEqual([ys.rarity, unitElement(ys.id), COMPANION_ROLES[ys.id]], ['legendary', 'light', 'assassin']);
  assert.deepEqual([no.rarity, unitElement(no.id), COMPANION_ROLES[no.id]], ['epic', 'blue', 'archer']);
  assert.deepEqual(ys.passive, { damagePct: 16, critChance: 4 });
  assert.deepEqual([ys.skill.every, ys.skill.value, ys.skill.hits], [6, 1.4, 3]);
  assert.deepEqual([ys.ultimate.type, ys.ultimate.value, ys.ultimate.duration], ['rally', 20, 8]);
  assert.deepEqual(no.passive, { damagePct: 10, goldPct: 8, dropChance: 5 });
  assert.deepEqual(no.skill.slow, { pct: 15, seconds: 4 });
  assert.deepEqual(BONDS.find((b) => b.id === 'aurora_frost'), { ...BONDS.find((b) => b.id === 'aurora_frost'), pair: ['aurora_blade', 'ice_empress'], bonus: { critChance: 10 } });
  assert.deepEqual(BONDS.find((b) => b.id === 'aurora_hunt').bonus, { attackSpeedPct: 10 });
  for (const u of FESTIVAL_UNITS) assert.ok(u.bannerOnly && EN[u.name] && KO[u.name] && EN[u.skill.name] && KO[u.skill.name]);
  const { SPRITES } = await import('../src/render/sprites.js');
  await import('../src/render/ally-anim.js');
  assert.ok(SPRITES.ally_aurora_blade && SPRITES.ally_snow_hunter);
  assert.notDeepEqual(SPRITES.ally_aurora_blade.pal, SPRITES.ally_rose_blade.pal, 'dessin propre');
});

test('aucun des deux ne tue un boss en un coup (compétence, ultime, liens actifs, 6 exemplaires)', () => {
  const st = sanitizeState(JSON.parse(readFileSync('tests/fixtures/endgame.json', 'utf8')));
  for (const id of ['aurora_blade', 'snow_hunter', 'ice_empress']) st.companions.owned[id] = { level: 20, stars: 6 };
  st.companions.equipped = ['aurora_blade', 'snow_hunter', 'ice_empress'].slice(0, Math.max(2, st.companions.equipped.length));
  const stats = computeHeroStats(st);
  for (const id of ['aurora_blade', 'snow_hunter']) {
    const skills = companionSkills(st, id);
    // Le plus gros coup possible d'une seule compétence (tous les coups d'une Danse boréale, critique compris).
    const top = Math.max(...skills.map((s) => (s.type === 'hit' ? s.value * (s.hits ?? 1) : s.type === 'burst' ? s.value : 0)));
    const worst = stats.damage * top * 3 /* plafond du multiplicateur de compagnon */ * (stats.critMultiplier ?? 2) * 1.5 /* avantage d'élément */;
    // Boss de campagne de l'étape record du joueur : bien plus de PV que ce coup.
    const s2 = JSON.parse(JSON.stringify(st)); s2.stage = st.maxStage; s2.wave = 99;
    const boss = createCombat(s2).enemies.find((e) => e.boss);
    if (boss) assert.ok(worst < boss.maxHp, `${id} : ${worst} ≥ ${boss.maxHp}`);
    // Grands boss : la barre du jour (PV mesurés × 1,05) n'est jamais vidée par une seule compétence.
    const day = new WorldBossFight(st, { seed: 7, maxHp: 0 }).finish().damage * 1.05;
    assert.ok(worst < day * 0.5, `${id} : ${worst} / barre ${day}`);
  }
  // Combat réel contre un boss : 60 s avec les deux, le boss du World Boss n'est jamais « vidé » en un coup.
  const f = new WorldBossFight(st, { bossId: 'aurorax', seed: 5, maxHp: 1e12 });
  let last = 0, maxStep = 0;
  while (!f.done) { f.tick(); maxStep = Math.max(maxStep, f.damage - last); last = f.damage; }
  const probe = new WorldBossFight(st, { seed: 7, maxHp: 0 }).finish().damage * 1.05;
  assert.ok(maxStep < probe * 0.5, `plus gros pas ${maxStep} / barre ${probe}`);
});
