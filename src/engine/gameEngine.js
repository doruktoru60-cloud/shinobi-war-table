import { CARD_MAP, getCard } from '../data/cards.js';
import { VILLAGES } from '../data/villages.js';
import { STARTER_DECKS } from '../data/starterDecks.js';
import { EFFECTS, DEATHRATTLES, HERO_POWERS } from './effects.js';

const MAX_BOARD = 7;
const MAX_HAND = 10;
const MAX_CHAKRA = 10;
const MAX_DEATH_PASSES = 12;
const MAX_HISTORY = 45;

function getEnemySide(side) {
  return side === 'player' ? 'ai' : 'player';
}

function nextId(state, prefix) {
  state._uid += 1;
  return `${prefix}_${state._uid}`;
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function hasKeyword(entity, kw) {
  return Array.isArray(entity?.keywords) && entity.keywords.includes(kw);
}

function isHeroAttackerId(side, attackerId) {
  return attackerId === 'hero' || attackerId === `${side}_hero`;
}

function addLog(state, side, text) {
  state._logSeq += 1;
  state.log.push({
    id: state._logSeq,
    turn: state.turn,
    side,
    text
  });
  if (state.log.length > 120) {
    state.log.splice(0, state.log.length - 120);
  }
}

function pushEvent(state, evt) {
  state.events.push({
    ...evt,
    type: evt.type,
    side: evt.side,
    targetType: evt.targetType ?? 'hero',
    targetId: evt.targetId ?? 'hero',
    amount: evt.amount ?? 0,
    label: evt.label ?? ''
  });
}

function getHeroMeta(state, side) {
  const p = state.players[side];
  const v = VILLAGES[p.village];
  return {
    side,
    entityType: 'hero',
    instanceId: 'hero',
    cardId: null,
    name: `${v.shortName} ${v.leaderTitle}`,
    art: v.portrait,
    village: p.village,
    subFaction: null
  };
}

function getMinionMeta(side, minion) {
  return {
    side,
    entityType: 'minion',
    instanceId: minion.instanceId,
    cardId: minion.cardId,
    name: minion.name,
    art: minion.art,
    village: minion.village,
    subFaction: minion.subFaction ?? null
  };
}

function makeSourceMeta(state, side, source, cause = 'effect') {
  const player = state.players[side];
  const v = VILLAGES[player.village];

  if (!source) {
    return {
      side,
      cardId: null,
      name: `${v.shortName} ${v.leaderTitle}`,
      art: v.portrait,
      village: player.village,
      subFaction: null,
      cause
    };
  }

  // Minion instance
  if (source.instanceId && source.cardId) {
    return {
      side,
      cardId: source.cardId,
      name: source.name,
      art: source.art,
      village: source.village,
      subFaction: source.subFaction ?? null,
      cause
    };
  }

  // Hero power object
  if (source.id && source.id.startsWith('hp_')) {
    return {
      side,
      cardId: source.id,
      name: source.name,
      art: v.portrait,
      village: player.village,
      subFaction: null,
      cause: 'hero_power'
    };
  }

  // Weapon state or Card definition
  return {
    side,
    cardId: source.cardId ?? source.id ?? null,
    name: source.name ?? `${v.shortName} ${v.leaderTitle}`,
    art: source.art ?? v.portrait,
    village: source.village ?? player.village,
    subFaction: source.subFaction ?? null,
    cause
  };
}

function beginHistoryEntry(state, { side, kind, actor, summary }) {
  state._historySeq += 1;
  const entry = {
    id: state._historySeq,
    turn: state.turn,
    side,
    kind,
    actor: {
      entityType: actor.entityType,
      instanceId: actor.instanceId ?? null,
      cardId: actor.cardId ?? null,
      name: actor.name,
      art: actor.art,
      village: actor.village ?? 'neutral',
      subFaction: actor.subFaction ?? null,
      rarity: actor.rarity ?? null,
      cost: actor.cost ?? 0,
      attack: actor.attack ?? 0,
      health: actor.health ?? 0
    },
    summary: summary || actor.name,
    effects: [],
    summoned: [],
    kills: []
  };
  state._activeHistory = entry;
  return entry;
}

function commitHistoryEntry(state) {
  const entry = state._activeHistory;
  state._activeHistory = null;
  if (!entry) return;
  state.history.push(entry);
  if (state.history.length > MAX_HISTORY) {
    state.history.splice(0, state.history.length - MAX_HISTORY);
  }
}

function getOrCreateHistoryEffect(state, targetSide, entityType, instanceId, entityObj) {
  const hist = state._activeHistory;
  if (!hist) return null;
  let row = hist.effects.find(
    (e) => e.side === targetSide && e.entityType === entityType && e.instanceId === instanceId
  );
  if (row) return row;

  const meta =
    entityType === 'hero'
      ? getHeroMeta(state, targetSide)
      : getMinionMeta(targetSide, entityObj);

  row = {
    side: meta.side,
    entityType: meta.entityType,
    instanceId: meta.instanceId,
    cardId: meta.cardId,
    name: meta.name,
    art: meta.art,
    village: meta.village,
    subFaction: meta.subFaction,
    damageTaken: 0,
    healed: 0,
    armorGained: 0,
    buffText: '',
    frozen: false,
    silenced: false,
    bounced: false,
    killed: false,
    counterDamage: 0,
    attackerKilled: false
  };
  hist.effects.push(row);
  return row;
}

function recordHistorySummon(state, targetSide, minion) {
  const hist = state._activeHistory;
  if (!hist || !minion) return;
  if (hist.actor.instanceId && hist.actor.instanceId === minion.instanceId) return;
  hist.summoned.push({
    side: targetSide,
    instanceId: minion.instanceId,
    cardId: minion.cardId,
    name: minion.name,
    art: minion.art,
    village: minion.village,
    subFaction: minion.subFaction ?? null,
    attack: minion.attack,
    health: minion.health
  });
}

function recordHistoryKill(state, killerMeta, victimSide, victimEntityType, victimInstanceId, victimObj) {
  const hist = state._activeHistory;
  const victimMeta =
    victimEntityType === 'hero'
      ? getHeroMeta(state, victimSide)
      : getMinionMeta(victimSide, victimObj);

  const fallbackKillerSide = getEnemySide(victimSide);
  const k = killerMeta || makeSourceMeta(state, fallbackKillerSide, null, 'effect');

  const killRecord = {
    killerSide: k.side,
    killerCardId: k.cardId ?? null,
    killerName: k.name,
    killerArt: k.art,
    killerVillage: k.village ?? 'neutral',
    killerSubFaction: k.subFaction ?? null,
    victimSide: victimMeta.side,
    victimInstanceId: victimMeta.instanceId,
    victimCardId: victimMeta.cardId ?? null,
    victimName: victimMeta.name,
    victimArt: victimMeta.art,
    victimVillage: victimMeta.village,
    victimSubFaction: victimMeta.subFaction ?? null,
    cause: k.cause || 'effect'
  };

  if (hist) {
    const already = hist.kills.some(
      (x) =>
        x.victimSide === killRecord.victimSide &&
        x.victimInstanceId === killRecord.victimInstanceId
    );
    if (!already) {
      hist.kills.push(killRecord);
    }

    // Mark killed / attackerKilled on matching effect rows
    const isAttackSelfDeath =
      hist.kind === 'attack' &&
      victimSide === hist.side &&
      ((victimEntityType === 'minion' && victimInstanceId === hist.actor.instanceId) ||
        (victimEntityType === 'hero' && hist.actor.entityType === 'hero'));

    if (isAttackSelfDeath && hist.effects.length > 0) {
      hist.effects[0].attackerKilled = true;
    } else {
      const row = getOrCreateHistoryEffect(
        state,
        victimSide,
        victimEntityType,
        victimInstanceId,
        victimObj
      );
      if (row) {
        row.killed = true;
      }
    }
  }

  return killRecord;
}

function checkWinner(state) {
  if (state.winner) return state.winner;
  const pDead = state.players.player.health <= 0;
  const aDead = state.players.ai.health <= 0;
  if (!pDead && !aDead) return null;

  if (pDead) {
    const heroKill = recordHistoryKill(
      state,
      state.players.player.lastDamageSource,
      'player',
      'hero',
      'hero',
      state.players.player
    );
    pushEvent(state, {
      type: 'death',
      side: 'player',
      targetType: 'hero',
      targetId: 'hero',
      label: 'Yenildi',
      killerSide: heroKill.killerSide,
      killerCardId: heroKill.killerCardId,
      killerName: heroKill.killerName,
      killerArt: heroKill.killerArt,
      victimSide: 'player',
      victimInstanceId: 'hero',
      victimCardId: null,
      victimName: heroKill.victimName,
      victimArt: heroKill.victimArt
    });
  }
  if (aDead) {
    const heroKill = recordHistoryKill(
      state,
      state.players.ai.lastDamageSource,
      'ai',
      'hero',
      'hero',
      state.players.ai
    );
    pushEvent(state, {
      type: 'death',
      side: 'ai',
      targetType: 'hero',
      targetId: 'hero',
      label: 'Yenildi',
      killerSide: heroKill.killerSide,
      killerCardId: heroKill.killerCardId,
      killerName: heroKill.killerName,
      killerArt: heroKill.killerArt,
      victimSide: 'ai',
      victimInstanceId: 'hero',
      victimCardId: null,
      victimName: heroKill.victimName,
      victimArt: heroKill.victimArt
    });
  }

  if (pDead && aDead) {
    state.winner = getEnemySide(state.activeSide);
  } else if (aDead) {
    state.winner = 'player';
  } else {
    state.winner = 'ai';
  }

  const winnerName = state.winner === 'player' ? 'Oyuncu' : 'Rakip';
  addLog(state, state.winner, `Savaş sona erdi! ${winnerName} zafer kazandı!`);
  pushEvent(state, {
    type: 'game_over',
    side: state.winner,
    targetType: 'hero',
    targetId: 'hero',
    label: 'Zafer!'
  });
  return state.winner;
}

function createMinionInstance(state, card) {
  const keywords = [...(card.keywords || [])];
  const isCharge = keywords.includes('shunshin');
  return {
    instanceId: nextId(state, 'm'),
    cardId: card.id,
    name: card.name,
    art: card.art,
    village: card.village,
    subFaction: card.subFaction ?? null,
    rarity: card.rarity,
    era: card.era,
    attack: card.attack,
    baseAttack: card.attack,
    health: card.health,
    maxHealth: card.health,
    keywords,
    spellDamage: card.spellDamage || 0,
    divineShield: keywords.includes('cakra_kalkani'),
    stealth: keywords.includes('sis_ortusu'),
    frozen: false,
    attacksUsed: 0,
    summoningSickness: !isCharge,
    deathrattleId: card.deathrattleId || null,
    text: card.text || '',
    lastDamageSource: null
  };
}

function createHandItem(state, cardId) {
  const card = getCard(cardId);
  return {
    instanceId: nextId(state, 'h'),
    cardId,
    cost: card ? card.cost : 0
  };
}

function createPlayerState(side, villageId, deckIds) {
  const validVillage = VILLAGES[villageId] ? villageId : 'konoha';
  const fallback = STARTER_DECKS[validVillage].cards;
  const sourceDeck = Array.isArray(deckIds) && deckIds.length > 0 ? deckIds : fallback;

  return {
    side,
    village: validVillage,
    maxHealth: 30,
    health: 30,
    armor: 0,
    chakra: 0,
    maxChakra: 0,
    heroPowerUsed: false,
    heroAttackThisTurn: 0,
    heroAttacksUsed: 0,
    heroFrozen: false,
    weapon: null,
    deck: shuffle(sourceDeck),
    hand: [],
    board: [],
    fatigue: 0,
    lastDamageSource: null
  };
}

export function getSpellDamage(state, side) {
  const player = state.players[side];
  if (!player) return 0;
  let total = 0;
  for (const m of player.board) {
    if (m.health > 0 && m.spellDamage > 0) {
      total += m.spellDamage;
    }
  }
  return total;
}

function getHeroAttackPower(player) {
  const weaponAtk = player.weapon ? player.weapon.attack : 0;
  return weaponAtk + (player.heroAttackThisTurn || 0);
}

function getHeroMaxAttacks(player) {
  if (player.weapon && hasKeyword(player.weapon, 'cift_darbe')) {
    return 2;
  }
  return 1;
}

function getMinionMaxAttacks(minion) {
  return hasKeyword(minion, 'cift_darbe') ? 2 : 1;
}

function buildContext(state, side, source, target, spellBonus = 0, defaultCause = 'effect') {
  const enemySide = getEnemySide(side);
  const player = state.players[side];
  const enemy = state.players[enemySide];
  const defaultSourceMeta = makeSourceMeta(state, side, source, defaultCause);

  const ctx = {
    state,
    side,
    enemySide,
    player,
    enemy,
    source,
    target,
    spellBonus,
    addLog(logSide, text) {
      addLog(state, logSide, text);
    },
    pushEvent(evt) {
      pushEvent(state, evt);
    },
    pickRandom(arr) {
      if (!arr || arr.length === 0) return null;
      return arr[Math.floor(Math.random() * arr.length)];
    },
    resolveTargetMinion(targetRef) {
      if (!targetRef || targetRef.type !== 'minion') return null;
      const owner = state.players[targetRef.side];
      if (!owner) return null;
      const minion = owner.board.find((m) => m.instanceId === targetRef.id);
      if (!minion) return null;
      return { ownerSide: targetRef.side, minion };
    },
    gainTempChakra(targetSide, amount) {
      const p = state.players[targetSide];
      p.chakra = Math.min(MAX_CHAKRA, p.chakra + amount);
      addLog(state, targetSide, `+${amount} geçici Çakra kazanıldı.`);
      pushEvent(state, {
        type: 'chakra',
        side: targetSide,
        targetType: 'hero',
        targetId: 'hero',
        amount,
        label: `+${amount} Çakra`
      });
      const row = getOrCreateHistoryEffect(state, targetSide, 'hero', 'hero', p);
      if (row) {
        row.buffText = row.buffText ? `${row.buffText}, +${amount} Çakra` : `+${amount} Çakra`;
      }
    },
    gainArmor(targetSide, amount) {
      if (amount <= 0) return;
      const p = state.players[targetSide];
      p.armor += amount;
      addLog(state, targetSide, `${VILLAGES[p.village].shortName} kahramanı +${amount} Zırh kazandı.`);
      pushEvent(state, {
        type: 'armor',
        side: targetSide,
        targetType: 'hero',
        targetId: 'hero',
        amount,
        label: `+${amount} Zırh`
      });
      const row = getOrCreateHistoryEffect(state, targetSide, 'hero', 'hero', p);
      if (row) {
        row.armorGained += amount;
      }
    },
    healTarget(targetRef, amount) {
      if (!targetRef || amount <= 0) return 0;
      const owner = state.players[targetRef.side];
      if (!owner) return 0;
      if (targetRef.type === 'hero') {
        const before = owner.health;
        owner.health = Math.min(owner.maxHealth, owner.health + amount);
        const healed = owner.health - before;
        if (healed > 0) {
          addLog(state, targetRef.side, `${VILLAGES[owner.village].shortName} kahramanı +${healed} Can iyileşti.`);
          pushEvent(state, {
            type: 'heal',
            side: targetRef.side,
            targetType: 'hero',
            targetId: 'hero',
            amount: healed,
            label: `+${healed}`
          });
          const row = getOrCreateHistoryEffect(state, targetRef.side, 'hero', 'hero', owner);
          if (row) {
            row.healed += healed;
          }
        }
        return healed;
      }
      const m = owner.board.find((x) => x.instanceId === targetRef.id);
      if (!m || m.health <= 0) return 0;
      const before = m.health;
      m.health = Math.min(m.maxHealth, m.health + amount);
      const healed = m.health - before;
      if (healed > 0) {
        addLog(state, targetRef.side, `${m.name} +${healed} Can iyileşti.`);
        pushEvent(state, {
          type: 'heal',
          side: targetRef.side,
          targetType: 'minion',
          targetId: m.instanceId,
          amount: healed,
          label: `+${healed}`
        });
        const row = getOrCreateHistoryEffect(state, targetRef.side, 'minion', m.instanceId, m);
        if (row) {
          row.healed += healed;
        }
      }
      return healed;
    },
    dealDamage(targetRef, amount, opts = {}) {
      if (!targetRef || amount <= 0) return { dealt: 0, killed: false };
      const owner = state.players[targetRef.side];
      if (!owner) return { dealt: 0, killed: false };
      const srcSide = opts.sourceSide ?? side;
      const srcMeta = opts.sourceMeta ?? (opts.isSpell ? { ...defaultSourceMeta, cause: 'spell' } : defaultSourceMeta);

      if (targetRef.type === 'hero') {
        let remaining = amount;
        if (owner.armor > 0) {
          const absorbed = Math.min(owner.armor, remaining);
          owner.armor -= absorbed;
          remaining -= absorbed;
        }
        if (remaining > 0) {
          owner.health -= remaining;
        }
        owner.lastDamageSource = srcMeta;
        state.stats[srcSide].damageDealt += amount;
        addLog(
          state,
          srcSide,
          `${VILLAGES[owner.village].shortName} kahramanı ${amount} hasar aldı.${opts.label ? ` (${opts.label})` : ''}`
        );
        pushEvent(state, {
          type: 'damage',
          side: targetRef.side,
          targetType: 'hero',
          targetId: 'hero',
          amount,
          label: opts.label || `-${amount}`
        });
        if (!opts.skipHistoryEffect) {
          const row = getOrCreateHistoryEffect(state, targetRef.side, 'hero', 'hero', owner);
          if (row) {
            row.damageTaken += amount;
          }
        }
        if (opts.lifesteal && amount > 0) {
          ctx.healTarget({ side: srcSide, type: 'hero', id: 'hero' }, amount);
        }
        if (!opts.deferWinnerCheck) {
          checkWinner(state);
        }
        return { dealt: amount, killed: owner.health <= 0 };
      }

      const m = owner.board.find((x) => x.instanceId === targetRef.id);
      if (!m || m.health <= 0) return { dealt: 0, killed: false };

      if (m.divineShield) {
        m.divineShield = false;
        m.keywords = m.keywords.filter((k) => k !== 'cakra_kalkani');
        addLog(state, targetRef.side, `${m.name} Çakra Kalkanı ile hasarı engelledi!`);
        pushEvent(state, {
          type: 'shield_break',
          side: targetRef.side,
          targetType: 'minion',
          targetId: m.instanceId,
          amount: 0,
          label: 'Kalkan Kırıldı'
        });
        if (!opts.skipHistoryEffect) {
          const row = getOrCreateHistoryEffect(state, targetRef.side, 'minion', m.instanceId, m);
          if (row && !row.buffText.includes('Kalkan Kırıldı')) {
            row.buffText = row.buffText ? `${row.buffText}, Kalkan Kırıldı` : 'Kalkan Kırıldı';
          }
        }
        return { dealt: 0, killed: false };
      }

      m.health -= amount;
      m.lastDamageSource = srcMeta;
      state.stats[srcSide].damageDealt += amount;
      pushEvent(state, {
        type: 'damage',
        side: targetRef.side,
        targetType: 'minion',
        targetId: m.instanceId,
        amount,
        label: `-${amount}`
      });

      if (!opts.skipHistoryEffect) {
        const row = getOrCreateHistoryEffect(state, targetRef.side, 'minion', m.instanceId, m);
        if (row) {
          row.damageTaken += amount;
        }
      }

      if (opts.poisonous && m.health > 0) {
        m.health = 0;
        m.lastDamageSource = { ...srcMeta, cause: 'poison' };
        addLog(state, srcSide, `Zehir etkisi ${m.name} birimini anında yok etti!`);
        pushEvent(state, {
          type: 'poison',
          side: targetRef.side,
          targetType: 'minion',
          targetId: m.instanceId,
          amount: 0,
          label: 'Zehir!'
        });
      }

      if (opts.lifesteal && amount > 0) {
        ctx.healTarget({ side: srcSide, type: 'hero', id: 'hero' }, amount);
      }

      return { dealt: amount, killed: m.health <= 0 };
    },
    freezeTarget(targetRef) {
      if (!targetRef) return;
      const owner = state.players[targetRef.side];
      if (!owner) return;
      if (targetRef.type === 'hero') {
        owner.heroFrozen = true;
        addLog(state, targetRef.side, `${VILLAGES[owner.village].shortName} kahramanı Genjutsu etkisine girdi!`);
        pushEvent(state, {
          type: 'freeze',
          side: targetRef.side,
          targetType: 'hero',
          targetId: 'hero',
          label: 'Genjutsu'
        });
        const row = getOrCreateHistoryEffect(state, targetRef.side, 'hero', 'hero', owner);
        if (row) row.frozen = true;
        return;
      }
      const m = owner.board.find((x) => x.instanceId === targetRef.id);
      if (!m || m.health <= 0) return;
      m.frozen = true;
      addLog(state, targetRef.side, `${m.name} Genjutsu ile kilitlendi!`);
      pushEvent(state, {
        type: 'freeze',
        side: targetRef.side,
        targetType: 'minion',
        targetId: m.instanceId,
        label: 'Genjutsu'
      });
      const row = getOrCreateHistoryEffect(state, targetRef.side, 'minion', m.instanceId, m);
      if (row) row.frozen = true;
    },
    silenceMinion(minion) {
      if (!minion) return;
      const ownerSide = state.players.player.board.some((x) => x.instanceId === minion.instanceId)
        ? 'player'
        : 'ai';
      const baseCard = getCard(minion.cardId);
      minion.keywords = [];
      minion.spellDamage = 0;
      minion.divineShield = false;
      minion.stealth = false;
      minion.frozen = false;
      minion.deathrattleId = null;
      minion.text = 'Susturuldu.';
      if (baseCard) {
        minion.attack = baseCard.attack;
        minion.baseAttack = baseCard.attack;
        minion.maxHealth = baseCard.health;
        if (minion.health > minion.maxHealth) {
          minion.health = minion.maxHealth;
        }
      }
      addLog(state, side, `${minion.name} susturuldu; tüm etkileri kaldırıldı.`);
      pushEvent(state, {
        type: 'silence',
        side: ownerSide,
        targetType: 'minion',
        targetId: minion.instanceId,
        label: 'Susturuldu'
      });
      const row = getOrCreateHistoryEffect(state, ownerSide, 'minion', minion.instanceId, minion);
      if (row) row.silenced = true;
    },
    buffMinion(minion, atkDelta, hpDelta, extraKeywords = []) {
      if (!minion || minion.health <= 0) return;
      const ownerSide = state.players.player.board.some((x) => x.instanceId === minion.instanceId)
        ? 'player'
        : 'ai';
      minion.attack = Math.max(0, minion.attack + atkDelta);
      minion.maxHealth = Math.max(1, minion.maxHealth + hpDelta);
      minion.health = Math.max(1, minion.health + hpDelta);
      for (const kw of extraKeywords) {
        if (!minion.keywords.includes(kw)) {
          minion.keywords.push(kw);
        }
        if (kw === 'cakra_kalkani') minion.divineShield = true;
        if (kw === 'sis_ortusu') minion.stealth = true;
        if (kw === 'shunshin') minion.summoningSickness = false;
      }
      const label = `${atkDelta >= 0 ? '+' : ''}${atkDelta}/${hpDelta >= 0 ? '+' : ''}${hpDelta}`;
      addLog(state, ownerSide, `${minion.name} güçlendi (${label}).`);
      pushEvent(state, {
        type: 'buff',
        side: ownerSide,
        targetType: 'minion',
        targetId: minion.instanceId,
        amount: atkDelta + hpDelta,
        label
      });
      const row = getOrCreateHistoryEffect(state, ownerSide, 'minion', minion.instanceId, minion);
      if (row) {
        row.buffText = row.buffText ? `${row.buffText}, ${label}` : label;
      }
    },
    destroyMinion(targetSide, minionId) {
      const owner = state.players[targetSide];
      if (!owner) return;
      const m = owner.board.find((x) => x.instanceId === minionId);
      if (!m || m.health <= 0) return;
      m.divineShield = false;
      m.health = 0;
      m.lastDamageSource = { ...defaultSourceMeta, cause: 'destroy' };
      addLog(state, side, `${m.name} anında yok edildi!`);
      const row = getOrCreateHistoryEffect(state, targetSide, 'minion', m.instanceId, m);
      if (row) row.killed = true;
    },
    bounceMinion(targetSide, minionId) {
      const owner = state.players[targetSide];
      if (!owner) return;
      const idx = owner.board.findIndex((x) => x.instanceId === minionId);
      if (idx < 0) return;
      const [m] = owner.board.splice(idx, 1);
      const row = getOrCreateHistoryEffect(state, targetSide, 'minion', m.instanceId, m);
      if (owner.hand.length < MAX_HAND) {
        owner.hand.push(createHandItem(state, m.cardId));
        addLog(state, targetSide, `${m.name} sahibinin eline geri döndü.`);
        pushEvent(state, {
          type: 'bounce',
          side: targetSide,
          targetType: 'minion',
          targetId: m.instanceId,
          label: 'Ele Döndü'
        });
        if (row) row.bounced = true;
      } else {
        addLog(state, targetSide, `El dolu! ${m.name} geri dönerken yok oldu.`);
        m.lastDamageSource = { ...defaultSourceMeta, cause: 'bounce_burn' };
        const kill = recordHistoryKill(state, m.lastDamageSource, targetSide, 'minion', m.instanceId, m);
        pushEvent(state, {
          type: 'death',
          side: targetSide,
          targetType: 'minion',
          targetId: m.instanceId,
          label: 'El Dolu!',
          killerSide: kill.killerSide,
          killerCardId: kill.killerCardId,
          killerName: kill.killerName,
          killerArt: kill.killerArt,
          victimSide: kill.victimSide,
          victimInstanceId: kill.victimInstanceId,
          victimCardId: kill.victimCardId,
          victimName: kill.victimName,
          victimArt: kill.victimArt
        });
      }
    },
    summonToken(targetSide, tokenId, count = 1) {
      const owner = state.players[targetSide];
      const card = CARD_MAP[tokenId];
      if (!owner || !card) return [];
      const summoned = [];
      for (let i = 0; i < count; i += 1) {
        if (owner.board.length >= MAX_BOARD) break;
        const m = createMinionInstance(state, card);
        owner.board.push(m);
        summoned.push(m);
        recordHistorySummon(state, targetSide, m);
        addLog(state, targetSide, `${m.name} (${m.attack}/${m.health}) sahaya çağrıldı.`);
        pushEvent(state, {
          type: 'summon',
          side: targetSide,
          targetType: 'minion',
          targetId: m.instanceId,
          cardId: m.cardId,
          label: m.name
        });
      }
      return summoned;
    },
    equipWeapon(targetSide, cardId) {
      const owner = state.players[targetSide];
      const card = CARD_MAP[cardId];
      if (!owner || !card) return;
      owner.weapon = {
        cardId: card.id,
        name: card.name,
        attack: card.attack,
        durability: card.durability,
        art: card.art,
        keywords: [...(card.keywords || [])]
      };
      addLog(state, targetSide, `${card.name} (${card.attack}/${card.durability}) kuşanıldı.`);
      pushEvent(state, {
        type: 'weapon',
        side: targetSide,
        targetType: 'hero',
        targetId: 'hero',
        cardId: card.id,
        amount: card.attack,
        label: card.name
      });
    },
    addCardToHand(targetSide, cardId, note = '') {
      const owner = state.players[targetSide];
      const card = CARD_MAP[cardId];
      if (!owner || !card) return;
      if (owner.hand.length >= MAX_HAND) {
        addLog(state, targetSide, `El dolu! ${card.name} yakıldı.`);
        return;
      }
      owner.hand.push(createHandItem(state, cardId));
      addLog(state, targetSide, `${card.name} ele eklendi.${note ? ` (${note})` : ''}`);
      pushEvent(state, {
        type: 'draw',
        side: targetSide,
        targetType: 'hero',
        targetId: 'hero',
        amount: 1,
        label: note || '+1 Kart'
      });
    },
    drawCards(targetSide, count = 1) {
      drawCardsInternal(state, targetSide, count);
    }
  };

  return ctx;
}

function drawCardsInternal(state, side, count = 1, silent = false) {
  const player = state.players[side];
  for (let i = 0; i < count; i += 1) {
    if (state.winner) break;
    if (player.deck.length === 0) {
      player.fatigue += 1;
      const dmg = player.fatigue;
      let rem = dmg;
      if (player.armor > 0) {
        const absorbed = Math.min(player.armor, rem);
        player.armor -= absorbed;
        rem -= absorbed;
      }
      player.health -= rem;
      player.lastDamageSource = {
        side,
        cardId: null,
        name: 'Deste Yorgunluğu',
        art: 'assets/art/card-back.jpg',
        village: 'neutral',
        subFaction: null,
        cause: 'fatigue'
      };
      addLog(state, side, `Deste tükendi! Yorgunluk ${dmg} hasar verdi.`);
      pushEvent(state, {
        type: 'fatigue',
        side,
        targetType: 'hero',
        targetId: 'hero',
        amount: dmg,
        label: `Yorgunluk -${dmg}`
      });
      const row = getOrCreateHistoryEffect(state, side, 'hero', 'hero', player);
      if (row) row.damageTaken += dmg;
      checkWinner(state);
      continue;
    }

    const cardId = player.deck.pop();
    const card = getCard(cardId);
    if (player.hand.length >= MAX_HAND) {
      addLog(state, side, `El dolu! ${card ? card.name : cardId} yandı.`);
      continue;
    }
    player.hand.push(createHandItem(state, cardId));
    if (!silent) {
      pushEvent(state, {
        type: 'draw',
        side,
        targetType: 'hero',
        targetId: 'hero',
        amount: 1,
        label: '+1 Kart'
      });
    }
  }
}

function resolveDeaths(state) {
  let passes = 0;
  while (passes < MAX_DEATH_PASSES) {
    passes += 1;
    const deadEntries = [];

    for (const side of ['player', 'ai']) {
      const board = state.players[side].board;
      const survivors = [];
      for (const m of board) {
        if (m.health <= 0) {
          deadEntries.push({ side, minion: m });
        } else {
          survivors.push(m);
        }
      }
      state.players[side].board = survivors;
    }

    if (deadEntries.length === 0) break;

    for (const { side, minion } of deadEntries) {
      const killerSide = getEnemySide(side);
      state.stats[killerSide].minionsDestroyed += 1;
      const kill = recordHistoryKill(
        state,
        minion.lastDamageSource,
        side,
        'minion',
        minion.instanceId,
        minion
      );

      addLog(state, side, `${minion.name} savaş alanından çekildi.`);
      pushEvent(state, {
        type: 'death',
        side,
        targetType: 'minion',
        targetId: minion.instanceId,
        label: 'Yenildi',
        killerSide: kill.killerSide,
        killerCardId: kill.killerCardId,
        killerName: kill.killerName,
        killerArt: kill.killerArt,
        victimSide: kill.victimSide,
        victimInstanceId: kill.victimInstanceId,
        victimCardId: kill.victimCardId,
        victimName: kill.victimName,
        victimArt: kill.victimArt
      });

      if (minion.deathrattleId && DEATHRATTLES[minion.deathrattleId]) {
        addLog(state, side, `${minion.name} Son Mühür etkisini tetikledi!`);
        const ctx = buildContext(state, side, minion, null, 0, 'deathrattle');
        DEATHRATTLES[minion.deathrattleId](ctx);
      }
    }

    if (checkWinner(state)) break;
  }
  checkWinner(state);
}

function collectTargetsByType(state, side, targetType) {
  const enemySide = getEnemySide(side);
  const player = state.players[side];
  const enemy = state.players[enemySide];
  const targets = [];

  const pushFriendlyHero = () => targets.push({ side, type: 'hero', id: 'hero' });
  const pushEnemyHero = () => targets.push({ side: enemySide, type: 'hero', id: 'hero' });
  const pushFriendlyMinions = () => {
    for (const m of player.board) {
      if (m.health > 0) {
        targets.push({ side, type: 'minion', id: m.instanceId });
      }
    }
  };
  const pushEnemyMinions = () => {
    for (const m of enemy.board) {
      if (m.health > 0 && !m.stealth) {
        targets.push({ side: enemySide, type: 'minion', id: m.instanceId });
      }
    }
  };

  switch (targetType) {
    case 'none':
      return [];
    case 'any':
      pushEnemyHero();
      pushEnemyMinions();
      pushFriendlyHero();
      pushFriendlyMinions();
      return targets;
    case 'enemy':
      pushEnemyHero();
      pushEnemyMinions();
      return targets;
    case 'enemy_minion':
      pushEnemyMinions();
      return targets;
    case 'friendly':
      pushFriendlyHero();
      pushFriendlyMinions();
      return targets;
    case 'friendly_minion':
      pushFriendlyMinions();
      return targets;
    case 'minion':
      pushEnemyMinions();
      pushFriendlyMinions();
      return targets;
    default:
      return [];
  }
}

export function createGame(playerVillage, playerDeckIds, aiVillage, aiDeckIds) {
  const state = {
    _uid: 0,
    _logSeq: 0,
    _historySeq: 0,
    _activeHistory: null,
    turn: 1,
    activeSide: 'player',
    winner: null,
    log: [],
    history: [],
    events: [],
    stats: {
      player: { cardsPlayed: 0, minionsDestroyed: 0, damageDealt: 0 },
      ai: { cardsPlayed: 0, minionsDestroyed: 0, damageDealt: 0 }
    },
    players: {
      player: createPlayerState('player', playerVillage, playerDeckIds),
      ai: createPlayerState('ai', aiVillage, aiDeckIds)
    }
  };

  // Opening hands: Player 1 draws 3, Player 2 (AI) draws 4 + 0-cost Çakra Parşömeni
  drawCardsInternal(state, 'player', 3, true);
  drawCardsInternal(state, 'ai', 4, true);
  state.players.ai.hand.push(createHandItem(state, 'token_coin'));

  // Begin Player Turn 1: +1 maxChakra, refill, draw 1
  state.players.player.maxChakra = 1;
  state.players.player.chakra = 1;
  drawCardsInternal(state, 'player', 1, true);

  addLog(
    state,
    'player',
    `Savaş başladı! ${VILLAGES[state.players.player.village].name} vs ${VILLAGES[state.players.ai.village].name}.`
  );
  pushEvent(state, {
    type: 'turn_start',
    side: 'player',
    targetType: 'hero',
    targetId: 'hero',
    amount: 1,
    label: 'Tur 1'
  });

  return state;
}

export function getValidTargets(state, side, action) {
  if (!state || state.winner || state.activeSide !== side || !action) {
    return { requiresTarget: false, targets: [] };
  }

  const player = state.players[side];
  const enemySide = getEnemySide(side);
  const enemy = state.players[enemySide];

  if (action.kind === 'card') {
    const handItem = player.hand.find((h) => h.instanceId === action.instanceId);
    if (!handItem) return { requiresTarget: false, targets: [] };
    const card = getCard(handItem.cardId);
    if (!card || card.targetType === 'none') {
      return { requiresTarget: false, targets: [] };
    }
    const targets = collectTargetsByType(state, side, card.targetType);
    if (card.type === 'spell') {
      return { requiresTarget: true, targets };
    }
    return { requiresTarget: targets.length > 0, targets };
  }

  if (action.kind === 'heroPower') {
    const hp = VILLAGES[player.village]?.heroPower;
    if (!hp || hp.targetType === 'none') {
      return { requiresTarget: false, targets: [] };
    }
    const targets = collectTargetsByType(state, side, hp.targetType);
    return { requiresTarget: true, targets };
  }

  if (action.kind === 'attack') {
    let rushOnlyMinions = false;
    if (isHeroAttackerId(side, action.attackerId)) {
      if (
        getHeroAttackPower(player) <= 0 ||
        player.heroFrozen ||
        player.heroAttacksUsed >= getHeroMaxAttacks(player)
      ) {
        return { requiresTarget: true, targets: [] };
      }
    } else {
      const m = player.board.find((x) => x.instanceId === action.attackerId);
      if (!m || m.health <= 0 || m.attack <= 0 || m.frozen) {
        return { requiresTarget: true, targets: [] };
      }
      if (m.attacksUsed >= getMinionMaxAttacks(m)) {
        return { requiresTarget: true, targets: [] };
      }
      if (m.summoningSickness) {
        if (hasKeyword(m, 'shunshin')) {
          rushOnlyMinions = false;
        } else if (hasKeyword(m, 'atilim')) {
          rushOnlyMinions = true;
        } else {
          return { requiresTarget: true, targets: [] };
        }
      }
    }

    const visibleEnemies = enemy.board.filter((m) => m.health > 0 && !m.stealth);
    const tauntEnemies = visibleEnemies.filter((m) => hasKeyword(m, 'siper'));

    if (tauntEnemies.length > 0) {
      return {
        requiresTarget: true,
        targets: tauntEnemies.map((m) => ({
          side: enemySide,
          type: 'minion',
          id: m.instanceId
        }))
      };
    }

    const targets = visibleEnemies.map((m) => ({
      side: enemySide,
      type: 'minion',
      id: m.instanceId
    }));
    if (!rushOnlyMinions) {
      targets.push({ side: enemySide, type: 'hero', id: 'hero' });
    }
    return { requiresTarget: true, targets };
  }

  return { requiresTarget: false, targets: [] };
}

export function canPlayCard(state, side, instanceId) {
  if (!state || state.winner || state.activeSide !== side) return false;
  const player = state.players[side];
  const handItem = player.hand.find((h) => h.instanceId === instanceId);
  if (!handItem) return false;
  const card = getCard(handItem.cardId);
  if (!card) return false;
  if (handItem.cost > player.chakra) return false;
  if (card.type === 'minion' && player.board.length >= MAX_BOARD) return false;

  if (card.type === 'spell' && card.targetType !== 'none') {
    const { targets } = getValidTargets(state, side, { kind: 'card', instanceId });
    if (targets.length === 0) return false;
  }

  return true;
}

export function canUseHeroPower(state, side) {
  if (!state || state.winner || state.activeSide !== side) return false;
  const player = state.players[side];
  const hp = VILLAGES[player.village]?.heroPower;
  if (!hp) return false;
  if (player.heroPowerUsed) return false;
  if (player.chakra < hp.cost) return false;

  if (hp.id === 'hp_konoha' || hp.id === 'hp_iwa') {
    if (player.board.length >= MAX_BOARD) return false;
  }
  if (hp.targetType !== 'none') {
    const { targets } = getValidTargets(state, side, { kind: 'heroPower' });
    if (targets.length === 0) return false;
  }
  return true;
}

export function canAttack(state, side, attackerId) {
  if (!state || state.winner || state.activeSide !== side) return false;
  const { targets } = getValidTargets(state, side, { kind: 'attack', attackerId });
  return targets.length > 0;
}

function isTargetInList(target, targets) {
  if (!target) return false;
  return targets.some(
    (t) => t.side === target.side && t.type === target.type && t.id === target.id
  );
}

export function playCard(state, side, instanceId, target = null) {
  state.events = [];
  if (!canPlayCard(state, side, instanceId)) {
    return { ok: false, error: 'Bu kart şu anda oynanamaz.', state };
  }

  const player = state.players[side];
  const handIdx = player.hand.findIndex((h) => h.instanceId === instanceId);
  const handItem = player.hand[handIdx];
  const card = getCard(handItem.cardId);

  const valid = getValidTargets(state, side, { kind: 'card', instanceId });
  if (valid.requiresTarget && !isTargetInList(target, valid.targets)) {
    return { ok: false, error: 'Geçerli bir hedef seçilmelidir.', state };
  }

  const resolvedTarget = valid.requiresTarget ? target : null;

  // Pay chakra and remove from hand
  player.chakra -= handItem.cost;
  player.hand.splice(handIdx, 1);
  state.stats[side].cardsPlayed += 1;

  try {
    if (card.type === 'minion') {
      const minion = createMinionInstance(state, card);
      player.board.push(minion);
      beginHistoryEntry(state, {
        side,
        kind: 'play_minion',
        actor: {
          entityType: 'minion',
          instanceId: minion.instanceId,
          cardId: card.id,
          name: card.name,
          art: card.art,
          village: card.village,
          subFaction: card.subFaction,
          rarity: card.rarity,
          cost: handItem.cost,
          attack: minion.attack,
          health: minion.health
        },
        summary: `${card.name} sahaya çağrıldı.`
      });

      addLog(state, side, `${card.name} (${minion.attack}/${minion.health}) oynandı.`);
      pushEvent(state, {
        type: 'minion_play',
        side,
        cardId: card.id,
        instanceId: minion.instanceId,
        name: card.name,
        art: card.art,
        village: card.village,
        subFaction: card.subFaction,
        targetSide: resolvedTarget?.side ?? side,
        targetType: resolvedTarget?.type ?? 'minion',
        targetId: resolvedTarget?.id ?? minion.instanceId,
        label: card.name
      });
      pushEvent(state, {
        type: 'summon',
        side,
        targetType: 'minion',
        targetId: minion.instanceId,
        cardId: card.id,
        label: card.name
      });

      if (card.effectId && EFFECTS[card.effectId]) {
        const ctx = buildContext(state, side, minion, resolvedTarget, 0, 'jutsu');
        EFFECTS[card.effectId](ctx);
      }
    } else if (card.type === 'weapon') {
      beginHistoryEntry(state, {
        side,
        kind: 'equip_weapon',
        actor: {
          entityType: 'card',
          instanceId: handItem.instanceId,
          cardId: card.id,
          name: card.name,
          art: card.art,
          village: card.village,
          subFaction: card.subFaction,
          rarity: card.rarity,
          cost: handItem.cost,
          attack: card.attack,
          health: card.durability
        },
        summary: `${card.name} (${card.attack}/${card.durability}) kuşanıldı.`
      });

      pushEvent(state, {
        type: 'weapon_equip',
        side,
        cardId: card.id,
        name: card.name,
        art: card.art,
        village: card.village,
        subFaction: card.subFaction,
        targetSide: side,
        targetType: 'hero',
        targetId: 'hero',
        amount: card.attack,
        label: card.name
      });

      const ctx = buildContext(state, side, card, resolvedTarget, 0, 'jutsu');
      ctx.equipWeapon(side, card.id);
      if (card.effectId && EFFECTS[card.effectId]) {
        EFFECTS[card.effectId](ctx);
      }
    } else if (card.type === 'spell') {
      const spellBonus = getSpellDamage(state, side);
      beginHistoryEntry(state, {
        side,
        kind: 'cast_spell',
        actor: {
          entityType: 'card',
          instanceId: handItem.instanceId,
          cardId: card.id,
          name: card.name,
          art: card.art,
          village: card.village,
          subFaction: card.subFaction,
          rarity: card.rarity,
          cost: handItem.cost,
          attack: 0,
          health: 0
        },
        summary: `${card.name} büyüsü yapıldı.`
      });

      addLog(state, side, `${card.name} büyüsü kullanıldı.`);
      pushEvent(state, {
        type: 'spell_cast',
        side,
        cardId: card.id,
        name: card.name,
        art: card.art,
        village: card.village,
        subFaction: card.subFaction,
        targetSide: resolvedTarget?.side ?? null,
        targetType: resolvedTarget?.type ?? 'hero',
        targetId: resolvedTarget?.id ?? 'hero',
        label: card.name
      });

      const ctx = buildContext(state, side, card, resolvedTarget, spellBonus, 'spell');
      if (card.effectId && EFFECTS[card.effectId]) {
        EFFECTS[card.effectId](ctx);
      }
    }

    resolveDeaths(state);
  } finally {
    commitHistoryEntry(state);
  }

  return { ok: true, state };
}

export function useHeroPower(state, side, target = null) {
  state.events = [];
  if (!canUseHeroPower(state, side)) {
    return { ok: false, error: 'Köy tekniği şu anda kullanılamaz.', state };
  }

  const player = state.players[side];
  const village = VILLAGES[player.village];
  const hp = village.heroPower;
  const valid = getValidTargets(state, side, { kind: 'heroPower' });
  if (valid.requiresTarget && !isTargetInList(target, valid.targets)) {
    return { ok: false, error: 'Geçerli bir hedef seçilmelidir.', state };
  }

  const resolvedTarget = valid.requiresTarget ? target : null;

  player.chakra -= hp.cost;
  player.heroPowerUsed = true;

  try {
    beginHistoryEntry(state, {
      side,
      kind: 'hero_power',
      actor: {
        entityType: 'hero_power',
        instanceId: hp.id,
        cardId: hp.id,
        name: hp.name,
        art: village.portrait,
        village: player.village,
        subFaction: null,
        rarity: null,
        cost: hp.cost,
        attack: 0,
        health: 0
      },
      summary: `Köy Tekniği: ${hp.name} kullanıldı.`
    });

    addLog(state, side, `Köy Tekniği: ${hp.name} kullanıldı.`);
    pushEvent(state, {
      type: 'hero_power',
      side,
      villageId: player.village,
      heroPowerId: hp.id,
      name: hp.name,
      art: village.portrait,
      targetSide: resolvedTarget?.side ?? side,
      targetType: resolvedTarget?.type ?? 'hero',
      targetId: resolvedTarget?.id ?? 'hero',
      label: hp.name
    });

    const fn = HERO_POWERS[hp.id];
    if (fn) {
      const ctx = buildContext(state, side, hp, resolvedTarget, 0, 'hero_power');
      fn(ctx);
    }

    resolveDeaths(state);
  } finally {
    commitHistoryEntry(state);
  }

  return { ok: true, state };
}

export function attack(state, side, attackerId, target) {
  state.events = [];
  if (!state || state.winner || state.activeSide !== side) {
    return { ok: false, error: 'Saldırı yapılamaz.', state };
  }

  const valid = getValidTargets(state, side, { kind: 'attack', attackerId });
  if (!isTargetInList(target, valid.targets)) {
    return { ok: false, error: 'Geçersiz saldırı hedefi.', state };
  }

  const player = state.players[side];
  const enemySide = getEnemySide(side);
  const enemy = state.players[enemySide];
  const ctx = buildContext(state, side, null, target, 0, 'attack');

  try {
    if (isHeroAttackerId(side, attackerId)) {
      const atkPower = getHeroAttackPower(player);
      const weapon = player.weapon;
      const village = VILLAGES[player.village];
      const isPoisonous = weapon ? hasKeyword(weapon, 'zehir') : false;
      const isLifesteal = weapon ? hasKeyword(weapon, 'cakra_emme') : false;

      const attackerSourceMeta = makeSourceMeta(
        state,
        side,
        weapon || null,
        'attack'
      );

      beginHistoryEntry(state, {
        side,
        kind: 'attack',
        actor: {
          entityType: 'hero',
          instanceId: 'hero',
          cardId: weapon ? weapon.cardId : null,
          name: weapon ? `${village.shortName} (${weapon.name})` : `${village.shortName} ${village.leaderTitle}`,
          art: weapon ? weapon.art : village.portrait,
          village: player.village,
          subFaction: null,
          rarity: null,
          cost: 0,
          attack: atkPower,
          health: player.health
        },
        summary: `${village.shortName} kahramanı saldırdı.`
      });

      player.heroAttacksUsed += 1;

      let atkDealt = 0;
      let defDealt = 0;

      if (target.type === 'hero') {
        addLog(state, side, `${village.shortName} kahramanı rakip kahramana saldırdı (${atkPower}).`);
        const res = ctx.dealDamage(target, atkPower, {
          sourceSide: side,
          sourceMeta: attackerSourceMeta,
          lifesteal: isLifesteal
        });
        atkDealt = res.dealt;
      } else {
        const def = enemy.board.find((m) => m.instanceId === target.id);
        if (def) {
          state._activeHistory.summary = `${village.shortName} -> ${def.name} saldırdı.`;
          addLog(state, side, `${village.shortName} kahramanı ${def.name} birimine saldırdı!`);
          const defAtk = def.attack;
          const defLifesteal = hasKeyword(def, 'cakra_emme');
          const defSourceMeta = makeSourceMeta(state, enemySide, def, 'counter_attack');

          const atkResult = ctx.dealDamage(target, atkPower, {
            sourceSide: side,
            sourceMeta: attackerSourceMeta,
            poisonous: isPoisonous,
            lifesteal: false
          });
          atkDealt = atkResult.dealt;

          let defResult = { dealt: 0, killed: false };
          if (defAtk > 0) {
            defResult = ctx.dealDamage({ side, type: 'hero', id: 'hero' }, defAtk, {
              sourceSide: enemySide,
              sourceMeta: defSourceMeta,
              poisonous: false,
              lifesteal: false,
              deferWinnerCheck: true,
              skipHistoryEffect: true
            });
            defDealt = defResult.dealt;
            const targetRow = getOrCreateHistoryEffect(state, enemySide, 'minion', def.instanceId, def);
            if (targetRow) {
              targetRow.counterDamage += defResult.dealt;
            }
          }

          if (isLifesteal && atkResult.dealt > 0) {
            ctx.healTarget({ side, type: 'hero', id: 'hero' }, atkResult.dealt);
          }
          if (defLifesteal && defResult.dealt > 0) {
            ctx.healTarget({ side: enemySide, type: 'hero', id: 'hero' }, defResult.dealt);
          }
        }
      }

      pushEvent(state, {
        type: 'attack',
        side,
        attackerId: 'hero',
        attackerIsHero: true,
        attackerCardId: weapon ? weapon.cardId : null,
        attackerName: `${village.shortName} ${village.leaderTitle}`,
        targetSide: target.side,
        targetType: target.type,
        targetId: target.id,
        amount: atkDealt,
        counterAmount: defDealt,
        heavyHit: atkDealt >= 5 || defDealt >= 5,
        label: `${atkDealt}`
      });

      if (player.weapon) {
        player.weapon.durability -= 1;
        if (player.weapon.durability <= 0) {
          addLog(state, side, `${player.weapon.name} kırıldı.`);
          player.weapon = null;
        }
      }

      resolveDeaths(state);
      return { ok: true, state };
    }

    // Minion attack
    const attacker = player.board.find((m) => m.instanceId === attackerId);
    if (!attacker) {
      return { ok: false, error: 'Saldıran shinobi bulunamadı.', state };
    }

    const attackerSourceMeta = makeSourceMeta(state, side, attacker, 'attack');
    const targetName =
      target.type === 'hero'
        ? `${VILLAGES[enemy.village].shortName} kahramanı`
        : enemy.board.find((m) => m.instanceId === target.id)?.name || 'hedef';

    beginHistoryEntry(state, {
      side,
      kind: 'attack',
      actor: {
        entityType: 'minion',
        instanceId: attacker.instanceId,
        cardId: attacker.cardId,
        name: attacker.name,
        art: attacker.art,
        village: attacker.village,
        subFaction: attacker.subFaction,
        rarity: attacker.rarity,
        cost: getCard(attacker.cardId)?.cost ?? 0,
        attack: attacker.attack,
        health: attacker.health
      },
      summary: `${attacker.name} -> ${targetName} saldırdı.`
    });

    attacker.attacksUsed += 1;
    if (attacker.stealth) {
      attacker.stealth = false;
      attacker.keywords = attacker.keywords.filter((k) => k !== 'sis_ortusu');
      addLog(state, side, `${attacker.name} Sis Örtüsü'nden çıktı!`);
      pushEvent(state, {
        type: 'stealth_break',
        side,
        targetType: 'minion',
        targetId: attacker.instanceId,
        label: 'Sis Açıldı'
      });
    }

    const atkVal = attacker.attack;
    const atkPoison = hasKeyword(attacker, 'zehir');
    const atkLifesteal = hasKeyword(attacker, 'cakra_emme');

    let atkDealt = 0;
    let defDealt = 0;

    if (target.type === 'hero') {
      addLog(state, side, `${attacker.name} rakip kahramana ${atkVal} hasar vurdu!`);
      const res = ctx.dealDamage(target, atkVal, {
        sourceSide: side,
        sourceMeta: attackerSourceMeta,
        lifesteal: atkLifesteal
      });
      atkDealt = res.dealt;
    } else {
      const defender = enemy.board.find((m) => m.instanceId === target.id);
      if (defender) {
        addLog(
          state,
          side,
          `${attacker.name} (${attacker.attack}/${attacker.health}) -> ${defender.name} (${defender.attack}/${defender.health}) saldırdı!`
        );
        const defVal = defender.attack;
        const defPoison = hasKeyword(defender, 'zehir');
        const defLifesteal = hasKeyword(defender, 'cakra_emme');
        const defSourceMeta = makeSourceMeta(state, enemySide, defender, 'counter_attack');

        const atkResult = ctx.dealDamage(target, atkVal, {
          sourceSide: side,
          sourceMeta: attackerSourceMeta,
          poisonous: atkPoison,
          lifesteal: false
        });
        atkDealt = atkResult.dealt;

        let defResult = { dealt: 0, killed: false };
        if (defVal > 0) {
          defResult = ctx.dealDamage(
            { side, type: 'minion', id: attacker.instanceId },
            defVal,
            {
              sourceSide: enemySide,
              sourceMeta: defSourceMeta,
              poisonous: defPoison,
              lifesteal: false,
              skipHistoryEffect: true
            }
          );
          defDealt = defResult.dealt;
          const targetRow = getOrCreateHistoryEffect(
            state,
            enemySide,
            'minion',
            defender.instanceId,
            defender
          );
          if (targetRow) {
            targetRow.counterDamage += defResult.dealt;
          }
        }

        if (atkLifesteal && atkResult.dealt > 0) {
          ctx.healTarget({ side, type: 'hero', id: 'hero' }, atkResult.dealt);
        }
        if (defLifesteal && defResult.dealt > 0) {
          ctx.healTarget({ side: enemySide, type: 'hero', id: 'hero' }, defResult.dealt);
        }
      }
    }

    pushEvent(state, {
      type: 'attack',
      side,
      attackerId: attacker.instanceId,
      attackerIsHero: false,
      attackerCardId: attacker.cardId,
      attackerName: attacker.name,
      targetSide: target.side,
      targetType: target.type,
      targetId: target.id,
      amount: atkDealt,
      counterAmount: defDealt,
      heavyHit: atkDealt >= 5 || defDealt >= 5,
      label: `${atkDealt}`
    });

    resolveDeaths(state);
  } finally {
    commitHistoryEntry(state);
  }

  return { ok: true, state };
}

export function endTurn(state) {
  state.events = [];
  if (state.winner) {
    return { ok: false, state };
  }

  const endingSide = state.activeSide;
  const endingPlayer = state.players[endingSide];

  // Thaw frozen characters of endingSide that missed their attack this turn
  if (endingPlayer.heroFrozen && endingPlayer.heroAttacksUsed === 0) {
    endingPlayer.heroFrozen = false;
  }
  for (const m of endingPlayer.board) {
    const couldHaveAttacked =
      !m.summoningSickness || hasKeyword(m, 'shunshin') || hasKeyword(m, 'atilim');
    if (m.frozen && m.attacksUsed === 0 && couldHaveAttacked) {
      m.frozen = false;
    }
  }
  endingPlayer.heroAttackThisTurn = 0;

  // Switch active side
  const nextSide = getEnemySide(endingSide);
  state.activeSide = nextSide;
  if (nextSide === 'player') {
    state.turn += 1;
  }

  const nextPlayer = state.players[nextSide];
  nextPlayer.maxChakra = Math.min(MAX_CHAKRA, nextPlayer.maxChakra + 1);
  nextPlayer.chakra = nextPlayer.maxChakra;
  nextPlayer.heroPowerUsed = false;
  nextPlayer.heroAttacksUsed = 0;
  nextPlayer.heroAttackThisTurn = 0;

  for (const m of nextPlayer.board) {
    m.summoningSickness = false;
    m.attacksUsed = 0;
  }

  const label = nextSide === 'player' ? `Senin Turun (Tur ${state.turn})` : `Rakip Turu (Tur ${state.turn})`;
  addLog(state, nextSide, `${label} başladı. (${nextPlayer.chakra} Çakra)`);
  pushEvent(state, {
    type: 'turn_start',
    side: nextSide,
    targetType: 'hero',
    targetId: 'hero',
    amount: state.turn,
    label
  });

  drawCardsInternal(state, nextSide, 1);
  resolveDeaths(state);

  return { ok: true, state };
}
