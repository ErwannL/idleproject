// v10.40 (détourage des icônes) : une image en pixel art réduite « au plus proche voisin » (image-rendering: pixelated) perd des
// lignes et des colonnes de pixels : contours en pointillés, bords en escalier, l'icône a l'air mal détourée. On ne peut pas le
// savoir en CSS seul (la taille d'origine n'y est pas). Ici : chaque <img> affichée à moins de 40 % de sa taille reçoit la
// classe .px-down (réduction lissée, src/ui/v1040-icones.css). Au-dessus de 40 %, la réduction au plus proche voisin reste
// plus nette que le lissage (essayé : à 44 et 66 %, le lissage rend flou) ; agrandie, elle reste toujours en pixels nets.
// Beaucoup d'images sont déjà agrandies au plus proche voisin (icônes de sprite ×2 à ×4, illustrations HD ×3) : ce qui compte
// est la taille d'un pixel du dessin, pas celle du fichier. `blockSize` la retrouve (une fois par image).
import { afterPaint } from './after-paint.js'; // v10.44
export const SHRINK_LIMIT = 0.4;

// Échelle réelle du dessin dans sa case, selon object-fit. `dpr` : pixels de l'écran par pixel CSS.
export function drawScale(nw, nh, w, h, fit = 'fill', dpr = 1) {
  if (!nw || !nh || !w || !h) return 1;
  const sx = (w * dpr) / nw, sy = (h * dpr) / nh;
  if (fit === 'cover') return Math.max(sx, sy);
  if (fit === 'none') return dpr;
  if (fit === 'scale-down') return Math.min(1 * dpr, Math.min(sx, sy));
  return Math.min(sx, sy); // contain, et fill (l'axe le plus réduit est celui qui perd des pixels)
}
// `block` : côté (en pixels du fichier) d'un pixel du dessin. Réduire une image agrandie ×4 à 50 % ne perd aucun pixel du dessin.
export const needsSmooth = (nw, nh, w, h, fit, dpr = 1, block = 1) => drawScale(nw / block, nh / block, w, h, fit, dpr) < SHRINK_LIMIT;

// Plus grand k (8 à 2) tel que l'image soit faite de carrés k × k de même couleur (vérifié sur des lignes et colonnes témoins).
export function detectBlock(data, w, h) {
  const px = (x, y) => { const i = (y * w + x) * 4; return (data[i] << 24) ^ (data[i + 1] << 16) ^ (data[i + 2] << 8) ^ data[i + 3]; };
  for (const k of [8, 6, 5, 4, 3, 2]) {
    if (w % k || h % k || w < k * 2 || h < k * 2) continue;
    let ok = true;
    const rows = Array.from({ length: 12 }, (_, i) => Math.floor(((i + 0.5) * h) / 12));
    const cols = Array.from({ length: 12 }, (_, i) => Math.floor(((i + 0.5) * w) / 12));
    for (const y of rows) { for (let x = 0; x < w && ok; x++) ok = px(x, y) === px(x - (x % k), y - (y % k)); if (!ok) break; }
    for (const x of cols) { for (let y = 0; y < h && ok; y++) ok = px(x, y) === px(x - (x % k), y - (y % k)); if (!ok) break; }
    if (ok) return k;
  }
  return 1;
}
const blocks = new Map();
function blockSize(im) {
  const src = im.currentSrc || im.src;
  if (blocks.has(src)) return blocks.get(src);
  let k = 1;
  const w = im.naturalWidth, h = im.naturalHeight;
  if (w * h <= 1200 * 1200) {
    try {
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const cx = cv.getContext('2d', { willReadFrequently: true }); cx.imageSmoothingEnabled = false; cx.drawImage(im, 0, 0);
      k = detectBlock(cx.getImageData(0, 0, w, h).data, w, h);
    } catch { k = 1; /* image d'une autre origine : taille du fichier */ }
  }
  if (blocks.size > 2000) blocks.clear();
  blocks.set(src, k);
  return k;
}

function pass(doc) {
  const dpr = doc.defaultView?.devicePixelRatio || 1;
  for (const im of doc.images) {
    if (!im.complete || !im.naturalWidth) continue;
    const w = im.clientWidth, h = im.clientHeight;
    if (!w || !h) continue;
    const key = `${im.currentSrc || im.src}|${w}x${h}@${dpr}`;
    if (im.__pxKey === key) continue;
    im.__pxKey = key;
    const fit = doc.defaultView.getComputedStyle(im).objectFit;
    im.classList.toggle('px-down', needsSmooth(im.naturalWidth, im.naturalHeight, w, h, fit, dpr, blockSize(im)));
  }
}

export function startIconSharp(doc = globalThis.document) {
  if (!doc?.defaultView || typeof MutationObserver === 'undefined' || doc.__iconSharp) return;
  doc.__iconSharp = true;
  let queued = false, last = 0;
  const run = () => { queued = false; last = performance.now(); try { pass(doc); } catch { /* jamais bloquant */ } };
  const schedule = () => {
    if (queued) return; queued = true;
    const wait = Math.max(0, 120 - (performance.now() - last)); // au plus ~8 passes par seconde, même si le DOM bouge sans arrêt
    setTimeout(() => afterPaint('icon-sharp', run), wait); // v10.44 : après l'image (tailles déjà calculées : lecture gratuite)
  };
  new MutationObserver(schedule).observe(doc.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'class', 'style'] });
  doc.addEventListener('load', (e) => { if (e.target?.tagName === 'IMG') schedule(); }, true);
  doc.defaultView.addEventListener('resize', schedule);
  schedule();
}

if (typeof document !== 'undefined') startIconSharp();
