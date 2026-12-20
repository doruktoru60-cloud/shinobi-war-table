# Shinobi Savaş Masası — HANDOFF

**Shinobi Savaş Masası** is a zero-build Naruto × Hearthstone web card game written in pure **HTML5 + CSS3 + ES2022 JS Modules (`type="module"`)**. No Node.js, npm, backend, or API keys are required.

## Run Locally
Inside this folder, start a static HTTP server (ES modules require HTTP, not `file://`):

```powershell
python -m http.server 8765
```

Then open **http://127.0.0.1:8765** in your browser. *(VS Code **Live Server** on `index.html` also works.)*

## Architecture & Key Files
- `index.html` — Entry point (`Cinzel` + `Crimson Pro` fonts, inline SVG favicon, CSS load order: `theme.css` → `cards.css` → `vfx.css` → `board.css` → `deckbuilder.css`).
- `src/main.js` — Hash/state router between Village Select, Deck Builder, and Battle Arena.
- **Data (`src/data/`)**
  - `keywords.js` — 12 Naruto-adapted keywords (`jutsu`, `son_muhur`, `siper`, `shunshin`, `atilim`, `sis_ortusu`, `cakra_kalkani`, `cift_darbe`, `zehir`, `cakra_emme`, `genjutsu`, `cakra_gucu`).
  - `villages.js` — 5 Great Villages (`konoha`, `suna`, `kiri`, `kumo`, `iwa`) with unique 2-cost Hero Powers, plus `NEUTRAL_META`, `AKATSUKI_META`, `ERAS`, `RARITIES`.
  - `cards.js` — **87 collectible cards + 14 non-collectible tokens** (incl. 0-cost `token_coin`). Village-classified spells & weapons (3–4 spells + 1 weapon per village), **6 dual Akatsuki pairs** (Itachi, Sasori, Kisame, Deidara, Obito/Tobi, Orochimaru — each has both a village card and a Neutral Akatsuki card) + 6 core Akatsuki cards, and **8 multi-era progressions** (`genin`, `shippuden`, `kage`, `akatsuki`).
  - `starterDecks.js` — 5 legal 30-card starter decks + `validateDeck` (**strict Legendary max-1 copy**, non-Legendary max-2, total 30, village + neutral legality) + `localStorage` custom deck CRUD.
- **Engine (`src/engine/`)**
  - `effects.js` — 1:1 registry for all Hero Powers, card effects, and Deathrattles.
  - `gameEngine.js` — Full rules engine, `state.events`, and structured **`state.history`** (max 45 entries) with `lastDamageSource` attribution and `kills` (`killer → victim`) tracking.
  - `ai.js` — Non-mutating `planAiTurnStep(state)` + `executeAiAction(state, plan)` (+ `runAiTurnStep` wrapper) for slow, readable AI turns.
- **UI & VFX (`src/ui/`)**
  - `cardRenderer.js` — Collectible/hand cards, compact board minions, and hover keyword inspector.
  - `villageSelectView.js` — 5 wax-sealed village banners, deck/opponent pickers, Legendaries preview, and 12-keyword Glossary modal.
  - `deckBuilderView.js` — Filters (Source/Akatsuki, Era, Rarity, Type, Cost, search), live Chakra Curve, Legendary 1/1 cap UI, Save/Load/Delete/Play.
  - `battleView.js` — `100vh` zero-scroll arena, live SVG targeting arrow, **`Hız: 1x / 2x`** toggle, `.ai-reveal-spotlight`, visual card-art **History Rail** + hover popover with `☠ ÖLDÜRDÜ →` kill pairing and board highlights.
  - `spellVfx.js` — **22 unique spell VFX handlers** (`SPELL_VFX_HANDLERS`), 5 Hero Power VFX, attack lunge, summon slam, and death shatter.
  - `sound.js` — Gesture-gated Web Audio SFX (11 elemental/combat sounds, mute persisted in `localStorage`).
- **Styles (`styles/`)**
  - `theme.css` — Cedar wood, hammered brass, warm linen/parchment, crimson wax tokens (no neon/glassmorphism).
  - `cards.css` — Distinct architectural card & board-minion frames for all 5 villages + Neutral + obsidian-crimson Akatsuki.
  - `vfx.css`, `board.css`, `deckbuilder.css` — VFX animations, 100vh arena layout, deck builder layout.
- **Art (`assets/art/`) & Tools (`tools/`)**
  - **50 bespoke assets:** 14 hand-painted gouache `.jpg` files + 36 Ukiyo-e / Sumi-e woodblock `.svg` prints (generated via `tools/build_woodblock_art.py`, Python 3.12 + Pillow).

## Quick Note for Continuing Development
- Open this `shinobi-war-table` folder as your workspace in Antigravity (or any editor).
- Custom decks created in Deck Builder are stored per-browser in `localStorage` (not bundled inside the ZIP).
- Last verified clean in Chrome at `1440×900` and `1280×800`: 0 JS errors, 0 console warnings, 0 HTTP 404s.
