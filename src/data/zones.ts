export interface ProductCategory {
  id: number;
  name: string;
  slug: string;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  sku: string;
  permalink: string;
  price: number;
  regularPrice: number;
  onSale: boolean;
  inStock: boolean;
  shortDescription: string;
  image: string;
  thumbnail: string;
  images: string[];
  categories: ProductCategory[];
  addToCartUrl: string;
}

export interface CatalogData {
  fetchedAt: string;
  total: number;
  categories: Array<{ id: number; name: string; slug: string; count: number }>;
  products: Product[];
}

export type ZoneId =
  | 'atrium'
  | 'vapes'
  | 'erigs'
  | 'bongs'
  | 'grinders'
  | 'accessories';

export type LandmarkId = ZoneId | 'lounge' | 'checkout';

export interface StoreZoneConfig {
  id: ZoneId;
  shortLabel: string;
  nameTh: string;
  nameEn: string;
  icon: string;
  accentHex: string;
  accentNum: number;
  // Compact boutique coordinates inside a cohesive 32m x 26m luxury showroom!
  center: { x: number; z: number };
  spawn: { x: number; z: number; yaw: number };
  layout: 'island' | 'wall-north' | 'wall-west' | 'wall-east';
  match: (p: Product) => boolean;
}

export interface FacilityLandmark {
  id: 'lounge' | 'checkout';
  shortLabel: string;
  nameTh: string;
  icon: string;
  accentHex: string;
  center: { x: number; z: number };
  spawn: { x: number; z: number; yaw: number };
}

export const FACILITIES: FacilityLandmark[] = [
  {
    id: 'lounge',
    shortLabel: 'โซฟา & มินิเกม',
    nameTh: 'ห้องรับรองโซฟา & มินิเกมสายเขียว',
    icon: '🛋️',
    accentHex: '#f59e0b',
    center: { x: -9.5, z: 7.5 },
    spawn: { x: -7.6, z: 6.2, yaw: 0.7 }
  },
  {
    id: 'checkout',
    shortLabel: 'เคาน์เตอร์คิดตัง',
    nameTh: 'เคาน์เตอร์คิดเงิน & แคชเชียร์',
    icon: '🧾',
    accentHex: '#10b981',
    center: { x: 9.8, z: 7.5 },
    spawn: { x: 6.2, z: 7.2, yaw: -1.5 }
  }
];

function hasCat(p: Product, keywords: string[]): boolean {
  const haystack = [
    p.name.toLowerCase(),
    ...p.categories.map((c) => `${c.name} ${c.slug}`.toLowerCase())
  ].join(' ');
  return keywords.some((k) => haystack.includes(k));
}

export const STORE_ZONES: StoreZoneConfig[] = [
  {
    id: 'atrium',
    shortLabel: 'ไฮไลต์กลางร้าน',
    nameTh: 'โซนไฮไลต์ & โปรลดราคา',
    nameEn: 'FEATURED ISLAND',
    icon: '✨',
    accentHex: '#10b981',
    accentNum: 0x10b981,
    center: { x: 0, z: 0.5 },
    spawn: { x: 0, z: 6.2, yaw: 0 },
    layout: 'island',
    match: (p) => p.onSale || p.price >= 5000
  },
  {
    id: 'erigs',
    shortLabel: 'E-Rigs & Dab',
    nameTh: 'โซน E-Rig & Dab (Puffco / Dr.Dabber)',
    nameEn: 'E-RIGS & CONCENTRATES',
    icon: '⚡',
    accentHex: '#a855f7',
    accentNum: 0xa855f7,
    center: { x: -4.8, z: -10.2 },
    spawn: { x: -4.8, z: -6.4, yaw: 0 },
    layout: 'wall-north',
    match: (p) =>
      hasCat(p, ['puffco', 'dabber', 'mininail', 'banger', 'dab', 'e-rig', 'switch'])
  },
  {
    id: 'bongs',
    shortLabel: 'บ้องแก้ว',
    nameTh: 'โซนบ้องแก้ว & บับเบิ้ลเลอร์',
    nameEn: 'GLASS BONGS GALLERY',
    icon: '🧪',
    accentHex: '#0ea5e9',
    accentNum: 0x0ea5e9,
    center: { x: 5.8, z: -10.2 },
    spawn: { x: 5.8, z: -6.4, yaw: 0 },
    layout: 'wall-north',
    match: (p) =>
      hasCat(p, ['glass bong', 'บ้องแก้ว', 'bubbler', 'บับเบ้อ', 'phoenix star', 'bong'])
  },
  {
    id: 'vapes',
    shortLabel: 'Vaporizers',
    nameTh: 'โซนเครื่องอบสมุนไพร (Dry-Herb)',
    nameEn: 'DRY-HERB VAPORIZERS',
    icon: '💨',
    accentHex: '#16a34a',
    accentNum: 0x16a34a,
    center: { x: -13.2, z: -3.2 },
    spawn: { x: -9.5, z: -3.2, yaw: Math.PI / 2 },
    layout: 'wall-west',
    match: (p) =>
      !hasCat(p, ['puffco', 'dabber', 'mininail']) &&
      hasCat(p, [
        'dry-herb',
        'เครื่องอบสมุนไพร',
        'tinymight',
        'mighty',
        'crafty',
        'arizer',
        'dynavap',
        'volcano',
        'vaporizer',
        'xmax',
        'pax',
        'venty'
      ])
  },
  {
    id: 'grinders',
    shortLabel: 'เครื่องบด',
    nameTh: 'โซนเครื่องบด & ไลฟ์สไตล์',
    nameEn: 'GRINDERS & ROLLING',
    icon: '⚙️',
    accentHex: '#d97706',
    accentNum: 0xd97706,
    center: { x: 13.2, z: -4.8 },
    spawn: { x: 9.5, z: -4.8, yaw: -Math.PI / 2 },
    layout: 'wall-east',
    match: (p) =>
      hasCat(p, ['grinder', 'เครื่องบด', 'rolling', 'paper', 'tray', 'lighter', 'case', 'bag'])
  },
  {
    id: 'accessories',
    shortLabel: 'อะไหล่ & เสริม',
    nameTh: 'โซนอะไหล่, ก้านแก้ว & อุปกรณ์เสริม',
    nameEn: 'PARTS & ACCESSORIES',
    icon: '🔧',
    accentHex: '#ec4899',
    accentNum: 0xec4899,
    center: { x: 13.2, z: 1.8 },
    spawn: { x: 9.5, z: 1.8, yaw: -Math.PI / 2 },
    layout: 'wall-east',
    match: (p) =>
      hasCat(p, ['accessor', 'stem', 'screen', 'adapter', 'capsule', 'mouthpiece', 'coil', 'o-ring'])
  }
];

export function getZoneProducts(zoneId: ZoneId, allProducts: Product[]): Product[] {
  const zone = STORE_ZONES.find((z) => z.id === zoneId);
  if (!zone) return allProducts;
  const matched = allProducts.filter((p) => p.image && zone.match(p));
  return matched.sort((a, b) => Number(b.inStock) - Number(a.inStock));
}

export function getProxiedImageUrl(src: string): string {
  if (!src) return '';
  if (src.startsWith('https://kondee420.com/wp-content/uploads/')) {
    return `/api/img?url=${encodeURIComponent(src)}`;
  }
  return src;
}

export function recommendProducts(query: string, allProducts: Product[]): { reply: string; items: Product[] } {
  const q = query.toLowerCase();
  const budgetMatch = q.match(/(\d[\d,]{2,6})/);
  const maxBudget = budgetMatch ? Number(budgetMatch[1].replaceAll(',', '')) : null;

  let pool = allProducts.filter((p) => p.inStock && p.image);
  if (maxBudget && maxBudget >= 100) {
    const under = pool.filter((p) => p.price <= maxBudget);
    if (under.length > 0) pool = under;
  }

  let matched = pool;
  let topic = 'สินค้าแนะนำยอดนิยม';

  if (q.includes('ลดราคา') || q.includes('โปร') || q.includes('sale') || q.includes('คุ้ม')) {
    matched = pool.filter((p) => p.onSale);
    topic = 'สินค้าลดราคาสุดคุ้ม';
  } else if (q.includes('puffco') || q.includes('dab') || q.includes('e-rig') || q.includes('erig')) {
    matched = pool.filter((p) => hasCat(p, ['puffco', 'dabber', 'e-rig', 'banger', 'mininail']));
    topic = 'สาย E-Rig & Concentrates';
  } else if (q.includes('บ้อง') || q.includes('bong') || q.includes('แก้ว') || q.includes('bubbler')) {
    matched = pool.filter((p) => hasCat(p, ['bong', 'บ้อง', 'bubbler', 'phoenix']));
    topic = 'บ้องแก้ว & บับเบิ้ลเลอร์';
  } else if (q.includes('บด') || q.includes('grinder') || q.includes('โรล')) {
    matched = pool.filter((p) => hasCat(p, ['grinder', 'เครื่องบด', 'rolling']));
    topic = 'เครื่องบด & อุปกรณ์โรล';
  } else if (
    q.includes('อบ') ||
    q.includes('เวป') ||
    q.includes('vape') ||
    q.includes('พกพา') ||
    q.includes('tinymight') ||
    q.includes('mighty') ||
    q.includes('dynavap')
  ) {
    matched = pool.filter((p) =>
      hasCat(p, ['dry-herb', 'เครื่องอบ', 'tinymight', 'mighty', 'crafty', 'dynavap', 'arizer', 'pax', 'xmax'])
    );
    topic = 'เครื่องอบสมุนไพร (Dry-Herb)';
  } else {
    const words = q.split(/\s+/).filter((w) => w.length >= 2 && !/^\d+$/.test(w) && w !== 'งบ' && w !== 'ไม่เกิน');
    if (words.length > 0) {
      const textMatched = pool.filter((p) => words.some((w) => p.name.toLowerCase().includes(w)));
      if (textMatched.length > 0) matched = textMatched;
    }
  }

  if (matched.length === 0) matched = pool;

  const picks = [...matched]
    .sort((a, b) => (maxBudget ? b.price - a.price : Number(b.onSale) - Number(a.onSale) || b.price - a.price))
    .slice(0, 3);

  const budgetNote = maxBudget ? ` ในงบไม่เกิน ฿${maxBudget.toLocaleString()}` : '';
  const reply = `จัดให้เลยครับ! สำหรับ${topic}${budgetNote} แนะนำ 3 ตัวนี้เลย — กด "🧭 นำทาง GPS" เดินไปดูตัวจริงในร้านได้เลย!`;
  return { reply, items: picks };
}
