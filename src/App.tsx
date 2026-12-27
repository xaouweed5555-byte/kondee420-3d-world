import React, { useEffect, useMemo, useRef, useState } from 'react';
import { storeAudio } from './audio/storeAudio.ts';
import { LoungeMiniGame } from './components/LoungeMiniGame.tsx';
import { askSmartConsultant, type ConsultantMemory } from './data/consultant.ts';
import {
  FACILITIES,
  getProxiedImageUrl,
  STORE_ZONES,
  type CatalogData,
  type Product,
  type ZoneId
} from './data/zones.ts';
import {
  ShoppingWorld3D,
  type NearbyInteraction,
  type RemoteShopperData
} from './engine/world3d.ts';

interface CartItem {
  product: Product;
  qty: number;
}

interface StoreChatMsg {
  id: string;
  senderName: string;
  text: string;
  inLounge: boolean;
}

interface ConsultantEntry {
  id: string;
  from: 'user' | 'bot';
  text: string;
  items?: Product[];
}

const CART_KEY = 'kondee420_3d_cart_v2';
const PROFILE_KEY = 'kondee420_3d_profile_v4';
const AVATAR_COLORS = ['#f3f5f8', '#10b981', '#1e293b', '#a855f7', '#f59e0b', '#e11d48'];
const HAT_NAMES = ['🖤 ผมยาวอนิเมะ', '🕶️ ผมเงินไซเบอร์', '👑 มงกุฎทอง', '🧢 หมวกสตรีท'];

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<ShoppingWorld3D | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const myWsIdRef = useRef<string>('');

  const [profile, setProfile] = useState<{ name: string; color: string; hat: number }>(() => {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return {
      name: `ลูกค้า${Math.floor(10 + Math.random() * 89)}`,
      color: '#f3f5f8',
      hat: 0
    };
  });

  const [catalog, setCatalog] = useState<CatalogData | null>(null);
  const [activeZone, setActiveZone] = useState<ZoneId>('atrium');
  const [pageTick, setPageTick] = useState(0);
  const [nearby, setNearby] = useState<NearbyInteraction>(null);
  const [sitting, setSitting] = useState(false);
  const [thirdPerson, setThirdPerson] = useState(true);
  const [bgmOn, setBgmOn] = useState(false);
  const [onlineCount, setOnlineCount] = useState(1);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedImgIdx, setSelectedImgIdx] = useState(0);
  const [pose, setPose] = useState({ x: 0, z: 8.2, yaw: 0, fps: 60 });

  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [miniGameOpen, setMiniGameOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [discountCoupon, setDiscountCoupon] = useState<{ percent: number; code: string } | null>(null);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [catFilter, setCatFilter] = useState<string>('ALL');
  const [saleOnly, setSaleOnly] = useState(false);
  const [catalogLimit, setCatalogLimit] = useState(48);

  const [socialOpen, setSocialOpen] = useState(false);
  const [socialTab, setSocialTab] = useState<'chat' | 'consultant'>('chat');
  const [chatMessages, setChatMessages] = useState<StoreChatMsg[]>([
    {
      id: 'welcome-1',
      senderName: 'พี่บอส (ผู้เชี่ยวชาญ)',
      text: 'ยินดีต้อนรับสู่ KONDEE420 3D ครับ! มานั่งโซฟาคุยปรึกษาเลือกเครื่องอบหรือบ้องแก้วกันได้เลย 🛋️',
      inLounge: true
    }
  ]);
  const [chatDraft, setChatDraft] = useState('');
  const [consultantLog, setConsultantLog] = useState<ConsultantEntry[]>([
    {
      id: 'c-init',
      from: 'bot',
      text: 'สวัสดีครับ! ผมพี่บอส พิมพ์ถามหรือเทียบ 2 รุ่นได้เลย เช่น "เทียบ Puffco Peak Pro กับ Dr.Dabber Switch 2" หรือถามต่อเรื่องแบต/การล้าง/ดอกแห้งได้หมดครับ!'
    }
  ]);
  const [consultMemory, setConsultMemory] = useState<ConsultantMemory>({
    lastDeviceIds: [],
    lastTopic: ''
  });
  const [consultDraft, setConsultDraft] = useState('');
  const [consultLoading, setConsultLoading] = useState(false);

  const [cartOpen, setCartOpen] = useState(false);
  const [fromCounterCheckout, setFromCounterCheckout] = useState(false);
  const [checkoutDone, setCheckoutDone] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const joyRef = useRef<HTMLDivElement | null>(null);
  const [joyOffset, setJoyOffset] = useState({ x: 0, y: 0 });
  const cartLenRef = useRef(cart.length);

  useEffect(() => {
    cartLenRef.current = cart.length;
    worldRef.current?.setPlayerHasBag(cart.length > 0);
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // ignore
    }
    worldRef.current?.setPlayerAppearance(profile);
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'PROFILE', ...profile }));
    }
  }, [profile]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2800);
  };

  // Init 3D World + Catalog + Real-Time Multiplayer WebSocket
  useEffect(() => {
    if (!canvasRef.current) return;

    const world = new ShoppingWorld3D(canvasRef.current, profile, {
      onSelectProduct: (p) => {
        setSelectedProduct(p);
        setSelectedImgIdx(0);
      },
      onOpenCheckout: () => {
        storeAudio.playCheckoutScan();
        setFromCounterCheckout(true);
        setCheckoutDone(null);
        setCartOpen(true);
      },
      onOpenConsultant: () => {
        storeAudio.playChatPop();
        setSocialTab('consultant');
        setSocialOpen(true);
      },
      onOpenMiniGame: () => {
        storeAudio.playChatPop();
        setMiniGameOpen(true);
      },
      onZoneChange: (z) => setActiveZone(z),
      onNearbyInteraction: (inter) => setNearby(inter),
      onSittingChange: (isSit) => {
        setSitting(isSit);
        if (isSit) {
          storeAudio.playSitSofa();
          setSocialOpen(true);
          showToast('🛋️ นั่งลงบนโซฟาห้องรับรองแล้ว! คุยปรึกษากับเพื่อนๆ หรือพี่บอสได้เลย');
        }
      },
      onPoseUpdate: (x, z, yaw, isSit, fps) => {
        setPose({ x, z, yaw, fps });
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(
            JSON.stringify({
              type: 'MOVE',
              x: Number(x.toFixed(2)),
              z: Number(z.toFixed(2)),
              yaw: Number(yaw.toFixed(2)),
              sitting: isSit,
              hasBag: cartLenRef.current > 0
            })
          );
        }
      }
    });
    world.setPlayerHasBag(cartLenRef.current > 0);
    worldRef.current = world;

    fetch('/api/catalog')
      .then((r) => r.json())
      .then((data: CatalogData) => {
        setCatalog(data);
        world.setCatalog(data.products);
        setPageTick((t) => t + 1);
      })
      .catch(() => showToast('โหลดข้อมูลสินค้าไม่สำเร็จ'));

    // Connect Multiplayer WebSocket
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.addEventListener('open', () => {
      ws.send(JSON.stringify({ type: 'PROFILE', ...profile }));
    });

    ws.addEventListener('message', (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'WELCOME') {
          myWsIdRef.current = msg.id;
          const list = (msg.shoppers || []) as RemoteShopperData[];
          setOnlineCount(list.length);
          list.forEach((s) => {
            if (s.id !== msg.id) world.syncRemoteShopper(s);
          });
        } else if (msg.type === 'JOIN' && msg.shopper) {
          setOnlineCount((c) => c + 1);
          if (msg.shopper.id !== myWsIdRef.current) world.syncRemoteShopper(msg.shopper);
        } else if (msg.type === 'UPDATE' && msg.shopper) {
          if (msg.shopper.id !== myWsIdRef.current) world.syncRemoteShopper(msg.shopper);
        } else if (msg.type === 'LEAVE') {
          setOnlineCount((c) => Math.max(1, c - 1));
          world.removeRemoteShopper(msg.id);
        } else if (msg.type === 'CHAT') {
          storeAudio.playChatPop();
          setChatMessages((prev) =>
            [
              ...prev,
              {
                id: msg.id,
                senderName: msg.senderName,
                text: msg.text,
                inLounge: Boolean(msg.inLounge)
              }
            ].slice(-40)
          );
          if (msg.senderId === myWsIdRef.current) {
            world.showMyChatBubble(msg.text);
          } else {
            world.showRemoteChatBubble(msg.senderId, msg.text);
          }
        }
      } catch {
        // ignore malformed packets
      }
    });

    return () => {
      ws.close();
      world.dispose();
      worldRef.current = null;
    };
  }, []);

  const addToCart = (product: Product, qty = 1) => {
    storeAudio.playAddToCart();
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) => (i.product.id === product.id ? { ...i, qty: i.qty + qty } : i));
      }
      return [...prev, { product, qty }];
    });
    showToast(`🛒 หยิบ "${product.name.slice(0, 26)}" ใส่ถุงช้อปปิ้งแล้ว!`);
  };

  const updateQty = (productId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.product.id === productId ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0)
    );
  };

  const sendStoreChat = () => {
    const clean = chatDraft.trim();
    if (!clean) return;
    setChatDraft('');
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'CHAT', text: clean, inLounge: sitting }));
    } else {
      worldRef.current?.showMyChatBubble(clean);
      setChatMessages((prev) => [
        ...prev,
        { id: `local-${Date.now()}`, senderName: profile.name, text: clean, inLounge: sitting }
      ]);
    }
  };

  const askConsultant = async (queryText: string) => {
    const q = queryText.trim();
    if (!q || !catalog || consultLoading) return;
    setConsultDraft('');
    storeAudio.playChatPop();

    const historySnapshot = consultantLog.slice(-6).map((e) => ({ from: e.from, text: e.text }));
    setConsultantLog((prev) => [...prev, { id: `u-${Date.now()}`, from: 'user', text: q }]);
    setConsultLoading(true);

    const localRes = askSmartConsultant(q, catalog.products, consultMemory);
    setConsultMemory(localRes.nextMemory);

    let finalReply = localRes.reply;
    let finalItems = localRes.items;
    try {
      const apiRes = await fetch('/api/consultant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          history: historySnapshot,
          candidates: localRes.items
        })
      });
      if (apiRes.ok) {
        const data = (await apiRes.json()) as {
          useLocal?: boolean;
          reply?: string;
          items?: Product[];
        };
        if (!data.useLocal && data.reply) {
          finalReply = data.reply;
          if (Array.isArray(data.items) && data.items.length > 0) {
            finalItems = data.items;
          }
        }
      }
    } catch {
      // fall back seamlessly to local smart engine
    } finally {
      setConsultLoading(false);
    }

    storeAudio.playChatPop();
    setConsultantLog((prev) => [
      ...prev,
      { id: `b-${Date.now() + 1}`, from: 'bot', text: finalReply, items: finalItems }
    ]);
  };

  const totalItems = cart.reduce((s, i) => s + i.qty, 0);
  const subtotal = cart.reduce((s, i) => s + i.product.price * i.qty, 0);
  const discountAmount = discountCoupon ? Math.round((subtotal * discountCoupon.percent) / 100) : 0;
  const finalTotal = Math.max(0, subtotal - discountAmount);
  const currentZoneCfg = STORE_ZONES.find((z) => z.id === activeZone) || STORE_ZONES[0];

  const zonePageInfo = useMemo(() => {
    void pageTick;
    return worldRef.current?.getZonePageInfo(activeZone) ?? { page: 0, totalPages: 1, totalItems: 0 };
  }, [activeZone, pageTick, catalog]);

  const filteredCatalog = useMemo(() => {
    if (!catalog) return [];
    const q = searchQuery.trim().toLowerCase();
    return catalog.products.filter((p) => {
      if (saleOnly && !p.onSale) return false;
      if (catFilter !== 'ALL' && !p.categories.some((c) => c.slug === catFilter)) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.categories.some((c) => c.name.toLowerCase().includes(q))
      );
    });
  }, [catalog, searchQuery, catFilter, saleOnly]);

  const toMapX = (x: number) => `${50 + (x / 17) * 44}%`;
  const toMapZ = (z: number) => `${50 + (z / 14) * 44}%`;

  const handleJoystickMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const rect = joyRef.current?.getBoundingClientRect();
    if (!rect || e.touches.length === 0) return;
    const touch = e.touches[0];
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = Math.max(-34, Math.min(34, touch.clientX - cx));
    const dy = Math.max(-34, Math.min(34, touch.clientY - cy));
    setJoyOffset({ x: dx, y: dy });
    worldRef.current?.setJoystick(dx / 34, dy / 34);
  };

  const handleJoystickEnd = () => {
    setJoyOffset({ x: 0, y: 0 });
    worldRef.current?.setJoystick(0, 0);
  };

  return (
    <>
      <canvas ref={canvasRef} className="world-canvas" />

      <div className="hud-layer">
        {toast && <div className="toast">{toast}</div>}

        {/* Top Navbar */}
        <header className="top-nav">
          <div className="brand-pill">
            <span className="brand-title">KONDEE420 3D</span>
            <span className="brand-sub">
              {catalog ? `${catalog.total.toLocaleString()} สินค้าจริง` : 'กำลังโหลด...'}
            </span>
            <span className="brand-sub" style={{ color: '#fde68a', borderColor: 'rgba(245,158,11,0.4)' }}>
              🟢 {onlineCount} คนในร้าน
            </span>
          </div>

          <div className="top-actions">
            <button
              id="btn-toggle-bgm"
              className={`hud-btn desktop-only ${bgmOn ? 'active' : ''}`}
              title="เปิด/ปิดเพลง Lo-fi ในร้าน"
              onClick={() => setBgmOn(storeAudio.toggleBgm())}
            >
              {bgmOn ? '🎵 Lo-fi ON' : '🔇 เพลง'}
            </button>
            <button
              id="btn-toggle-cam"
              className="hud-btn desktop-only"
              onClick={() => {
                const tp = worldRef.current?.toggleCameraMode();
                if (typeof tp === 'boolean') setThirdPerson(tp);
              }}
            >
              📷 {thirdPerson ? 'มุมมอง 3rd' : 'มุมมอง 1st'}
            </button>
            <button id="btn-open-avatar" className="hud-btn desktop-only" onClick={() => setAvatarModalOpen(true)}>
              👤 แต่งตัว
            </button>
            <button
              id="btn-open-social"
              className={`hud-btn desktop-only ${socialOpen ? 'active' : ''}`}
              onClick={() => setSocialOpen((o) => !o)}
            >
              💬 แชท & ปรึกษา
            </button>
            <button
              id="btn-open-catalog"
              className="hud-btn"
              onClick={() => {
                setCatalogLimit(48);
                setCatalogOpen(true);
              }}
            >
              🔍 <span className="hide-xs">แคตตาล็อก 2D</span>
            </button>
            <button
              id="btn-open-cart"
              className="hud-btn primary"
              onClick={() => {
                setFromCounterCheckout(false);
                setCheckoutDone(null);
                setCartOpen(true);
              }}
            >
              🛒 <span className="hide-xs">ตะกร้า</span>
              {totalItems > 0 && <span className="cart-badge">{totalItems}</span>}
            </button>
            <button
              id="btn-mobile-menu"
              className={`hud-btn mobile-only ${mobileMenuOpen ? 'active' : ''}`}
              onClick={() => setMobileMenuOpen((o) => !o)}
            >
              ☰
            </button>
          </div>
        </header>

        {/* Compact Mobile Menu Popover (keeps mobile screen clean!) */}
        {mobileMenuOpen && (
          <div className="mobile-menu-popover">
            <button
              className={`hud-btn ${bgmOn ? 'active' : ''}`}
              onClick={() => {
                setBgmOn(storeAudio.toggleBgm());
                setMobileMenuOpen(false);
              }}
            >
              {bgmOn ? '🎵 ปิดเพลง Lo-fi' : '🔇 เปิดเพลง Lo-fi'}
            </button>
            <button
              className="hud-btn"
              onClick={() => {
                const tp = worldRef.current?.toggleCameraMode();
                if (typeof tp === 'boolean') setThirdPerson(tp);
                setMobileMenuOpen(false);
              }}
            >
              📷 สลับกล้อง ({thirdPerson ? '3rd' : '1st'})
            </button>
            <button
              className="hud-btn"
              onClick={() => {
                setAvatarModalOpen(true);
                setMobileMenuOpen(false);
              }}
            >
              👤 แต่งตัวละคร 3D
            </button>
            <button
              className="hud-btn"
              onClick={() => {
                setSocialOpen(true);
                setMobileMenuOpen(false);
              }}
            >
              💬 แชท & ปรึกษาพี่บอส
            </button>
            <button
              className="hud-btn"
              onClick={() => {
                setMiniGameOpen(true);
                setMobileMenuOpen(false);
              }}
            >
              🌿 มินิเกมสายเขียว 420
            </button>
          </div>
        )}

        {/* Live Interactive Minimap */}
        <div className="minimap-box" title="คลิกจุดโซนเพื่อวาร์ปทันที">
          <span className="minimap-fps">{pose.fps} FPS</span>
          {STORE_ZONES.map((z) => (
            <div
              key={z.id}
              className="map-zone-dot"
              title={`${z.icon} ${z.nameTh}`}
              style={{
                left: toMapX(z.center.x),
                top: toMapZ(z.center.z),
                background: z.accentHex,
                opacity: z.id === activeZone ? 1 : 0.7
              }}
              onClick={() => worldRef.current?.teleportTo(z.id)}
            />
          ))}
          {FACILITIES.map((f) => (
            <div
              key={f.id}
              className="map-zone-dot facility"
              title={`${f.icon} ${f.nameTh}`}
              style={{
                left: toMapX(f.center.x),
                top: toMapZ(f.center.z),
                background: f.accentHex
              }}
              onClick={() => worldRef.current?.teleportTo(f.id)}
            />
          ))}
          <div
            className="map-player-dot"
            style={{ left: toMapX(pose.x), top: toMapZ(pose.z) }}
          />
          <span className="minimap-label">MAP • คลิกวาร์ป</span>
        </div>

        {/* Social Lounge Chat & Smart Consultant Side Panel */}
        {socialOpen && (
          <aside className="social-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="social-tabs" style={{ flex: 1, marginRight: 8 }}>
                <button
                  id="tab-lounge-chat"
                  className={`social-tab ${socialTab === 'chat' ? 'active' : ''}`}
                  onClick={() => setSocialTab('chat')}
                >
                  💬 แชทลูกค้า
                </button>
                <button
                  id="tab-consultant"
                  className={`social-tab ${socialTab === 'consultant' ? 'active' : ''}`}
                  onClick={() => setSocialTab('consultant')}
                >
                  🤖 ปรึกษาพี่บอส
                </button>
              </div>
              <button className="close-btn" style={{ width: 28, height: 28, fontSize: 14 }} onClick={() => setSocialOpen(false)}>
                ✕
              </button>
            </div>

            {socialTab === 'chat' ? (
              <>
                <div className="social-feed">
                  {chatMessages.map((m) => (
                    <div key={m.id} className="chat-msg">
                      <b style={{ color: m.inLounge ? '#fbbf24' : '#38bdf8' }}>
                        {m.inLounge ? '🛋️ ' : ''}
                        {m.senderName}:
                      </b>{' '}
                      <span>{m.text}</span>
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    id="input-store-chat"
                    className="search-input"
                    style={{ minWidth: 0, padding: '7px 10px', fontSize: 12.5 }}
                    placeholder={sitting ? 'คุยปรึกษาบนโซฟา...' : 'พิมพ์แชทกับคนในร้าน...'}
                    value={chatDraft}
                    onChange={(e) => setChatDraft(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && sendStoreChat()}
                  />
                  <button
                    id="btn-send-store-chat"
                    className="btn btn-emerald"
                    style={{ padding: '7px 12px', fontSize: 12.5 }}
                    onClick={sendStoreChat}
                  >
                    ส่ง
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="quick-chips">
                  {[
                    'เทียบ Puffco Peak Pro กับ Dr.Dabber Switch 2',
                    'มือใหม่ งบ 4000',
                    'เครื่องอบพกพา',
                    'บ้องแก้วสวยๆ',
                    'ของลดราคาคุ้มๆ'
                  ].map((preset) => (
                    <button key={preset} className="quick-chip" onClick={() => askConsultant(preset)}>
                      {preset}
                    </button>
                  ))}
                </div>
                <div className="social-feed">
                  {consultantLog.map((entry) => (
                    <div key={entry.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div
                        className="chat-msg"
                        style={{
                          whiteSpace: 'pre-line',
                          background:
                            entry.from === 'user' ? 'rgba(56,189,248,0.16)' : 'rgba(245,158,11,0.14)'
                        }}
                      >
                        <b style={{ color: entry.from === 'user' ? '#38bdf8' : '#fbbf24' }}>
                          {entry.from === 'user' ? profile.name : '🤖 พี่บอส'}:
                        </b>{' '}
                        {entry.text}
                      </div>
                      {entry.items?.map((p) => (
                        <div key={p.id} className="rec-card">
                          <img src={getProxiedImageUrl(p.thumbnail || p.image)} alt={p.name} />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div
                              style={{
                                fontSize: 12,
                                fontWeight: 600,
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis'
                              }}
                            >
                              {p.name}
                            </div>
                            <div style={{ fontSize: 13, fontWeight: 800, color: '#4ade80' }}>
                              ฿{p.price.toLocaleString()}
                            </div>
                            <div style={{ display: 'flex', gap: 5, marginTop: 4 }}>
                              <button
                                className="shelf-btn"
                                style={{ background: 'rgba(52,211,153,0.25)' }}
                                onClick={() => {
                                  worldRef.current?.guideToProduct(p, false);
                                  setPageTick((t) => t + 1);
                                  showToast('🧭 เปิดเส้นแสง GPS บนพื้นแล้ว เดินตามเส้นสีเขียวได้เลย!');
                                }}
                              >
                                🧭 นำทาง GPS
                              </button>
                              <button
                                className="shelf-btn"
                                onClick={() => {
                                  worldRef.current?.guideToProduct(p, true);
                                  setPageTick((t) => t + 1);
                                }}
                              >
                                📍 วาร์ป
                              </button>
                              <button className="shelf-btn" onClick={() => addToCart(p, 1)}>
                                🛒
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}
                  {consultLoading && (
                    <div
                      className="chat-msg"
                      style={{
                        background: 'rgba(245,158,11,0.14)',
                        color: '#fde68a',
                        fontStyle: 'italic'
                      }}
                    >
                      <b style={{ color: '#fbbf24', fontStyle: 'normal' }}>🤖 พี่บอส:</b> กำลังเช็กสเปกและสต็อกสินค้าจริงในร้านให้ครับ...
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    id="input-consultant"
                    className="search-input"
                    style={{ minWidth: 0, padding: '7px 10px', fontSize: 12.5 }}
                    placeholder="ถามงบหรือสเปกที่ต้องการ..."
                    disabled={consultLoading}
                    value={consultDraft}
                    onChange={(e) => setConsultDraft(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && askConsultant(consultDraft)}
                  />
                  <button
                    id="btn-ask-consultant"
                    className="btn btn-gold"
                    style={{ padding: '7px 12px', fontSize: 12.5 }}
                    disabled={consultLoading}
                    onClick={() => askConsultant(consultDraft)}
                  >
                    {consultLoading ? '...' : 'ถาม'}
                  </button>
                </div>
              </>
            )}
          </aside>
        )}

        {/* Contextual Nearby Interaction Pill */}
        {!selectedProduct && !catalogOpen && !cartOpen && !avatarModalOpen && !miniGameOpen && (
          <>
            {sitting ? (
              <div
                style={{
                  position: 'fixed',
                  bottom: 118,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  display: 'flex',
                  gap: 8,
                  pointerEvents: 'auto',
                  flexWrap: 'wrap',
                  justifyContent: 'center'
                }}
              >
                <button
                  id="btn-play-sofa-minigame"
                  className="btn btn-emerald"
                  style={{ borderRadius: 999, padding: '8px 16px' }}
                  onClick={() => setMiniGameOpen(true)}
                >
                  🌿 [G] เล่นมินิเกมสายเขียว (รับคูปองลดสูงสุด 10%)
                </button>
                <button
                  id="btn-stand-up"
                  className="btn btn-outline"
                  style={{ borderRadius: 999, padding: '8px 14px', background: 'rgba(15,23,42,0.9)' }}
                  onClick={() => worldRef.current?.standUpIfSitting()}
                >
                  [F] ลุกจากโซฟา
                </button>
              </div>
            ) : nearby?.kind === 'minigame' ? (
              <button
                id="btn-open-minigame-table"
                className="nearby-prompt"
                onClick={() => setMiniGameOpen(true)}
              >
                <span className="key-cap">G</span>
                <span>🌿 เล่นมินิเกมสายเขียวบนโต๊ะโซฟา! (รับคูปองส่วนลด)</span>
              </button>
            ) : nearby?.kind === 'sofa' ? (
              <button
                id="btn-sit-sofa"
                className="nearby-prompt lounge"
                onClick={() => worldRef.current?.sitOnNearestSofa()}
              >
                <span className="key-cap" style={{ background: '#f59e0b' }}>F</span>
                <span>🛋️ นั่งโซฟาห้องรับรอง (คุยปรึกษา & เล่นมินิเกมสายเขียว!)</span>
              </button>
            ) : nearby?.kind === 'checkout' ? (
              <button
                id="btn-counter-checkout"
                className="nearby-prompt"
                onClick={() => worldRef.current?.triggerCurrentInteraction()}
              >
                <span className="key-cap">E</span>
                <span>🧾 คิดเงินที่เคาน์เตอร์ (น้องมิ้นต์แคชเชียร์ • {totalItems} ชิ้น)</span>
              </button>
            ) : nearby?.kind === 'consultant' ? (
              <button
                id="btn-talk-consultant"
                className="nearby-prompt lounge"
                onClick={() => worldRef.current?.triggerCurrentInteraction()}
              >
                <span className="key-cap" style={{ background: '#f59e0b' }}>E</span>
                <span>🤖 คุยปรึกษาเลือกอุปกรณ์กับพี่บอส</span>
              </button>
            ) : nearby?.kind === 'product' ? (
              <button
                id="btn-nearby-inspect"
                className="nearby-prompt"
                onClick={() => worldRef.current?.triggerCurrentInteraction()}
              >
                <span className="key-cap">E</span>
                <span>
                  ดูสินค้า: <b>{nearby.product.name.slice(0, 30)}</b> •{' '}
                  <span style={{ color: '#4ade80' }}>฿{nearby.product.price.toLocaleString()}</span>
                </span>
              </button>
            ) : null}
          </>
        )}

        {/* Bottom Zone Fast-Travel & 3D Shelf Paging */}
        <div className="bottom-dock">
          <div className="shelf-bar">
            <button
              id="btn-shelf-prev"
              className="shelf-btn"
              onClick={() => {
                worldRef.current?.setZonePage(activeZone, -1);
                setPageTick((t) => t + 1);
              }}
            >
              ◀ <span className="hide-xs">ชั้นก่อน</span>
            </button>
            <span className="shelf-info">
              {currentZoneCfg.icon} <b>{currentZoneCfg.shortLabel}</b> •{' '}
              <b>
                {zonePageInfo.page + 1}/{zonePageInfo.totalPages}
              </b>
              <span className="hide-xs"> ({zonePageInfo.totalItems} ชิ้น)</span>
            </span>
            <button
              id="btn-shelf-next"
              className="shelf-btn"
              onClick={() => {
                worldRef.current?.setZonePage(activeZone, 1);
                setPageTick((t) => t + 1);
              }}
            >
              <span className="hide-xs">ชั้นถัดไป</span> ▶
            </button>
          </div>

          <div className="zone-bar">
            {STORE_ZONES.map((z) => (
              <button
                key={z.id}
                data-zone={z.id}
                className={`zone-chip ${z.id === activeZone ? 'active' : ''}`}
                style={z.id === activeZone ? { borderColor: z.accentHex } : undefined}
                onClick={() => worldRef.current?.teleportTo(z.id)}
              >
                {z.icon} {z.shortLabel}
              </button>
            ))}
            {FACILITIES.map((f) => (
              <button
                key={f.id}
                data-zone={f.id}
                className="zone-chip special"
                onClick={() => worldRef.current?.teleportTo(f.id)}
              >
                {f.icon} {f.shortLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="controls-hint">
          <b>WASD</b> เดิน (ไทย/อังกฤษ) • <b>Shift</b> วิ่ง • <b>Space</b> กระโดด • <b>ลากเมาส์/Scroll</b> กล้อง • <b>F</b> นั่งโซฟา • <b>G</b> มินิเกม
        </div>

        {/* Zoom In / Zoom Out Controls (works on both Desktop & Mobile!) */}
        <div className="zoom-controls">
          <button
            id="btn-zoom-in"
            className="zoom-btn"
            title="ซูมเข้า (+)"
            onClick={() => worldRef.current?.zoomBy(-1.1)}
          >
            ＋
          </button>
          <button
            id="btn-zoom-out"
            className="zoom-btn"
            title="ซูมออก (-)"
            onClick={() => worldRef.current?.zoomBy(1.1)}
          >
            －
          </button>
        </div>

        {/* Mobile Virtual Joystick */}
        <div
          ref={joyRef}
          className="joystick-base"
          onTouchStart={handleJoystickMove}
          onTouchMove={handleJoystickMove}
          onTouchEnd={handleJoystickEnd}
        >
          <div
            className="joystick-knob"
            style={{ transform: `translate(${joyOffset.x}px, ${joyOffset.y}px)` }}
          />
        </div>

        {/* Avatar Customizer Modal */}
        {avatarModalOpen && (
          <div className="modal-backdrop" onClick={() => setAvatarModalOpen(false)}>
            <div className="modal-card small" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2 style={{ fontSize: 19 }}>👤 แต่งตัวละคร 3D ของคุณ</h2>
                <button className="close-btn" onClick={() => setAvatarModalOpen(false)}>
                  ✕
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <div style={{ fontSize: 13, color: '#94a3b8', marginBottom: 6 }}>ชื่อบนหัวตัวละคร</div>
                  <input
                    id="input-avatar-name"
                    className="search-input"
                    style={{ width: '100%' }}
                    maxLength={18}
                    value={profile.name}
                    onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
                  />
                </div>
                <div>
                  <div style={{ fontSize: 13, color: '#94a3b8', marginBottom: 6 }}>สีเสื้อแจ็กเก็ต</div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    {AVATAR_COLORS.map((c) => (
                      <button
                        key={c}
                        className={`color-swatch ${profile.color === c ? 'active' : ''}`}
                        style={{ background: c }}
                        onClick={() => setProfile((p) => ({ ...p, color: c }))}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 13, color: '#94a3b8', marginBottom: 6 }}>หมวก / แว่นตา</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {HAT_NAMES.map((hName, idx) => (
                      <button
                        key={hName}
                        className={`btn ${profile.hat === idx ? 'btn-emerald' : 'btn-outline'}`}
                        onClick={() => setProfile((p) => ({ ...p, hat: idx }))}
                      >
                        {hName}
                      </button>
                    ))}
                  </div>
                </div>
                <button className="btn btn-emerald" onClick={() => setAvatarModalOpen(false)}>
                  ✅ บันทึกและเดินช้อปต่อ
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Product Inspector Modal */}
        {selectedProduct && (
          <div className="modal-backdrop" onClick={() => setSelectedProduct(null)}>
            <div className="modal-card" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <div>
                  <div style={{ fontSize: 12, color: '#34d399', fontWeight: 700 }}>
                    {selectedProduct.categories.map((c) => c.name).slice(0, 3).join(' • ') || 'KONDEE420'}
                  </div>
                  <h2 style={{ fontSize: 19, marginTop: 2 }}>{selectedProduct.name}</h2>
                </div>
                <button id="btn-close-inspector" className="close-btn" onClick={() => setSelectedProduct(null)}>
                  ✕
                </button>
              </div>

              <div className="product-detail-grid">
                <div>
                  <img
                    className="product-hero-img"
                    src={getProxiedImageUrl(selectedProduct.images[selectedImgIdx] || selectedProduct.image)}
                    alt={selectedProduct.name}
                  />
                  {selectedProduct.images.length > 1 && (
                    <div className="thumb-strip">
                      {selectedProduct.images.map((img, i) => (
                        <img
                          key={img}
                          className={`thumb-img ${i === selectedImgIdx ? 'active' : ''}`}
                          src={getProxiedImageUrl(img)}
                          alt=""
                          onClick={() => setSelectedImgIdx(i)}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                    <span style={{ fontSize: 28, fontWeight: 900, color: '#4ade80' }}>
                      ฿{selectedProduct.price.toLocaleString()}
                    </span>
                    {selectedProduct.onSale && selectedProduct.regularPrice > selectedProduct.price && (
                      <span style={{ fontSize: 15, color: '#94a3b8', textDecoration: 'line-through' }}>
                        ฿{selectedProduct.regularPrice.toLocaleString()}
                      </span>
                    )}
                    <span
                      style={{
                        fontSize: 12,
                        padding: '2px 8px',
                        borderRadius: 999,
                        background: selectedProduct.inStock ? 'rgba(34,197,94,0.18)' : 'rgba(239,68,68,0.2)',
                        color: selectedProduct.inStock ? '#4ade80' : '#fca5a5'
                      }}
                    >
                      {selectedProduct.inStock ? '✅ พร้อมส่ง' : '❌ หมด'}
                    </span>
                  </div>

                  {selectedProduct.sku && (
                    <div style={{ fontSize: 12, color: '#94a3b8' }}>SKU: <b>{selectedProduct.sku}</b></div>
                  )}

                  <p style={{ fontSize: 13.5, color: '#cbd5e1', lineHeight: 1.6 }}>
                    {selectedProduct.shortDescription || 'สินค้าแท้จากร้าน KONDEE420 พร้อมจัดส่งทั่วประเทศ'}
                  </p>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 'auto' }}>
                    <button
                      id="btn-add-to-cart"
                      className="btn btn-emerald"
                      disabled={!selectedProduct.inStock}
                      onClick={() => addToCart(selectedProduct, 1)}
                    >
                      🛒 หยิบใส่ถุงช้อปปิ้ง (฿{selectedProduct.price.toLocaleString()})
                    </button>
                    <a className="btn btn-gold" href={selectedProduct.addToCartUrl} target="_blank" rel="noreferrer">
                      🌐 ซื้อจริงทันทีบน kondee420.com
                    </a>
                    <a className="btn btn-outline" href={selectedProduct.permalink} target="_blank" rel="noreferrer">
                      📄 เปิดหน้าสินค้าต้นฉบับ
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2D Full Catalog & Search Modal */}
        {catalogOpen && (
          <div className="modal-backdrop" onClick={() => setCatalogOpen(false)}>
            <div className="modal-card catalog-modal" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <div>
                  <h2 style={{ fontSize: 19 }}>
                    🔍 แคตตาล็อกสินค้าทั้งหมดจาก kondee420.com ({filteredCatalog.length.toLocaleString()} ชิ้น)
                  </h2>
                  <div style={{ fontSize: 12, color: '#94a3b8' }}>
                    ค้นหาได้ครบทั้ง 1,020 ชิ้น • กด "🧭 GPS / ดูใน 3D" เพื่อเดินไปดูบนแท่น 2.5D คัทพื้นหลังได้เลย
                  </div>
                </div>
                <button id="btn-close-catalog" className="close-btn" onClick={() => setCatalogOpen(false)}>
                  ✕
                </button>
              </div>

              <div className="catalog-controls">
                <input
                  id="input-catalog-search"
                  className="search-input"
                  placeholder="ค้นหา เช่น Tinymight, Puffco, Dr.Dabber, บ้องแก้ว, Grinder..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCatalogLimit(48);
                  }}
                />
                <select
                  className="select-input"
                  value={catFilter}
                  onChange={(e) => {
                    setCatFilter(e.target.value);
                    setCatalogLimit(48);
                  }}
                >
                  <option value="ALL">ทุกหมวดหมู่</option>
                  {catalog?.categories.slice(0, 40).map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.name} ({c.count})
                    </option>
                  ))}
                </select>
                <button className={`hud-btn ${saleOnly ? 'primary' : ''}`} onClick={() => setSaleOnly((s) => !s)}>
                  🔥 ลดราคาเท่านั้น
                </button>
              </div>

              <div className="catalog-grid">
                {filteredCatalog.slice(0, catalogLimit).map((p) => (
                  <div key={p.id} className="cat-card">
                    <div>
                      <img
                        src={getProxiedImageUrl(p.thumbnail || p.image)}
                        alt={p.name}
                        loading="lazy"
                        onClick={() => {
                          setCatalogOpen(false);
                          setSelectedProduct(p);
                          setSelectedImgIdx(0);
                        }}
                      />
                      <div
                        style={{
                          fontSize: 12.5,
                          fontWeight: 600,
                          marginTop: 6,
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden'
                        }}
                      >
                        {p.name}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: 15.5, fontWeight: 900, color: p.onSale ? '#fb7185' : '#4ade80', marginBottom: 6 }}>
                        ฿{p.price.toLocaleString()} {p.onSale ? '🔥' : ''}
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          className="btn btn-outline"
                          style={{ flex: 1, padding: '6px 8px', fontSize: 11.5 }}
                          onClick={() => {
                            setCatalogOpen(false);
                            worldRef.current?.guideToProduct(p, true);
                            setPageTick((t) => t + 1);
                            showToast(`📍 วาร์ปไปที่ "${p.name.slice(0, 22)}" แล้ว!`);
                          }}
                        >
                          📍 ดูใน 3D
                        </button>
                        <button
                          className="btn btn-emerald"
                          style={{ flex: 1, padding: '6px 8px', fontSize: 11.5 }}
                          disabled={!p.inStock}
                          onClick={() => addToCart(p, 1)}
                        >
                          🛒 ใส่ถุง
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {filteredCatalog.length > catalogLimit && (
                <div style={{ textAlign: 'center', marginTop: 14 }}>
                  <button className="btn btn-outline" onClick={() => setCatalogLimit((l) => l + 48)}>
                    โหลดสินค้าเพิ่ม ({filteredCatalog.length - catalogLimit} ชิ้น)
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Shopping Cart / Cashier Counter Drawer */}
        {cartOpen && (
          <div className="cart-drawer-backdrop" onClick={() => setCartOpen(false)}>
            <div className="cart-drawer" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header" style={{ marginBottom: 4 }}>
                <div>
                  <h2 style={{ fontSize: 18 }}>
                    {fromCounterCheckout ? '🧾 เคาน์เตอร์คิดตัง (น้องมิ้นต์)' : '🛒 ถุงช้อปปิ้งของคุณ'} ({totalItems} ชิ้น)
                  </h2>
                  {fromCounterCheckout && (
                    <div style={{ fontSize: 11.5, color: '#34d399' }}>*ติ๊ด!* สแกนสินค้าในถุงเรียบร้อย พร้อมชำระเงินครับ</div>
                  )}
                </div>
                <button id="btn-close-cart" className="close-btn" onClick={() => setCartOpen(false)}>
                  ✕
                </button>
              </div>

              {checkoutDone ? (
                <div
                  style={{
                    background: 'rgba(16, 185, 129, 0.14)',
                    border: '1px solid #34d399',
                    borderRadius: 16,
                    padding: 18,
                    textAlign: 'center'
                  }}
                >
                  <div style={{ fontSize: 42 }}>🧾✅</div>
                  <h3 style={{ marginTop: 6 }}>ออกใบเสร็จเรียบร้อย!</h3>
                  <p style={{ fontSize: 13, color: '#cbd5e1', marginTop: 6 }}>{checkoutDone}</p>
                  <button
                    className="btn btn-emerald"
                    style={{ width: '100%', marginTop: 14 }}
                    onClick={() => {
                      setCheckoutDone(null);
                      setCartOpen(false);
                    }}
                  >
                    กลับไปเดินช้อปต่อในร้าน 3D
                  </button>
                </div>
              ) : cart.length === 0 ? (
                <div style={{ color: '#94a3b8', textAlign: 'center', marginTop: 40 }}>
                  ถุงช้อปปิ้งยังว่างอยู่<br />
                  เดินไปคลิกสินค้า 2.5D บนแท่น หรือไปถามพี่บอสที่โซฟาห้องรับรองได้เลย!
                </div>
              ) : (
                <>
                  <div className="cart-list">
                    {cart.map((item) => (
                      <div key={item.product.id} className="cart-item">
                        <img src={getProxiedImageUrl(item.product.thumbnail || item.product.image)} alt={item.product.name} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 12.5, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {item.product.name}
                          </div>
                          <div style={{ fontSize: 13.5, color: '#4ade80', fontWeight: 700 }}>
                            ฿{(item.product.price * item.qty).toLocaleString()}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
                            <button className="shelf-btn" onClick={() => updateQty(item.product.id, -1)}>-</button>
                            <span style={{ fontSize: 13, fontWeight: 700 }}>{item.qty}</span>
                            <button className="shelf-btn" onClick={() => updateQty(item.product.id, 1)}>+</button>
                            <a
                              href={item.product.addToCartUrl}
                              target="_blank"
                              rel="noreferrer"
                              style={{ marginLeft: 'auto', fontSize: 11.5, color: '#fbbf24', textDecoration: 'none' }}
                            >
                              ซื้อบนเว็บ ↗
                            </a>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {discountCoupon && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, color: '#fde68a' }}>
                        <span>🎁 คูปองมินิเกม ({discountCoupon.code} -{discountCoupon.percent}%)</span>
                        <span>-฿{discountAmount.toLocaleString()}</span>
                      </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 17, fontWeight: 900 }}>
                      <span>ยอดชำระทั้งหมด</span>
                      <span style={{ color: '#4ade80' }}>฿{finalTotal.toLocaleString()}</span>
                    </div>

                    <button
                      id="btn-prototype-checkout"
                      className="btn btn-emerald"
                      onClick={() => {
                        storeAudio.playCheckoutScan();
                        const orderId = `KD420-${Math.floor(100000 + Math.random() * 899999)}`;
                        setCheckoutDone(
                          `ใบเสร็จเลขที่ ${orderId} • ยอดชำระสุทธิ ฿${finalTotal.toLocaleString()} (${totalItems} ชิ้น) — ขอบคุณที่แวะมาช้อปที่ KONDEE420 3D!`
                        );
                        setCart([]);
                      }}
                    >
                      🧾 ชำระเงินที่เคาน์เตอร์ (฿{finalTotal.toLocaleString()})
                    </button>

                    <a className="btn btn-gold" href={cart[0].product.addToCartUrl} target="_blank" rel="noreferrer">
                      🌐 เปิดหน้าสั่งซื้อจริงบน kondee420.com
                    </a>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
        {miniGameOpen && (
          <LoungeMiniGame
            onClose={() => setMiniGameOpen(false)}
            onUnlockDiscount={(percent, code) => {
              setDiscountCoupon({ percent, code });
              showToast(`🎁 ปลดล็อกคูปองส่วนลด ${percent}% (${code}) ใช้ลดในตะกร้าได้ทันที!`);
            }}
          />
        )}
      </div>
    </>
  );
}
