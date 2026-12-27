import * as THREE from 'three';
import {
  FACILITIES,
  getProxiedImageUrl,
  getZoneProducts,
  STORE_ZONES,
  type LandmarkId,
  type Product,
  type StoreZoneConfig,
  type ZoneId
} from '../data/zones.ts';
import { Avatar3D, type AvatarAppearance } from './avatar.ts';
import { loadCutoutTexture } from './cutoutTexture.ts';

interface PedestalSlot {
  zoneId: ZoneId;
  slotIndex: number;
  group: THREE.Group;
  standeeMesh: THREE.Mesh;
  backStandeeMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  labelSprite: THREE.Sprite;
  hitMesh: THREE.Mesh;
  product: Product | null;
  baseY: number;
  worldPos: THREE.Vector3;
}

interface SofaSeat {
  pos: THREE.Vector3;
  yaw: number;
}

export interface RemoteShopperData {
  id: string;
  name: string;
  color: string;
  hat: number;
  x: number;
  z: number;
  yaw: number;
  sitting: boolean;
  hasBag: boolean;
}

export type NearbyInteraction =
  | { kind: 'product'; product: Product }
  | { kind: 'sofa'; seatIndex: number }
  | { kind: 'minigame' }
  | { kind: 'checkout' }
  | { kind: 'consultant' }
  | null;

export interface WorldCallbacks {
  onSelectProduct: (product: Product) => void;
  onOpenCheckout: () => void;
  onOpenConsultant: () => void;
  onOpenMiniGame: () => void;
  onZoneChange: (zoneId: ZoneId) => void;
  onNearbyInteraction: (interaction: NearbyInteraction) => void;
  onSittingChange: (sitting: boolean) => void;
  onPoseUpdate: (x: number, z: number, yaw: number, sitting: boolean, fps: number) => void;
}

const SLOTS_PER_ZONE = 6;

function makeWoodFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Warm luxury oak / walnut herringbone-inspired plank floor
  ctx.fillStyle = '#3c2a1e';
  ctx.fillRect(0, 0, 512, 512);

  const plankH = 64;
  for (let row = 0; row < 8; row++) {
    const y = row * plankH;
    const offset = (row % 2) * 128;
    for (let col = -1; col < 3; col++) {
      const x = col * 256 + offset;
      const shade = ((row * 3 + col * 5) % 4) * 6;
      ctx.fillStyle = `rgb(${78 + shade}, ${56 + shade * 0.7}, ${40 + shade * 0.5})`;
      ctx.fillRect(x + 2, y + 2, 252, plankH - 4);

      // Subtle wood grain lines
      ctx.strokeStyle = 'rgba(30, 18, 10, 0.22)';
      ctx.lineWidth = 1.5;
      for (let g = 10; g < plankH - 6; g += 14) {
        ctx.beginPath();
        ctx.moveTo(x + 4, y + g);
        ctx.lineTo(x + 250, y + g + ((row % 2) * 2 - 1));
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 8);
  return tex;
}

function makeBoutiqueSignTexture(
  title: string,
  subtitle: string,
  accent: string,
  width = 768,
  height = 190
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Brushed dark bronze-emerald plaque with warm gold border
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#10211b');
  grad.addColorStop(1, '#1a2420');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(8, 8, width - 16, height - 16, 20);
  ctx.fill();

  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.fillStyle = '#fef3c7';
  ctx.font = '900 40px "Orbitron", "Kanit", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, width / 2, height * 0.37);

  ctx.fillStyle = '#d1fae5';
  ctx.font = '600 30px "Kanit", sans-serif';
  ctx.fillText(subtitle, width / 2, height * 0.72);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePriceTagTexture(product: Product | null, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 136;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = 'rgba(20, 29, 25, 0.92)';
  ctx.beginPath();
  ctx.roundRect(6, 6, 468, 124, 18);
  ctx.fill();

  ctx.strokeStyle = product?.onSale ? '#fb7185' : accent;
  ctx.lineWidth = 4;
  ctx.stroke();

  if (!product) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 26px "Kanit", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ว่าง', 240, 68);
  } else {
    const shortName = product.name.length > 24 ? `${product.name.slice(0, 23)}…` : product.name;
    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 26px "Kanit", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(shortName, 240, 44);

    const priceText = product.onSale
      ? `🔥 ฿${product.price.toLocaleString()} SALE`
      : `฿${product.price.toLocaleString()}`;
    ctx.fillStyle = product.onSale ? '#fb7185' : '#6ee7b7';
    ctx.font = '900 34px "Kanit", sans-serif';
    ctx.fillText(priceText, 240, 96);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ShoppingWorld3D {
  private canvas: HTMLCanvasElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private callbacks: WorldCallbacks;

  private allProducts: Product[] = [];
  private zoneProducts = new Map<ZoneId, Product[]>();
  private zonePages = new Map<ZoneId, number>();
  private pedestals: PedestalSlot[] = [];
  private hitMeshes: THREE.Object3D[] = [];
  private centerLeaf!: THREE.Group;
  private miniGameGlowRing!: THREE.Mesh;

  // Player Third-Person Avatar + Smooth Inertia Controller
  private playerAvatar: Avatar3D;
  private playerPos = new THREE.Vector3(0, 0, 7.8);
  private vel = new THREE.Vector3(0, 0, 0);
  private playerYaw = Math.PI; // facing into the store (-Z)
  private prevPlayerYaw = Math.PI;
  private camYaw = 0; // camera behind player (+Z looking toward -Z)
  private camPitch = 0.24;
  private camDist = 4.6;
  private targetCamDist = 4.6;
  private targetFov = 58;
  private pinchDist = 0;
  private thirdPerson = true;
  private jumpVel = 0;
  private playerY = 0;
  private sitting = false;
  private targetTeleportPos: THREE.Vector3 | null = null;

  // Facilities & NPCs
  private sofaSeats: SofaSeat[] = [];
  private miniGamePos = new THREE.Vector3(-9.5, 0, 7.5);
  private checkoutPos = new THREE.Vector3(9.8, 0, 7.5);
  private consultantPos = new THREE.Vector3(-6.2, 0, 5.4);
  private cashierNpc!: Avatar3D;
  private consultantNpc!: Avatar3D;
  private ambientNpcs: Array<{ avatar: Avatar3D; pos: THREE.Vector3; target: THREE.Vector3; waitUntil: number }> = [];
  private remoteShoppers = new Map<
    string,
    { avatar: Avatar3D; targetPos: THREE.Vector3; targetYaw: number; sitting: boolean }
  >();

  // Floor GPS Guide
  private gpsTarget: THREE.Vector3 | null = null;
  private gpsLine!: THREE.Line;
  private gpsBeacon!: THREE.Mesh;

  // Keyboard uses e.code (works on Thai AND English keyboards!)
  private codes = new Set<string>();
  private joystick = { x: 0, y: 0 };
  private isDragging = false;
  private dragMoved = false;
  private lastPointer = { x: 0, y: 0 };

  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private hoveredSlot: PedestalSlot | null = null;
  private activeZone: ZoneId = 'atrium';
  private lastInteractionKey = '';
  private currentInteraction: NearbyInteraction = null;

  private clock = new THREE.Clock();
  private animId = 0;
  private fps = 60;
  private frames = 0;
  private fpsTimer = 0;
  private poseTimer = 0;

  constructor(canvas: HTMLCanvasElement, initialAppearance: AvatarAppearance, callbacks: WorldCallbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    // Warm cream-emerald twilight backdrop (not black void!)
    this.scene.background = new THREE.Color(0x182320);
    this.scene.fog = new THREE.FogExp2(0x182320, 0.014);

    this.camera = new THREE.PerspectiveCamera(
      58,
      window.innerWidth / window.innerHeight,
      0.1,
      90
    );

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.28;

    this.playerAvatar = new Avatar3D(initialAppearance);
    this.playerAvatar.root.position.copy(this.playerPos);
    this.playerAvatar.root.rotation.y = this.playerYaw;
    this.scene.add(this.playerAvatar.root);

    this.buildLuxuryBotanicalBoutique();
    this.buildLoungeWithMiniGameTable();
    this.buildDesignerCheckoutCounter();
    this.buildAmbientNpcs();
    this.buildGpsGuide();
    this.bindInputs();
    this.startLoop();
  }

  public setPlayerAppearance(appearance: AvatarAppearance) {
    this.playerAvatar.setAppearance(appearance);
  }

  public setPlayerHasBag(hasBag: boolean) {
    this.playerAvatar.setHasBag(hasBag);
  }

  public showMyChatBubble(text: string) {
    this.playerAvatar.showChatBubble(text);
  }

  public toggleCameraMode(): boolean {
    this.thirdPerson = !this.thirdPerson;
    this.playerAvatar.root.visible = this.thirdPerson;
    return this.thirdPerson;
  }

  public zoomBy(delta: number) {
    if (this.thirdPerson) {
      this.targetCamDist = THREE.MathUtils.clamp(this.targetCamDist + delta, 1.35, 9.5);
    } else {
      this.targetFov = THREE.MathUtils.clamp(this.targetFov + delta * 6, 30, 78);
    }
  }

  public setCatalog(products: Product[]) {
    this.allProducts = products;
    for (const z of STORE_ZONES) {
      const list = getZoneProducts(z.id, products);
      this.zoneProducts.set(z.id, list.length > 0 ? list : products.slice(0, 18));
      this.zonePages.set(z.id, 0);
      this.populateZonePedestals(z.id);
    }
  }

  public getZonePageInfo(zoneId: ZoneId): { page: number; totalPages: number; totalItems: number } {
    const list = this.zoneProducts.get(zoneId) || [];
    const totalPages = Math.max(1, Math.ceil(list.length / SLOTS_PER_ZONE));
    const page = this.zonePages.get(zoneId) || 0;
    return { page, totalPages, totalItems: list.length };
  }

  public setZonePage(zoneId: ZoneId, delta: number) {
    const info = this.getZonePageInfo(zoneId);
    const nextPage = (info.page + delta + info.totalPages) % info.totalPages;
    this.zonePages.set(zoneId, nextPage);
    this.populateZonePedestals(zoneId);
  }

  public teleportTo(id: LandmarkId) {
    this.standUpIfSitting();
    const fac = FACILITIES.find((f) => f.id === id);
    if (fac) {
      this.targetTeleportPos = new THREE.Vector3(fac.spawn.x, 0, fac.spawn.z);
      this.camYaw = fac.spawn.yaw;
      this.playerYaw = fac.spawn.yaw + Math.PI;
      return;
    }
    const zone = STORE_ZONES.find((z) => z.id === id);
    if (!zone) return;
    this.targetTeleportPos = new THREE.Vector3(zone.spawn.x, 0, zone.spawn.z);
    this.camYaw = zone.spawn.yaw;
    this.playerYaw = zone.spawn.yaw + Math.PI;
    if (this.activeZone !== zone.id) {
      this.activeZone = zone.id;
      this.callbacks.onZoneChange(zone.id);
    }
  }

  public guideToProduct(product: Product, shouldTeleport = false) {
    this.standUpIfSitting();
    let targetZone: ZoneId = 'atrium';
    for (const z of STORE_ZONES) {
      if (z.id !== 'atrium' && z.match(product)) {
        targetZone = z.id;
        break;
      }
    }
    const list = this.zoneProducts.get(targetZone) || [];
    const idx = list.findIndex((p) => p.id === product.id);
    let slotIdx = 0;
    if (idx >= 0) {
      const page = Math.floor(idx / SLOTS_PER_ZONE);
      slotIdx = idx % SLOTS_PER_ZONE;
      this.zonePages.set(targetZone, page);
      this.populateZonePedestals(targetZone);
    } else {
      const slot = this.pedestals.find((s) => s.zoneId === targetZone && s.slotIndex === 0);
      if (slot) this.assignProductToSlot(slot, product);
    }

    const slot = this.pedestals.find((s) => s.zoneId === targetZone && s.slotIndex === slotIdx);
    if (slot) {
      this.gpsTarget = new THREE.Vector3(slot.worldPos.x, 0.08, slot.worldPos.z);
    }
    if (shouldTeleport) {
      this.teleportTo(targetZone);
    }
  }

  public clearGps() {
    this.gpsTarget = null;
    this.gpsLine.visible = false;
    this.gpsBeacon.visible = false;
  }

  public sitOnNearestSofa() {
    if (this.sitting) {
      this.standUpIfSitting();
      return;
    }
    let bestSeat: SofaSeat | null = null;
    let bestDist = 6.0;
    for (const s of this.sofaSeats) {
      const d = Math.hypot(this.playerPos.x - s.pos.x, this.playerPos.z - s.pos.z);
      if (d < bestDist) {
        bestDist = d;
        bestSeat = s;
      }
    }
    if (!bestSeat) bestSeat = this.sofaSeats[0];
    if (bestSeat) {
      this.targetTeleportPos = null;
      this.vel.set(0, 0, 0);
      this.playerPos.set(bestSeat.pos.x, 0, bestSeat.pos.z);
      this.playerYaw = bestSeat.yaw;
      this.camYaw = bestSeat.yaw + Math.PI;
      this.sitting = true;
      this.callbacks.onSittingChange(true);
    }
  }

  public standUpIfSitting() {
    if (!this.sitting) return;
    this.sitting = false;
    this.playerPos.x += Math.sin(this.playerYaw) * 0.8;
    this.playerPos.z += Math.cos(this.playerYaw) * 0.8;
    this.callbacks.onSittingChange(false);
  }

  public triggerCurrentInteraction() {
    const inter = this.currentInteraction;
    if (!inter) return;
    if (inter.kind === 'product') this.callbacks.onSelectProduct(inter.product);
    else if (inter.kind === 'sofa') this.sitOnNearestSofa();
    else if (inter.kind === 'minigame') this.callbacks.onOpenMiniGame();
    else if (inter.kind === 'checkout') this.callbacks.onOpenCheckout();
    else if (inter.kind === 'consultant') this.callbacks.onOpenConsultant();
  }

  public setJoystick(x: number, y: number) {
    this.joystick.x = x;
    this.joystick.y = y;
  }

  public syncRemoteShopper(data: RemoteShopperData) {
    let entry = this.remoteShoppers.get(data.id);
    if (!entry) {
      const avatar = new Avatar3D({ name: data.name, color: data.color, hat: data.hat });
      avatar.root.position.set(data.x, 0, data.z);
      this.scene.add(avatar.root);
      entry = {
        avatar,
        targetPos: new THREE.Vector3(data.x, 0, data.z),
        targetYaw: data.yaw,
        sitting: data.sitting
      };
      this.remoteShoppers.set(data.id, entry);
    } else {
      entry.avatar.setAppearance({ name: data.name, color: data.color, hat: data.hat });
      entry.targetPos.set(data.x, 0, data.z);
      entry.targetYaw = data.yaw;
      entry.sitting = data.sitting;
    }
    entry.avatar.setHasBag(data.hasBag);
  }

  public removeRemoteShopper(id: string) {
    const entry = this.remoteShoppers.get(id);
    if (!entry) return;
    this.scene.remove(entry.avatar.root);
    this.remoteShoppers.delete(id);
  }

  public showRemoteChatBubble(senderId: string, text: string) {
    const entry = this.remoteShoppers.get(senderId);
    if (entry) entry.avatar.showChatBubble(text);
  }

  private buildLuxuryBotanicalBoutique() {
    // Bright, inviting Warm Botanical Boutique Lighting (like a real Bangkok/LA designer dispensary!)
    const hemi = new THREE.HemisphereLight(0xfffbeb, 0x26332c, 1.55);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff3d6, 1.15);
    sun.position.set(8, 18, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    this.scene.add(sun);

    // Warm recessed boutique ceiling spotlights
    [
      [0, 6.2, 0],
      [-10, 5.8, -5],
      [10, 5.8, -5],
      [-9, 5.2, 7.5],
      [9.5, 5.2, 7.5]
    ].forEach(([lx, ly, lz]) => {
      const pt = new THREE.PointLight(0xffedd5, 16, 22);
      pt.position.set(lx, ly, lz);
      this.scene.add(pt);
    });

    // Warm Luxury Oak Plank Floor (32m x 26m)
    const floorTex = makeWoodFloorTexture();
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 28),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.42, metalness: 0.08 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Center Cream-Terrazzo Feature Runner Rug leading from Entrance to Back Wall
    const terrazzoMat = new THREE.MeshStandardMaterial({ color: 0xe7e0d3, roughness: 0.35, metalness: 0.05 });
    const centerRun = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.025, 22), terrazzoMat);
    centerRun.position.set(0, 0.012, 0);
    centerRun.receiveShadow = true;
    this.scene.add(centerRun);

    // Architectural Boutique Walls (Warm Cream Plaster + Deep Emerald Accent + Wood Slats!)
    const creamWallMat = new THREE.MeshStandardMaterial({ color: 0x24332d, roughness: 0.78 });
    const upperWallMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.85 });
    const walnutMat = new THREE.MeshStandardMaterial({ color: 0x4a3020, roughness: 0.55 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.82, roughness: 0.24 });

    // Back Wall (z = -12.8), Front Wall (z = 12.8), Left Wall (x = -16), Right Wall (x = 16)
    const walls = [
      { pos: [0, 3.6, -12.8], rotY: 0, w: 32.2 },
      { pos: [0, 3.6, 12.8], rotY: Math.PI, w: 32.2 },
      { pos: [-16, 3.6, 0], rotY: Math.PI / 2, w: 25.8 },
      { pos: [16, 3.6, 0], rotY: -Math.PI / 2, w: 25.8 }
    ];
    walls.forEach((ws) => {
      // Lower sage-emerald architectural wainscot
      const low = new THREE.Mesh(new THREE.PlaneGeometry(ws.w, 3.2), creamWallMat);
      low.position.set(ws.pos[0], 1.6, ws.pos[2]);
      low.rotation.y = ws.rotY;
      this.scene.add(low);

      // Upper warm limestone wall
      const high = new THREE.Mesh(new THREE.PlaneGeometry(ws.w, 4.0), upperWallMat);
      high.position.set(ws.pos[0], 5.2, ws.pos[2]);
      high.rotation.y = ws.rotY;
      this.scene.add(high);

      // Brass trim divider molding
      const trim = new THREE.Mesh(new THREE.BoxGeometry(ws.w, 0.09, 0.14), brassMat);
      trim.position.set(ws.pos[0], 3.2, ws.pos[2]);
      trim.rotation.y = ws.rotY;
      this.scene.add(trim);
    });

    // Vertical Walnut Wood Slats on Back Feature Wall for real architectural depth
    for (let sx = -14.5; sx <= 14.5; sx += 0.9) {
      if (Math.abs(sx) < 2.2) continue;
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.14, 7.0, 0.16), walnutMat);
      slat.position.set(sx, 3.5, -12.68);
      this.scene.add(slat);
    }

    // Iconic Back Wall Brand Logo Plaque: KONDEE420 FLAGSHIP
    const brandPlaque = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 1.5),
      new THREE.MeshBasicMaterial({
        map: makeBoutiqueSignTexture('KONDEE420', '🌿 BANGKOK 3D FLAGSHIP DISPENSARY', '#10b981'),
        transparent: true
      })
    );
    brandPlaque.position.set(0, 5.2, -12.55);
    this.scene.add(brandPlaque);

    // Architectural Ceiling with Wood Beams & Hanging Brass Pendant Lamps
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 28),
      new THREE.MeshStandardMaterial({ color: 0x1c2622, roughness: 0.9 })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 7.2;
    this.scene.add(ceiling);

    for (let z = -9; z <= 9; z += 6) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(32.5, 0.32, 0.42), walnutMat);
      beam.position.set(0, 7.0, z);
      this.scene.add(beam);

      // Designer Brass Globe Pendants hanging along beams
      [-8, 0, 8].forEach((px) => {
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.3, 6), brassMat);
        cord.position.set(px, 6.25, z);
        const globe = new THREE.Mesh(
          new THREE.SphereGeometry(0.22, 14, 14),
          new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
        );
        globe.position.set(px, 5.55, z);
        this.scene.add(cord, globe);
      });
    }

    // Lush Tropical Indoor Botanical Planters (Monstera / Palm corners)
    const plantSpots = [
      [-14.6, -11.4],
      [14.6, -11.4],
      [-14.6, 11.2],
      [14.6, 11.2],
      [-4.2, 11.4],
      [4.2, 11.4]
    ];
    plantSpots.forEach(([px, pz]) => {
      const plant = new THREE.Group();
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.36, 0.72, 14),
        new THREE.MeshStandardMaterial({ color: 0xe7e0d3, roughness: 0.5 })
      );
      pot.position.y = 0.36;
      const soil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 0.06, 12),
        new THREE.MeshStandardMaterial({ color: 0x3f2e21 })
      );
      soil.position.y = 0.7;
      const foliageMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65 });
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.15, 5), foliageMat);
        leaf.position.set(Math.cos(ang) * 0.25, 1.25 + (i % 2) * 0.3, Math.sin(ang) * 0.25);
        leaf.rotation.z = Math.cos(ang) * 0.45;
        leaf.rotation.x = Math.sin(ang) * 0.45;
        plant.add(leaf);
      }
      plant.add(pot, soil);
      plant.position.set(px, 0, pz);
      this.scene.add(plant);
    });

    // Center Botanical Showcase Island Sculpture
    const islandPlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.32, 0.62, 24),
      new THREE.MeshStandardMaterial({ color: 0xe7e0d3, roughness: 0.32 })
    );
    islandPlinth.position.set(0, 0.31, 0.5);
    islandPlinth.receiveShadow = true;
    this.scene.add(islandPlinth);

    const islandRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.22, 0.045, 8, 32),
      brassMat
    );
    islandRing.rotation.x = Math.PI / 2;
    islandRing.position.set(0, 0.64, 0.5);
    this.scene.add(islandRing);

    this.centerLeaf = new THREE.Group();
    this.centerLeaf.position.set(0, 1.85, 0.5);
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.65,
      metalness: 0.55,
      roughness: 0.15
    });
    const c1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), crystalMat);
    c1.scale.set(0.75, 1.35, 0.75);
    const c2 = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.03, 8, 24), brassMat);
    c2.rotation.x = Math.PI / 3;
    this.centerLeaf.add(c1, c2);
    this.scene.add(this.centerLeaf);

    // Build all 6 neatly-arranged boutique product zones
    for (const zone of STORE_ZONES) {
      this.buildZone(zone);
    }
  }

  private buildZone(zone: StoreZoneConfig) {
    const group = new THREE.Group();
    group.position.set(zone.center.x, 0, zone.center.z);
    this.scene.add(group);

    const walnutMat = new THREE.MeshStandardMaterial({ color: 0x452b1c, roughness: 0.5 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.75, roughness: 0.25 });

    // Sleek boutique wall showcase cabinet + zone signage depending on layout
    if (zone.layout === 'wall-north') {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.88, 1.35), walnutMat);
      bench.position.set(0, 0.44, -1.2);
      bench.castShadow = true;
      bench.receiveShadow = true;
      const topStrip = new THREE.Mesh(new THREE.BoxGeometry(9.7, 0.05, 1.42), brassMat);
      topStrip.position.set(0, 0.9, -1.2);
      group.add(bench, topStrip);

      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(4.4, 1.08),
        new THREE.MeshBasicMaterial({
          map: makeBoutiqueSignTexture(zone.nameEn, `${zone.icon} ${zone.nameTh}`, zone.accentHex),
          transparent: true
        })
      );
      sign.position.set(0, 3.6, -2.1);
      group.add(sign);

      for (let i = 0; i < SLOTS_PER_ZONE; i++) {
        const lx = -3.75 + i * 1.5;
        const slot = this.createPedestal(zone, i, lx, -1.1, false);
        group.add(slot.group);
        this.pedestals.push(slot);
        this.hitMeshes.push(slot.hitMesh);
      }
    } else if (zone.layout === 'wall-west' || zone.layout === 'wall-east') {
      const dir = zone.layout === 'wall-west' ? 1 : -1;
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.88, 6.2), walnutMat);
      bench.position.set(-dir * 1.35, 0.44, 0);
      bench.castShadow = true;
      bench.receiveShadow = true;
      const topStrip = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.05, 6.3), brassMat);
      topStrip.position.set(-dir * 1.35, 0.9, 0);
      group.add(bench, topStrip);

      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(4.2, 1.04),
        new THREE.MeshBasicMaterial({
          map: makeBoutiqueSignTexture(zone.nameEn, `${zone.icon} ${zone.nameTh}`, zone.accentHex),
          transparent: true
        })
      );
      sign.position.set(-dir * 2.2, 3.55, 0);
      sign.rotation.y = dir * (Math.PI / 2);
      group.add(sign);

      for (let i = 0; i < SLOTS_PER_ZONE; i++) {
        const lz = -2.5 + i * 1.0;
        const slot = this.createPedestal(zone, i, -dir * 1.3, lz, false);
        group.add(slot.group);
        this.pedestals.push(slot);
        this.hitMeshes.push(slot.hitMesh);
      }
    } else {
      // Grand Center Island — 6 luxury circular pedestals around center crystal
      const rad = 3.6;
      for (let i = 0; i < SLOTS_PER_ZONE; i++) {
        const ang = (i / SLOTS_PER_ZONE) * Math.PI * 2 + Math.PI / 6;
        const lx = Math.cos(ang) * rad;
        const lz = Math.sin(ang) * rad;
        const slot = this.createPedestal(zone, i, lx, lz, true);
        group.add(slot.group);
        this.pedestals.push(slot);
        this.hitMeshes.push(slot.hitMesh);
      }
    }
  }

  private createPedestal(
    zone: StoreZoneConfig,
    slotIndex: number,
    lx: number,
    lz: number,
    standaloneBase: boolean
  ): PedestalSlot {
    const pGroup = new THREE.Group();
    pGroup.position.set(lx, 0, lz);

    if (standaloneBase) {
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.56, 0.92, 18),
        new THREE.MeshStandardMaterial({ color: 0x24332d, roughness: 0.35, metalness: 0.2 })
      );
      base.position.y = 0.46;
      base.castShadow = true;
      base.receiveShadow = true;
      pGroup.add(base);
    }

    // Illuminated Glass Display Disc + Accent Ring
    const glassPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.44, 0.44, 0.04, 18),
      new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.28, roughness: 0.08 })
    );
    glassPlate.position.y = 0.94;
    pGroup.add(glassPlate);

    const ringMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.44, 0.025, 8, 24),
      new THREE.MeshBasicMaterial({ color: zone.accentNum })
    );
    ringMesh.rotation.x = Math.PI / 2;
    ringMesh.position.y = 0.96;
    pGroup.add(ringMesh);

    // Contact shadow disc
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.32, 14),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28 })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.97;
    pGroup.add(shadowDisc);

    // 2.5D Auto-Cutout Transparent Product Standee (front + depth silhouette layer)
    const standeeMat = new THREE.MeshBasicMaterial({
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide
    });
    const standeeMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 1.12), standeeMat);
    standeeMesh.position.y = 1.62;
    pGroup.add(standeeMesh);

    const backStandeeMat = new THREE.MeshBasicMaterial({
      color: 0x64748b,
      transparent: true,
      opacity: 0.4,
      alphaTest: 0.12,
      side: THREE.DoubleSide
    });
    const backStandeeMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 1.12), backStandeeMat);
    backStandeeMesh.position.set(0, 0, -0.048);
    standeeMesh.add(backStandeeMesh);

    // Click target
    const hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 2.0, 1.15),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.y = 1.35;
    pGroup.add(hitMesh);

    // Crisp compact price tag
    const labelSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makePriceTagTexture(null, zone.accentHex),
        transparent: true
      })
    );
    labelSprite.scale.set(1.38, 0.4, 1);
    labelSprite.position.y = 2.42;
    pGroup.add(labelSprite);

    const worldPos = new THREE.Vector3(zone.center.x + lx, 1.5, zone.center.z + lz);
    const slot: PedestalSlot = {
      zoneId: zone.id,
      slotIndex,
      group: pGroup,
      standeeMesh,
      backStandeeMesh,
      ringMesh,
      labelSprite,
      hitMesh,
      product: null,
      baseY: 1.62,
      worldPos
    };
    hitMesh.userData.slot = slot;
    return slot;
  }

  private buildLoungeWithMiniGameTable() {
    // Cozy Luxury Green Lounge at (-9.5, 7.5)
    const cx = -9.5;
    const cz = 7.5;
    const group = new THREE.Group();
    group.position.set(cx, 0, cz);
    this.scene.add(group);

    // Cream woven lounge rug
    const rug = new THREE.Mesh(
      new THREE.BoxGeometry(7.6, 0.03, 6.4),
      new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.95 })
    );
    rug.position.y = 0.015;
    rug.receiveShadow = true;
    group.add(rug);

    // Designer Lounge Sign on wall
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.8, 1.18),
      new THREE.MeshBasicMaterial({
        map: makeBoutiqueSignTexture('CHILL & PLAY LOUNGE', '🛋️ นั่งโซฟา (F) • เล่นมินิเกมสายเขียว (G)', '#10b981'),
        transparent: true,
        side: THREE.DoubleSide
      })
    );
    sign.position.set(0, 3.6, 4.9);
    sign.rotation.y = Math.PI;
    group.add(sign);

    // Low Walnut Coffee Table + Interactive 3D Green Mini-Game Tray (Grinder + Glass Bong + Glowing Play Ring!)
    const walnut = new THREE.MeshStandardMaterial({ color: 0x452b1c, roughness: 0.45 });
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.12, 1.35), walnut);
    tableTop.position.y = 0.46;
    tableTop.castShadow = true;
    const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 1.15), walnut);
    leg1.position.set(-1.0, 0.22, 0);
    const leg2 = leg1.clone();
    leg2.position.x = 1.0;
    group.add(tableTop, leg1, leg2);

    // 3D Rolling Tray + Grinder + Mini Glass Bong on the Coffee Table!
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.04, 0.58),
      new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.3, metalness: 0.4 })
    );
    tray.position.set(-0.2, 0.54, 0);
    const grinder = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.1, 14),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.2 })
    );
    grinder.position.set(-0.42, 0.61, 0.05);
    const miniBongBase = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 12),
      new THREE.MeshPhysicalMaterial({ color: 0x34d399, transparent: true, opacity: 0.65, roughness: 0.1 })
    );
    miniBongBase.position.set(0.55, 0.64, 0);
    const miniBongNeck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.06, 0.38, 12),
      miniBongBase.material
    );
    miniBongNeck.position.set(0.55, 0.88, 0);
    group.add(tray, grinder, miniBongBase, miniBongNeck);

    // Pulsing Emerald Play Ring around the Mini-Game Table!
    this.miniGameGlowRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.75, 0.032, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0x34d399 })
    );
    this.miniGameGlowRing.rotation.x = Math.PI / 2;
    this.miniGameGlowRing.position.set(0, 0.54, 0);
    group.add(this.miniGameGlowRing);

    // Clickable hit target on the Mini-Game Coffee Table!
    const mgHit = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.2, 1.5),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    mgHit.position.set(cx, 0.75, cz);
    mgHit.userData.action = 'minigame';
    this.scene.add(mgHit);
    this.hitMeshes.push(mgHit);

    // Plush Emerald Velvet Sofas facing the coffee table!
    const velvetMat = new THREE.MeshStandardMaterial({ color: 0x0f5132, roughness: 0.78 });
    const velvetDark = new THREE.MeshStandardMaterial({ color: 0x0a3622, roughness: 0.82 });
    const pillowMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.8 });

    const buildSofa = (lx: number, lz: number, rotY: number, seatOffsets: number[]) => {
      const sGroup = new THREE.Group();
      sGroup.position.set(lx, 0, lz);
      sGroup.rotation.y = rotY;

      const seat = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.44, 1.0), velvetMat);
      seat.position.set(0, 0.24, 0);
      seat.castShadow = true;
      seat.receiveShadow = true;

      const back = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.88, 0.24), velvetDark);
      back.position.set(0, 0.66, -0.4);
      back.castShadow = true;

      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.64, 1.0), velvetDark);
      armL.position.set(-1.62, 0.38, 0);
      const armR = armL.clone();
      armR.position.x = 1.62;

      const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.16), pillowMat);
      pillow.position.set(-1.18, 0.56, -0.18);
      pillow.rotation.z = 0.2;

      sGroup.add(seat, back, armL, armR, pillow);
      group.add(sGroup);

      for (const sx of seatOffsets) {
        const localVec = new THREE.Vector3(sx, 0, 0.14).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
        this.sofaSeats.push({
          pos: new THREE.Vector3(cx + lx + localVec.x, 0, cz + lz + localVec.z),
          yaw: rotY
        });
      }
    };

    buildSofa(0, 1.95, Math.PI, [-0.95, 0, 0.95]);
    buildSofa(0, -1.95, 0, [-0.95, 0, 0.95]);

    // NPC Gear Consultant standing near the Lounge
    this.consultantNpc = new Avatar3D({
      name: 'พี่บอส (ผู้เชี่ยวชาญ)',
      color: '#d97706',
      hat: 1,
      roleTag: '🤖'
    });
    this.consultantNpc.root.position.copy(this.consultantPos);
    this.consultantNpc.root.rotation.y = 0.8;
    this.scene.add(this.consultantNpc.root);

    const npcHit = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 2.2, 1.1),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    npcHit.position.set(this.consultantPos.x, 1.1, this.consultantPos.z);
    npcHit.userData.action = 'consultant';
    this.scene.add(npcHit);
    this.hitMeshes.push(npcHit);
  }

  private buildDesignerCheckoutCounter() {
    // Sleek Cream Marble & Brass Checkout Counter at (9.8, 7.5)
    const cx = this.checkoutPos.x;
    const cz = this.checkoutPos.z;
    const group = new THREE.Group();
    group.position.set(cx, 0, cz);
    this.scene.add(group);

    const marble = new THREE.MeshStandardMaterial({ color: 0xe7e0d3, roughness: 0.25, metalness: 0.08 });
    const walnut = new THREE.MeshStandardMaterial({ color: 0x452b1c, roughness: 0.5 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.82, roughness: 0.2 });

    const desk = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.05, 1.05), marble);
    desk.position.set(0, 0.525, 0);
    desk.castShadow = true;
    desk.receiveShadow = true;

    const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.86, 0.06), walnut);
    frontPanel.position.set(0, 0.5, -0.53);

    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(4.55, 0.07, 1.2), brass);
    deskTop.position.set(0, 1.07, 0);
    group.add(desk, frontPanel, deskTop);

    // POS Terminal + Screen
    const posStand = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.38, 0.06), new THREE.MeshStandardMaterial({ color: 0x18181b }));
    posStand.position.set(-0.75, 1.38, 0);
    const posScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.3), new THREE.MeshBasicMaterial({ color: 0x10b981 }));
    posScreen.position.set(-0.75, 1.38, -0.035);
    posScreen.rotation.y = Math.PI;
    group.add(posStand, posScreen);

    // Overhead Checkout Sign
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 1.15),
      new THREE.MeshBasicMaterial({
        map: makeBoutiqueSignTexture('CHECKOUT COUNTER', '🧾 เคาน์เตอร์คิดตัง • กด E เพื่อชำระเงิน', '#10b981'),
        transparent: true,
        side: THREE.DoubleSide
      })
    );
    sign.position.set(0, 3.6, 1.0);
    sign.rotation.y = Math.PI;
    group.add(sign);

    // Cashier NPC
    this.cashierNpc = new Avatar3D({
      name: 'น้องมิ้นต์ (แคชเชียร์)',
      color: '#10b981',
      hat: 0,
      roleTag: '🧾'
    });
    this.cashierNpc.root.position.set(cx + 0.3, 0, cz + 1.1);
    this.cashierNpc.root.rotation.y = Math.PI;
    this.scene.add(this.cashierNpc.root);

    const counterHit = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 2.3, 2.2),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    counterHit.position.set(cx, 1.15, cz);
    counterHit.userData.action = 'checkout';
    this.scene.add(counterHit);
    this.hitMeshes.push(counterHit);
  }

  private buildAmbientNpcs() {
    const presets = [
      { name: 'ลูกค้าสายชิล', color: '#2563eb', hat: 3, start: new THREE.Vector3(-4.5, 0, -4.5) },
      { name: 'สายควันพรีเมียม', color: '#9333ea', hat: 2, start: new THREE.Vector3(5.5, 0, -4.2) }
    ];
    presets.forEach((p) => {
      const av = new Avatar3D({ name: p.name, color: p.color, hat: p.hat });
      av.setHasBag(true);
      av.root.position.copy(p.start);
      this.scene.add(av.root);
      this.ambientNpcs.push({
        avatar: av,
        pos: p.start.clone(),
        target: p.start.clone(),
        waitUntil: performance.now() + 1800
      });
    });
  }

  private buildGpsGuide() {
    const geom = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.08, 0),
      new THREE.Vector3(0, 0.08, -1)
    ]);
    this.gpsLine = new THREE.Line(geom, new THREE.LineBasicMaterial({ color: 0x34d399 }));
    this.gpsLine.visible = false;
    this.scene.add(this.gpsLine);

    this.gpsBeacon = new THREE.Mesh(
      new THREE.TorusGeometry(0.8, 0.055, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    this.gpsBeacon.rotation.x = Math.PI / 2;
    this.gpsBeacon.visible = false;
    this.scene.add(this.gpsBeacon);
  }

  private populateZonePedestals(zoneId: ZoneId) {
    const list = this.zoneProducts.get(zoneId) || [];
    const page = this.zonePages.get(zoneId) || 0;
    const start = page * SLOTS_PER_ZONE;
    const slots = this.pedestals.filter((s) => s.zoneId === zoneId);
    slots.forEach((slot, i) => {
      this.assignProductToSlot(slot, list[start + i] || null);
    });
  }

  private assignProductToSlot(slot: PedestalSlot, product: Product | null) {
    slot.product = product;
    const zone = STORE_ZONES.find((z) => z.id === slot.zoneId)!;

    const labelMat = slot.labelSprite.material as THREE.SpriteMaterial;
    labelMat.map?.dispose();
    labelMat.map = makePriceTagTexture(product, zone.accentHex);
    labelMat.needsUpdate = true;

    slot.group.visible = Boolean(product);
    if (!product) return;

    const imgUrl = getProxiedImageUrl(product.thumbnail || product.image);
    if (!imgUrl) return;

    loadCutoutTexture(imgUrl).then((tex) => {
      if (!tex || slot.product?.id !== product.id) return;
      const frontMat = slot.standeeMesh.material as THREE.MeshBasicMaterial;
      frontMat.map = tex;
      frontMat.needsUpdate = true;

      const backMat = slot.backStandeeMesh.material as THREE.MeshBasicMaterial;
      backMat.map = tex;
      backMat.needsUpdate = true;
    });
  }

  private bindInputs() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    this.canvas.addEventListener('touchstart', this.onTouchStart, { passive: false });
    this.canvas.addEventListener('touchmove', this.onTouchMove, { passive: false });
    this.canvas.addEventListener('touchend', this.onTouchEnd);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
  }

  private onContextMenu = (e: MouseEvent) => e.preventDefault();

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.zoomBy(e.deltaY * 0.0045);
  };

  private onTouchStart = (e: TouchEvent) => {
    if (e.touches.length === 2) {
      e.preventDefault();
      this.isDragging = false;
      this.pinchDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
    }
  };

  private onTouchMove = (e: TouchEvent) => {
    if (e.touches.length === 2) {
      e.preventDefault();
      this.isDragging = false;
      const newDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      if (this.pinchDist > 0) {
        const diff = this.pinchDist - newDist;
        this.zoomBy(diff * 0.022);
      }
      this.pinchDist = newDist;
    }
  };

  private onTouchEnd = (e: TouchEvent) => {
    if (e.touches.length < 2) {
      this.pinchDist = 0;
    }
  };

  private onResize = () => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  // Uses e.code so WASD/Space/E/F/G/V work reliably on BOTH Thai and English keyboards!
  private onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    this.codes.add(e.code);

    if (e.code === 'Space' && !this.sitting && this.playerY <= 0.01) {
      e.preventDefault();
      this.jumpVel = 5.8;
    } else if (e.code === 'KeyV') {
      this.toggleCameraMode();
    } else if (e.code === 'KeyF') {
      if (this.sitting || this.currentInteraction?.kind === 'sofa' || this.currentInteraction?.kind === 'minigame') {
        this.sitOnNearestSofa();
      }
    } else if (e.code === 'KeyG') {
      const distLounge = Math.hypot(this.playerPos.x - this.miniGamePos.x, this.playerPos.z - this.miniGamePos.z);
      if (this.sitting || distLounge < 6.0) {
        this.callbacks.onOpenMiniGame();
      }
    } else if (e.code === 'KeyE') {
      this.triggerCurrentInteraction();
    } else if (e.code === 'Equal' || e.code === 'NumpadAdd') {
      this.zoomBy(-0.8);
    } else if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
      this.zoomBy(0.8);
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.codes.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent) => {
    this.isDragging = true;
    this.dragMoved = false;
    this.lastPointer = { x: e.clientX, y: e.clientY };
  };

  private onPointerMove = (e: PointerEvent) => {
    this.pointerNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
    this.pointerNdc.y = -(e.clientY / window.innerHeight) * 2 + 1;

    if (this.isDragging) {
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      if (Math.hypot(dx, dy) > 4) this.dragMoved = true;
      this.camYaw -= dx * 0.0055;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0038, -0.15, 0.78);
      this.lastPointer = { x: e.clientX, y: e.clientY };
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    const wasClick = this.isDragging && !this.dragMoved;
    this.isDragging = false;

    if (wasClick && e.target === this.canvas) {
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
      if (hits.length > 0) {
        const obj = hits[0].object;
        if (obj.userData.action === 'checkout') {
          this.callbacks.onOpenCheckout();
          return;
        }
        if (obj.userData.action === 'consultant') {
          this.callbacks.onOpenConsultant();
          return;
        }
        if (obj.userData.action === 'minigame') {
          this.callbacks.onOpenMiniGame();
          return;
        }
        const slot = obj.userData.slot as PedestalSlot | undefined;
        if (slot?.product) {
          this.callbacks.onSelectProduct(slot.product);
        }
      }
    }
  };

  private startLoop() {
    const tick = () => {
      this.animId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, this.clock.getDelta());
      const t = this.clock.elapsedTime;

      this.frames++;
      this.fpsTimer += dt;
      if (this.fpsTimer >= 0.5) {
        this.fps = Math.round(this.frames / this.fpsTimer);
        this.frames = 0;
        this.fpsTimer = 0;
      }

      // Smooth Character Movement with Real Acceleration & Deceleration (WASD works on Thai & English!)
      this.prevPlayerYaw = this.playerYaw;
      if (this.targetTeleportPos) {
        this.playerPos.lerp(this.targetTeleportPos, Math.min(1, dt * 8));
        this.vel.set(0, 0, 0);
        if (this.playerPos.distanceTo(this.targetTeleportPos) < 0.08) {
          this.playerPos.copy(this.targetTeleportPos);
          this.targetTeleportPos = null;
        }
      } else {
        if (this.codes.has('KeyQ') || this.codes.has('ArrowLeft')) this.camYaw += 2.2 * dt;
        if (this.codes.has('ArrowRight')) this.camYaw -= 2.2 * dt;

        let forward = 0;
        let strafe = 0;
        if (this.codes.has('KeyW') || this.codes.has('ArrowUp')) forward += 1;
        if (this.codes.has('KeyS') || this.codes.has('ArrowDown')) forward -= 1;
        if (this.codes.has('KeyA')) strafe -= 1;
        if (this.codes.has('KeyD')) strafe += 1;
        forward -= this.joystick.y;
        strafe += this.joystick.x;

        const hasInput = Math.abs(forward) > 0.05 || Math.abs(strafe) > 0.05;
        const maxSpeed = this.codes.has('ShiftLeft') || this.codes.has('ShiftRight') ? 9.4 : 6.2;

        if (hasInput) {
          if (this.sitting) this.standUpIfSitting();
          const sinY = Math.sin(this.camYaw);
          const cosY = Math.cos(this.camYaw);
          const wishX = -sinY * forward + cosY * strafe;
          const wishZ = -cosY * forward - sinY * strafe;
          const len = Math.hypot(wishX, wishZ) || 1;
          const targetVx = (wishX / len) * maxSpeed;
          const targetVz = (wishZ / len) * maxSpeed;

          this.vel.x = THREE.MathUtils.lerp(this.vel.x, targetVx, Math.min(1, dt * 11));
          this.vel.z = THREE.MathUtils.lerp(this.vel.z, targetVz, Math.min(1, dt * 11));

          const targetYaw = Math.atan2(wishX, wishZ);
          let diff = targetYaw - this.playerYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.playerYaw += diff * Math.min(1, dt * 14);
        } else {
          // Smooth braking friction
          this.vel.x = THREE.MathUtils.lerp(this.vel.x, 0, Math.min(1, dt * 12));
          this.vel.z = THREE.MathUtils.lerp(this.vel.z, 0, Math.min(1, dt * 12));
        }

        this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x + this.vel.x * dt, -14.8, 14.8);
        this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z + this.vel.z * dt, -11.4, 11.4);
      }

      // Jump gravity
      if (this.playerY > 0 || this.jumpVel > 0) {
        this.playerY += this.jumpVel * dt;
        this.jumpVel -= 17 * dt;
        if (this.playerY <= 0) {
          this.playerY = 0;
          this.jumpVel = 0;
        }
      }

      const speed = Math.hypot(this.vel.x, this.vel.z);
      let yawDelta = this.playerYaw - this.prevPlayerYaw;
      while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
      while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
      const turnLean = yawDelta * 3.5;

      // Update Articulated Player Avatar
      this.playerAvatar.root.position.set(this.playerPos.x, this.playerY, this.playerPos.z);
      this.playerAvatar.root.rotation.y = this.playerYaw;
      this.playerAvatar.update(dt, speed, this.sitting, this.playerY > 0.06, turnLean, t);

      // Smooth Spring-Arm Orbit Camera + Smooth Zoom Interpolation
      this.camDist = THREE.MathUtils.lerp(this.camDist, this.targetCamDist, Math.min(1, dt * 10));
      if (Math.abs(this.camera.fov - this.targetFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, this.targetFov, Math.min(1, dt * 10));
        this.camera.updateProjectionMatrix();
      }

      if (this.thirdPerson) {
        const horiz = Math.cos(this.camPitch) * this.camDist;
        const vert = Math.sin(this.camPitch) * this.camDist + 1.55;
        const desiredCam = new THREE.Vector3(
          THREE.MathUtils.clamp(this.playerPos.x + Math.sin(this.camYaw) * horiz, -15.4, 15.4),
          Math.max(1.1, this.playerY + vert),
          THREE.MathUtils.clamp(this.playerPos.z + Math.cos(this.camYaw) * horiz, -12.2, 12.2)
        );
        this.camera.position.lerp(desiredCam, Math.min(1, dt * 12));
        this.camera.lookAt(this.playerPos.x, this.playerY + 1.45, this.playerPos.z);
      } else {
        this.camera.position.set(this.playerPos.x, this.playerY + 1.65, this.playerPos.z);
        this.camera.rotation.order = 'YXZ';
        this.camera.rotation.y = this.camYaw;
        this.camera.rotation.x = -this.camPitch * 0.65;
      }

      // Animate Center Crystal & Mini-Game Ring
      if (this.centerLeaf) {
        this.centerLeaf.rotation.y = t * 0.65;
        this.centerLeaf.position.y = 1.85 + Math.sin(t * 2) * 0.1;
      }
      if (this.miniGameGlowRing) {
        this.miniGameGlowRing.scale.setScalar(1 + Math.sin(t * 3.5) * 0.07);
      }

      // Animate NPCs & Remote Shoppers
      this.cashierNpc.update(dt, 0, false, false, 0, t);
      this.consultantNpc.update(dt, 0, false, false, 0, t + 1.2);
      const now = performance.now();
      for (const npc of this.ambientNpcs) {
        const dx = npc.target.x - npc.pos.x;
        const dz = npc.target.z - npc.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.35) {
          const step = 2.0 * dt;
          npc.pos.x += (dx / dist) * step;
          npc.pos.z += (dz / dist) * step;
          npc.avatar.root.position.copy(npc.pos);
          npc.avatar.root.rotation.y = Math.atan2(dx, dz);
          npc.avatar.update(dt, 2.0, false, false, 0, t);
        } else {
          npc.avatar.update(dt, 0, false, false, 0, t);
          if (now > npc.waitUntil) {
            const z = STORE_ZONES[Math.floor(Math.random() * STORE_ZONES.length)];
            npc.target.set(
              THREE.MathUtils.clamp(z.spawn.x + (Math.random() - 0.5) * 3, -12, 12),
              0,
              THREE.MathUtils.clamp(z.spawn.z + (Math.random() - 0.5) * 3, -9, 9)
            );
            npc.waitUntil = now + 3200 + Math.random() * 4000;
          }
        }
      }

      for (const r of this.remoteShoppers.values()) {
        const dist = r.avatar.root.position.distanceTo(r.targetPos);
        r.avatar.root.position.lerp(r.targetPos, Math.min(1, dt * 8));
        r.avatar.root.rotation.y = r.targetYaw;
        r.avatar.update(dt, dist > 0.08 ? 4.5 : 0, r.sitting, false, 0, t);
      }

      // GPS Guide Line
      if (this.gpsTarget) {
        const distToGoal = Math.hypot(this.playerPos.x - this.gpsTarget.x, this.playerPos.z - this.gpsTarget.z);
        if (distToGoal < 2.2) {
          this.clearGps();
        } else {
          this.gpsLine.visible = true;
          this.gpsBeacon.visible = true;
          this.gpsLine.geometry.setFromPoints([
            new THREE.Vector3(this.playerPos.x, 0.09, this.playerPos.z),
            new THREE.Vector3(this.gpsTarget.x, 0.09, this.gpsTarget.z)
          ]);
          this.gpsBeacon.position.set(this.gpsTarget.x, 0.14 + Math.sin(t * 5) * 0.05, this.gpsTarget.z);
        }
      }

      // Hover Raycast
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const hoverHits = this.raycaster.intersectObjects(this.hitMeshes, false);
      const hitObj = hoverHits.length > 0 ? hoverHits[0].object : null;
      this.hoveredSlot = (hitObj?.userData.slot as PedestalSlot) ?? null;
      this.canvas.style.cursor =
        this.hoveredSlot?.product || hitObj?.userData.action
          ? 'pointer'
          : this.isDragging
          ? 'grabbing'
          : 'grab';

      // Animate 2.5D Cutout Standees & Detect Nearest Interaction
      let bestInter: NearbyInteraction = null;
      let bestDist = 3.2;

      const dCheckout = Math.hypot(this.playerPos.x - this.checkoutPos.x, this.playerPos.z - this.checkoutPos.z);
      if (dCheckout < 3.4) {
        bestDist = dCheckout;
        bestInter = { kind: 'checkout' };
      }

      const dConsult = Math.hypot(this.playerPos.x - this.consultantPos.x, this.playerPos.z - this.consultantPos.z);
      if (dConsult < 2.8 && dConsult < bestDist) {
        bestDist = dConsult;
        bestInter = { kind: 'consultant' };
      }

      const dMini = Math.hypot(this.playerPos.x - this.miniGamePos.x, this.playerPos.z - this.miniGamePos.z);
      if (dMini < 2.1 && dMini < bestDist) {
        bestDist = dMini;
        bestInter = { kind: 'minigame' };
      }

      this.sofaSeats.forEach((s, idx) => {
        const ds = Math.hypot(this.playerPos.x - s.pos.x, this.playerPos.z - s.pos.z);
        if (ds < 2.4 && ds < bestDist) {
          bestDist = ds;
          bestInter = { kind: 'sofa', seatIndex: idx };
        }
      });

      for (const slot of this.pedestals) {
        if (!slot.product) continue;
        const isHovered = this.hoveredSlot === slot;
        const angleToCam = Math.atan2(
          this.camera.position.x - slot.worldPos.x,
          this.camera.position.z - slot.worldPos.z
        );
        slot.standeeMesh.rotation.y = angleToCam + Math.sin(t * 1.4 + slot.slotIndex) * 0.14;
        slot.standeeMesh.position.y = slot.baseY + Math.sin(t * 2.2 + slot.slotIndex) * 0.045;
        const sc = isHovered ? 1.13 : 1.0;
        slot.standeeMesh.scale.lerp(new THREE.Vector3(sc, sc, 1), dt * 10);

        const ringMat = slot.ringMesh.material as THREE.MeshBasicMaterial;
        ringMat.color.setHex(
          isHovered ? 0xfacc15 : STORE_ZONES.find((z) => z.id === slot.zoneId)!.accentNum
        );

        const dp = Math.hypot(this.playerPos.x - slot.worldPos.x, this.playerPos.z - slot.worldPos.z);
        if (dp < 2.7 && dp < bestDist) {
          bestDist = dp;
          bestInter = { kind: 'product', product: slot.product };
        }
      }

      const key = !bestInter
        ? ''
        : bestInter.kind === 'product'
        ? `p-${bestInter.product.id}`
        : bestInter.kind;
      if (key !== this.lastInteractionKey) {
        this.lastInteractionKey = key;
        this.currentInteraction = bestInter;
        this.callbacks.onNearbyInteraction(bestInter);
      }

      // Detect active product zone
      let closestZone: ZoneId = this.activeZone;
      let bestZoneDist = Infinity;
      for (const z of STORE_ZONES) {
        const d = Math.hypot(this.playerPos.x - z.center.x, this.playerPos.z - z.center.z);
        if (d < bestZoneDist) {
          bestZoneDist = d;
          closestZone = z.id;
        }
      }
      if (closestZone !== this.activeZone) {
        this.activeZone = closestZone;
        this.callbacks.onZoneChange(closestZone);
      }

      this.poseTimer += dt;
      if (this.poseTimer >= 0.1) {
        this.poseTimer = 0;
        this.callbacks.onPoseUpdate(this.playerPos.x, this.playerPos.z, this.playerYaw, this.sitting, this.fps);
      }

      this.renderer.render(this.scene, this.camera);
    };
    tick();
  }

  public dispose() {
    cancelAnimationFrame(this.animId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.canvas.removeEventListener('touchstart', this.onTouchStart);
    this.canvas.removeEventListener('touchmove', this.onTouchMove);
    this.canvas.removeEventListener('touchend', this.onTouchEnd);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    this.renderer.dispose();
  }
}
