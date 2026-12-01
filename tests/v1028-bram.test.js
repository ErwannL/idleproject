// v10.28.0 C : le héros gratuit du mois se monte au max avec le grand événement seul (compétences au niveau 10, 6 exemplaires).
import test from 'node:test';
import assert from 'node:assert/strict';
import { SKILL_COSTS } from '../src/data/progression.js';
import { FEST_MISSIONS, FEST_SHOPS } from '../src/data/fest.js';
import { EVENT_CHALLENGES, EXPEDITION } from '../src/data/event-relics.js';
import { GENERIC_QUESTS } from '../src/data/event-quests.js';
import { SEASONS } from '../src/data/seasons/index.js';

const KEYS = ['grimoire', 'ascension', 'mastery'];
const add = (t, give, n = 1) => { for (const k of KEYS) t[k] += (give?.[k] ?? 0) * n; };

export function maxCost() {
  const t = { grimoire: 0, ascension: 0, mastery: 0 };
  for (const kind of ['passive', 'active', 'ultimate']) for (const c of SKILL_COSTS[kind]) add(t, c);
  return { ...t, copies: 6 };
}

export function eventTotal(season) {
  const t = { grimoire: 0, ascension: 0, mastery: 0, copies: 0 };
  for (const q of season?.quests ?? GENERIC_QUESTS) { add(t, q.give); if (q.copy) t.copies++; }
  for (const s of season?.shop ?? FEST_SHOPS.grand) { add(t, s.give, s.stock); if (s.copy === 'freeHero') t.copies += s.stock; }
  const g = FEST_MISSIONS.grand;
  for (const m of [...g.event, ...g.boss, ...g.challenges]) { add(t, m.give); if (m.copy === 'freeHero') t.copies++; }
  for (const c of EVENT_CHALLENGES) add(t, c.give);
  for (const c of EXPEDITION.chests) add(t, c.give);
  add(t, EXPEDITION.worldEndGive, EXPEDITION.worldEndStages.length);
  t.copies += EXPEDITION.freeHeroStages.length;
  return t;
}

test('10.28.0 C : coût max d\'un héros = 192 grimoires, 96 pierres, 48 essences', () => {
  assert.deepEqual(maxCost(), { grimoire: 192, ascension: 96, mastery: 48, copies: 6 });
});

test('10.28.0 C : chaque mois, l\'événement couvre le héros gratuit au max', () => {
  const need = maxCost();
  for (const s of [null, ...Object.values(SEASONS)]) {
    const got = eventTotal(s);
    for (const k of [...KEYS, 'copies']) assert.ok(got[k] >= need[k], `${s?.month ?? 'générique'} : ${k} ${got[k]} / ${need[k]}`);
  }
  assert.deepEqual(eventTotal(SEASONS['2027-01']), { grimoire: 205, ascension: 110, mastery: 54, copies: 6 });
});

test('10.28.0 C : fin de monde (+15 grimoires) et mission 90 étoiles (+1 exemplaire) branchées', async () => {
  const src = (f) => import('node:fs').then((fs) => fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
  assert.match(await src('../src/core/event-expedition.js'), /worldEndStages\?\.includes\(n\)/);
  assert.match(await src('../src/core/fest.js'), /grantFreeHeroCopy\(state, f, 'stars90'\)/);
  const { FREE_HERO_EXTRA_KEYS } = await import('../src/data/event-units.js');
  assert.ok(FREE_HERO_EXTRA_KEYS.includes('stars90'));
  assert.equal(FEST_SHOPS.grand.find((s) => s.id === 'mastery')?.stock, 8);
});

test('10.28.0 B : course continue (vague, récompense par festFight une fois par étape, mondes 1-3, aurore)', async () => {
  const fs = await import('node:fs');
  const run = fs.readFileSync(new URL('../src/ui/exp-run.js', import.meta.url), 'utf8');
  assert.equal(run.match(/ui\.actions\.festFight\(/g)?.length, 1, 'un seul appel à festFight (settle)');
  assert.match(run, /Partir|Arrêter/);
  assert.match(fs.readFileSync(new URL('../src/ui/fest-hub.js', import.meta.url), 'utf8'), /Partir en expédition › Étape \$\{runFrom\}/);
  const { EXP_WORLDS, PRELUDE_EACH } = await import('../src/render/fest-battle-scene.js');
  assert.equal(EXP_WORLDS.length, 3);
  assert.ok(EXP_WORLDS[2].aurora);
  assert.ok(PRELUDE_EACH > 0);
});
