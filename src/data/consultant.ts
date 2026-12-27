import type { Product } from './zones.ts';

export interface DeviceProfile {
  id: string;
  title: string;
  aliases: string[];
  deviceFinder: (p: Product) => boolean;
  category: 'erig' | 'dryherb' | 'desktop';
  supportsFlower: string;
  heating: string;
  portability: string;
  cleaning: string;
  battery: string;
  pros: string;
  bestFor: string;
}

export interface ConsultantMemory {
  lastDeviceIds: string[];
  lastTopic: string;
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
  'press',
  'wear and tear',
  'side kit'
];

export function isMainDevice(p: Product): boolean {
  const n = p.name.toLowerCase();
  return !ACCESSORY_WORDS.some((w) => n.includes(w));
}

export const FLAGSHIP_DEVICES: DeviceProfile[] = [
  {
    id: 'peak-pro',
    title: 'Puffco Peak Pro 3DXL',
    aliases: ['peak pro', 'peakpro', '3dxl', 'puffco pro', 'พีคโปร', 'พีค โปร', 'พัพโคโปร', 'พัฟโคโปร'],
    deviceFinder: (p) =>
      p.name.toLowerCase().includes('peak pro') && isMainDevice(p) && p.price >= 12000,
    category: 'erig',
    supportsFlower: 'ใช้กับ Concentrates / Wax / Rosin เท่านั้นครับ (ไม่ใช้กับดอกแห้ง)',
    heating: 'ห้องอบเซรามิก 3DXL คุมอุณหภูมิผ่านแอป Bluetooth ละเอียดเป็นองศา',
    portability: 'พกพาสะดวกกว่า Switch 2 เยอะครับ ใส่กระเป๋าถือออกไปชิลนอกบ้านสบาย',
    cleaning: 'ล้างง่ายครับ ใช้คัตตอนบัดชุบแอลกอฮอล์เช็ดถ้วย 3DXL หลังใช้ และแช่ห้องอบใน Iso 99% เป็นครั้งคราว',
    battery: 'แบตใช้ได้ราว 30–40 รอบต่อการชาร์จ รองรับ USB-C และแท่นชาร์จไร้สาย',
    pros: 'ควันหนาจุใจระดับ 3DXL คุมไฟ/สี LED ผ่านแอปได้ พกพาสะดวก และมีหัวแก้ว/ของแต่งให้เปลี่ยนเยอะที่สุดในตลาด',
    bestFor: 'คนที่อยากได้ E-Rig พกพาได้ ของแต่งเยอะ ควันแน่นสไตล์ 3DXL'
  },
  {
    id: 'new-peak',
    title: 'Puffco New Peak',
    aliases: ['new peak', 'นิวพีค', 'puffco peak', 'พัฟโค', 'พัพโค'],
    deviceFinder: (p) =>
      p.name.toLowerCase().includes('new peak') && isMainDevice(p) && p.price >= 8000,
    category: 'erig',
    supportsFlower: 'ใช้กับ Concentrates / Wax / Rosin เท่านั้นครับ',
    heating: '3D Chamber ปุ่มเดียวปรับได้ 4 ระดับ ไม่ต้องต่อแอปให้ยุ่งยาก',
    portability: 'ขนาดกะทัดรัด พกพาง่ายมาก',
    cleaning: 'ดูแลง่ายมาก ถอดหัวแก้วล้างน้ำและเช็ดถ้วย 3D ด้วยคัตตอนบัดได้เลย',
    battery: 'ใช้ได้ประมาณ 30–35 รอบ ชาร์จ USB-C ไว',
    pros: 'คุ้มราคากว่า Peak Pro ใช้งานปุ่มเดียวจบ ร้อนไว ควันนุ่ม',
    bestFor: 'มือใหม่สาย E-Rig ที่อยากได้ Puffco แท้ในงบประหยัดกว่า'
  },
  {
    id: 'switch-2',
    title: 'Dr. Dabber Switch 2',
    aliases: [
      'switch 2',
      'switch2',
      'dr.dabber switch 2',
      'dr dabber switch 2',
      'สวิท2',
      'สวิช2',
      'สวิตช์2',
      'สวิท 2',
      'ดร แดบ',
      'ดร.แดบ',
      'dr.dabber',
      'dr dabber'
    ],
    deviceFinder: (p) =>
      p.name.toLowerCase().includes('switch 2') && isMainDevice(p) && p.price >= 10000,
    category: 'erig',
    supportsFlower: 'ออกแบบหลักสำหรับ Concentrates / Rosin (ใช้ถ้วย Quartz/Sapphire ให้รสเพียวสุดๆ)',
    heating: 'Induction Heating (เหนี่ยวนำแม่เหล็ก ไร้คอยล์/ไม่ต้องซื้ออะตอมไมเซอร์เปลี่ยน!)',
    portability: 'ตัวเครื่องใหญ่และหนักกว่า Peak Pro เหมาะตั้งโต๊ะใช้งานที่บ้านเป็นหลักครับ',
    cleaning: 'สะอาดและประหยัดระยะยาวสุดๆ เพราะไม่มีอะตอมไมเซอร์ให้ไหม้ แค่หยิบถ้วย Quartz ออกมาเช็ด/แช่ Iso',
    battery: 'แบตโคตรอึด ชาร์จไว ใช้ได้ยาวนานกว่า E-Rig ทั่วไปมาก',
    pros: 'รสชาติเพียวและสะอาดสุดๆ ด้วยถ้วย Quartz/Sapphire ไร้คอยล์ ไม่ต้องเสียเงินเปลี่ยน Atomizer เรื่อยๆ แบตอึดมาก',
    bestFor: 'สายเนี๊ยบเน้นรสชาติแท้ๆ ตั้งใช้งานหนักที่บ้าน ไม่อยากจุกจิกเปลี่ยนอะตอมไมเซอร์'
  },
  {
    id: 'switch-go',
    title: 'Dr. Dabber Switch Go',
    aliases: ['switch go', 'switchgo', 'สวิทโก', 'สวิชโก'],
    deviceFinder: (p) => p.name.toLowerCase().includes('switch go') && p.price >= 3000,
    category: 'erig',
    supportsFlower: 'ใช้กับ Concentrates / Wax',
    heating: 'เหนี่ยวนำความร้อนพกพา ร้อนไว',
    portability: 'พกพาสะดวกกว่า Switch 2 เยอะครับ จับถนัดมือ',
    cleaning: 'ถอดล้างง่ายมาก',
    battery: 'ชาร์จ USB-C พกออกไปใช้ได้ทั้งวัน',
    pros: 'ได้ฟีล Dr. Dabber ในร่างพกพา น้ำหนักเบา ใช้งานง่าย',
    bestFor: 'คนชอบ Dr. Dabber แต่อยากพกพาไปข้างนอกสะดวกๆ'
  },
  {
    id: 'tinymight-2',
    title: 'Tinymight 2',
    aliases: ['tinymight', 'tiny might', 'tm2', 'ไทนี่ไมท์', 'ไทนี่', 'ทีเอ็ม2'],
    deviceFinder: (p) =>
      p.name.toLowerCase().includes('tinymight 2') && isMainDevice(p) && p.price >= 12000,
    category: 'dryherb',
    supportsFlower: 'ใช้กับดอกสมุนไพรแห้ง (Dry-Herb) โดยตรงเลยครับ ควันแรงสะใจสุดๆ',
    heating: '100% Full Convection ร้อนไว 3–5 วินาที มีทั้งโหมด On-Demand และ Session',
    portability: 'พกพาง่าย ขนาดพอดีมือ แต่ต้องระวังก้านแก้วตกแตกหน่อยครับ',
    cleaning: 'ล้างง่ายมาก! แค่ถอดก้านแก้ว (Stem) ไปแช่แอลกอฮอล์ ตัวเครื่องแทบไม่เลอะเลย',
    battery: 'ใช้ถ่าน 18650 ถอดเปลี่ยนก้อนสำรองได้เองทันที ไม่ต้องรอชาร์จ!',
    pros: 'ดึงควันได้หนักและไวที่สุดในกลุ่มพกพา รสชาติชัด งานไม้หรู เปลี่ยนถ่าน 18650 ได้เอง',
    bestFor: 'สายดอกแห้งที่ชอบฮิตหนัก ร้อนไว 3 วิ หรือชอบต่อบ้องแก้ว'
  },
  {
    id: 'venty',
    title: 'Storz & Bickel Venty',
    aliases: ['venty', 'เวนตี้', 'เวนตี'],
    deviceFinder: (p) =>
      p.name.toLowerCase().includes('venty') && isMainDevice(p) && p.price >= 12000,
    category: 'dryherb',
    supportsFlower: 'ใช้กับดอกสมุนไพรแห้ง (Dry-Herb) เยอรมันแท้ครับ',
    heating: 'Hybrid + ปรับ Airflow ได้ละเอียดสูงสุด 20 ลิตร/นาที ร้อนไว 20 วิ',
    portability: 'ขนาดจับถนัดมือ พกพาได้สะดวกกว่า Mighty+ นิดหน่อย',
    cleaning: 'ถอดชุด Cooling Unit แช่แอลกอฮอล์ล้างได้สะอาดเอี่ยม',
    battery: 'แบตคู่ในตัว ชาร์จ Supercharge 80% ใน 40 นาที',
    pros: 'ดูดโล่งสบายคอที่สุดในโลก ร้อนไว ควันนุ่มละมุนไม่แสบคอ มาตรฐานเยอรมัน',
    bestFor: 'คนที่อยากได้เครื่องอบพกพาที่ดูดง่าย ควันนุ่ม ชิลยาวๆ ไม่ต้องใช้เทคนิค'
  },
  {
    id: 'mighty-plus',
    title: 'Storz & Bickel Mighty+',
    aliases: ['mighty+', 'mighty plus', 'mighty', 'ไมตี้', 'ไมตี'],
    deviceFinder: (p) =>
      p.name.toLowerCase().includes('mighty') && isMainDevice(p) && p.price >= 10000,
    category: 'dryherb',
    supportsFlower: 'ใช้กับดอกสมุนไพรแห้ง (Dry-Herb) ครับ',
    heating: 'Hybrid เยอรมันแท้ เสถียร ควันสม่ำเสมอทุกคำ',
    portability: 'ตัวเครื่องแบนใหญ่หน่อย แต่ทนถึก พกใส่กระเป๋าได้สบาย',
    cleaning: 'ถอดหัว Cooling Unit แช่ Iso ล้างง่ายมาก ใช้แคปซูลยิ่งแทบไม่เลอะ',
    battery: 'แบตคู่ในตัวอึดมาก ชาร์จ USB-C ไว',
    pros: 'ใช้งานง่ายสุดๆ ไม่ต้องมีเทคนิค ควันนุ่มสม่ำเสมอ ทนทานระดับตำนาน ประกันยาว 3 ปี',
    bestFor: 'มือใหม่ถึงมือโปรที่อยากได้เครื่องเดียวจบ ทนทาน ใช้ง่ายไม่พลาด'
  },
  {
    id: 'volcano',
    title: 'Volcano Hybrid',
    aliases: ['volcano', 'โวคาโน', 'โวคาโน่', 'ภูเขาไฟ'],
    deviceFinder: (p) =>
      p.name.toLowerCase().includes('volcano') && isMainDevice(p) && p.price >= 18000,
    category: 'desktop',
    supportsFlower: 'ใช้กับดอกสมุนไพรแห้ง (Dry-Herb) และมีแผ่นรองสำหรับ Wax ด้วยครับ',
    heating: 'Desktop เสียบปลั๊กไทย 220V ใช้ได้ทั้งเป่าถุงบอลลูนและสายดูด (Whip)',
    portability: 'เป็นเครื่องตั้งโต๊ะครับ ไม่เหมาะพกพา แต่สุดยอดมากเวลาอยู่บ้าน',
    cleaning: 'ดูแลง่ายมาก เปลี่ยนถุงบอลลูนและล้างห้องอบแค่นิดเดียว',
    battery: 'เสียบปลั๊กไฟบ้าน 220V แรงเต็มที่ไม่มีแบตเสื่อม',
    pros: 'ราชาเครื่องอบตั้งโต๊ะ เหมาะปาร์ตี้กับเพื่อน ควันเย็นนุ่มและประหยัดดอกที่สุด',
    bestFor: 'สายนั่งชิลอยู่บ้านหรือเปิดตี้กับเพื่อนหลายๆ คน'
  },
  {
    id: 'dynavap',
    title: 'DynaVap',
    aliases: ['dynavap', 'dyna', 'ไดน่า', 'ไดนาแวป', 'ไดน่าแวป'],
    deviceFinder: (p) =>
      p.name.toLowerCase().includes('dynavap') && isMainDevice(p) && p.price >= 2000,
    category: 'dryherb',
    supportsFlower: 'ใช้กับดอกสมุนไพรแห้ง (Dry-Herb) ประหยัดดอกมากๆ ครับ',
    heating: 'ไม่ใช้แบต — ใช้ไฟฟู่หรือเครื่องเหนี่ยวนำ พอถึงอุณหภูมิแคปจะดัง "คลิก!"',
    portability: 'เล็กเท่าปากกา พกง่ายและตกไม่พังครับ',
    cleaning: 'ถอดชิ้นส่วนสแตนเลส/ไทเทเนียมแช่ Iso ล้างง่ายสุดๆ',
    battery: 'ไม่ใช้แบตเตอรี่เลย ไม่ต้องกังวลแบตเสื่อมตลอดชีพ!',
    pros: 'งบประหยัด ทนทานตกไม่พัง ประหยัดสมุนไพรสุดๆ ฟีลใกล้เคียงการจุดไฟจริง',
    bestFor: 'สายเริ่มต้นงบ 2,000–5,000 หรือคนชอบความคลาสสิกไม่พึ่งแบต'
  },
  {
    id: 'arizer',
    title: 'Arizer',
    aliases: ['arizer', 'solo', 'อาริเซอร์', 'โซโล'],
    deviceFinder: (p) => p.name.toLowerCase().includes('arizer') && p.price >= 3500,
    category: 'dryherb',
    supportsFlower: 'ใช้กับดอกสมุนไพรแห้ง (Dry-Herb)',
    heating: 'ทางเดินไอเป็นหลอดแก้วทั้งหมด (All-Glass Vapor Path)',
    portability: 'พกพาง่าย ใส่เคสป้องกันก้านแก้วได้',
    cleaning: 'ล้างง่ายอันดับ 1 ในวงการ! แค่แช่ก้านแก้วในแอลกอฮอล์',
    battery: 'แบตอึดใช้งานได้หลายรอบต่อการชาร์จ',
    pros: 'รสชาติสะอาดมาก ล้างง่ายที่สุด แบตอึด คุ้มค่า',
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
  allProducts: Product[],
  memory: ConsultantMemory
): { reply: string; items: Product[]; nextMemory: ConsultantMemory } {
  const q = rawQuery.trim();
  const ql = q.toLowerCase();
  const hasAny = (kws: string[]) => kws.some((k) => ql.includes(k));

  // Greeting / Store info
  if (hasAny(['สวัสดี', 'หวัดดี', 'ดีครับ', 'ดีค่ะ', 'hello', 'hi']) && q.length < 22) {
    return {
      reply:
        'สวัสดีครับ! ผมพี่บอสประจำห้องรับรอง KONDEE420 🌿\nอยากให้ช่วยเลือกเครื่องอบสมุนไพร, E-Rig, บ้องแก้ว หรืออยากเทียบ 2 รุ่นไหน พิมพ์ถามมาตรงๆ ได้เลยครับ!',
      items: [],
      nextMemory: memory
    };
  }

  if (hasAny(['ส่งยังไง', 'จัดส่ง', 'กี่วันได้', 'เก็บปลายทาง', 'ของแท้'])) {
    return {
      reply:
        'สินค้าทุกชิ้นในร้าน KONDEE420 เป็นของแท้ 100% ครับ ✅ กดปุ่ม "🌐 ซื้อจริงทันทีบน kondee420.com" ในหน้าสินค้าหรือตะกร้าเพื่อเช็กค่าส่ง/รอบจัดส่งและชำระเงินบนเว็บหลักได้เลยครับ!',
      items: [],
      nextMemory: memory
    };
  }

  // Detect mentioned flagship devices (handles English + Thai phonetics!)
  const mentioned: DeviceProfile[] = [];
  for (const dev of FLAGSHIP_DEVICES) {
    if (dev.aliases.some((a) => ql.includes(a))) {
      if (dev.id === 'new-peak' && mentioned.some((m) => m.id === 'peak-pro')) continue;
      if (dev.id === 'switch-2' && (ql.includes('switch go') || ql.includes('สวิทโก')) && !ql.includes('2')) continue;
      mentioned.push(dev);
    }
  }

  // Follow-up question using Conversation Memory! (e.g. "ตัวไหนล้างง่ายกว่า", "พกพาได้มั้ย", "ใช้กับดอกได้มั้ย", "แบตเป็นไง")
  if (mentioned.length === 0 && memory.lastDeviceIds.length > 0) {
    const prevDevs = memory.lastDeviceIds
      .map((id) => FLAGSHIP_DEVICES.find((d) => d.id === id))
      .filter((d): d is DeviceProfile => Boolean(d));

    const isFollowUpAspect = hasAny([
      'พกพา',
      'พก',
      'ล้าง',
      'ทำความสะอาด',
      'แบต',
      'ชาร์จ',
      'ดอก',
      'แวกซ์',
      'wax',
      'คุ้มกว่า',
      'ต่างกัน',
      'แนะนำตัวไหน',
      'เอาตัวไหนดี',
      'สรุป',
      'ราคา'
    ]);

    if (isFollowUpAspect && prevDevs.length > 0) {
      const items = prevDevs
        .map((d) => findCatalogProduct(d, allProducts))
        .filter((x): x is Product => Boolean(x));

      if (hasAny(['พกพา', 'พก'])) {
        const lines = prevDevs.map((d) => `• ${d.title}: ${d.portability}`).join('\n');
        return { reply: `เรื่องการพกพาของรุ่นที่คุยกันไว้ครับ:\n${lines}`, items, nextMemory: memory };
      }
      if (hasAny(['ล้าง', 'ทำความสะอาด'])) {
        const lines = prevDevs.map((d) => `• ${d.title}: ${d.cleaning}`).join('\n');
        return { reply: `เรื่องการทำความสะอาดครับ:\n${lines}`, items, nextMemory: memory };
      }
      if (hasAny(['แบต', 'ชาร์จ'])) {
        const lines = prevDevs.map((d) => `• ${d.title}: ${d.battery}`).join('\n');
        return { reply: `เรื่องแบตเตอรี่ครับ:\n${lines}`, items, nextMemory: memory };
      }
      if (hasAny(['ดอก', 'แวกซ์', 'wax'])) {
        const lines = prevDevs.map((d) => `• ${d.title}: ${d.supportsFlower}`).join('\n');
        return { reply: `เรื่องการใช้งานกับดอก/Wax ครับ:\n${lines}`, items, nextMemory: memory };
      }
      if (hasAny(['คุ้มกว่า', 'เอาตัวไหนดี', 'สรุป', 'ต่างกัน', 'ราคา'])) {
        const lines = prevDevs
          .map((d) => {
            const p = findCatalogProduct(d, allProducts);
            return `• ${d.title}${p ? ` (฿${p.price.toLocaleString()})` : ''}: เหมาะกับ${d.bestFor}`;
          })
          .join('\n');
        return {
          reply: `สรุปฟันธงให้เลยครับ:\n${lines}\n\nลองกดดูสินค้าจริงบนแท่นด้านล่างหรือถามเพิ่มเรื่องการใช้งานได้เลยครับ!`,
          items,
          nextMemory: memory
        };
      }
    }
  }

  // Comparing 2+ specific devices!
  if (mentioned.length >= 2) {
    const [a, b] = mentioned;
    const prodA = findCatalogProduct(a, allProducts);
    const prodB = findCatalogProduct(b, allProducts);
    const priceA = prodA ? ` (฿${prodA.price.toLocaleString()})` : '';
    const priceB = prodB ? ` (฿${prodB.price.toLocaleString()})` : '';
    const items = [prodA, prodB].filter((x): x is Product => Boolean(x));

    const reply =
      `เทียบให้ชัดๆ ระหว่าง 2 รุ่นนี้เลยครับ!\n\n` +
      `🔹 ${a.title}${priceA}\n` +
      `• ระบบความร้อน: ${a.heating}\n` +
      `• จุดเด่น: ${a.pros}\n` +
      `• เหมาะกับ: ${a.bestFor}\n\n` +
      `🔸 ${b.title}${priceB}\n` +
      `• ระบบความร้อน: ${b.heating}\n` +
      `• จุดเด่น: ${b.pros}\n` +
      `• เหมาะกับ: ${b.bestFor}\n\n` +
      `💡 ถามต่อได้เลยนะ เช่น "ตัวไหนล้างง่ายกว่า?", "พกพาได้มั้ย?", หรือ "ใช้กับดอกได้มั้ย?"`;

    return {
      reply,
      items,
      nextMemory: { lastDeviceIds: [a.id, b.id], lastTopic: 'compare' }
    };
  }

  // Single flagship device deep answer
  if (mentioned.length === 1) {
    const d = mentioned[0];
    const wantsAcc = hasAny(['อะไหล่', 'ก้าน', 'หัวแก้ว', 'อุปกรณ์เสริม', 'glass', 'stem', 'cap', 'chamber']);
    if (wantsAcc) {
      const accs = allProducts
        .filter(
          (p) =>
            p.inStock &&
            p.image &&
            p.name.toLowerCase().includes(d.aliases[0].split(' ')[0]) &&
            !isMainDevice(p)
        )
        .slice(0, 3);
      return {
        reply: `นี่คือหัวแก้ว/อะไหล่เสริมสำหรับ ${d.title} ที่มีของพร้อมส่งในร้านครับ กดนำทาง GPS ไปดูตัวจริงบนแท่นได้เลย!`,
        items: accs,
        nextMemory: { lastDeviceIds: [d.id], lastTopic: 'accessory' }
      };
    }

    const mainProd = findCatalogProduct(d, allProducts);
    const items = mainProd ? [mainProd] : [];
    const priceStr = mainProd ? ` (ราคาในร้าน ฿${mainProd.price.toLocaleString()})` : '';

    // If they asked a specific aspect about this 1 device right away
    let extra = '';
    if (hasAny(['ดอก', 'แวกซ์', 'wax'])) extra = `\n• การใช้งาน: ${d.supportsFlower}`;
    else if (hasAny(['ล้าง', 'ทำความสะอาด'])) extra = `\n• การล้าง: ${d.cleaning}`;
    else if (hasAny(['แบต', 'ชาร์จ'])) extra = `\n• แบตเตอรี่: ${d.battery}`;
    else if (hasAny(['พกพา', 'พก'])) extra = `\n• การพกพา: ${d.portability}`;

    return {
      reply:
        `${d.title}${priceStr}\n` +
        `• ระบบ: ${d.heating}\n` +
        `• จุดเด่น: ${d.pros}\n` +
        `• เหมาะกับ: ${d.bestFor}${extra}\n` +
        `อยากถามเรื่องแบต/การล้าง หรือเทียบกับรุ่นอื่น พิมพ์ถามต่อได้เลยครับ!`,
      items,
      nextMemory: { lastDeviceIds: [d.id], lastTopic: d.category }
    };
  }

  // Budget & category recommendations
  const budgetMatch = ql.match(/(\d[\d,]{2,6})/);
  const maxBudget = budgetMatch ? Number(budgetMatch[1].replaceAll(',', '')) : null;
  let pool = allProducts.filter((p) => p.inStock && p.image);
  if (maxBudget && maxBudget >= 100) {
    const under = pool.filter((p) => p.price <= maxBudget);
    if (under.length > 0) pool = under;
  }

  const matchProd = (p: Product, kws: string[]) => {
    const hay = `${p.name} ${p.categories.map((c) => `${c.name} ${c.slug}`).join(' ')}`.toLowerCase();
    return kws.some((k) => hay.includes(k));
  };

  if (hasAny(['ลดราคา', 'โปร', 'sale', 'คุ้ม'])) {
    const picks = pool
      .filter((p) => p.onSale)
      .sort((a, b) => b.regularPrice - b.price - (a.regularPrice - a.price))
      .slice(0, 3);
    return {
      reply: `ช่วงนี้ในร้านมีของลดราคาแรงหลายตัวครับ${maxBudget ? ` ในงบไม่เกิน ฿${maxBudget.toLocaleString()}` : ''} พี่บอสคัด 3 ชิ้นที่ลดคุ้มสุดและพร้อมส่งมาให้ดูเลย:`,
      items: picks.length > 0 ? picks : pool.slice(0, 3),
      nextMemory: { lastDeviceIds: [], lastTopic: 'sale' }
    };
  }

  if (hasAny(['มือใหม่', 'เริ่มต้น', 'ตัวแรก'])) {
    const picks = pool
      .filter((p) => isMainDevice(p) && p.price >= 900 && p.price <= (maxBudget || 7000))
      .sort((a, b) => Number(matchProd(b, ['dry-herb', 'dynavap', 'bong'])) - Number(matchProd(a, ['dry-herb', 'dynavap', 'bong'])) || a.price - b.price)
      .slice(0, 3);
    return {
      reply: `สำหรับมือใหม่เริ่มต้น แนะนำเลือกตัวที่ใช้ง่าย ล้างง่าย และคุ้มงบก่อนครับ${maxBudget ? ` (งบไม่เกิน ฿${maxBudget.toLocaleString()})` : ''} ลองดู 3 รุ่นนี้ — ชอบสายอบดอกแห้งหรือสายบ้องแก้วบอกเพิ่มได้เลยครับ!`,
      items: picks.length > 0 ? picks : pool.slice(0, 3),
      nextMemory: { lastDeviceIds: ['dynavap', 'mighty-plus'], lastTopic: 'beginner' }
    };
  }

  if (hasAny(['e-rig', 'erig', 'dab', 'แด็บ', 'แวกซ์', 'wax', 'concentrate'])) {
    const p1 = findCatalogProduct(FLAGSHIP_DEVICES[0], allProducts); // Peak Pro
    const p2 = findCatalogProduct(FLAGSHIP_DEVICES[2], allProducts); // Switch 2
    const p3 = findCatalogProduct(FLAGSHIP_DEVICES[1], allProducts); // New Peak
    const picks = [p1, p2, p3].filter(
      (x): x is Product => x !== null && (!maxBudget || x.price <= maxBudget)
    );
    return {
      reply:
        `สาย E-Rig / Wax ตัวท็อปในร้านมี 3 รุ่นฮิตครับ:\n` +
        `• Puffco Peak Pro 3DXL — พกง่าย ของแต่งเพียบ ควันแน่น\n` +
        `• Dr. Dabber Switch 2 — ระบบเหนี่ยวนำไร้คอยล์ รสชาติเพียวสุดๆ\n` +
        `• Puffco New Peak — งบประหยัด ปุ่มเดียวจบ\n` +
        `อยากให้เทียบคู่ไหนพิมพ์ชื่อมาได้เลยครับ!`,
      items: picks.length > 0 ? picks : pool.filter((p) => matchProd(p, ['puffco', 'dabber', 'banger'])).slice(0, 3),
      nextMemory: { lastDeviceIds: ['peak-pro', 'switch-2'], lastTopic: 'erig' }
    };
  }

  if (hasAny(['บ้อง', 'bong', 'บับเบิ้ล', 'bubbler', 'แก้ว'])) {
    const picks = pool
      .filter((p) => matchProd(p, ['glass bong', 'บ้องแก้ว', 'bubbler', 'บับเบ้อ', 'phoenix star']) && !p.name.toLowerCase().includes('adapter'))
      .sort((a, b) => Number(b.onSale) - Number(a.onSale) || b.price - a.price)
      .slice(0, 3);
    return {
      reply: `สายบ้องแก้ว/บับเบิ้ลเลอร์ แนะนำรุ่นแก้วหนา + มี Percolator กรองควันนุ่มครับ${maxBudget ? ` ในงบไม่เกิน ฿${maxBudget.toLocaleString()}` : ''} พี่บอสคัดตัวเด็ดพร้อมส่งมาให้ 3 ตัว:`,
      items: picks,
      nextMemory: { lastDeviceIds: [], lastTopic: 'bongs' }
    };
  }

  if (hasAny(['บด', 'grinder', 'โรล', 'กระดาษ'])) {
    const picks = pool
      .filter((p) => matchProd(p, ['grinder', 'เครื่องบด', 'rolling']))
      .sort((a, b) => b.price - a.price)
      .slice(0, 3);
    return {
      reply: `เครื่องบดฟันคมบดฟูสม่ำเสมอช่วยให้การอบ/สูบนุ่มขึ้นเยอะครับ นี่คือ 3 รุ่นฮิตพร้อมส่งในร้าน:`,
      items: picks,
      nextMemory: { lastDeviceIds: [], lastTopic: 'grinders' }
    };
  }

  if (hasAny(['อบ', 'เวป', 'vape', 'พกพา', 'ดอก', 'สมุนไพร', 'ควันนุ่ม', 'กลิ่น'])) {
    const devices = pool.filter(
      (p) =>
        matchProd(p, ['dry-herb', 'เครื่องอบ', 'tinymight', 'mighty', 'venty', 'dynavap', 'arizer', 'pax', 'xmax']) &&
        isMainDevice(p)
    );
    const picks = (devices.length > 0 ? devices : pool.filter((p) => matchProd(p, ['dry-herb', 'เครื่องอบ'])))
      .sort((a, b) => b.price - a.price)
      .slice(0, 3);
    return {
      reply:
        `สายเครื่องอบสมุนไพร (Dry-Herb)${maxBudget ? ` งบไม่เกิน ฿${maxBudget.toLocaleString()}` : ''}:\n` +
        `• ชอบฮิตหนักร้อนไว 3 วิ → Tinymight 2\n` +
        `• ชอบควันนุ่มดูดโล่งใช้ง่าย → Venty / Mighty+\n` +
        `• ชอบงบคุ้มไม่พึ่งแบต → DynaVap\n` +
        `กดดูตัวจริงด้านล่างหรือพิมพ์ชื่อรุ่นที่สนใจให้พี่บอสเทียบได้เลยครับ!`,
      items: picks,
      nextMemory: { lastDeviceIds: ['tinymight-2', 'venty', 'mighty-plus'], lastTopic: 'dryherb' }
    };
  }

  // Keyword fallback across real catalog
  const stopWords = new Set(['งบ', 'ไม่เกิน', 'แนะนำ', 'หน่อย', 'อะไรดี', 'เลือก', 'ระหว่าง', 'กับ', 'ดีมั้ย', 'มีมั้ย', 'ครับ', 'ค่ะ']);
  const words = ql.split(/[\s,/?!]+/).filter((w) => w.length >= 2 && !/^\d+$/.test(w) && !stopWords.has(w));
  if (words.length > 0) {
    const hits = pool.filter((p) => words.some((w) => p.name.toLowerCase().includes(w) || p.shortDescription.toLowerCase().includes(w)));
    if (hits.length > 0) {
      return {
        reply: `เจอสินค้าที่เกี่ยวข้องกับ "${q}" ทั้งหมด ${hits.length} ชิ้นในร้านครับ พี่บอสหยิบตัวเด่น 3 ชิ้นมาให้ดู กดดูรายละเอียดหรือให้ GPS นำทางไปดูบนแท่นได้เลย!`,
        items: hits.sort((a, b) => Number(isMainDevice(b)) - Number(isMainDevice(a)) || b.price - a.price).slice(0, 3),
        nextMemory: memory
      };
    }
  }

  return {
    reply: `พี่บอสเข้าใจคำถามนะ แต่ยังไม่แน่ใจว่านายเล็งสายไหนครับ 😅\nลองบอกเพิ่มสั้นๆ เช่น:\n• "เทียบ Puffco Peak Pro กับ Dr.Dabber Switch 2"\n• "มือใหม่ งบ 4000 ใช้กับดอกแห้ง"\n• "บ้องแก้วสวยๆ งบ 2000"`,
    items: [],
    nextMemory: memory
  };
}
