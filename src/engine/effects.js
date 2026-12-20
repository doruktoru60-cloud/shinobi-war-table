export const HERO_POWERS = {
  hp_konoha(ctx) {
    ctx.summonToken(ctx.side, 'token_shadow_clone', 1);
  },
  hp_suna(ctx) {
    ctx.gainArmor(ctx.side, 2);
  },
  hp_kiri(ctx) {
    ctx.equipWeapon(ctx.side, 'token_mist_dagger');
  },
  hp_kumo(ctx) {
    if (!ctx.target) return;
    ctx.dealDamage(ctx.target, 1, { sourceSide: ctx.side, label: 'Yıldırım' });
  },
  hp_iwa(ctx) {
    ctx.summonToken(ctx.side, 'token_earth_wall', 1);
  }
};

export const EFFECTS = {
  eff_coin(ctx) {
    ctx.gainTempChakra(ctx.side, 1);
  },
  eff_heal_friendly_2(ctx) {
    if (!ctx.target) return;
    ctx.healTarget(ctx.target, 2);
  },
  eff_summon_shadow_clone_1(ctx) {
    ctx.summonToken(ctx.side, 'token_shadow_clone', 1);
  },
  eff_summon_shadow_clone_2(ctx) {
    ctx.summonToken(ctx.side, 'token_shadow_clone', 2);
  },
  eff_summon_shadow_clone_3(ctx) {
    ctx.summonToken(ctx.side, 'token_shadow_clone', 3);
  },
  eff_summon_kurama_clones_2(ctx) {
    ctx.summonToken(ctx.side, 'token_kurama_clone', 2);
  },
  eff_damage_1(ctx) {
    if (!ctx.target) return;
    ctx.dealDamage(ctx.target, 1, { sourceSide: ctx.side });
  },
  eff_damage_2(ctx) {
    if (!ctx.target) return;
    ctx.dealDamage(ctx.target, 2, { sourceSide: ctx.side });
  },
  eff_copy_enemy_deck_card(ctx) {
    const enemyDeck = ctx.enemy.deck;
    if (enemyDeck.length === 0) {
      ctx.addLog(ctx.side, 'Kakashi kopyalayacak kart bulamadı; rakip deste boş.');
      return;
    }
    const cardId = ctx.pickRandom(enemyDeck);
    ctx.addCardToHand(ctx.side, cardId, 'Kopyalandı');
  },
  eff_sakura_hundred_healings(ctx) {
    ctx.healTarget({ side: ctx.side, type: 'hero', id: 'hero' }, 4);
    for (const m of ctx.player.board) {
      ctx.buffMinion(m, 1, 1);
    }
  },
  eff_aoe_enemy_minions_1(ctx) {
    const targets = [...ctx.enemy.board];
    for (const m of targets) {
      ctx.dealDamage({ side: ctx.enemySide, type: 'minion', id: m.instanceId }, 1, { sourceSide: ctx.side });
    }
  },
  eff_aoe_enemy_minions_2(ctx) {
    const targets = [...ctx.enemy.board];
    for (const m of targets) {
      ctx.dealDamage({ side: ctx.enemySide, type: 'minion', id: m.instanceId }, 2, { sourceSide: ctx.side });
    }
  },
  eff_aoe_enemy_minions_2_freeze(ctx) {
    const targets = [...ctx.enemy.board];
    for (const m of targets) {
      const ref = { side: ctx.enemySide, type: 'minion', id: m.instanceId };
      ctx.dealDamage(ref, 2, { sourceSide: ctx.side });
      if (m.health > 0) {
        ctx.freezeTarget(ref);
      }
    }
  },
  eff_aoe_all_enemies_3(ctx) {
    const targets = [...ctx.enemy.board];
    for (const m of targets) {
      ctx.dealDamage({ side: ctx.enemySide, type: 'minion', id: m.instanceId }, 3, { sourceSide: ctx.side });
    }
    ctx.dealDamage({ side: ctx.enemySide, type: 'hero', id: 'hero' }, 3, { sourceSide: ctx.side });
  },
  eff_silence_and_damage_4(ctx) {
    if (!ctx.target) return;
    const resolved = ctx.resolveTargetMinion(ctx.target);
    if (resolved) {
      ctx.silenceMinion(resolved.minion);
      ctx.dealDamage(ctx.target, 4, { sourceSide: ctx.side });
    }
  },
  eff_spell_damage_3(ctx) {
    if (!ctx.target) return;
    ctx.dealDamage(ctx.target, 3 + ctx.spellBonus, { isSpell: true, sourceSide: ctx.side });
  },
  eff_spell_damage_4(ctx) {
    if (!ctx.target) return;
    ctx.dealDamage(ctx.target, 4 + ctx.spellBonus, { isSpell: true, sourceSide: ctx.side });
  },
  eff_spell_damage_4_freeze(ctx) {
    if (!ctx.target) return;
    ctx.dealDamage(ctx.target, 4 + ctx.spellBonus, { isSpell: true, sourceSide: ctx.side });
    ctx.freezeTarget(ctx.target);
  },
  eff_spell_damage_3_freeze_draw(ctx) {
    if (!ctx.target) return;
    ctx.dealDamage(ctx.target, 3 + ctx.spellBonus, { isSpell: true, sourceSide: ctx.side });
    ctx.freezeTarget(ctx.target);
    ctx.drawCards(ctx.side, 1);
  },
  eff_spell_aoe_all_enemies_2(ctx) {
    const dmg = 2 + ctx.spellBonus;
    const targets = [...ctx.enemy.board];
    for (const m of targets) {
      ctx.dealDamage({ side: ctx.enemySide, type: 'minion', id: m.instanceId }, dmg, { isSpell: true, sourceSide: ctx.side });
    }
    ctx.dealDamage({ side: ctx.enemySide, type: 'hero', id: 'hero' }, dmg, { isSpell: true, sourceSide: ctx.side });
  },
  eff_spell_aoe_enemy_minions_2(ctx) {
    const dmg = 2 + ctx.spellBonus;
    const targets = [...ctx.enemy.board];
    for (const m of targets) {
      ctx.dealDamage({ side: ctx.enemySide, type: 'minion', id: m.instanceId }, dmg, { isSpell: true, sourceSide: ctx.side });
    }
  },
  eff_spell_aoe_enemy_minions_3(ctx) {
    const dmg = 3 + ctx.spellBonus;
    const targets = [...ctx.enemy.board];
    for (const m of targets) {
      ctx.dealDamage({ side: ctx.enemySide, type: 'minion', id: m.instanceId }, dmg, { isSpell: true, sourceSide: ctx.side });
    }
  },
  eff_spell_aoe_enemy_minions_3_freeze(ctx) {
    const dmg = 3 + ctx.spellBonus;
    const targets = [...ctx.enemy.board];
    for (const m of targets) {
      const ref = { side: ctx.enemySide, type: 'minion', id: m.instanceId };
      ctx.dealDamage(ref, dmg, { isSpell: true, sourceSide: ctx.side });
      if (m.health > 0) {
        ctx.freezeTarget(ref);
      }
    }
  },
  eff_draw_1(ctx) {
    ctx.drawCards(ctx.side, 1);
  },
  eff_draw_2(ctx) {
    ctx.drawCards(ctx.side, 2);
  },
  eff_draw_2_self_damage_2(ctx) {
    ctx.drawCards(ctx.side, 2);
    ctx.dealDamage({ side: ctx.side, type: 'hero', id: 'hero' }, 2, { sourceSide: ctx.side, label: 'Mühür Bedeli' });
  },
  eff_armor_2(ctx) {
    ctx.gainArmor(ctx.side, 2);
  },
  eff_armor_3(ctx) {
    ctx.gainArmor(ctx.side, 3);
  },
  eff_armor_4(ctx) {
    ctx.gainArmor(ctx.side, 4);
  },
  eff_summon_puppet_1(ctx) {
    ctx.summonToken(ctx.side, 'token_puppet', 1);
  },
  eff_summon_puppet_2(ctx) {
    ctx.summonToken(ctx.side, 'token_puppet', 2);
  },
  eff_gaara_kazekage(ctx) {
    ctx.gainArmor(ctx.side, 6);
    const targets = [...ctx.enemy.board];
    for (const m of targets) {
      ctx.dealDamage({ side: ctx.enemySide, type: 'minion', id: m.instanceId }, 2, { sourceSide: ctx.side });
    }
  },
  eff_sand_coffin(ctx) {
    if (!ctx.target) return;
    const resolved = ctx.resolveTargetMinion(ctx.target);
    if (!resolved) return;
    ctx.dealDamage(ctx.target, 3 + ctx.spellBonus, { isSpell: true, sourceSide: ctx.side });
    if (resolved.minion.health <= 0) {
      ctx.gainArmor(ctx.side, 3);
    }
  },
  eff_buff_2_3_taunt(ctx) {
    if (!ctx.target) return;
    const resolved = ctx.resolveTargetMinion(ctx.target);
    if (resolved) {
      ctx.buffMinion(resolved.minion, 2, 3, ['siper']);
    }
  },
  eff_destroy_and_armor_2(ctx) {
    if (!ctx.target) return;
    ctx.destroyMinion(ctx.target.side, ctx.target.id);
    ctx.gainArmor(ctx.side, 2);
  },
  eff_freeze_target(ctx) {
    if (!ctx.target) return;
    ctx.freezeTarget(ctx.target);
  },
  eff_buff_self_if_weapon(ctx) {
    if (ctx.player.weapon && ctx.source) {
      ctx.buffMinion(ctx.source, 2, 2);
    }
  },
  eff_equip_kubikiribocho(ctx) {
    ctx.equipWeapon(ctx.side, 'token_kubikiribocho');
  },
  eff_equip_hiramekarei(ctx) {
    ctx.equipWeapon(ctx.side, 'token_hiramekarei');
  },
  eff_drain_enemy_hero_2(ctx) {
    ctx.dealDamage({ side: ctx.enemySide, type: 'hero', id: 'hero' }, 2, { sourceSide: ctx.side });
    ctx.healTarget({ side: ctx.side, type: 'hero', id: 'hero' }, 2);
  },
  eff_buff_2_1_stealth_draw(ctx) {
    if (!ctx.target) return;
    const resolved = ctx.resolveTargetMinion(ctx.target);
    if (resolved) {
      ctx.buffMinion(resolved.minion, 2, 1, ['sis_ortusu']);
      resolved.minion.stealth = true;
    }
    ctx.drawCards(ctx.side, 1);
  },
  eff_heal_hero_3_draw_1(ctx) {
    ctx.healTarget({ side: ctx.side, type: 'hero', id: 'hero' }, 3);
    ctx.drawCards(ctx.side, 1);
  },
  eff_damage_random_enemy_2(ctx) {
    const pool = [
      { side: ctx.enemySide, type: 'hero', id: 'hero' },
      ...ctx.enemy.board
        .filter((m) => m.health > 0)
        .map((m) => ({ side: ctx.enemySide, type: 'minion', id: m.instanceId }))
    ];
    const picked = ctx.pickRandom(pool);
    if (picked) {
      ctx.dealDamage(picked, 2, { sourceSide: ctx.side });
    }
  },
  eff_buff_2_2_windfury(ctx) {
    if (!ctx.target) return;
    const resolved = ctx.resolveTargetMinion(ctx.target);
    if (resolved) {
      ctx.buffMinion(resolved.minion, 2, 2, ['cift_darbe']);
    }
  },
  eff_black_panther(ctx) {
    const dmg = 2 + ctx.spellBonus;
    const targets = [...ctx.enemy.board];
    for (const m of targets) {
      ctx.dealDamage({ side: ctx.enemySide, type: 'minion', id: m.instanceId }, dmg, { isSpell: true, sourceSide: ctx.side });
    }
    const pool = [
      { side: ctx.enemySide, type: 'hero', id: 'hero' },
      ...ctx.enemy.board
        .filter((m) => m.health > 0)
        .map((m) => ({ side: ctx.enemySide, type: 'minion', id: m.instanceId }))
    ];
    const picked = ctx.pickRandom(pool);
    if (picked) {
      ctx.dealDamage(picked, dmg, { isSpell: true, sourceSide: ctx.side });
    }
  },
  eff_summon_earth_golem_1(ctx) {
    ctx.summonToken(ctx.side, 'token_earth_golem', 1);
  },
  eff_summon_earth_golem_2(ctx) {
    ctx.summonToken(ctx.side, 'token_earth_golem', 2);
  },
  eff_summon_earth_wall_1(ctx) {
    ctx.summonToken(ctx.side, 'token_earth_wall', 1);
  },
  eff_damage_2_freeze(ctx) {
    if (!ctx.target) return;
    ctx.dealDamage(ctx.target, 2, { sourceSide: ctx.side });
    const resolved = ctx.resolveTargetMinion(ctx.target);
    if (resolved && resolved.minion.health > 0) {
      ctx.freezeTarget(ctx.target);
    }
  },
  eff_damage_3_freeze(ctx) {
    if (!ctx.target) return;
    ctx.dealDamage(ctx.target, 3, { sourceSide: ctx.side });
    const resolved = ctx.resolveTargetMinion(ctx.target);
    if (resolved && resolved.minion.health > 0) {
      ctx.freezeTarget(ctx.target);
    }
  },
  eff_damage_3_heal_hero_3(ctx) {
    if (!ctx.target) return;
    ctx.dealDamage(ctx.target, 3, { sourceSide: ctx.side });
    ctx.healTarget({ side: ctx.side, type: 'hero', id: 'hero' }, 3);
  },
  eff_buff_all_friendly_1_2(ctx) {
    for (const m of ctx.player.board) {
      ctx.buffMinion(m, 1, 2);
    }
  },
  eff_destroy_target_minion(ctx) {
    if (!ctx.target) return;
    ctx.destroyMinion(ctx.target.side, ctx.target.id);
  },
  eff_earth_wall_spell(ctx) {
    ctx.summonToken(ctx.side, 'token_earth_wall', 2);
    ctx.gainArmor(ctx.side, 2);
  },
  eff_particle_style(ctx) {
    if (!ctx.target) return;
    const primaryId = ctx.target.id;
    ctx.destroyMinion(ctx.target.side, primaryId);
    const dmg = 2 + ctx.spellBonus;
    const others = ctx.enemy.board.filter((m) => m.instanceId !== primaryId && m.health > 0);
    for (const m of others) {
      ctx.dealDamage({ side: ctx.enemySide, type: 'minion', id: m.instanceId }, dmg, { isSpell: true, sourceSide: ctx.side });
    }
  },
  eff_summon_clay_bird(ctx) {
    ctx.summonToken(ctx.side, 'token_clay_bird', 1);
  },
  eff_bounce_target(ctx) {
    if (!ctx.target) return;
    ctx.bounceMinion(ctx.target.side, ctx.target.id);
  },
  eff_summon_poison_puppet_2(ctx) {
    ctx.summonToken(ctx.side, 'token_poison_puppet', 2);
  },
  eff_pain_all_other_minions_3(ctx) {
    const sourceId = ctx.source?.instanceId;
    const friendlyOthers = ctx.player.board.filter((m) => m.instanceId !== sourceId);
    const enemyAll = [...ctx.enemy.board];
    for (const m of friendlyOthers) {
      ctx.dealDamage({ side: ctx.side, type: 'minion', id: m.instanceId }, 3, { sourceSide: ctx.side });
    }
    for (const m of enemyAll) {
      ctx.dealDamage({ side: ctx.enemySide, type: 'minion', id: m.instanceId }, 3, { sourceSide: ctx.side });
    }
  },
  eff_buff_1_0(ctx) {
    if (!ctx.target) return;
    const resolved = ctx.resolveTargetMinion(ctx.target);
    if (resolved) {
      ctx.buffMinion(resolved.minion, 1, 0);
    }
  },
  eff_buff_other_friendly_1_1(ctx) {
    const sourceId = ctx.source?.instanceId;
    for (const m of ctx.player.board) {
      if (m.instanceId !== sourceId) {
        ctx.buffMinion(m, 1, 1);
      }
    }
  },
  eff_bounce_friendly_draw(ctx) {
    if (!ctx.target) return;
    ctx.bounceMinion(ctx.target.side, ctx.target.id);
    ctx.drawCards(ctx.side, 1);
  },
  eff_silence_draw(ctx) {
    if (!ctx.target) return;
    const resolved = ctx.resolveTargetMinion(ctx.target);
    if (resolved) {
      ctx.silenceMinion(resolved.minion);
    }
    ctx.drawCards(ctx.side, 1);
  }
};

export const DEATHRATTLES = {
  dr_clay_bird(ctx) {
    ctx.dealDamage({ side: ctx.enemySide, type: 'hero', id: 'hero' }, 2, { sourceSide: ctx.side, label: 'Kil Patlaması' });
  },
  dr_buff_random_friendly_2_2(ctx) {
    const candidates = ctx.player.board.filter((m) => m.health > 0);
    const chosen = ctx.pickRandom(candidates);
    if (chosen) {
      ctx.buffMinion(chosen, 2, 2);
    }
  },
  dr_summon_white_snake(ctx) {
    ctx.summonToken(ctx.side, 'token_white_snake', 1);
  },
  dr_summon_white_snake_draw(ctx) {
    ctx.summonToken(ctx.side, 'token_white_snake', 1);
    ctx.drawCards(ctx.side, 1);
  },
  dr_summon_kazekage_puppet(ctx) {
    ctx.summonToken(ctx.side, 'token_kazekage_puppet', 1);
  },
  dr_aoe_all_enemies_2(ctx) {
    const targets = [...ctx.enemy.board];
    for (const m of targets) {
      ctx.dealDamage({ side: ctx.enemySide, type: 'minion', id: m.instanceId }, 2, { sourceSide: ctx.side });
    }
    ctx.dealDamage({ side: ctx.enemySide, type: 'hero', id: 'hero' }, 2, { sourceSide: ctx.side });
  },
  dr_damage_enemy_hero_3(ctx) {
    ctx.dealDamage({ side: ctx.enemySide, type: 'hero', id: 'hero' }, 3, { sourceSide: ctx.side, label: 'Jashin Laneti' });
  },
  dr_summon_masked_heart(ctx) {
    ctx.summonToken(ctx.side, 'token_masked_heart', 1);
  }
};
