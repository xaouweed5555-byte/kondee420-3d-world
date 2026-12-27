import * as THREE from 'three';

export interface AvatarAppearance {
  name: string;
  color: string;
  hat: number; // 0: Street Cap, 1: Cyber Visor, 2: Gold Crown, 3: Bucket Hat
  roleTag?: string;
}

/**
 * Stylized articulated 3D character with hip sway, upper/lower leg knee bends,
 * upper/lower arm elbow bends, blinking eyes, breathing idle, jumping pose,
 * sofa sitting pose, and 3D KONDEE420 shopping bag!
 */
export class Avatar3D {
  public root = new THREE.Group();
  private hips = new THREE.Group();
  private torsoGroup = new THREE.Group();
  private headGroup = new THREE.Group();
  private hatContainer = new THREE.Group();

  private leftEye!: THREE.Mesh;
  private rightEye!: THREE.Mesh;

  private leftShoulder!: THREE.Group;
  private leftElbow!: THREE.Group;
  private rightShoulder!: THREE.Group;
  private rightElbow!: THREE.Group;

  private leftHip!: THREE.Group;
  private leftKnee!: THREE.Group;
  private rightHip!: THREE.Group;
  private rightKnee!: THREE.Group;

  private shoppingBag!: THREE.Group;
  private jacketMat!: THREE.MeshStandardMaterial;
  private hoodMat!: THREE.MeshStandardMaterial;
  private nameSprite!: THREE.Sprite;
  private chatSprite!: THREE.Sprite;
  private chatHideAt = 0;

  private walkPhase = 0;
  private sitBlend = 0;
  private airBlend = 0;
  private blinkTimer = 2.5;
  private isBlinking = false;

  constructor(appearance: AvatarAppearance) {
    this.buildCharacter(appearance);
  }

  private buildCharacter(appearance: AvatarAppearance) {
    this.hips.position.y = 0.88;
    this.root.add(this.hips);

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf4c298, roughness: 0.55 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.72 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    const soleMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.5 });

    this.jacketMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(appearance.color),
      roughness: 0.48,
      metalness: 0.08
    });
    this.hoodMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(appearance.color).multiplyScalar(0.78),
      roughness: 0.6
    });

    // Pelvis / Shorts
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.22), pantsMat);
    pelvis.castShadow = true;
    this.hips.add(pelvis);

    // Articulated Legs (Hip -> Thigh -> Knee -> Shin -> Sneaker)
    const createLeg = (x: number) => {
      const hip = new THREE.Group();
      hip.position.set(x, -0.04, 0);

      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.26, 6, 12), pantsMat);
      thigh.position.y = -0.2;
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.set(0, -0.4, 0);
      hip.add(knee);

      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.26, 6, 12), pantsMat);
      shin.position.y = -0.18;
      shin.castShadow = true;
      knee.add(shin);

      // Stylized Sneaker
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.27), shoeMat);
      shoe.position.set(0, -0.39, 0.055);
      shoe.castShadow = true;
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.032, 0.28), soleMat);
      sole.position.set(0, -0.44, 0.055);
      knee.add(shoe, sole);

      return { hip, knee };
    };

    const lLeg = createLeg(-0.115);
    this.leftHip = lLeg.hip;
    this.leftKnee = lLeg.knee;
    const rLeg = createLeg(0.115);
    this.rightHip = rLeg.hip;
    this.rightKnee = rLeg.knee;
    this.hips.add(this.leftHip, this.rightHip);

    // Torso (Designer Hoodie + Collar + Pocket)
    this.torsoGroup.position.set(0, 0.08, 0);
    this.hips.add(this.torsoGroup);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.24), this.jacketMat);
    chest.position.y = 0.28;
    chest.castShadow = true;
    this.torsoGroup.add(chest);

    // Hoodie pocket & hood on back
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.04), this.hoodMat);
    pocket.position.set(0, 0.14, 0.125);
    const hoodBack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.14), this.hoodMat);
    hoodBack.position.set(0, 0.52, -0.14);
    const leafBadge = new THREE.Mesh(
      new THREE.CircleGeometry(0.045, 6),
      new THREE.MeshBasicMaterial({ color: 0x34d399 })
    );
    leafBadge.position.set(0.11, 0.38, 0.123);
    this.torsoGroup.add(pocket, hoodBack, leafBadge);

    // Articulated Arms (Shoulder -> UpperArm -> Elbow -> Forearm -> Hand)
    const createArm = (x: number) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(x, 0.49, 0);

      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.2, 6, 10), this.jacketMat);
      upper.position.y = -0.14;
      upper.castShadow = true;
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.28, 0);
      shoulder.add(elbow);

      const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.18, 6, 10), this.hoodMat);
      fore.position.y = -0.12;
      fore.castShadow = true;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 10), skinMat);
      hand.position.y = -0.26;
      elbow.add(fore, hand);

      return { shoulder, elbow };
    };

    const lArm = createArm(-0.275);
    this.leftShoulder = lArm.shoulder;
    this.leftElbow = lArm.elbow;
    const rArm = createArm(0.275);
    this.rightShoulder = rArm.shoulder;
    this.rightElbow = rArm.elbow;
    this.torsoGroup.add(this.leftShoulder, this.rightShoulder);

    // 3D KONDEE420 Shopping Bag hanging from right hand
    this.shoppingBag = new THREE.Group();
    const bagBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.28, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.42 })
    );
    bagBody.position.y = -0.19;
    bagBody.castShadow = true;
    const bagLogo = new THREE.Mesh(
      new THREE.PlaneGeometry(0.16, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xfde68a })
    );
    bagLogo.position.set(0, -0.18, 0.062);
    const bagHandle = new THREE.Mesh(
      new THREE.TorusGeometry(0.055, 0.012, 6, 12, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    bagHandle.position.y = -0.05;
    this.shoppingBag.add(bagBody, bagLogo, bagHandle);
    this.shoppingBag.position.set(0.02, -0.27, 0.03);
    this.shoppingBag.visible = false;
    this.rightElbow.add(this.shoppingBag);

    // Neck + Expressive Head
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.1, 10), skinMat);
    neck.position.y = 0.58;
    this.torsoGroup.add(neck);

    this.headGroup.position.set(0, 0.78, 0);
    this.torsoGroup.add(this.headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 20, 20), skinMat);
    head.scale.set(0.96, 1.03, 0.98);
    head.castShadow = true;
    this.headGroup.add(head);

    // Stylized hair base
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.218, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 })
    );
    hair.position.set(0, 0.02, -0.02);
    hair.rotation.x = -0.2;
    this.headGroup.add(hair);

    // Blinking expressive eyes
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const eyeGeo = new THREE.SphereGeometry(0.028, 10, 10);
    this.leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    this.leftEye.position.set(-0.072, 0.01, 0.188);
    this.rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    this.rightEye.position.set(0.072, 0.01, 0.188);

    // Friendly smile
    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(0.035, 0.008, 6, 12, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0x9a3412 })
    );
    smile.rotation.z = Math.PI;
    smile.position.set(0, -0.065, 0.185);
    this.headGroup.add(this.leftEye, this.rightEye, smile);

    this.headGroup.add(this.hatContainer);
    this.setHat(appearance.hat);

    // Nameplate
    this.nameSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.makePillTexture(
          appearance.roleTag ? `${appearance.roleTag} ${appearance.name}` : appearance.name,
          appearance.roleTag ? '#f59e0b' : '#34d399',
          27
        ),
        transparent: true
      })
    );
    this.nameSprite.scale.set(1.4, 0.3, 1);
    this.nameSprite.position.set(0, 2.22, 0);
    this.root.add(this.nameSprite);

    // Chat bubble
    this.chatSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ transparent: true, opacity: 0 })
    );
    this.chatSprite.scale.set(2.1, 0.48, 1);
    this.chatSprite.position.set(0, 2.62, 0);
    this.root.add(this.chatSprite);
  }

  public setAppearance(appearance: AvatarAppearance) {
    this.jacketMat.color.set(appearance.color);
    this.hoodMat.color.set(appearance.color).multiplyScalar(0.78);
    this.setHat(appearance.hat);
    const mat = this.nameSprite.material as THREE.SpriteMaterial;
    mat.map?.dispose();
    mat.map = this.makePillTexture(
      appearance.roleTag ? `${appearance.roleTag} ${appearance.name}` : appearance.name,
      appearance.roleTag ? '#f59e0b' : '#34d399',
      27
    );
    mat.needsUpdate = true;
  }

  public setHat(hat: number) {
    while (this.hatContainer.children.length > 0) {
      this.hatContainer.remove(this.hatContainer.children[0]);
    }
    if (hat === 0) {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.225, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0x14532d })
      );
      cap.position.y = 0.04;
      const brim = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.028, 0.2),
        new THREE.MeshStandardMaterial({ color: 0x10b981 })
      );
      brim.position.set(0, 0.055, 0.16);
      this.hatContainer.add(cap, brim);
    } else if (hat === 1) {
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.08, 0.1),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0284c7,
          emissiveIntensity: 0.7,
          metalness: 0.8,
          roughness: 0.15
        })
      );
      visor.position.set(0, 0.02, 0.18);
      this.hatContainer.add(visor);
    } else if (hat === 2) {
      const crown = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.15, 0.16, 6),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.18 })
      );
      crown.position.y = 0.24;
      this.hatContainer.add(crown);
    } else {
      const brim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.29, 0.34, 0.045, 16),
        new THREE.MeshStandardMaterial({ color: 0x7c3aed })
      );
      brim.position.y = 0.13;
      const top = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.21, 0.14, 16),
        new THREE.MeshStandardMaterial({ color: 0x6d28d9 })
      );
      top.position.y = 0.21;
      this.hatContainer.add(brim, top);
    }
  }

  public setHasBag(hasBag: boolean) {
    this.shoppingBag.visible = hasBag;
  }

  public showChatBubble(text: string) {
    const mat = this.chatSprite.material as THREE.SpriteMaterial;
    mat.map?.dispose();
    mat.map = this.makePillTexture(text, '#38bdf8', 29, 560, 124);
    mat.opacity = 1;
    mat.needsUpdate = true;
    this.chatHideAt = performance.now() + 4500;
  }

  public update(dt: number, speed: number, sitting: boolean, inAir: boolean, turnLean: number, time: number) {
    const lerpRate = Math.min(1, dt * 11);
    this.sitBlend = THREE.MathUtils.lerp(this.sitBlend, sitting ? 1 : 0, lerpRate);
    this.airBlend = THREE.MathUtils.lerp(this.airBlend, inAir ? 1 : 0, lerpRate);

    // Blinking eyes
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.isBlinking = !this.isBlinking;
      this.blinkTimer = this.isBlinking ? 0.12 : 2.4 + Math.random() * 2.5;
    }
    const eyeScaleY = this.isBlinking ? 0.12 : 1.0;
    this.leftEye.scale.y = THREE.MathUtils.lerp(this.leftEye.scale.y, eyeScaleY, Math.min(1, dt * 28));
    this.rightEye.scale.y = this.leftEye.scale.y;

    if (inAir && !sitting) {
      // Dynamic mid-air jump pose (knees tucked, arms slightly out!)
      this.leftHip.rotation.x = THREE.MathUtils.lerp(this.leftHip.rotation.x, -0.55, lerpRate);
      this.rightHip.rotation.x = THREE.MathUtils.lerp(this.rightHip.rotation.x, -0.35, lerpRate);
      this.leftKnee.rotation.x = THREE.MathUtils.lerp(this.leftKnee.rotation.x, 0.95, lerpRate);
      this.rightKnee.rotation.x = THREE.MathUtils.lerp(this.rightKnee.rotation.x, 0.75, lerpRate);
      this.leftShoulder.rotation.x = THREE.MathUtils.lerp(this.leftShoulder.rotation.x, -0.5, lerpRate);
      this.leftShoulder.rotation.z = THREE.MathUtils.lerp(this.leftShoulder.rotation.z, -0.35, lerpRate);
      this.rightShoulder.rotation.x = THREE.MathUtils.lerp(this.rightShoulder.rotation.x, -0.4, lerpRate);
      this.rightShoulder.rotation.z = THREE.MathUtils.lerp(this.rightShoulder.rotation.z, 0.35, lerpRate);
      this.torsoGroup.rotation.x = THREE.MathUtils.lerp(this.torsoGroup.rotation.x, 0.14, lerpRate);
    } else if (sitting) {
      // Relaxed Sofa Sitting Pose (thighs forward, knees bent 90 deg, leaning back comfortably!)
      this.hips.position.y = THREE.MathUtils.lerp(this.hips.position.y, 0.56, lerpRate);
      this.leftHip.rotation.x = THREE.MathUtils.lerp(this.leftHip.rotation.x, -1.48, lerpRate);
      this.rightHip.rotation.x = THREE.MathUtils.lerp(this.rightHip.rotation.x, -1.48, lerpRate);
      this.leftKnee.rotation.x = THREE.MathUtils.lerp(this.leftKnee.rotation.x, 1.42, lerpRate);
      this.rightKnee.rotation.x = THREE.MathUtils.lerp(this.rightKnee.rotation.x, 1.42, lerpRate);
      this.torsoGroup.rotation.x = THREE.MathUtils.lerp(this.torsoGroup.rotation.x, -0.1, lerpRate);
      this.torsoGroup.rotation.z = THREE.MathUtils.lerp(this.torsoGroup.rotation.z, 0, lerpRate);
      this.leftShoulder.rotation.x = THREE.MathUtils.lerp(this.leftShoulder.rotation.x, -0.35, lerpRate);
      this.leftShoulder.rotation.z = THREE.MathUtils.lerp(this.leftShoulder.rotation.z, -0.14, lerpRate);
      this.leftElbow.rotation.x = THREE.MathUtils.lerp(this.leftElbow.rotation.x, -0.55, lerpRate);
      this.rightShoulder.rotation.x = THREE.MathUtils.lerp(this.rightShoulder.rotation.x, -0.35, lerpRate);
      this.rightShoulder.rotation.z = THREE.MathUtils.lerp(this.rightShoulder.rotation.z, 0.14, lerpRate);
      this.rightElbow.rotation.x = THREE.MathUtils.lerp(this.rightElbow.rotation.x, -0.55, lerpRate);
      this.headGroup.rotation.y = Math.sin(time * 0.9) * 0.18;
    } else if (speed > 0.2) {
      // Natural Walk / Run Stride Cycle with knee bend, elbow bend, hip bounce & forward lean!
      const isRun = speed > 7.5;
      const freq = isRun ? 12.5 : 8.8;
      const amp = isRun ? 0.85 : 0.58;
      this.walkPhase += dt * freq;

      const sinP = Math.sin(this.walkPhase);
      const cosP = Math.cos(this.walkPhase);

      // Hip vertical bounce + subtle side-to-side sway
      this.hips.position.y = 0.88 + Math.abs(sinP) * (isRun ? 0.085 : 0.05);
      this.hips.rotation.y = sinP * 0.08;

      // Legs with natural knee flexion on back-swing and lift
      this.leftHip.rotation.x = sinP * amp;
      this.rightHip.rotation.x = -sinP * amp;
      this.leftKnee.rotation.x = Math.max(0.08, -cosP * (isRun ? 1.05 : 0.72) + 0.25);
      this.rightKnee.rotation.x = Math.max(0.08, cosP * (isRun ? 1.05 : 0.72) + 0.25);

      // Arms counter-swinging with elbow bend
      this.leftShoulder.rotation.x = -sinP * amp * 0.8;
      this.leftShoulder.rotation.z = THREE.MathUtils.lerp(this.leftShoulder.rotation.z, -0.06, lerpRate);
      this.leftElbow.rotation.x = -0.35 - Math.max(0, -sinP) * (isRun ? 0.75 : 0.4);

      if (this.shoppingBag.visible) {
        this.rightShoulder.rotation.x = THREE.MathUtils.lerp(this.rightShoulder.rotation.x, -0.18, lerpRate);
        this.rightElbow.rotation.x = THREE.MathUtils.lerp(this.rightElbow.rotation.x, -0.25, lerpRate);
      } else {
        this.rightShoulder.rotation.x = sinP * amp * 0.8;
        this.rightElbow.rotation.x = -0.35 - Math.max(0, sinP) * (isRun ? 0.75 : 0.4);
      }
      this.rightShoulder.rotation.z = THREE.MathUtils.lerp(this.rightShoulder.rotation.z, 0.06, lerpRate);

      // Forward momentum lean + banking into turns
      this.torsoGroup.rotation.x = THREE.MathUtils.lerp(this.torsoGroup.rotation.x, isRun ? 0.16 : 0.07, lerpRate);
      this.torsoGroup.rotation.z = THREE.MathUtils.lerp(this.torsoGroup.rotation.z, THREE.MathUtils.clamp(turnLean, -0.18, 0.18), lerpRate);
      this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, 0, lerpRate);
    } else {
      // Relaxed Breathing Idle
      this.hips.position.y = THREE.MathUtils.lerp(this.hips.position.y, 0.88 + Math.sin(time * 2.2) * 0.015, lerpRate);
      this.hips.rotation.y = THREE.MathUtils.lerp(this.hips.rotation.y, 0, lerpRate);
      this.leftHip.rotation.x = THREE.MathUtils.lerp(this.leftHip.rotation.x, 0, lerpRate);
      this.rightHip.rotation.x = THREE.MathUtils.lerp(this.rightHip.rotation.x, 0, lerpRate);
      this.leftKnee.rotation.x = THREE.MathUtils.lerp(this.leftKnee.rotation.x, 0.06, lerpRate);
      this.rightKnee.rotation.x = THREE.MathUtils.lerp(this.rightKnee.rotation.x, 0.06, lerpRate);

      this.leftShoulder.rotation.x = THREE.MathUtils.lerp(this.leftShoulder.rotation.x, Math.sin(time * 1.8) * 0.04, lerpRate);
      this.leftShoulder.rotation.z = THREE.MathUtils.lerp(this.leftShoulder.rotation.z, -0.08, lerpRate);
      this.leftElbow.rotation.x = THREE.MathUtils.lerp(this.leftElbow.rotation.x, -0.15, lerpRate);

      this.rightShoulder.rotation.x = THREE.MathUtils.lerp(this.rightShoulder.rotation.x, -Math.sin(time * 1.8) * 0.04, lerpRate);
      this.rightShoulder.rotation.z = THREE.MathUtils.lerp(this.rightShoulder.rotation.z, 0.08, lerpRate);
      this.rightElbow.rotation.x = THREE.MathUtils.lerp(this.rightElbow.rotation.x, -0.15, lerpRate);

      this.torsoGroup.rotation.x = THREE.MathUtils.lerp(this.torsoGroup.rotation.x, 0, lerpRate);
      this.torsoGroup.rotation.z = THREE.MathUtils.lerp(this.torsoGroup.rotation.z, 0, lerpRate);
      this.headGroup.rotation.y = Math.sin(time * 0.8) * 0.14;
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
    height = 104
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = 'rgba(15, 23, 35, 0.9)';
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
