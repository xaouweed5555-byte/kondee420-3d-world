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
