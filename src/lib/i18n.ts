export type AppLang = 'en' | 'zh';

export interface CopySet {
  nav: {
    home: string;
    story: string;
    menu: string;
    signatures: string;
    offers: string;
    gallery: string;
    reservations: string;
    contact: string;
    admin: string;
    bag: string;
    account: string;
    reserveCta: string;
    searchPlaceholder: string;
  };
  hero: {
    exploreMenu: string;
    bookTable: string;
    atmosphereLabel: string;
  };
  sections: {
    signaturesKicker: string;
    signaturesTitle: string;
    menuKicker: string;
    menuTitle: string;
    storyKicker: string;
    storyTitle: string;
    galleryKicker: string;
    galleryTitle: string;
    offersKicker: string;
    faqKicker: string;
    faqTitle: string;
  };
  search: {
    title: string;
    popularLabel: string;
    categoriesLabel: string;
    suggestionsLabel: string;
    noResults: string;
    quickAdd: string;
  };
  mega: {
    allCategories: string;
    featuredLabel: string;
    exploreAll: string;
    reserveNote: string;
  };
}

export const COPY: Record<AppLang, CopySet> = {
  en: {
    nav: {
      home: 'Home',
      story: 'Our Story',
      menu: 'Menu',
      signatures: 'Signatures',
      offers: 'Offers',
      gallery: 'Gallery',
      reservations: 'Reservations',
      contact: 'Contact',
      admin: 'Admin',
      bag: 'Bag',
      account: 'Account',
      reserveCta: 'Reserve',
      searchPlaceholder: 'Search dishes, tea, ingredients...',
    },
    hero: {
      exploreMenu: 'Explore Menu',
      bookTable: 'Reserve a Table',
      atmosphereLabel: 'Local-time atmosphere',
    },
    sections: {
      signaturesKicker: "Chef's Signature Collection",
      signaturesTitle: 'Four sculptural plates of the courtyard',
      menuKicker: 'Seasonal Menu Discovery',
      menuTitle: 'Crafted by course, season, and flame',
      storyKicker: 'Philosophy & Craft',
      storyTitle: 'Rooted in Suzhou water-gardens, honed by quiet flame',
      galleryKicker: 'Gallery & Light Studies',
      galleryTitle: 'One courtyard, four shifting moods',
      offersKicker: 'Seasonal Privileges',
      faqKicker: 'Guest Guide',
      faqTitle: 'Frequently asked questions',
    },
    search: {
      title: 'Discover the menu',
      popularLabel: 'Popular searches',
      categoriesLabel: 'Browse categories',
      suggestionsLabel: 'Curated selections',
      noResults: 'No dishes match that search yet.',
      quickAdd: 'Add',
    },
    mega: {
      allCategories: 'Culinary Chapters',
      featuredLabel: 'Chef Spotlight',
      exploreAll: 'View full menu',
      reserveNote: 'Evening courtyard tables fill quickly — reserve ahead.',
    },
  },
  zh: {
    nav: {
      home: '首頁',
      story: '品牌故事',
      menu: '時令菜單',
      signatures: '主廚招牌',
      offers: '期間限定',
      gallery: '庭院光影',
      reservations: '線上訂位',
      contact: '聯絡我們',
      admin: '後台管理',
      bag: '點餐袋',
      account: '會員',
      reserveCta: '訂位',
      searchPlaceholder: '搜尋菜色、茶飲、食材...',
    },
    hero: {
      exploreMenu: '瀏覽菜單',
      bookTable: '預約席位',
      atmosphereLabel: '依當地時間自動切換',
    },
    sections: {
      signaturesKicker: '主廚典藏系列',
      signaturesTitle: '四道構築庭院風景的經典美饌',
      menuKicker: '時令菜單探索',
      menuTitle: '循序、應季、以靜火淬鍊風味',
      storyKicker: '料理哲學',
      storyTitle: '承襲蘇州園林意境，融匯當代粵滬火候',
      galleryKicker: '光影畫廊',
      galleryTitle: '一座庭院，四時光色流轉',
      offersKicker: '季節禮遇',
      faqKicker: '賓客指南',
      faqTitle: '常見問題',
    },
    search: {
      title: '探索時令料理',
      popularLabel: '熱門搜尋',
      categoriesLabel: '瀏覽分類',
      suggestionsLabel: '精選推薦',
      noResults: '找不到符合條件的菜色。',
      quickAdd: '加入',
    },
    mega: {
      allCategories: '十二道菜單章節',
      featuredLabel: '主廚推薦焦點',
      exploreAll: '瀏覽完整菜單',
      reserveNote: '晚間水池席位限量開放，建議提前預約。',
    },
  },
};
