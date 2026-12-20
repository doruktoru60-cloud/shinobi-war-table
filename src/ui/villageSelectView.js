// Shinobi Savaş Masası — Title & Village Select Screen
import { VILLAGES, VILLAGE_LIST } from '../data/villages.js';
import { CARDS, getCollectibleCardsForVillage } from '../data/cards.js';
import { STARTER_DECKS, getDecksForVillage } from '../data/starterDecks.js';
import {
  escapeHtml,
  renderCardElement,
  openGlossaryModal,
  hideHoverInspector,
  showToast,
} from './cardRenderer.js';
import { sound } from './sound.js';

export function mountVillageSelectView(container, appState, actions) {
  hideHoverInspector();

  let selectedVillage = appState.selectedVillage || 'konoha';
  if (!VILLAGES[selectedVillage]) selectedVillage = VILLAGE_LIST[0]?.id || 'konoha';

  let selectedDeckId = appState.selectedDeckId || null;
  let opponentVillage = appState.opponentVillage || 'random';

  function getAvailableDecks(villageId) {
    const list = getDecksForVillage ? getDecksForVillage(villageId) : [];
    if (list && list.length > 0) return list;
    const starter = STARTER_DECKS[villageId];
    return starter ? [starter] : [];
  }

  function ensureDeckSelection() {
    const decks = getAvailableDecks(selectedVillage);
    if (!decks.some((d) => d.id === selectedDeckId)) {
      selectedDeckId = decks[0]?.id || null;
    }
    return decks;
  }

  function getSignatureLegendaries(villageId) {
    const pool = getCollectibleCardsForVillage ? getCollectibleCardsForVillage(villageId) : CARDS;
    const villageLegs = pool.filter((c) => c.village === villageId && c.rarity === 'legendary');
    if (villageLegs.length >= 3) return villageLegs.slice(0, 3);
    const extras = pool.filter(
      (c) => c.village === villageId && (c.rarity === 'epic' || c.rarity === 'legendary')
    );
    const merged = [...villageLegs];
    for (const c of extras) {
      if (!merged.some((m) => m.id === c.id)) merged.push(c);
      if (merged.length >= 3) break;
    }
    return merged;
  }

  function render() {
    hideHoverInspector();
    const village = VILLAGES[selectedVillage] || VILLAGE_LIST[0];
    const decks = ensureDeckSelection();
    const activeDeck = decks.find((d) => d.id === selectedDeckId) || decks[0];
    const signatureCards = getSignatureLegendaries(selectedVillage);

    container.innerHTML = `
      <div class="village-screen" data-village="${escapeHtml(village.id)}">
        <header class="title-header panel-wood">
          <div class="title-header__brand">
            <div class="wax-seal title-header__hanko" aria-hidden="true">忍</div>
            <div>
              <h1 class="title-header__name">Shinobi Savaş Masası</h1>
              <p class="title-header__tagline">Beş Büyük Köyün Taktiksel Kart Düellosu</p>
            </div>
          </div>

          <nav class="title-header__actions" aria-label="Üst menü">
            <button type="button" class="btn btn-ghost" id="btn-open-glossary">
              <span aria-hidden="true">巻</span>
              <span>Mekanikler Sözlüğü</span>
            </button>
            <button type="button" class="btn btn-brass" id="btn-open-deckbuilder">
              <span aria-hidden="true">◈</span>
              <span>Deste Kurucu &amp; Koleksiyon</span>
            </button>
            <button type="button" class="btn btn-ghost btn-icon" id="btn-toggle-mute" title="${
              sound.isMuted() ? 'Sesi Aç' : 'Sesi Kapat'
            }" aria-label="${sound.isMuted() ? 'Sesi Aç' : 'Sesi Kapat'}">
              ${sound.isMuted() ? '🔇' : '🔊'}
            </button>
          </nav>
        </header>

        <main class="village-main">
          <section class="village-banners-section" aria-label="Köy seçimi">
            <div class="section-heading">
              <hr class="brass-divider" />
              <h2>Beş Büyük Köyden Birini Seç</h2>
              <hr class="brass-divider" />
            </div>

            <div class="village-banners-grid" role="radiogroup" aria-label="Beş Büyük Köy">
              ${VILLAGE_LIST.map((v) => {
                const isSelected = v.id === selectedVillage;
                return `
                  <button
                    type="button"
                    class="village-banner ${isSelected ? 'is-selected' : ''}"
                    data-village="${escapeHtml(v.id)}"
                    data-village-id="${escapeHtml(v.id)}"
                    role="radio"
                    aria-checked="${isSelected ? 'true' : 'false'}"
                  >
                    <div class="village-banner__art-wrap">
                      <img src="${escapeHtml(v.portrait)}" alt="${escapeHtml(v.name)}" class="village-banner__img" draggable="false" />
                      <div class="village-banner__vignette"></div>
                      <div class="wax-seal village-banner__seal" aria-hidden="true">
                        ${escapeHtml(v.emblem || '忍')}
                      </div>
                    </div>
                    <div class="village-banner__plate">
                      <span class="village-banner__short">${escapeHtml(v.shortName || v.name)}</span>
                      <span class="village-banner__leader">${escapeHtml(v.leaderTitle || '')}</span>
                    </div>
                  </button>
                `;
              }).join('')}
            </div>
          </section>

          <section class="village-dossier panel-wood" data-village="${escapeHtml(village.id)}" aria-label="Seçili köy özeti">
            <div class="dossier-left">
              <div class="dossier-header">
                <div class="dossier-crest" aria-hidden="true">
                  <span>${escapeHtml(village.emblem || '忍')}</span>
                </div>
                <div>
                  <div class="dossier-eyebrow">${escapeHtml(village.leaderTitle || 'Köy Lideri')}</div>
                  <h2 class="dossier-title">${escapeHtml(village.name)}</h2>
                  <p class="dossier-motto">“${escapeHtml(village.motto || '')}”</p>
                </div>
              </div>

              <div class="dossier-heropower">
                <div class="heropower-seal" title="Çakra Bedeli">
                  <span>${escapeHtml(village.heroPower?.cost ?? 2)}</span>
                </div>
                <div class="heropower-info">
                  <div class="heropower-info__label">Lider Gücü</div>
                  <div class="heropower-info__name">${escapeHtml(village.heroPower?.name || '')}</div>
                  <p class="heropower-info__desc">${escapeHtml(village.heroPower?.description || '')}</p>
                </div>
              </div>

              <div class="dossier-controls">
                <div class="dossier-field">
                  <label class="dossier-label" for="select-player-deck">Savaş Destesi</label>
                  <select id="select-player-deck" class="select-wood">
                    ${decks
                      .map(
                        (d) => `
                      <option value="${escapeHtml(d.id)}" ${d.id === activeDeck?.id ? 'selected' : ''}>
                        ${escapeHtml(d.name)} (${d.cards?.length || 30} kart)${d.isStarter ? ' · Hazır' : ''}
                      </option>
                    `
                      )
                      .join('')}
                  </select>
                </div>

                <div class="dossier-field">
                  <label class="dossier-label" for="select-opponent-village">Rakip Köy</label>
                  <select id="select-opponent-village" class="select-wood">
                    <option value="random" ${opponentVillage === 'random' ? 'selected' : ''}>Rastgele Büyük Köy</option>
                    ${VILLAGE_LIST.map(
                      (v) => `
                      <option value="${escapeHtml(v.id)}" ${opponentVillage === v.id ? 'selected' : ''}>
                        ${escapeHtml(v.name)} (${escapeHtml(v.shortName)})
                      </option>
                    `
                    ).join('')}
                  </select>
                </div>
              </div>

              <div class="dossier-cta-row">
                <button type="button" class="btn btn-primary btn-lg" id="btn-start-battle">
                  <span aria-hidden="true">戦</span>
                  <span>Savaşa Başla</span>
                </button>
                <button type="button" class="btn btn-brass" id="btn-edit-selected-deck">
                  Desteyi Düzenle
                </button>
              </div>
            </div>

            <div class="dossier-right">
              <div class="dossier-sigs-header">
                <h3>Köyün İmzası — Efsanevi Shinobiler</h3>
                <span class="dossier-sigs-hint">Ayrıntı için kartın üzerine gelin</span>
              </div>
              <div class="dossier-sigs-row" id="village-signature-cards"></div>
            </div>
          </section>
        </main>
      </div>
    `;

    // Mount signature legendary cards
    const sigHost = container.querySelector('#village-signature-cards');
    if (sigHost) {
      for (const card of signatureCards) {
        const cardEl = renderCardElement(card, { size: 'sm', mode: 'preview' });
        sigHost.appendChild(cardEl);
      }
    }

    // Bind village banners
    container.querySelectorAll('.village-banner').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.villageId;
        if (id && id !== selectedVillage) {
          sound.playCardRustle();
          selectedVillage = id;
          selectedDeckId = null;
          actions.updateSelection({ selectedVillage, selectedDeckId: null, opponentVillage });
          render();
        }
      });
    });

    // Deck select
    container.querySelector('#select-player-deck')?.addEventListener('change', (e) => {
      sound.playClick();
      selectedDeckId = e.target.value;
      actions.updateSelection({ selectedVillage, selectedDeckId, opponentVillage });
    });

    // Opponent select
    container.querySelector('#select-opponent-village')?.addEventListener('change', (e) => {
      sound.playClick();
      opponentVillage = e.target.value;
      actions.updateSelection({ selectedVillage, selectedDeckId, opponentVillage });
    });

    // Glossary button
    container.querySelector('#btn-open-glossary')?.addEventListener('click', () => {
      openGlossaryModal();
    });

    // Mute toggle
    const muteBtn = container.querySelector('#btn-toggle-mute');
    muteBtn?.addEventListener('click', () => {
      const muted = sound.toggleMute();
      muteBtn.textContent = muted ? '🔇' : '🔊';
      muteBtn.title = muted ? 'Sesi Aç' : 'Sesi Kapat';
    });

    // Deck builder buttons
    const openBuilder = () => {
      sound.playCardRustle();
      actions.updateSelection({ selectedVillage, selectedDeckId, opponentVillage });
      actions.navigate('deckbuilder', { village: selectedVillage, deckId: selectedDeckId });
    };
    container.querySelector('#btn-open-deckbuilder')?.addEventListener('click', openBuilder);
    container.querySelector('#btn-edit-selected-deck')?.addEventListener('click', openBuilder);

    // Start battle button
    container.querySelector('#btn-start-battle')?.addEventListener('click', () => {
      const deckToUse = ensureDeckSelection().find((d) => d.id === selectedDeckId) || ensureDeckSelection()[0];
      if (!deckToUse || !Array.isArray(deckToUse.cards) || deckToUse.cards.length !== 30) {
        sound.playDeny();
        showToast('Savaşa başlamak için geçerli 30 kartlık bir deste seçin.', 'error');
        return;
      }
      sound.playWaxSeal();
      let resolvedOpp = opponentVillage;
      if (resolvedOpp === 'random' || !VILLAGES[resolvedOpp]) {
        const pool = VILLAGE_LIST.filter((v) => v.id !== selectedVillage);
        const pick = pool[Math.floor(Math.random() * pool.length)] || VILLAGE_LIST[0];
        resolvedOpp = pick.id;
      }
      actions.updateSelection({ selectedVillage, selectedDeckId: deckToUse.id, opponentVillage });
      actions.startBattle({
        playerVillage: selectedVillage,
        playerDeck: deckToUse,
        aiVillage: resolvedOpp,
      });
    });
  }

  render();

  return {
    destroy() {
      hideHoverInspector();
    },
  };
}
