import { banquetSets } from '../data/banquet-sets';
import { store } from '../data/store';

const formatPrice = (price: number) => price.toLocaleString('zh-TW');

/** 地區簡稱，例如「桃園新屋」 */
const area = `${store.addressParts.region.replace(/[市縣]$/, '')}${store.addressParts.locality.replace(/區$/, '')}`;

const setPrices = banquetSets.map(({ price }) => price);

/** 合菜價格區間，例如「3,000–6,000」 */
export const banquetPriceRange = `${formatPrice(Math.min(...setPrices))}–${formatPrice(
  Math.max(...setPrices)
)}`;

/**
 * 各頁標題與描述，全部由 store／menu 資料推導，
 * 地址、電話或合菜價格變更時不需另外修改
 */
export const pageMeta = {
  home: {
    title: `${store.name}｜${area}客家鵝肉・合菜`,
    description: `${store.name}位於${store.address}，招牌白斬鵝肉、客家菜、熱炒與 ${banquetPriceRange} 元合菜，份量實在、價格親民。線上查看菜單、營業時間與交通資訊。`,
  },
  menu: {
    title: `菜單與價格・${area}客家鵝肉`,
    description: `${store.name}完整菜單與價格：招牌白斬鵝肉、客家菜、熱炒海鮮、酥炸、青菜、湯品與主食，大小份價格一目了然。`,
  },
  collection: {
    title: `合菜桌菜 ${banquetPriceRange} 元`,
    description: `${store.name}精選合菜：${setPrices.map(formatPrice).join('、')} 元 ${setPrices.length} 種桌菜內容，適合家庭聚餐與宴客，歡迎來電預訂 ${store.phone}。`,
  },
  notFound: {
    title: '找不到頁面',
  },
} as const;
