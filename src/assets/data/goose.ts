export interface MenuItem {
  label: string;
  /** 依分類 sizes 對應的價格（null 表示該份量未提供） */
  prices: readonly (number | null)[];
}

export interface MenuCategory {
  label: string;
  /** 價格欄位標題，例如 ['小', '大'] 或 [''] */
  sizes: readonly string[];
  items: readonly MenuItem[];
}

export interface BanquetSet {
  price: number;
  items: readonly string[];
}

export const goose: { readonly classifies: readonly MenuCategory[] } = {
  classifies: [
    {
      label: '客家菜類',
      sizes: ['小', '大'],
      items: [
        { label: '薑絲大腸', prices: [200, 300] },
        { label: '韭菜鵝腸', prices: [200, 300] },
        { label: '薑絲鵝腸', prices: [200, 300] },
        { label: '蔥爆牛肉', prices: [210, 310] },
        { label: '黑胡椒牛柳', prices: [210, 310] },
        { label: '客家小炒', prices: [210, 310] },
        { label: '塔香茄子', prices: [160, 220] },
        { label: '客家燒豆腐', prices: [160, 220] },
        { label: '鐵板豆腐', prices: [null, 230] },
        { label: '蒜苗五香肉', prices: [230, 330] },
        { label: '沙茶五花肉', prices: [200, 300] },
        { label: '糖醋排骨', prices: [200, 300] },
        { label: '苦瓜鹹蛋', prices: [160, 220] },
        { label: '九層塔蛋', prices: [null, 160] },
        { label: '菜脯蛋', prices: [null, 160] },
        { label: '蔥花蛋', prices: [null, 160] },
        { label: '蚵蛋', prices: [null, 190] },
        { label: '三杯田雞', prices: [null, 380] },
        { label: '三杯中卷', prices: [null, 380] },
        { label: '川燙中卷', prices: [null, 380] },
        { label: '蔥油鮮蚵', prices: [210, 310] },
        { label: '五味鮮蚵', prices: [210, 310] },
        { label: '蔭司鮮蚵', prices: [210, 310] },
        { label: '鐵板鮮蚵', prices: [null, 310] },
        { label: '白灼鮮蝦', prices: [null, 350] },
        { label: '豆酥鱈魚', prices: [null, 410] },
        { label: '清蒸鱈魚', prices: [null, 410] },
        { label: '清蒸鱸魚', prices: [null, 390] },
        { label: '西芹炒雙脆', prices: [210, 310] },
      ],
    },
    {
      label: '主食',
      sizes: [''],
      items: [
        { label: '湯圓', prices: [280] },
        { label: '米苔目１份', prices: [90] },
        { label: '炒麵１份', prices: [90] },
        { label: '炒飯１份', prices: [80] },
        { label: '白飯１碗', prices: [10] },
      ],
    },
    {
      label: '青菜類',
      sizes: ['小', '大'],
      items: [
        { label: '野菜山蘇', prices: [170, 240] },
        { label: '清炒水蓮', prices: [150, 210] },
        { label: '季節時蔬', prices: [120, 150] },
      ],
    },
    {
      label: '酥炸類',
      sizes: ['小', '大'],
      items: [
        { label: '酥炸肥腸', prices: [250, 350] },
        { label: '鹽酥溪蝦', prices: [210, 310] },
        { label: '香酥鮮蚵', prices: [210, 310] },
        { label: '鳳梨蝦球', prices: [250, 350] },
        { label: '蒜香鱈魚', prices: [null, 410] },
        { label: '糖醋鱸魚', prices: [null, 410] },
        { label: '蒜香鹽酥蝦', prices: [null, 390] },
      ],
    },
    {
      label: '湯類',
      sizes: ['小', '大'],
      items: [
        { label: '酸菜肉片湯', prices: [190, 250] },
        { label: '福菜肉片湯', prices: [190, 250] },
        { label: '酸菜肚片湯', prices: [220, 290] },
        { label: '蚵仔薑絲湯', prices: [190, 250] },
        { label: '麻油魚湯', prices: [null, 400] },
      ],
    },
  ],
};

export const gooseCollection: readonly BanquetSet[] = [
  {
    price: 3000,
    items: [
      '美味鵝肉',
      '客家湯圓',
      '蔥油鵝腸',
      '薑絲大腸',
      '糖醋排骨',
      '白灼鮮蝦',
      '清蒸鮮魚',
      '季節時蔬',
      '酸菜肚片湯',
      '水果',
    ],
  },
  {
    price: 4200,
    items: [
      '美味鵝肉',
      '鵝香三拼',
      '客家湯圓',
      '佛跳牆',
      '蔥油鵝腸',
      '白灼鮮蝦',
      '清蒸鮮魚',
      '糖醋排骨',
      '季節時蔬',
      '牛蒡雞湯',
      '水果',
    ],
  },
  {
    price: 5000,
    items: [
      '美味鵝肉',
      '鵝香三拼',
      '客家湯圓',
      '佛跳牆',
      '白灼鮮蝦',
      '清蒸鮮魚',
      '香酥蝦捲',
      '筍干蹄膀',
      '櫻花蝦油飯',
      '季節時蔬',
      '藥膳烏雞湯',
      '水果',
    ],
  },
  {
    price: 6000,
    items: [
      '美味鵝肉',
      '鵝香三拼',
      '客家湯圓',
      '佛跳牆',
      '蔥油鵝腸',
      '鮮蝦粉絲堡',
      '清蒸鮮魚',
      '香酥蝦捲',
      '蒜香豬腱骨',
      '季節時蔬',
      '人參烏雞湯',
      '水果',
    ],
  },
];
