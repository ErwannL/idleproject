// v10.33.0 (D.1) : Invocation au téléphone en partie neuve (boss du monde 1 battu) : la raison sous les boutons
// vise le bouton grisé, dans la monnaie qu'il affiche (pas « Il te manque 1 ticket pour ×1 » quand ×1 se paie en gemmes).
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const ctx2d = new Proxy({}, { get: (t, k) => (k === 'getImageData' || k === 'createImageData' ? (x, y, w = 1, h = 1) => ({ data: new Uint8ClampedArray(Math.max(1, (w | 0) * (h | 0)) * 4), width: w, height: h }) : k === 'measureText' ? () => ({ width: 1 }) : k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx2d, toDataURL: () => 'data:' }) };
const { createNewState: newState } = await import('../src/core/state.js');
const { mPayOne } = await import('../src/ui/panels/summon.js');
const plain = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('D.1 neuve : gemmes seulement, ×1 en gemmes, la raison parle du ×10', () => {
  const st = newState(); st.gems = 320; st.economy.wallet.ticketLimited = 0;
  const t = plain(mPayOne(st, 'limited'));
  assert.doesNotMatch(t, /pour ×1\b/, 'le ×1 se paie : pas de raison pour lui');
  assert.match(t, /pour ×10/);
  assert.match(mPayOne(st, 'limited'), /data-value="1" data-currency="gems"/);
});

test('D.1 neuve : 1 ticket, ×1 prend le ticket, la raison vise ×10', () => {
  const st = newState(); st.gems = 90; st.economy.wallet.ticketLimited = 1;
  const h = mPayOne(st, 'limited');
  assert.match(h, /data-value="1" data-currency="ticketLimited"/);
  assert.match(plain(h), /9 tickets pour ×10/);
});

test('D.1 neuve : PC, la bulle « Nouveau : Gemmes » part quand un panneau s\'ouvre ; téléphone non concerné', async () => {
  const { resBubbleHidden } = await import('../src/ui/learn.js');
  const pc = { root: { classList: { contains: () => false } } };
  assert.equal(resBubbleHidden({ ...pc, tab: null }), false);
  assert.equal(resBubbleHidden({ ...pc, tab: 'summon' }), true);
  assert.equal(resBubbleHidden({ root: { classList: { contains: (c) => c === 'm-phone' } }, tab: 'summon' }), false);
});
