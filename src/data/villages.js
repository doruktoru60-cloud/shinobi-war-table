export const VILLAGES = {
  konoha: {
    id: 'konoha',
    name: 'Yaprak Köyü',
    shortName: 'Konoha',
    leaderTitle: 'Hokage',
    motto: 'Ateşin İradesi asla sönmez.',
    accent: '#2e5c3e',
    accentSoft: '#497d5a',
    emblem: '木',
    portrait: 'assets/art/hero-konoha.jpg',
    heroPower: {
      id: 'hp_konoha',
      name: 'Gölge Klonu',
      cost: 2,
      targetType: 'none',
      description: '1/1 Gölge Klonu çağır.'
    }
  },
  suna: {
    id: 'suna',
    name: 'Kum Köyü',
    shortName: 'Suna',
    leaderTitle: 'Kazekage',
    motto: 'Çöl rüzgârı en sert zırhı bile aşındırır.',
    accent: '#b57a2e',
    accentSoft: '#d19849',
    emblem: '砂',
    portrait: 'assets/art/hero-suna.jpg',
    heroPower: {
      id: 'hp_suna',
      name: 'Kum Kalkanı',
      cost: 2,
      targetType: 'none',
      description: 'Kahramanına +2 Zırh kazandır.'
    }
  },
  kiri: {
    id: 'kiri',
    name: 'Sis Köyü',
    shortName: 'Kiri',
    leaderTitle: 'Mizukage',
    motto: 'Sessiz sisten yalnızca soğuk çelik çıkar.',
    accent: '#274e63',
    accentSoft: '#3f738f',
    emblem: '霧',
    portrait: 'assets/art/hero-kiri.jpg',
    heroPower: {
      id: 'hp_kiri',
      name: 'Sis Hançeri',
      cost: 2,
      targetType: 'none',
      description: '1/2 Sis Hançeri silahı kuşan.'
    }
  },
  kumo: {
    id: 'kumo',
    name: 'Bulut Köyü',
    shortName: 'Kumo',
    leaderTitle: 'Raikage',
    motto: 'Yıldırım gibi vur, gök gürültüsü gibi ez.',
    accent: '#8c6d23',
    accentSoft: '#b38e37',
    emblem: '雲',
    portrait: 'assets/art/hero-kumo.jpg',
    heroPower: {
      id: 'hp_kumo',
      name: 'Yıldırım Kıvılcımı',
      cost: 2,
      targetType: 'any',
      description: 'Seçilen hedefe 1 hasar ver.'
    }
  },
  iwa: {
    id: 'iwa',
    name: 'Kaya Köyü',
    shortName: 'Iwa',
    leaderTitle: 'Tsuchikage',
    motto: 'Dağ kadar sarsılmaz irade zaferi getirir.',
    accent: '#8f3e29',
    accentSoft: '#b5563d',
    emblem: '岩',
    portrait: 'assets/art/hero-iwa.jpg',
    heroPower: {
      id: 'hp_iwa',
      name: 'Toprak Siperi',
      cost: 2,
      targetType: 'none',
      description: '0/2 Siper Kaya Duvarı çağır.'
    }
  }
};

export const VILLAGE_LIST = Object.values(VILLAGES);

export const NEUTRAL_META = {
  id: 'neutral',
  name: 'Tarafsız',
  shortName: 'Tarafsız',
  accent: '#6b5d4d',
  accentSoft: '#8a7a67',
  emblem: '忍'
};

export const AKATSUKI_META = {
  id: 'akatsuki',
  name: 'Akatsuki',
  shortName: 'Akatsuki',
  accent: '#8f1d1d',
  accentSoft: '#b83232',
  emblem: '暁'
};

export const ERAS = {
  genin: {
    id: 'genin',
    name: 'Genin',
    label: 'Genin Dönemi',
    color: '#5a7d50'
  },
  shippuden: {
    id: 'shippuden',
    name: 'Shippuden',
    label: 'Shippuden Dönemi',
    color: '#b86b27'
  },
  kage: {
    id: 'kage',
    name: 'Kage',
    label: 'Kage Zirvesi',
    color: '#c4962c'
  },
  akatsuki: {
    id: 'akatsuki',
    name: 'Akatsuki',
    label: 'Akatsuki Gölgeleri',
    color: '#8f1d1d'
  }
};

export const RARITIES = {
  common: {
    id: 'common',
    name: 'Sıradan',
    maxCopies: 2,
    color: '#8d887e'
  },
  rare: {
    id: 'rare',
    name: 'Nadir',
    maxCopies: 2,
    color: '#2b6cb0'
  },
  epic: {
    id: 'epic',
    name: 'Destansı',
    maxCopies: 2,
    color: '#7b3b74'
  },
  legendary: {
    id: 'legendary',
    name: 'Efsanevi',
    maxCopies: 1,
    color: '#d4a238'
  }
};
