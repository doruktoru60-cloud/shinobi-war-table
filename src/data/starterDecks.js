import { CARD_MAP } from './cards.js';
import { RARITIES, VILLAGES } from './villages.js';

const STORAGE_KEY = 'shinobi_war_table_user_decks_v1';

export const STARTER_DECKS = {
  konoha: {
    id: 'starter_konoha',
    name: 'Ateşin İradesi (Hazır Deste)',
    village: 'konoha',
    isStarter: true,
    description: 'Gölge klonları, hızlı tempo büyüleri ve Konoha\'nın üç nesil efsaneleriyle dengeli bir orta-tempo destesi.',
    cards: [
      'konoha_sakura_genin', 'konoha_sakura_genin',
      'neutral_academy_genin', 'neutral_academy_genin',
      'konoha_naruto_genin', 'konoha_naruto_genin',
      'konoha_sasuke_genin', 'konoha_sasuke_genin',
      'konoha_kunai_weapon', 'konoha_kunai_weapon',
      'neutral_anbu_scout', 'neutral_anbu_scout',
      'konoha_obito_genin', 'konoha_obito_genin',
      'konoha_kage_bunshin', 'konoha_kage_bunshin',
      'konoha_rasengan', 'konoha_rasengan',
      'neutral_kai_dispel',
      'konoha_itachi_anbu', 'konoha_itachi_anbu',
      'konoha_kakashi_copy',
      'konoha_fireball', 'konoha_fireball',
      'konoha_naruto_shippuden',
      'konoha_sakura_shippuden',
      'konoha_minato',
      'konoha_kakashi_hokage',
      'konoha_sasuke_hokage',
      'konoha_naruto_hokage'
    ]
  },
  suna: {
    id: 'starter_suna',
    name: 'Çöl Kalesi (Hazır Deste)',
    village: 'suna',
    isStarter: true,
    description: 'Zırh istifleme, kukla sinerjisi ve güçlü yok etme büyüleriyle uzun savaşları domine eden kontrol destesi.',
    cards: [
      'neutral_academy_genin', 'neutral_academy_genin',
      'suna_sand_sentinel', 'suna_sand_sentinel',
      'suna_sand_coffin', 'suna_sand_coffin',
      'suna_puppet_threads', 'suna_puppet_threads',
      'neutral_anbu_scout', 'neutral_anbu_scout',
      'neutral_shinobi_medic',
      'suna_temari', 'suna_temari',
      'suna_kankuro', 'suna_kankuro',
      'suna_wind_scythe', 'suna_wind_scythe',
      'suna_iron_sand_blade', 'suna_iron_sand_blade',
      'neutral_chakra_scroll',
      'suna_gaara_genin', 'suna_gaara_genin',
      'suna_chiyo', 'suna_chiyo',
      'suna_sasori',
      'suna_sand_burial', 'suna_sand_burial',
      'akatsuki_sasori',
      'suna_gaara_kazekage',
      'akatsuki_pain'
    ]
  },
  kiri: {
    id: 'starter_kiri',
    name: 'Kanlı Sis Kılıçları (Hazır Deste)',
    village: 'kiri',
    isStarter: true,
    description: 'Sis Örtüsü suikastçıları, silah kombinasyonları ve Genjutsu kontrolüyle rakibi kilitleyen kurnaz deste.',
    cards: [
      'neutral_kawarimi', 'neutral_kawarimi',
      'kiri_haku', 'kiri_haku',
      'kiri_mist_assassin', 'kiri_mist_assassin',
      'kiri_hidden_mist', 'kiri_hidden_mist',
      'neutral_anbu_scout', 'neutral_anbu_scout',
      'neutral_kai_dispel',
      'kiri_suigetsu', 'kiri_suigetsu',
      'kiri_chojuro_genin', 'kiri_chojuro_genin',
      'neutral_poison_assassin', 'neutral_poison_assassin',
      'kiri_water_dragon', 'kiri_water_dragon',
      'kiri_samehada_weapon', 'kiri_samehada_weapon',
      'kiri_zabuza', 'kiri_zabuza',
      'kiri_kisame', 'kiri_kisame',
      'kiri_acid_mist',
      'neutral_sasuke_shippuden',
      'kiri_mei_terumi',
      'kiri_chojuro_mizukage',
      'akatsuki_kisame'
    ]
  },
  kumo: {
    id: 'starter_kumo',
    name: 'Şimşek Fırtınası (Hazır Deste)',
    village: 'kumo',
    isStarter: true,
    description: 'Shunshin, Çift Darbe ve doğrudan yıldırım hasarıyla rakibe nefes aldırmayan saldırgan deste.',
    cards: [
      'kumo_omoi', 'kumo_omoi',
      'neutral_academy_genin', 'neutral_academy_genin',
      'kumo_samui', 'kumo_samui',
      'kumo_lariat', 'kumo_lariat',
      'neutral_anbu_scout', 'neutral_anbu_scout',
      'kumo_karui', 'kumo_karui',
      'kumo_c_medic', 'kumo_c_medic',
      'kumo_lightning_cloak', 'kumo_lightning_cloak',
      'kumo_seven_blades', 'kumo_seven_blades',
      'akatsuki_muhur_ritueli',
      'kumo_darui_shippuden', 'kumo_darui_shippuden',
      'kumo_black_panther', 'kumo_black_panther',
      'akatsuki_hidan',
      'kumo_killer_bee',
      'neutral_sasuke_shippuden',
      'neutral_jonin_captain',
      'kumo_raikage_a',
      'kumo_darui_raikage',
      'akatsuki_itachi'
    ]
  },
  iwa: {
    id: 'starter_iwa',
    name: 'Sarsılmaz Dağ (Hazır Deste)',
    village: 'iwa',
    isStarter: true,
    description: 'Aşılmaz Siper duvarları, patlayıcı Son Mühürler ve Jinton ayrıştırma gücüyle kaya gibi sağlam deste.',
    cards: [
      'neutral_academy_genin',
      'iwa_stone_sentinel', 'iwa_stone_sentinel',
      'iwa_earth_wall', 'iwa_earth_wall',
      'neutral_shinobi_medic', 'neutral_shinobi_medic',
      'neutral_anbu_scout', 'neutral_anbu_scout',
      'iwa_akatsuchi', 'iwa_akatsuchi',
      'iwa_kurotsuchi_shippuden', 'iwa_kurotsuchi_shippuden',
      'iwa_weighted_boulder', 'iwa_weighted_boulder',
      'neutral_chunin_guard', 'neutral_chunin_guard',
      'iwa_kitsuchi', 'iwa_kitsuchi',
      'iwa_deidara', 'iwa_deidara',
      'iwa_obsidian_hammer', 'iwa_obsidian_hammer',
      'iwa_earth_golem', 'iwa_earth_golem',
      'akatsuki_deidara',
      'iwa_kurotsuchi_tsuchikage',
      'iwa_particle_style',
      'iwa_onoki',
      'akatsuki_shinra_tensei'
    ]
  }
};

export function validateDeck(villageId, cardIds) {
  const errors = [];
  const countsById = {};
  const curve = [0, 0, 0, 0, 0, 0, 0, 0];
  const ids = Array.isArray(cardIds) ? cardIds : [];

  if (!VILLAGES[villageId]) {
    errors.push(`Geçersiz köy kimliği: ${villageId}`);
  }

  for (const id of ids) {
    const card = CARD_MAP[id];
    if (!card || !card.collectible) {
      errors.push(`Koleksiyon dışı veya bilinmeyen kart: ${id}`);
      continue;
    }
    if (card.village !== villageId && card.village !== 'neutral') {
      errors.push(`${card.name} bu köye ait değil.`);
    }
    countsById[id] = (countsById[id] || 0) + 1;
    const costBucket = Math.min(7, Math.max(0, card.cost));
    curve[costBucket] += 1;
  }

  for (const [id, qty] of Object.entries(countsById)) {
    const card = CARD_MAP[id];
    if (!card) continue;
    const maxAllowed = RARITIES[card.rarity]?.maxCopies ?? 2;
    if (qty > maxAllowed) {
      if (card.rarity === 'legendary') {
        errors.push(`Efsanevi karttan en fazla 1 adet eklenebilir: ${card.name} (${qty}/1).`);
      } else {
        errors.push(`Bir karttan en fazla ${maxAllowed} adet eklenebilir: ${card.name} (${qty}/${maxAllowed}).`);
      }
    }
  }

  const count = ids.length;
  if (count < 30) {
    errors.push(`Deste tam 30 kart olmalıdır (${count}/30 — ${30 - count} kart eksik).`);
  } else if (count > 30) {
    errors.push(`Deste en fazla 30 kart olabilir (${count}/30 — ${count - 30} kart fazla).`);
  }

  return {
    valid: errors.length === 0,
    errors,
    count,
    countsById,
    curve
  };
}

export function loadUserDecks() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (d) => d && typeof d.id === 'string' && typeof d.village === 'string' && Array.isArray(d.cards)
    );
  } catch {
    return [];
  }
}

export function saveUserDeck(deck) {
  if (!deck || !deck.village || !Array.isArray(deck.cards)) {
    return { ok: false, error: 'Geçersiz deste verisi.' };
  }
  const check = validateDeck(deck.village, deck.cards);
  if (!check.valid) {
    return { ok: false, error: check.errors[0], validation: check };
  }

  const decks = loadUserDecks();
  const id = deck.id && !deck.id.startsWith('starter_')
    ? deck.id
    : `user_${deck.village}_${Date.now()}`;
  const cleanDeck = {
    id,
    name: (deck.name || 'Özel Shinobi Destesi').trim().slice(0, 48),
    village: deck.village,
    description: (deck.description || 'Oyuncu tarafından oluşturulan özel deste.').trim().slice(0, 160),
    cards: [...deck.cards],
    isStarter: false,
    updatedAt: Date.now()
  };

  const idx = decks.findIndex((d) => d.id === id);
  if (idx >= 0) {
    decks[idx] = cleanDeck;
  } else {
    decks.push(cleanDeck);
  }

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(decks));
    }
    return { ok: true, deck: cleanDeck, decks };
  } catch {
    return { ok: false, error: 'Tarayıcı depolama alanına kaydedilemedi.' };
  }
}

export function deleteUserDeck(deckId) {
  const decks = loadUserDecks().filter((d) => d.id !== deckId);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(decks));
    }
    return { ok: true, decks };
  } catch {
    return { ok: false, error: 'Deste silinemedi.' };
  }
}

export function getDecksForVillage(villageId) {
  const starter = STARTER_DECKS[villageId];
  const userDecks = loadUserDecks().filter((d) => d.village === villageId);
  return starter ? [starter, ...userDecks] : userDecks;
}
