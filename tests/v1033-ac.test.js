// v10.33.0 (points A.1, A.2, B.6, C ; tests E.2 et E.3) : cadence des cartes « Nouveau » et des bulles, carte 1/3 en haut de la scène,
// scène « Lien » après « Bon retour », coffre de butin et notions jamais l'un sur l'autre (PC).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const ctx2d = new Proxy({}, { get: (t, k) => (k === 'getImageData' || k === 'createImageData' ? (x, y, w = 1, h = 1) => ({ data: new Uint8ClampedArray(Math.max(1, (w | 0) * (h | 0)) * 4), width: w, height: h }) : k === 'measureText' ? () => ({ width: 1 }) : k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
const realDoc = globalThis.document;
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx2d, toDataURL: () => 'data:' }) };
const { sanitizeState } = await import('../src/core/state.js');
const { maybeLearnCard, firstResourceBubble, learnSlot, learnBusy, LEARN } = await import('../src/ui/learn.js');
const text = (p) => readFileSync(p, 'utf8');

// Faux document : éléments vivants repérés par leur classe, retirés par remove() (ou par le temps).
function fakeDom() {
  const live = [];
  const match = (sel, e) => sel.split(',').map((x) => x.trim()).some((x) => e.className.split(' ').includes(x.replace(/^\./, '').replace(/^.*\s\./, '')));
  const mk = () => { const e = { className: '', dataset: {}, innerHTML: '', addEventListener() {}, querySelector: () => ({ addEventListener() {} }), remove() { const i = live.indexOf(e); if (i >= 0) live.splice(i, 1); }, offsetParent: {} }; return e; };
  const doc = {
    createElement: () => mk(),
    getElementById: () => null,
    querySelector: (sel) => live.find((e) => match(sel, e)) ?? null,
    querySelectorAll: (sel) => live.filter((e) => match(sel, e)),
    body: { appendChild(e) { live.push(e); } },
  };
  const host = { appendChild(e) { live.push(e); } };
  return { doc, live, host };
}

test('E.2 — partie neuve jusqu\'à l\'étape 20 : au plus 1 carte ou bulle par tranche de 2 étapes, jamais 2 dans la même minute', () => {
  const saved = globalThis.document;
  const { doc, live, host } = fakeDom();
  globalThis.document = doc;
  try {
    const s = sanitizeState({});
    s.unlocks = { done: [], base: {} };
    s.ui.menusOpen = [];
    s.gems = 100; s.keys = 3; s.fragments = 5; s.materials = { shards: 20 };
    let t = 0;
    const ui = { $: () => host, glossCard() {}, learnClock: () => t, tabVisible: {}, tab: null, openTab() {}, toast() {}, lootBag: { toggle() {} } };
    const events = []; // { t, stage, kind }
    let seenCount = 0;
    for (t = 0; t < 520 * 1000; t += 1000) {
      const stage = Math.min(20, 1 + Math.floor(t / 22000));
      s.records.bestStage = s.maxStage = stage;
      s.records.bossesDefeated = Math.floor(stage / 5);
      if (stage >= 3 && !s.ui.seenTabs?.includes('summon') && t > 130000) (s.ui.seenTabs ??= []).push('summon'); // le joueur ouvre l'Invocation à 2 min 10
      for (const e of [...live]) if (t - (e.bornAt ?? (e.bornAt = t)) >= 6000) e.remove(); // lue puis fermée en 6 s
      const before = live.length;
      maybeLearnCard(ui, s);
      firstResourceBubble(ui, s);
      for (const e of live) if (e.bornAt === undefined) { events.push({ t, stage, slot: learnSlot(s), kind: /learn-card/.test(e.className) ? 'carte' : 'bulle' }); }
      seenCount += live.length - before;
    }
    if (process.env.DBG) console.log(JSON.stringify(events));
    assert.ok(events.length >= 5, `des notions arrivent bien (${events.length})`);
    const perSlot = {};
    for (const e of events) perSlot[e.slot] = (perSlot[e.slot] ?? 0) + 1;
    for (const [slot, n] of Object.entries(perSlot)) assert.ok(n <= 1, `tranche ${slot} : ${n} cartes/bulles`);
    for (let i = 1; i < events.length; i++) assert.ok(events[i].t - events[i - 1].t >= 60000, `2 messages en moins d'une minute : ${JSON.stringify(events[i - 1])} puis ${JSON.stringify(events[i])}`);
    // La bulle Gemmes attend l'ouverture de l'Invocation (2 min 10) : jamais avant.
    const gem = events.find((e) => e.kind === 'bulle');
    assert.ok(!gem || gem.t >= 130000, 'bulle de ressource avant la 1re ouverture de son écran');
    assert.ok(seenCount === events.length);
  } finally { globalThis.document = saved; }
});

test('E.2 — la Préparation (éléments, +50 %) n\'arrive pas avant l\'étape 25', () => {
  const src = text('src/main.js');
  assert.match(src, /function preparationCheck[\s\S]{0,900}< 25\) return;/);
});

test('A.2 — une bulle de ressource attend la 1re ouverture de son écran (seenTabs)', () => {
  const saved = globalThis.document;
  const { doc, live, host } = fakeDom();
  globalThis.document = doc;
  try {
    const s = sanitizeState({});
    s.unlocks = { done: ['summon'], base: {} };
    s.gems = 50; s.maxStage = s.records.bestStage = 8; s.records.bossesDefeated = 2;
    const ui = { $: () => host, glossCard() {}, learnClock: () => 1e6 };
    firstResourceBubble(ui, s);
    assert.equal(live.length, 0, 'écran Invocation jamais ouvert : pas de bulle');
    s.ui.seenTabs = ['summon'];
    firstResourceBubble(ui, s);
    assert.equal(live.length, 1);
  } finally { globalThis.document = saved; }
});

test('E.3 — PC : Invocation ouverte + coffre + notion nouvelle : la notion attend, le coffre attend, « Forge » attend la fin de l\'Invocation', () => {
  const saved = globalThis.document;
  const { doc, live, host } = fakeDom();
  globalThis.document = doc;
  try {
    const s = sanitizeState({});
    s.unlocks = { done: [], base: {} };
    s.maxStage = s.records.bestStage = 12; s.records.bossesDefeated = 3;
    s.ui.learned = LEARN.filter((x) => x.id !== 'forge').map((x) => x.id); // seule « Forge » reste
    const ui = { $: () => host, learnClock: () => 1e6, tabVisible: {}, tab: 'summon', lootBag: { open: false, toggle() {} }, root: { classList: { contains: () => false } } };
    assert.equal(learnBusy(ui), true, 'Invocation ouverte : cadre occupé');
    maybeLearnCard(ui, s);
    assert.equal(live.length, 0, 'aucune carte « Nouveau » pendant l\'Invocation');
    ui.tab = null; ui.lootBag.open = true;
    maybeLearnCard(ui, s);
    assert.equal(live.length, 0, 'aucune carte pendant le coffre ouvert');
    ui.lootBag.open = false;
    maybeLearnCard(ui, s);
    assert.equal(live.length, 1, 'une seule carte, une fois tout fermé');
    assert.ok(!(s.ui.learned.includes('forge')) || live[0].innerHTML.includes('Forge'));
  } finally { globalThis.document = saved; }
});

test('E.3 — « Nouveau : Forge » ne s\'affiche pas pendant l\'Invocation (même panneau fermé : animation de tirage)', () => {
  const src = text('src/ui/learn.js');
  assert.match(src, /L\.id === 'forge' && summonBusy\(ui\)/);
  assert.match(src, /ui\.tab === 'summon'.*\.summon-fx/s);
});

test('C.1 — le coffre de butin attend la fermeture de la fenêtre de côté (PC) ; sur téléphone rien ne change', () => {
  const src = text('src/ui/loot-bag.js');
  assert.match(src, /windowOpen\(\)[\s\S]{0,200}m-phone[\s\S]{0,60}return false/);
  assert.match(src, /this\.pending = true/);
  assert.match(src, /else if \(this\.pending && !this\.windowOpen\(\)\) this\.toggle\(true\)/);
});

test('A.1 — carte 1/3 : phrase simple, détail 65 % / 24 h dans le « ? », posée en haut (PC : à droite ; téléphone : 1/3 de la scène au plus)', () => {
  const src = text('src/ui/onboarding.js');
  assert.ok(src.includes('Ton héros se bat tout seul, même jeu fermé. Toi, tu le rends plus fort.'));
  assert.match(src, /more: `Jeu fermé, il gagne encore \$\{Math\.round\(BALANCE\.offline\.farmMultiplier \* 100\)\} % du rythme, \$\{BALANCE\.offline\.capHours\} h au plus/);
  assert.ok(!/65 % du rythme[^`]*résumé vous attend/.test(src));
  assert.match(src, /tour-top-phone/); assert.match(src, /tour-top-pc/);
  assert.match(src, /Math\.floor\(r\.height \/ 3\)/);
});

test('B.6 — la scène « Lien » attend « Bon retour », les cartes et les panneaux', () => {
  const src = text('src/main.js');
  const m = src.match(/const bondBusy = [^\n]+/)?.[0] ?? '';
  for (const k of ['#modal', 'learn-card', 'howto-card', 'res-bubble', 'best-card', 'cinematic', 'ui.tab']) assert.ok(m.includes(k) || m.includes(k.replace('#', '')), `bondBusy ignore ${k}`);
  assert.match(src, /function highlightBond\(b\) \{[\s\S]{0,260}if \(bondBusy\(\)\) return;/);
  // pendant la scène (.cinematic), cartes et bulles attendent
  assert.match(text('src/ui/learn.js'), /#modal:not\(\.hidden\), \.tour, \.cinematic/);
  assert.match(text('src/ui/ui.js'), /\.best-cards \.best-card, \.cinematic'\)/);
});

test('B.6 — un « Moment fort » ne démarre pas par-dessus une carte ou une bulle ouverte (il attend, la scène « Lien » aussi)', async () => {
  const { AnnounceQueue } = await import('../src/ui/announce-queue.js');
  const q = new AnnounceQueue();
  q.push({ kind: 'moment', ms: 3000 });
  assert.equal(q.tick(1000, { cardOpen: true }).start, null, 'carte ouverte : rien ne démarre');
  assert.equal(q.size, 1);
  assert.equal(q.tick(2000, { cardOpen: false }).start?.kind, 'moment', 'carte fermée : le moment démarre');
});

test('C.1 — PC : le volet du coffre s\'arrête au-dessus du bandeau du bas (« Tout récupérer » et Butin restent visibles)', () => {
  const src = text('src/ui/loot-bag.js');
  assert.match(src, /clearDock\(\) \{[\s\S]{0,400}combat-console[\s\S]{0,300}sheet\.style\.bottom/);
  assert.match(src, /if \(this\.open\) this\.clearDock\(\)/);
});

test('B.6 (essai 3) — pendant la scène « Lien » : coffre d\'étape, Chemin du héros et bulles sont cachés', () => {
  assert.match(text('src/main.js'), /classList\.add\('cine-lien'\)/);
  const css = text('src/ui/v1033-learn.css');
  const rule = css.match(/#stage-area:has\(\.cinematic\.cine-lien\)[^{]+\{[^}]+\}/)?.[0] ?? '';
  for (const k of ['#hud106', '.stage-chest', '.res-bubble', '.learn-card']) assert.ok(rule.includes(k), `cache ${k}`);
  assert.match(rule, /visibility: hidden/);
});

test('C (essai 3) — le message du coffre de butin n\'utilise plus la ligne d\'info étroite (texte jamais cassé mot par mot)', () => {
  const src = text('src/ui/loot-bag.js');
  assert.doesNotMatch(src, /ui\.toast\?\.\('Le coffre de butin/);
  assert.match(src, /note\(text\) \{/);
  const css = text('src/ui/v1033-learn.css');
  assert.match(css, /\.lb-note \{[^}]*font: 800 14px/);
  assert.match(css, /\.panel-open:not\(\.m-phone\) #combat-console #news:not\(\.empty\) \{ position: fixed/);
});

void realDoc; void createRequire;
