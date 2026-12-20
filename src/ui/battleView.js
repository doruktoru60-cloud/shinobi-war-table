// Shinobi Savaş Masası — Interactive 100vh Battle Arena Screen
// Features: Pre-mutation VFX choreography (22 unique spells + 5 hero powers + combat lunges),
// slow readable AI turns with Card Reveal Spotlight & 1x/2x toggle, and visual card-art History Rail.
import { VILLAGES } from '../data/villages.js';
import { getCard } from '../data/cards.js';
import {
  createGame,
  getValidTargets,
  canPlayCard,
  canAttack,
  canUseHeroPower,
  playCard,
  attack,
  useHeroPower,
  endTurn,
  getSpellDamage,
} from '../engine/gameEngine.js';
import { planAiTurnStep, executeAiAction } from '../engine/ai.js';
import {
  escapeHtml,
  renderCardElement,
  renderMinionToken,
  attachInspectorHandlers,
  hideHoverInspector,
  openGlossaryModal,
  openModal,
  closeModal,
  showToast,
} from './cardRenderer.js';
import {
  playSpellVfx,
  playHeroPowerVfx,
  playAttackLungeVfx,
  playSummonSlamVfx,
  playDeathShatterVfx,
} from './spellVfx.js';
import { sound } from './sound.js';

const SPEED_STORAGE_KEY = 'shinobi_war_table_speed_v1';

function readSpeedSetting() {
  try {
    return window.localStorage.getItem(SPEED_STORAGE_KEY) === '2' ? 2 : 1;
  } catch {
    return 1;
  }
}

function writeSpeedSetting(val) {
  try {
    window.localStorage.setItem(SPEED_STORAGE_KEY, String(val));
  } catch {
    // Ignore storage unavailability
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

function getKindMeta(kind) {
  switch (kind) {
    case 'attack':
      return { icon: '⚔️', label: 'Saldırı' };
    case 'cast_spell':
      return { icon: '✨', label: 'Jutsu Büyüsü' };
    case 'equip_weapon':
      return { icon: '🗡️', label: 'Ekipman' };
    case 'hero_power':
      return { icon: '👑', label: 'Lider Gücü' };
    case 'play_minion':
    default:
      return { icon: '🛡️', label: 'Shinobi' };
  }
}

export function mountBattleView(container, matchConfig, actions) {
  hideHoverInspector();

  const { playerVillage, playerDeck, aiVillage, aiDeck } = matchConfig;
  let state = createGame(playerVillage, playerDeck.cards, aiVillage, aiDeck.cards);

  let destroyed = false;
  let aiThinking = false;
  let isAnimating = false;
  let aiActionBanner = '';
  let logCollapsed = false;
  let victoryShown = false;
  let aiSpeed = readSpeedSetting(); // 1 or 2

  const stats = {
    cardsPlayedByPlayer: 0,
    attacksByPlayer: 0,
    heroPowersUsed: 0,
    damageDealtByPlayer: 0,
  };

  let targeting = null;
  let pointerPos = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  let turnBannerTimer = null;

  function speedScale() {
    return aiSpeed === 2 ? 1 : 2;
  }

  function syncVfxScale() {
    const scaleStr = String(speedScale());
    container.style.setProperty('--vfx-scale', scaleStr);
    vfxStage.style.setProperty('--vfx-scale', scaleStr);
    fxLayer.style.setProperty('--vfx-scale', scaleStr);
    spotlightHost.style.setProperty('--vfx-scale', scaleStr);
    const stageEl = arenaHost.querySelector('.battle-stage');
    if (stageEl) stageEl.style.setProperty('--vfx-scale', scaleStr);
  }

  // =========================================================================
  // PERSISTENT OVERLAY SHELL (Never torn down by renderBoard!)
  // =========================================================================
  container.innerHTML = '';

  const arenaHost = document.createElement('div');
  arenaHost.className = 'battle-arena-host';
  container.appendChild(arenaHost);

  const vfxStage = document.createElement('div');
  vfxStage.className = 'vfx-stage';
  vfxStage.setAttribute('aria-hidden', 'true');
  container.appendChild(vfxStage);

  const fxLayer = document.createElement('div');
  fxLayer.className = 'battle-fx-layer';
  fxLayer.id = 'battle-fx-layer';
  fxLayer.setAttribute('aria-hidden', 'true');
  container.appendChild(fxLayer);

  const spotlightHost = document.createElement('div');
  spotlightHost.className = 'ai-spotlight-host';
  spotlightHost.setAttribute('aria-hidden', 'true');
  container.appendChild(spotlightHost);

  const historyPopover = document.createElement('div');
  historyPopover.className = 'history-popover is-hidden';
  historyPopover.id = 'history-popover';
  historyPopover.setAttribute('aria-hidden', 'true');
  container.appendChild(historyPopover);

  const targetingSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  targetingSvg.setAttribute('class', 'targeting-arrow-svg');
  targetingSvg.setAttribute('id', 'targeting-arrow-svg');
  targetingSvg.setAttribute('aria-hidden', 'true');
  container.appendChild(targetingSvg);

  // =========================================================================
  // GLOBAL LISTENERS
  // =========================================================================

  function onPointerMove(e) {
    pointerPos.x = e.clientX;
    pointerPos.y = e.clientY;
    if (targeting) {
      updateTargetingArrow();
    }
    syncVfxScale();
  }

  function onKeyDown(e) {
    if (e.key === 'Escape' && targeting) {
      cancelTargeting();
    }
  }

  function onDocumentClick(e) {
    if (!targeting) return;
    if (e.target.closest('.board-minion--valid-target, .hero-medallion--valid-target')) {
      return;
    }
    cancelTargeting();
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('keydown', onKeyDown);
  document.addEventListener('click', onDocumentClick);

  // =========================================================================
  // SNAPSHOT & DOM RECT HELPERS (Pre-Mutation Capture for VFX)
  // =========================================================================

  function captureBoardSnapshot() {
    const minionRects = new Map();
    const minionMeta = new Map();
    const existingIds = new Set();

    ['player', 'ai'].forEach((side) => {
      for (const m of state.players[side].board) {
        existingIds.add(m.instanceId);
        minionMeta.set(m.instanceId, {
          side,
          isAkatsuki: m.subFaction === 'akatsuki',
          village: m.village,
        });
        const el = arenaHost.querySelector(`.board-minion[data-instance-id="${CSS.escape(String(m.instanceId))}"]`);
        if (el) {
          minionRects.set(m.instanceId, el.getBoundingClientRect());
        }
      }
    });

    const heroRects = {
      player: arenaHost.querySelector('.hero-medallion[data-side="player"]')?.getBoundingClientRect() || null,
      ai: arenaHost.querySelector('.hero-medallion[data-side="ai"]')?.getBoundingClientRect() || null,
    };

    const heroPowerRects = {
      player: arenaHost.querySelector('[data-hero-power="player"]')?.getBoundingClientRect() || null,
      ai: arenaHost.querySelector('[data-hero-power="ai"]')?.getBoundingClientRect() || null,
    };

    return { minionRects, minionMeta, existingIds, heroRects, heroPowerRects };
  }

  function findEntityEl(side, entityType, entityId) {
    if (entityType === 'hero' || entityId === 'hero') {
      return arenaHost.querySelector(`.hero-medallion[data-side="${side}"]`);
    }
    if (entityId) {
      return arenaHost.querySelector(`.board-minion[data-instance-id="${CSS.escape(String(entityId))}"]`);
    }
    return null;
  }

  function getTargetRectFromSnapshot(snap, targetObj) {
    if (!targetObj) return null;
    if (targetObj.type === 'hero') {
      return snap.heroRects[targetObj.side] || null;
    }
    return snap.minionRects.get(targetObj.id) || null;
  }

  function computeSpellTargetRects(snap, card, casterSide, targetObj) {
    const enemySide = casterSide === 'player' ? 'ai' : 'player';
    const rects = [];

    if (targetObj) {
      const primary = getTargetRectFromSnapshot(snap, targetObj);
      if (primary) rects.push(primary);
    }

    const aoeEnemySpells = new Set([
      'konoha_fireball',
      'suna_wind_scythe',
      'kiri_acid_mist',
      'kumo_black_panther',
      'akatsuki_shinra_tensei',
      'iwa_particle_style',
    ]);

    if (aoeEnemySpells.has(card.id)) {
      for (const m of state.players[enemySide].board) {
        if (targetObj && targetObj.type === 'minion' && targetObj.id === m.instanceId) continue;
        const r = snap.minionRects.get(m.instanceId);
        if (r) rects.push(r);
      }
      if (card.id === 'konoha_fireball' && snap.heroRects[enemySide]) {
        rects.push(snap.heroRects[enemySide]);
      }
    }

    if (rects.length === 0) {
      const selfSpells = new Set(['token_coin', 'neutral_chakra_scroll', 'akatsuki_muhur_ritueli']);
      if (selfSpells.has(card.id) && snap.heroRects[casterSide]) {
        rects.push(snap.heroRects[casterSide]);
      }
    }

    return rects;
  }

  function triggerPostMutationBoardVfx(snap, eventsSnapshot) {
    const spd = speedScale();
    // 1. Summon slam on any newly created board minions
    ['player', 'ai'].forEach((side) => {
      for (const m of state.players[side].board) {
        if (!snap.existingIds.has(m.instanceId)) {
          const el = findEntityEl(side, 'minion', m.instanceId);
          if (el) {
            playSummonSlamVfx(vfxStage, el, m.subFaction === 'akatsuki' ? 'akatsuki' : m.village, spd);
          }
        }
      }
    });

    // 2. Death shatter at captured pre-mutation rects for every killed minion
    const shatteredIds = new Set();
    for (const ev of eventsSnapshot || []) {
      if (ev.type === 'death' && ev.targetType === 'minion' && ev.targetId) {
        const rect = snap.minionRects.get(ev.targetId);
        const meta = snap.minionMeta.get(ev.targetId);
        if (rect && !shatteredIds.has(ev.targetId)) {
          shatteredIds.add(ev.targetId);
          playDeathShatterVfx(vfxStage, rect, Boolean(meta?.isAkatsuki), spd);
        }
      }
    }

    // Fallback check: any previously living minion no longer on board (e.g. non-bounce removal)
    for (const [id, rect] of snap.minionRects.entries()) {
      if (shatteredIds.has(id)) continue;
      const stillAlive =
        state.players.player.board.some((m) => m.instanceId === id) ||
        state.players.ai.board.some((m) => m.instanceId === id);
      const wasBounced = (eventsSnapshot || []).some((e) => e.type === 'bounce' && e.targetId === id);
      if (!stillAlive && !wasBounced) {
        const meta = snap.minionMeta.get(id);
        playDeathShatterVfx(vfxStage, rect, Boolean(meta?.isAkatsuki), spd);
      }
    }
  }

  // =========================================================================
  // TARGETING & ARROW
  // =========================================================================

  function isTargetValid(side, type, id) {
    if (!targeting || !Array.isArray(targeting.targets)) return false;
    return targeting.targets.some((t) => {
      if (t.side !== side || t.type !== type) return false;
      if (type === 'hero') return true;
      return t.id === id;
    });
  }

  function cancelTargeting(silent = false) {
    if (!targeting) return;
    targeting = null;
    if (!silent) sound.playClick();
    renderBoard();
    clearTargetingArrow();
  }

  function beginTargeting(kind, sourceId, sourceEl, targets) {
    hideHoverInspector();
    const rect = sourceEl ? sourceEl.getBoundingClientRect() : null;
    targeting = {
      kind,
      sourceId,
      sourceEl,
      sourceRect: rect
        ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, rawRect: rect }
        : { x: window.innerWidth / 2, y: window.innerHeight * 0.72, rawRect: null },
      targets,
    };
    sound.playClick();
    renderBoard();
    updateTargetingArrow();
  }

  function clearTargetingArrow() {
    targetingSvg.innerHTML = '';
  }

  function updateTargetingArrow() {
    if (!targeting) return;
    const sx = targeting.sourceRect.x;
    const sy = targeting.sourceRect.y;
    const ex = pointerPos.x;
    const ey = pointerPos.y;

    const dist = Math.hypot(ex - sx, ey - sy);
    const lift = Math.min(110, Math.max(36, dist * 0.28));
    const cx = (sx + ex) / 2;
    const cy = Math.min(sy, ey) - lift;

    const angle = Math.atan2(ey - cy, ex - cx);
    const headLen = 16;
    const hx1 = ex - headLen * Math.cos(angle - Math.PI / 6);
    const hy1 = ey - headLen * Math.sin(angle - Math.PI / 6);
    const hx2 = ex - headLen * Math.cos(angle + Math.PI / 6);
    const hy2 = ey - headLen * Math.sin(angle + Math.PI / 6);

    targetingSvg.innerHTML = `
      <defs>
        <filter id="arrow-shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#0b0604" flood-opacity="0.72" />
        </filter>
      </defs>
      <path d="M ${sx} ${sy} Q ${cx} ${cy} ${ex} ${ey}" fill="none" stroke="#2b120d" stroke-width="9" stroke-linecap="round" opacity="0.65" />
      <path d="M ${sx} ${sy} Q ${cx} ${cy} ${ex} ${ey}" fill="none" stroke="#cf3d2d" stroke-width="5" stroke-linecap="round" stroke-dasharray="10 7" filter="url(#arrow-shadow)" />
      <circle cx="${sx}" cy="${sy}" r="7" fill="#dcc082" stroke="#751d15" stroke-width="2.5" />
      <polygon points="${ex},${ey} ${hx1},${hy1} ${hx2},${hy2}" fill="#e4b54c" stroke="#751d15" stroke-width="2" filter="url(#arrow-shadow)" />
    `;
  }

  // =========================================================================
  // TURN BANNER & FLOATING FX POPUPS
  // =========================================================================

  function showTurnBanner(text, subtext = '') {
    const host = arenaHost.querySelector('#battle-turn-banner');
    if (!host) return;
    clearTimeout(turnBannerTimer);
    host.innerHTML = `
      <div class="turn-banner__inner">
        <div class="turn-banner__title">${escapeHtml(text)}</div>
        ${subtext ? `<div class="turn-banner__sub">${escapeHtml(subtext)}</div>` : ''}
      </div>
    `;
    host.classList.remove('is-visible');
    void host.offsetWidth;
    host.classList.add('is-visible');
    turnBannerTimer = setTimeout(() => {
      host.classList.remove('is-visible');
    }, Math.round(900 * speedScale()));
  }

  function processEventsAndFeedback(prevEvents, snap = null) {
    const events = Array.isArray(prevEvents) ? prevEvents : [];
    if (events.length === 0) return;

    let playedChimeSfx = false;
    const skipTypes = new Set([
      'turn_start',
      'game_over',
      'summon',
      'minion_play',
      'spell_cast',
      'weapon_equip',
      'hero_power',
      'attack',
      'death',
    ]);

    events.forEach((ev, idx) => {
      if (!ev || skipTypes.has(ev.type)) return;

      if (ev.type === 'damage' && ev.side === 'ai' && typeof ev.amount === 'number') {
        stats.damageDealtByPlayer += ev.amount;
      }

      if (
        (ev.type === 'heal' || ev.type === 'armor' || ev.type === 'buff' || ev.type === 'shield_break' || ev.type === 'freeze') &&
        !playedChimeSfx
      ) {
        sound.playChakraChime();
        playedChimeSfx = true;
      }

      let popupText = '';
      let popupKind = 'status';
      if (ev.type === 'damage' && ev.amount > 0) {
        popupText = `-${ev.amount}`;
        popupKind = 'damage';
      } else if (ev.type === 'heal' && ev.amount > 0) {
        popupText = `+${ev.amount}`;
        popupKind = 'heal';
      } else if (ev.type === 'armor' && ev.amount > 0) {
        popupText = `+${ev.amount} Zırh`;
        popupKind = 'armor';
      } else if (ev.type === 'chakra' && ev.amount > 0) {
        popupText = `+${ev.amount} Çakra`;
        popupKind = 'status';
      } else if (ev.type === 'shield_break') {
        popupText = 'Kalkan Kırıldı';
        popupKind = 'shield';
      } else if (ev.type === 'freeze') {
        popupText = 'Genjutsu!';
        popupKind = 'status';
      } else if (ev.type === 'silence') {
        popupText = 'Susturuldu';
        popupKind = 'status';
      } else if (ev.type === 'stealth_break') {
        popupText = 'Sis Açıldı';
        popupKind = 'status';
      } else if (ev.type === 'buff') {
        popupText = ev.label || 'Güçlendi!';
        popupKind = 'heal';
      } else if (ev.type === 'deathrattle') {
        popupText = ev.label || 'Son Mühür!';
        popupKind = 'status';
      } else if (ev.type === 'poison') {
        popupText = 'Zehir!';
        popupKind = 'damage';
      } else if (ev.type === 'fatigue' && ev.amount > 0) {
        popupText = `Yorgunluk -${ev.amount}`;
        popupKind = 'damage';
      } else if (ev.label) {
        popupText = ev.label;
        popupKind = 'status';
      }

      if (!popupText) return;

      const anchor = findEntityAnchor(ev.side, ev.targetType, ev.targetId);
      const fallbackRect =
        ev.targetType === 'minion' && snap?.minionRects?.get(ev.targetId)
          ? snap.minionRects.get(ev.targetId)
          : ev.targetType === 'hero' && snap?.heroRects?.[ev.side]
          ? snap.heroRects[ev.side]
          : null;

      if (anchor || fallbackRect) {
        const rect = anchor ? anchor.getBoundingClientRect() : fallbackRect;
        spawnFloatingPopupAtRect(rect, popupText, popupKind, idx * 85);
        if (anchor && popupKind === 'damage') {
          anchor.classList.remove('board-minion--hit', 'hero-medallion--hit');
          void anchor.offsetWidth;
          anchor.classList.add(ev.targetType === 'hero' ? 'hero-medallion--hit' : 'board-minion--hit');
        }
      }
    });
  }

  function findEntityAnchor(side, targetType, targetId) {
    if (targetType === 'hero') {
      return arenaHost.querySelector(`.hero-medallion[data-side="${side}"]`);
    }
    if (targetId) {
      const exact = arenaHost.querySelector(`.board-minion[data-instance-id="${CSS.escape(String(targetId))}"]`);
      if (exact) return exact;
    }
    return null;
  }

  function spawnFloatingPopupAtRect(rect, text, kind, delayMs = 0) {
    if (!rect) return;
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height * 0.35;
    const lifetime = Math.round(1120 * speedScale());

    setTimeout(() => {
      if (destroyed || !document.body.contains(fxLayer)) return;
      const pop = document.createElement('div');
      pop.className = `fx-popup fx-popup--${kind}`;
      pop.textContent = text;
      pop.style.left = `${Math.round(x)}px`;
      pop.style.top = `${Math.round(y)}px`;
      fxLayer.appendChild(pop);
      setTimeout(() => pop.remove(), lifetime);
    }, delayMs);
  }

  // =========================================================================
  // AI CARD REVEAL SPOTLIGHT
  // =========================================================================

  function clearSpotlight() {
    spotlightHost.innerHTML = '';
  }

  async function showAiCardSpotlight(card, ribbonText, captionText, holdMs) {
    if (destroyed || !card) return;
    clearSpotlight();
    sound.reveal();

    const box = document.createElement('div');
    box.className = 'ai-reveal-spotlight';
    box.innerHTML = `
      <div class="ai-reveal-spotlight__ribbon">${escapeHtml(ribbonText)}</div>
      <div class="ai-reveal-spotlight__card"></div>
      <div class="ai-reveal-spotlight__caption">${escapeHtml(captionText)}</div>
    `;
    const cardSlot = box.querySelector('.ai-reveal-spotlight__card');
    cardSlot.appendChild(renderCardElement(card, { size: 'md', mode: 'inspect' }));
    spotlightHost.appendChild(box);

    await sleep(holdMs);
    if (destroyed) return;
    box.classList.add('is-leaving');
    await sleep(Math.round(220 * speedScale()));
    if (!destroyed) clearSpotlight();
  }

  async function showAiHeroPowerSpotlight(villageId, heroPower, captionText, holdMs) {
    if (destroyed) return;
    clearSpotlight();
    sound.reveal();
    const v = VILLAGES[villageId];

    const box = document.createElement('div');
    box.className = 'ai-reveal-spotlight';
    box.innerHTML = `
      <div class="ai-reveal-spotlight__ribbon">Rakip Lider Gücü Kullandı</div>
      <div class="ai-reveal-spotlight__card" style="flex-direction:column;gap:8px;padding:10px 14px;min-width:190px;background:rgba(18,12,8,0.72);border:1.5px solid var(--brass);border-radius:10px;">
        <img src="${escapeHtml(v?.portrait || '')}" alt="${escapeHtml(v?.name || '')}" style="width:82px;height:82px;border-radius:50%;object-fit:cover;border:2px solid var(--brass-light);" />
        <strong style="font-family:var(--font-display);font-size:0.95rem;color:var(--brass-bright);">${escapeHtml(heroPower?.name || '')}</strong>
        <span style="font-size:0.84rem;color:var(--ink-warm);text-align:center;">${escapeHtml(heroPower?.description || '')}</span>
      </div>
      <div class="ai-reveal-spotlight__caption">${escapeHtml(captionText)}</div>
    `;
    spotlightHost.appendChild(box);

    await sleep(holdMs);
    if (destroyed) return;
    box.classList.add('is-leaving');
    await sleep(Math.round(220 * speedScale()));
    if (!destroyed) clearSpotlight();
  }

  // =========================================================================
  // PLAYER CHOREOGRAPHED ACTIONS (WITH VFX!)
  // =========================================================================

  async function runPlayerPlayCard(instanceId, targetObj, sourceRect) {
    if (isAnimating || state.activeSide !== 'player' || state.winner) return;
    const handItem = state.players.player.hand.find((h) => h.instanceId === instanceId);
    const card = handItem ? getCard(handItem.cardId) : null;
    if (!card) return;

    isAnimating = true;
    hideHoverInspector();
    const snap = captureBoardSnapshot();

    try {
      if (card.type === 'spell') {
        const targetRects = computeSpellTargetRects(snap, card, 'player', targetObj);
        const casterRect = sourceRect || snap.heroRects.player;
        await playSpellVfx(vfxStage, card.id, 'player', casterRect, targetRects, speedScale());
      }
      if (destroyed) return;

      const res = playCard(state, 'player', instanceId, targetObj);
      if (res && res.ok === false) {
        sound.playDeny();
        if (res.error) showToast(res.error, 'warn');
        renderBoard();
        return;
      }

      stats.cardsPlayedByPlayer += 1;
      if (card.type !== 'spell') sound.playWoodThud();

      const evs = [...(state.events || [])];
      renderBoard();
      triggerPostMutationBoardVfx(snap, evs);
      processEventsAndFeedback(evs, snap);
      checkVictory();
    } finally {
      isAnimating = false;
      if (!destroyed) renderBoard();
    }
  }

  async function runPlayerAttack(attackerId, targetObj) {
    if (isAnimating || state.activeSide !== 'player' || state.winner) return;
    isAnimating = true;
    hideHoverInspector();

    const snap = captureBoardSnapshot();
    const attackerEl = findEntityEl('player', attackerId === 'hero' ? 'hero' : 'minion', attackerId);
    const targetEl = findEntityEl(targetObj.side, targetObj.type, targetObj.id);

    const attackerMinion =
      attackerId === 'hero' ? null : state.players.player.board.find((m) => m.instanceId === attackerId);
    const atkPower = attackerMinion
      ? attackerMinion.attack
      : (state.players.player.weapon?.attack || 0) + (state.players.player.heroAttackThisTurn || 0);

    try {
      await playAttackLungeVfx(vfxStage, attackerEl, targetEl, {
        heavy: atkPower >= 4,
        speed: speedScale(),
      });
      if (destroyed) return;

      const res = attack(state, 'player', attackerId, targetObj);
      if (res && res.ok === false) {
        sound.playDeny();
        if (res.error) showToast(res.error, 'warn');
        renderBoard();
        return;
      }

      stats.attacksByPlayer += 1;
      const evs = [...(state.events || [])];
      renderBoard();
      triggerPostMutationBoardVfx(snap, evs);
      processEventsAndFeedback(evs, snap);
      checkVictory();
    } finally {
      isAnimating = false;
      if (!destroyed) renderBoard();
    }
  }

  async function runPlayerHeroPower(targetObj) {
    if (isAnimating || state.activeSide !== 'player' || state.winner) return;
    isAnimating = true;
    hideHoverInspector();
    const snap = captureBoardSnapshot();
    const villageId = state.players.player.village;

    try {
      const targetRect = getTargetRectFromSnapshot(snap, targetObj);
      await playHeroPowerVfx(vfxStage, villageId, 'player', snap.heroPowerRects.player, targetRect, speedScale());
      if (destroyed) return;

      const res = useHeroPower(state, 'player', targetObj);
      if (res && res.ok === false) {
        sound.playDeny();
        if (res.error) showToast(res.error, 'warn');
        renderBoard();
        return;
      }

      stats.heroPowersUsed += 1;
      const evs = [...(state.events || [])];
      renderBoard();
      triggerPostMutationBoardVfx(snap, evs);
      processEventsAndFeedback(evs, snap);
      checkVictory();
    } finally {
      isAnimating = false;
      if (!destroyed) renderBoard();
    }
  }

  // =========================================================================
  // PLAYER CLICK HANDLERS
  // =========================================================================

  function executeTargetedAction(targetObj) {
    if (!targeting || isAnimating || state.activeSide !== 'player' || state.winner) return;
    const pending = targeting;
    targeting = null;
    clearTargetingArrow();

    if (pending.kind === 'card') {
      runPlayerPlayCard(pending.sourceId, targetObj, pending.sourceRect?.rawRect || null);
    } else if (pending.kind === 'attack') {
      runPlayerAttack(pending.sourceId, targetObj);
    } else if (pending.kind === 'heroPower') {
      runPlayerHeroPower(targetObj);
    }
  }

  function handleHandCardClick(e, card, handItem, cardEl) {
    e.stopPropagation();
    if (state.activeSide !== 'player' || aiThinking || isAnimating || state.winner) return;

    if (targeting && targeting.kind === 'card' && targeting.sourceId === handItem.instanceId) {
      cancelTargeting();
      return;
    }

    if (!canPlayCard(state, 'player', handItem.instanceId)) {
      sound.playDeny();
      const player = state.players.player;
      if ((handItem.cost ?? card.cost) > player.chakra) {
        showToast('Yeterli Çakra yok.', 'warn', 1800);
      } else if (card.type === 'minion' && player.board.length >= 7) {
        showToast('Saha dolu (en fazla 7 Shinobi).', 'warn', 2000);
      } else {
        showToast('Bu kart şu an oynanamaz.', 'warn', 1800);
      }
      return;
    }

    const targetInfo = getValidTargets(state, 'player', { kind: 'card', instanceId: handItem.instanceId });
    if (targetInfo && targetInfo.requiresTarget) {
      if (!targetInfo.targets || targetInfo.targets.length === 0) {
        if (card.type === 'minion') {
          runPlayerPlayCard(handItem.instanceId, null, cardEl.getBoundingClientRect());
        } else {
          sound.playDeny();
          showToast('Bu Jutsu için geçerli bir hedef yok.', 'warn', 2000);
        }
        return;
      }
      beginTargeting('card', handItem.instanceId, cardEl, targetInfo.targets);
      return;
    }

    targeting = null;
    clearTargetingArrow();
    runPlayerPlayCard(handItem.instanceId, null, cardEl.getBoundingClientRect());
  }

  function handleMinionClick(e, side, minion, el) {
    e.stopPropagation();
    if (state.winner || isAnimating) return;

    if (targeting) {
      if (isTargetValid(side, 'minion', minion.instanceId)) {
        executeTargetedAction({ side, type: 'minion', id: minion.instanceId });
        return;
      }
      if (targeting.kind === 'attack' && targeting.sourceId === minion.instanceId) {
        cancelTargeting();
        return;
      }
    }

    if (state.activeSide !== 'player' || aiThinking) return;

    if (side === 'player') {
      if (canAttack(state, 'player', minion.instanceId)) {
        const info = getValidTargets(state, 'player', { kind: 'attack', attackerId: minion.instanceId });
        if (info?.targets?.length > 0) {
          beginTargeting('attack', minion.instanceId, el, info.targets);
        } else {
          sound.playDeny();
          showToast('Saldırabilecek geçerli hedef yok.', 'warn', 1800);
        }
      } else {
        sound.playDeny();
        if (minion.frozen) {
          showToast('Bu Shinobi Genjutsu altında, bu tur saldıramaz.', 'warn', 2000);
        } else if (minion.summoningSickness) {
          showToast('Yeni çağrılan Shinobi bir sonraki tur saldırabilir.', 'info', 2000);
        } else if (minion.attack <= 0) {
          showToast('0 saldırı gücüne sahip birim saldıramaz.', 'info', 1800);
        } else {
          showToast('Bu Shinobi bu tur saldırısını tamamladı.', 'info', 1800);
        }
      }
    }
  }

  function handleHeroClick(e, side, el) {
    e.stopPropagation();
    if (state.winner || isAnimating) return;

    if (targeting) {
      if (isTargetValid(side, 'hero', 'hero')) {
        executeTargetedAction({ side, type: 'hero', id: 'hero' });
        return;
      }
      if (side === 'player' && targeting.kind === 'attack' && targeting.sourceId === 'hero') {
        cancelTargeting();
        return;
      }
    }

    if (state.activeSide !== 'player' || aiThinking) return;

    if (side === 'player' && canAttack(state, 'player', 'hero')) {
      const info = getValidTargets(state, 'player', { kind: 'attack', attackerId: 'hero' });
      if (info?.targets?.length > 0) {
        beginTargeting('attack', 'hero', el, info.targets);
      }
    }
  }

  function handleHeroPowerClick(e, btnEl) {
    e.stopPropagation();
    if (state.activeSide !== 'player' || aiThinking || isAnimating || state.winner) return;

    if (targeting && targeting.kind === 'heroPower') {
      cancelTargeting();
      return;
    }

    if (!canUseHeroPower(state, 'player')) {
      sound.playDeny();
      const p = state.players.player;
      const v = VILLAGES[p.village];
      if (p.heroPowerUsed) {
        showToast('Lider Gücü her turda bir kez kullanılabilir.', 'info', 1800);
      } else if (p.chakra < (v?.heroPower?.cost ?? 2)) {
        showToast('Lider Gücü için yeterli Çakra yok.', 'warn', 1800);
      } else {
        showToast('Lider Gücü şu an kullanılamıyor (saha dolu olabilir).', 'warn', 2000);
      }
      return;
    }

    const info = getValidTargets(state, 'player', { kind: 'heroPower' });
    if (info && info.requiresTarget) {
      if (!info.targets || info.targets.length === 0) {
        sound.playDeny();
        showToast('Geçerli hedef yok.', 'warn');
        return;
      }
      beginTargeting('heroPower', 'heroPower', btnEl, info.targets);
      return;
    }

    targeting = null;
    clearTargetingArrow();
    runPlayerHeroPower(null);
  }

  function handleEndTurn() {
    if (state.activeSide !== 'player' || aiThinking || isAnimating || state.winner) return;
    cancelTargeting(true);
    sound.playWaxSeal();

    const snap = captureBoardSnapshot();
    endTurn(state);
    const evs = [...(state.events || [])];
    renderBoard();
    processEventsAndFeedback(evs, snap);

    if (checkVictory()) return;

    if (state.activeSide === 'ai') {
      const oppName = VILLAGES[state.players.ai.village]?.shortName || 'Rakip';
      showTurnBanner('RAKİP SIRASI', `${oppName} hamle hazırlıyor`);
      runAiTurnSequence();
    }
  }

  // =========================================================================
  // SLOW READABLE AI TURN CHOREOGRAPHY (planAiTurnStep + executeAiAction)
  // =========================================================================

  async function runAiTurnSequence() {
    if (destroyed || state.winner || state.activeSide !== 'ai') return;
    aiThinking = true;
    aiActionBanner = 'Rakip düşünüyor...';
    renderBoard();

    await sleep(Math.round(520 * speedScale()));

    const MAX_AI_STEPS = 36;
    for (let step = 0; step < MAX_AI_STEPS; step += 1) {
      if (destroyed || state.winner || state.activeSide !== 'ai') break;

      const plan = planAiTurnStep(state);

      if (!plan || plan.done || plan.kind === 'end_turn') {
        aiActionBanner = plan?.actionText || 'Rakip turunu bitiriyor...';
        renderBoard();
        await sleep(Math.round(280 * speedScale()));
        if (destroyed) return;
        const endSnap = captureBoardSnapshot();
        executeAiAction(state, plan);
        const endEvs = [...(state.events || [])];
        aiThinking = false;
        aiActionBanner = '';
        renderBoard();
        processEventsAndFeedback(endEvs, endSnap);
        if (!checkVictory()) {
          sound.playCardRustle();
          showTurnBanner('SENİN SIRAN', `Tur ${state.turn} · ${state.players.player.chakra} Çakra`);
        }
        return;
      }

      if (plan.kind === 'play_card') {
        const card = plan.card || getCard(plan.cardId);
        const ribbon =
          card?.type === 'spell'
            ? 'Rakip Büyü Yaptı'
            : card?.type === 'weapon'
            ? 'Rakip Silah Kuşandı'
            : 'Rakip Shinobi Çağırdı';

        aiActionBanner = plan.label || `${ribbon}: ${card?.name || ''}`;
        renderBoard();

        // Telegraph target if spell/battlecry targets something on board
        const telTargetEl = plan.target ? findEntityEl(plan.target.side, plan.target.type, plan.target.id) : null;
        if (telTargetEl) telTargetEl.classList.add('vfx-telegraph-target');

        // Dramatic Card Reveal Spotlight
        await showAiCardSpotlight(card, ribbon, plan.label || card?.name || '', Math.round(1250 * speedScale()));
        if (telTargetEl) telTargetEl.classList.remove('vfx-telegraph-target');
        if (destroyed) return;

        const snap = captureBoardSnapshot();
        if (card?.type === 'spell') {
          const targetRects = computeSpellTargetRects(snap, card, 'ai', plan.target);
          await playSpellVfx(vfxStage, card.id, 'ai', snap.heroRects.ai, targetRects, speedScale());
          if (destroyed) return;
        }

        const res = executeAiAction(state, plan);
        if (card?.type !== 'spell') sound.playWoodThud();
        const evs = [...(state.events || [])];
        renderBoard();
        triggerPostMutationBoardVfx(snap, evs);
        processEventsAndFeedback(evs, snap);

        if (checkVictory() || res?.done) {
          aiThinking = false;
          aiActionBanner = '';
          renderBoard();
          return;
        }
        await sleep(Math.round(450 * speedScale()));
        continue;
      }

      if (plan.kind === 'attack') {
        aiActionBanner = plan.label || `${plan.attackerName} saldırıyor!`;
        renderBoard();

        const attackerEl = findEntityEl('ai', plan.attackerIsHero ? 'hero' : 'minion', plan.attackerId);
        const targetEl = plan.target ? findEntityEl(plan.target.side, plan.target.type, plan.target.id) : null;

        if (attackerEl) attackerEl.classList.add('vfx-telegraph-source');
        if (targetEl) targetEl.classList.add('vfx-telegraph-target');
        sound.playClick();

        await sleep(Math.round(360 * speedScale()));
        if (attackerEl) attackerEl.classList.remove('vfx-telegraph-source');
        if (targetEl) targetEl.classList.remove('vfx-telegraph-target');
        if (destroyed) return;

        const snap = captureBoardSnapshot();
        const atkMinion = plan.attackerIsHero
          ? null
          : state.players.ai.board.find((m) => m.instanceId === plan.attackerId);
        const atkPower = atkMinion
          ? atkMinion.attack
          : (state.players.ai.weapon?.attack || 0) + (state.players.ai.heroAttackThisTurn || 0);

        await playAttackLungeVfx(vfxStage, attackerEl, targetEl, {
          heavy: atkPower >= 4,
          speed: speedScale(),
        });
        if (destroyed) return;

        const res = executeAiAction(state, plan);
        const evs = [...(state.events || [])];
        renderBoard();
        triggerPostMutationBoardVfx(snap, evs);
        processEventsAndFeedback(evs, snap);

        if (checkVictory() || res?.done) {
          aiThinking = false;
          aiActionBanner = '';
          renderBoard();
          return;
        }
        await sleep(Math.round(480 * speedScale()));
        continue;
      }

      if (plan.kind === 'hero_power') {
        aiActionBanner = plan.label || `Rakip ${plan.heroPower?.name || 'Lider Gücü'} kullandı`;
        renderBoard();

        const telTargetEl = plan.target ? findEntityEl(plan.target.side, plan.target.type, plan.target.id) : null;
        if (telTargetEl) telTargetEl.classList.add('vfx-telegraph-target');

        await showAiHeroPowerSpotlight(
          plan.villageId,
          plan.heroPower,
          aiActionBanner,
          Math.round(800 * speedScale())
        );
        if (telTargetEl) telTargetEl.classList.remove('vfx-telegraph-target');
        if (destroyed) return;

        const snap = captureBoardSnapshot();
        const targetRect = getTargetRectFromSnapshot(snap, plan.target);
        await playHeroPowerVfx(vfxStage, plan.villageId, 'ai', snap.heroPowerRects.ai, targetRect, speedScale());
        if (destroyed) return;

        const res = executeAiAction(state, plan);
        const evs = [...(state.events || [])];
        renderBoard();
        triggerPostMutationBoardVfx(snap, evs);
        processEventsAndFeedback(evs, snap);

        if (checkVictory() || res?.done) {
          aiThinking = false;
          aiActionBanner = '';
          renderBoard();
          return;
        }
        await sleep(Math.round(420 * speedScale()));
      }
    }

    // Safety fallback if loop capped out
    if (!destroyed && !state.winner && state.activeSide === 'ai') {
      endTurn(state);
    }
    aiThinking = false;
    aiActionBanner = '';
    if (!destroyed) {
      renderBoard();
      checkVictory();
    }
  }

  // =========================================================================
  // VISUAL HISTORY POPOVER & BOARD HIGHLIGHTING
  // =========================================================================

  function clearHistoryHighlights() {
    arenaHost.querySelectorAll('.is-history-highlight').forEach((el) => el.classList.remove('is-history-highlight'));
    arenaHost.querySelectorAll('.history-tile.is-active').forEach((el) => el.classList.remove('is-active'));
  }

  function hideHistoryPopover() {
    historyPopover.classList.add('is-hidden');
    historyPopover.setAttribute('aria-hidden', 'true');
    clearHistoryHighlights();
  }

  function highlightEntitiesForHistoryEntry(entry) {
    if (!entry) return;
    const highlight = (side, entityType, instanceId) => {
      const el = findEntityEl(side, entityType, instanceId);
      if (el) el.classList.add('is-history-highlight');
    };

    if (entry.actor) {
      if (entry.actor.entityType === 'hero') {
        highlight(entry.side, 'hero', 'hero');
      } else if (entry.actor.instanceId) {
        highlight(entry.side, 'minion', entry.actor.instanceId);
      }
    }

    for (const eff of entry.effects || []) {
      highlight(eff.side, eff.entityType, eff.instanceId);
    }
    for (const s of entry.summoned || []) {
      highlight(s.side, 'minion', s.instanceId);
    }
  }

  function showHistoryPopover(entry, tileEl) {
    if (!entry || !tileEl) return;
    hideHoverInspector();
    clearHistoryHighlights();
    tileEl.classList.add('is-active');
    highlightEntitiesForHistoryEntry(entry);

    const kindMeta = getKindMeta(entry.kind);
    const sideLabel = entry.side === 'player' ? 'Senin Hamlen' : 'Rakip Hamlesi';

    const effectsHtml = (entry.effects || [])
      .map((eff) => {
        const deltas = [];
        if (eff.damageTaken > 0) {
          deltas.push(`<span class="history-popover__delta history-popover__delta--dmg">-${eff.damageTaken}</span>`);
        }
        if (eff.counterDamage > 0) {
          deltas.push(`<span class="history-popover__delta history-popover__delta--dmg">Karşı -${eff.counterDamage}</span>`);
        }
        if (eff.healed > 0) {
          deltas.push(`<span class="history-popover__delta history-popover__delta--heal">+${eff.healed} Can</span>`);
        }
        if (eff.armorGained > 0) {
          deltas.push(`<span class="history-popover__delta history-popover__delta--armor">+${eff.armorGained} Zırh</span>`);
        }
        if (eff.buffText) {
          deltas.push(`<span class="history-popover__delta history-popover__delta--buff">${escapeHtml(eff.buffText)}</span>`);
        }
        if (eff.frozen) {
          deltas.push(`<span class="history-popover__delta history-popover__delta--freeze">Genjutsu</span>`);
        }
        if (eff.silenced) {
          deltas.push(`<span class="history-popover__delta history-popover__delta--freeze">Susturuldu</span>`);
        }
        if (eff.bounced) {
          deltas.push(`<span class="history-popover__delta history-popover__delta--buff">Ele Döndü</span>`);
        }
        if (eff.killed) {
          deltas.push(`<span class="history-popover__delta history-popover__delta--kill">☠ Öldü</span>`);
        }
        if (eff.attackerKilled) {
          deltas.push(`<span class="history-popover__delta history-popover__delta--kill">☠ Saldıran Öldü</span>`);
        }

        return `
          <div class="history-popover__row">
            <img class="history-popover__row-img" src="${escapeHtml(eff.art || '')}" alt="${escapeHtml(eff.name || '')}" />
            <span class="history-popover__row-name">${escapeHtml(eff.name || '')}</span>
            <div class="history-popover__deltas">${deltas.join('')}</div>
          </div>
        `;
      })
      .join('');

    const summonedHtml = (entry.summoned || [])
      .map(
        (s) => `
        <div class="history-popover__row">
          <img class="history-popover__row-img" src="${escapeHtml(s.art || '')}" alt="${escapeHtml(s.name || '')}" />
          <span class="history-popover__row-name">${escapeHtml(s.name || '')}</span>
          <div class="history-popover__deltas">
            <span class="history-popover__delta history-popover__delta--buff">${s.attack}/${s.health}</span>
          </div>
        </div>
      `
      )
      .join('');

    const killsHtml = (entry.kills || [])
      .map(
        (k) => `
        <div class="history-kill-banner">
          <div class="history-kill-banner__unit">
            <img class="history-kill-banner__img" src="${escapeHtml(k.killerArt || '')}" alt="${escapeHtml(k.killerName || '')}" />
            <span class="history-kill-banner__name">${escapeHtml(k.killerName || '')}</span>
          </div>
          <span class="history-kill-banner__arrow">☠️ ÖLDÜRDÜ →</span>
          <div class="history-kill-banner__unit">
            <img class="history-kill-banner__img history-kill-banner__img--dead" src="${escapeHtml(k.victimArt || '')}" alt="${escapeHtml(k.victimName || '')}" />
            <span class="history-kill-banner__name">${escapeHtml(k.victimName || '')}</span>
          </div>
        </div>
      `
      )
      .join('');

    const actorStatsStr =
      entry.actor.attack > 0 || entry.actor.health > 0
        ? ` · ${entry.actor.attack}/${entry.actor.health}`
        : entry.actor.cost > 0
        ? ` · ${entry.actor.cost} Çakra`
        : '';

    historyPopover.innerHTML = `
      <div class="history-popover__header">
        <span>Tur ${entry.turn} · ${sideLabel}</span>
        <span>${kindMeta.icon} ${kindMeta.label}</span>
      </div>
      <div class="history-popover__actor">
        <img class="history-popover__thumb" src="${escapeHtml(entry.actor.art || '')}" alt="${escapeHtml(entry.actor.name || '')}" />
        <div class="history-popover__actor-info">
          <div class="history-popover__actor-name">${escapeHtml(entry.actor.name || '')}${escapeHtml(actorStatsStr)}</div>
          <div class="history-popover__summary">${escapeHtml(entry.summary || '')}</div>
        </div>
      </div>
      ${
        effectsHtml
          ? `<div class="history-popover__section-title">Etkilenen Hedefler</div>
             <div class="history-popover__targets">${effectsHtml}</div>`
          : ''
      }
      ${
        summonedHtml
          ? `<div class="history-popover__section-title">Çağrılan Birimler</div>
             <div class="history-popover__targets">${summonedHtml}</div>`
          : ''
      }
      ${
        killsHtml
          ? `<div class="history-popover__section-title">Öldürme Kaydı</div>
             <div class="history-popover__targets">${killsHtml}</div>`
          : ''
      }
    `;

    historyPopover.classList.remove('is-hidden');
    historyPopover.setAttribute('aria-hidden', 'false');

    // Clamp cleanly to the left of the rail within viewport
    const tileRect = tileEl.getBoundingClientRect();
    const popBox = historyPopover.getBoundingClientRect();
    const pad = 12;
    const popW = popBox.width || 326;
    const popH = popBox.height || 220;

    const left = Math.max(pad, tileRect.left - popW - 12);
    let top = tileRect.top + tileRect.height / 2 - popH / 2;
    if (top + popH > window.innerHeight - pad) top = window.innerHeight - popH - pad;
    if (top < pad) top = pad;

    historyPopover.style.left = `${Math.round(left)}px`;
    historyPopover.style.top = `${Math.round(top)}px`;
  }

  // =========================================================================
  // VICTORY / DEFEAT MODAL
  // =========================================================================

  function checkVictory() {
    if (!state.winner || victoryShown) return Boolean(state.winner);
    victoryShown = true;
    aiThinking = false;
    isAnimating = false;
    targeting = null;
    clearTargetingArrow();
    clearSpotlight();
    hideHistoryPopover();

    const isVictory = state.winner === 'player';
    sound.playVictoryGong(isVictory);

    const pVillage = VILLAGES[state.players.player.village];
    const aiV = VILLAGES[state.players.ai.village];

    const bodyNode = document.createElement('div');
    bodyNode.className = 'victory-modal-content';
    bodyNode.innerHTML = `
      <div class="victory-crest ${isVictory ? 'is-victory' : 'is-defeat'}">
        <div class="wax-seal victory-seal">${isVictory ? '勝' : '敗'}</div>
        <h3>${isVictory ? 'Zafer! Savaş Masasının Hakimi Sensin' : 'Yenilgi — Shinobi Düşer, İrade Kalır'}</h3>
        <p>${
          isVictory
            ? `${escapeHtml(pVillage?.name || 'Köyün')}, ${escapeHtml(aiV?.name || 'rakip köye')} karşı üstünlük sağladı.`
            : `${escapeHtml(aiV?.name || 'Rakip köy')} bu düelloyu kazandı.`
        }</p>
      </div>

      <div class="victory-stats-grid">
        <div class="victory-stat">
          <span class="victory-stat__label">Toplam Tur</span>
          <strong class="victory-stat__val">${state.turn}</strong>
        </div>
        <div class="victory-stat">
          <span class="victory-stat__label">Kalan Can</span>
          <strong class="victory-stat__val">${Math.max(0, state.players.player.health)} HP${
            state.players.player.armor > 0 ? ` (+${state.players.player.armor})` : ''
          }</strong>
        </div>
        <div class="victory-stat">
          <span class="victory-stat__label">Oynanan Kart</span>
          <strong class="victory-stat__val">${state.stats?.player?.cardsPlayed ?? stats.cardsPlayedByPlayer}</strong>
        </div>
        <div class="victory-stat">
          <span class="victory-stat__label">Verilen Hasar</span>
          <strong class="victory-stat__val">${state.stats?.player?.damageDealt ?? stats.damageDealtByPlayer}</strong>
        </div>
      </div>

      <div class="victory-actions">
        <button type="button" class="btn btn-primary" id="vic-btn-rematch">Tekrar Oyna</button>
        <button type="button" class="btn btn-brass" id="vic-btn-deckbuilder">Deste Kurucu</button>
        <button type="button" class="btn btn-ghost" id="vic-btn-menu">Ana Menü</button>
      </div>
    `;

    bodyNode.querySelector('#vic-btn-rematch')?.addEventListener('click', () => {
      sound.playWaxSeal();
      closeModal();
      actions.rematch();
    });
    bodyNode.querySelector('#vic-btn-deckbuilder')?.addEventListener('click', () => {
      sound.playClick();
      closeModal();
      actions.navigate('deckbuilder', { village: playerVillage });
    });
    bodyNode.querySelector('#vic-btn-menu')?.addEventListener('click', () => {
      sound.playClick();
      closeModal();
      actions.navigate('select');
    });

    openModal({
      title: isVictory ? 'ZAFER' : 'YENİLGİ',
      subtitle: `${pVillage?.shortName || ''} vs ${aiV?.shortName || ''}`,
      bodyNode,
      maxWidth: 520,
      dismissible: false,
    });

    return true;
  }

  function hasAnyPlayerActionAvailable() {
    if (state.activeSide !== 'player' || aiThinking || isAnimating || state.winner) return false;
    const p = state.players.player;
    if (p.hand.some((h) => canPlayCard(state, 'player', h.instanceId))) return true;
    if (canUseHeroPower(state, 'player')) return true;
    if (canAttack(state, 'player', 'hero')) return true;
    if (p.board.some((m) => canAttack(state, 'player', m.instanceId))) return true;
    return false;
  }

  // =========================================================================
  // RENDERING THE 100VH WAR TABLE ARENA + VISUAL HISTORY RAIL
  // =========================================================================

  function renderHeroSection(side) {
    const p = state.players[side];
    const v = VILLAGES[p.village];
    const isPlayer = side === 'player';
    const heroValidTarget = isTargetValid(side, 'hero', 'hero');
    const heroCanAtk = isPlayer && state.activeSide === 'player' && !aiThinking && !isAnimating && canAttack(state, 'player', 'hero');
    const heroSelected = targeting && targeting.kind === 'attack' && targeting.sourceId === 'hero' && isPlayer;
    const hpUsable = isPlayer && state.activeSide === 'player' && !aiThinking && !isAnimating && canUseHeroPower(state, 'player');
    const hpSelected = targeting && targeting.kind === 'heroPower' && isPlayer;
    const totalHeroAtk = (p.weapon?.attack || 0) + (p.heroAttackThisTurn || 0);

    const chakraSealsHtml = Array.from({ length: 10 }, (_, idx) => {
      const n = idx + 1;
      const cls = n <= p.chakra ? 'is-full' : n <= p.maxChakra ? 'is-spent' : 'is-locked';
      return `<span class="chakra-orb ${cls}" aria-hidden="true"></span>`;
    }).join('');

    const weaponHtml = p.weapon
      ? `
        <div class="hero-weapon" title="${escapeHtml(p.weapon.name)}: ${p.weapon.attack} Saldırı / ${p.weapon.durability} Dayanıklılık">
          <img src="${escapeHtml(p.weapon.art)}" alt="${escapeHtml(p.weapon.name)}" class="hero-weapon__img" draggable="false" />
          <span class="hero-weapon__label">${escapeHtml(p.weapon.name)}</span>
          <span class="hero-weapon__atk">${p.weapon.attack}</span>
          <span class="hero-weapon__dur">${p.weapon.durability}</span>
        </div>
      `
      : `<div class="hero-weapon hero-weapon--empty" title="Silah Yok"><span>⚔</span></div>`;

    const hpBadgeHtml = `
      <button
        type="button"
        class="hero-power-btn ${hpUsable ? 'is-usable' : ''} ${p.heroPowerUsed ? 'is-used' : ''} ${hpSelected ? 'is-selected' : ''}"
        data-hero-power="${side}"
        title="${escapeHtml(v?.heroPower?.name || '')} (${v?.heroPower?.cost ?? 2} Çakra): ${escapeHtml(v?.heroPower?.description || '')}"
        ${isPlayer ? '' : 'disabled'}
      >
        <span class="hero-power-btn__cost">${v?.heroPower?.cost ?? 2}</span>
        <span class="hero-power-btn__emblem">${escapeHtml(v?.emblem || '印')}</span>
        <span class="hero-power-btn__name">${escapeHtml(v?.heroPower?.name || 'Lider Gücü')}</span>
      </button>
    `;

    return `
      <div class="hero-cluster hero-cluster--${side}" data-village="${escapeHtml(p.village)}">
        ${weaponHtml}
        <div
          class="hero-medallion ${heroValidTarget ? 'hero-medallion--valid-target' : ''} ${heroCanAtk ? 'hero-medallion--can-attack' : ''} ${heroSelected ? 'hero-medallion--selected' : ''} ${p.heroFrozen ? 'hero-medallion--frozen' : ''}"
          data-side="${side}"
          data-entity-type="hero"
          title="${escapeHtml(v?.name || '')} (${escapeHtml(v?.leaderTitle || '')})${heroCanAtk ? ' — Saldırmak için tıkla' : ''}"
        >
          <div class="hero-medallion__portrait-wrap">
            <img src="${escapeHtml(v?.portrait || '')}" alt="${escapeHtml(v?.name || '')}" class="hero-medallion__portrait" draggable="false" />
            ${p.heroFrozen ? '<div class="hero-medallion__frozen-tag">Genjutsu</div>' : ''}
          </div>
          <div class="hero-medallion__plate">
            <span class="hero-medallion__name">${escapeHtml(v?.shortName || p.village)}</span>
            <span class="hero-medallion__title">${escapeHtml(v?.leaderTitle || '')}</span>
          </div>
          ${totalHeroAtk > 0 ? `<div class="hero-stat hero-stat--atk" title="Kahraman Saldırısı">${totalHeroAtk}</div>` : ''}
          ${p.armor > 0 ? `<div class="hero-stat hero-stat--armor" title="Zırh">${p.armor}</div>` : ''}
          <div class="hero-stat hero-stat--hp ${p.health < p.maxHealth ? 'is-damaged' : ''}" title="Can">${p.health}</div>
        </div>
        ${hpBadgeHtml}
        <div class="hero-meta-stack">
          <div class="chakra-bar" title="Çakra: ${p.chakra} / ${p.maxChakra}">
            <div class="chakra-bar__text"><strong>${p.chakra}</strong><span>/${p.maxChakra}</span></div>
            <div class="chakra-bar__orbs">${chakraSealsHtml}</div>
          </div>
          <div class="hero-counters-row">
            <div class="deck-counter" title="Destede kalan kart: ${p.deck.length}">
              <span class="deck-counter__icon">巻</span>
              <span>Deste: <strong>${p.deck.length}</strong></span>
              ${p.fatigue > 0 ? `<span class="deck-counter__fatigue" title="Yorgunluk Hasarı">!${p.fatigue}</span>` : ''}
            </div>
            <div class="hand-counter" title="Elindeki Kart Sayısı: ${p.hand.length} / 10">
              <span class="hand-counter__icon">札</span>
              <span>El: <strong>${p.hand.length}</strong>/10</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderBoard() {
    if (destroyed) return;
    hideHoverInspector();
    hideHistoryPopover();

    const pPlayer = state.players.player;
    const pAi = state.players.ai;
    const isPlayerTurn = state.activeSide === 'player' && !aiThinking && !isAnimating;
    const playerSpellBonus = getSpellDamage ? getSpellDamage(state, 'player') : 0;
    const noActionsLeft = isPlayerTurn && !hasAnyPlayerActionAvailable();

    const aiHandBacksHtml = pAi.hand
      .map((_, i) => {
        const count = pAi.hand.length;
        const mid = (count - 1) / 2;
        const rot = (i - mid) * -2.8;
        return `<div class="shinobi-card-back opp-hand-card" style="--card-rot:${rot.toFixed(1)}deg" title="Rakip Elinde ${count} Kart"></div>`;
      })
      .join('');

    // Visual History Rail tiles (newest at top so latest action is always immediately visible!)
    const historyEntries = [...(state.history || [])].reverse();
    const historyTilesHtml =
      historyEntries.length > 0
        ? historyEntries
            .map((entry) => {
              const kindMeta = getKindMeta(entry.kind);
              const hasKill = Array.isArray(entry.kills) && entry.kills.length > 0;
              return `
                <button
                  type="button"
                  class="history-tile history-tile--${escapeHtml(entry.side)} history-tile--kind-${escapeHtml(entry.kind)} ${
                    hasKill ? 'history-tile--has-kill' : ''
                  }"
                  data-history-id="${entry.id}"
                  aria-label="Tur ${entry.turn}: ${escapeHtml(entry.summary || entry.actor?.name || '')}"
                >
                  <img class="history-tile__img" src="${escapeHtml(entry.actor?.art || '')}" alt="${escapeHtml(entry.actor?.name || '')}" draggable="false" />
                  <span class="history-tile__turn">T${entry.turn}</span>
                  <span class="history-tile__badge" aria-hidden="true">${kindMeta.icon}</span>
                  ${hasKill ? '<span class="history-tile__kill-pip" title="Öldürme">☠</span>' : ''}
                </button>
              `;
            })
            .join('')
        : '<div class="history-rail__empty">İlk hamle bekleniyor</div>';

    arenaHost.innerHTML = `
      <div class="battle-arena ${logCollapsed ? 'is-log-collapsed' : ''} ${targeting ? 'is-targeting' : ''} ${isAnimating ? 'is-animating' : ''}">
        <div class="battle-stage">
          <!-- TOP ZONE: Opponent Hand + Opponent Hero + Utility Toolbar -->
          <header class="battle-zone battle-zone--top">
            <div class="opp-hand-wrap" aria-label="Rakip eli (${pAi.hand.length} kart)">
              <div class="opp-hand-fan">${aiHandBacksHtml}</div>
              <span class="opp-hand-count" title="Rakibin Elindeki Kart Sayısı: ${pAi.hand.length} / 10">Rakip Eli: ${pAi.hand.length} / 10</span>
            </div>

            ${renderHeroSection('ai')}

            <div class="battle-toolbar">
              <button type="button" class="btn btn-ghost btn-sm btn-speed ${aiSpeed === 2 ? 'is-fast' : ''}" id="battle-btn-speed" title="Animasyon ve Rakip Hızı">
                Hız: ${aiSpeed}x
              </button>
              <button type="button" class="btn btn-ghost btn-sm" id="battle-btn-glossary" title="Mekanikler Sözlüğü">Sözlük</button>
              <button type="button" class="btn btn-ghost btn-sm btn-icon" id="battle-btn-mute" title="${
                sound.isMuted() ? 'Sesi Aç' : 'Sesi Kapat'
              }">${sound.isMuted() ? '🔇' : '🔊'}</button>
              <button type="button" class="btn btn-ghost btn-sm" id="battle-btn-toggle-log" title="Geçmiş Şeridini Aç/Kapat">
                ${logCollapsed ? 'Geçmiş ◂' : 'Geçmiş ▸'}
              </button>
              <button type="button" class="btn btn-danger btn-sm" id="battle-btn-menu" title="Menüye Dön veya Teslim Ol">Menü</button>
            </div>
          </header>

          <!-- CENTER ZONE: Stitched Linen War Table Mat (table-bg.jpg) -->
          <main class="battle-table-mat">
            <div class="battle-table-vignette" aria-hidden="true"></div>

            <!-- Enemy 7-Minion Lane -->
            <section class="battle-lane battle-lane--ai" id="lane-ai" aria-label="Rakip sahası">
              ${pAi.board.length === 0 ? '<div class="battle-lane__empty">Rakip sahası boş</div>' : ''}
            </section>

            <!-- Engraved Brass Center Divider + Turn Indicator + End Turn Seal -->
            <div class="battle-center-divider">
              <div class="divider-status-left">
                <span class="turn-pill ${state.activeSide === 'player' ? 'is-player' : 'is-ai'}">
                  <span class="turn-pill__dot"></span>
                  <span>Tur ${state.turn} · ${state.activeSide === 'player' ? 'Senin Sıran' : 'Rakip Sırası'}</span>
                </span>
                ${
                  aiThinking
                    ? `<span class="ai-thinking-pill"><span class="ai-spinner"></span>${escapeHtml(aiActionBanner || 'Rakip hamle yapıyor...')}</span>`
                    : ''
                }
                ${
                  targeting
                    ? `<span class="targeting-hint-pill">Hedef seçin · İptal için Esc veya boşluğa tıkla</span>`
                    : ''
                }
                ${
                  playerSpellBonus > 0
                    ? `<span class="badge" style="border-color:var(--chakra-light);color:var(--parchment-light);">力 +${playerSpellBonus} Çakra Gücü</span>`
                    : ''
                }
              </div>

              <div class="divider-brass-line" aria-hidden="true"></div>

              <button
                type="button"
                id="battle-btn-end-turn"
                class="end-turn-btn ${noActionsLeft ? 'is-ready-hint' : ''} ${state.activeSide !== 'player' ? 'is-opponent-turn' : ''}"
                ${!isPlayerTurn || state.winner ? 'disabled' : ''}
              >
                <span class="end-turn-btn__seal">${state.activeSide === 'player' ? '終' : '待'}</span>
                <span class="end-turn-btn__label">${state.activeSide === 'player' ? 'Turu Bitir' : 'Rakip Sırası'}</span>
              </button>
            </div>

            <!-- Friendly 7-Minion Lane -->
            <section class="battle-lane battle-lane--player" id="lane-player" aria-label="Senin sahan">
              ${pPlayer.board.length === 0 ? '<div class="battle-lane__empty">Elinden bir Shinobi oynayarak sahaya çık</div>' : ''}
            </section>

            <!-- Turn Transition Banner Overlay -->
            <div class="battle-turn-banner" id="battle-turn-banner" aria-hidden="true"></div>
          </main>

          <!-- BOTTOM ZONE: Player Hero + Interactive Fanned Hand -->
          <footer class="battle-zone battle-zone--bottom">
            ${renderHeroSection('player')}
            <div class="player-hand-stage" aria-label="Senin elin (${pPlayer.hand.length} kart)">
              <div class="player-hand-fan" id="player-hand-fan"></div>
            </div>
          </footer>
        </div>

        <!-- RIGHT SIDEBAR: Slim Visual Card-Art History Rail -->
        <aside class="history-rail" id="history-rail" aria-label="Görsel Hamle Geçmişi">
          <div class="history-rail__title">Geçmiş</div>
          ${historyTilesHtml}
        </aside>
      </div>
    `;

    // Mount AI Minions
    const aiLane = arenaHost.querySelector('#lane-ai');
    if (aiLane && pAi.board.length > 0) {
      for (const minion of pAi.board) {
        const token = renderMinionToken(minion, {
          side: 'ai',
          canAttackNow: false,
          isSelected: false,
          isValidTarget: isTargetValid('ai', 'minion', minion.instanceId),
          onClick: (e, m, el) => handleMinionClick(e, 'ai', m, el),
        });
        aiLane.appendChild(token);
      }
    }

    // Mount Player Minions
    const playerLane = arenaHost.querySelector('#lane-player');
    if (playerLane && pPlayer.board.length > 0) {
      for (const minion of pPlayer.board) {
        const canAtk = isPlayerTurn && canAttack(state, 'player', minion.instanceId);
        const isSel = Boolean(targeting && targeting.kind === 'attack' && targeting.sourceId === minion.instanceId);
        const token = renderMinionToken(minion, {
          side: 'player',
          canAttackNow: canAtk,
          isSelected: isSel,
          isValidTarget: isTargetValid('player', 'minion', minion.instanceId),
          onClick: (e, m, el) => handleMinionClick(e, 'player', m, el),
        });
        playerLane.appendChild(token);
      }
    }

    // Mount Player Fanned Hand
    const handFan = arenaHost.querySelector('#player-hand-fan');
    if (handFan) {
      const totalHand = pPlayer.hand.length;
      const mid = (totalHand - 1) / 2;
      const overlapPx = totalHand <= 4 ? -6 : totalHand <= 6 ? -20 : totalHand <= 8 ? -38 : -52;
      handFan.style.setProperty('--hand-overlap', `${overlapPx}px`);

      pPlayer.hand.forEach((handItem, idx) => {
        const card = getCard(handItem.cardId);
        if (!card) return;
        const playable = isPlayerTurn && canPlayCard(state, 'player', handItem.instanceId);
        const selected = Boolean(targeting && targeting.kind === 'card' && targeting.sourceId === handItem.instanceId);

        const slot = document.createElement('div');
        slot.className = `hand-card-slot ${playable ? 'is-playable' : ''} ${selected ? 'is-selected' : ''}`;
        const rot = (idx - mid) * (totalHand > 6 ? 1.8 : 2.3);
        const arcY = Math.abs(idx - mid) * (totalHand > 6 ? 1.4 : 1.8);
        slot.style.setProperty('--fan-rot', `${rot.toFixed(1)}deg`);
        slot.style.setProperty('--fan-y', `${arcY.toFixed(1)}px`);
        slot.style.zIndex = String(10 + idx);

        const cardEl = renderCardElement(card, {
          size: 'sm',
          mode: 'hand',
          playable,
          selected,
          disabled: !playable && !selected,
          costOverride: handItem.cost,
          spellDamageBonus: playerSpellBonus,
          instanceId: handItem.instanceId,
          onClick: (e, c, el) => handleHandCardClick(e, c, handItem, el),
        });

        slot.appendChild(cardEl);
        handFan.appendChild(slot);
      });
    }

    // Bind Hero Medallions
    arenaHost.querySelectorAll('.hero-medallion').forEach((el) => {
      const side = el.dataset.side;
      el.addEventListener('click', (e) => handleHeroClick(e, side, el));
    });

    // Attach weapon hover inspector if weapon equipped
    ['player', 'ai'].forEach((side) => {
      const w = state.players[side].weapon;
      if (!w) return;
      const wCard = getCard(w.cardId);
      const wEl = arenaHost.querySelector(`.hero-cluster--${side} .hero-weapon`);
      if (wCard && wEl) {
        attachInspectorHandlers(wEl, () => ({ card: wCard, runtimeMinion: null }));
      }
    });

    // Bind History Rail Tiles Hover Popover + Board Highlighting
    arenaHost.querySelectorAll('.history-tile').forEach((tile) => {
      const id = Number(tile.dataset.historyId);
      const entry = (state.history || []).find((h) => h.id === id);
      if (!entry) return;
      tile.addEventListener('pointerenter', () => showHistoryPopover(entry, tile));
      tile.addEventListener('pointerleave', () => hideHistoryPopover());
      tile.addEventListener('focus', () => showHistoryPopover(entry, tile));
      tile.addEventListener('blur', () => hideHistoryPopover());
    });

    // Bind Player Hero Power
    const playerHpBtn = arenaHost.querySelector('[data-hero-power="player"]');
    playerHpBtn?.addEventListener('click', (e) => handleHeroPowerClick(e, playerHpBtn));

    // End Turn button
    arenaHost.querySelector('#battle-btn-end-turn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      handleEndTurn();
    });

    // Speed toggle (1x / 2x)
    const speedBtn = arenaHost.querySelector('#battle-btn-speed');
    speedBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      sound.playClick();
      aiSpeed = aiSpeed === 1 ? 2 : 1;
      writeSpeedSetting(aiSpeed);
      syncVfxScale();
      speedBtn.textContent = `Hız: ${aiSpeed}x`;
      speedBtn.classList.toggle('is-fast', aiSpeed === 2);
      showToast(aiSpeed === 2 ? 'Savaş hızı: 2x (Hızlı)' : 'Savaş hızı: 1x (Yavaş & Okunabilir)', 'info', 1600);
    });

    // Toolbar buttons
    arenaHost.querySelector('#battle-btn-glossary')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openGlossaryModal();
    });

    const muteBtn = arenaHost.querySelector('#battle-btn-mute');
    muteBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const m = sound.toggleMute();
      muteBtn.textContent = m ? '🔇' : '🔊';
    });

    arenaHost.querySelector('#battle-btn-toggle-log')?.addEventListener('click', (e) => {
      e.stopPropagation();
      sound.playClick();
      logCollapsed = !logCollapsed;
      renderBoard();
    });

    arenaHost.querySelector('#battle-btn-menu')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openSurrenderMenu();
    });

    if (targeting) {
      updateTargetingArrow();
    }
    syncVfxScale();
  }

  function openSurrenderMenu() {
    sound.playClick();
    const node = document.createElement('div');
    node.className = 'surrender-menu';
    node.innerHTML = `
      <p style="margin-bottom:16px;color:var(--ink-warm);">Savaş devam ediyor. Ne yapmak istersiniz?</p>
      <div class="surrender-menu__actions">
        <button type="button" class="btn btn-brass" id="sm-resume">Savaşa Devam Et</button>
        <button type="button" class="btn btn-ghost" id="sm-rematch">Savaşı Yeniden Başlat</button>
        <button type="button" class="btn btn-ghost" id="sm-deckbuilder">Deste Kurucuya Git</button>
        <button type="button" class="btn btn-danger" id="sm-menu">Teslim Ol &amp; Ana Menüye Dön</button>
      </div>
    `;
    node.querySelector('#sm-resume')?.addEventListener('click', () => {
      sound.playClick();
      closeModal();
    });
    node.querySelector('#sm-rematch')?.addEventListener('click', () => {
      sound.playWaxSeal();
      closeModal();
      actions.rematch();
    });
    node.querySelector('#sm-deckbuilder')?.addEventListener('click', () => {
      sound.playClick();
      closeModal();
      actions.navigate('deckbuilder', { village: playerVillage });
    });
    node.querySelector('#sm-menu')?.addEventListener('click', () => {
      sound.playClick();
      closeModal();
      actions.navigate('select');
    });

    openModal({
      title: 'Savaş Menüsü',
      subtitle: 'Shinobi Savaş Masası',
      bodyNode: node,
      maxWidth: 420,
    });
  }

  // Initial mount
  syncVfxScale();
  renderBoard();
  setTimeout(() => {
    if (!destroyed) {
      showTurnBanner('SAVAŞ BAŞLADI', `Tur ${state.turn} · Senin Sıran`);
    }
  }, 120);

  return {
    destroy() {
      destroyed = true;
      clearTimeout(turnBannerTimer);
      clearSpotlight();
      hideHistoryPopover();
      vfxStage.innerHTML = '';
      fxLayer.innerHTML = '';
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('click', onDocumentClick);
      hideHoverInspector();
      closeModal();
    },
  };
}
