import * as THREE from 'three';
import { createOutlineMaterial, createToonMaterial, setToonBaseColor } from './toonShader.ts';

export interface AvatarAppearance {
  name: string;
  color: string; // Coat / Accent theme color
  hat: number;   // 0: Long Flowing Anime Hair, 1: Silver Cyber Visor, 2: Gold Crown + Long Hair, 3: Street Cap + Ponytail
  roleTag?: string;
}

/**
 * Procedural Cel-Shaded 3D Anime Character (tall slender ~7-head proportions,
 * sculpted Lathe torso/limbs, open flowing long trench coat with animated tails,
 * long trailing anime hair, knee-high boots, and parametric Walk/Run/Idle/Sit gait!).
 */
export class Avatar3D {
  public root = new THREE.Group();
  private pelvGroup = new THREE.Group();
  private spineGroup = new THREE.Group();
  private chestGroup = new THREE.Group();
  private headGroup = new THREE.Group();
  private hairContainer = new THREE.Group();
  private hairBackTail!: THREE.Group;

  // Coat tail panels that flare & trail dynamically with gait!
  private coatTailL!: THREE.Group;
  private coatTailR!: THREE.Group;
  private coatTailBack!: THREE.Group;

  // Articulated limbs (Shoulder -> Elbow, Hip -> Knee -> Ankle)
  private leftShoulder!: THREE.Group;
  private leftElbow!: THREE.Group;
  private rightShoulder!: THREE.Group;
  private rightElbow!: THREE.Group;

  private leftHip!: THREE.Group;
  private leftKnee!: THREE.Group;
  private leftAnkle!: THREE.Group;
  private rightHip!: THREE.Group;
  private rightKnee!: THREE.Group;
  private rightAnkle!: THREE.Group;

  private faceCanvas!: HTMLCanvasElement;
  private faceTex!: THREE.CanvasTexture;
  private shoppingBag!: THREE.Group;

  // Toon materials for live customization
  private coatMat!: THREE.ShaderMaterial;
  private topMat!: THREE.ShaderMaterial;
  private hairMat!: THREE.ShaderMaterial;

  private nameSprite!: THREE.Sprite;
  private chatSprite!: THREE.Sprite;
  private chatHideAt = 0;

  // Parametric gait state (cycle, smooth speed blend, blink)
  private cycle = 0;
  private smoothSpeed = 0;
  private blinkTimer = 2.6;
  private isBlinking = false;

  constructor(appearance: AvatarAppearance) {
    this.buildAnimeRig(appearance);
  }

  private addWithOutline(parent: THREE.Object3D, mesh: THREE.Mesh, outlineScale = 1.045) {
    parent.add(mesh);
    const out = new THREE.Mesh(mesh.geometry, createOutlineMaterial(0x10141c));
    out.scale.setScalar(outlineScale);
    mesh.add(out);
  }

  private buildAnimeRig(appearance: AvatarAppearance) {
    // Tall slender anime proportions (~1.72m total height, hip height = 0.94m)
    this.pelvGroup.position.y = 0.94;
    this.root.add(this.pelvGroup);

    const skinMat = createToonMaterial({
      color: 0xfde2cc,
      shadowColor: 0xd9a792,
      rimColor: 0xfff7ed,
      rimStrength: 0.28
    });
    this.coatMat = createToonMaterial({
      color: appearance.color === '#10b981' ? 0xf3f5f8 : appearance.color,
      rimColor: 0xa7f3d0,
      rimStrength: 0.4,
      specularStrength: 0.12
    });
    this.topMat = createToonMaterial({
      color: 0x1a1e28,
      shadowColor: 0x0c0e14,
      rimColor: 0x34d399,
      rimStrength: 0.35
    });
    const pantsMat = createToonMaterial({
      color: 0x1e222d,
      shadowColor: 0x0d1018,
      rimColor: 0x94a3b8,
      rimStrength: 0.25
    });
    const bootMat = createToonMaterial({
      color: 0x12151c,
      shadowColor: 0x07090d,
      rimColor: 0xe2e8f0,
      rimStrength: 0.45,
      specularStrength: 0.38,
      specularShininess: 32
    });
    const accentMat = createToonMaterial({
      color: appearance.color,
      rimColor: 0xfef3c7,
      rimStrength: 0.45
    });
    this.hairMat = createToonMaterial({
      color: 0x161b2e,
      shadowColor: 0x090c18,
      rimColor: 0x60a5fa,
      rimStrength: 0.5,
      specularStrength: 0.55,
      specularShininess: 22,
      side: THREE.DoubleSide
    });

    // Sculpted Pelvis & Belt
    const pelvisGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.115, -0.08),
        new THREE.Vector2(0.145, -0.02),
        new THREE.Vector2(0.132, 0.06),
        new THREE.Vector2(0.108, 0.11)
      ],
      18
    );
    const pelvisMesh = new THREE.Mesh(pelvisGeo, pantsMat);
    pelvisMesh.scale.set(1.12, 1, 0.82);
    pelvisMesh.castShadow = true;
    this.pelvGroup.add(pelvisMesh);

    const belt = new THREE.Mesh(
      new THREE.TorusGeometry(0.128, 0.014, 8, 22),
      bootMat
    );
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.12, 0.84, 1);
    belt.position.y = 0.085;
    this.pelvGroup.add(belt);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.032, 0.02), accentMat);
    buckle.position.set(0, 0.085, 0.115);
    this.pelvGroup.add(buckle);

    // Sculpted Long Slender Legs (Hip -> Thigh -> Knee -> Knee-High Boot -> Ankle/Foot)
    const createAnimeLeg = (x: number) => {
      const hip = new THREE.Group();
      hip.position.set(x, -0.03, 0);

      const thighGeo = new THREE.CylinderGeometry(0.064, 0.048, 0.43, 14);
      const thigh = new THREE.Mesh(thighGeo, pantsMat);
      thigh.position.y = -0.215;
      thigh.castShadow = true;
      this.addWithOutline(hip, thigh, 1.05);

      const knee = new THREE.Group();
      knee.position.set(0, -0.43, 0);
      hip.add(knee);

      const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.047, 10, 10), bootMat);
      knee.add(kneeCap);

      // Tall sleek knee-high boot shaft
      const bootGeo = new THREE.CylinderGeometry(0.05, 0.036, 0.42, 14);
      const boot = new THREE.Mesh(bootGeo, bootMat);
      boot.position.y = -0.21;
      boot.castShadow = true;
      this.addWithOutline(knee, boot, 1.05);

      // Emerald boot cuff trim
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.049, 0.008, 6, 16), accentMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.02;
      knee.add(cuff);

      const ankle = new THREE.Group();
      ankle.position.set(0, -0.42, 0);
      knee.add(ankle);

      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.06, 0.19), bootMat);
      foot.position.set(0, -0.025, 0.045);
      foot.castShadow = true;
      ankle.add(foot);

      return { hip, knee, ankle };
    };

    const lLeg = createAnimeLeg(-0.088);
    this.leftHip = lLeg.hip;
    this.leftKnee = lLeg.knee;
    this.leftAnkle = lLeg.ankle;
    const rLeg = createAnimeLeg(0.088);
    this.rightHip = rLeg.hip;
    this.rightKnee = rLeg.knee;
    this.rightAnkle = rLeg.ankle;
    this.pelvGroup.add(this.leftHip, this.rightHip);

    // Flowing Open Trench Coat Tails attached at waist/hips (animated dynamically!)
    const coatBackGeo = new THREE.PlaneGeometry(0.32, 0.64, 2, 4);
    coatBackGeo.translate(0, -0.32, 0);
    const coatSideGeo = new THREE.PlaneGeometry(0.18, 0.62, 2, 4);
    coatSideGeo.translate(0, -0.31, 0);

    const coatDoubleMat = this.coatMat;
    coatDoubleMat.side = THREE.DoubleSide;

    this.coatTailBack = new THREE.Group();
    this.coatTailBack.position.set(0, 0.09, -0.115);
    const tailBackMesh = new THREE.Mesh(coatBackGeo, coatDoubleMat);
    tailBackMesh.castShadow = true;
    this.coatTailBack.add(tailBackMesh);

    this.coatTailL = new THREE.Group();
    this.coatTailL.position.set(-0.155, 0.09, 0.01);
    const tailLMesh = new THREE.Mesh(coatSideGeo, coatDoubleMat);
    tailLMesh.rotation.y = Math.PI / 2 - 0.28;
    tailLMesh.castShadow = true;
    this.coatTailL.add(tailLMesh);

    this.coatTailR = new THREE.Group();
    this.coatTailR.position.set(0.155, 0.09, 0.01);
    const tailRMesh = new THREE.Mesh(coatSideGeo, coatDoubleMat);
    tailRMesh.rotation.y = -Math.PI / 2 + 0.28;
    tailRMesh.castShadow = true;
    this.coatTailR.add(tailRMesh);

    this.pelvGroup.add(this.coatTailBack, this.coatTailL, this.coatTailR);

    // Spine + Slim Midriff + Cropped Fitted Top + Open Coat Upper & Wide Lapels
    this.spineGroup.position.set(0, 0.1, 0);
    this.pelvGroup.add(this.spineGroup);

    // Slim waist/midriff
    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.104, 0.12, 16), skinMat);
    waist.scale.set(1.12, 1, 0.78);
    waist.position.y = 0.06;
    this.spineGroup.add(waist);

    this.chestGroup.position.set(0, 0.12, 0);
    this.spineGroup.add(this.chestGroup);

    // Fitted dark mock-neck cropped top
    const chestGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.098, 0.0),
        new THREE.Vector2(0.124, 0.12),
        new THREE.Vector2(0.132, 0.24),
        new THREE.Vector2(0.072, 0.31)
      ],
      18
    );
    const chestMesh = new THREE.Mesh(chestGeo, this.topMat);
    chestMesh.scale.set(1.14, 1, 0.78);
    chestMesh.castShadow = true;
    this.chestGroup.add(chestMesh);

    // Open Designer Coat Upper Shell (Back + Left/Right Front Panels + Wide Folded Lapels!)
    const coatBackUpper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.142, 0.135, 0.34, 16, 1, true, Math.PI * 0.22, Math.PI * 1.56),
      this.coatMat
    );
    coatBackUpper.scale.set(1.18, 1, 0.85);
    coatBackUpper.position.y = 0.13;
    coatBackUpper.rotation.y = Math.PI;
    coatBackUpper.castShadow = true;
    this.chestGroup.add(coatBackUpper);

    // Wide folded lapels framing the chest
    const lapelGeo = new THREE.BoxGeometry(0.065, 0.22, 0.024);
    const lapelL = new THREE.Mesh(lapelGeo, this.coatMat);
    lapelL.position.set(-0.095, 0.19, 0.102);
    lapelL.rotation.z = 0.22;
    lapelL.rotation.y = 0.25;
    const lapelR = new THREE.Mesh(lapelGeo, this.coatMat);
    lapelR.position.set(0.095, 0.19, 0.102);
    lapelR.rotation.z = -0.22;
    lapelR.rotation.y = -0.25;
    this.chestGroup.add(lapelL, lapelR);

    // Delicate Articulated Arms with Coat Sleeves + Cuffs + Black Gloves
    const createAnimeArm = (x: number) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(x, 0.27, 0);

      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.039, 0.26, 12), this.coatMat);
      upper.position.y = -0.13;
      upper.castShadow = true;
      this.addWithOutline(shoulder, upper, 1.06);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.26, 0);
      shoulder.add(elbow);

      const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.035, 0.22, 12), this.coatMat);
      fore.position.y = -0.11;
      fore.castShadow = true;
      this.addWithOutline(elbow, fore, 1.06);

      // Sleeve cuff + fitted black glove
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.036, 12), bootMat);
      cuff.position.y = -0.22;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), bootMat);
      hand.scale.set(0.85, 1.15, 0.72);
      hand.position.y = -0.265;
      elbow.add(cuff, hand);

      return { shoulder, elbow };
    };

    const lArm = createAnimeArm(-0.195);
    this.leftShoulder = lArm.shoulder;
    this.leftElbow = lArm.elbow;
    const rArm = createAnimeArm(0.195);
    this.rightShoulder = rArm.shoulder;
    this.rightElbow = rArm.elbow;
    this.chestGroup.add(this.leftShoulder, this.rightShoulder);

    // Designer KONDEE420 Shopping Bag (Right Hand)
    this.shoppingBag = new THREE.Group();
    const bagBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.26, 0.1),
      createToonMaterial({ color: 0x059669, rimColor: 0xfde68a, rimStrength: 0.45 })
    );
    bagBody.position.y = -0.18;
    bagBody.castShadow = true;
    const bagHandle = new THREE.Mesh(
      new THREE.TorusGeometry(0.05, 0.01, 6, 12, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    bagHandle.position.y = -0.05;
    this.shoppingBag.add(bagBody, bagHandle);
    this.shoppingBag.position.set(0.02, -0.27, 0.02);
    this.shoppingBag.visible = false;
    this.rightElbow.add(this.shoppingBag);

    // Slender Neck + Sculpted Anime Head
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.046, 0.09, 12), skinMat);
    neck.position.y = 0.34;
    this.chestGroup.add(neck);

    this.headGroup.position.set(0, 0.48, 0.01);
    this.chestGroup.add(this.headGroup);

    // Anime head shape (slightly elongated oval with delicate chin)
    const headGeo = new THREE.SphereGeometry(0.118, 22, 22);
    const headMesh = new THREE.Mesh(headGeo, skinMat);
    headMesh.scale.set(0.94, 1.06, 0.96);
    headMesh.castShadow = true;
    this.addWithOutline(this.headGroup, headMesh, 1.035);

    // Painted Anime Face Overlay (expressive anime eyes with highlights, blush, mouth, blink!)
    this.faceCanvas = document.createElement('canvas');
    this.faceCanvas.width = 256;
    this.faceCanvas.height = 256;
    this.faceTex = new THREE.CanvasTexture(this.faceCanvas);
    this.faceTex.colorSpace = THREE.SRGBColorSpace;
    this.drawAnimeFace(false);

    const facePlane = new THREE.Mesh(
      new THREE.SphereGeometry(0.1205, 18, 18, -Math.PI * 0.28, Math.PI * 0.56, Math.PI * 0.3, Math.PI * 0.42),
      new THREE.MeshBasicMaterial({ map: this.faceTex, transparent: true })
    );
    facePlane.scale.set(0.94, 1.06, 0.96);
    facePlane.rotation.y = Math.PI / 2; // align front +Z
    this.headGroup.add(facePlane);

    // Hair & Accessories Container
    this.hairBackTail = new THREE.Group();
    this.hairBackTail.position.set(0, 0.02, -0.105);
    this.headGroup.add(this.hairContainer, this.hairBackTail);
    this.setStyle(appearance.hat);

    // Nameplate
    this.nameSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.makePillTexture(
          appearance.roleTag ? `${appearance.roleTag} ${appearance.name}` : appearance.name,
          appearance.roleTag ? '#f59e0b' : '#34d399',
          26
        ),
        transparent: true
      })
    );
    this.nameSprite.scale.set(1.25, 0.27, 1);
    this.nameSprite.position.set(0, 1.98, 0);
    this.root.add(this.nameSprite);

    // Chat bubble
    this.chatSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ transparent: true, opacity: 0 })
    );
    this.chatSprite.scale.set(1.95, 0.44, 1);
    this.chatSprite.position.set(0, 2.34, 0);
    this.root.add(this.chatSprite);
  }

  private drawAnimeFace(blinking: boolean) {
    const ctx = this.faceCanvas.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 256);

    // Draw symmetric anime eyes
    const drawEye = (cx: number) => {
      if (blinking) {
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 22, 128);
        ctx.quadraticCurveTo(cx, 138, cx + 22, 128);
        ctx.stroke();
        return;
      }
      // Sclera
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(cx, 126, 22, 24, 0, 0, Math.PI * 2);
      ctx.fill();

      // Iris gradient (deep emerald-teal anime eyes!)
      const grad = ctx.createLinearGradient(cx, 104, cx, 148);
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(0.55, '#0f766e');
      grad.addColorStop(1, '#34d399');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, 128, 15, 20, 0, 0, Math.PI * 2);
      ctx.fill();

      // Pupil
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.ellipse(cx, 129, 7, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crisp Anime Catchlights
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 6, 118, 5.5, 0, Math.PI * 2);
      ctx.arc(cx + 6, 136, 2.8, 0, Math.PI * 2);
      ctx.fill();

      // Upper Eyelash arch
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 24, 118);
      ctx.quadraticCurveTo(cx, 96, cx + 24, 118);
      ctx.stroke();
    };

    drawEye(84);
    drawEye(172);

    // Subtle soft blush
    ctx.fillStyle = 'rgba(244, 114, 182, 0.22)';
    ctx.beginPath();
    ctx.ellipse(66, 158, 16, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(190, 158, 16, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Delicate anime smile
    ctx.strokeStyle = '#9a3412';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(116, 186);
    ctx.quadraticCurveTo(128, 194, 140, 186);
    ctx.stroke();

    this.faceTex.needsUpdate = true;
  }

  public setAppearance(appearance: AvatarAppearance) {
    // Keep coat crisp white-pearl for default emerald, or tinted designer coat for custom picks
    const coatColor = appearance.color === '#10b981' ? 0xf3f5f8 : appearance.color;
    setToonBaseColor(this.coatMat, coatColor);
    this.setStyle(appearance.hat);

    const mat = this.nameSprite.material as THREE.SpriteMaterial;
    mat.map?.dispose();
    mat.map = this.makePillTexture(
      appearance.roleTag ? `${appearance.roleTag} ${appearance.name}` : appearance.name,
      appearance.roleTag ? '#f59e0b' : '#34d399',
      26
    );
    mat.needsUpdate = true;
  }

  public setStyle(style: number) {
    while (this.hairContainer.children.length > 0) {
      this.hairContainer.remove(this.hairContainer.children[0]);
    }
    while (this.hairBackTail.children.length > 0) {
      this.hairBackTail.remove(this.hairBackTail.children[0]);
    }

    // Hair color shifts for Cyber Silver style (style === 1)
    setToonBaseColor(this.hairMat, style === 1 ? 0xdbeafe : 0x161b2e);

    // Base Hair Crown Dome + Straight Anime Bangs + Face-Framing Side Locks
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.128, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
      this.hairMat
    );
    crown.scale.set(0.98, 1.05, 1.02);
    crown.position.set(0, 0.015, -0.006);
    this.hairContainer.add(crown);

    // Layered front bangs
    for (let i = -2; i <= 2; i++) {
      const bang = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.11, 5), this.hairMat);
      bang.rotation.x = Math.PI - 0.18;
      bang.rotation.z = i * 0.11;
      bang.position.set(i * 0.032, 0.068, 0.106 - Math.abs(i) * 0.012);
      this.hairContainer.add(bang);
    }

    // Side face-framing locks
    [-1, 1].forEach((side) => {
      const lock = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.008, 0.25, 6), this.hairMat);
      lock.position.set(side * 0.105, -0.06, 0.045);
      lock.rotation.z = -side * 0.06;
      this.hairContainer.add(lock);
    });

    // Long flowing straight back hair (reaches waist/mid-thigh like the reference Reel!)
    const backLen = style === 3 ? 0.42 : 0.78;
    const backHair = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, backLen, 0.05),
      this.hairMat
    );
    backHair.position.set(0, -backLen / 2, -0.01);
    backHair.castShadow = true;
    this.hairBackTail.add(backHair);

    // Optional accessories per style
    if (style === 1) {
      // Cyber Neon Visor
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.048, 0.05),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      visor.position.set(0, 0.01, 0.112);
      this.hairContainer.add(visor);
    } else if (style === 2) {
      // Gold Boss Crown
      const gCrown = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.075, 0.09, 6),
        createToonMaterial({ color: 0xfbbf24, specularStrength: 0.7 })
      );
      gCrown.position.set(0, 0.165, 0);
      this.hairContainer.add(gCrown);
    } else if (style === 3) {
      // Street Cap
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.132, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
        createToonMaterial({ color: 0x065f46 })
      );
      cap.position.y = 0.03;
      const brim = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.018, 0.14),
        createToonMaterial({ color: 0x10b981 })
      );
      brim.position.set(0, 0.045, 0.11);
      this.hairContainer.add(cap, brim);
    }
  }

  public setHasBag(hasBag: boolean) {
    this.shoppingBag.visible = hasBag;
  }

  public showChatBubble(text: string) {
    const mat = this.chatSprite.material as THREE.SpriteMaterial;
    mat.map?.dispose();
    mat.map = this.makePillTexture(text, '#38bdf8', 28, 560, 120);
    mat.opacity = 1;
    mat.needsUpdate = true;
    this.chatHideAt = performance.now() + 4500;
  }

  /**
   * Parametric Procedural Gait (Walk_Loop -> Brisk Run -> Idle -> Jump -> Sofa Sit)
   * with trailing coat tails & flowing long anime hair!
   */
  public update(dt: number, speed: number, sitting: boolean, inAir: boolean, turnLean: number, time: number) {
    const k = Math.min(1, dt * 12);
    this.smoothSpeed = THREE.MathUtils.lerp(this.smoothSpeed, sitting ? 0 : speed, k);

    // Blinking animation on painted anime face canvas
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.isBlinking = !this.isBlinking;
      this.drawAnimeFace(this.isBlinking);
      this.blinkTimer = this.isBlinking ? 0.11 : 2.5 + Math.random() * 2.8;
    }

    if (inAir && !sitting) {
      // Graceful mid-air jump pose
      this.leftHip.rotation.x = THREE.MathUtils.lerp(this.leftHip.rotation.x, -0.58, k);
      this.rightHip.rotation.x = THREE.MathUtils.lerp(this.rightHip.rotation.x, -0.22, k);
      this.leftKnee.rotation.x = THREE.MathUtils.lerp(this.leftKnee.rotation.x, 1.08, k);
      this.rightKnee.rotation.x = THREE.MathUtils.lerp(this.rightKnee.rotation.x, 0.65, k);
      this.leftShoulder.rotation.x = THREE.MathUtils.lerp(this.leftShoulder.rotation.x, -0.45, k);
      this.leftShoulder.rotation.z = THREE.MathUtils.lerp(this.leftShoulder.rotation.z, -0.28, k);
      this.rightShoulder.rotation.x = THREE.MathUtils.lerp(this.rightShoulder.rotation.x, -0.35, k);
      this.rightShoulder.rotation.z = THREE.MathUtils.lerp(this.rightShoulder.rotation.z, 0.28, k);
      this.coatTailBack.rotation.x = THREE.MathUtils.lerp(this.coatTailBack.rotation.x, 0.45, k);
      this.hairBackTail.rotation.x = THREE.MathUtils.lerp(this.hairBackTail.rotation.x, 0.48, k);
    } else if (sitting) {
      // Relaxed Sofa Sitting Pose
      this.pelvGroup.position.y = THREE.MathUtils.lerp(this.pelvGroup.position.y, 0.56, k);
      this.pelvGroup.rotation.set(0, 0, 0);
      this.spineGroup.rotation.x = THREE.MathUtils.lerp(this.spineGroup.rotation.x, -0.09, k);
      this.spineGroup.rotation.z = THREE.MathUtils.lerp(this.spineGroup.rotation.z, 0, k);
      this.leftHip.rotation.x = THREE.MathUtils.lerp(this.leftHip.rotation.x, -1.5, k);
      this.rightHip.rotation.x = THREE.MathUtils.lerp(this.rightHip.rotation.x, -1.5, k);
      this.leftKnee.rotation.x = THREE.MathUtils.lerp(this.leftKnee.rotation.x, 1.48, k);
      this.rightKnee.rotation.x = THREE.MathUtils.lerp(this.rightKnee.rotation.x, 1.48, k);
      this.leftAnkle.rotation.x = THREE.MathUtils.lerp(this.leftAnkle.rotation.x, 0.1, k);
      this.rightAnkle.rotation.x = THREE.MathUtils.lerp(this.rightAnkle.rotation.x, 0.1, k);
      this.leftShoulder.rotation.x = THREE.MathUtils.lerp(this.leftShoulder.rotation.x, -0.35, k);
      this.leftShoulder.rotation.z = THREE.MathUtils.lerp(this.leftShoulder.rotation.z, -0.1, k);
      this.leftElbow.rotation.x = THREE.MathUtils.lerp(this.leftElbow.rotation.x, -0.65, k);
      this.rightShoulder.rotation.x = THREE.MathUtils.lerp(this.rightShoulder.rotation.x, -0.35, k);
      this.rightShoulder.rotation.z = THREE.MathUtils.lerp(this.rightShoulder.rotation.z, 0.1, k);
      this.rightElbow.rotation.x = THREE.MathUtils.lerp(this.rightElbow.rotation.x, -0.65, k);
      this.coatTailBack.rotation.x = THREE.MathUtils.lerp(this.coatTailBack.rotation.x, 0.18, k);
      this.coatTailL.rotation.z = THREE.MathUtils.lerp(this.coatTailL.rotation.z, -0.25, k);
      this.coatTailR.rotation.z = THREE.MathUtils.lerp(this.coatTailR.rotation.z, 0.25, k);
      this.hairBackTail.rotation.x = THREE.MathUtils.lerp(this.hairBackTail.rotation.x, 0.12, k);
      this.headGroup.rotation.y = Math.sin(time * 0.85) * 0.16;
    } else if (this.smoothSpeed > 0.18) {
      // Parametric Walk -> Brisk Stride / Run Gait (inspired by Andrew Dizenzo's models/gait.ts!)
      const runFactor = THREE.MathUtils.clamp((this.smoothSpeed - 3.5) / 5.5, 0, 1);
      const freq = THREE.MathUtils.lerp(7.6, 12.2, runFactor);
      this.cycle += dt * freq;

      const s = Math.sin(this.cycle);
      const c = Math.cos(this.cycle);

      const thighAmp = THREE.MathUtils.lerp(0.5, 0.86, runFactor);
      const kneeMax = THREE.MathUtils.lerp(0.75, 1.48, runFactor); // deep natural knee fold when running
      const armAmp = THREE.MathUtils.lerp(0.42, 0.78, runFactor);
      const leanRad = THREE.MathUtils.lerp(0.06, 0.21, runFactor); // forward lean

      // Grounded vertical bounce & subtle runway hip sway
      const bounce = Math.abs(s) * THREE.MathUtils.lerp(0.032, 0.072, runFactor);
      this.pelvGroup.position.y = 0.94 + bounce;
      this.pelvGroup.rotation.y = s * THREE.MathUtils.lerp(0.09, 0.14, runFactor);
      this.pelvGroup.rotation.z = -c * 0.035;

      // Forward torso lean + turn banking + head nod stabilization
      this.spineGroup.rotation.x = THREE.MathUtils.lerp(this.spineGroup.rotation.x, leanRad, k);
      this.spineGroup.rotation.y = -s * 0.07; // counter-rotation of upper torso
      this.spineGroup.rotation.z = THREE.MathUtils.lerp(this.spineGroup.rotation.z, THREE.MathUtils.clamp(turnLean, -0.18, 0.18), k);
      this.headGroup.rotation.x = -leanRad * 0.65 + Math.sin(this.cycle * 2) * 0.03;
      this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, 0, k);

      // Legs: Hip pitch, knee flexion on swing-through, ankle toe-off
      this.leftHip.rotation.x = -s * thighAmp;
      this.rightHip.rotation.x = s * thighAmp;

      this.leftKnee.rotation.x = Math.max(0.04, c * kneeMax * 0.65 + kneeMax * 0.28);
      this.rightKnee.rotation.x = Math.max(0.04, -c * kneeMax * 0.65 + kneeMax * 0.28);

      this.leftAnkle.rotation.x = -this.leftHip.rotation.x * 0.35 - this.leftKnee.rotation.x * 0.25;
      this.rightAnkle.rotation.x = -this.rightHip.rotation.x * 0.35 - this.rightKnee.rotation.x * 0.25;

      // Arms counter-swinging with curved anime elbows
      this.leftShoulder.rotation.x = s * armAmp;
      this.leftShoulder.rotation.z = THREE.MathUtils.lerp(this.leftShoulder.rotation.z, -0.07, k);
      this.leftElbow.rotation.x = -0.25 - Math.max(0, -s) * THREE.MathUtils.lerp(0.35, 0.95, runFactor);

      if (this.shoppingBag.visible) {
        this.rightShoulder.rotation.x = THREE.MathUtils.lerp(this.rightShoulder.rotation.x, -0.12, k);
        this.rightElbow.rotation.x = THREE.MathUtils.lerp(this.rightElbow.rotation.x, -0.22, k);
      } else {
        this.rightShoulder.rotation.x = -s * armAmp;
        this.rightElbow.rotation.x = -0.25 - Math.max(0, s) * THREE.MathUtils.lerp(0.35, 0.95, runFactor);
      }
      this.rightShoulder.rotation.z = THREE.MathUtils.lerp(this.rightShoulder.rotation.z, 0.07, k);

      // Dynamic Flowing Coat Tails & Long Anime Hair Trailing Behind Stride!
      const flare = THREE.MathUtils.lerp(0.18, 0.48, runFactor);
      this.coatTailBack.rotation.x = flare + Math.sin(this.cycle * 2) * 0.06;
      this.coatTailL.rotation.z = -0.08 - Math.max(0, -s) * 0.22 - runFactor * 0.12;
      this.coatTailR.rotation.z = 0.08 + Math.max(0, s) * 0.22 + runFactor * 0.12;
      this.hairBackTail.rotation.x = flare * 0.95 + Math.cos(this.cycle * 2) * 0.05;
    } else {
      // Poised Anime Breathing Idle
      const breath = Math.sin(time * 2.1);
      this.pelvGroup.position.y = THREE.MathUtils.lerp(this.pelvGroup.position.y, 0.94 + breath * 0.01, k);
      this.pelvGroup.rotation.y = THREE.MathUtils.lerp(this.pelvGroup.rotation.y, 0, k);
      this.pelvGroup.rotation.z = THREE.MathUtils.lerp(this.pelvGroup.rotation.z, 0, k);
      this.spineGroup.rotation.set(
        THREE.MathUtils.lerp(this.spineGroup.rotation.x, 0, k),
        THREE.MathUtils.lerp(this.spineGroup.rotation.y, 0, k),
        THREE.MathUtils.lerp(this.spineGroup.rotation.z, 0, k)
      );
      this.leftHip.rotation.x = THREE.MathUtils.lerp(this.leftHip.rotation.x, 0, k);
      this.rightHip.rotation.x = THREE.MathUtils.lerp(this.rightHip.rotation.x, 0, k);
      this.leftKnee.rotation.x = THREE.MathUtils.lerp(this.leftKnee.rotation.x, 0.04, k);
      this.rightKnee.rotation.x = THREE.MathUtils.lerp(this.rightKnee.rotation.x, 0.04, k);
      this.leftAnkle.rotation.x = THREE.MathUtils.lerp(this.leftAnkle.rotation.x, 0, k);
      this.rightAnkle.rotation.x = THREE.MathUtils.lerp(this.rightAnkle.rotation.x, 0, k);

      this.leftShoulder.rotation.x = THREE.MathUtils.lerp(this.leftShoulder.rotation.x, breath * 0.03, k);
      this.leftShoulder.rotation.z = THREE.MathUtils.lerp(this.leftShoulder.rotation.z, -0.09, k);
      this.leftElbow.rotation.x = THREE.MathUtils.lerp(this.leftElbow.rotation.x, -0.14, k);
      this.rightShoulder.rotation.x = THREE.MathUtils.lerp(this.rightShoulder.rotation.x, -breath * 0.03, k);
      this.rightShoulder.rotation.z = THREE.MathUtils.lerp(this.rightShoulder.rotation.z, 0.09, k);
      this.rightElbow.rotation.x = THREE.MathUtils.lerp(this.rightElbow.rotation.x, -0.14, k);

      this.coatTailBack.rotation.x = THREE.MathUtils.lerp(this.coatTailBack.rotation.x, 0.05 + breath * 0.02, k);
      this.coatTailL.rotation.z = THREE.MathUtils.lerp(this.coatTailL.rotation.z, -0.06, k);
      this.coatTailR.rotation.z = THREE.MathUtils.lerp(this.coatTailR.rotation.z, 0.06, k);
      this.hairBackTail.rotation.x = THREE.MathUtils.lerp(this.hairBackTail.rotation.x, 0.04 + breath * 0.015, k);
      this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, 0, k);
      this.headGroup.rotation.y = Math.sin(time * 0.75) * 0.14;
    }

    if (this.chatHideAt > 0 && performance.now() > this.chatHideAt) {
      const mat = this.chatSprite.material as THREE.SpriteMaterial;
      mat.opacity = Math.max(0, mat.opacity - dt * 2.5);
      if (mat.opacity <= 0.01) this.chatHideAt = 0;
    }
  }

  private makePillTexture(
    text: string,
    border: string,
    baseFontSize: number,
    width = 480,
    height = 100
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = 'rgba(13, 19, 30, 0.88)';
    ctx.beginPath();
    ctx.roundRect(6, 6, width - 12, height - 12, 22);
    ctx.fill();

    ctx.strokeStyle = border;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    let fontSize = baseFontSize;
    ctx.font = `700 ${fontSize}px "Kanit", sans-serif`;
    while (ctx.measureText(text).width > width - 44 && fontSize > 16) {
      fontSize -= 2;
      ctx.font = `700 ${fontSize}px "Kanit", sans-serif`;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, width / 2, height / 2 + 2);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
}
