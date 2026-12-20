// Shinobi Savaş Masası — Card Renderer, Minion Tokens, Hover Inspector, Modals & Toasts
// Strictly aligned with styles/theme.css and styles/cards.css contracts.
import { KEYWORDS, KEYWORD_LIST } from '../data/keywords.js';
import { VILLAGES, NEUTRAL_META, AKATSUKI_META, ERAS, RARITIES } from '../data/villages.js';
import { getCard } from '../data/cards.js';
import { sound } from './sound.js';

export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getEraInfo(eraId) {
  const raw = ERAS && eraId ? ERAS[eraId] : null;
  if (raw && typeof raw === 'object') {
    return {
      id: raw.id || eraId,
      name: raw.name || raw.label || eraId,
      label: raw.label || raw.name || eraId,
      color: raw.color || '#8a6830',
    };
  }
  return {
    id: eraId || 'genin',
    name: typeof raw === 'string' ? raw : eraId || '',
    label: typeof raw === 'string' ? raw : eraId || '',
    color: '#8a6830',
  };
}

export function getRarityInfo(rarityId) {
  const raw = RARITIES && rarityId ? RARITIES[rarityId] : null;
  if (raw && typeof raw === 'object') {
    return {
      id: raw.id || rarityId,
      name: raw.name || rarityId,
      maxCopies: raw.maxCopies ?? (rarityId === 'legendary' ? 1 : 2),
      color: raw.color || '#8d887e',
    };
  }
  return {
    id: rarityId || 'common',
    name: rarityId || 'Sıradan',
    maxCopies: rarityId === 'legendary' ? 1 : 2,
    color: '#8d887e',
  };
}

export function getFactionInfo(card) {
  const isAkatsuki = card?.subFaction === 'akatsuki';
  if (isAkatsuki && (!card.village || card.village === 'neutral')) {
    return {
      id: 'akatsuki',
      name: AKATSUKI_META?.name || 'Akatsuki',
      shortName: AKATSUKI_META?.shortName || 'Akatsuki',
      accent: AKATSUKI_META?.accent || '#8f1d1d',
      emblem: AKATSUKI_META?.emblem || '暁',
      isAkatsuki: true,
      isNeutral: true,
    };
  }
  if (!card?.village || card.village === 'neutral') {
    return {
      id: 'neutral',
      name: NEUTRAL_META?.name || 'Tarafsız',
      shortName: NEUTRAL_META?.shortName || 'Tarafsız',
      accent: NEUTRAL_META?.accent || '#6b5d4d',
      emblem: NEUTRAL_META?.emblem || '忍',
      isAkatsuki,
      isNeutral: true,
    };
  }
  const v = VILLAGES[card.village];
  return {
    id: card.village,
    name: v?.name || card.village,
    shortName: v?.shortName || v?.name || card.village,
    accent: v?.accent || '#8a6830',
    emblem: v?.emblem || '忍',
    isAkatsuki,
    isNeutral: false,
  };
}

export function getCardTypeLabel(type) {
  if (type === 'minion') return 'Shinobi';
  if (type === 'spell') return 'Jutsu';
  if (type === 'weapon') return 'Ekipman';
  return 'Kart';
}

export function formatCardRulesText(text, cardKeywords = []) {
  if (!text) return '';
  let html = escapeHtml(text);
  const kwNames = new Set();
  for (const kwId of cardKeywords || []) {
    const k = KEYWORDS[kwId];
    if (k?.name) kwNames.add(k.name);
  }
  for (const k of KEYWORD_LIST || []) {
    if (k?.name) kwNames.add(k.name);
  }
  const sorted = [...kwNames].sort((a, b) => b.length - a.length);
  for (const name of sorted) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escaped})`, 'gi');
    html = html.replace(regex, '<strong>$1</strong>');
  }
  return html;
}

export function collectCardKeywords(card, runtimeMinion = null) {
  const ids = new Set();
  const baseKws = runtimeMinion?.keywords || card?.keywords || [];
  for (const k of baseKws) {
    if (KEYWORDS[k]) ids.add(k);
  }
  if ((runtimeMinion?.deathrattleId || card?.deathrattleId) && KEYWORDS.son_muhur) {
    ids.add('son_muhur');
  }
  if (((runtimeMinion?.spellDamage || card?.spellDamage || 0) > 0) && KEYWORDS.cakra_gucu) {
    ids.add('cakra_gucu');
  }
  if (runtimeMinion?.divineShield && KEYWORDS.cakra_kalkani) ids.add('cakra_kalkani');
  if (runtimeMinion?.stealth && KEYWORDS.sis_ortusu) ids.add('sis_ortusu');
  if (runtimeMinion?.frozen && KEYWORDS.genjutsu) ids.add('genjutsu');
  return [...ids].map((id) => KEYWORDS[id]).filter(Boolean);
}

/**
 * Renders a tactile .shinobi-card aligned with styles/cards.css
 */
export function renderCardElement(card, options = {}) {
  const {
    size = 'md', // 'sm' | 'md' | 'lg' | 'grid'
    mode = 'collection', // 'collection' | 'hand' | 'preview' | 'inspect'
    playable = false,
    selected = false,
    disabled = false,
    maxed = false,
    costOverride = null,
    spellDamageBonus = 0,
    copyCount = null,
    maxCopies = null,
    instanceId = null,
    onClick = null,
  } = options;

  const rarity = getRarityInfo(card.rarity);
  const era = getEraInfo(card.era);
  const faction = getFactionInfo(card);
  const displayCost = costOverride !== null && costOverride !== undefined ? costOverride : card.cost;
  const costClass =
    displayCost < card.cost ? 'is-buffed' : displayCost > card.cost ? 'is-nerfed' : '';

  const el = document.createElement('article');
  const classes = ['shinobi-card', `shinobi-card--${size}`];
  if (card.type === 'spell') classes.push('shinobi-card--spell');
  if (card.type === 'weapon') classes.push('shinobi-card--weapon');
  if (rarity.id === 'legendary') classes.push('shinobi-card--legendary');
  if (faction.isAkatsuki) classes.push('shinobi-card--akatsuki');
  if (playable) classes.push('shinobi-card--playable');
  if (selected) classes.push('shinobi-card--selected');
  if (disabled) classes.push('shinobi-card--disabled');
  if (maxed) classes.push('shinobi-card--maxed');

  el.className = classes.join(' ');
  el.dataset.cardId = card.id;
  el.dataset.village = card.village || 'neutral';
  if (card.subFaction) el.dataset.subfaction = card.subFaction;
  el.dataset.rarity = rarity.id;
  el.dataset.type = card.type || 'minion';
  el.dataset.era = era.id;
  if (instanceId) el.dataset.instanceId = instanceId;

  const isLegendary = rarity.id === 'legendary';
  const showCopyPill = copyCount !== null && copyCount !== undefined;
  const effectiveMax = maxCopies ?? rarity.maxCopies;
  const isFull = showCopyPill && copyCount >= effectiveMax;

  let statBadgesHtml = '';
  if (card.type === 'minion') {
    statBadgesHtml = `
      <div class="card-atk" title="Saldırı">${card.attack ?? 0}</div>
      <div class="card-hp" title="Can">${card.health ?? 1}</div>
    `;
  } else if (card.type === 'weapon') {
    statBadgesHtml = `
      <div class="card-atk" title="Saldırı">${card.attack ?? 1}</div>
      <div class="card-durability" title="Dayanıklılık">${card.durability ?? 1}</div>
    `;
  }

  const rulesHtml = formatCardRulesText(card.text, card.keywords);
  const spellBoostHtml =
    card.type === 'spell' && spellDamageBonus > 0
      ? ` <strong class="card-spell-boost">(+${spellDamageBonus} Güç)</strong>`
      : '';

  const copyBadgeHtml = showCopyPill
    ? `<div class="card-copy-badge ${isFull ? 'is-full' : ''} ${isLegendary ? 'is-legendary' : ''}" title="${
        isLegendary ? 'Efsanevi: Destede en fazla 1 adet' : `Destede ${copyCount}/${effectiveMax}`
      }">${isLegendary ? '♛ ' : ''}${copyCount}/${effectiveMax}</div>`
    : '';

  const typeLabelText = faction.isAkatsuki
    ? `${getCardTypeLabel(card.type)} · Akatsuki`
    : `${getCardTypeLabel(card.type)} · ${faction.shortName}`;

  el.innerHTML = `
    <div class="card-crown" aria-hidden="true"></div>
    <div class="card-cost ${costClass}" title="Çakra Bedeli">${displayCost}</div>
    ${copyBadgeHtml}
    <div class="card-frame">
      <div class="card-art-wrap">
        <img class="card-art" src="${escapeHtml(card.art)}" alt="${escapeHtml(card.name)}" loading="lazy" draggable="false" />
        <span class="card-era-tag">${escapeHtml(era.name)}</span>
        <span class="card-village-seal" title="${escapeHtml(faction.name)}">${escapeHtml(faction.emblem)}</span>
      </div>
      <div class="card-banner">
        <div class="card-name">${escapeHtml(card.name)}</div>
        <span class="card-rarity-gem" title="${escapeHtml(rarity.name)}"></span>
      </div>
      <div class="card-body">
        <div class="card-text">${rulesHtml}${spellBoostHtml}</div>
        <div class="card-type-label">${escapeHtml(typeLabelText)}</div>
      </div>
    </div>
    ${statBadgesHtml}
  `;

  if (typeof onClick === 'function') {
    el.addEventListener('click', (e) => onClick(e, card, el));
  }

  if (mode !== 'inspect') {
    attachInspectorHandlers(el, () => ({ card, runtimeMinion: null }));
  }

  return el;
}

/**
 * Renders a compact .board-minion token aligned with styles/cards.css
 */
export function renderMinionToken(minion, options = {}) {
  const {
    side = 'player',
    canAttackNow = false,
    isSelected = false,
    isValidTarget = false,
    onClick = null,
  } = options;

  const baseCard = getCard(minion.cardId) || minion;
  const rarity = getRarityInfo(minion.rarity || baseCard.rarity);
  const kws = new Set(minion.keywords || []);

  const hasTaunt = kws.has('siper');
  const hasShield = Boolean(minion.divineShield);
  const hasStealth = Boolean(minion.stealth);
  const isFrozen = Boolean(minion.frozen);
  const hasPoison = kws.has('zehir');
  const hasLifesteal = kws.has('cakra_emme');
  const hasWindfury = kws.has('cift_darbe');
  const hasDeathrattle = Boolean(minion.deathrattleId || kws.has('son_muhur'));
  const hasSpellDmg = (minion.spellDamage || 0) > 0;
  const isSleeping = Boolean(minion.summoningSickness) && !canAttackNow && side === 'player';

  const atkBuffed = minion.attack > (minion.baseAttack ?? baseCard.attack ?? minion.attack);
  const hpDamaged = minion.health < minion.maxHealth;
  const hpBuffed = !hpDamaged && minion.maxHealth > (baseCard.health ?? minion.maxHealth);

  const el = document.createElement('div');
  const classes = ['board-minion'];
  if (rarity.id === 'legendary') classes.push('board-minion--legendary');
  if ((minion.subFaction || baseCard.subFaction) === 'akatsuki') classes.push('board-minion--akatsuki');
  if (hasTaunt) classes.push('board-minion--taunt');
  if (hasShield) classes.push('board-minion--divine-shield');
  if (hasStealth) classes.push('board-minion--stealth');
  if (isFrozen) classes.push('board-minion--frozen');
  if (isSleeping) classes.push('board-minion--sleeping');
  if (canAttackNow) classes.push('board-minion--can-attack');
  if (isSelected) classes.push('board-minion--selected');
  if (isValidTarget) classes.push('board-minion--valid-target');

  el.className = classes.join(' ');
  el.dataset.instanceId = minion.instanceId;
  el.dataset.cardId = minion.cardId;
  el.dataset.side = side;
  el.dataset.entityType = 'minion';
  el.dataset.village = minion.village || baseCard.village || 'neutral';
  if (minion.subFaction || baseCard.subFaction) {
    el.dataset.subfaction = minion.subFaction || baseCard.subFaction;
  }
  el.dataset.rarity = rarity.id;

  const pips = [];
  if (hasTaunt) pips.push('<span class="minion-badge-pip" title="Siper (Taunt)">盾</span>');
  if (hasPoison) pips.push('<span class="minion-badge-pip" title="Zehir (Poisonous)">毒</span>');
  if (hasLifesteal) pips.push('<span class="minion-badge-pip" title="Çakra Emme (Lifesteal)">吸</span>');
  if (hasWindfury) pips.push('<span class="minion-badge-pip" title="Çift Darbe (Windfury)">双</span>');
  if (hasDeathrattle) pips.push('<span class="minion-badge-pip" title="Son Mühür (Deathrattle)">封</span>');
  if (hasSpellDmg) pips.push(`<span class="minion-badge-pip" title="Çakra Gücü +${minion.spellDamage}">+${minion.spellDamage}</span>`);
  if (isFrozen) pips.push('<span class="minion-badge-pip" title="Genjutsu (Donmuş)">幻</span>');
  if (isSleeping) pips.push('<span class="minion-badge-pip" title="Hazırlanıyor">zZ</span>');

  el.innerHTML = `
    <div class="minion-portrait-wrap">
      <img class="minion-portrait" src="${escapeHtml(minion.art || baseCard.art)}" alt="${escapeHtml(minion.name)}" draggable="false" />
    </div>
    ${pips.length ? `<div class="minion-badges">${pips.slice(0, 4).join('')}</div>` : ''}
    <div class="minion-name">${escapeHtml(minion.name)}</div>
    <div class="minion-atk ${atkBuffed ? 'is-buffed' : ''}">${minion.attack}</div>
    <div class="minion-hp ${hpDamaged ? 'is-damaged' : hpBuffed ? 'is-buffed' : ''}">${minion.health}</div>
  `;

  if (typeof onClick === 'function') {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      onClick(e, minion, el);
    });
  }

  attachInspectorHandlers(el, () => ({ card: baseCard, runtimeMinion: minion }));

  return el;
}

// =========================================================================
// HOVER INSPECTOR (.card-inspector)
// =========================================================================

let hoverTimer = null;
let currentAnchor = null;

function getInspectorEl() {
  return document.getElementById('hover-inspector');
}

export function attachInspectorHandlers(el, getDataFn) {
  el.addEventListener('pointerenter', () => {
    clearTimeout(hoverTimer);
    currentAnchor = el;
    hoverTimer = setTimeout(() => {
      if (currentAnchor !== el || !document.body.contains(el)) return;
      const data = getDataFn();
      if (data && data.card) {
        showHoverInspector(data.card, el, data.runtimeMinion || null);
      }
    }, 220);
  });

  el.addEventListener('pointerleave', () => {
    clearTimeout(hoverTimer);
    if (currentAnchor === el) {
      currentAnchor = null;
      hideHoverInspector();
    }
  });

  el.addEventListener('pointerdown', () => {
    clearTimeout(hoverTimer);
    hideHoverInspector();
  });
}

export function showHoverInspector(card, anchorEl, runtimeMinion = null) {
  const root = getInspectorEl();
  if (!root || !card) return;

  const era = getEraInfo(card.era);
  const rarity = getRarityInfo(card.rarity);
  const faction = getFactionInfo(card);
  const kwDefs = collectCardKeywords(card, runtimeMinion);

  root.innerHTML = '';

  const inspectCard = renderCardElement(card, { size: 'lg', mode: 'inspect' });
  root.appendChild(inspectCard);

  const details = document.createElement('div');
  details.className = 'inspector-details';

  const metaPills = [
    `<span class="badge ${faction.isAkatsuki ? 'akatsuki-pill' : 'village-pill'}" data-village="${escapeHtml(card.village || 'neutral')}">${escapeHtml(faction.emblem)} ${escapeHtml(faction.name)}</span>`,
    `<span class="badge era-badge">${escapeHtml(era.label)}</span>`,
    `<span class="badge" style="border-color:${escapeHtml(rarity.color)};color:${escapeHtml(rarity.color)}">${escapeHtml(rarity.name)}</span>`,
  ];

  const runtimeTags = [];
  if (runtimeMinion) {
    runtimeTags.push(`Can: ${runtimeMinion.health}/${runtimeMinion.maxHealth}`);
    runtimeTags.push(`Saldırı: ${runtimeMinion.attack}`);
    if (runtimeMinion.divineShield) runtimeTags.push('Çakra Kalkanı Aktif');
    if (runtimeMinion.stealth) runtimeTags.push('Sis Örtüsü');
    if (runtimeMinion.frozen) runtimeTags.push('Genjutsu (Donmuş)');
  }

  const runtimeHtml = runtimeTags.length
    ? `<div class="inspector-meta">${runtimeTags
        .map((t) => `<span class="badge">${escapeHtml(t)}</span>`)
        .join('')}</div>`
    : '';

  const flavorHtml = card.flavor
    ? `<div class="inspector-flavor">“${escapeHtml(card.flavor)}”</div>`
    : '';

  const kwHtml = kwDefs.length
    ? `<div class="inspector-keywords">
        ${kwDefs
          .map(
            (kw) => `
          <div class="inspector-kw-item">
            <div class="inspector-kw-title">${escapeHtml(kw.icon || '◈')} ${escapeHtml(kw.name)}${
              kw.hsName ? ` (${escapeHtml(kw.hsName)})` : ''
            }</div>
            <div class="inspector-kw-desc">${escapeHtml(kw.description)}</div>
          </div>
        `
          )
          .join('')}
      </div>`
    : '';

  details.innerHTML = `
    <div class="inspector-meta">${metaPills.join('')}</div>
    ${runtimeHtml}
    ${flavorHtml}
    ${kwHtml}
  `;

  root.appendChild(details);
  root.classList.remove('is-hidden');
  root.setAttribute('aria-hidden', 'false');

  positionInspector(root, anchorEl);
}

function positionInspector(root, anchorEl) {
  if (!anchorEl) return;
  const rect = anchorEl.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const pad = 14;

  const box = root.getBoundingClientRect();
  const width = box.width || 480;
  const height = box.height || 365;

  let left = rect.right + 14;
  if (left + width > vw - pad) {
    left = rect.left - width - 14;
  }
  if (left < pad) {
    left = Math.max(pad, Math.min(vw - width - pad, rect.left + rect.width / 2 - width / 2));
  }

  let top = rect.top + rect.height / 2 - height / 2;
  if (top + height > vh - pad) top = vh - height - pad;
  if (top < pad) top = pad;

  root.style.left = `${Math.round(left)}px`;
  root.style.top = `${Math.round(top)}px`;
}

export function hideHoverInspector() {
  clearTimeout(hoverTimer);
  const root = getInspectorEl();
  if (!root) return;
  root.classList.add('is-hidden');
  root.setAttribute('aria-hidden', 'true');
}

// =========================================================================
// TOAST NOTIFICATIONS (.toast-container / .toast)
// =========================================================================

export function showToast(message, type = 'info', durationMs = 3200) {
  const root = document.getElementById('toast-root');
  if (!root) return;

  const toast = document.createElement('div');
  const mod = type === 'error' ? 'toast--error' : type === 'warn' ? 'toast--warn' : type === 'success' ? 'toast--success' : '';
  toast.className = `toast ${mod}`.trim();
  toast.textContent = message;

  root.appendChild(toast);
  setTimeout(() => {
    toast.style.transition = 'opacity 220ms ease, transform 220ms ease';
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-8px)';
    setTimeout(() => toast.remove(), 240);
  }, durationMs);
}

// =========================================================================
// REUSABLE MODAL & MECHANICS GLOSSARY MODAL
// =========================================================================

let activeModalEscHandler = null;

export function closeModal() {
  const root = document.getElementById('modal-root');
  if (root) root.innerHTML = '';
  if (activeModalEscHandler) {
    window.removeEventListener('keydown', activeModalEscHandler);
    activeModalEscHandler = null;
  }
}

export function openModal({ title, subtitle = '', bodyHtml = '', bodyNode = null, maxWidth = 780, onClose = null, dismissible = true }) {
  closeModal();
  hideHoverInspector();
  const root = document.getElementById('modal-root');
  if (!root) return null;

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';

  const dialog = document.createElement('div');
  dialog.className = 'modal-dialog';
  dialog.style.maxWidth = `${maxWidth}px`;
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');

  dialog.innerHTML = `
    <div class="modal-header">
      <div>
        <h2>${escapeHtml(title)}</h2>
        ${subtitle ? `<p class="modal-subtitle">${escapeHtml(subtitle)}</p>` : ''}
      </div>
      ${dismissible ? '<button type="button" class="modal-close" aria-label="Kapat">✕</button>' : ''}
    </div>
    <div class="modal-body"></div>
  `;

  const bodyContainer = dialog.querySelector('.modal-body');
  if (bodyNode) {
    bodyContainer.appendChild(bodyNode);
  } else {
    bodyContainer.innerHTML = bodyHtml;
  }

  const doClose = () => {
    if (!dismissible) return;
    sound.playClick();
    closeModal();
    if (typeof onClose === 'function') onClose();
  };

  if (dismissible) {
    dialog.querySelector('.modal-close')?.addEventListener('click', doClose);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) doClose();
    });
    activeModalEscHandler = (e) => {
      if (e.key === 'Escape') doClose();
    };
    window.addEventListener('keydown', activeModalEscHandler);
  }

  backdrop.appendChild(dialog);
  root.appendChild(backdrop);
  return dialog;
}

export function openGlossaryModal() {
  sound.playCardRustle();
  const items = KEYWORD_LIST && KEYWORD_LIST.length ? KEYWORD_LIST : Object.values(KEYWORDS || {});

  const bodyHtml = `
    <p class="glossary-lead">Her Shinobi mekaniği klasik taktiksel kart oyunu kurallarına karşılık gelir. Savaş masasında veya deste kurucuda herhangi bir kartın üzerine geldiğinizde ilgili mekanikler anında açıklanır.</p>
    <div class="glossary-grid">
      ${items
        .map(
          (kw) => `
        <div class="glossary-card">
          <div class="glossary-card__head">
            <span class="glossary-card__seal" style="background:${escapeHtml(kw.color || '#8a6830')}">${escapeHtml(kw.icon || '印')}</span>
            <div>
              <div class="glossary-card__name">${escapeHtml(kw.name)}</div>
              ${kw.hsName ? `<div class="glossary-card__hs">Hearthstone: ${escapeHtml(kw.hsName)}</div>` : ''}
            </div>
          </div>
          <p class="glossary-card__desc">${escapeHtml(kw.description)}</p>
        </div>
      `
        )
        .join('')}
    </div>
    <hr class="brass-divider" style="margin:16px 0 12px;" />
    <div class="glossary-rules-row">
      <span class="badge">Deste: 30 Kart (Köy + Tarafsız/Akatsuki)</span>
      <span class="badge">Efsanevi Sınırı: En fazla 1 adet (♛)</span>
      <span class="badge">Diğer Kartlar: En fazla 2 adet</span>
      <span class="badge">Saha Sınırı: 7 Shinobi · Maks. 10 Çakra</span>
    </div>
  `;

  openModal({
    title: 'Mekanikler Sözlüğü',
    subtitle: 'Shinobi Savaş Masası — 12 Temel Taktiksel Mekanik',
    bodyHtml,
    maxWidth: 840,
  });
}
