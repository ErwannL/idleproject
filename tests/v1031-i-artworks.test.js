// v10.31 (I) : Bram et Hivria ont de vrais artworks (portrait, vignette, éveil) comme les autres alliés, listés dans HD_PX.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { HD_PX } from '../src/data/hd-px.js';

const webpSize = (f) => {
  const b = readFileSync(f); assert.equal(b.toString('ascii', 0, 4), 'RIFF'); const t = b.toString('ascii', 12, 16);
  if (t === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (t === 'VP8L') { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
};

for (const id of ['bram', 'hivria']) {
  test(`${id} : artwork, vignette et éveil présents et dans HD_PX`, () => {
    assert.ok(HD_PX.has(`ally_${id}`), 'ally_' + id + ' doit être dans HD_PX');
    const [w, h] = webpSize(`assets/hd/px/ally_${id}.webp`);
    const [tw, th] = webpSize(`assets/hd/px/thumb/ally_${id}.webp`);
    // v10.34.0 : portrait et vignette recadrés sur le personnage (avant : même toile que l'archange, avec un tiers vide en
    // haut ; sur la carte du téléphone, cadrée en haut, on ne voyait que la couronne ou un Bram minuscule en bas).
    assert.ok(w >= 500 && h >= 500 && h / w < 1.2, 'portrait recadré, sans bande vide en haut');
    // v10.39 : éveil fait par awaken() : un peu plus grand que l'illustration (aura et marge), de moins de 20 %.
    const [ew, eh] = webpSize(`assets/hd/px/awake/ally_${id}.webp`);
    assert.ok(ew >= w && eh >= h && ew <= w * 1.2 && eh <= h * 1.2, `éveil ${ew}×${eh} pour une illustration ${w}×${h}`);
    assert.ok(Math.abs(w / h - tw / th) < 0.03, 'vignette de même proportion');
    assert.ok(tw >= 100 && tw <= w / 2.5, 'vignette réduite');
    const [aw, ah] = webpSize(`assets/hd/px/awake/ally_${id}.webp`);
  });
}
test('référence : archange a le même jeu de fichiers', () => {
  for (const p of ['ally_archangel.webp', 'thumb/ally_archangel.webp', 'awake/ally_archangel.webp']) assert.ok(existsSync('assets/hd/px/' + p));
});
