// v10.23 lot C-4 : héros gratuit du grand événement (prompt 10.23 § C6 ; docs/plan-v1023.md § 3 lot C-4).
// Le héros gratuit du mois (`festMonth().grand.freeHero`, data/seasons/AAAA-MM.js) se gagne à l'étape 10 de l'Expédition,
// puis +1 copie aux étapes 20 et 30, et +1 copie en boutique. Chaque copie n'est donnée qu'une fois (clé 10 | 20 | 30 | 'shop'),
// notée dans l'enregistrement du grand événement : `rec.fest.hero = { got: ['10', '20', …] }` (rien n'est gardé d'un mois
// à l'autre ; nettoyage : data/event-units.js sanitizeEventHero).
// Appelée par le lot C-1 (étapes de l'Expédition) et par la boutique (lot C-5) ; lue par l'interface (lot E).
import { EVENT_UNIT_IDS, FREE_HERO_EXTRA_KEYS, FREE_HERO_STEPS } from '../data/event-units.js';
import { FESTIVAL_UNITS } from '../data/festival-units.js';
import { COMPANION_ROLES, ROLES } from '../data/synergies.js';
import { ELEMENTS, unitElement } from './elements.js';
import { UNITS } from '../data/banners.js';
import { currentFest, festEnsure, giveCopy } from './fest.js';
import { liveNow } from './live.js';
import { SKILL_COSTS } from '../data/progression.js'; // v10.28.0 C
import { COMPANION_RULES } from '../data/companions.js';
import { duplicates } from './companions.js';
import { skillLevels } from './progression.js';

const KEYS = [...FREE_HERO_STEPS, ...FREE_HERO_EXTRA_KEYS].map(String); // v10.24 lot 4bis : + 'quest' (quête d'histoire 7)
const FESTIVAL_IDS = new Set(FESTIVAL_UNITS.filter((u) => u.kind === 'ally').map((u) => u.id)); // Ysolde, Nouki (v10.39 : portraits et sprites dessinés)

// Fiche de la révélation soignée d'un Légendaire (ui/summon-fx.js, bloc v10.23 lot C-4) : nom, titre, rôle, élément, et si
// son portrait reste à dessiner (`portraitTodo` : l'écran l'écrit, le sprite affiché est provisoire). null si inconnu.
export function revealInfo(id) {
  const u = UNITS.find((x) => x.id === id);
  if (!u || u.kind !== 'ally') return null;
  const role = ROLES[COMPANION_ROLES[id]] ?? null;
  const el = ELEMENTS[unitElement(id)] ?? null;
  return { id, name: u.name, title: u.title ?? '', rarity: u.rarity, sprite: u.sprite, fx: u.fx ?? '#ffd86a',
    role: role ? { label: role.label, icon: role.icon, color: role.color } : null,
    element: el ? { name: el.name, icon: el.icon, color: el.color } : null,
    limited: Boolean(u.bannerOnly), reveal: u.revealArt ?? null, portrait: u.portrait ?? null,
    portraitTodo: !u.portrait && (EVENT_UNIT_IDS.includes(id) || FESTIVAL_IDS.has(id)) }; // v10.24 lot 3 : dessiné = portrait posé
}
const heroRec = (rec) => { rec.fest.hero ??= { got: [] }; return rec.fest.hero; };

// Grand événement en cours avec un héros gratuit (qui existe dans le jeu), ou null.
function grandWithHero(now) {
  const f = currentFest(now);
  return f && f.kind === 'grand' && f.freeHero && UNITS.some((u) => u.id === f.freeHero) ? f : null;
}

// Progression : { id, name, steps: [{ at: 10|20|30|'shop', got }], got, total } ou null (pas de grand événement, ou mois
// sans héros gratuit créé).
export function freeHeroProgress(state, now = liveNow()) {
  const f = grandWithHero(now);
  if (!f) return null;
  const got = new Set(heroRec(festEnsure(state, f)).got);
  const u = UNITS.find((x) => x.id === f.freeHero);
  const steps = FREE_HERO_STEPS.map((at) => ({ at, got: got.has(String(at)) }));
  return { id: u.id, name: u.name, steps, got: steps.filter((s) => s.got).length, total: steps.length };
}

// Donne la copie `key` (10, 20, 30 ou 'shop') du héros gratuit de la fête `f` : une seule fois par clé.
// Renvoie le résultat de giveCopy ({ id, name, isNew, stars, given }) ou null (déjà donnée, clé inconnue, pas de héros).
export function grantFreeHeroCopy(state, f, key) {
  const k = String(key);
  if (!f || f.kind !== 'grand' || !f.freeHero || !KEYS.includes(k)) return null;
  const h = heroRec(festEnsure(state, f));
  if (h.got.includes(k)) return null;
  const out = giveCopy(state, f.freeHero);
  if (!out) return null;
  h.got.push(k);
  return out;
}

// v10.28.0 C : carte « Bram au max » de la page de l'événement. Ce qu'il reste à payer pour les 3 compétences au niveau 10
// (SKILL_COSTS, depuis ses niveaux actuels), ce que le joueur possède (ressources universelles), et ses exemplaires.
export function freeHeroMax(state, now = liveNow()) {
  const f = grandWithHero(now);
  if (!f) return null;
  const owned = state.companions?.owned?.[f.freeHero];
  const lv = owned && !owned.trial ? skillLevels(owned) : { passive: 1, active: 1, ultimate: 1 };
  const need = { grimoire: 0, ascension: 0, mastery: 0 };
  for (const kind of ['passive', 'active', 'ultimate']) for (const c of SKILL_COSTS[kind].slice(Math.max(0, (lv[kind] ?? 1) - 1))) for (const k of Object.keys(need)) need[k] += c[k] ?? 0;
  const m = state.materials ?? {};
  const u = UNITS.find((x) => x.id === f.freeHero);
  const copies = owned && !owned.trial ? duplicates(owned) + 1 : 0;
  return { id: u.id, name: u.name, copies: { got: copies, total: COMPANION_RULES.maxCopies }, done: Object.values(need).every((v) => v === 0),
    res: Object.keys(need).map((k) => ({ key: k, have: Math.max(0, Math.floor(m[k] ?? 0)), need: need[k] })) };
}
