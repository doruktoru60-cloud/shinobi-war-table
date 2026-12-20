// Shinobi Savaş Masası — Collection & 30-Card Deck Builder Screen
import { VILLAGES, VILLAGE_LIST, ERAS, RARITIES } from '../data/villages.js';
import { CARDS, getCard, getCollectibleCardsForVillage } from '../data/cards.js';
import {
  STARTER_DECKS,
  validateDeck,
  loadUserDecks,
  saveUserDeck,
  deleteUserDeck,
  getDecksForVillage,
} from '../data/starterDecks.js';
import {
  escapeHtml,
  renderCardElement,
  getRarityInfo,
  getFactionInfo,
  attachInspectorHandlers,
  hideHoverInspector,
  openGlossaryModal,
  showToast,
} from './cardRenderer.js';
import { sound } from './sound.js';

export function mountDeckBuilderView(container, appState, actions) {
  hideHoverInspector();

  let villageId = appState.selectedVillage && VILLAGES[appState.selectedVillage]
    ? appState.selectedVillage
    : 'konoha';

  let editingDeckId = null;
  let deckName = '';
  let workingCards = [];

  const filters = {
    source: 'all', // 'all' | 'village' | 'neutral' | 'akatsuki'
    era: 'all',
    rarity: 'all',
    type: 'all',
    cost: 'all',
    search: '',
  };

  function getSavedDecksForCurrentVillage() {
    const allUser = loadUserDecks ? loadUserDecks() : [];
    return allUser.filter((d) => d.village === villageId);
  }

  function loadInitialDeckForVillage(vId, preferredDeckId = null) {
    villageId = vId;
    const allDecks = getDecksForVillage ? getDecksForVillage(vId) : [];
    const starter = STARTER_DECKS[vId];

    let target = null;
    if (preferredDeckId) {
      target = allDecks.find((d) => d.id === preferredDeckId);
    }
    if (!target) {
      const saved = getSavedDecksForCurrentVillage();
      target = saved[0] || starter || allDecks[0];
    }

    if (target) {
      const isStarter = Boolean(target.isStarter || (starter && target.id === starter.id));
      editingDeckId = isStarter ? null : target.id;
      deckName = isStarter ? `${VILLAGES[vId]?.shortName || vId} Özel Destesi` : target.name;
      workingCards = Array.isArray(target.cards) ? [...target.cards] : [];
    } else {
      editingDeckId = null;
      deckName = `${VILLAGES[vId]?.shortName || vId} Özel Destesi`;
      workingCards = [];
    }
  }

  loadInitialDeckForVillage(villageId, appState.selectedDeckId);

  function getCountsMap() {
    const map = {};
    for (const id of workingCards) {
      map[id] = (map[id] || 0) + 1;
    }
    return map;
  }

  function computeCurve() {
    const buckets = [0, 0, 0, 0, 0, 0, 0, 0];
    for (const id of workingCards) {
      const c = getCard(id);
      if (!c) continue;
      const idx = Math.min(7, Math.max(0, c.cost || 0));
      buckets[idx] += 1;
    }
    return buckets;
  }

  function getFilteredPool() {
    const pool = getCollectibleCardsForVillage
      ? getCollectibleCardsForVillage(villageId)
      : CARDS.filter((c) => c.collectible !== false && (c.village === villageId || c.village === 'neutral'));

    const q = filters.search.trim().toLocaleLowerCase('tr');

    return pool
      .filter((card) => {
        if (filters.source === 'village') {
          if (card.village !== villageId) return false;
        } else if (filters.source === 'neutral') {
          if (card.village !== 'neutral' || card.subFaction === 'akatsuki') return false;
        } else if (filters.source === 'akatsuki') {
          if (card.subFaction !== 'akatsuki') return false;
        }

        if (filters.era !== 'all' && card.era !== filters.era) return false;
        if (filters.rarity !== 'all' && card.rarity !== filters.rarity) return false;
        if (filters.type !== 'all' && card.type !== filters.type) return false;

        if (filters.cost !== 'all') {
          if (filters.cost === '7+') {
            if ((card.cost ?? 0) < 7) return false;
          } else {
            if ((card.cost ?? 0) !== Number(filters.cost)) return false;
          }
        }

        if (q) {
          const hay = `${card.name || ''} ${card.text || ''} ${card.flavor || ''}`.toLocaleLowerCase('tr');
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if ((a.cost ?? 0) !== (b.cost ?? 0)) return (a.cost ?? 0) - (b.cost ?? 0);
        const aOwn = a.village === villageId ? 0 : 1;
        const bOwn = b.village === villageId ? 0 : 1;
        if (aOwn !== bOwn) return aOwn - bOwn;
        return (a.name || '').localeCompare(b.name || '', 'tr');
      });
  }

  function tryAddCard(card) {
    const counts = getCountsMap();
    const current = counts[card.id] || 0;
    const rarity = getRarityInfo(card.rarity);
    const maxCopies = card.rarity === 'legendary' ? 1 : (rarity.maxCopies ?? 2);

    if (card.rarity === 'legendary' && current >= 1) {
      sound.playDeny();
      showToast(`Efsanevi sınırı (1/1): "${card.name}" kartından destede yalnızca 1 adet bulunabilir!`, 'error', 3800);
      return;
    }
    if (current >= maxCopies) {
      sound.playDeny();
      showToast(`"${card.name}" kartından destede en fazla ${maxCopies} adet bulunabilir.`, 'warn', 3200);
      return;
    }
    if (workingCards.length >= 30) {
      sound.playDeny();
      showToast('Deste dolu (30/30). Yeni kart eklemek için sağ listeden bir kart çıkarın.', 'warn', 3200);
      return;
    }
    if (card.village !== villageId && card.village !== 'neutral') {
      sound.playDeny();
      showToast('Bu kart seçili köye ait değil ve Tarafsız değil.', 'error');
      return;
    }

    workingCards.push(card.id);
    sound.playWoodThud();
    renderCollectionAndSidebar();
  }

  function removeOneCopy(cardId) {
    const idx = workingCards.lastIndexOf(cardId);
    if (idx === -1) return;
    workingCards.splice(idx, 1);
    sound.playCardRustle();
    hideHoverInspector();
    renderCollectionAndSidebar();
  }

  function handleSaveDeck() {
    const validation = validateDeck(villageId, workingCards);
    if (!validation.valid) {
      sound.playDeny();
      const firstErr = validation.errors?.[0] || 'Deste tam 30 geçerli kart içermelidir.';
      showToast(`Kaydedilemedi: ${firstErr}`, 'error', 3800);
      return;
    }

    const cleanName = (deckName || '').trim() || `${VILLAGES[villageId]?.shortName || villageId} Destesi`;
    const id = editingDeckId || `user_${villageId}_${Date.now()}`;
    const deckObj = {
      id,
      name: cleanName,
      village: villageId,
      description: 'Oyuncu tarafından oluşturulan özel deste',
      cards: [...workingCards],
      updatedAt: Date.now(),
    };

    try {
      const res = saveUserDeck(deckObj);
      if (res && res.ok === false) {
        sound.playDeny();
        showToast(res.error || 'Deste kaydedilemedi.', 'error');
        return;
      }
      editingDeckId = res?.deck?.id || id;
      deckName = res?.deck?.name || cleanName;
      actions.updateSelection({ selectedVillage: villageId, selectedDeckId: editingDeckId });
      sound.playWaxSeal();
      showToast(`"${deckName}" destesi mühürlenip kaydedildi!`, 'success');
      renderSidebar();
    } catch {
      sound.playDeny();
      showToast('Deste kaydedilirken depolama hatası oluştu.', 'error');
    }
  }

  function handleDeleteDeck() {
    if (!editingDeckId) {
      sound.playDeny();
      showToast('Hazır köy desteleri silinemez; yalnızca kayıtlı özel desteler silinebilir.', 'warn');
      return;
    }
    try {
      deleteUserDeck(editingDeckId);
      sound.playCardRustle();
      showToast('Kayıtlı deste silindi.', 'success');
      loadInitialDeckForVillage(villageId, null);
      renderAll();
    } catch {
      sound.playDeny();
      showToast('Deste silinemedi.', 'error');
    }
  }

  function handlePlayWithDeck() {
    const validation = validateDeck(villageId, workingCards);
    if (!validation.valid) {
      sound.playDeny();
      showToast(validation.errors?.[0] || 'Savaşa başlamak için tam 30 geçerli kart gereklidir.', 'error', 3600);
      return;
    }
    sound.playWaxSeal();
    const pool = VILLAGE_LIST.filter((v) => v.id !== villageId);
    const aiVillage = pool[Math.floor(Math.random() * pool.length)]?.id || 'suna';
    const deckPayload = {
      id: editingDeckId || `temp_${villageId}`,
      name: (deckName || '').trim() || `${VILLAGES[villageId]?.shortName} Destesi`,
      village: villageId,
      cards: [...workingCards],
    };
    actions.updateSelection({ selectedVillage: villageId, selectedDeckId: editingDeckId });
    actions.startBattle({
      playerVillage: villageId,
      playerDeck: deckPayload,
      aiVillage,
    });
  }

  function renderAll() {
    hideHoverInspector();
    const village = VILLAGES[villageId] || VILLAGE_LIST[0];

    container.innerHTML = `
      <div class="deckbuilder-screen" data-village="${escapeHtml(village.id)}">
        <header class="db-topbar panel-wood">
          <div class="db-topbar__left">
            <button type="button" class="btn btn-ghost btn-sm" id="db-btn-back">← Ana Menü</button>
            <div class="db-topbar__title-group">
              <h1 class="db-topbar__title">Deste Kurucu &amp; Koleksiyon</h1>
              <span class="db-topbar__subtitle">${escapeHtml(village.name)} · ${escapeHtml(village.leaderTitle)}</span>
            </div>
          </div>

          <div class="db-village-tabs" role="tablist" aria-label="Köy seçimi">
            ${VILLAGE_LIST.map(
              (v) => `
              <button
                type="button"
                role="tab"
                aria-selected="${v.id === villageId ? 'true' : 'false'}"
                class="db-village-tab ${v.id === villageId ? 'is-active' : ''}"
                data-village="${escapeHtml(v.id)}"
                data-village-id="${escapeHtml(v.id)}"
              >
                <span class="db-village-tab__emblem">${escapeHtml(v.emblem || '忍')}</span>
                <span>${escapeHtml(v.shortName)}</span>
              </button>
            `
            ).join('')}
          </div>

          <div class="db-topbar__right">
            <button type="button" class="btn btn-ghost btn-sm" id="db-btn-glossary">Sözlük</button>
            <button type="button" class="btn btn-ghost btn-sm btn-icon" id="db-btn-mute" title="${
              sound.isMuted() ? 'Sesi Aç' : 'Sesi Kapat'
            }">${sound.isMuted() ? '🔇' : '🔊'}</button>
          </div>
        </header>

        <div class="db-workspace">
          <section class="db-catalog" aria-label="Kart koleksiyonu">
            <div class="db-filters panel-wood">
              <div class="db-filter-row db-filter-row--primary">
                <div class="db-seg-group" role="group" aria-label="Kaynak filtresi">
                  ${[
                    { id: 'all', label: 'Tümü' },
                    { id: 'village', label: `${village.shortName} Kartları` },
                    { id: 'neutral', label: 'Tarafsız' },
                    { id: 'akatsuki', label: 'Akatsuki' },
                  ]
                    .map(
                      (s) => `
                    <button type="button" class="db-seg-btn ${filters.source === s.id ? 'is-active' : ''}" data-filter-source="${s.id}">
                      ${escapeHtml(s.label)}
                    </button>
                  `
                    )
                    .join('')}
                </div>

                <div class="db-search-wrap">
                  <input
                    type="search"
                    id="db-search-input"
                    class="input-parchment db-search-input"
                    placeholder="Kart adı, jutsu veya mekanik ara..."
                    value="${escapeHtml(filters.search)}"
                  />
                </div>
              </div>

              <div class="db-filter-row db-filter-row--secondary">
                <label class="db-mini-filter">
                  <span>Dönem</span>
                  <select id="db-filter-era" class="select-wood">
                    <option value="all" ${filters.era === 'all' ? 'selected' : ''}>Tümü</option>
                    ${Object.values(ERAS || {})
                      .map(
                        (e) =>
                          `<option value="${escapeHtml(e.id)}" ${filters.era === e.id ? 'selected' : ''}>${escapeHtml(e.name)}</option>`
                      )
                      .join('')}
                  </select>
                </label>

                <label class="db-mini-filter">
                  <span>Nadirlik</span>
                  <select id="db-filter-rarity" class="select-wood">
                    <option value="all" ${filters.rarity === 'all' ? 'selected' : ''}>Tümü</option>
                    ${Object.values(RARITIES || {})
                      .map(
                        (r) =>
                          `<option value="${escapeHtml(r.id)}" ${filters.rarity === r.id ? 'selected' : ''}>${escapeHtml(r.name)}</option>`
                      )
                      .join('')}
                  </select>
                </label>

                <label class="db-mini-filter">
                  <span>Tür</span>
                  <select id="db-filter-type" class="select-wood">
                    <option value="all" ${filters.type === 'all' ? 'selected' : ''}>Tümü</option>
                    <option value="minion" ${filters.type === 'minion' ? 'selected' : ''}>Shinobi</option>
                    <option value="spell" ${filters.type === 'spell' ? 'selected' : ''}>Jutsu / Büyü</option>
                    <option value="weapon" ${filters.type === 'weapon' ? 'selected' : ''}>Ekipman</option>
                  </select>
                </label>

                <div class="db-cost-pills" role="group" aria-label="Çakra bedeli filtresi">
                  ${['all', '0', '1', '2', '3', '4', '5', '6', '7+']
                    .map(
                      (c) => `
                    <button type="button" class="db-cost-pill ${filters.cost === c ? 'is-active' : ''}" data-filter-cost="${c}">
                      ${c === 'all' ? 'Tümü' : c}
                    </button>
                  `
                    )
                    .join('')}
                </div>
              </div>
            </div>

            <div class="db-catalog-meta">
              <span id="db-pool-count"></span>
              <span class="db-catalog-hint">Eklemek için karta tıkla · Efsanevi kartlar en fazla 1 adet (♛)</span>
            </div>

            <div class="db-card-grid" id="db-card-grid"></div>
          </section>

          <aside class="db-sidebar panel-wood" id="db-sidebar" aria-label="Aktif deste"></aside>
        </div>
      </div>
    `;

    container.querySelector('#db-btn-back')?.addEventListener('click', () => {
      sound.playClick();
      actions.navigate('select');
    });

    container.querySelector('#db-btn-glossary')?.addEventListener('click', () => {
      openGlossaryModal();
    });

    const muteBtn = container.querySelector('#db-btn-mute');
    muteBtn?.addEventListener('click', () => {
      const m = sound.toggleMute();
      muteBtn.textContent = m ? '🔇' : '🔊';
    });

    container.querySelectorAll('.db-village-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextV = btn.dataset.villageId;
        if (nextV && nextV !== villageId) {
          sound.playCardRustle();
          loadInitialDeckForVillage(nextV, null);
          actions.updateSelection({ selectedVillage: villageId, selectedDeckId: editingDeckId });
          renderAll();
        }
      });
    });

    container.querySelectorAll('[data-filter-source]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.playClick();
        filters.source = btn.dataset.filterSource;
        container.querySelectorAll('[data-filter-source]').forEach((b) => b.classList.toggle('is-active', b === btn));
        renderCardGrid();
      });
    });

    container.querySelectorAll('[data-filter-cost]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.playClick();
        filters.cost = btn.dataset.filterCost;
        container.querySelectorAll('[data-filter-cost]').forEach((b) => b.classList.toggle('is-active', b === btn));
        renderCardGrid();
      });
    });

    container.querySelector('#db-filter-era')?.addEventListener('change', (e) => {
      filters.era = e.target.value;
      renderCardGrid();
    });
    container.querySelector('#db-filter-rarity')?.addEventListener('change', (e) => {
      filters.rarity = e.target.value;
      renderCardGrid();
    });
    container.querySelector('#db-filter-type')?.addEventListener('change', (e) => {
      filters.type = e.target.value;
      renderCardGrid();
    });
    container.querySelector('#db-search-input')?.addEventListener('input', (e) => {
      filters.search = e.target.value;
      renderCardGrid();
    });

    renderCollectionAndSidebar();
  }

  function renderCollectionAndSidebar() {
    renderCardGrid();
    renderSidebar();
  }

  function renderCardGrid() {
    const grid = container.querySelector('#db-card-grid');
    const countLabel = container.querySelector('#db-pool-count');
    if (!grid) return;

    const pool = getFilteredPool();
    const counts = getCountsMap();

    if (countLabel) {
      countLabel.textContent = `${pool.length} kart listeleniyor`;
    }

    grid.innerHTML = '';
    if (pool.length === 0) {
      grid.innerHTML = `
        <div class="db-empty-state">
          <div class="wax-seal" style="width:48px;height:48px;font-size:1.2rem;">印</div>
          <p>Seçili filtrelere uygun kart bulunamadı.</p>
          <button type="button" class="btn btn-ghost btn-sm" id="db-reset-filters">Filtreleri Sıfırla</button>
        </div>
      `;
      grid.querySelector('#db-reset-filters')?.addEventListener('click', () => {
        filters.source = 'all';
        filters.era = 'all';
        filters.rarity = 'all';
        filters.type = 'all';
        filters.cost = 'all';
        filters.search = '';
        renderAll();
      });
      return;
    }

    const frag = document.createDocumentFragment();
    for (const card of pool) {
      const copyCount = counts[card.id] || 0;
      const maxCopies = card.rarity === 'legendary' ? 1 : 2;
      const cardEl = renderCardElement(card, {
        size: 'grid',
        mode: 'collection',
        copyCount,
        maxCopies,
        maxed: copyCount >= maxCopies,
        onClick: () => tryAddCard(card),
      });
      frag.appendChild(cardEl);
    }
    grid.appendChild(frag);
  }

  function renderSidebar() {
    const aside = container.querySelector('#db-sidebar');
    if (!aside) return;

    const validation = validateDeck(villageId, workingCards);
    const counts = getCountsMap();
    const curve = computeCurve();
    const maxCurve = Math.max(1, ...curve);
    const savedDecks = getSavedDecksForCurrentVillage();
    const total = workingCards.length;
    const pct = Math.min(100, Math.round((total / 30) * 100));

    const uniqueEntries = Object.entries(counts)
      .map(([id, count]) => ({ card: getCard(id), count }))
      .filter((e) => Boolean(e.card))
      .sort((a, b) => {
        if ((a.card.cost ?? 0) !== (b.card.cost ?? 0)) return (a.card.cost ?? 0) - (b.card.cost ?? 0);
        return (a.card.name || '').localeCompare(b.card.name || '', 'tr');
      });

    const legendaryCount = uniqueEntries.filter((e) => e.card.rarity === 'legendary').length;

    aside.innerHTML = `
      <div class="db-sidebar__head">
        <div class="db-saved-row">
          <label class="db-saved-label" for="db-saved-select">Kayıtlı Desteler</label>
          <select id="db-saved-select" class="select-wood">
            <option value="__new__" ${!editingDeckId ? 'selected' : ''}>+ Yeni / Geçici Deste</option>
            ${savedDecks
              .map(
                (d) => `
              <option value="${escapeHtml(d.id)}" ${d.id === editingDeckId ? 'selected' : ''}>
                ${escapeHtml(d.name)} (${d.cards?.length || 0})
              </option>
            `
              )
              .join('')}
          </select>
        </div>

        <input
          type="text"
          id="db-deck-name"
          class="input-parchment db-deck-name-input"
          maxlength="36"
          placeholder="Deste adını yazın..."
          value="${escapeHtml(deckName)}"
        />

        <div class="db-progress-wrap">
          <div class="db-progress-top">
            <span class="db-progress-count ${total === 30 ? 'is-complete' : total > 30 ? 'is-over' : ''}">
              <strong>${total}</strong> / 30 Kart
            </span>
            <span class="db-legendary-tally" title="Destede yer alan Efsanevi kart sayısı">♛ ${legendaryCount} Efsanevi</span>
          </div>
          <div class="db-progress-bar">
            <div class="db-progress-fill ${total === 30 ? 'is-complete' : ''}" style="width:${pct}%"></div>
          </div>
        </div>
      </div>

      <div class="db-curve" aria-label="Çakra eğrisi">
        <div class="db-curve__title">Çakra Eğrisi</div>
        <div class="db-curve__bars">
          ${curve
            .map((val, idx) => {
              const h = val === 0 ? 4 : Math.max(14, Math.round((val / maxCurve) * 100));
              return `
                <div class="db-curve__col">
                  <span class="db-curve__val">${val > 0 ? val : ''}</span>
                  <div class="db-curve__track">
                    <div class="db-curve__bar ${val > 0 ? 'has-val' : ''}" style="height:${h}%"></div>
                  </div>
                  <span class="db-curve__label">${idx === 7 ? '7+' : idx}</span>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>

      ${
        !validation.valid && validation.errors?.length
          ? `<div class="db-validation-box" role="alert">
              ${validation.errors
                .slice(0, 3)
                .map((err) => `<div class="db-validation-err">• ${escapeHtml(err)}</div>`)
                .join('')}
            </div>`
          : `<div class="db-validation-ok">✓ Deste turnuva kurallarına uygun (30/30)</div>`
      }

      <div class="db-deck-list" id="db-deck-list" aria-label="Destedeki kartlar">
        ${
          uniqueEntries.length === 0
            ? '<div class="db-deck-list__empty">Deste boş. Soldaki koleksiyondan kart seçin veya hazır desteyi yükleyin.</div>'
            : ''
        }
      </div>

      <div class="db-sidebar__actions">
        <div class="db-action-grid">
          <button type="button" class="btn btn-ghost btn-sm" id="db-btn-load-starter" title="Hazır Köy Destesini Yükle">Hazır Deste</button>
          <button type="button" class="btn btn-ghost btn-sm" id="db-btn-clear" title="Desteyi Temizle">Temizle</button>
          <button type="button" class="btn btn-brass btn-sm" id="db-btn-save" title="Desteyi Kaydet">Desteyi Kaydet</button>
          <button type="button" class="btn btn-danger btn-sm" id="db-btn-delete" title="Kayıtlı Desteyi Sil" ${
            editingDeckId ? '' : 'disabled'
          }>Desteyi Sil</button>
        </div>
        <button type="button" class="btn btn-primary db-play-btn" id="db-btn-play" ${
          validation.valid ? '' : 'disabled'
        }>
          <span aria-hidden="true">戦</span>
          <span>Bu Desteyle Oyna</span>
        </button>
      </div>
    `;

    const listHost = aside.querySelector('#db-deck-list');
    if (listHost && uniqueEntries.length > 0) {
      const frag = document.createDocumentFragment();
      for (const { card, count } of uniqueEntries) {
        const rarity = getRarityInfo(card.rarity);
        const faction = getFactionInfo(card);
        const row = document.createElement('button');
        row.type = 'button';
        row.className = `db-deck-row db-deck-row--${rarity.id}`;
        row.style.setProperty('--row-rarity', rarity.color);
        row.style.setProperty('--row-accent', faction.accent);
        row.title = '1 adet çıkarmak için tıkla';

        row.innerHTML = `
          <span class="db-deck-row__cost">${card.cost}</span>
          <span class="db-deck-row__name">${escapeHtml(card.name)}</span>
          <span class="db-deck-row__qty">${card.rarity === 'legendary' ? '♛' : `×${count}`}</span>
        `;

        row.addEventListener('click', () => removeOneCopy(card.id));
        attachInspectorHandlers(row, () => ({ card, runtimeMinion: null }));
        frag.appendChild(row);
      }
      listHost.appendChild(frag);
    }

    aside.querySelector('#db-deck-name')?.addEventListener('input', (e) => {
      deckName = e.target.value;
    });

    aside.querySelector('#db-saved-select')?.addEventListener('change', (e) => {
      const val = e.target.value;
      sound.playClick();
      if (val === '__new__') {
        editingDeckId = null;
        deckName = `${VILLAGES[villageId]?.shortName || villageId} Yeni Destesi`;
        renderSidebar();
      } else {
        const found = savedDecks.find((d) => d.id === val);
        if (found) {
          editingDeckId = found.id;
          deckName = found.name;
          workingCards = [...(found.cards || [])];
          renderCollectionAndSidebar();
        }
      }
    });

    aside.querySelector('#db-btn-load-starter')?.addEventListener('click', () => {
      const starter = STARTER_DECKS[villageId];
      if (!starter) return;
      sound.playCardRustle();
      editingDeckId = null;
      deckName = `${starter.name} (Kopya)`;
      workingCards = [...starter.cards];
      showToast(`${starter.name} yüklendi.`, 'info');
      renderCollectionAndSidebar();
    });

    aside.querySelector('#db-btn-clear')?.addEventListener('click', () => {
      sound.playCardRustle();
      workingCards = [];
      renderCollectionAndSidebar();
    });

    aside.querySelector('#db-btn-save')?.addEventListener('click', handleSaveDeck);
    aside.querySelector('#db-btn-delete')?.addEventListener('click', handleDeleteDeck);
    aside.querySelector('#db-btn-play')?.addEventListener('click', handlePlayWithDeck);
  }

  renderAll();

  return {
    destroy() {
      hideHoverInspector();
    },
  };
}
