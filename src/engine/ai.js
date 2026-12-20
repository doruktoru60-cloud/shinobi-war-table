import { getCard } from '../data/cards.js';
import { VILLAGES } from '../data/villages.js';
import {
  getValidTargets,
  canPlayCard,
  canAttack,
  canUseHeroPower,
  playCard,
  attack,
  useHeroPower,
  endTurn,
  getSpellDamage
} from './gameEngine.js';

function hasKw(m, kw) {
  return Array.isArray(m?.keywords) && m.keywords.includes(kw);
}

function minionThreatValue(m) {
  if (!m) return 0;
  let score = m.attack * 2.2 + m.health * 1.1;
  if (hasKw(m, 'siper')) score += 2.5;
  if (hasKw(m, 'zehir')) score += 4.5;
  if (hasKw(m, 'cift_darbe')) score += m.attack * 1.5 + 2;
  if (hasKw(m, 'cakra_emme')) score += 2;
  if (hasKw(m, 'cakra_gucu')) score += (m.spellDamage || 1) * 2.5;
  if (m.divineShield) score += 2.5;
  if (m.deathrattleId) score += 1.5;
  return score;
}

function getEffectiveHeroHp(playerState) {
  return playerState.health + playerState.armor;
}

function chooseBestCardPlay(state) {
  const ai = state.players.ai;
  const enemy = state.players.player;
  const spellBonus = getSpellDamage(state, 'ai');
  const enemyHp = getEffectiveHeroHp(enemy);

  let best = null;

  for (const handItem of ai.hand) {
    if (!canPlayCard(state, 'ai', handItem.instanceId)) continue;
    const card = getCard(handItem.cardId);
    if (!card) continue;

    if (card.id === 'token_coin') {
      if (ai.chakra >= 10) continue;
      const futureChakra = ai.chakra + 1;
      const unlocksCard = ai.hand.some(
        (h) => h.instanceId !== handItem.instanceId && h.cost === futureChakra
      );
      const unlocksHeroPower = !ai.heroPowerUsed && ai.chakra === 1 && futureChakra >= 2;
      if (unlocksCard || unlocksHeroPower) {
        const candidate = { handItem, card, target: null, score: 18 };
        if (!best || candidate.score > best.score) best = candidate;
      }
      continue;
    }

    const { requiresTarget, targets } = getValidTargets(state, 'ai', {
      kind: 'card',
      instanceId: handItem.instanceId
    });

    if (!requiresTarget) {
      const score = evaluateUntargetedCard(state, card, spellBonus);
      if (score > 0 && (!best || score > best.score)) {
        best = { handItem, card, target: null, score };
      }
      continue;
    }

    for (const target of targets) {
      const score = evaluateTargetedCard(state, card, target, spellBonus, enemyHp);
      if (score > 0 && (!best || score > best.score)) {
        best = { handItem, card, target, score };
      }
    }
  }

  return best;
}

function evaluateUntargetedCard(state, card, spellBonus) {
  const ai = state.players.ai;
  const enemy = state.players.player;
  const enemyMinions = enemy.board.filter((m) => m.health > 0);
  const friendlyMinions = ai.board.filter((m) => m.health > 0);

  if (card.type === 'weapon') {
    if (ai.weapon && ai.weapon.attack >= card.attack && ai.weapon.durability >= 2) {
      return -5;
    }
    return card.cost * 2.2 + card.attack * 2 + card.durability;
  }

  if (card.type === 'minion') {
    let score = card.cost * 2.3 + card.attack * 1.1 + card.health * 0.9 + 2;
    if (card.effectId === 'eff_pain_all_other_minions_3') {
      const enemyLoss = enemyMinions.reduce(
        (s, m) => s + (m.health <= 3 && !m.divineShield ? minionThreatValue(m) : 3),
        0
      );
      const selfLoss = friendlyMinions.reduce(
        (s, m) => s + (m.health <= 3 && !m.divineShield ? minionThreatValue(m) : 2.5),
        0
      );
      score += enemyLoss - selfLoss * 1.1;
      if (selfLoss > enemyLoss + 6) return -2;
    }
    if (
      card.effectId === 'eff_aoe_enemy_minions_1' ||
      card.effectId === 'eff_aoe_enemy_minions_2' ||
      card.effectId === 'eff_aoe_enemy_minions_2_freeze' ||
      card.effectId === 'eff_aoe_all_enemies_3' ||
      card.effectId === 'eff_gaara_kazekage'
    ) {
      score += enemyMinions.length * 3.5;
    }
    if (
      card.effectId === 'eff_buff_other_friendly_1_1' ||
      card.effectId === 'eff_buff_all_friendly_1_2' ||
      card.effectId === 'eff_sakura_hundred_healings'
    ) {
      score += friendlyMinions.length * 3;
    }
    if (card.effectId === 'eff_buff_self_if_weapon' && ai.weapon) {
      score += 5;
    }
    if (
      card.effectId === 'eff_summon_shadow_clone_1' ||
      card.effectId === 'eff_summon_shadow_clone_2' ||
      card.effectId === 'eff_summon_kurama_clones_2' ||
      card.effectId === 'eff_summon_puppet_1' ||
      card.effectId === 'eff_summon_puppet_2' ||
      card.effectId === 'eff_summon_earth_golem_1' ||
      card.effectId === 'eff_summon_earth_golem_2' ||
      card.effectId === 'eff_summon_poison_puppet_2' ||
      card.effectId === 'eff_summon_clay_bird'
    ) {
      if (ai.board.length >= 6) score -= 4;
      else score += 3;
    }
    return score;
  }

  switch (card.effectId) {
    case 'eff_spell_aoe_all_enemies_2':
    case 'eff_spell_aoe_enemy_minions_2':
    case 'eff_black_panther': {
      const dmg = 2 + spellBonus;
      if (enemyMinions.length === 0) {
        if (card.effectId === 'eff_spell_aoe_all_enemies_2' && getEffectiveHeroHp(enemy) <= dmg) return 100;
        return -5;
      }
      const kills = enemyMinions.filter((m) => !m.divineShield && m.health <= dmg).length;
      if (enemyMinions.length < 2 && kills === 0) return -1;
      return enemyMinions.length * 4 + kills * 5;
    }
    case 'eff_spell_aoe_enemy_minions_3':
    case 'eff_spell_aoe_enemy_minions_3_freeze': {
      const dmg = 3 + spellBonus;
      if (enemyMinions.length === 0) return -5;
      const kills = enemyMinions.filter((m) => !m.divineShield && m.health <= dmg).length;
      if (enemyMinions.length < 2 && kills === 0) return -1;
      return enemyMinions.length * 4.5 + kills * 6;
    }
    case 'eff_summon_shadow_clone_3':
    case 'eff_earth_wall_spell': {
      const space = 7 - ai.board.length;
      if (space <= 0) return -5;
      return Math.min(space, 3) * 4 + 2;
    }
    case 'eff_draw_2':
      return ai.hand.length <= 7 ? 7.5 : -2;
    case 'eff_draw_2_self_damage_2':
      return ai.hand.length <= 7 && ai.health > 8 ? 6.5 : -3;
    default:
      return card.cost * 2 + 1;
  }
}

function evaluateTargetedCard(state, card, target, spellBonus, enemyHp) {
  const ai = state.players.ai;
  const enemy = state.players.player;
  const isMinion = card.type === 'minion';
  const baseMinionVal = isMinion ? card.cost * 2 + card.attack + card.health : 0;

  const findMinion = (t) =>
    t.type === 'minion' ? state.players[t.side].board.find((m) => m.instanceId === t.id) : null;

  const tMinion = findMinion(target);

  switch (card.effectId) {
    case 'eff_damage_1':
    case 'eff_damage_2':
    case 'eff_damage_2_freeze':
    case 'eff_damage_3_freeze':
    case 'eff_damage_3_heal_hero_3':
    case 'eff_silence_and_damage_4': {
      const dmgMap = {
        eff_damage_1: 1,
        eff_damage_2: 2,
        eff_damage_2_freeze: 2,
        eff_damage_3_freeze: 3,
        eff_damage_3_heal_hero_3: 3,
        eff_silence_and_damage_4: 4
      };
      const dmg = dmgMap[card.effectId] || 2;
      if (!tMinion) return baseMinionVal;
      const kills =
        (card.effectId === 'eff_silence_and_damage_4' || !tMinion.divineShield) &&
        tMinion.health <= dmg;
      let bonus = kills ? minionThreatValue(tMinion) * 1.4 + 4 : Math.min(dmg, tMinion.health) * 1.5;
      if (tMinion.divineShield && card.effectId !== 'eff_silence_and_damage_4') {
        bonus = dmg === 1 ? 5 : 2;
      }
      return baseMinionVal + bonus;
    }

    case 'eff_spell_damage_3':
    case 'eff_spell_damage_4':
    case 'eff_spell_damage_4_freeze':
    case 'eff_spell_damage_3_freeze_draw':
    case 'eff_sand_coffin': {
      const baseDmg =
        card.effectId === 'eff_spell_damage_4' || card.effectId === 'eff_spell_damage_4_freeze' ? 4 : 3;
      const dmg = baseDmg + spellBonus;
      if (target.side === 'ai') return -10;
      if (target.type === 'hero') {
        if (enemyHp <= dmg) return 150;
        if (enemyHp <= dmg + 5) return 11;
        return ai.hand.length >= 6 ? 4 : -1;
      }
      if (!tMinion) return -5;
      if (tMinion.divineShield) return 1;
      if (tMinion.health <= dmg) {
        const over = dmg - tMinion.health;
        return minionThreatValue(tMinion) * 1.5 + 5 - over * 0.6;
      }
      return minionThreatValue(tMinion) * 0.7;
    }

    case 'eff_destroy_target_minion':
    case 'eff_destroy_and_armor_2':
    case 'eff_particle_style': {
      if (!tMinion) return -5;
      const val = minionThreatValue(tMinion);
      if (card.type === 'spell' && val < 8 && enemy.board.length < 2) return -1;
      return baseMinionVal + val * 1.5 + (card.effectId === 'eff_particle_style' ? enemy.board.length * 2.5 : 2);
    }

    case 'eff_freeze_target':
      if (!tMinion || tMinion.frozen) return baseMinionVal - 1;
      return baseMinionVal + tMinion.attack * 2 + 2;

    case 'eff_bounce_target':
      if (!tMinion) return baseMinionVal;
      return baseMinionVal + minionThreatValue(tMinion) * 1.1;

    case 'eff_bounce_friendly_draw': {
      if (!tMinion) return -10;
      if (tMinion.health === 1 && tMinion.maxHealth >= 3) return 7;
      return -5;
    }

    case 'eff_silence_draw': {
      if (!tMinion || target.side === 'ai') return -10;
      let val = 0;
      if (hasKw(tMinion, 'siper')) val += 4;
      if (hasKw(tMinion, 'zehir')) val += 5;
      if (hasKw(tMinion, 'cift_darbe')) val += 4;
      if (tMinion.divineShield) val += 4;
      if (tMinion.deathrattleId) val += 4;
      if (tMinion.spellDamage > 0) val += 3;
      if (tMinion.attack > tMinion.baseAttack) val += (tMinion.attack - tMinion.baseAttack) * 2;
      return val >= 4 ? val + 3 : -2;
    }

    case 'eff_heal_friendly_2': {
      if (target.side !== 'ai') return -10;
      if (target.type === 'hero') {
        const missing = ai.maxHealth - ai.health;
        return baseMinionVal + Math.min(2, missing) * 2.5 + 0.5;
      }
      if (!tMinion) return -5;
      const missing = tMinion.maxHealth - tMinion.health;
      return baseMinionVal + Math.min(2, missing) * 3;
    }

    case 'eff_buff_1_0':
    case 'eff_buff_2_3_taunt':
    case 'eff_buff_2_1_stealth_draw':
    case 'eff_buff_2_2_windfury': {
      if (target.side !== 'ai' || !tMinion) return -10;
      const canAct = !tMinion.summoningSickness && !tMinion.frozen && tMinion.attacksUsed === 0;
      return baseMinionVal + 5 + tMinion.attack * 0.8 + (canAct ? 3.5 : 0);
    }

    default:
      return baseMinionVal + 2;
  }
}

function chooseBestAttack(state) {
  const ai = state.players.ai;
  const enemy = state.players.player;
  const enemyHp = getEffectiveHeroHp(enemy);

  const attackers = [];
  for (const m of ai.board) {
    if (canAttack(state, 'ai', m.instanceId)) {
      attackers.push({ id: m.instanceId, isHero: false, entity: m, attack: m.attack });
    }
  }
  if (canAttack(state, 'ai', 'hero')) {
    const atk = (ai.weapon ? ai.weapon.attack : 0) + (ai.heroAttackThisTurn || 0);
    attackers.push({ id: 'hero', isHero: true, entity: ai, attack: atk });
  }

  if (attackers.length === 0) return null;

  let faceDamage = 0;
  let faceAttacker = null;
  for (const a of attackers) {
    const { targets } = getValidTargets(state, 'ai', { kind: 'attack', attackerId: a.id });
    const heroTarget = targets.find((t) => t.type === 'hero');
    if (heroTarget) {
      const remAttacks = a.isHero
        ? (ai.weapon && hasKw(ai.weapon, 'cift_darbe') ? 2 : 1) - ai.heroAttacksUsed
        : (hasKw(a.entity, 'cift_darbe') ? 2 : 1) - a.entity.attacksUsed;
      faceDamage += a.attack * Math.max(1, remAttacks);
      if (!faceAttacker) {
        faceAttacker = { attacker: a, target: heroTarget, score: 200 };
      }
    }
  }
  if (faceDamage >= enemyHp && faceAttacker) {
    return faceAttacker;
  }

  let best = null;

  for (const a of attackers) {
    const { targets } = getValidTargets(state, 'ai', { kind: 'attack', attackerId: a.id });
    for (const target of targets) {
      let score = 0;

      if (target.type === 'hero') {
        score = a.attack * 1.9 + (enemyHp <= 12 ? 4 : 0);
        if (a.isHero && ai.weapon && ai.weapon.durability === 1 && ai.health > 12) {
          score += 1;
        }
      } else {
        const def = enemy.board.find((m) => m.instanceId === target.id);
        if (!def) continue;

        if (a.isHero) {
          const weaponPoison = ai.weapon && hasKw(ai.weapon, 'zehir');
          const kills = !def.divineShield && (def.health <= a.attack || weaponPoison);
          const selfDmg = def.attack;
          if (ai.health + ai.armor <= selfDmg) {
            score = -50;
          } else if (kills) {
            score = minionThreatValue(def) * 1.4 - selfDmg * 1.1;
          } else if (def.divineShield && a.attack <= 2 && selfDmg <= 3) {
            score = 5 - selfDmg;
          } else {
            score = -2;
          }
        } else {
          const m = a.entity;
          const mPoison = hasKw(m, 'zehir');
          const defPoison = hasKw(def, 'zehir');
          const killsDef = !def.divineShield && (def.health <= m.attack || mPoison);
          const mDies = !m.divineShield && (m.health <= def.attack || (defPoison && def.attack > 0));
          const defVal = minionThreatValue(def);
          const myVal = minionThreatValue(m);

          if (def.divineShield) {
            score = m.attack <= 2 ? 9 - m.attack : 2 - (mDies ? myVal : 0);
          } else if (killsDef && !mDies) {
            score = defVal * 1.8 + 6 - (m.attack - def.health) * 0.2;
          } else if (killsDef && mDies) {
            if (defVal >= myVal * 0.85 || hasKw(def, 'siper') || hasKw(def, 'zehir')) {
              score = (defVal - myVal) * 1.3 + 4.5;
            } else {
              score = -1;
            }
          } else if (!killsDef && !mDies) {
            score = hasKw(def, 'siper') ? 3 + m.attack * 0.6 : 0.5;
          } else {
            score = hasKw(def, 'siper') ? 0.2 : -10;
          }
        }
      }

      if (!best || score > best.score) {
        best = { attacker: a, target, score };
      }
    }
  }

  return best && best.score > 0 ? best : null;
}

function chooseHeroPower(state) {
  if (!canUseHeroPower(state, 'ai')) return null;
  const ai = state.players.ai;
  const enemy = state.players.player;
  const hp = VILLAGES[ai.village]?.heroPower;
  if (!hp) return null;

  if (hp.id === 'hp_kiri' && ai.weapon && ai.weapon.attack >= 2) {
    return null;
  }

  const { requiresTarget, targets } = getValidTargets(state, 'ai', { kind: 'heroPower' });
  if (!requiresTarget) {
    return { hp, target: null };
  }

  let bestTarget = null;
  let bestScore = -999;
  for (const t of targets) {
    if (t.side === 'ai') continue;
    let score = 0;
    if (t.type === 'hero') {
      score = getEffectiveHeroHp(enemy) <= 1 ? 200 : 3;
    } else {
      const m = enemy.board.find((x) => x.instanceId === t.id);
      if (!m) continue;
      if (m.divineShield) score = 9;
      else if (m.health === 1) score = minionThreatValue(m) * 2 + 5;
      else score = 2;
    }
    if (score > bestScore) {
      bestScore = score;
      bestTarget = t;
    }
  }
  return bestTarget ? { hp, target: bestTarget } : null;
}

function buildAttackPlan(state, attackChoice, lethal = false) {
  const ai = state.players.ai;
  const village = VILLAGES[ai.village];
  const isHero = attackChoice.attacker.isHero;
  const attackerName = isHero
    ? `${village.shortName} kahramanı`
    : attackChoice.attacker.entity.name;
  const attackerArt = isHero
    ? (ai.weapon ? ai.weapon.art : village.portrait)
    : attackChoice.attacker.entity.art;
  const attackerCardId = isHero
    ? (ai.weapon ? ai.weapon.cardId : null)
    : attackChoice.attacker.entity.cardId;

  return {
    done: false,
    kind: 'attack',
    attackerId: attackChoice.attacker.id,
    attackerIsHero: isHero,
    attackerCardId,
    attackerName,
    attackerArt,
    target: attackChoice.target,
    label: lethal ? 'Rakip ölümcül saldırı gerçekleştirdi!' : `${attackerName} saldırdı.`
  };
}

export function planAiTurnStep(state) {
  if (!state || state.winner || state.activeSide !== 'ai') {
    return { done: true, actionText: '' };
  }

  // 1. Immediate lethal attack
  const attackPlan = chooseBestAttack(state);
  if (attackPlan && attackPlan.score >= 150) {
    return buildAttackPlan(state, attackPlan, true);
  }

  // 2. Best worthwhile card play
  const cardPlan = chooseBestCardPlay(state);
  if (cardPlan) {
    return {
      done: false,
      kind: 'play_card',
      handInstanceId: cardPlan.handItem.instanceId,
      cardId: cardPlan.card.id,
      card: cardPlan.card,
      target: cardPlan.target,
      label: `Rakip ${cardPlan.card.name} oynadı.`
    };
  }

  // 3. Best combat attack
  if (attackPlan) {
    return buildAttackPlan(state, attackPlan, false);
  }

  // 4. Hero Power if beneficial
  const hpPlan = chooseHeroPower(state);
  if (hpPlan) {
    const villageId = state.players.ai.village;
    return {
      done: false,
      kind: 'hero_power',
      villageId,
      heroPower: hpPlan.hp,
      target: hpPlan.target,
      label: `Rakip ${hpPlan.hp.name} kullandı.`
    };
  }

  // 5. End AI turn cleanly (non-mutating plan)
  return {
    done: true,
    kind: 'end_turn',
    actionText: 'Rakip turunu bitirdi.'
  };
}

export function executeAiAction(state, plan) {
  if (!state || state.winner || state.activeSide !== 'ai') {
    return { ok: false, done: true, actionText: '' };
  }

  if (!plan || plan.done || plan.kind === 'end_turn') {
    endTurn(state);
    return {
      ok: true,
      done: true,
      actionText: plan?.actionText || 'Rakip turunu bitirdi.'
    };
  }

  if (plan.kind === 'play_card') {
    const res = playCard(state, 'ai', plan.handInstanceId, plan.target);
    if (res.ok) {
      return {
        ok: true,
        done: Boolean(state.winner),
        actionText: plan.label || `Rakip ${plan.card?.name ?? 'kart'} oynadı.`
      };
    }
  } else if (plan.kind === 'attack') {
    const res = attack(state, 'ai', plan.attackerId, plan.target);
    if (res.ok) {
      return {
        ok: true,
        done: Boolean(state.winner),
        actionText: plan.label || `${plan.attackerName} saldırdı.`
      };
    }
  } else if (plan.kind === 'hero_power') {
    const res = useHeroPower(state, 'ai', plan.target);
    if (res.ok) {
      return {
        ok: true,
        done: Boolean(state.winner),
        actionText: plan.label || `Rakip ${plan.heroPower?.name ?? 'köy tekniği'} kullandı.`
      };
    }
  }

  // Safe fallback to guarantee zero infinite loops
  endTurn(state);
  return {
    ok: false,
    done: true,
    actionText: 'Rakip turunu bitirdi.'
  };
}

export function runAiTurnStep(state) {
  if (!state || state.winner || state.activeSide !== 'ai') {
    return { done: true, actionText: '' };
  }
  const plan = planAiTurnStep(state);
  const res = executeAiAction(state, plan);
  return {
    done: res.done,
    actionText: res.actionText
  };
}
