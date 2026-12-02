// v10.31 (E5) : chargement à la demande des animations supplémentaires (~9 Mo de JS) : mort, annonces et compétences
// des ennemis (art-anim-extra.js), repos / compétence / ultime / coup reçu / victoire des alliés (art-anim-allies-extra.js).
// Avant : importées dès le démarrage. Maintenant : à l'ouverture d'un écran qui les montre (Arène, bannière d'invocation,
// World Boss, grand événement…) via ensureAnimExtras(), ou au plus tard quand le jeu est au repos après le démarrage.
// Tant qu'elles ne sont pas là, un perso reste sur son sprite de base (fixe) puis s'anime dès leur arrivée.
import { loadEnemyExtra } from './sprites.js';
import { loadAllyExtra } from './ally-anim.js';

const listeners = [];
let enemyDone = null;
// `cb(ENEMY_ANIMS supplémentaires)` est appelé une fois les animations ennemies arrivées (sans déclencher le chargement).
export function onEnemyExtra(cb) {
  if (enemyDone) enemyDone.then(cb); else listeners.push(cb);
}

// Lance (une seule fois) le chargement des deux lots ; renvoie une promesse (jamais rejetée) résolue quand ils sont prêts.
export function ensureAnimExtras() {
  if (!enemyDone) {
    enemyDone = loadEnemyExtra();
    for (const cb of listeners.splice(0)) enemyDone.then(cb);
  }
  return Promise.all([enemyDone, loadAllyExtra()]).then(() => true, () => false);
}

// Filet de sécurité : au repos, quelques secondes après le chargement de la page (jamais pendant le démarrage).
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function' && typeof document !== 'undefined') {
  const later = () => {
    const run = () => ensureAnimExtras();
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(run, { timeout: 6000 }); else setTimeout(run, 1000);
  };
  const arm = () => setTimeout(later, 3000);
  if (document.readyState === 'complete') arm(); else window.addEventListener('load', arm, { once: true });
}
