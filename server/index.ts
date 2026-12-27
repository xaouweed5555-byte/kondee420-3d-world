import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, type WebSocket } from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../dist');
const CATALOG_PATH = path.resolve(__dirname, '../src/data/catalog.json');
const PORT = Number(process.env.PORT || 3002);

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp'
};

interface OnlineShopper {
  id: string;
  name: string;
  color: string;
  hat: number;
  x: number;
  z: number;
  yaw: number;
  sitting: boolean;
  hasBag: boolean;
  ws: WebSocket;
}

interface CatalogProduct {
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
  categories: Array<{ id: number; name: string; slug: string }>;
  addToCartUrl: string;
}

const catalogProducts: CatalogProduct[] = (() => {
  try {
    const raw = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf-8')) as { products?: CatalogProduct[] };
    return Array.isArray(raw.products) ? raw.products : [];
  } catch {
    return [];
  }
})();
const catalogById = new Map<number, CatalogProduct>(catalogProducts.map((p) => [p.id, p]));

function searchServerCatalog(
  question: string,
  historyText: string,
  clientCandidates: Array<{ id: number }> = []
): CatalogProduct[] {
  const picked = new Map<number, CatalogProduct>();
  for (const c of clientCandidates) {
    const full = catalogById.get(c.id);
    if (full) picked.set(full.id, full);
  }

  const combined = `${question} ${historyText}`.toLowerCase();
  // Detect budget hints (e.g., "งบ 5000", "ไม่เกิน 3,000", "หมื่น")
  let maxBudget = 0;
  const numMatch = question.replace(/,/g, '').match(/(?:งบ|ไม่เกิน|ต่ำกว่า|ประมาณ)\s*(\d{3,6})/);
  if (numMatch) {
    maxBudget = Number(numMatch[1]) * 1.2;
  } else if (/หมื่นต้น/.test(question)) {
    maxBudget = 16000;
  } else if (/หลักพัน/.test(question)) {
    maxBudget = 9900;
  }

  const rawTokens = combined
    .replace(/[^\u0E00-\u0E7Fa-z0-9.\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !['ครับ', 'ค่ะ', 'หน่อย', 'อยาก', 'ได้', 'แนะนำ', 'หรือ', 'กับ', 'เลือก', 'อะไร', 'ดี'].includes(t));

  // Expand Thai colloquial keywords to catalog terms
  const expanded = new Set<string>(rawTokens);
  if (/บ้อง|แก้ว|กรองน้ำ/.test(combined)) ['bong', 'บ้อง', 'glass', 'beaker'].forEach((k) => expanded.add(k));
  if (/เครื่องอบ|พกพา|คอนโด|กลิ่นไม่แรง|ดอกแห้ง|สมุนไพร/.test(combined))
    ['vaporizer', 'arizer', 'crafty', 'mighty', 'dynavap', 'xmax', 'pax', 'เครื่องอบ'].forEach((k) => expanded.add(k));
  if (/dab|erig|e-rig|หัวสกัด|เข้ม|ควันเยอะ|puffco|dabber/.test(combined))
    ['puffco', 'peak', 'dabber', 'switch', 'carta', 'proxy'].forEach((k) => expanded.add(k));
  if (/บด|grinder/.test(combined)) ['grinder', 'เครื่องบด', 'santa', 'flowermill'].forEach((k) => expanded.add(k));
  if (/ลดราคา|โปร|คุ้ม|ถูก/.test(combined)) expanded.add('__sale__');

  const scored: Array<{ p: CatalogProduct; score: number }> = [];
  for (const p of catalogProducts) {
    if (picked.has(p.id)) continue;
    let score = p.inStock ? 4 : -8;
    if (maxBudget > 0) {
      if (p.price <= maxBudget && p.price >= maxBudget * 0.22) score += 8;
      else if (p.price > maxBudget * 1.35) score -= 10;
    }
    const hay = `${p.name} ${p.categories.map((c) => c.name).join(' ')} ${p.shortDescription}`.toLowerCase();
    for (const tok of expanded) {
      if (tok === '__sale__') {
        if (p.onSale) score += 9;
        continue;
      }
      if (p.name.toLowerCase().includes(tok)) score += 10;
      else if (hay.includes(tok)) score += 4;
    }
    if (score > 6) scored.push({ p, score });
  }

  scored.sort((a, b) => b.score - a.score);
  for (const { p } of scored.slice(0, 16 - picked.size)) {
    picked.set(p.id, p);
  }

  // Fallback top flagship items if query was super generic
  if (picked.size < 6) {
    for (const p of catalogProducts.filter((x) => x.inStock && x.price >= 900).slice(0, 10)) {
      if (picked.size >= 12) break;
      picked.set(p.id, p);
    }
  }
  return [...picked.values()].slice(0, 16);
}

const GEMINI_MODELS: Array<{ id: string; useLowThinking: boolean; timeoutMs: number }> = [
  { id: 'gemini-3.8-flash', useLowThinking: true, timeoutMs: 5200 },
  { id: 'gemini-3.5-flash-lite', useLowThinking: false, timeoutMs: 8000 }
];

async function callGeminiConsultant(apiKey: string, systemInstruction: string, userPrompt: string): Promise<string | null> {
  for (const m of GEMINI_MODELS) {
    try {
      const generationConfig: Record<string, unknown> = {
        temperature: 0.45,
        maxOutputTokens: 900
      };
      if (m.useLowThinking) {
        generationConfig.thinkingConfig = { thinkingLevel: 'LOW' };
      }
      const gRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${m.id}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey
          },
          signal: AbortSignal.timeout(m.timeoutMs),
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
            generationConfig
          })
        }
      );
      if (!gRes.ok) continue;
      const gJson = (await gRes.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string; thought?: boolean }> };
        }>;
      };
      const parts = gJson.candidates?.[0]?.content?.parts || [];
      const text = parts
        .filter((p) => !p.thought && typeof p.text === 'string')
        .map((p) => p.text)
        .join('')
        .trim();
      if (text) return text;
    } catch {
      // Try next fast fallback model immediately
    }
  }
  return null;
}

const shoppers = new Map<string, OnlineShopper>();
const imgCache = new Map<string, { buf: Buffer; contentType: string }>();
const MAX_CACHE = 220;

const server = http.createServer(async (req, res) => {
  const parsed = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = parsed.pathname;

  if (pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, onlineShoppers: shoppers.size }));
    return;
  }

  if (pathname === '/api/catalog') {
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=120'
    });
    fs.createReadStream(CATALOG_PATH).pipe(res);
    return;
  }

  // Optional live Gemini AI Consultant endpoint (auto-activates if GEMINI_API_KEY is set on server!)
  if (pathname === '/api/consultant' && req.method === 'POST') {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ useLocal: true }));
      return;
    }

    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 32000) req.destroy();
    });
    req.on('end', async () => {
      try {
        const { question, history, candidates } = JSON.parse(body) as {
          question: string;
          history?: Array<{ from: string; text: string }>;
          candidates?: Array<{ id: number; name: string; price: number; inStock: boolean; shortDescription: string }>;
        };
        const historyText = (history || [])
          .slice(-6)
          .map((h) => `${h.from === 'user' ? 'ลูกค้า' : 'พี่บอส'}: ${h.text}`)
          .join('\n');

        const groundedItems = searchServerCatalog(question || '', historyText, candidates || []);
        const contextProducts = groundedItems
          .map(
            (p) =>
              `- [ID:${p.id}] ${p.name} | ราคา ฿${p.price.toLocaleString()}${
                p.onSale && p.regularPrice > p.price ? ` (ลดจาก ฿${p.regularPrice.toLocaleString()})` : ''
              } | ${p.inStock ? 'พร้อมส่ง' : 'สินค้าหมด'} | หมวด: ${p.categories
                .map((c) => c.name)
                .slice(0, 2)
                .join(', ')} | ${p.shortDescription.slice(0, 120)}`
          )
          .join('\n');

        const systemInstruction =
          `คุณคือ "พี่บอส" ผู้เชี่ยวชาญแนะนำอุปกรณ์ประจำร้าน KONDEE420 3D Flagship Store\n` +
          `กติกาสำคัญ:\n` +
          `1. ตอบภาษาไทยเป็นธรรมชาติ เป็นกันเอง ฉลาด ตรงคำถามลูกค้าเป๊ะ (กระชับ 4-7 บรรทัด อ่านง่าย)\n` +
          `2. อ้างอิงเฉพาะสินค้าและราคาจริงจากรายการสินค้าในร้านที่ให้เท่านั้น ห้ามแต่งชื่อสินค้าหรือมั่วราคาเด็ดขาด\n` +
          `3. เมื่อแนะนำสินค้าตัวไหน ให้ใส่รหัส [ID:ตัวเลข] ต่อท้ายชื่อสินค้านั้นด้วย (เช่น Puffco Peak Pro [ID:1234]) เพื่อให้ระบบสร้างปุ่มนำทาง GPS 3D ไปที่ชั้นวางได้ทันที (แนะนำ 1-3 ชิ้นที่ตรงที่สุด และเลือกเฉพาะตัวที่ "พร้อมส่ง" ก่อน)\n` +
          `4. หากลูกค้าถามเปรียบเทียบ 2 รุ่น ให้เทียบจุดเด่น ฟีลการใช้งาน การดูแลรักษา และฟันธงให้ชัดว่าใครเหมาะกับตัวไหน`;

        const userPrompt =
          `รายการสินค้าจริงในร้าน KONDEE420 ที่เกี่ยวข้อง:\n${contextProducts}\n\n` +
          (historyText ? `บทสนทนาก่อนหน้า:\n${historyText}\n\n` : '') +
          `คำถามล่าสุดของลูกค้า: ${question}`;

        const rawReply = await callGeminiConsultant(apiKey, systemInstruction, userPrompt);
        if (!rawReply) {
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ useLocal: true }));
          return;
        }

        // Extract [ID:xxxx] products recommended by Gemini so the 3D store shows interactive GPS/Warp cards
        const matchedItems: CatalogProduct[] = [];
        const seenIds = new Set<number>();
        for (const m of rawReply.matchAll(/\[ID:\s*(\d+)\]/gi)) {
          const pid = Number(m[1]);
          const prod = catalogById.get(pid);
          if (prod && !seenIds.has(pid)) {
            seenIds.add(pid);
            matchedItems.push(prod);
          }
        }
        const cleanReply = rawReply.replace(/\s*\[ID:\s*\d+\]/gi, '').trim();

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            useLocal: false,
            reply: cleanReply,
            items: matchedItems.slice(0, 3)
          })
        );
      } catch {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ useLocal: true }));
      }
    });
    return;
  }

  if (pathname === '/api/img') {
    const rawUrl = parsed.searchParams.get('url') || '';
    if (!rawUrl.startsWith('https://kondee420.com/wp-content/uploads/')) {
      res.writeHead(400, { 'Content-Type': 'text/plain' });
      res.end('Invalid image URL');
      return;
    }

    const cached = imgCache.get(rawUrl);
    if (cached) {
      res.writeHead(200, {
        'Content-Type': cached.contentType,
        'Cache-Control': 'public, max-age=86400',
        'Access-Control-Allow-Origin': '*'
      });
      res.end(cached.buf);
      return;
    }

    try {
      const upstream = await fetch(rawUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!upstream.ok) {
        res.writeHead(404);
        res.end();
        return;
      }
      const contentType = upstream.headers.get('content-type') || 'image/webp';
      const buf = Buffer.from(await upstream.arrayBuffer());
      if (imgCache.size >= MAX_CACHE) {
        const firstKey = imgCache.keys().next().value;
        if (firstKey) imgCache.delete(firstKey);
      }
      imgCache.set(rawUrl, { buf, contentType });

      res.writeHead(200, {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400',
        'Access-Control-Allow-Origin': '*'
      });
      res.end(buf);
    } catch {
      res.writeHead(502);
      res.end();
    }
    return;
  }

  if (fs.existsSync(DIST_DIR)) {
    let filePath = path.join(DIST_DIR, pathname === '/' ? 'index.html' : pathname);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(DIST_DIR, 'index.html');
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('KONDEE420 3D Shopping World Server running.');
});

// Real-Time Multiplayer Store WebSocket
const wss = new WebSocketServer({ server, path: '/ws' });

function serializeShoppers() {
  return [...shoppers.values()].map((s) => ({
    id: s.id,
    name: s.name,
    color: s.color,
    hat: s.hat,
    x: s.x,
    z: s.z,
    yaw: s.yaw,
    sitting: s.sitting,
    hasBag: s.hasBag
  }));
}

function broadcast(payload: unknown, excludeId?: string) {
  const str = JSON.stringify(payload);
  for (const s of shoppers.values()) {
    if (s.id !== excludeId && s.ws.readyState === 1) {
      s.ws.send(str);
    }
  }
}

wss.on('connection', (ws) => {
  const id = `u-${Math.random().toString(36).slice(2, 9)}`;
  const shopper: OnlineShopper = {
    id,
    name: `ลูกค้า ${id.slice(-3).toUpperCase()}`,
    color: '#10b981',
    hat: 0,
    x: 0,
    z: 8,
    yaw: 0,
    sitting: false,
    hasBag: false,
    ws
  };
  shoppers.set(id, shopper);

  ws.send(JSON.stringify({ type: 'WELCOME', id, shoppers: serializeShoppers() }));
  broadcast({ type: 'JOIN', shopper: serializeShoppers().find((s) => s.id === id) }, id);

  ws.on('message', (raw) => {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (msg.type === 'PROFILE') {
      if (typeof msg.name === 'string') shopper.name = msg.name.trim().slice(0, 18) || shopper.name;
      if (typeof msg.color === 'string') shopper.color = msg.color;
      if (typeof msg.hat === 'number') shopper.hat = msg.hat;
      broadcast({
        type: 'UPDATE',
        shopper: {
          id: shopper.id,
          name: shopper.name,
          color: shopper.color,
          hat: shopper.hat,
          x: shopper.x,
          z: shopper.z,
          yaw: shopper.yaw,
          sitting: shopper.sitting,
          hasBag: shopper.hasBag
        }
      });
    } else if (msg.type === 'MOVE') {
      if (typeof msg.x === 'number') shopper.x = msg.x;
      if (typeof msg.z === 'number') shopper.z = msg.z;
      if (typeof msg.yaw === 'number') shopper.yaw = msg.yaw;
      if (typeof msg.sitting === 'boolean') shopper.sitting = msg.sitting;
      if (typeof msg.hasBag === 'boolean') shopper.hasBag = msg.hasBag;
      broadcast(
        {
          type: 'UPDATE',
          shopper: {
            id: shopper.id,
            name: shopper.name,
            color: shopper.color,
            hat: shopper.hat,
            x: shopper.x,
            z: shopper.z,
            yaw: shopper.yaw,
            sitting: shopper.sitting,
            hasBag: shopper.hasBag
          }
        },
        id
      );
    } else if (msg.type === 'CHAT') {
      const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 120) : '';
      if (!text) return;
      broadcast({
        type: 'CHAT',
        id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        senderId: shopper.id,
        senderName: shopper.name,
        text,
        inLounge: Boolean(msg.inLounge),
        timestamp: Date.now()
      });
    }
  });

  ws.on('close', () => {
    shoppers.delete(id);
    broadcast({ type: 'LEAVE', id });
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[KONDEE420 3D World v2] Server running at http://localhost:${PORT}`);
});
