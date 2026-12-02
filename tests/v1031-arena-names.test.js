// v10.31 (D) : sur les cartes adverses de l'Arène, nom, dessin et rôle vont ensemble.
import test from 'node:test';
import assert from 'node:assert/strict';
import { floorCards, enemyRole, monsterOf, floorElement } from '../src/core/arena-cards.js';
import { ENEMIES, BOSSES } from '../src/data/enemies.js';
import { ART } from '../src/render/art.js';
import { ZONES } from '../src/data/zones.js';

const spriteFile = (sp) => !!ART[sp];
const FRENCH = /^[A-ZÉŒ][\p{L}'’ \-]+$/u;

// Chaque adversaire défini (ENEMIES) : sprite = vrai fichier, nom français non vide, et c'est CE couple
// que la carte de l'Arène affiche quand le monstre est tiré (monsterOf).
test('pour CHAQUE adversaire défini : le sprite existe et la carte affiche son nom + son dessin', () => {
  const ids = Object.keys(ENEMIES);
  assert.ok(ids.length >= 30, `${ids.length} adversaires`);
  const names = new Map();
  for (const id of ids) {
    const e = ENEMIES[id];
    assert.ok(e.name && FRENCH.test(e.name), `${id} : nom lisible (${e.name})`);
    assert.ok(spriteFile(e.sprite), `${id} : dessin ART.${e.sprite} manquant`);
    // le nom ne doit pas contredire le dessin : même sprite => même nom
    if (names.has(e.sprite)) assert.equal(names.get(e.sprite), e.name, `${id} : sprite ${e.sprite} nommé deux fois`);
    names.set(e.sprite, e.name);
  }
  // tout ennemi listé dans une zone est défini et dessiné
  for (const z of ZONES) for (const id of z.enemies ?? []) assert.ok(ENEMIES[id] && spriteFile(ENEMIES[id].sprite), `zone ${z.id} : ${id}`);
  // atteignabilité : tout adversaire de l'Arène (toutes zones/étages/slots) est dans ENEMIES
  const seen = new Set();
  for (let f = 1; f <= 125; f++) for (const el of ['fire', 'ice', 'nature', 'shadow', 'light', floorElement(f)]) for (let s = 0; s < 6; s++) {
    const m = monsterOf(el, f, s); if (!ENEMIES[m.id]) continue;
    seen.add(m.id);
    assert.equal(m.name, ENEMIES[m.id].name); assert.equal(m.sprite, ENEMIES[m.id].sprite);
  }
  assert.ok(seen.size >= 10, `${seen.size} adversaires vus`);
});
test('chaque boss défini : nom français, sprite existant', () => {
  for (const [id, b] of Object.entries(BOSSES)) {
    assert.ok(b.name && FRENCH.test(b.name), `${id} : nom`);
    assert.ok(spriteFile(b.sprite), `${id} : sprite ${b.sprite}`);
  }
});
test('le nom d\'un sprite animal/créature cité dans le nom correspond (loup/gluant/squelette...)', () => {
  const key = { wolf: /loup/i, slime: /gluant/i, skeleton: /squelette/i, goblin: /gobelin/i, mushroom: /champignon/i, golem: /golem/i, mummy: /momie/i, yeti: /yéti/i, scorpion: /scorpion/i, boar: /sanglier/i };
  for (const [id, e] of Object.entries(ENEMIES)) for (const [k, re] of Object.entries(key))
    if (e.sprite.startsWith(k + '_') || e.sprite === k) assert.match(e.name, re, `${id} : sprite ${e.sprite} / nom ${e.name}`);
});

test('chaque adversaire défini : nom affiché = nom du monstre dessiné, rôle déterministe lié à la créature', () => {
  let n = 0;
  for (let f = 1; f <= 125; f++) {
    for (const c of floorCards(f).cards) {
      if (!c.enemyId || c.guardian) continue;
      const e = ENEMIES[c.enemyId];
      assert.ok(e || BOSSES[c.enemyId], `étage ${f} : adversaire ${c.enemyId} non défini`);
      if (!e) { assert.equal(c.name, BOSSES[c.enemyId].name); continue; }
      assert.equal(c.name, e.name, `étage ${f}`); assert.equal(c.sprite, e.sprite, `étage ${f}`);
      if (!c.boss) { assert.equal(c.sub, `Rôle : ${enemyRole(c.enemyId)}`); n++; }
      else assert.ok(['Boss', 'Gardien'].includes(c.sub));
    }
  }
  assert.ok(n > 300);
});
test('tout ennemi a un rôle clair, et un loup n\'est pas un lancier', () => {
  for (const id of Object.keys(ENEMIES)) assert.match(enemyRole(id), /^[A-ZÉ][\p{L} ]+$/u);
  assert.equal(enemyRole('ice_wolf'), 'Fauve');
  assert.equal(enemyRole('slime_ice'), 'Mou');
  assert.ok(!/Lancier|Arbalétrier|Mage noir/.test(Object.keys(ENEMIES).map(enemyRole).join()));
});
test('le rôle ne dépend pas de l\'étage', () => {
  assert.equal(floorCards(3).cards.every((c) => !c.enemyId || c.boss || c.sub === `Rôle : ${enemyRole(c.enemyId)}`), true);
});

// Table INDÉPENDANTE des données : pour chaque adversaire, ce que montre son dessin (créature) et le rôle plausible.
// Le nom affiché doit nommer cette créature ; le rôle ne doit pas la contredire (un poisson ne vole pas).
const LOOKS = {
  slime: [/gluant/i, ['Mou']], goblin: [/gobelin/i, ['Soldat']], boar: [/sanglier/i, ['Fauve']], mandrake: [/mandragore/i, ['Soldat']],
  wolf: [/loup/i, ['Fauve']], wolf_ice: [/loup des glaces/i, ['Fauve']], mushroom: [/champignon/i, ['Soldat']], mushroom_green: [/champignon/i, ['Soldat']],
  goblin_shaman: [/chaman gobelin/i, ['Sorcier']], slime_blue: [/gluant bleu/i, ['Mou']], bat: [/œil volant/i, ['Volant']],
  skeleton: [/^squelette$/i, ['Soldat']], skeleton_shield: [/squelette au bouclier/i, ['Garde']], golem: [/golem/i, ['Brute']],
  scorpion: [/scorpion/i, ['Soldat']], mummy: [/momie/i, ['Soldat']], skeleton_archer: [/squelette archer/i, ['Tireur']],
  goblin_armored: [/gobelin cuirassé/i, ['Garde']], yeti: [/yéti/i, ['Brute']],
  slime_ice: [/gluant de glace/i, ['Mou']], ogre: [/ogre/i, ['Brute']], imp: [/diablotin/i, ['Soldat']], wraith: [/spectre/i, ['Volant']],
  lich: [/liche/i, ['Sorcier']], slime_fire: [/gluant de feu/i, ['Mou']], toad: [/crapaud/i, ['Soldat']], bog_zombie: [/zombie/i, ['Brute']],
  leech_fly: [/moustique/i, ['Volant']], lizardman: [/homme-lézard/i, ['Soldat']], harpy: [/harpie/i, ['Volant']],
  cloud_spirit: [/esprit des nuées/i, ['Volant']], griffin_cub: [/griffon/i, ['Fauve']], sky_automaton: [/automate/i, ['Brute']],
  magma_slime: [/gluant de magma/i, ['Mou']], salamander: [/salamandre/i, ['Soldat']], ash_wraith: [/spectre de cendre/i, ['Volant']],
  obsidian_beetle: [/scarabée/i, ['Brute']], void_eye: [/œil du néant/i, ['Volant']], star_stalker: [/rôdeur stellaire/i, ['Fauve']],
  shadow_knight: [/chevalier d'ombre/i, ['Brute']], voidling: [/rejeton du néant/i, ['Soldat']],
  sea_bladefish: [/poisson-lame/i, ['Nageur']], sea_jelly: [/méduse/i, ['Nageur']], sea_crab: [/crabe/i, ['Brute']],
  sea_eel: [/anguille/i, ['Nageur']], sea_puffer: [/poisson-globe/i, ['Nageur']], sea_octopus: [/poulpe/i, ['Nageur']],
  sea_shark: [/requin/i, ['Nageur']], sea_merfolk: [/triton/i, ['Nageur']],
};
test('TOUS les adversaires : nom = créature du dessin, rôle compatible avec la créature (table indépendante)', () => {
  for (const [id, e] of Object.entries(ENEMIES)) {
    const look = LOOKS[e.sprite];
    assert.ok(look, `${id} : sprite ${e.sprite} absent de la table de contrôle`);
    assert.match(e.name, look[0], `${id} : nom « ${e.name} » ne nomme pas le dessin ${e.sprite}`);
    assert.ok(look[1].includes(enemyRole(id)), `${id} (${e.name}) : rôle « ${enemyRole(id)} » incompatible, attendu ${look[1]}`);
  }
  for (const e of Object.values(ENEMIES)) if (/^sea_/.test(e.sprite)) assert.notEqual(enemyRole(Object.keys(ENEMIES).find((k) => ENEMIES[k] === e)), 'Volant');
});
test('la carte affichée porte le nom ET le dessin du monstre de la table, à tous les étages', () => {
  let n = 0;
  for (let f = 1; f <= 125; f++) for (const c of floorCards(f).cards) {
    if (!c.enemyId || c.guardian || c.boss) continue;
    const look = LOOKS[c.sprite]; assert.ok(look, `étage ${f} : ${c.sprite}`);
    assert.match(c.name, look[0], `étage ${f} : ${c.name} / ${c.sprite}`);
    assert.ok(look[1].map((r) => `Rôle : ${r}`).includes(c.sub), `étage ${f} : ${c.name} -> ${c.sub}`);
    n++;
  }
  assert.ok(n > 300);
});
