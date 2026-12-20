// Shinobi Savaş Masası — Main Application Bootstrap & Hash/State Router
import { VILLAGES } from './data/villages.js';
import { STARTER_DECKS, getDecksForVillage } from './data/starterDecks.js';
import { mountVillageSelectView } from './ui/villageSelectView.js';
import { mountDeckBuilderView } from './ui/deckBuilderView.js';
import { mountBattleView } from './ui/battleView.js';
import { hideHoverInspector, closeModal } from './ui/cardRenderer.js';

const PREF_KEY = 'shinobi_war_table_prefs_v1';

function loadPrefs() {
  try {
    const raw = window.localStorage.getItem(PREF_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function savePrefs(prefs) {
  try {
    window.localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
  } catch {
    // Never crash on unavailable localStorage
  }
}

const savedPrefs = loadPrefs();

const appState = {
  route: 'select', // 'select' | 'deckbuilder' | 'battle'
  selectedVillage: VILLAGES[savedPrefs.selectedVillage] ? savedPrefs.selectedVillage : 'konoha',
  selectedDeckId: savedPrefs.selectedDeckId || null,
  opponentVillage: savedPrefs.opponentVillage || 'random',
  lastMatchConfig: null,
};

let currentViewHandle = null;

function getAppContainer() {
  return document.getElementById('app');
}

function unmountCurrentView() {
  if (currentViewHandle && typeof currentViewHandle.destroy === 'function') {
    try {
      currentViewHandle.destroy();
    } catch {
      // ignore teardown errors
    }
  }
  currentViewHandle = null;
  hideHoverInspector();
  closeModal();
}

function updateSelection(partial) {
  if (partial.selectedVillage && VILLAGES[partial.selectedVillage]) {
    appState.selectedVillage = partial.selectedVillage;
  }
  if ('selectedDeckId' in partial) {
    appState.selectedDeckId = partial.selectedDeckId;
  }
  if (partial.opponentVillage) {
    appState.opponentVillage = partial.opponentVillage;
  }
  savePrefs({
    selectedVillage: appState.selectedVillage,
    selectedDeckId: appState.selectedDeckId,
    opponentVillage: appState.opponentVillage,
  });
}

function setHashQuietly(route) {
  const targetHash = `#${route}`;
  if (window.location.hash !== targetHash) {
    try {
      window.history.replaceState(null, '', targetHash);
    } catch {
      window.location.hash = targetHash;
    }
  }
}

function navigate(route, params = {}) {
  if (params.village && VILLAGES[params.village]) {
    appState.selectedVillage = params.village;
  }
  if ('deckId' in params) {
    appState.selectedDeckId = params.deckId;
  }

  unmountCurrentView();
  const root = getAppContainer();
  if (!root) return;

  appState.route = route;
  document.body.classList.toggle('is-battle-mode', route === 'battle');
  setHashQuietly(route);

  const actions = {
    navigate,
    updateSelection,
    startBattle,
    rematch,
  };

  if (route === 'deckbuilder') {
    currentViewHandle = mountDeckBuilderView(root, appState, actions);
  } else if (route === 'battle' && appState.lastMatchConfig) {
    currentViewHandle = mountBattleView(root, appState.lastMatchConfig, actions);
  } else {
    appState.route = 'select';
    document.body.classList.remove('is-battle-mode');
    setHashQuietly('select');
    currentViewHandle = mountVillageSelectView(root, appState, actions);
  }
}

function startBattle({ playerVillage, playerDeck, aiVillage }) {
  const resolvedPlayerVillage = VILLAGES[playerVillage] ? playerVillage : 'konoha';
  const resolvedAiVillage = VILLAGES[aiVillage] ? aiVillage : (resolvedPlayerVillage === 'konoha' ? 'suna' : 'konoha');

  let resolvedPlayerDeck = playerDeck;
  if (!resolvedPlayerDeck || !Array.isArray(resolvedPlayerDeck.cards) || resolvedPlayerDeck.cards.length !== 30) {
    const decks = getDecksForVillage(resolvedPlayerVillage);
    resolvedPlayerDeck = decks[0] || STARTER_DECKS[resolvedPlayerVillage];
  }

  const aiDeck = STARTER_DECKS[resolvedAiVillage] || STARTER_DECKS.suna;

  appState.lastMatchConfig = {
    playerVillage: resolvedPlayerVillage,
    playerDeck: {
      ...resolvedPlayerDeck,
      cards: [...resolvedPlayerDeck.cards],
    },
    aiVillage: resolvedAiVillage,
    aiDeck: {
      ...aiDeck,
      cards: [...aiDeck.cards],
    },
  };

  navigate('battle');
}

function rematch() {
  if (!appState.lastMatchConfig) {
    navigate('select');
    return;
  }
  navigate('battle');
}

function handleHashChange() {
  const raw = (window.location.hash || '').replace(/^#/, '').trim();
  if (raw === appState.route) return;
  if (raw === 'deckbuilder') {
    navigate('deckbuilder');
  } else if (raw === 'battle' && appState.lastMatchConfig) {
    navigate('battle');
  } else {
    navigate('select');
  }
}

window.addEventListener('hashchange', handleHashChange);

function boot() {
  const initialHash = (window.location.hash || '').replace(/^#/, '').trim();
  if (initialHash === 'deckbuilder') {
    navigate('deckbuilder');
  } else {
    navigate('select');
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
