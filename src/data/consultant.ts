import type { Product } from './zones.ts';

interface DeviceProfile {
  id: string;
  title: string;
  aliases: string[];
  deviceFinder: (p: Product) => boolean;
  pros: string;
  bestFor: string;
  heating: string;
}

const ACCESSORY_WORDS = [
  'glass top',
  'attachment',
  'recycler',
  'stem',
  'cap',
  'mouthpiece',
  'chamber',
  'atomizer',
  'o-ring',
  'screen',
  'pad',
  'adapter',
  'wpa',
  'case',
  'kit',
  'set (',
  'carb',
  'tether',
  'insert',
  'coil',
  'charger',
  'dock',
  'ก้าน',
  'ปากแก้ว',
  'ฝา',
  'แคป',
  'อะไหล่',
  'เคส',
  'ห้องบรรจุ',
  'hydraulic',
  'press'
];

function isMainDevice(p: Product): boolean {
  const n = p.name.toLowerCase();
  return !ACCESSORY_WORDS.some((w) => n.includes(w));
}

const FLAGSHIP_DEVICES: DeviceProfile[] = [
  {
    id: 'peak-pro',
    title: 'Puffco Peak Pro 3DXL',
    aliases: ['peak pro', 'peakpro', '3dxl', 'puffco pro'],
    deviceFinder: (p) =>
      p.name.toLowerCase().includes('peak pro') && isMainDevice(p) && p.price >= 12000,
    heating: 'ห้องอบเซรามิก 3DXL (คุมอุณหภูมิผ่านแอปละเอียด)',
    pros: 'ควันหนาจุใจมาก คุมไฟ/สี LED ผ่านแอปมือถือได้ พกพาสะดวกกว่า และมีหัวแก้ว/ของแต่งให้เปลี่ยนเยอะที่สุดในตลาด',
    bestFor: 'คนที่อยากได้ E-Rig พกพาได้ ของแต่งเยอะ ควันแน่นสไตล์ 3DXL'
  },
  {
    id: 'new-peak',
    title: 'Puffco New Peak',
    aliases: ['new peak', 'puffco peak'],
    deviceFinder: (p) =>
      p.name.toLowerCase().includes('new peak') && isMainDevice(p) && p.price >= 8000,
    heating: '3D Chamber ปุ่มเดียวใช้งานง่าย ไม่ต้องต่อแอป',
    pros: 'ราคาจับต้องง่ายกว่า Peak Pro ใช้งานปุ่มเดียวจบ ร้อนไว ควันนุ่ม',
    bestFor: 'มือใหม่สาย E-Rig ที่อยากได้ฟีล Puffco แท้ในงบประหยัดกว่า'
  },
  {
    id: 'switch-2',
    title: 'Dr. Dabber Switch 2',
    aliases: ['switch 2', 'switch2', 'dr.dabber switch 2', 'dr dabber switch 2', 'dr.dabber', 'dr dabber'],
    deviceFinder: (p) =>
      p.name.toLowerCase().includes('switch 2') && isMainDevice(p) && p.price >= 10000,
    heating: 'Induction Heating (เหนี่ยวนำแม่เหล็ก ไร้คอยล์/ไม่ต้องเปลี่ยนอะตอมไมเซอร์)',
    pros: 'รสชาติเพียวและสะอาดสุดๆ เพราะใช้ถ้วย Quartz/Sapphire ไร้คอยล์ ไม่ต้องเสียเงินเปลี่ยน Atomizer เรื่อยๆ แบตอึดมาก คุมอุณหภูมิแม่นระดับโปร',
    bestFor: 'สายเนี๊ยบเน้นรสชาติแท้ๆ ใช้งานหนักที่บ้าน ไม่อยากจุกจิกเปลี่ยนอะตอมไมเซอร์ระยะยาว'
  },
  {
    id: 'switch-go',
    title: 'Dr. Dabber Switch Go',
    aliases: ['switch go', 'switchgo'],
    deviceFinder: (p) =>
      p.name.toLowerCase().includes('switch go') && p.price >= 3000,
    heating: 'เหนี่ยวนำความร้อนพกพา ขนาดกะทัดรัด',
    pros: 'พกพาง่ายกว่า Switch 2 เยอะ แต่ยังได้ความเนียนของระบบ Dr. Dabber',
    bestFor: 'คนที่ชอบฟีล Dr. Dabber แต่อยากพกออกไปข้างนอกสะดวกๆ'
  },
  {
    id: 'tinymight-2',
    title: 'Tinymight 2',
    aliases: ['tinymight', 'tiny might', 'tm2'],
    deviceFinder: (p) =>
      p.name.toLowerCase().includes('tinymight 2') && isMainDevice(p) && p.price >= 12000,
    heating: '100% Full Convection (ร้อนไว 3–5 วินาที, On-Demand + Session)',
    pros: 'ดึงควันได้หนักและไวที่สุดในกลุ่มพกพา รสชาติชัด งานไม้หรู เปลี่ยนแบต 18650 ได้เอง',
    bestFor: 'สายฮิตหนัก ดึงปุ๊บมาปั๊บ ชอบฟีลบ้องหรือชอบเปลี่ยนแบตเอง'
  },
  {
    id: 'venty',
    title: 'Storz & Bickel Venty',
    aliases: ['venty'],
    deviceFinder: (p) =>
      p.name.toLowerCase().includes('venty') && isMainDevice(p) && p.price >= 12000,
    heating: 'Hybrid Convection+Conduction + ปรับ Airflow ได้สูงสุด 20 ลิตร/นาที',
    pros: 'ดูดโล่งสบายที่สุด ร้อนไว ~20 วิ ควันนุ่มละมุนไม่แสบคอ มาตรฐานเยอรมัน',
    bestFor: 'คนที่อยากได้เครื่องอบพกพาที่ดูดง่ายที่สุด ควันนุ่ม ชิลยาวๆ'
  },
  {
    id: 'mighty-plus',
    title: 'Storz & Bickel Mighty+',
    aliases: ['mighty+', 'mighty plus', 'mighty'],
    deviceFinder: (p) =>
      p.name.toLowerCase().includes('mighty') && isMainDevice(p) && p.price >= 10000,
    heating: 'Hybrid เยอรมันแท้ เสถียรและทนทานระดับตำนาน',
    pros: 'ใช้งานง่ายมาก ไม่ต้องมีเทคนิค ควันนุ่มสม่ำเสมอทุกครั้ง ประกันยาว ทนถึกสุดๆ',
    bestFor: 'มือใหม่ถึงมือโปรที่อยากได้เครื่องเดียวจบ ทนทาน ใช้ง่ายไม่พลาด'
  },
  {
    id: 'volcano',
    title: 'Volcano Hybrid',
    aliases: ['volcano'],
    deviceFinder: (p) =>
      p.name.toLowerCase().includes('volcano') && isMainDevice(p) && p.price >= 18000,
    heating: 'Desktop ตั้งโต๊ะ ใช้ได้ทั้งถุงบอลลูนและสายดูด (Whip)',
    pros: 'ราชาเครื่องอบตั้งโต๊ะ เหมาะปาร์ตี้กับเพื่อน ควันเย็นนุ่มและประหยัดดอกที่สุด',
    bestFor: 'สายนั่งชิลอยู่บ้านหรือเปิดตี้กับเพื่อนหลายๆ คน'
  },
  {
    id: 'dynavap',
    title: 'DynaVap',
    aliases: ['dynavap', 'dyna'],
    deviceFinder: (p) =>
      p.name.toLowerCase().includes('dynavap') && isMainDevice(p) && p.price >= 2000,
    heating: 'ไม่ใช้แบต (ใช้ไฟฟู่หรือเครื่องเหนี่ยวนำ รอเสียงคลิก)',
    pros: 'งบประหยัด ทนทานตกไม่พัง ประหยัดสมุนไพรมาก ฟีลใกล้เคียงการจุดไฟจริง',
    bestFor: 'สายเริ่มต้นงบ 2,000–5,000 หรือคนชอบความคลาสสิกไม่พึ่งแบต'
  },
  {
    id: 'arizer',
    title: 'Arizer',
    aliases: ['arizer', 'solo'],
    deviceFinder: (p) => p.name.toLowerCase().includes('arizer') && p.price >= 3500,
    heating: 'ทางเดินไอเป็นหลอดแก้วทั้งหมด (All-Glass Vapor Path)',
    pros: 'รสชาติสะอาดมาก ล้างง่ายที่สุดแค่แช่ก้านแก้ว แบตอึด',
    bestFor: 'สายเน้นกลิ่นหอม รสคลีน และชอบเครื่องที่ล้างง่ายสุดๆ'
  }
];

function findCatalogProduct(profile: DeviceProfile, allProducts: Product[]): Product | null {
  const inStockMatch = allProducts.find((p) => p.inStock && profile.deviceFinder(p));
  if (inStockMatch) return inStockMatch;
  return allProducts.find((p) => profile.deviceFinder(p)) || null;
}

export function askSmartConsultant(
  rawQuery: string,
  allProducts: Product[]
): { reply: string; items: Product[] } {
  const q = rawQuery.trim();
  const ql = q.toLowerCase();

  // 1) Detect mentioned flagship devices
  const mentioned: DeviceProfile[] = [];
  for (const dev of FLAGSHIP_DEVICES) {
    if (dev.aliases.some((a) => ql.includes(a))) {
      // Avoid matching generic "puffco peak" if "peak pro" already matched
      if (dev.id === 'new-peak' && mentioned.some((m) => m.id === 'peak-pro')) continue;
      if (dev.id === 'switch-2' && ql.includes('switch go') && !ql.includes('switch 2') && !ql.includes('switch2')) continue;
      mentioned.push(dev);
    }
  }

  // Case A: Comparing 2+ specific devices! ("ระหว่าง X กับ Y เลือกอะไรดี", "X vs Y", "ต่างกันยังไง")
  if (mentioned.length >= 2) {
    const [a, b] = mentioned;
    const prodA = findCatalogProduct(a, allProducts);
    const prodB = findCatalogProduct(b, allProducts);
    const priceA = prodA ? ` (฿${prodA.price.toLocaleString()})` : '';
    const priceB = prodB ? ` (฿${prodB.price.toLocaleString()})` : '';

    const items = [prodA, prodB].filter((x): x is Product => Boolean(x));

    const reply =
      `เทียบให้ชัดๆ เลยครับ!\n\n` +
      `🔹 ${a.title}${priceA}\n` +
      `• จุดเด่น: ${a.pros}\n` +
      `• เหมาะกับ: ${a.bestFor}\n\n` +
      `🔸 ${b.title}${priceB}\n` +
      `• จุดเด่น: ${b.pros}\n` +
      `• เหมาะกับ: ${b.bestFor}\n\n` +
      `💡 สรุปเลือกยังไงดี: ถ้าเน้น "${a.bestFor}" ไป ${a.title} เลยครับ แต่ถ้าเน้น "${b.bestFor}" จัด ${b.title} จบกว่า! กดดูตัวจริงด้านล่างได้เลย`;

    return { reply, items };
  }

  // Case B: Asking about a single flagship device (or its accessories!)
  if (mentioned.length === 1) {
    const d = mentioned[0];
    const wantsAcc =
      ql.includes('อะไหล่') ||
      ql.includes('ก้าน') ||
      ql.includes('หัวแก้ว') ||
      ql.includes('อุปกรณ์เสริม') ||
      ql.includes('glass') ||
      ql.includes('stem') ||
      ql.includes('cap');

    if (wantsAcc) {
      const accs = allProducts
        .filter((p) => p.inStock && p.image && d.aliases.some((a) => p.name.toLowerCase().includes(a.split(' ')[0])) && !isMainDevice(p))
        .slice(0, 3);
      return {
        reply: `นี่คืออุปกรณ์เสริม/อะไหล่สำหรับ ${d.title} ที่มีของพร้อมส่งในร้านครับ กดนำทาง GPS ไปดูบนแท่น 3D ได้เลย!`,
        items: accs
      };
    }

    const mainProd = findCatalogProduct(d, allProducts);
    const related = allProducts
      .filter((p) => p.inStock && p.image && p.id !== mainProd?.id && p.name.toLowerCase().includes(d.aliases[0].split(' ')[0]))
      .slice(0, 2);
    const items = [mainProd, ...related].filter((x): x is Product => Boolean(x)).slice(0, 3);
    const priceStr = mainProd ? ` ราคาในร้านตอนนี้อยู่ที่ ฿${mainProd.price.toLocaleString()}` : '';

    return {
      reply:
        `${d.title}${priceStr} ตัวนี้เด็ดมากครับ!\n` +
        `• ระบบทำความร้อน: ${d.heating}\n` +
        `• จุดเด่น: ${d.pros}\n` +
        `• เหมาะกับ: ${d.bestFor}\n` +
        `ถ้าอยากเทียบกับรุ่นอื่นพิมพ์ชื่อ 2 รุ่นมาได้เลย เช่น "เทียบ ${d.title} กับ ..." เดี๋ยวพี่บอสเทียบให้!`,
      items
    };
  }

  // Case C: Extract budget & intent (beginner, portable, desktop, glass bong, grinder, sale, e-rig)
  const budgetMatch = ql.match(/(\d[\d,]{2,6})/);
  const maxBudget = budgetMatch ? Number(budgetMatch[1].replaceAll(',', '')) : null;

  let pool = allProducts.filter((p) => p.inStock && p.image);
  if (maxBudget && maxBudget >= 100) {
    const under = pool.filter((p) => p.price <= maxBudget);
    if (under.length > 0) pool = under;
  }

  const hasAny = (kws: string[]) => kws.some((k) => ql.includes(k));
  const matchProd = (p: Product, kws: string[]) => {
    const hay = `${p.name} ${p.categories.map((c) => `${c.name} ${c.slug}`).join(' ')}`.toLowerCase();
    return kws.some((k) => hay.includes(k));
  };

  if (hasAny(['มือใหม่', 'เริ่มต้น', 'เพิ่งหัด', 'ตัวแรก'])) {
    const picks = pool
      .filter((p) => isMainDevice(p) && p.price >= 1200 && p.price <= (maxBudget || 7000))
      .sort((a, b) => Number(matchProd(b, ['dry-herb', 'dynavap', 'bong'])) - Number(matchProd(a, ['dry-herb', 'dynavap', 'bong'])) || a.price - b.price)
      .slice(0, 3);
    return {
      reply: `สำหรับมือใหม่เริ่มต้น แนะนำตัวที่ใช้งานง่าย ดูแลไม่ยุ่งยาก และคุ้มงบครับ${maxBudget ? ` (คัดในงบไม่เกิน ฿${maxBudget.toLocaleString()})` : ''} ลองดู 3 ตัวนี้เลย — ถ้าอยากเน้นสายอบสมุนไพรหรือสายบ้องแก้ว บอกเพิ่มได้เลยนะ!`,
      items: picks.length > 0 ? picks : pool.slice(0, 3)
    };
  }

  if (hasAny(['ลดราคา', 'โปร', 'sale', 'ถูก', 'คุ้ม'])) {
    const picks = pool
      .filter((p) => p.onSale)
      .sort((a, b) => (b.regularPrice - b.price) - (a.regularPrice - a.price))
      .slice(0, 3);
    return {
      reply: `ช่วงนี้ในร้านมีตัวลดราคาคุ้มมากครับ${maxBudget ? ` ในงบไม่เกิน ฿${maxBudget.toLocaleString()}` : ''} พี่บอสคัดตัวที่ลดแรงสุดและมีของพร้อมส่งมาให้ 3 ชิ้นนี้เลย!`,
      items: picks.length > 0 ? picks : pool.slice(0, 3)
    };
  }

  if (hasAny(['e-rig', 'erig', 'dab', 'แด็บ', 'แวกซ์', 'wax', 'concentrate', 'puffco'])) {
    const devices = pool.filter((p) => matchProd(p, ['puffco', 'dabber', 'e-rig', 'switch']) && isMainDevice(p));
    const picks = (devices.length > 0 ? devices : pool.filter((p) => matchProd(p, ['puffco', 'dabber', 'banger', 'mininail'])))
      .sort((a, b) => b.price - a.price)
      .slice(0, 3);
    return {
      reply: `สาย Concentrates / E-Rig ตัวท็อปในร้านตอนนี้เด่นๆ มี Puffco Peak Pro 3DXL (พกง่าย ของแต่งเยอะ) กับ Dr. Dabber Switch 2 (เหนี่ยวนำ ไร้คอยล์ รสชาติเพียว) ครับ นี่คือตัวพร้อมส่งที่แนะนำ:`,
      items: picks
    };
  }

  if (hasAny(['บ้อง', 'bong', 'บับเบิ้ล', 'bubbler', 'แก้ว'])) {
    const picks = pool
      .filter((p) => matchProd(p, ['glass bong', 'บ้องแก้ว', 'bubbler', 'บับเบ้อ', 'phoenix star']) && !p.name.toLowerCase().includes('adapter'))
      .sort((a, b) => (maxBudget ? b.price - a.price : Number(b.onSale) - Number(a.onSale) || b.price - a.price))
      .slice(0, 3);
    return {
      reply: `สายบ้องแก้ว/บับเบิ้ลเลอร์ แนะนำเลือกตัวที่มี Percolator กรองควันให้นุ่มและแก้วหนาครับ${maxBudget ? ` คัดให้ในงบไม่เกิน ฿${maxBudget.toLocaleString()}` : ''} ลองดู 3 รุ่นนี้ได้เลย!`,
      items: picks
    };
  }

  if (hasAny(['บด', 'grinder', 'โรล', 'กระดาษ'])) {
    const picks = pool
      .filter((p) => matchProd(p, ['grinder', 'เครื่องบด', 'rolling']))
      .sort((a, b) => b.price - a.price)
      .slice(0, 3);
    return {
      reply: `เครื่องบดดีๆ ฟันคมบดเนียนไม่ติดขัดช่วยให้ควันนุ่มขึ้นเยอะเลยครับ พี่บอสคัดรุ่นฮิตพร้อมส่งมาให้ 3 ตัวนี้:`,
      items: picks
    };
  }

  if (hasAny(['อบ', 'เวป', 'vape', 'พกพา', 'สมุนไพร', 'ควันนุ่ม', 'กลิ่นหอม'])) {
    const devices = pool.filter(
      (p) =>
        matchProd(p, ['dry-herb', 'เครื่องอบ', 'tinymight', 'mighty', 'venty', 'dynavap', 'arizer', 'pax', 'xmax']) &&
        isMainDevice(p)
    );
    const picks = (devices.length > 0 ? devices : pool.filter((p) => matchProd(p, ['dry-herb', 'เครื่องอบ'])))
      .sort((a, b) => (maxBudget ? b.price - a.price : b.price - a.price))
      .slice(0, 3);
    return {
      reply: `สายเครื่องอบสมุนไพร (Dry-Herb)${maxBudget ? ` ในงบไม่เกิน ฿${maxBudget.toLocaleString()}` : ''} ถ้าชอบควันนุ่มใช้ง่ายดู Storz & Bickel (Mighty+/Venty) ถ้าชอบฮิตหนักร้อนไวดู Tinymight 2 หรือประหยัดงบดู DynaVap ครับ นี่คือตัวที่แนะนำ:`,
      items: picks
    };
  }

  // Case D: Direct keyword search across catalog titles & descriptions
  const words = ql
    .split(/[\s,/?!]+/)
    .filter((w) => w.length >= 2 && !/^\d+$/.test(w) && !['งบ', 'ไม่เกิน', 'แนะนำ', 'หน่อย', 'อะไรดี', 'เลือก', 'ระหว่าง', 'กับ'].includes(w));

  if (words.length > 0) {
    const textHits = pool.filter((p) =>
      words.some((w) => p.name.toLowerCase().includes(w) || p.shortDescription.toLowerCase().includes(w))
    );
    if (textHits.length > 0) {
      const sorted = textHits
        .sort((a, b) => Number(isMainDevice(b)) - Number(isMainDevice(a)) || b.price - a.price)
        .slice(0, 3);
      return {
        reply: `เจอสินค้าที่ตรงกับ "${q}" ในร้านแล้วครับ! มี ${textHits.length} รายการ พี่บอสหยิบตัวเด่นสุดมาให้ดู 3 ชิ้น — ถ้าอยากให้เทียบ 2 รุ่นไหน พิมพ์ชื่อทั้ง 2 รุ่นมาถามได้เลยนะ!`,
        items: sorted
      };
    }
  }

  // Helpful fallback (still intelligent & conversational!)
  const topPicks = pool.filter((p) => isMainDevice(p) && p.onSale).slice(0, 3);
  return {
    reply: `พี่บอสช่วยเลือกให้ได้ทุกแนวเลยครับ! ลองบอกเพิ่มนิดนึงว่า:\n1) ชอบสายไหน? (เครื่องอบสมุนไพร / E-Rig / บ้องแก้ว / เครื่องบด)\n2) ตั้งงบไว้ประมาณกี่บาท?\nหรือจะพิมพ์เทียบ 2 รุ่นตรงๆ เช่น "เทียบ Puffco Peak Pro กับ Dr.Dabber Switch 2" ก็ได้เลยครับ!`,
    items: topPicks
  };
}
