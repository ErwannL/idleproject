// v10.23 (B3, B4) : fin de l'ancien calendrier 9.2.9 (Expédition des Anciens, Marché des Lueurs).
// Dès que l'ancien moteur se tait (Festival des Aurores le 14/12/2026, puis fin le 27/12/2026 à minuit : core/ancients.js
// legacyOver), les ÉCUS restants des Expéditions et les LUEURS restantes des Marchés sont changés en éclats, au taux des Fêtes
// (FEST_RULES.leftoverShards par pièce) : rien n'est perdu. La sauvegarde garde tout le reste (étapes, achats, missions).
// Idempotente sans drapeau : les écus passent à 0 et les Lueurs sont marquées dépensées (lights.spent = gagnées), deux champs
// déjà gardés par la sauvegarde (core/wallet.js sanitizeEconomy). Un second passage ne rend donc rien : le message ne sort
// qu'une fois (main.js). Pas de montée de SAVE_VERSION : une sauvegarde d'avant la 10.23 se relit telle quelle.
import { EVENTS } from '../data/economy.js';
import { FEST_RULES } from '../data/fest.js';
import { eventGoals, legacyOver } from './ancients.js';
import { lightsEarned } from './lights.js';
import { grantReward } from './rewards.js';
import { liveNow } from './live.js';

const OLD_ID = new RegExp(`^(${EVENTS.grand.id}|${EVENTS.small.id})-`);

// Ce qui reste dans les anciens enregistrements : { coins (écus), lueurs, shards (éclats à donner) }.
export function legacyLeftovers(state) {
  let coins = 0;
  let lueurs = 0;
  for (const [id, rec] of Object.entries(state.economy?.events ?? {})) {
    if (!OLD_ID.test(id) || !rec) continue;
    if (rec.coins > 0) coins += rec.coins;
    if (id.startsWith(`${EVENTS.small.id}-`)) lueurs += Math.max(0, lightsEarned(rec, eventGoals(null)) - (rec.lights?.spent ?? 0));
  }
  return { coins, lueurs, shards: (coins + lueurs) * FEST_RULES.leftoverShards };
}

// Conversion (une fois que l'ancien moteur s'est tu). Renvoie { coins, lueurs, shards } (shards = 0 : rien à faire).
export function settleLegacyEvents(state, now = liveNow()) {
  if (!legacyOver(now) || !state.economy) return { coins: 0, lueurs: 0, shards: 0 };
  const left = legacyLeftovers(state);
  if (!left.shards) return left;
  for (const [id, rec] of Object.entries(state.economy.events)) {
    if (!OLD_ID.test(id) || !rec) continue;
    rec.coins = 0;
    if (id.startsWith(`${EVENTS.small.id}-`)) {
      rec.lights ??= { steps: [], spent: 0, bought: {} };
      rec.lights.spent = Math.max(rec.lights.spent ?? 0, lightsEarned(rec, eventGoals(null)));
    }
  }
  grantReward(state, { shards: left.shards });
  return left;
}

// Message (unique) affiché par main.js.
export function legacyMessage(r) {
  const parts = [r.coins ? `${r.coins} écus` : '', r.lueurs ? `${r.lueurs} Lueurs` : ''].filter(Boolean).join(' et ');
  return `Les anciens événements sont finis : ${parts} changés en ${r.shards} éclats. Place aux Fêtes du mois !`;
}
