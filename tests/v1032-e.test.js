import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? walk(join(d, x.name)) : [join(d, x.name)]));

test("v10.32 E : plus de bouton ni d'action « Améliorer l'équipe »", () => {
  for (const f of walk('src').filter((x) => /\.(js|css|html)$/.test(x))) {
    const t = readFileSync(f, 'utf8');
    assert.ok(!t.includes('upgrade-team'), `${f} : upgrade-team`);
    assert.ok(!t.includes("Améliorer l'équipe"), `${f} : libellé`);
    assert.ok(!t.includes('upgradeTeam'), `${f} : upgradeTeam`);
  }
});

test('v10.32 E : la fiche garde « Améliorer » avec son coût (PC et téléphone)', () => {
  for (const f of ['src/ui/panels/companions-desk.js', 'src/ui/panels/companions.js']) {
    const t = readFileSync(f, 'utf8');
    assert.ok(/mCost\('coin'[^\n]*'Améliorer'[^\n]*upgrade-companion/.test(t), f);
  }
});
