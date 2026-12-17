import * as THREE from 'three';
import type { DesktopItem, TvState, WallpaperThemeId } from '../types/desktop';
import { INITIAL_TV_STATE, WORKSPACE_ROOMS } from '../data/initialDesktop';
import {
  createContactShadowTexture,
  createDesktopSurfaceTexture,
  createObjectBodyTexture,
  DeskClockRenderer,
  TvScreenRenderer,
} from './textures';

interface ItemVisual {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  bodyMat: THREE.MeshStandardMaterial;
  highlightTimer: number;
  item: DesktopItem;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

const _dummy = new THREE.Object3D();

export class DesktopEnvironment {
  public group: THREE.Group;
  public itemsGroup: THREE.Group;
  public tvScreen: TvScreenRenderer;
  public deskClock: DeskClockRenderer;

  private deskSurfaceMat: THREE.MeshStandardMaterial;
  private rugMat: THREE.MeshStandardMaterial;
  private skyMat: THREE.ShaderMaterial;
  private tvScreenMat: THREE.MeshStandardMaterial;
  private lampBulbMat: THREE.MeshStandardMaterial;
  private lampPointLight: THREE.PointLight;
  private dustInstanced: THREE.InstancedMesh;
  private dustSeeds: Array<{ x: number; y: number; z: number; speed: number; phase: number }> = [];

  private roomPropGroups = new Map<WallpaperThemeId, THREE.Group>();
  private activeRoomId: WallpaperThemeId = 'desktop_hood';

  private itemVisuals = new Map<string, ItemVisual>();
  private burstPool: BurstParticle[] = [];
  private maxAnisotropy: number;
  private contactShadowTex: THREE.CanvasTexture;

  constructor(maxAnisotropy: number) {
    this.maxAnisotropy = maxAnisotropy;
    this.group = new THREE.Group();
    this.itemsGroup = new THREE.Group();
    this.group.add(this.itemsGroup);

    this.contactShadowTex = createContactShadowTexture();
    this.tvScreen = new TvScreenRenderer(maxAnisotropy);
    this.tvScreen.update(0, INITIAL_TV_STATE);
    this.deskClock = new DeskClockRenderer(maxAnisotropy);

    // 1. Open Atmospheric Sky Dome
    const skyGeo = new THREE.SphereGeometry(55, 32, 20);
    const defaultRoom = WORKSPACE_ROOMS.desktop_hood;
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color(defaultRoom.skyTop) },
        uBottom: { value: new THREE.Color(defaultRoom.skyBottom) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uBottom;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp((vWorldPos.y + 4.0) / 36.0, 0.0, 1.0);
          vec3 col = mix(uBottom, uTop, smoothstep(0.0, 1.0, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.group.add(new THREE.Mesh(skyGeo, this.skyMat));

    // 2. Floating PC Desktop Stage (Top surface at y = 0)
    const deskTex = createDesktopSurfaceTexture(
      defaultRoom.deskColor,
      defaultRoom.gridColor,
      maxAnisotropy
    );
    this.deskSurfaceMat = new THREE.MeshStandardMaterial({
      map: deskTex,
      roughness: 0.58,
      metalness: 0.25,
    });
    const deskPlate = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.24, 8.6), this.deskSurfaceMat);
    deskPlate.position.set(0, -0.12, 0);
    deskPlate.receiveShadow = true;
    this.group.add(deskPlate);

    const rimMat = new THREE.MeshStandardMaterial({
      color: 0x2a3142,
      roughness: 0.22,
      metalness: 0.88,
    });
    const frontRail = new THREE.Mesh(new THREE.BoxGeometry(13.0, 0.28, 0.14), rimMat);
    frontRail.position.set(0, -0.11, 4.35);
    const backRail = new THREE.Mesh(new THREE.BoxGeometry(13.0, 0.28, 0.14), rimMat);
    backRail.position.set(0, -0.11, -4.35);
    const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 8.84), rimMat);
    leftRail.position.set(-6.45, -0.11, 0);
    const rightRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 8.84), rimMat);
    rightRail.position.set(6.45, -0.11, 0);
    this.group.add(frontRail, backRail, leftRail, rightRail);

    // 3. Marin's Browser TV Lounge Corner (Right side of desktop)
    const loungeGroup = new THREE.Group();
    loungeGroup.position.set(3.2, 0, -0.5);
    this.group.add(loungeGroup);

    this.rugMat = new THREE.MeshStandardMaterial({
      color: defaultRoom.rugColor,
      roughness: 0.94,
      metalness: 0.0,
    });
    const rug = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.2, 0.03, 40), this.rugMat);
    rug.position.set(0, 0.02, 0.45);
    rug.receiveShadow = true;
    loungeGroup.add(rug);

    const rugBorder = new THREE.Mesh(
      new THREE.TorusGeometry(2.08, 0.025, 8, 48),
      new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.8 })
    );
    rugBorder.rotation.x = Math.PI / 2;
    rugBorder.position.set(0, 0.038, 0.45);
    loungeGroup.add(rugBorder);

    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x3b2a22,
      roughness: 0.65,
      metalness: 0.05,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xd4d4d8,
      roughness: 0.18,
      metalness: 0.92,
    });
    const credenzaBody = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.34, 0.68), woodMat);
    credenzaBody.position.set(0, 0.31, -0.75);
    credenzaBody.castShadow = true;
    credenzaBody.receiveShadow = true;
    loungeGroup.add(credenzaBody);

    for (const lx of [-1.02, 1.02]) {
      for (const lz of [-0.25, 0.25]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.16, 10), chromeMat);
        leg.position.set(lx, 0.08, -0.75 + lz);
        loungeGroup.add(leg);
      }
    }

    const tvStandNeck = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.12), chromeMat);
    tvStandNeck.position.set(0, 0.56, -0.78);
    const tvBezel = new THREE.Mesh(
      new THREE.BoxGeometry(2.32, 1.38, 0.09),
      new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.32, metalness: 0.65 })
    );
    tvBezel.position.set(0, 1.31, -0.75);
    tvBezel.castShadow = true;
    loungeGroup.add(tvStandNeck, tvBezel);

    this.tvScreenMat = new THREE.MeshStandardMaterial({
      map: this.tvScreen.texture,
      emissiveMap: this.tvScreen.texture,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.92,
      roughness: 0.18,
      metalness: 0.05,
    });
    const tvDisplay = new THREE.Mesh(new THREE.PlaneGeometry(2.16, 1.24), this.tvScreenMat);
    tvDisplay.position.set(0, 1.31, -0.698);
    tvDisplay.layers.enable(1);
    tvDisplay.userData.desktopItemId = 'tv-lounge';
    loungeGroup.add(tvDisplay);

    const tvHit = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 1.7, 0.95),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    tvHit.position.set(0, 0.98, -0.75);
    tvHit.layers.enable(1);
    tvHit.userData.desktopItemId = 'tv-lounge';
    loungeGroup.add(tvHit);

    const beanbagMat = new THREE.MeshStandardMaterial({
      color: 0xfb7185,
      roughness: 0.9,
      metalness: 0.02,
    });
    const beanBase = new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 16), beanbagMat);
    beanBase.scale.set(1.15, 0.56, 1.1);
    beanBase.position.set(-0.65, 0.25, 1.15);
    beanBase.castShadow = true;
    const beanBack = new THREE.Mesh(new THREE.SphereGeometry(0.45, 18, 14), beanbagMat);
    beanBack.scale.set(1.05, 0.85, 0.68);
    beanBack.position.set(-0.78, 0.54, 1.48);
    beanBack.castShadow = true;
    loungeGroup.add(beanBase, beanBack);

    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.04, 18), chromeMat);
    lampBase.position.set(1.62, 0.05, -0.55);
    const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.9, 10), chromeMat);
    lampPole.position.set(1.62, 0.98, -0.55);
    const lampShade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.3, 0.36, 18, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xfbbf24,
        emissiveIntensity: 0.35,
        roughness: 0.7,
        side: THREE.DoubleSide,
      })
    );
    lampShade.position.set(1.62, 1.85, -0.55);
    this.lampBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.8,
    });
    const lampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 12), this.lampBulbMat);
    lampBulb.position.set(1.62, 1.8, -0.55);
    this.lampPointLight = new THREE.PointLight(0xfbbf24, 1.6, 5.5, 1.6);
    this.lampPointLight.position.set(1.5, 1.72, -0.45);
    loungeGroup.add(lampBase, lampPole, lampShade, lampBulb, this.lampPointLight);

    // 4. Build 6 Switchable Room Workspace Prop Groups
    this.buildRoomPropGroups();

    // 5. Instanced Ambient Bokeh Dust Motes
    const dustCount = 44;
    const dustGeo = new THREE.SphereGeometry(0.026, 8, 8);
    const dustMat = new THREE.MeshBasicMaterial({
      color: 0xfda4af,
      transparent: true,
      opacity: 0.4,
    });
    this.dustInstanced = new THREE.InstancedMesh(dustGeo, dustMat, dustCount);
    this.dustInstanced.frustumCulled = false;
    for (let i = 0; i < dustCount; i++) {
      const seed = {
        x: (Math.random() - 0.5) * 12.2,
        y: 0.4 + Math.random() * 3.2,
        z: (Math.random() - 0.5) * 8.0,
        speed: 0.25 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
      };
      this.dustSeeds.push(seed);
      _dummy.position.set(seed.x, seed.y, seed.z);
      _dummy.updateMatrix();
      this.dustInstanced.setMatrixAt(i, _dummy.matrix);
    }
    this.dustInstanced.computeBoundingSphere();
    this.group.add(this.dustInstanced);

    // 6. Pre-allocate Sparkle Burst Particle Pool
    const burstGeo = new THREE.OctahedronGeometry(0.055, 0);
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xf43f5e : 0xfbbf24,
        transparent: true,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(burstGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.burstPool.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
      });
    }
  }

  private buildRoomPropGroups() {
    const darkMetal = new THREE.MeshStandardMaterial({
      color: 0x1e2433,
      roughness: 0.35,
      metalness: 0.75,
    });

    // Room 1: Desktop Hood (clean minimal desk)
    const hoodGroup = new THREE.Group();
    this.roomPropGroups.set('desktop_hood', hoodGroup);
    this.group.add(hoodGroup);

    // Room 2: Cosplay Sewing Atelier (mannequin + fabric rolls + sewing table)
    const atelier = new THREE.Group();
    atelier.position.set(-5.15, 0, -3.1);
    const manBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.05, 16), darkMetal);
    manBase.position.y = 0.04;
    const manPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 10), darkMetal);
    manPole.position.y = 0.58;
    const manBust = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.23, 0.58, 16),
      new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.85 })
    );
    manBust.position.y = 1.25;
    manBust.castShadow = true;
    const roll1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.65, 14),
      new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.8 })
    );
    roll1.rotation.z = Math.PI / 2;
    roll1.position.set(0.85, 0.12, -0.1);
    const roll2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.65, 14),
      new THREE.MeshStandardMaterial({ color: 0xc084fc, roughness: 0.8 })
    );
    roll2.rotation.z = Math.PI / 2;
    roll2.position.set(0.85, 0.12, 0.16);
    atelier.add(manBase, manPole, manBust, roll1, roll2);
    atelier.visible = false;
    this.roomPropGroups.set('cosplay_atelier', atelier);
    this.group.add(atelier);

    // Room 3: Neon Gaming Loft (dual curved monitors + speaker towers)
    const gaming = new THREE.Group();
    gaming.position.set(-0.2, 0, -3.5);
    const deskStand = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 0.65), darkMetal);
    deskStand.position.y = 0.08;
    const monMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.75,
      roughness: 0.2,
    });
    for (const side of [-0.65, 0.65]) {
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.68, 0.05), darkMetal);
      bezel.position.set(side, 0.62, 0);
      bezel.rotation.y = side > 0 ? -0.18 : 0.18;
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.58), monMat);
      scr.position.set(side, 0.62, 0.03);
      scr.rotation.y = side > 0 ? -0.18 : 0.18;
      gaming.add(bezel, scr);
    }
    for (const sx of [-1.75, 1.75]) {
      const spk = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.95, 0.32), darkMetal);
      spk.position.set(sx, 0.5, 0.08);
      const glow = new THREE.Mesh(
        new THREE.TorusGeometry(0.09, 0.02, 8, 20),
        new THREE.MeshBasicMaterial({ color: 0x22d3ee })
      );
      glow.position.set(sx, 0.66, 0.25);
      gaming.add(spk, glow);
    }
    gaming.add(deskStand);
    gaming.visible = false;
    this.roomPropGroups.set('gaming_loft', gaming);
    this.group.add(gaming);

    // Room 4: Sakura Terrace (cherry blossom tree branch + stone lantern)
    const sakura = new THREE.Group();
    sakura.position.set(-5.2, 0, -3.2);
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.18, 2.3, 10),
      new THREE.MeshStandardMaterial({ color: 0x4a2e2b, roughness: 0.9 })
    );
    trunk.position.y = 1.15;
    trunk.rotation.z = -0.12;
    const blossomMat = new THREE.MeshStandardMaterial({
      color: 0xf9a8d4,
      emissive: 0xf472b6,
      emissiveIntensity: 0.25,
      roughness: 0.78,
    });
    const canopy1 = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 12), blossomMat);
    canopy1.position.set(0.25, 2.3, 0.1);
    const canopy2 = new THREE.Mesh(new THREE.SphereGeometry(0.7, 14, 12), blossomMat);
    canopy2.position.set(-0.45, 2.0, -0.2);
    const lanternBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.55, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 })
    );
    lanternBase.position.set(1.3, 0.28, 0.3);
    const lanternGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.22, 0.24),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    lanternGlow.position.set(1.3, 0.65, 0.3);
    sakura.add(trunk, canopy1, canopy2, lanternBase, lanternGlow);
    sakura.visible = false;
    this.roomPropGroups.set('sakura_balcony', sakura);
    this.group.add(sakura);

    // Room 5: Study Library (bookshelf + manga stacks + warm desk mug)
    const library = new THREE.Group();
    library.position.set(-0.5, 0, -3.55);
    const oakMat = new THREE.MeshStandardMaterial({ color: 0x4b3222, roughness: 0.72 });
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.85, 0.45), oakMat);
    shelf.position.y = 0.94;
    shelf.castShadow = true;
    const bookColors = [0xf43f5e, 0x38bdf8, 0xfbbf24, 0x10b981, 0xa855f7];
    for (let i = 0; i < 8; i++) {
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.42, 0.3),
        new THREE.MeshStandardMaterial({ color: bookColors[i % bookColors.length], roughness: 0.7 })
      );
      book.position.set(-0.85 + i * 0.22, 1.38, 0.14);
      library.add(book);
    }
    library.add(shelf);
    library.visible = false;
    this.roomPropGroups.set('study_library', library);
    this.group.add(library);

    // Room 6: Idol Concert Stage (lighting truss + glowing stage ring)
    const stage = new THREE.Group();
    const stageRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.4, 0.055, 10, 48),
      new THREE.MeshBasicMaterial({ color: 0xc084fc })
    );
    stageRing.rotation.x = Math.PI / 2;
    stageRing.position.set(0, 0.03, 0.35);
    const trussLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 8), darkMetal);
    trussLeft.position.set(-2.6, 1.6, -3.1);
    const trussRight = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 8), darkMetal);
    trussRight.position.set(2.6, 1.6, -3.1);
    const trussTop = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.14, 0.14), darkMetal);
    trussTop.position.set(0, 3.2, -3.1);
    stage.add(stageRing, trussLeft, trussRight, trussTop);
    stage.visible = false;
    this.roomPropGroups.set('stage_concert', stage);
    this.group.add(stage);
  }

  public syncDesktopItems(items: DesktopItem[]) {
    const topItems = items.filter((it) => it.parentId === null && it.id !== 'tv-lounge');
    const keepIds = new Set(topItems.map((it) => it.id));

    for (const [id, vis] of this.itemVisuals.entries()) {
      if (!keepIds.has(id)) {
        this.itemsGroup.remove(vis.group);
        vis.bodyMat.map?.dispose();
        vis.bodyMat.dispose();
        this.itemVisuals.delete(id);
      }
    }

    for (const item of topItems) {
      const existing = this.itemVisuals.get(item.id);
      if (existing) {
        existing.item = item;
        existing.group.position.set(item.position[0], 0, item.position[2]);
        if (item.kind !== 'clock') {
          const newTex = createObjectBodyTexture(
            item.name,
            item.kind,
            item.accentColor,
            item.editedBy === 'marin',
            this.maxAnisotropy
          );
          existing.bodyMat.map?.dispose();
          existing.bodyMat.map = newTex;
          existing.bodyMat.needsUpdate = true;
        }
      } else {
        const vis = this.buildItemVisual(item);
        this.itemVisuals.set(item.id, vis);
        this.itemsGroup.add(vis.group);
      }
    }
  }

  private buildItemVisual(item: DesktopItem): ItemVisual {
    const group = new THREE.Group();
    group.position.set(item.position[0], 0, item.position[2]);

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.95),
      new THREE.MeshBasicMaterial({
        map: this.contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.45,
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    group.add(shadow);

    const accent = new THREE.Color(item.accentColor);
    const accentMat = new THREE.MeshStandardMaterial({
      color: accent,
      roughness: 0.35,
      metalness: 0.25,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x1e2433,
      roughness: 0.55,
      metalness: 0.4,
    });
    const paperMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.88,
      metalness: 0.0,
    });

    const ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.47, 32),
      new THREE.MeshBasicMaterial({
        color: accent,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
      })
    );
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.022;
    group.add(ringMesh);

    const modelGroup = new THREE.Group();
    modelGroup.position.y = 0.04;
    group.add(modelGroup);

    let bodyMat: THREE.MeshStandardMaterial;

    if (item.kind === 'clock') {
      // Composite 3D Digital Table Clock displaying real local Date & Time
      bodyMat = new THREE.MeshStandardMaterial({
        map: this.deskClock.texture,
        emissiveMap: this.deskClock.texture,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.88,
        roughness: 0.2,
      });

      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.28), darkMat);
      stand.position.y = 0.03;
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.44, 0.14), darkMat);
      body.position.set(0, 0.28, 0);
      body.rotation.x = -0.18;
      body.castShadow = true;

      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.36), bodyMat);
      face.position.set(0, 0.29, 0.075);
      face.rotation.x = -0.18;

      modelGroup.add(stand, body, face);
    } else {
      const bodyTex = createObjectBodyTexture(
        item.name,
        item.kind,
        item.accentColor,
        item.editedBy === 'marin',
        this.maxAnisotropy
      );
      bodyMat = new THREE.MeshStandardMaterial({
        map: bodyTex,
        roughness: item.kind === 'app' ? 0.22 : 0.72,
        metalness: item.kind === 'app' ? 0.1 : 0.04,
        emissive: item.kind === 'app' ? new THREE.Color(0xffffff) : new THREE.Color(0x000000),
        emissiveMap: item.kind === 'app' ? bodyTex : null,
        emissiveIntensity: item.kind === 'app' ? 0.55 : 0,
      });

      if (item.kind === 'folder') {
        const backCover = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.54, 0.06), accentMat);
        backCover.position.set(0, 0.27, -0.06);
        backCover.castShadow = true;

        const tab = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.06), accentMat);
        tab.position.set(-0.22, 0.56, -0.06);
        tab.castShadow = true;

        const paper1 = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.48, 0.025), paperMat);
        paper1.position.set(0, 0.29, -0.01);
        paper1.rotation.z = 0.04;

        const frontPocket = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.44, 0.06), accentMat);
        frontPocket.position.set(0, 0.22, 0.05);
        frontPocket.rotation.x = 0.14;
        frontPocket.castShadow = true;

        const frontFace = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.42), bodyMat);
        frontFace.position.set(0, 0.224, 0.082);
        frontFace.rotation.x = 0.14;

        modelGroup.add(backCover, tab, paper1, frontPocket, frontFace);
      } else if (item.kind === 'file') {
        const dock = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.24), darkMat);
        dock.position.y = 0.04;
        dock.castShadow = true;

        const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.66, 0.03), paperMat);
        sheet.position.set(0, 0.37, 0);
        sheet.rotation.x = -0.14;
        sheet.castShadow = true;

        const sheetFace = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.64), bodyMat);
        sheetFace.position.set(0, 0.372, 0.017);
        sheetFace.rotation.x = -0.14;

        modelGroup.add(dock, sheet, sheetFace);
      } else {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.1, 24), darkMat);
        base.position.y = 0.05;
        const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.56, 0.07), darkMat);
        screenFrame.position.set(0, 0.4, 0);
        screenFrame.rotation.x = -0.22;
        screenFrame.castShadow = true;

        const screenFace = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.48), bodyMat);
        screenFace.position.set(0, 0.405, 0.038);
        screenFace.rotation.x = -0.22;

        modelGroup.add(base, screenFrame, screenFace);
      }
    }

    const hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.9, 0.95),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.y = 0.45;
    hitMesh.layers.enable(1);
    hitMesh.userData.desktopItemId = item.id;
    group.add(hitMesh);

    return {
      group,
      hitMesh,
      ringMesh,
      bodyMat,
      highlightTimer: 0,
      item,
    };
  }

  public highlightItem(itemId: string) {
    const vis = this.itemVisuals.get(itemId);
    if (vis) {
      vis.highlightTimer = 1.6;
    }
  }

  public spawnBurst(x: number, y: number, z: number) {
    let spawned = 0;
    for (const p of this.burstPool) {
      if (p.life <= 0 && spawned < 8) {
        p.life = 0.95;
        p.maxLife = 0.95;
        p.mesh.visible = true;
        p.mesh.position.set(
          x + (Math.random() - 0.5) * 0.3,
          y,
          z + (Math.random() - 0.5) * 0.3
        );
        p.vel.set(
          (Math.random() - 0.5) * 1.4,
          1.4 + Math.random() * 1.2,
          (Math.random() - 0.5) * 1.4
        );
        spawned++;
      }
    }
  }

  public setTheme(themeId: WallpaperThemeId) {
    this.activeRoomId = themeId;
    const t = WORKSPACE_ROOMS[themeId];
    this.skyMat.uniforms.uTop.value.set(t.skyTop);
    this.skyMat.uniforms.uBottom.value.set(t.skyBottom);
    this.rugMat.color.setHex(t.rugColor);

    const newTex = createDesktopSurfaceTexture(t.deskColor, t.gridColor, this.maxAnisotropy);
    this.deskSurfaceMat.map?.dispose();
    this.deskSurfaceMat.map = newTex;
    this.deskSurfaceMat.needsUpdate = true;

    for (const [id, grp] of this.roomPropGroups.entries()) {
      grp.visible = id === this.activeRoomId;
    }
  }

  public update(delta: number, elapsed: number, tvState: TvState) {
    this.tvScreen.update(elapsed, tvState);
    this.deskClock.update();
    this.tvScreenMat.emissiveIntensity = tvState.isOn ? 0.92 : 0.08;
    this.lampPointLight.intensity = tvState.isOn ? 1.8 : 1.1;
    this.lampBulbMat.emissiveIntensity = tvState.isOn ? 2.0 : 1.1;

    for (const vis of this.itemVisuals.values()) {
      if (vis.highlightTimer > 0) {
        vis.highlightTimer = Math.max(0, vis.highlightTimer - delta);
        const pulse = 1 + Math.sin(elapsed * 14) * 0.08;
        vis.group.scale.setScalar(pulse);
        (vis.ringMesh.material as THREE.MeshBasicMaterial).opacity = 0.75;
      } else {
        vis.group.scale.setScalar(THREE.MathUtils.damp(vis.group.scale.x, 1, 10, delta));
        (vis.ringMesh.material as THREE.MeshBasicMaterial).opacity = 0.22;
      }
    }

    for (let i = 0; i < this.dustSeeds.length; i++) {
      const s = this.dustSeeds[i];
      _dummy.position.set(
        s.x + Math.sin(elapsed * s.speed + s.phase) * 0.25,
        s.y + Math.cos(elapsed * s.speed * 0.8 + s.phase) * 0.18,
        s.z
      );
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      this.dustInstanced.setMatrixAt(i, _dummy.matrix);
    }
    this.dustInstanced.instanceMatrix.needsUpdate = true;

    for (const p of this.burstPool) {
      if (p.life > 0) {
        p.life -= delta;
        p.mesh.position.addScaledVector(p.vel, delta);
        p.mesh.rotation.y += delta * 4;
        const alpha = Math.max(0, p.life / p.maxLife);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = alpha;
        p.mesh.scale.setScalar(0.6 + alpha * 0.7);
        if (p.life <= 0) {
          p.mesh.visible = false;
        }
      }
    }
  }

  public dispose() {
    this.tvScreen.dispose();
    this.deskClock.dispose();
    this.contactShadowTex.dispose();
    this.deskSurfaceMat.map?.dispose();
    this.deskSurfaceMat.dispose();
  }
}
