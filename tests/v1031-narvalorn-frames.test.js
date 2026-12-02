// v10.31 (H) : aucune frame d'une planche de assets/world-boss/*/ ne touche le bord de sa case (le dessin n'y est pas coupé).
//  - Chaque planche est une rangée de cases carrées (côté = hauteur) ; on compte les pixels non transparents sur la 1re et la
//    dernière ligne et colonne de chaque case.
//  - Narvalorn (frost_colossus, cases de 320 px) : zéro frame coupée et au moins 6 px de vide tout autour.
//  - Les autres boss ont une DETTE connue (KNOWN_CUT : redessins à faire, hors de ce lot) : la liste ne peut que rétrécir.
//    Une frame qui n'y figure pas et qui touche un bord fait échouer le test ; une frame listée qui n'est plus coupée aussi
//    (retire-la de la liste).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { EVENT_BOSSES, EVENT_BOSS_SHEETS } from '../src/data/grand-bosses.js';

const ROOT = 'assets/world-boss';
const KNOWN_CUT = {
  'ash_king/ash_king_attack.png': [7],
  'ash_king/ash_king_attack3.png': [3,4,5,6,7],
  'ash_king/ash_king_death.png': [3,4,5,6,7,8,9,10,11,12,13],
  'ash_king/ash_king_hurt3.png': [4,5],
  'ash_king/ash_king_transform.png': [6,7,8],
  'aurorax/aurorax_attack.png': [1,2,3,4,5,6,7,8,9],
  'aurorax/aurorax_hurt.png': [1,2,3,4,5,6],
  'aurorax/aurorax_idle.png': [1,2,3,4,5,6,7,8],
  'brasko/brasko_attack.png': [6],
  'dragon_mother/dragon_mother_attack3.png': [2,3,4,5,6,7,8],
  'dragon_mother/dragon_mother_beam.png': [7,8,9,10],
  'dragon_mother/dragon_mother_embers.png': [6],
  'dragon_mother/dragon_mother_idle.png': [6],
  'dragon_mother/dragon_mother_idle3.png': [2,3,4,5,6,7,8],
  'dragon_mother/dragon_mother_quake.png': [2,3,5,6,7,8,9],
  'dragon_mother/dragon_mother_throw.png': [3,4,10,11],
  'dragon_mother/dragon_mother_throw3.png': [10],
  'dragon_mother/dragon_mother_transform.png': [7,8],
  'elder_treant/elder_treant_throw.png': [7,8,9,10,11],
  'elder_treant/elder_treant_throw3.png': [10,11],
  'frost_giant/frost_giant_attack.png': [6,7],
  'frost_giant/frost_giant_attack3.png': [6,7],
  'frost_giant/frost_giant_death.png': [3,4],
  'frost_giant/frost_giant_quake.png': [6,7,8],
  'frost_giant/frost_giant_throw.png': [7,8,9,10,11,12],
  'frost_giant/frost_giant_throw3.png': [2,4,5,7,8,9,10,11],
  'glaceris/glaceris_attack.png': [1,2,4,5,6,9],
  'glaceris/glaceris_hurt.png': [1,6],
  'glaceris/glaceris_idle.png': [1,8],
  'grimgel/grimgel_attack.png': [4,5,6,7,8],
  'hydra/hydra_attack.png': [2,3,5,6],
  'hydra/hydra_attack3.png': [3,4,5,6,7],
  'hydra/hydra_beam.png': [2,11],
  'hydra/hydra_beam3.png': [4,5,6,7,8,9,10,11],
  'hydra/hydra_death.png': [8],
  'hydra/hydra_embers.png': [2,3,7,8],
  'hydra/hydra_hurt.png': [2,3,4,5],
  'hydra/hydra_idle3.png': [3,4],
  'hydra/hydra_quake.png': [2,3,4,5,6,7,8],
  'hydra/hydra_throw.png': [2,10,11,12],
  'hydra/hydra_throw3.png': [10,11,12],
  'leviathan/leviathan_attack.png': [3,4,6,7],
  'leviathan/leviathan_attack3.png': [4,5,6,7],
  'leviathan/leviathan_beam.png': [7],
  'leviathan/leviathan_embers.png': [4],
  'leviathan/leviathan_hurt3.png': [5],
  'leviathan/leviathan_throw.png': [10,11],
  'leviathan/leviathan_throw3.png': [10,11],
  'sylvan_abomination/sylvan_abomination_attack.png': [7],
  'sylvan_abomination/sylvan_abomination_attack3.png': [5],
  'sylvan_abomination/sylvan_abomination_death.png': [9],
  'sylvan_abomination/sylvan_abomination_hurt.png': [2,3,4,5],
  'titan_ember/colossus_fury.png': [7,8],
  'titan_ember/colossus_hurt.png': [8],
  'titan_ember/colossus_quake.png': [8,9],
  'titan_ember/colossus_throw.png': [2,10,11,12],
  'titan_ember/colossus_throw3.png': [10,11],
  'titan_moon/colossus_fury.png': [7,8],
  'titan_moon/colossus_hurt.png': [8],
  'titan_moon/colossus_quake.png': [8,9],
  'titan_moon/colossus_throw.png': [2,10,11,12],
  'titan_moon/colossus_throw3.png': [10,11],
  'titan_storm/colossus_fury.png': [7,8],
  'titan_storm/colossus_hurt.png': [8],
  'titan_storm/colossus_quake.png': [8,9],
  'titan_storm/colossus_throw.png': [2,10,11,12],
  'titan_storm/colossus_throw3.png': [10,11],
  'titan_sun/colossus_fury.png': [7,8],
  'titan_sun/colossus_hurt.png': [8],
  'titan_sun/colossus_quake.png': [8,9],
  'titan_sun/colossus_throw.png': [2,10,11,12],
  'titan_sun/colossus_throw3.png': [10,11],
  'titan_thorn/colossus_fury.png': [7,8],
  'titan_thorn/colossus_hurt.png': [8],
  'titan_thorn/colossus_quake.png': [8,9],
  'titan_thorn/colossus_throw.png': [2,10,11,12],
  'titan_thorn/colossus_throw3.png': [10,11],
  'titan_tide/colossus_fury.png': [7,8],
  'titan_tide/colossus_hurt.png': [8],
  'titan_tide/colossus_quake.png': [8,9],
  'titan_tide/colossus_throw.png': [2,10,11,12],
  'titan_tide/colossus_throw3.png': [10,11],
  'titan_void/colossus_fury.png': [7,8],
  'titan_void/colossus_hurt.png': [8],
  'titan_void/colossus_quake.png': [8,9],
  'titan_void/colossus_throw.png': [2,10,11,12],
  'titan_void/colossus_throw3.png': [10,11],
  'void_archon/void_archon_attack3.png': [1,2,3,4,5,6,7,8,9],
  'void_archon/void_archon_beam3.png': [1,2,3,4,5,6,7,8,9,10,11,12,13],
  'void_archon/void_archon_hurt3.png': [1,2,3,4,5,6],
  'void_archon/void_archon_idle3.png': [1,2,3,4,5,6,7,8],
  'void_archon/void_archon_throw3.png': [1,2,3,4,5,7,8,9,10,11,12,13],
  'void_maw/void_maw_attack3.png': [4,5,6],
  'void_maw/void_maw_beam.png': [10],
  'void_maw/void_maw_beam3.png': [8],
  'void_maw/void_maw_death.png': [7,8,10],
  'void_maw/void_maw_quake.png': [5,6,7,8],
  'void_maw/void_maw_throw.png': [11],
};

function readPng(path) {
  const buf = readFileSync(path);
  let p = 8, w = 0, h = 0; const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), name = buf.toString('latin1', p + 4, p + 8), data = buf.subarray(p + 8, p + 8 + len);
    if (name === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); assert.equal(data[8], 8, `${path} : 8 bits`); assert.equal(data[9], 6, `${path} : RGBA`); assert.equal(data[12], 0, `${path} : non entrelacé`); }
    if (name === 'IDAT') idat.push(data);
    p += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat)), stride = w * 4, out = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x];
      const a = x >= 4 ? out[y * stride + x - 4] : 0, b = y ? out[(y - 1) * stride + x] : 0, c = x >= 4 && y ? out[(y - 1) * stride + x - 4] : 0;
      const pr = f === 0 ? 0 : f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : (() => { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c; })();
      out[y * stride + x] = (v + pr) & 255;
    }
  }
  return { w, h, a: (x, y) => out[y * stride + x * 4 + 3] };
}

// Marges (px de vide) de chaque case : { l, r, t, b }, 0 = le dessin touche ce bord.
function margins(png) {
  const cell = png.h, n = png.w / cell, out = [];
  assert.equal(png.w % cell, 0, 'planche = rangée de cases carrées');
  for (let i = 0; i < n; i++) {
    let l = cell, r = cell, t = cell, b = cell;
    for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
      if (!png.a(i * cell + x, y)) continue;
      l = Math.min(l, x); r = Math.min(r, cell - 1 - x); t = Math.min(t, y); b = Math.min(b, cell - 1 - y);
    }
    out.push({ l, r, t, b });
  }
  return out;
}
const sheets = [];
for (const dir of readdirSync(ROOT, { withFileTypes: true }).filter((d) => d.isDirectory())) {
  for (const f of readdirSync(`${ROOT}/${dir.name}`).filter((x) => x.endsWith('.png'))) sheets.push(`${dir.name}/${f}`);
}

test('le test couvre toutes les planches de assets/world-boss/*/ (dont les 12 de Narvalorn)', () => {
  assert.ok(sheets.length >= 260, `${sheets.length} planches`);
  for (const a of EVENT_BOSS_SHEETS) assert.ok(sheets.includes(`frost_colossus/frost_colossus_${a}.png`), a);
});

test('aucune frame ne touche le bord de sa case (hors dette connue des autres boss)', () => {
  const dette = [];
  for (const s of sheets) {
    const m = margins(readPng(`${ROOT}/${s}`));
    const cut = m.map((x, i) => (Math.min(x.l, x.r, x.t, x.b) === 0 ? i + 1 : 0)).filter(Boolean);
    if (s.startsWith('frost_colossus/')) { assert.deepEqual(cut, [], `${s} : frames coupées ${cut}`); continue; }
    const known = KNOWN_CUT[s] ?? [];
    const neuves = cut.filter((i) => !known.includes(i));
    assert.deepEqual(neuves, [], `${s} : nouvelle(s) frame(s) coupée(s) ${neuves}`);
    const reparees = known.filter((i) => !cut.includes(i));
    assert.deepEqual(reparees, [], `${s} : frame(s) réparée(s), à retirer de KNOWN_CUT : ${reparees}`);
    if (cut.length) dette.push(s);
  }
  assert.deepEqual(Object.keys(KNOWN_CUT).sort(), dette.sort(), 'KNOWN_CUT = exactement les planches encore coupées');
});

test('Narvalorn : cases de 320 px, au moins 6 px de vide autour de chaque frame', () => {
  const b = EVENT_BOSSES.find((x) => x.id === 'frost_colossus');
  assert.equal(b.art.frame, 320);
  assert.equal(b.art.unit, 0.5, 'même taille à l\'écran qu\'avec les cases de 256 px');
  for (const a of EVENT_BOSS_SHEETS) {
    const png = readPng(`${ROOT}/frost_colossus/frost_colossus_${a}.png`);
    assert.equal(png.h, 320, a); assert.equal(png.w, 320 * b.art.anims[a].n, a);
    margins(png).forEach((m, i) => assert.ok(Math.min(m.l, m.r, m.t, m.b) >= 6, `${a} #${i + 1} : marges ${JSON.stringify(m)}`));
  }
});
