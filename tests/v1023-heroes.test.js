// v10.23 lot C-4 : personnages du mois (Bram, Hivria, Kael, Séraphine, Moussette, Lysandre, Orin, Nyx) : données, rôles,
// éléments, liens, vedettes, traductions, héros gratuit (étapes 10, 20, 30 et boutique, une seule fois chacune), équilibrage
// (gratuit utile, aucun ne tue un boss d'un coup) et révélation soignée de l'invocation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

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
const DRAWN = ['bram', 'hivria', 'orin', 'nyx']; // v10.24 lot 3, v10.24.1 (Orin, Nyx)
const DRAWN = ['bram', 'hivria', 'kael', 'seraphine', 'moussette', 'lysandre']; // v10.24 lot 3, v10.24.1 février et mars
const { EVENT_UNITS, EVENT_UNIT_IDS, EVENT_UNIT_ELEMENT, EVENT_UNIT_ROLES, EVENT_RECOLOR, IMAGE_07_GAPS, sanitizeEventHero } = await import('../src/data/event-units.js');
const { UNITS } = await import('../src/data/banners.js');
const { COMPANIONS } = await import('../src/data/companions.js');
const { COMPANION_ROLES } = await import('../src/data/synergies.js');
const { unitElement } = await import('../src/core/elements.js');
const { BONDS } = await import('../src/data/bonds.js');
const { AURA_COLORS } = await import('../src/data/auras.js');
const { LIVE_FEATURED_UNITS } = await import('../src/data/live-catalog.js');
const { SEASONS, SEASON_PENDING_IDS } = await import('../src/data/seasons/index.js');
const { festMonth, sanitizeFestRecord } = await import('../src/data/fest.js');
const { currentFest, festRecord } = await import('../src/core/fest.js');
const { freeHeroProgress, grantFreeHeroCopy, revealInfo } = await import('../src/core/event-heroes.js');
const { companionSkills } = await import('../src/core/companions.js');
const { computeHeroStats } = await import('../src/core/stats.js');
const { createCombat } = await import('../src/core/combat.js');
const { WorldBossFight } = await import('../src/core/world-boss.js');
const { EXACT_1023_UNITS: EN } = await import('../src/i18n/en-1023-units.js');
const { EXACT_1023_UNITS: KO } = await import('../src/i18n/ko-1023-units.js');

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
const byId = (id) => UNITS.find((u) => u.id === id);

test('8 personnages du mois : rareté, élément, rôle (image 07, règle des rôles de bannière)', () => {
  assert.deepEqual(EVENT_UNIT_IDS, ['bram', 'hivria', 'kael', 'seraphine', 'moussette', 'lysandre', 'orin', 'nyx']);
  const expect = {
    bram: ['epic', 'blue', 'guardian'], hivria: ['legendary', 'blue', 'mage'], kael: ['epic', 'red', 'berserker'],
    seraphine: ['legendary', 'red', 'berserker'], moussette: ['epic', 'green', 'healer'], lysandre: ['legendary', 'green', 'archer'],
    orin: ['epic', 'light', 'healer'], nyx: ['legendary', 'dark', 'assassin'],
  };
  for (const u of EVENT_UNITS) {
    assert.equal(byId(u.id), u, `${u.id} dans UNITS`);
    assert.ok(!COMPANIONS.includes(u), 'hors bassin permanent');
    const drawn = DRAWN.includes(u.id); // v10.24 lot 3 : Bram et Hivria dessinés
    assert.ok(u.bannerOnly && u.kind === 'ally' && (drawn ? existsSync(u.portrait) : u.portrait === null), `${u.id} : limité, portrait`);
    assert.deepEqual([u.rarity, unitElement(u.id), COMPANION_ROLES[u.id]], expect[u.id], u.id);
    assert.equal(EVENT_UNIT_ELEMENT[u.id], unitElement(u.id));
    assert.equal(EVENT_UNIT_ROLES[u.id], COMPANION_ROLES[u.id]);
    assert.ok(AURA_COLORS[u.id]?.length >= (u.rarity === 'legendary' ? 3 : 2), `${u.id} : aura`);
    assert.ok(drawn ? !EVENT_RECOLOR[u.sprite] : EVENT_RECOLOR[u.sprite] && byId(EVENT_RECOLOR[u.sprite].from.slice(5)), `${u.id} : sprite dessiné ou provisoire`);
    assert.ok(IMAGE_07_GAPS[u.id], `${u.id} : écarts avec l'image notés`);
    if (u.rarity === 'legendary') {
      assert.ok(['archer', 'assassin', 'mage', 'berserker'].includes(COMPANION_ROLES[u.id]), 'rôle de bannière');
      assert.ok(LIVE_FEATURED_UNITS[u.id]?.limited, `${u.id} : vedette activable`);
      assert.ok(u.ultimate, `${u.id} : ultime`);
    }
    for (const t of [u.name, u.title, u.skill.name, u.skill.text, u.ultimate?.name, u.ultimate?.text].filter(Boolean)) {
      assert.ok(EN[t] && KO[t], `traduction manquante : ${t}`);
    }
  }
  for (const b of BONDS.filter((x) => x.pair.some((id) => EVENT_UNIT_IDS.includes(id)))) {
    for (const t of [b.name, ...b.scene]) assert.ok(EN[t] && KO[t], `traduction du lien : ${t}`);
  }
});

test('configuration des mois : ids créés, retirés de SEASON_PENDING_IDS, gratuit Épique et vedette Légendaire', () => {
  for (const id of EVENT_UNIT_IDS) assert.ok(!SEASON_PENDING_IDS.unit.includes(id));
  const want = { '2027-01': ['hivria', 'bram'], '2027-02': ['seraphine', 'kael'], '2027-03': ['lysandre', 'moussette'], '2027-04': ['nyx', 'orin'] };
  for (const [k, [featured, free]] of Object.entries(want)) {
    assert.deepEqual([SEASONS[k].featured, SEASONS[k].freeHero], [featured, free]);
    const mo = festMonth(Object.keys(want).indexOf(k));
    assert.deepEqual([mo.grand.featured, mo.grand.freeHero], [featured, free], k);
  }
});

test('héros gratuit : étapes 10, 20, 30 et boutique, une seule copie par clé, rien hors du grand événement', () => {
  const s = createNewState();
  const jan = at(2027, 1, 5);
  const f = currentFest(jan);
  assert.equal(f.kind, 'grand');
  assert.equal(f.freeHero, 'bram');
  const p0 = freeHeroProgress(s, jan);
  assert.deepEqual(p0.steps, [{ at: 10, got: false }, { at: 20, got: false }, { at: 30, got: false }, { at: 'shop', got: false }]);
  assert.equal(p0.id, 'bram');
  const a = grantFreeHeroCopy(s, f, 10);
  assert.ok(a?.isNew, 'étape 10 : le héros');
  assert.equal(s.companions.owned.bram.stars, 1);
  assert.equal(grantFreeHeroCopy(s, f, 10), null, 'jamais deux fois');
  assert.equal(grantFreeHeroCopy(s, f, 15), null, 'clé inconnue');
  grantFreeHeroCopy(s, f, 20); grantFreeHeroCopy(s, f, '30'); grantFreeHeroCopy(s, f, 'shop');
  assert.equal(s.companions.owned.bram.stars, 4, '4 copies au plus dans le mois');
  const p1 = freeHeroProgress(s, jan);
  assert.equal(p1.got, 4);
  assert.ok(p1.steps.every((x) => x.got));
  // Enregistrement propre au mois : nettoyé et gardé par la sauvegarde.
  assert.deepEqual(festRecord(s, jan).fest.hero.got, ['10', '20', '30', 'shop']);
  assert.deepEqual(sanitizeFestRecord(festRecord(s, jan).fest).hero, { got: ['10', '20', '30', 'shop'] });
  assert.deepEqual(sanitizeEventHero({ got: ['10', 'x', 10, 'shop', '99'] }), { got: ['10', 'shop'] });
  const back = sanitizeState(JSON.parse(JSON.stringify(s)));
  assert.equal(back.companions.owned.bram.stars, 4);
  // Février : autre mois, autre héros (Kael), compteur neuf.
  const feb = at(2027, 2, 3);
  assert.equal(freeHeroProgress(s, feb).id, 'kael');
  assert.equal(freeHeroProgress(s, feb).got, 0);
  // Jours 15 à 28 (secondaire) et Festival des Aurores : pas de héros gratuit du grand événement.
  assert.equal(freeHeroProgress(s, at(2027, 1, 20)), null);
  assert.equal(freeHeroProgress(s, at(2026, 12, 20)), null);
  assert.equal(grantFreeHeroCopy(s, currentFest(at(2027, 1, 20)), 10), null);
});

test('équilibrage : le gratuit est utile (au niveau des Épiques permanents), les Légendaires au niveau des SSR', () => {
  // Valeur d'une compétence par seconde (coup × coups, zone comptée sur 3 ennemis, soin, cri et bouclier en équivalent).
  const per = (sk) => (sk.type === 'hit' ? sk.value * (sk.hits ?? 1) : sk.type === 'burst' ? sk.value * 3 : sk.type === 'heal' ? sk.value / 12
    : sk.type === 'rally' ? (sk.value * sk.duration) / 60 : sk.type === 'shield' ? (sk.value * sk.duration) / 60 : 0) / sk.every;
  const passiveSum = (u) => Object.values(u.passive).reduce((a, v) => a + v, 0);
  const epics = COMPANIONS.filter((c) => c.kind === 'ally' && c.rarity === 'epic');
  const ssr = COMPANIONS.filter((c) => c.kind === 'ally' && c.rarity === 'legendary');
  const minEpicPassive = Math.min(...epics.map(passiveSum));
  for (const u of EVENT_UNITS) {
    if (u.rarity === 'epic') {
      assert.ok(passiveSum(u) >= minEpicPassive, `${u.id} : passif au moins celui d'un Épique permanent`);
      assert.ok(per(u.skill) > 0, `${u.id} : compétence qui sert`);
    } else {
      const top = Math.max(...ssr.map((c) => per(c.skill)));
      assert.ok(per(u.skill) <= top * 1.5, `${u.id} : compétence pas démesurée (${per(u.skill)} / ${top})`);
      assert.ok(passiveSum(u) <= Math.max(...ssr.map(passiveSum), 20), `${u.id} : passif d'un SSR permanent au plus`);
    }
  }
});

test('aucun ne tue un boss en un coup (compétence, ultime, liens actifs, 6 exemplaires)', () => {
  const st = sanitizeState(JSON.parse(readFileSync('tests/fixtures/endgame.json', 'utf8')));
  for (const id of EVENT_UNIT_IDS) st.companions.owned[id] = { level: 20, stars: 6 };
  const probe = new WorldBossFight(st, { seed: 7, maxHp: 0 }).finish().damage * 1.05;
  for (const [a, b] of [['bram', 'hivria'], ['kael', 'seraphine'], ['moussette', 'lysandre'], ['orin', 'nyx']]) {
    st.companions.equipped = [a, b];
    const stats = computeHeroStats(st);
    for (const id of [a, b]) {
      const skills = companionSkills(st, id);
      const top = Math.max(...skills.map((s) => (s.type === 'hit' ? s.value * (s.hits ?? 1) : s.type === 'burst' ? s.value : 0)));
      const worst = stats.damage * top * 3 /* plafond du multiplicateur de compagnon */ * (stats.critMultiplier ?? 2) * 1.5 /* élément */;
      const s2 = JSON.parse(JSON.stringify(st)); s2.stage = st.maxStage; s2.wave = 99;
      const boss = createCombat(s2).enemies.find((e) => e.boss);
      if (boss) assert.ok(worst < boss.maxHp, `${id} : ${worst} ≥ ${boss.maxHp}`);
      assert.ok(worst < probe * 0.5, `${id} : ${worst} / barre ${probe}`);
    }
    // Combat réel de World Boss (60 s) : jamais un pas qui vide la barre.
    const f = new WorldBossFight(st, { bossId: 'aurorax', seed: 5, maxHp: 1e12 });
    let last = 0, maxStep = 0;
    while (!f.done) { f.tick(); maxStep = Math.max(maxStep, f.damage - last); last = f.damage; }
    assert.ok(maxStep < probe * 0.5, `${a}+${b} : plus gros pas ${maxStep} / barre ${probe}`);
  }
});

test('sprites provisoires recolorés (pas le dessin final), révélation : nom, titre, rôle, élément, « Portrait à faire »', async () => {
  const { SPRITES } = await import('../src/render/sprites.js');
  await import('../src/render/ally-anim.js');
  for (const u of EVENT_UNITS) {
    assert.ok(SPRITES[u.sprite], `${u.sprite} présent`);
    if (DRAWN.includes(u.id)) continue; // v10.24 lot 3 : vrai sprite PixelLab
    assert.notDeepEqual(SPRITES[u.sprite].pal, SPRITES[EVENT_RECOLOR[u.sprite].from].pal, `${u.id} : palette différente de la source`);
  }
  const h = revealInfo('hivria');
  assert.deepEqual([h.name, h.title, h.role.label, h.element.name, h.limited, h.portraitTodo], ['Hivria', 'Sorcière du Blizzard', 'Mage', 'Eau', true, false]);
  assert.ok(existsSync(h.reveal), 'révélation dessinée');
  assert.equal(revealInfo('kael').portraitTodo, false);
  assert.ok(existsSync(revealInfo('seraphine').reveal), 'révélation de Séraphine dessinée');
  assert.ok(existsSync(revealInfo('lysandre').reveal), 'révélation de Lysandre dessinée');
  assert.equal(revealInfo('nyx').role.label, 'Assassin');
  assert.equal(revealInfo('archangel').portraitTodo, false, 'un SSR dessiné n\'affiche pas « à faire »');
  assert.equal(revealInfo('nope'), null);
  const fx = readFileSync('src/ui/summon-fx.js', 'utf8');
  assert.match(fx, /\/\/ v10\.23 lot C-4/);
  assert.match(fx, /Portrait à faire/);
  // Feuille de la révélation : téléphone et PC séparés (l'animation est sur <body>, la classe `sfx-phone` suit #app.m-phone).
  const css = readFileSync('src/ui/heroes1023.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const sels = css.split('}').map((r) => r.split('{')[0].trim()).filter((s) => s && !s.startsWith('@') && !/^(from|to|\d)/.test(s));
  for (const s of sels) assert.match(s, /^\.summon-fx/, `« ${s} » reste dans la révélation`);
  for (const s of sels.filter((x) => /flex-direction|canvas|-name|-title|-txt|-tags/.test(x) && /(sfx-phone)/.test(x))) assert.match(s, /^\.summon-fx(\.sfx-phone|:not\(\.sfx-phone\))/);
  assert.ok(readFileSync('index.html', 'utf8').includes('src/ui/heroes1023.css'));
});
