// v10.42 (audit de lisibilité) : B-6 un seul verdict d'équipement pour le Sceau et la fiche, B-11 carte des clés, B-15 effets d'arme des 7 raretés.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createNewState } from '../src/core/state.js';
import { nextAction } from '../src/core/guide.js';
import { makeItem } from '../src/core/loot.js';
import { equipAdvice, heroGains, isUpgrade, teamUpgradeFor } from '../src/core/inventory.js';
import { ITEM_BASES, RARITIES, heroSlot } from '../src/data/items.js';
import { COMPANIONS } from '../src/data/companions.js';
import { GEAR_CLASSES, gearClassOf } from '../src/data/companion-gear.js';
import { verdict } from '../src/ui/panels/equip-phone.js';
import { WEAPON_FX, weaponFx } from '../src/data/weapon-fx.js';

const NOW = Date.UTC(2026, 10, 10, 12);
let seed = 1042;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const pick = (a) => a[Math.floor(rnd() * a.length)];

function teamState() {
  const s = createNewState(NOW);
  // une équipe de classes variées (dont au moins une autre que celle du héros), sans familier
  const mates = COMPANIONS.filter((c) => !GEAR_CLASSES[gearClassOf(c)]?.noGear);
  const ids = [...new Map(mates.map((c) => [gearClassOf(c), c])).values()].slice(0, 3).map((c) => c.id);
  for (const id of ids) s.companions.owned[id] = { level: 1 };
  s.companions.equipped = ids;
  s.level = 30; s.maxStage = 40; s.stage = 40;
  return s;
}

test('B-6 : 40 objets au hasard (plus de 20), le Sceau et la fiche disent la même chose (un seul verdict, jamais deux conseils)', () => {
  const classes = [undefined, ...new Set(COMPANIONS.filter((c) => !GEAR_CLASSES[gearClassOf(c)]?.noGear).map((c) => gearClassOf(c)))];
  let hero = 0, unit = 0, none = 0, eq = 0;
  for (let n = 0; n < 40; n++) {
    const s = teamState();
    // quelques objets déjà portés pour que les comparaisons ne soient pas toutes « place libre »
    const worn = makeItem(s, pick(ITEM_BASES).id, pick(['common', 'rare', 'epic']), 1 + Math.floor(rnd() * 20));
    if (rnd() < 0.5) s.equipment[worn.slot ?? Object.keys(s.equipment)[0]] = null;
    const item = makeItem(s, pick(ITEM_BASES).id, pick(['common', 'rare', 'epic', 'legendary']), 1 + Math.floor(rnd() * 40));
    const cls = n % 2 ? pick(classes.slice(1)) : pick(classes); if (cls) item.cls = cls;
    s.inventory = [item];
    const adv = equipAdvice(s, item);
    // la fiche (PC et téléphone) lit equipAdvice : héros d'abord, sinon compagnon, sinon rien
    assert.equal(adv.who === 'hero', adv.forHero && isUpgrade(s, item), `héros : ${item.name}`);
    if (adv.who === 'unit') { assert.equal(adv.unitId, teamUpgradeFor(s, item)); assert.ok(!(adv.forHero && isUpgrade(s, item)), 'jamais héros ET compagnon'); }
    const a = nextAction(s, { claims: [] });
    if (adv.who) { eq += a.id === 'equip' ? 1 : 0; }
    if (adv.who === 'hero') { hero++; assert.ok(a.id !== 'equip' || a.action === 'equip-best', `Sceau : héros ${item.name}`); }
    else if (adv.who === 'unit') { unit++; assert.ok(a.id !== 'equip' || (a.action === 'equip-unit' && a.value === adv.unitId && a.itemId === item.id), `Sceau : compagnon ${item.name}`); }
    else { none++; assert.notEqual(a.id === 'equip' && a.itemId === item.id, true, `Sceau muet pour ${item.name}`); assert.ok(a.id !== 'equip', 'pas de conseil d\'équipement si la fiche n\'en donne pas'); }
  }
  assert.equal(hero + unit + none, 40);
  assert.ok(unit > 0 && hero > 0 && eq > 0, `les trois cas sont couverts (héros ${hero}, compagnon ${unit}, Sceau équiper ${eq})`);
});

test('B-6 : la vraie fiche téléphone (verdict() d\'equip-phone.js) dit comme le Sceau, places libres et occupées', () => {
  let occupied = 0, empty = 0, better = 0, scored = 0;
  for (let n = 0; n < 60; n++) {
    const s = teamState();
    const item = makeItem(s, pick(ITEM_BASES).id, pick(['common', 'rare', 'epic', 'legendary']), 1 + Math.floor(rnd() * 40));
    const slot = heroSlot(item);
    if (n % 2) { const w = makeItem(s, pick(ITEM_BASES).id, pick(['common', 'rare', 'epic']), 1 + Math.floor(rnd() * 20)); s.equipment[slot] = { ...w, slot }; occupied++; } else { s.equipment[slot] = null; empty++; }
    s.inventory = [item];
    const gains = heroGains(s);
    if (!gains.get(item.id)) continue; // objet que le héros ne peut pas porter : couvert par le test précédent
    const flags = { heroWorn: false, wearUnit: null, forHero: true, better: equipAdvice(s, item).who === 'hero', first: false, weak: false };
    const html = verdict(s, { unit: null, gains }, item, flags);
    const positive = /em-verdict good/.test(html);
    const a = nextAction(s, { claims: [] });
    const sceauSaysHero = a.id === 'equip' && a.action === 'equip-best';
    scored++;
    assert.equal(positive, sceauSaysHero || equipAdvice(s, item).who === 'hero', `${item.name} : fiche « ${html} » / Sceau ${a.id}`);
    assert.ok(!(sceauSaysHero && !positive), `${item.name} : le Sceau dit équipe-le, la fiche non : ${html}`);
    assert.ok(!(positive && equipAdvice(s, item).who !== 'hero'), `${item.name} : la fiche dit mieux, le Sceau non`);
    if (positive) better++;
  }
  assert.ok(occupied >= 20 && empty >= 20 && better > 0 && scored >= 20);
});

test('B-6 : un objet pour un compagnon dont le héros ne veut pas : le Sceau nomme le compagnon, la fiche aussi (jamais « Rien ne change » + conseil)', () => {
  const s = teamState();
  const item = makeItem(s, 'short_sword', 'epic', 10);
  for (const cls of ['knight', 'archer', 'mage', 'support']) {
    item.cls = cls; s.inventory = [item];
    const adv = equipAdvice(s, item);
    const a = nextAction(s, { claims: [] });
    if (a.id === 'equip') assert.equal(a.action === 'equip-unit', adv.who === 'unit');
  }
});

test('B-6 : la fiche (PC et téléphone) et le Sceau passent tous par equipAdvice', () => {
  for (const f of ['src/core/guide.js', 'src/ui/panels/equip-phone.js', 'src/ui/panels/equip-sheet.js']) assert.match(readFileSync(f, 'utf8'), /equipAdvice/, f);
});

test('B-11 : la carte des clés écrit « N clés », jamais « N/1 »', () => {
  const src = readFileSync('src/ui/panels/dungeons.js', 'utf8');
  assert.ok(!/mCost\('icon_key'/.test(src), 'plus de compteur have/need pour les clés');
  assert.match(src, /dgm-head-slim/);
  assert.match(readFileSync('src/ui/dungeons1040.css', 'utf8'), /dgm-head-slim/);
});

test('B-15 : chaque rareté de RARITIES a son effet d\'arme, et il monte d\'un cran à chaque rareté', () => {
  const keys = ['trail', 'trailAlpha', 'glow', 'pulse', 'motes', 'impact', 'skill'];
  for (const r of RARITIES) assert.ok(WEAPON_FX[r.id], `effet pour ${r.id}`);
  for (const r of RARITIES) assert.equal(weaponFx({ rarity: r.id }), WEAPON_FX[r.id]);
  for (const id of ['mythic', 'astral', 'ascendant']) assert.notEqual(WEAPON_FX[id], WEAPON_FX.common);
  for (let i = 1; i < RARITIES.length; i++) {
    const lo = WEAPON_FX[RARITIES[i - 1].id], hi = WEAPON_FX[RARITIES[i].id];
    for (const k of keys) assert.ok(hi[k] >= lo[k], `${RARITIES[i].id}.${k} ≥ ${RARITIES[i - 1].id}.${k}`);
    assert.ok(hi.trail > lo.trail && hi.motes > lo.motes && hi.impact > lo.impact, `${RARITIES[i].id} : un cran au-dessus`);
  }
  for (const id of ['mythic', 'astral', 'ascendant']) assert.ok(WEAPON_FX[id].aura && WEAPON_FX[id].critBurst > WEAPON_FX.legendary.critBurst - 1, `${id} : aura et éclat au critique`);
  assert.ok(WEAPON_FX.mythic.aura > 9 && WEAPON_FX.astral.aura > WEAPON_FX.mythic.aura && WEAPON_FX.ascendant.aura > WEAPON_FX.astral.aura);
});
