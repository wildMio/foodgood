import { banquetSets } from '../data/banquet-sets';
import { menuCategories, signatureDish } from '../data/menu';
import { store } from '../data/store';

const url = (path: string) => `${store.siteUrl}${path}`;

const context = 'https://schema.org';

/** 網站（WebSite）：影響 Google 搜尋結果顯示的網站名稱 */
export function websiteJsonLd() {
  return {
    '@type': 'WebSite',
    '@id': url('/#website'),
    name: store.name,
    alternateName: store.alternateNames,
    url: url('/'),
    inLanguage: 'zh-Hant-TW',
  };
}

/** 店家（Restaurant）：只放在呈現店家資訊的首頁 */
export function restaurantJsonLd() {
  return {
    '@type': 'Restaurant',
    '@id': url('/#restaurant'),
    name: store.name,
    description: store.intro[0],
    url: url('/'),
    image: url(store.ogImage.path),
    logo: url('/icon-512.png'),
    telephone: store.telephone,
    servesCuisine: store.servesCuisine,
    priceRange: '$$',
    acceptsReservations: true,
    hasMenu: url('/menu'),
    hasMap: store.mapUrl,
    // 與 Google 商家檔案建立同一實體的關聯
    sameAs: [store.mapsPlaceUrl],
    address: {
      '@type': 'PostalAddress',
      streetAddress: store.addressParts.street,
      addressLocality: store.addressParts.locality,
      addressRegion: store.addressParts.region,
      postalCode: store.addressParts.postalCode,
      addressCountry: 'TW',
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: store.geo.lat,
      longitude: store.geo.lng,
    },
    openingHoursSpecification: store.hours.map(({ open, close }) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: [
        'Monday',
        'Tuesday',
        'Wednesday',
        'Thursday',
        'Friday',
        'Saturday',
        'Sunday',
      ],
      opens: open,
      closes: close,
    })),
  };
}

const offer = (price: string | number, name?: string) => ({
  '@type': 'Offer',
  ...(name ? { name } : {}),
  price: String(price),
  priceCurrency: 'TWD',
});

/** 單點菜單（/menu） */
export function menuJsonLd() {
  return {
    '@type': 'Menu',
    '@id': url('/menu#menu'),
    name: `${store.name}菜單`,
    url: url('/menu'),
    inLanguage: 'zh-Hant-TW',
    hasMenuSection: [
      {
        '@type': 'MenuSection',
        name: '招牌',
        hasMenuItem: [
          {
            '@type': 'MenuItem',
            name: signatureDish.label,
            description: `${signatureDish.summary}，時價`,
          },
        ],
      },
      ...menuCategories.map((category) => ({
        '@type': 'MenuSection',
        name: category.label,
        hasMenuItem: category.items.map((item) => ({
          '@type': 'MenuItem',
          name: item.label,
          offers: item.prices.flatMap((price, index) =>
            price === null
              ? []
              : [offer(price, category.sizes[index] || undefined)]
          ),
        })),
      })),
    ],
  };
}

/** 合菜（/menu-collection） */
export function collectionJsonLd() {
  return {
    '@type': 'Menu',
    '@id': url('/menu-collection#menu'),
    name: `${store.name}精選合菜`,
    url: url('/menu-collection'),
    inLanguage: 'zh-Hant-TW',
    hasMenuSection: {
      '@type': 'MenuSection',
      name: '合菜',
      hasMenuItem: banquetSets.map((set) => ({
        '@type': 'MenuItem',
        name: `${set.price.toLocaleString('zh-TW')} 元合菜`,
        description: set.items.join('、'),
        offers: offer(set.price),
      })),
    },
  };
}

export type JsonLdPage = 'home' | 'menu' | 'collection';

/** 依頁面組成單一 JSON-LD（@graph） */
export function jsonLdFor(page: JsonLdPage) {
  const graph = {
    home: () => [websiteJsonLd(), restaurantJsonLd()],
    menu: () => [menuJsonLd()],
    collection: () => [collectionJsonLd()],
  }[page]();
  return { '@context': context, '@graph': graph };
}
