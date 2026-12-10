// Équipe > Composition : le héros + 2 compagnons + 1 familier ; collection, niveaux, capacités.
// v9.1.0 : expéditions dans leur propre onglet, builds dans Équipement, synergies repliées (actives visibles).
import { teamChips } from '../team-chips.js'; // v9.9 (K16)
import { pageNarrow } from '../page.js'; // v10.20 (6.3)
import { BONDS } from '../../data/bonds.js'; // v9.7.1 (lot 6)
import { BALANCE } from '../../data/balance.js';
import { COMPANION_RULES } from '../../data/companions.js';
import { companionProgress, teamLevelInfo } from '../../core/companion-progress.js'; // v10.27.0 (F)
import { UNITS as COMPANIONS } from '../../data/banners.js'; // v9.1.3 (partie B) : persos de bannière compris quand actifs
import { teamAdvice } from '../../core/team-advisor.js'; // v9.5.0
import { frontCompanion } from '../../core/behaviors.js'; // v9.6.3
import { RESONANCE, elementResonance, teamSlotsOf } from '../../core/companions.js'; // v9.6.1
import { MULTIPLICATIVE, RARITY_SKILL, activeSynergies, allCompanionSkills, companionById, companionMultiplier, companionSkillMultiplier, companionSkills, companionUpgradeCost, skillKillGold, duplicates, equippedOfKind, teamKind, ultimateUnlocked, unitLevel } from '../../core/companions.js';
import { COMPANION_ROLES, ROLES, SYNERGIES } from '../../data/synergies.js';
import { elementBadge, elementWheel, unitElement, zoneElement, wheelShown } from '../../core/elements.js'; // v9.3.1 : types · v9.5.1 : roue
import { currentEncounter } from '../../core/combat.js'; // v9.5.1
import { costButton, effectText, escapeHtml, fold, hdArt, hdCard, formatDecimal, formatNumber, icon, img, rarityLabel, softName, stars } from '../common.js';
import { animCanvas } from '../animator.js';
import { showcaseSlot } from '../showcase.js'; // v9.2.7 : vitrine animée
import { DUNGEONS } from '../../data/dungeons.js';
import { ZONES } from '../../data/zones.js'; // v10.13.1 : décor du bandeau « Ton équipe » (téléphone)
import { BG } from '../../render/bg.js';
import { SKILL_RULES, skillTextAt } from '../../data/companion-skills.js';
import { computeHeroStats } from '../../core/stats.js';
import { expeditionDone, expeditionType, isAway } from '../../core/expeditions.js';
import { companionPortrait, companionStill, isPhoneUi } from './expeditions.js';
import { deskCompanions } from './companions-desk.js'; // v10.13 (lot 6)
import { unitSheetPhone } from './unit-popup.js'; // v9.3.4 · v10.12 : fiche téléphone
import { mBtn, mBtnGold, mChip, mCost, mGrid, mModes, mTile, mTitle } from '../mobile-kit.js'; // v10.12 : kit mobile
import { unitTodo } from './equip-sheet.js'; // v10.3 (8) : pastille « ! » (amélioration possible)
import { canAfford, dupBonusPct, leveledSkill, levelMult, RESOURCE_KEYS, skillCap, skillLevels, skillUpgradeCost } from '../../core/progression.js'; // v9.3.3
import { ACTIVE_EXTRA_AT, DUP_BONUS_PCT, SKILL_CAPS, SKILL_GROWTH, SKILL_RESOURCES, ULT_UNLOCK_COPIES } from '../../data/progression.js';
import { bestGearFor, canEquip, classLabel, gearWaiting, gearStats, gearUpgradeCost, slotName, statText, unitGear, unitGearStats } from '../../core/companion-gear.js'; // v9.3.4 (f)
import { itemClass } from '../../core/classes.js';
import { eqSlot } from '../../data/items.js';
import { GEAR_CLASSES, STAT_NAMES, gearClassOf } from '../../data/companion-gear.js';

// Compétences (v8.9) : 4 par compagnon, la 4e à 3 doublons. v9.1.3 (doc4 lot 1) : chaque doublon +5 % (formule unique
// de core/companions.js : companionSkillMultiplier) ; aperçu d'une unité non possédée à 0 doublon.
// Attaque = dégâts par seconde de ses compétences offensives.
// v9.1.3 (doc1 « Compagnons ») : la ligne « Défense » répétait le bonus passif (retirée) ; la formule de puissance
// est derrière « ? » ; les 2 compétences de rôle sont repliées (compétence propre et ultime visibles).
// v9.3.4 (f) : équipement unique. Le compagnon porte les objets du sac commun (butin des monstres) de SA classe :
// 3 places nommées selon sa classe, total des bonus, objets compatibles du sac avec comparaison, amélioration, recyclage.
const RAR_ORDER = ['legendary', 'epic', 'rare', 'common'];
function gearBlock(ui, state, c, phone = false) {
  const cls = gearClassOf(c);
  const worn = unitGear(state, c.id);
  const total = unitGearStats(state, c.id);
  const killGold = skillKillGold(state);
  const f = ui.view.gearFilter ?? { slot: 'all', rarity: 'all', compat: true };
  const PLACES = ['weapon', 'armor', 'accessory'];
  const slots = PLACES.map((slot) => {
    const it = worn[slot];
    return `<div class="gear-slot${it ? ` r-${it.rarity}` : ' empty'}"><small>${escapeHtml(slotName(c, slot))}</small>
      ${it ? `<b>${escapeHtml(it.name)}${it.upgrades ? ` +${it.upgrades}` : ''}</b><span class="muted">${escapeHtml(statText(gearStats(it, state)))}</span>
        <button class="btn tiny" data-action="gear-unequip" data-value="${c.id}|${slot}">Retirer</button>` : '<span class="muted">Vide</span>'}</div>`;
  }).join('');
  const bag = state.inventory
    .filter((i) => (f.slot === 'all' || eqSlot(i) === f.slot) && (f.rarity === 'all' || i.rarity === f.rarity))
    .map((i) => ({ i, chk: canEquip(state, c.id, i) }))
    .filter(({ chk }) => !f.compat || chk.ok)
    .sort((a, b) => Number(b.chk.ok) - Number(a.chk.ok) || RAR_ORDER.indexOf(a.i.rarity) - RAR_ORDER.indexOf(b.i.rarity) || (b.i.upgrades ?? 0) - (a.i.upgrades ?? 0))
    .slice(0, 40);
  const row = ({ i, chk }) => {
    const cur = worn[eqSlot(i)];
    const diff = chk.ok ? Object.keys(STAT_NAMES).map((k) => [k, (gearStats(i, state)[k] ?? 0) - (cur ? gearStats(cur, state)[k] ?? 0 : 0)]).filter(([, d]) => d)
      .map(([k, d]) => `<span class="${d > 0 ? 'good' : 'bad'}">${(k === 'cd') === (d > 0) ? '−' : '+'}${formatDecimal(Math.abs(d))} % ${STAT_NAMES[k]}</span>`).join(' ') : ''; // recharge : une hausse = recharge plus courte (−)
    const cost = gearUpgradeCost(i, killGold);
    return `<div class="gear-row r-${i.rarity}${chk.ok ? '' : ' incompatible'}"><div class="grow"><b class="rarity-text r-${i.rarity}">${escapeHtml(i.name)}${i.upgrades ? ` +${i.upgrades}` : ''}</b>
        <small class="muted">${rarityLabel(i.rarity)} · ${escapeHtml(classLabel(itemClass(state, i)))} · ${escapeHtml(statText(gearStats(i, state)))}</small>
        ${chk.ok ? (diff ? `<div class="gear-diff">Si équipé : ${diff}</div>` : '') : `<div class="bad gear-why">🔒 ${escapeHtml(chk.reason)}</div>`}</div>
      <div class="gear-btns">${chk.ok ? `<button class="btn tiny btn-primary" data-action="gear-equip" data-value="${c.id}|${i.id}">Équiper</button>` : ''}
        ${cost ? `<button class="btn tiny" data-action="gear-up" data-value="${i.id}" ${state.gold >= cost.gold && state.materials.shards >= cost.shards ? '' : 'disabled'} title="Améliorer">+${(i.upgrades ?? 0) + 1} · ${img('icon_shard')}${cost.shards} ${img('coin')}${formatNumber(cost.gold)}</button>` : ''}
        ${i.locked ? '' : `<button class="btn tiny" data-action="gear-recycle" data-value="${i.id}" title="Recycler en éclats">♻</button>`}</div></div>`;
  };
  const sel = (key, opts) => `<select data-action="gear-filter" data-key="${key}" aria-label="Filtre">${opts.map(([v, l]) => `<option value="${v}" ${String(f[key]) === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  const best = bestGearFor(state, c.id).length;
  if (phone) { // v10.12 : plus de <select> : puces de filtre
    const chip = (key, val, label) => mChip(label, { action: 'gear-filter-set', value: `${key}|${val}`, on: String(f[key]) === val });
    return `${best ? mBtn(`Équiper le meilleur (${best})`, { action: 'gear-best', value: c.id, icon: 'icon_upgrade' }) : ''}
      <div class="gear-slots">${slots}</div>
      <div class="m-chips">${chip('slot', 'all', 'Toutes')}${PLACES.map((sl) => chip('slot', sl, slotName(c, sl))).join('')}</div>
      <div class="m-chips">${chip('rarity', 'all', 'Toutes raretés')}${[['legendary', 'Légendaire'], ['epic', 'Épique'], ['rare', 'Rare'], ['common', 'Commun']].map(([v, l]) => chip('rarity', v, l)).join('')}${chip('compat', 'true', 'Compatibles')}${chip('compat', 'false', 'Tous')}</div>
      <div class="gear-list">${bag.map(row).join('') || `<div class="state-empty">Aucun objet ${escapeHtml(classLabel(cls))} dans le sac : les monstres en lâchent pour ton équipe.</div>`}</div>`;
  }
  return `<div class="section-title">Équipement <span class="muted">(${GEAR_CLASSES[cls].label})</span></div>
    ${best ? `<button class="btn btn-gold primary-action gear-best-btn" data-action="gear-best" data-value="${c.id}">⬆ Équiper le meilleur (${best})</button>` : ''}
    <div class="gear-slots">${slots}</div>
    <div class="muted">Total : ${escapeHtml(statText(total)) || 'aucun bonus'}. Attaque, soins et recharge comptent partout ; PV et défense dans l'Arène.</div>
    <div class="gear-filters">${sel('slot', [['all', 'Toutes les places'], ...PLACES.map((s) => [s, slotName(c, s)])])}
      ${sel('rarity', [['all', 'Toutes raretés'], ['legendary', 'Légendaire'], ['epic', 'Épique'], ['rare', 'Rare'], ['common', 'Commun']])}
      ${sel('compat', [['true', 'Compatibles'], ['false', 'Tous les objets']])}</div>
    <div class="gear-list">${bag.map(row).join('') || `<div class="state-empty">Aucun objet ${escapeHtml(classLabel(cls))} dans le sac : les monstres en lâchent pour ton équipe.</div>`}</div>`;
}

export function skillsBlock(ui, state, c, owned) { // v9.1.3 (doc4 lot 5) : réutilisée par « Détails » de la bannière
  // v9.3.3 : trois compétences (passive, active, ultime), toutes disponibles dès le 1er exemplaire ; niveaux 1 à 10
  // (ultime 5 avant le 4e exemplaire) ; effet actuel → suivant, coût en ressources universelles et en or.
  const own = owned ?? { stars: 1, level: 1 };
  const mine = Boolean(owned);
  const hero = computeHeroStats(state);
  const lv = skillLevels(own);
  const list = allCompanionSkills(c.id);
  const actives = list.filter((sk) => !sk.ultimate);
  const ult = list.find((sk) => sk.ultimate);
  const mult = (sk) => companionSkillMultiplier(state, c, sk.type, false, BALANCE, own);
  const used = companionSkills({ ...state, companions: { ...state.companions, owned: { ...state.companions.owned, [c.id]: own } } }, c.id);
  const dps = used.filter((sk) => sk.type === 'hit' || sk.type === 'burst').reduce((sum, sk) => sum + (hero.damage * sk.value * mult(sk)) / sk.every, 0);
  const killGold = skillKillGold(state);
  const costHtml = (cost) => [['grimoire', cost.grimoire], ['ascension', cost.ascension], ['mastery', cost.mastery]].filter(([, v]) => v > 0)
    .map(([k, v]) => `<span class="${(state.materials[k] ?? 0) >= v ? '' : 'bad'}">${img(SKILL_RESOURCES[k].icon)} ${v}</span>`).join(' ')
    + ` <span class="${state.gold >= cost.gold ? '' : 'bad'}">${img('coin')} ${formatNumber(cost.gold)}</span>`;
  const card = (kind, title, body) => {
    const level = lv[kind];
    const cap = skillCap(own, kind);
    const cost = mine ? skillUpgradeCost(own, kind, killGold) : null;
    const lock = kind === 'ultimate' && cap < SKILL_CAPS.ultimate ? `<div class="muted">Niveaux 6 à 10 : avec le ${ULT_UNLOCK_COPIES}e exemplaire.</div>` : '';
    const btn = !mine ? '' : cost
      ? `<button class="btn small ${canAfford(state, cost) ? 'btn-primary' : ''}" data-action="skill-up" data-value="${c.id}|${kind}" ${canAfford(state, cost) ? '' : 'disabled'}>Niv. ${level + 1} · ${costHtml(cost)}</button>`
      : `<span class="good">${level >= SKILL_CAPS[kind] ? 'Niveau maximal' : 'Plafond atteint'}</span>`;
    return `<div class="cskill skill3 ${kind}"><div class="row-between"><b>${title}</b><span class="skill-lv">Niv. <b>${level}</b>/${cap}</span></div>${body}${lock}<div class="skill-up-row">${btn}</div></div>`;
  };
  const effect = (sk, kind, level) => { const x = leveledSkill(sk, kind, level); return `${escapeHtml(skillTextAt(x, mult(x)))} · toutes les ${formatDecimal(x.every)} s${x.duration ? ` · ${x.duration} s` : ''}`; };
  const nextLine = (sk, kind) => (lv[kind] < skillCap(own, kind) ? `<div class="skill-next">Niv. ${lv[kind] + 1} : ${effect(sk, kind, lv[kind] + 1)}</div>` : '');
  const passiveNow = Math.round((levelMult('passive', lv.passive) - 1) * 100);
  const passive = card('passive', `${img('icon_upgrade')} Passive`, `<div class="muted">${escapeHtml(effectText(c.passive))} de base, renforcé de <b>+${passiveNow} %</b> (+${Math.round(SKILL_GROWTH.passive.perLevel * 100)} % par niveau).</div>`);
  const extras = actives.slice(1).map((sk, i) => `<div class="${lv.active >= ACTIVE_EXTRA_AT[i] ? '' : 'muted locked'}">${lv.active >= ACTIVE_EXTRA_AT[i] ? '✔' : '🔒'} Niv. ${ACTIVE_EXTRA_AT[i]} : ajoute <b>${escapeHtml(sk.name)}</b> (${escapeHtml(effect(sk, 'active', lv.active))})</div>`).join('');
  const active = card('active', `${img('skill_quick')} Active : ${escapeHtml(actives[0].name)}`, `<div class="muted">${effect(actives[0], 'active', lv.active)}</div>${nextLine(actives[0], 'active')}${extras}`);
  const ultimate = ult ? card('ultimate', `${img('icon_star')} Ultime : ${escapeHtml(ult.name)}`, `<div class="muted">${effect(ult, 'ultimate', lv.ultimate)}</div>${nextLine(ult, 'ultimate')}`) : '';
  const res = mine ? `<div class="skill-res">${RESOURCE_KEYS.map((k) => `<button class="btn tiny res-chip" data-action="res-info" data-value="${k}" title="${escapeHtml(SKILL_RESOURCES[k].use)}">${img(SKILL_RESOURCES[k].icon)} ${SKILL_RESOURCES[k].short} <b>${formatNumber(state.materials[k] ?? 0)}</b></button>`).join('')}</div>` : '';
  return `<div class="cstats"><span>⚔ Attaque <b>${formatNumber(dps)}</b>/s</span> <span>Copies : <b>+${dupBonusPct(own)} %</b> aux stats</span></div>
    <div class="section-title">Compétences</div>${res}${passive}${active}${ultimate}
    <div class="muted dup-table">Copies (bonus cumulés) : ${DUP_BONUS_PCT.map((p, i) => `<span class="${duplicates(own) + 1 > i ? 'good' : ''}">${i + 1} ex. ${p ? `+${p} %` : '—'}</span>`).join(' · ')} — le ${ULT_UNLOCK_COPIES}e ouvre l'ultime niv. 6 à 10.</div>`;
}

// v9.1.3 : synergies sans phrase d'ambiance (gardée en infobulle), actives en or.
function synergyRow(syn, active) {
  return `<div class="syn${active.has(syn.id) ? ' on' : ''}" title="${escapeHtml(syn.text)}">
      <b>${escapeHtml(syn.name)}</b> <span class="syn-roles">${syn.roles.map((r) => `<i style="color:${ROLES[r].color}">${ROLES[r].label}</i>`).join(' + ')}</span>
      <span class="${active.has(syn.id) ? 'good' : 'muted'}">${effectText(syn.effects)}</span></div>`;
}

// Donjon où ce héros SSR est adapté (il y écrase tout).
function dungeonFor(c, state) {
  if (!state.cheats?.reveal) return '';
  const d = DUNGEONS.find((x) => x.ally === c.id);
  const a = BALANCE.dungeonAffinity;
  return d ? `<div class="dungeon-ally"><b class="gold-text">Adapté au donjon « ${d.name} »</b><div class="muted">Dans ce donjon : compétence ×${a.skillMultiplier}, passif ×${a.passiveMultiplier}, dégâts de l'équipe +${a.teamDamagePct} %, dégâts subis −${a.damageTakenPct} %.</div></div>` : '';
}

const portrait = companionPortrait;


// v10.13.1 (téléphone) : bandeau « Ton équipe » illustré : le monde actuel en fond, le héros, les compagnons et le familier en grand
// (toucher = leur fiche), leur rang dessous, la puissance d'équipe en haut à droite.
function phoneBanner(ui, state, kind = 'ally') {
  let zone = ZONES[0];
  try { zone = ZONES[currentEncounter(state).zoneIndex] ?? ZONES[0]; } catch { /* repli : premier monde */ }
  const bg = BG[zone.id] ?? BG.cursed;
  const layers = (bg.layers ?? []).filter((l) => !l.front && l.factor >= 0.05 && !/clouds|sun|moon|ceiling/.test(l.file)).slice(0, 3);
  const urls = layers.map((l) => `url(assets/bg/${l.file})`).reverse();
  const style = `background-image:${[...urls, `linear-gradient(180deg, ${(bg.sky ?? ['#2a3a78', '#16214a']).join(', ')})`].join(', ')};background-size:${[...urls.map(() => 'auto 62%'), '100% 100%'].join(', ')};background-position:${[...urls.map(() => 'left bottom'), '0 0'].join(', ')};background-repeat:${[...urls.map(() => 'repeat-x'), 'no-repeat'].join(', ')}`;
  const front = frontCompanion(state);
  const unit = (c, rank) => `<div class="mt-bu"><button type="button" class="mt-bu-btn r-${c.rarity}" data-action="companion-sel" data-value="${c.id}" aria-label="${escapeHtml(c.name)}">${companionStill(c)}${gearWaiting(state, c.id) ? '<i class="mt-bang" aria-label="Un meilleur objet attend">!</i>' : ''}</button><label class="mt-rank${rank === 'Avant' ? ' front' : ''}">${rank}</label></div>`;
  const empty = (label) => `<div class="mt-bu empty"><span class="mt-bu-btn" aria-hidden="true">+</span><label class="mt-rank">${label}</label></div>`;
  const allies = equippedOfKind(state, 'ally');
  const ordered = [...allies.filter((c) => c.id === front), ...allies.filter((c) => c.id !== front)];
  const pets = equippedOfKind(state, 'pet');
  const power = computeHeroStats(state).combatPower ?? 0;
  const units = [`<div class="mt-bu hero"><span class="mt-bu-btn" title="Le héros (toujours présent)">${animCanvas('hero', 64, 58, 2)}</span><label class="mt-rank">Héros</label></div>`,
    ...ordered.map((c) => unit(c, c.id === front ? 'Avant' : 'Arrière')),
    ...Array.from({ length: Math.max(0, teamSlotsOf(state).ally - ordered.length) }, () => empty('Libre')),
    ...Array.from({ length: BALANCE.teamSlots.pet }, (_, i) => (pets[i] ? unit(pets[i], 'Familier') : empty('Familier')))];
  // v10.28.0 D : pastille « Niv. d'équipe 20/20 » dans l'en-tête ; « ? » = l'explication (au lieu du bandeau de 2 lignes).
  const tl = teamLevelInfo(state, kind);
  const tlOpen = ui.view.mTlv === '1';
  const pill = `<button type="button" class="mt-tlv-pill${tl.maxed ? ' max' : ''}${kind === 'pet' ? ' pet' : ''}" data-action="m-set" data-key="mTlv" data-value="${tlOpen ? '' : '1'}" aria-expanded="${tlOpen}" title="${escapeHtml(tl.tip)}">${kind === 'pet' ? 'Niv. des familiers' : 'Niv. d\'équipe'} ${tl.level}/${tl.max}<i aria-hidden="true">?</i></button>`;
  return `<section class="mt-team" style="${style}" aria-label="Ton équipe"><span class="mt-team-lbl">Ton équipe</span>${pill}<span class="mt-team-pw" title="Puissance de combat du héros et de son équipe">⚔ <b>${escapeHtml(formatNumber(power))}</b></span><div class="mt-units">${units.join('')}</div></section>`;
}

// v10.12 : boutons de la fiche du compagnon sur téléphone (mêmes actions que `actions` du PC). Un seul bouton doré : Améliorer.
function companionSheet(ui, state, sel, owned, equipped, upgradeLine) {
  let actions = '';
  if (!owned) {
    actions = ui.tabVisible.summon !== false ? mBtnGold('Invoquer…', { action: 'open-tab', value: 'summon', icon: 'icon_summon' }) : '<span class="muted">Pas encore obtenu.</span>';
  } else {
    const maxed = unitLevel(state, sel.id) >= COMPANION_RULES.maxLevel;
    const kind = teamKind(sel);
    const full = !equipped && kind === 'ally' && equippedOfKind(state, 'ally').length >= teamSlotsOf(state).ally;
    const away = isAway(state, sel.id);
    const skillOpen = Boolean(ui.view.skillPop); // v10.31 (J) : bulle de compétence ouverte = « Améliorer » (dans la bulle) devient l'unique doré
    const placeGold = !equipped && !away && !skillOpen; // l'or va à « Mettre dans l'équipe » tant que le compagnon n'est pas dans l'équipe
    const run = away ? state.expeditions.slots.find((x) => x?.companionId === sel.id) : null;
    const front = kind === 'ally' && equipped && frontCompanion(state) !== sel.id ? mBtn('Mettre au rang avant', { action: 'set-front', value: sel.id }) : '';
    // v10.13.1 : un seul bouton doré. « Mettre dans l'équipe » quand le compagnon n'y est pas ; sinon « Améliorer ».
    const place = away ? mBtn(`En expédition : ${expeditionType(run.type).label}${expeditionDone(run) ? ' (terminée)' : ''}`, { action: 'open-tab', value: 'expeditions' })
      : full ? (placeGold ? mBtnGold : mBtn)("Mettre dans l'équipe", { action: 'ask-replace', value: sel.id })
        : equipped ? mBtn("Retirer de l'équipe", { action: 'toggle-companion', value: sel.id }) : (skillOpen ? mBtn : mBtnGold)("Mettre dans l'équipe", { action: 'toggle-companion', value: sel.id });
    const gearBtn = equipped && kind === 'ally' ? mBtn('Objets portés ›', { action: 'gear-for', value: sel.id }) : '';
    const replace = full && ui.view.replaceFor === sel.id
      ? `<div class="m-card mt-replace"><b>Qui remplacer ?</b>${mGrid(equippedOfKind(state, 'ally').map((c) => mTile({ name: c.name, rarity: c.rarity }, { size: 56, action: 'replace-companion', value: `${sel.id}|${c.id}`, src: icon(c.sprite, 1), pips: false, label: c.name })), 4)}${mBtn('Annuler', { action: 'ask-replace', value: '' })}</div>` : '';
    const cost = companionUpgradeCost(state, sel.id);
    const upBtn = placeGold || skillOpen ? mBtn : mBtnGold;
    // v10.27.0 (F) : niveau d'équipe expliqué + ce qui reste (étoiles, éveil, compétences).
    const pg = companionProgress(state, sel.id);
    const up = maxed ? `<div class="mt-max mt-prog" title="${escapeHtml(pg.team.tip)}"><b>${escapeHtml(pg.team.text)}</b><small>Pour progresser : ★ ${pg.stars}/${pg.maxStars}${pg.awakenable ? ` · éveil ${pg.awakened ? '✓' : 'à faire'}` : ''} · compétences ${pg.skillDone}/${pg.skillMax}</small></div>`
      : `<div class="mt-up">${mCost('coin', state.gold, cost, { fmt: formatNumber })}${upBtn('Améliorer', { action: 'upgrade-companion', value: sel.id, icon: 'icon_upgrade', disabled: state.gold < cost, attrs: `data-cost="${cost}" data-currency="gold"` })}</div>`;
    actions = `${upgradeLine ? `<div class="mt-upline">${upgradeLine}</div>` : ''}${placeGold ? `${place}${up}` : `${up}${place}`}<div class="mt-pair">${gearBtn}${front}</div>${replace}`;
  }
  return unitSheetPhone(ui, state, sel, { actions, gear: () => '', noGear: true, close: 'close-sheet' });
}

export default {
  id: 'companions',
  title: 'Composition',
  icon: 'icon_paw',
  extra: (ui, state) => `Équipe ${1 + state.companions.equipped.length}/${1 + teamSlotsOf(state).ally + teamSlotsOf(state).pet}`,
  render(ui, state) {
    const sel = companionById(ui.view.companionSel) ?? companionById(state.companions.equipped[0]) ?? COMPANIONS.find((c) => state.companions.owned[c.id]) ?? COMPANIONS[0]; // v10.13 : par défaut, le premier compagnon de l'équipe
    // v9.3.4 : cartes hautes : portrait en grand, nom sur deux lignes, cadre et pastille de rareté, élément et rôle.
    const dupMax = COMPANION_RULES.maxCopies - 1;
    const allies = COMPANIONS.filter((c) => teamKind(c) === 'ally');
    const pets = COMPANIONS.filter((c) => teamKind(c) === 'pet');
    const owned = state.companions.owned[sel.id];
    const equipped = state.companions.equipped.includes(sel.id);
    const m = companionMultiplier(state, sel.id, owned ?? { stars: 1, level: 1 }); // v9.1.3 : aperçu non possédé ×1,5
    const passive = Object.fromEntries(Object.entries(sel.passive).map(([k, v]) => [MULTIPLICATIVE[k] ?? k, v * m]));
    let upgradeLine = ''; // « avant ▶ après » (fiche téléphone)
    if (owned && unitLevel(state, sel.id) < COMPANION_RULES.maxLevel) {
      const lv = unitLevel(state, sel.id); // v9.5.0 : niveau d'équipe
      const kind = teamKind(sel);
      const next = { ...state, companions: { ...state.companions, teamLevel: { ...(state.companions.teamLevel ?? {}), [kind]: lv + 1 }, owned: { ...state.companions.owned, [sel.id]: { ...owned, level: lv + 1 } } } };
      const mNext = companionMultiplier(next, sel.id);
      // Valeurs à 3 chiffres : un niveau change peu le bonus, l'arrondi de effectText le cacherait.
      const val = (k, x) => (MULTIPLICATIVE[k] ? `×${(1 + x / 100).toFixed(3)}` : `+${(Math.round(x * 100) / 100)}`).replace('.', ',');
      upgradeLine = `<div class="muted upgrade-preview"><span>Niv. ${lv} ▶ ${lv + 1}</span> : ${Object.entries(sel.passive).map(([k, v]) => `${val(k, v * m)} ▶ <b class="good">${val(k, v * mNext)}</b>`).join(' · ')}</div>`;
    }
    // Synergies : actives (or) et possibles (grisées) selon les rôles de l'équipe. v9.1.0 : repliées, actives visibles.
    const activeList = activeSynergies(state);
    const active = new Set(activeList.map((s) => s.id));
    // v9.1.3 : repli raccourci, rangé par rôle (premier rôle requis), sans phrase d'ambiance.
    const synergies = () => `<div class="muted">Le héros compte comme Gardien.</div>${Object.entries(ROLES).map(([rid, r]) => {
      const list = SYNERGIES.filter((syn) => syn.roles[0] === rid);
      return list.length ? `<div class="syn-group"><div class="section-title" style="color:${r.color}">${r.label}</div><div class="syn-list">${list.map((syn) => synergyRow(syn, active)).join('')}</div></div>` : '';
    }).join('')}`;
    // Synergies où entre le rôle du compagnon affiché (dans sa fiche).
    const selRole = COMPANION_ROLES[sel.id];
    const roleSyn = selRole ? SYNERGIES.filter((syn) => syn.roles.includes(selRole)) : [];
    // v9.5.0 (3.3) : synergies qu'un seul remplacement activerait (compagnon possédé du banc à la place d'un placé).
    const near = [];
    const allyIds = state.companions.equipped.filter((id) => teamKind(companionById(id)) === 'ally');
    const bench = Object.keys(state.companions.owned).filter((id) => !state.companions.equipped.includes(id) && teamKind(companionById(id)) === 'ally');
    for (const syn of SYNERGIES.filter((x) => !active.has(x.id))) {
      let found = null;
      for (const out of [...allyIds, null]) {
        for (const inn of bench) {
          const team = [...allyIds.filter((id) => id !== out), inn];
          if (team.length > teamSlotsOf(state).ally) continue;
          const roles = ['guardian', ...team.map((id) => COMPANION_ROLES[id]).filter(Boolean)];
          const pool = [...roles];
          if (syn.roles.every((r) => { const i = pool.indexOf(r); if (i < 0) return false; pool.splice(i, 1); return true; })) { found = { out, inn }; break; }
        }
        if (found) break;
      }
      if (found) near.push({ syn, ...found });
    }
    const nearHtml = near.slice(0, 3).map(({ syn, out, inn }) => `<div class="syn-near">${out ? `Remplace <b>${escapeHtml(companionById(out)?.name ?? out)}</b> par` : 'Ajoute'} <b>${escapeHtml(companionById(inn)?.name ?? inn)}</b> : <span class="good">${escapeHtml(syn.name)}</span> (${effectText(syn.effects)})</div>`).join('');
    const synTitle = `Synergies${activeList.length ? ` : <span class="good">${activeList.map((x) => escapeHtml(x.name)).join(', ')}</span>` : ''}`;
    const phone = isPhoneUi(ui);
    const tab = ui.view.compTab === 'pet' ? 'pet' : 'ally';
    const list = tab === 'pet' ? pets : allies;
    // v9.5.0 (3.6) : « Équipe conseillée » — essayée avec le vrai combat, gain affiché.
    const adv = teamAdvice(state);
    const advise = adv && !adv.same && adv.gain >= 0.03
      ? `<div class="card team-advice"><b>Équipe conseillée</b> : ${adv.team.map((id) => escapeHtml(companionById(id)?.name ?? id)).join(', ')}
          <span class="good">+${Math.round(adv.gain * 100)} % de dégâts</span> <button class="btn btn-primary small" data-action="apply-team">Placer cette équipe</button></div>`
      : adv ? '<div class="muted team-advice">Ton équipe est la meilleure disponible ici.</div>' : '';
    const res = elementResonance(state); // v9.6.1 (4.5)
    const resLine = res ? `<div class="good">Résonance : ${res.count} × ${elementBadge(res.element)} → +${res.pct} % de dégâts</div>` : `<div class="muted">Résonance : 2 membres du même élément → +${RESONANCE[2]} % de dégâts, 3 → +${RESONANCE[3]} %.</div>`;
    const wheel = !wheelShown(state) ? '' : `<div class="team-wheel">Monde : ${elementBadge(zoneElement(currentEncounter(state).zoneIndex))} ${elementWheel(zoneElement(currentEncounter(state).zoneIndex))}${resLine}</div>`; // v9.5.1
    // v9.7.1 : résonance, équipe conseillée et synergies dans un volet replié « Conseils » ; restent en vue les places
    // d'équipe et la grille. Le bouton « Placer cette équipe » garde un rappel discret sur le titre.
    // v9.7.1 (lot 6) : liens entre compagnons (actifs et à découvrir).
    const bondsHtml = BONDS.map((b) => { const on = b.pair.every((id) => state.companions.equipped.includes(id)); const names = b.pair.map((id) => companionById(id)?.name ?? id).join(' + ');
      const bonus = Object.entries(b.bonus).map(([k, v]) => `+${v} % ${{ companionPowerPct: 'puissance des compagnons', damagePct: 'dégâts', maxHpPct: 'PV', critChance: 'critique' }[k] ?? k}`).join(', ');
      return `<div class="${on ? 'good' : 'muted'}">${on ? '✓' : '·'} <b>${escapeHtml(b.name)}</b> : ${escapeHtml(names)} — ${bonus}</div>`; }).join('');
    const tips = () => `${wheel}${advise}<div class="card"><b>Liens</b>${bondsHtml}</div>
      ${nearHtml ? `<div class="card syn-near-card"><b>Synergies à portée</b>${nearHtml}</div>` : ''}
      ${fold(ui, 'synergies', synTitle, synergies)}`;
    const tipsExtra = adv && !adv.same && adv.gain >= 0.03 ? `<span class="good">+${Math.round(adv.gain * 100)} % possible</span>` : '';

    if (phone) {
      // ---- v10.12 : téléphone (kit mobile). Mêmes actions que le PC : companion-sel, comp-tab, set-front…
      // v10.28.0 D : portrait HD du héros cadré sur le buste (assets/hd/px/thumb) ; sans portrait HD : le sprite de combat.
      // v10.40 (détourage des icônes) : portrait carré déjà cadré (buste / familier entier), affiché en entier. Avant : la vignette
      // agrandie à 160 % et coupée par la case (familiers coupés au milieu, hérisson réduit à ses piquants).
      const cardArt = (c) => hdCard(c, 'mt-hd') || companionStill(c);
      const banner = phoneBanner(ui, state, tab === 'pet' ? 'pet' : 'ally');
      const card = (c) => {
        const ow = state.companions.owned[c.id];
        const copies = Math.min(COMPANION_RULES.maxCopies, ow?.stars ?? 0);
        const role = COMPANION_ROLES[c.id];
        const todo = ow && unitTodo(state, c) ? '<span class="mt-bang">!</span>' : '';
        const stars = ow ? `<span class="mt-stars" aria-label="${copies - 1} étoile${copies - 1 > 1 ? 's' : ''} sur ${dupMax}">${'★'.repeat(copies - 1)}<i>${'★'.repeat(dupMax - (copies - 1))}</i></span>` : `<span class="mt-stars none">À obtenir</span>`;
        const inTeam = state.companions.equipped.includes(c.id);
        const st = [inTeam ? '<span class="mt-in">Équipe</span>' : '', isAway(state, c.id) ? '<span class="mt-in away" title="En expédition">En route</span>' : ''].join('');
        return `<button type="button" class="mt-ucard r-${c.rarity}${ow ? '' : ' unowned'}${inTeam ? ' in' : ''}" data-action="companion-sel" data-value="${c.id}" aria-label="${escapeHtml(c.name)}">
          ${ow ? `<span class="mt-lvl">Niv. ${unitLevel(state, c.id)}</span>` : ''}${todo}${st}
          <span class="mt-art">${ow ? cardArt(c) : `<img class="px" src="${icon(c.sprite, c.kind === 'ally' ? 1 : 3, { tint: { color: '#3a4a66', alpha: 1 } })}" alt=""><b class="uc-q">?</b>`}</span>
          <span class="mt-name">${softName(c.name)}</span><span class="mt-line">${stars}${ow ? elementBadge(unitElement(c.id), false, true) : ''}</span></button>`;
      };
      const nOwn = (arr) => arr.filter((c) => state.companions.owned[c.id]).length;
      const best = adv && !adv.same && adv.gain >= 0.03;
      const presetsOpen = ui.view.mPresets === '1';
      const ls = (state.loadouts ?? []).slice(0, 3);
      // v10.32 (E) : bouton d'amélioration de l'équipe retiré ; on améliore depuis la fiche.
      const bestBtn = best ? mBtnGold(`Choisir la meilleure équipe +${Math.round(adv.gain * 100)} %`, { action: 'apply-team', icon: 'icon_upgrade' }) : ''; // v10.28.0 D : texte court (téléphone), 2 boutons côte à côte
      const filters = `<div class="mt-filters">${mModes([{ id: 'ally', label: `Compagnons ${nOwn(allies)}`, action: 'comp-tab', value: 'ally' }, { id: 'pet', label: `Familiers ${nOwn(pets)}`, action: 'comp-tab', value: 'pet' }], tab)}
        ${(() => { const cr = tab === 'ally' ? ui.view.compRole : null; return cr ? mBtn(`${cr.startsWith('!') ? `Sans ${ROLES[cr.slice(1)]?.label ?? ''}` : `${ROLES[cr]?.label ?? cr}s`} ✕`, { action: 'comp-filter', value: 'role|all', cls: 'mt-filter on mt-role', attrs: 'aria-label="Retirer le filtre de rôle"' }) : ''; })() /* v10.27.0 (D) : filtre posé par « Préparer l'équipe » */}
        ${mBtn(`Préréglages ${presetsOpen ? '▴' : '▾'}`, { action: 'm-set', value: presetsOpen ? '' : '1', cls: `mt-filter${presetsOpen ? ' on' : ''}`, attrs: `data-key="mPresets" aria-expanded="${presetsOpen}"` })}</div>`;
      const presets = presetsOpen ? `<div class="m-card mt-presets"><b class="mt-sub">Équipes enregistrées</b><div class="mt-pre-row">${ls.length ? ls.map((l, i) => (l.team ? mBtn(l.name, { action: 'apply-build', value: i }) : mBtn('+ Enregistrer', { action: 'save-loadout', value: i }))).join('') : '<span class="muted">Aucune place d\'équipe enregistrée.</span>'}</div></div>` : '';
      const narrow = pageNarrow(ui); // v10.20 (6.3) : téléphone : la grille défile dans son cadre, l'équipe et les filtres restent fixes
      const frame = `<div class="m-frame mt-frame mt-comp">${mTitle('icon_paw', 'Compagnons', true)}${banner}${bestBtn ? `<div class="mt-actions">${bestBtn}</div>` : ''}${filters}${narrow ? '<div class="mt-scroll">' : ''}${presets}${(() => { const tl = teamLevelInfo(state, tab === 'pet' ? 'pet' : 'ally'); return `<p class="mt-tlv${ui.view.mTlv === '1' ? ' open' : ''}" title="${escapeHtml(tl.tip)}">${escapeHtml(tl.text)}. ${escapeHtml(tl.tip)}</p>`; })() /* v10.27.0 (F) · v10.28.0 D : ouvert par la pastille */}
        ${(() => { // v10.33.0 (D.8) : téléphone — les miens d'abord ; ceux « À obtenir » ensuite, repliés, en petites vignettes
          const shown = list.filter((c) => { const cr = tab === 'ally' ? ui.view.compRole : null; return !cr || (cr.startsWith('!') ? COMPANION_ROLES[c.id] !== cr.slice(1) : COMPANION_ROLES[c.id] === cr); });
          const mine = shown.filter((c) => state.companions.owned[c.id]); const todo = shown.filter((c) => !state.companions.owned[c.id]);
          return `<div class="mt-grid3">${mine.map(card).join('')}</div>${todo.length ? fold(ui, 'comp-todo', `À obtenir (${todo.length})`, () => `<div class="mt-grid3 mt-grid-todo">${todo.map(card).join('')}</div>`, { cls: 'mt-todo' }) : ''}`; })()}<p class="mt-hint">Touche un portrait : fiche plein écran.</p>
        ${fold(ui, 'team-tips', 'Conseils : synergies et liens', tips, { extra: tipsExtra })}${narrow ? '</div>' : ''}</div>`;
      return `${frame}${ui.view.sheetOpen === 'companion' ? companionSheet(ui, state, sel, owned, equipped, upgradeLine) : ''}`;
    }
    // v10.13 (lot 6) : PC « vrai jeu » (maquette m06) : bandeau, préréglages, grille 7 colonnes, fiche toujours visible (companions-desk.js).
    return deskCompanions(ui, state, { sel, tab, list, allies, pets, tips, tipsExtra, adv });
  },
};
