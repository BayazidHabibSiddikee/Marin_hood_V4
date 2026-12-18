import * as THREE from 'three';
import type {
  DesktopItem,
  PhysicalGameOverlay,
  RoomWallSettings,
  RoomWeatherData,
  TvState,
  WallArtSlotId,
  WallpaperThemeId,
} from '../types/desktop';
import { INITIAL_TV_STATE, WORKSPACE_ROOMS } from '../data/initialDesktop';
import {
  DEFAULT_WALL_SETTINGS,
  getWallFinishPreset,
  getWallFrameStyleOption,
  normalizeWallSettings,
} from '../utils/wallFinishes';
import {
  createContactShadowTexture,
  createCustomGalleryArtTexture,
  createCustomWallTexture,
  createObjectBodyTexture,
  createRoomFloorTexture,
  createRoomWallTexture,
  createWallArtTexture,
  DeskClockRenderer,
  DeskMemoRenderer,
  DeskWeatherRenderer,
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

interface CornerPlantLeaf {
  pivot: THREE.Object3D;
  baseRotX: number;
  baseRotZ: number;
  phase: number;
}

interface CornerPlant {
  x: number;
  z: number;
  phase: number;
  root: THREE.Group;
  foliagePivot: THREE.Group;
  leaves: CornerPlantLeaf[];
  accentMat: THREE.MeshStandardMaterial;
  tiltX: number;
  tiltZ: number;
  velX: number;
  velZ: number;
  excite: number;
  flutterPhase: number;
  burstCooldown: number;
}

interface CustomWallArtVisual {
  slotId: WallArtSlotId;
  root: THREE.Group;
  frameGroup: THREE.Group;
  pinsGroup: THREE.Group;
  lightBarGroup: THREE.Group;
  matMesh: THREE.Mesh;
  artMesh: THREE.Mesh;
  glassMesh: THREE.Mesh;
  frameMat: THREE.MeshStandardMaterial;
  matMat: THREE.MeshStandardMaterial;
  artMat: THREE.MeshStandardMaterial;
  framedArtScale: [number, number];
  posterArtScale: [number, number];
  lastArtKey: string;
}

const _dummy = new THREE.Object3D();
const _marinVel = new THREE.Vector3();

export class DesktopEnvironment {
  public group: THREE.Group;
  public itemsGroup: THREE.Group;
  public tvScreen: TvScreenRenderer;
  public deskClock: DeskClockRenderer;
  public deskWeather: DeskWeatherRenderer;
  public deskMemo: DeskMemoRenderer;

  private deskSurfaceMat: THREE.MeshStandardMaterial;
  private deskRimMat: THREE.MeshStandardMaterial;
  private wallMat: THREE.MeshStandardMaterial;
  private trimMat: THREE.MeshStandardMaterial;
  private coveLedMat: THREE.MeshStandardMaterial;
  private roomShellGroup: THREE.Group;
  private skylineGroup: THREE.Group;
  private rugMat: THREE.MeshStandardMaterial;
  private rugBorderMat: THREE.MeshStandardMaterial;
  private dustMat: THREE.MeshBasicMaterial;
  private skyMesh: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;
  private tvScreenMat: THREE.MeshStandardMaterial;
  private lampBulbMat: THREE.MeshStandardMaterial;
  private lampPointLight: THREE.PointLight;
  private dustInstanced: THREE.InstancedMesh;
  private dustSeeds: Array<{ x: number; y: number; z: number; speed: number; phase: number }> = [];
  private neonGlowMultiplier = 1;
  private neonColorOverride = '';

  private roomPropGroups = new Map<WallpaperThemeId, THREE.Group>();
  private wallArtTextures: THREE.CanvasTexture[] = [];
  private customWallArtSlots = new Map<WallArtSlotId, CustomWallArtVisual>();
  private activeRoomId: WallpaperThemeId = 'desktop_hood';
  private wallSettings: RoomWallSettings = normalizeWallSettings(DEFAULT_WALL_SETTINGS);

  private itemVisuals = new Map<string, ItemVisual>();
  private cornerPlants: CornerPlant[] = [];
  private cornerPlantsGroup: THREE.Group;
  private prevMarinPos = new THREE.Vector3();
  private hasPrevMarinPos = false;
  private burstPool: BurstParticle[] = [];
  private maxAnisotropy: number;
  private contactShadowTex: THREE.CanvasTexture;

  private weatherData: RoomWeatherData | null = null;
  private useFahrenheit = false;
  private weatherOrbMesh: THREE.Mesh | null = null;
  private poolWaterMesh: THREE.Mesh | null = null;
  private poolFloatieMesh: THREE.Mesh | null = null;
  private stoveBurnerMat: THREE.MeshStandardMaterial | null = null;
  private stageLedMat: THREE.MeshStandardMaterial | null = null;
  private gamingRgbMat: THREE.MeshStandardMaterial | null = null;
  private streamRingLight: THREE.Mesh;

  // 3D Physical Game Floor Overlay (Snake / Room Chase / Catch Hearts)
  private gameArenaGroup: THREE.Group;
  private snakeTilePool: THREE.Mesh[] = [];
  private snakeHeadMat: THREE.MeshStandardMaterial;
  private snakeBodyMat: THREE.MeshStandardMaterial;
  private appleMesh: THREE.Group;
  private beaconGroup: THREE.Group;
  private beaconCrystal: THREE.Mesh;
  private activeGameOverlay: PhysicalGameOverlay | null = null;

  constructor(maxAnisotropy: number) {
    this.maxAnisotropy = maxAnisotropy;
    this.group = new THREE.Group();
    this.itemsGroup = new THREE.Group();
    this.group.add(this.itemsGroup);

    this.contactShadowTex = createContactShadowTexture();
    this.tvScreen = new TvScreenRenderer(maxAnisotropy);
    this.tvScreen.update(0, INITIAL_TV_STATE);
    this.deskClock = new DeskClockRenderer(maxAnisotropy);
    this.deskWeather = new DeskWeatherRenderer(maxAnisotropy);
    this.deskMemo = new DeskMemoRenderer(maxAnisotropy);

    // 1. Open Atmospheric Sky Dome (visible through recessed left window & outdoor openings)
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
    this.skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    this.group.add(this.skyMesh);

    // 2. Architectural Room Floor Stage (Top surface at y = 0, clickable for Go-Anywhere walking)
    const floorTex = createRoomFloorTexture(
      'desktop_hood',
      defaultRoom.deskColor,
      defaultRoom.gridColor,
      maxAnisotropy
    );
    this.deskSurfaceMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.62,
      metalness: 0.08,
    });
    const deskPlate = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.24, 8.6), this.deskSurfaceMat);
    deskPlate.position.set(0, -0.12, 0);
    deskPlate.receiveShadow = true;
    deskPlate.layers.enable(1);
    deskPlate.userData.desktopFloor = true;
    this.group.add(deskPlate);

    this.deskRimMat = new THREE.MeshStandardMaterial({
      color: 0x262938,
      emissive: new THREE.Color(defaultRoom.rimLight),
      emissiveIntensity: 0.22,
      roughness: 0.35,
      metalness: 0.65,
    });
    const frontRail = new THREE.Mesh(new THREE.BoxGeometry(13.24, 0.26, 0.16), this.deskRimMat);
    frontRail.position.set(0, -0.12, 4.38);
    const backRail = new THREE.Mesh(new THREE.BoxGeometry(13.24, 0.26, 0.16), this.deskRimMat);
    backRail.position.set(0, -0.12, -4.38);
    const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 8.92), this.deskRimMat);
    leftRail.position.set(-6.48, -0.12, 0);
    const rightRail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 8.92), this.deskRimMat);
    rightRail.position.set(6.48, -0.12, 0);
    this.group.add(frontRail, backRail, leftRail, rightRail);

    // 2B. Real Enclosed Architectural Walls, Baseboards, Window, Door & Ceiling Soffit
    const wallTex = createRoomWallTexture('desktop_hood', maxAnisotropy);
    this.wallMat = new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.84,
      metalness: 0.04,
    });
    this.trimMat = new THREE.MeshStandardMaterial({
      color: 0x3b354a,
      roughness: 0.48,
      metalness: 0.12,
    });
    this.coveLedMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(defaultRoom.rimLight),
      emissive: new THREE.Color(defaultRoom.rimLight),
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });
    this.roomShellGroup = new THREE.Group();
    this.skylineGroup = new THREE.Group();
    this.buildArchitecturalRoomShell();
    this.buildCustomWallArtSlots();
    this.applyWallArtSettings();
    this.group.add(this.roomShellGroup, this.skylineGroup);

    // 3. Marin's Browser TV & Stream Lounge Corner (Right side of desktop)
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

    this.rugBorderMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xf43f5e,
      emissiveIntensity: 0.4,
      roughness: 0.55,
    });
    const rugBorder = new THREE.Mesh(
      new THREE.TorusGeometry(2.08, 0.025, 8, 48),
      this.rugBorderMat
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

    // Live Stream Ring Light Rig (visible when streaming)
    this.streamRingLight = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.03, 12, 32),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e })
    );
    this.streamRingLight.position.set(0.95, 1.65, 1.25);
    this.streamRingLight.rotation.y = -0.55;
    this.streamRingLight.visible = false;
    this.group.add(this.streamRingLight);

    // 4. Build 9 Switchable Room Workspace Prop Groups & Interactive Corner Potted Plants
    this.buildRoomPropGroups();
    this.cornerPlantsGroup = new THREE.Group();
    this.group.add(this.cornerPlantsGroup);
    this.buildCornerPlants();

    // 5. Instanced Ambient Bokeh Dust Motes
    const dustCount = 44;
    const dustGeo = new THREE.SphereGeometry(0.026, 8, 8);
    this.dustMat = new THREE.MeshBasicMaterial({
      color: 0xfda4af,
      transparent: true,
      opacity: 0.4,
    });
    this.dustInstanced = new THREE.InstancedMesh(dustGeo, this.dustMat, dustCount);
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

    // 7. 3D Physical Game Arena Overlay
    this.gameArenaGroup = new THREE.Group();
    this.gameArenaGroup.visible = false;
    this.group.add(this.gameArenaGroup);

    this.snakeHeadMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.75,
      roughness: 0.25,
    });
    this.snakeBodyMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x059669,
      emissiveIntensity: 0.55,
      roughness: 0.3,
    });
    const tileGeo = new THREE.BoxGeometry(0.62, 0.14, 0.62);
    for (let i = 0; i < 48; i++) {
      const m = new THREE.Mesh(tileGeo, i === 0 ? this.snakeHeadMat : this.snakeBodyMat);
      m.visible = false;
      m.castShadow = true;
      this.gameArenaGroup.add(m);
      this.snakeTilePool.push(m);
    }

    this.appleMesh = new THREE.Group();
    const appleOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 16, 16),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.85,
        roughness: 0.2,
      })
    );
    const appleHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.03, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    appleHalo.rotation.x = Math.PI / 2;
    appleHalo.position.y = -0.18;
    this.appleMesh.add(appleOrb, appleHalo);
    this.appleMesh.visible = false;
    this.gameArenaGroup.add(this.appleMesh);

    this.beaconGroup = new THREE.Group();
    const beaconRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.045, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    beaconRing.rotation.x = Math.PI / 2;
    beaconRing.position.y = 0.06;
    this.beaconCrystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.26, 0),
      new THREE.MeshStandardMaterial({
        color: 0xf472b6,
        emissive: 0xec4899,
        emissiveIntensity: 0.9,
        roughness: 0.15,
      })
    );
    this.beaconCrystal.position.y = 0.58;
    this.beaconGroup.add(beaconRing, this.beaconCrystal);
    this.beaconGroup.visible = false;
    this.gameArenaGroup.add(this.beaconGroup);
  }

  private buildArchitecturalRoomShell() {
    const shell = this.roomShellGroup;
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd9b878,
      roughness: 0.26,
      metalness: 0.88,
    });
    const doorWoodMat = new THREE.MeshStandardMaterial({
      color: 0x4b3328,
      roughness: 0.58,
      metalness: 0.06,
    });
    const curtainMat = new THREE.MeshStandardMaterial({
      color: 0xe6d5dc,
      roughness: 0.9,
      metalness: 0.0,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xbbe8ff,
      roughness: 0.06,
      metalness: 0.22,
      transparent: true,
      opacity: 0.16,
    });
    const soffitMat = new THREE.MeshStandardMaterial({
      color: 0x1c1d29,
      roughness: 0.72,
      metalness: 0.1,
    });

    // 1. Back Wall (z = -4.41, inner face z = -4.30)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(13.24, 4.5, 0.22), this.wallMat);
    backWall.position.set(0, 2.25, -4.41);
    backWall.receiveShadow = true;
    shell.add(backWall);

    // 2. Right Wall (x = +6.51, inner face x = +6.40)
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.5, 8.82), this.wallMat);
    rightWall.position.set(6.51, 2.25, 0);
    rightWall.receiveShadow = true;
    shell.add(rightWall);

    // 3. Left Wall with Real Recessed Window Opening (z in [-1.6, 1.4], y in [1.1, 3.35])
    const leftBottom = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.1, 8.82), this.wallMat);
    leftBottom.position.set(-6.51, 0.55, 0);
    leftBottom.receiveShadow = true;

    const leftTop = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.15, 8.82), this.wallMat);
    leftTop.position.set(-6.51, 3.925, 0);
    leftTop.receiveShadow = true;

    const leftBackPier = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.25, 2.81), this.wallMat);
    leftBackPier.position.set(-6.51, 2.225, -3.005);
    leftBackPier.receiveShadow = true;

    const leftFrontPier = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.25, 3.01), this.wallMat);
    leftFrontPier.position.set(-6.51, 2.225, 2.905);
    leftFrontPier.receiveShadow = true;

    shell.add(leftBottom, leftTop, leftBackPier, leftFrontPier);

    // Window Casing, Sill, Mullions, Glass & Draped Curtains
    const winGroup = new THREE.Group();
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 3.16), this.trimMat);
    sill.position.set(-6.41, 1.12, -0.1);
    const headerFrame = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.09, 3.12), this.trimMat);
    headerFrame.position.set(-6.46, 3.33, -0.1);
    for (const wz of [-1.58, 1.38]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.25, 0.08), this.trimMat);
      jamb.position.set(-6.46, 2.225, wz);
      winGroup.add(jamb);
    }
    const centerMullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.18, 0.06), this.trimMat);
    centerMullion.position.set(-6.48, 2.22, -0.1);
    const transomMullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 2.92), this.trimMat);
    transomMullion.position.set(-6.48, 2.68, -0.1);

    const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(2.92, 2.18), glassMat);
    glassPane.rotation.y = Math.PI / 2;
    glassPane.position.set(-6.49, 2.22, -0.1);

    // Curtain rod + pleated curtains
    const curtainRod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 3.65, 10), brassMat);
    curtainRod.rotation.x = Math.PI / 2;
    curtainRod.position.set(-6.28, 3.55, -0.1);
    for (const cz of [-1.62, 1.42]) {
      for (let p = 0; p < 3; p++) {
        const pleat = new THREE.Mesh(
          new THREE.CylinderGeometry(0.075, 0.09, 2.95, 10),
          curtainMat
        );
        pleat.position.set(-6.27, 2.04, cz + (p - 1) * 0.11);
        pleat.castShadow = true;
        winGroup.add(pleat);
      }
    }

    // Small potted succulent + ceramic mug on the windowsill
    const sillPot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.065, 0.12, 12),
      new THREE.MeshStandardMaterial({ color: 0xe7d8c9, roughness: 0.75 })
    );
    sillPot.position.set(-6.34, 1.22, 0.55);
    const sillPlant = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 })
    );
    sillPlant.scale.set(1, 0.78, 1);
    sillPlant.position.set(-6.34, 1.32, 0.55);

    winGroup.add(sill, headerFrame, centerMullion, transomMullion, glassPane, curtainRod, sillPot, sillPlant);
    shell.add(winGroup);

    // 4. Interior Paneled Door on Right Wall (z = 2.25)
    const doorGroup = new THREE.Group();
    doorGroup.position.set(6.39, 0, 2.25);
    const doorFrameTop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 1.24), this.trimMat);
    doorFrameTop.position.set(0, 2.42, 0);
    for (const dz of [-0.57, 0.57]) {
      const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.42, 0.1), this.trimMat);
      sideTrim.position.set(0, 1.21, dz);
      doorGroup.add(sideTrim);
    }
    const doorSlab = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.36, 1.04), doorWoodMat);
    doorSlab.position.set(0.01, 1.18, 0);
    for (const py of [0.68, 1.68]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.72, 0.74), this.trimMat);
      panel.position.set(-0.02, py, 0);
      doorGroup.add(panel);
    }
    const doorHandlePlate = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.16, 0.05), brassMat);
    doorHandlePlate.position.set(-0.025, 1.06, -0.4);
    const doorLever = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.026, 0.12), brassMat);
    doorLever.position.set(-0.055, 1.08, -0.36);
    doorGroup.add(doorFrameTop, doorSlab, doorHandlePlate, doorLever);
    shell.add(doorGroup);

    // 5. Continuous Baseboards, Crown Molding, Corner Pilasters & LED Cove Strip
    const backBase = new THREE.Mesh(new THREE.BoxGeometry(12.84, 0.16, 0.05), this.trimMat);
    backBase.position.set(0, 0.08, -4.275);
    const leftBase = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 8.64), this.trimMat);
    leftBase.position.set(-6.375, 0.08, 0);
    const rightBase = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 8.64), this.trimMat);
    rightBase.position.set(6.375, 0.08, 0);

    const backCrown = new THREE.Mesh(new THREE.BoxGeometry(12.9, 0.18, 0.12), this.trimMat);
    backCrown.position.set(0, 4.41, -4.24);
    const leftCrown = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 8.66), this.trimMat);
    leftCrown.position.set(-6.34, 4.41, 0);
    const rightCrown = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 8.66), this.trimMat);
    rightCrown.position.set(6.34, 4.41, 0);

    const backLed = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.035, 0.035), this.coveLedMat);
    backLed.position.set(0, 4.3, -4.24);
    const leftLed = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 8.4), this.coveLedMat);
    leftLed.position.set(-6.34, 4.3, 0);
    const rightLed = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 8.4), this.coveLedMat);
    rightLed.position.set(6.34, 4.3, 0);

    // Architectural Corner & Front-Cutaway Columns
    for (const cx of [-6.36, 6.36]) {
      const backPilaster = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.5, 0.16), this.trimMat);
      backPilaster.position.set(cx, 2.25, -4.26);
      const frontCap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.5, 0.24), this.trimMat);
      frontCap.position.set(cx > 0 ? 6.51 : -6.51, 2.25, 4.36);
      shell.add(backPilaster, frontCap);
    }

    // Perimeter Ceiling Soffit Frame (leaves middle open for Overhead Camera)
    const backSoffit = new THREE.Mesh(new THREE.BoxGeometry(13.24, 0.16, 0.68), soffitMat);
    backSoffit.position.set(0, 4.58, -4.18);
    const leftSoffit = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 8.92), soffitMat);
    leftSoffit.position.set(-6.28, 4.58, 0);
    const rightSoffit = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 8.92), soffitMat);
    rightSoffit.position.set(6.28, 4.58, 0);

    // Recessed Downlight Bezels under the Back Soffit
    for (const lx of [-4.0, -1.35, 1.35, 4.0]) {
      const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 14), brassMat);
      bezel.position.set(lx, 4.49, -4.02);
      const lens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.09, 0.02, 12),
        new THREE.MeshBasicMaterial({ color: 0xfffbeb })
      );
      lens.position.set(lx, 4.475, -4.02);
      shell.add(bezel, lens);
    }

    // Warm Wall Sconce Lights flanking Back-Right & Right Wall
    const sconcePositions: Array<[number, number, number]> = [
      [5.4, 2.45, -4.24],
      [6.32, 2.45, 0.45],
    ];
    for (const [sx, sy, sz] of sconcePositions) {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.1), brassMat);
      bracket.position.set(sx, sy, sz);
      const shade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.07, 0.24, 12),
        new THREE.MeshStandardMaterial({
          color: 0xfff7ed,
          emissive: 0xfbbf24,
          emissiveIntensity: 0.75,
          roughness: 0.35,
        })
      );
      shade.position.set(sx + (sx > 6 ? -0.06 : 0), sy + 0.08, sz + (sz < -4 ? 0.06 : 0));
      shell.add(bracket, shade);
    }

    shell.add(
      backBase,
      leftBase,
      rightBase,
      backCrown,
      leftCrown,
      rightCrown,
      backLed,
      leftLed,
      rightLed,
      backSoffit,
      leftSoffit,
      rightSoffit
    );

    // 6. Distant City Skyline visible outside Left Window
    const towerMat = new THREE.MeshStandardMaterial({
      color: 0x0b1020,
      roughness: 0.9,
      metalness: 0.2,
    });
    const litWinMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
    const cyanWinMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const towers: Array<[number, number, number, number, number]> = [
      [-14.5, -5.2, 2.4, 8.5, 2.4],
      [-16.2, -1.6, 2.8, 12.2, 2.8],
      [-13.8, 2.1, 2.1, 7.6, 2.1],
      [-17.4, 5.4, 3.0, 10.4, 2.6],
      [-15.0, -8.5, 2.6, 9.2, 2.6],
    ];
    towers.forEach(([tx, tz, tw, th, td], idx) => {
      const bldg = new THREE.Mesh(new THREE.BoxGeometry(tw, th, td), towerMat);
      bldg.position.set(tx, th / 2 - 2.6, tz);
      this.skylineGroup.add(bldg);
      for (let wy = 0.2; wy < th - 1.2; wy += 0.9) {
        const strip = new THREE.Mesh(
          new THREE.PlaneGeometry(0.14, 0.26),
          (idx + Math.round(wy)) % 2 === 0 ? litWinMat : cyanWinMat
        );
        strip.rotation.y = Math.PI / 2;
        strip.position.set(tx + tw / 2 + 0.02, wy - 1.6, tz + ((idx % 2) - 0.5) * 0.6);
        this.skylineGroup.add(strip);
      }
    });
  }

  private buildCustomWallArtSlots() {
    const slotDefs: Array<{
      id: WallArtSlotId;
      pos: [number, number, number];
      rotY: number;
      artW: number;
      artH: number;
    }> = [
      { id: 'back_right', pos: [4.08, 2.48, -4.29], rotY: 0, artW: 0.78, artH: 0.98 },
      { id: 'right_wall', pos: [6.39, 2.42, -2.05], rotY: -Math.PI / 2, artW: 0.86, artH: 1.08 },
      { id: 'left_wall', pos: [-6.39, 2.42, 2.58], rotY: Math.PI / 2, artW: 0.76, artH: 0.95 },
    ];

    const brassHardwareMat = new THREE.MeshStandardMaterial({
      color: 0xd9b878,
      roughness: 0.24,
      metalness: 0.88,
    });
    const lightBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfde68a,
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });
    const backingMat = new THREE.MeshStandardMaterial({
      color: 0x10131d,
      roughness: 0.82,
      metalness: 0.08,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.08,
      metalness: 0.16,
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
    });

    for (const def of slotDefs) {
      const root = new THREE.Group();
      root.position.set(...def.pos);
      root.rotation.y = def.rotY;

      const matPad = 0.13;
      const railThick = 0.048;
      const innerW = def.artW + matPad;
      const innerH = def.artH + matPad;
      const outerW = innerW + railThick * 2;
      const outerH = innerH + railThick * 2;

      const frameMat = new THREE.MeshStandardMaterial({
        color: 0x191c24,
        roughness: 0.36,
        metalness: 0.55,
      });
      const matMat = new THREE.MeshStandardMaterial({
        color: 0xf4f1ea,
        roughness: 0.88,
        metalness: 0.0,
      });
      const artMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.36,
        metalness: 0.04,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.15,
      });

      // Framed assembly (4 beveled outer rails + recessed backing)
      const frameGroup = new THREE.Group();
      const backing = new THREE.Mesh(
        new THREE.BoxGeometry(outerW - 0.01, outerH - 0.01, 0.022),
        backingMat
      );
      backing.position.z = 0.011;
      backing.castShadow = true;

      const topRail = new THREE.Mesh(
        new THREE.BoxGeometry(outerW, railThick, 0.044),
        frameMat
      );
      topRail.position.set(0, (innerH + railThick) / 2, 0.022);
      topRail.castShadow = true;

      const botRail = new THREE.Mesh(
        new THREE.BoxGeometry(outerW, railThick, 0.044),
        frameMat
      );
      botRail.position.set(0, -(innerH + railThick) / 2, 0.022);
      botRail.castShadow = true;

      const leftRail = new THREE.Mesh(
        new THREE.BoxGeometry(railThick, innerH, 0.044),
        frameMat
      );
      leftRail.position.set(-(innerW + railThick) / 2, 0, 0.022);
      leftRail.castShadow = true;

      const rightRail = new THREE.Mesh(
        new THREE.BoxGeometry(railThick, innerH, 0.044),
        frameMat
      );
      rightRail.position.set((innerW + railThick) / 2, 0, 0.022);
      rightRail.castShadow = true;

      frameGroup.add(backing, topRail, botRail, leftRail, rightRail);

      // Acid-free museum matboard
      const matMesh = new THREE.Mesh(new THREE.PlaneGeometry(innerW, innerH), matMat);
      matMesh.position.z = 0.024;
      matMesh.receiveShadow = true;

      // Artwork canvas plane (scaled cleanly between framed mat opening & full-bleed poster)
      const artMesh = new THREE.Mesh(new THREE.PlaneGeometry(def.artW, def.artH), artMat);
      artMesh.position.z = 0.028;

      // Anti-glare glass overlay
      const glassMesh = new THREE.Mesh(new THREE.PlaneGeometry(innerW, innerH), glassMat);
      glassMesh.position.z = 0.032;

      // Frameless poster corner tacks
      const pinsGroup = new THREE.Group();
      const posterScaleW = outerW / def.artW;
      const posterScaleH = outerH / def.artH;
      const pinOffsets: Array<[number, number]> = [
        [-outerW * 0.46, outerH * 0.46],
        [outerW * 0.46, outerH * 0.46],
        [-outerW * 0.46, -outerH * 0.46],
        [outerW * 0.46, -outerH * 0.46],
      ];
      for (const [px, py] of pinOffsets) {
        const pin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.014, 0.014, 0.014, 12),
          brassHardwareMat
        );
        pin.rotation.x = Math.PI / 2;
        pin.position.set(px, py, 0.034);
        pinsGroup.add(pin);
      }
      pinsGroup.visible = false;

      // Brass picture light bar above the frame
      const lightBarGroup = new THREE.Group();
      const wallMount = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.045, 0.024),
        brassHardwareMat
      );
      wallMount.position.set(0, outerH / 2 + 0.075, 0.012);
      const arm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.01, 0.01, 0.14, 8),
        brassHardwareMat
      );
      arm.rotation.x = Math.PI / 2;
      arm.position.set(0, outerH / 2 + 0.085, 0.08);
      const shadeHood = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, def.artW * 0.56, 12),
        brassHardwareMat
      );
      shadeHood.rotation.z = Math.PI / 2;
      shadeHood.position.set(0, outerH / 2 + 0.085, 0.15);
      const bulbStrip = new THREE.Mesh(
        new THREE.BoxGeometry(def.artW * 0.5, 0.01, 0.014),
        lightBulbMat
      );
      bulbStrip.position.set(0, outerH / 2 + 0.072, 0.15);
      lightBarGroup.add(wallMount, arm, shadeHood, bulbStrip);

      // Raycast hit proxy so hovering/clicking framed art highlights intent
      const hitMesh = new THREE.Mesh(
        new THREE.BoxGeometry(outerW, outerH, 0.06),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitMesh.position.z = 0.03;
      hitMesh.layers.enable(1);
      hitMesh.userData.wallArtSlot = def.id;

      root.add(frameGroup, matMesh, artMesh, glassMesh, pinsGroup, lightBarGroup, hitMesh);
      this.roomShellGroup.add(root);

      this.customWallArtSlots.set(def.id, {
        slotId: def.id,
        root,
        frameGroup,
        pinsGroup,
        lightBarGroup,
        matMesh,
        artMesh,
        glassMesh,
        frameMat,
        matMat,
        artMat,
        framedArtScale: [1, 1],
        posterArtScale: [posterScaleW, posterScaleH],
        lastArtKey: '',
      });
    }
  }

  private createFramedPoster(
    variant:
      | 'shizuku'
      | 'black_lobelia'
      | 'vlog_poster'
      | 'arcade_retro'
      | 'botanical'
      | 'whiteboard'
      | 'moodboard'
      | 'idol_stage',
    width: number,
    height: number,
    frameColor = 0x1e2433
  ): THREE.Group {
    const tex = createWallArtTexture(variant, this.maxAnisotropy);
    this.wallArtTextures.push(tex);
    const frameGroup = new THREE.Group();
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.1, height + 0.1, 0.05),
      new THREE.MeshStandardMaterial({ color: frameColor, roughness: 0.4, metalness: 0.3 })
    );
    const art = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.35,
        metalness: 0.05,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: tex,
        emissiveIntensity: 0.16,
      })
    );
    art.position.z = 0.028;
    frameGroup.add(frame, art);
    return frameGroup;
  }

  private buildRoomPropGroups() {
    const darkMetal = new THREE.MeshStandardMaterial({
      color: 0x1e2433,
      roughness: 0.35,
      metalness: 0.75,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.16,
      metalness: 0.9,
    });
    const walnutMat = new THREE.MeshStandardMaterial({
      color: 0x4b3222,
      roughness: 0.65,
      metalness: 0.05,
    });

    // =========================================================================
    // Room 1: Desktop Hood (Cozy Japanese Bedroom, Wall AC, Posters, Bed, Shelf)
    // =========================================================================
    const hoodGroup = new THREE.Group();
    // Cozy Twin Daybed against Back-Left wall
    const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.28, 1.15), walnutMat);
    bedFrame.position.set(-4.35, 0.16, -3.68);
    bedFrame.castShadow = true;
    bedFrame.receiveShadow = true;
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.95, 0.1), walnutMat);
    headboard.position.set(-4.35, 0.56, -4.22);
    const mattress = new THREE.Mesh(
      new THREE.BoxGeometry(2.22, 0.22, 1.04),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 })
    );
    mattress.position.set(-4.35, 0.38, -3.66);
    const blanket = new THREE.Mesh(
      new THREE.BoxGeometry(1.52, 0.24, 1.07),
      new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.88 })
    );
    blanket.position.set(-4.72, 0.4, -3.66);
    const pillow = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.14, 0.72),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.92 })
    );
    pillow.position.set(-3.48, 0.53, -3.66);
    pillow.rotation.z = 0.18;

    // Japanese Split Air Conditioner mounted high on Back Wall
    const acUnit = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.38, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3, metalness: 0.1 })
    );
    acUnit.position.set(-3.9, 3.55, -4.14);
    const acVent = new THREE.Mesh(
      new THREE.BoxGeometry(1.26, 0.06, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4 })
    );
    acVent.position.set(-3.9, 3.41, -3.99);

    // Floating Bookshelf + Framed Cosplay Posters on Back Wall
    const wallShelf = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.07, 0.32), walnutMat);
    wallShelf.position.set(-0.35, 1.82, -4.14);
    wallShelf.castShadow = true;
    const bookHues = [0xf43f5e, 0x38bdf8, 0xfbbf24, 0xc084fc, 0x10b981];
    for (let i = 0; i < 7; i++) {
      const bk = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.32 + (i % 2) * 0.06, 0.22),
        new THREE.MeshStandardMaterial({ color: bookHues[i % bookHues.length], roughness: 0.72 })
      );
      bk.position.set(-1.18 + i * 0.14, 2.02, -4.14);
      hoodGroup.add(bk);
    }
    const poster1 = this.createFramedPoster('shizuku', 0.82, 1.18, 0x1f192b);
    poster1.position.set(-1.15, 2.9, -4.26);
    const poster2 = this.createFramedPoster('black_lobelia', 0.82, 1.18, 0x1f192b);
    poster2.position.set(0.05, 2.9, -4.26);
    const poster3 = this.createFramedPoster('vlog_poster', 0.82, 1.18, 0x1f192b);
    poster3.position.set(1.25, 2.9, -4.26);

    // Corner Tall Monstera / Fiddle Plant right of Back Wall
    const planter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.18, 0.42, 14),
      new THREE.MeshStandardMaterial({ color: 0xe7d8c9, roughness: 0.75 })
    );
    planter.position.set(2.45, 0.21, -3.85);
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.04, 0.9, 8),
      new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.85 })
    );
    stem.position.set(2.45, 0.72, -3.85);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.68 });
    for (let l = 0; l < 5; l++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), leafMat);
      leaf.scale.set(1.1, 0.28, 1.35);
      const a = (l / 5) * Math.PI * 2;
      leaf.position.set(2.45 + Math.cos(a) * 0.22, 1.05 + (l % 2) * 0.16, -3.85 + Math.sin(a) * 0.22);
      leaf.rotation.y = a;
      hoodGroup.add(leaf);
    }

    hoodGroup.add(bedFrame, headboard, mattress, blanket, pillow, acUnit, acVent, wallShelf, poster1, poster2, poster3, planter, stem);
    this.roomPropGroups.set('desktop_hood', hoodGroup);
    this.group.add(hoodGroup);

    // =========================================================================
    // Room 2: Swimming Pool (Indoor/Terrace Pool Deck + Loungers + Palms + Wall Tile)
    // =========================================================================
    const pool = new THREE.Group();
    pool.position.set(-0.2, 0, -3.55);

    const copingMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42 });
    const poolDeckFrame = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.14, 1.45), copingMat);
    poolDeckFrame.position.y = 0.07;
    poolDeckFrame.receiveShadow = true;

    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.48,
      roughness: 0.1,
      metalness: 0.2,
      transparent: true,
      opacity: 0.88,
    });
    this.poolWaterMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.65, 1.15), waterMat);
    this.poolWaterMesh.rotation.x = -Math.PI / 2;
    this.poolWaterMesh.position.y = 0.148;

    for (const rx of [-2.2, -1.85]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 10), chromeMat);
      rail.position.set(rx, 0.4, 0.65);
      pool.add(rail);
    }
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.035, 0.06), chromeMat);
    rung.position.set(-2.025, 0.58, 0.65);

    this.poolFloatieMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.11, 14, 28),
      new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.22 })
    );
    this.poolFloatieMesh.rotation.x = Math.PI / 2;
    this.poolFloatieMesh.position.set(1.25, 0.2, 0.05);

    // Resort Sun Lounger on Left Deck
    const chairBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 0.14, 0.62),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.48 })
    );
    chairBase.position.set(-4.35, 0.22, 0.15);
    const chairBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.1, 0.62),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.48 })
    );
    chairBack.position.set(-4.85, 0.44, 0.15);
    chairBack.rotation.z = -0.58;

    // Tropical Wall Palm Planters along Back Wall
    for (const px of [-3.6, 3.6]) {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.46, 12), copingMat);
      pot.position.set(px, 0.23, -0.5);
      const frond = new THREE.Mesh(
        new THREE.ConeGeometry(0.55, 1.15, 7),
        new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.72 })
      );
      frond.position.set(px, 1.02, -0.5);
      pool.add(pot, frond);
    }

    pool.add(poolDeckFrame, this.poolWaterMesh, rung, this.poolFloatieMesh, chairBase, chairBack);
    pool.visible = false;
    this.roomPropGroups.set('swimming_pool', pool);
    this.group.add(pool);

    // =========================================================================
    // Room 3: Executive Office Room (Whiteboard + Executive Desk + Chair + Bookcase)
    // =========================================================================
    const office = new THREE.Group();
    office.position.set(-0.3, 0, -3.65);
    const wbBoard = this.createFramedPoster('whiteboard', 3.0, 1.48, 0x1e293b);
    wbBoard.position.set(-0.1, 2.35, -0.58);

    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.08, 0.92), walnutMat);
    deskTop.position.set(-0.1, 0.76, 0.05);
    deskTop.castShadow = true;
    for (const lx of [-1.35, 1.15]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, 0.82), darkMetal);
      leg.position.set(lx, 0.37, 0.05);
      office.add(leg);
    }
    const officeMonitor = new THREE.Mesh(
      new THREE.BoxGeometry(1.28, 0.64, 0.05),
      new THREE.MeshStandardMaterial({
        color: 0x6366f1,
        emissive: 0x4f46e5,
        emissiveIntensity: 0.65,
        roughness: 0.2,
      })
    );
    officeMonitor.position.set(-0.1, 1.24, -0.15);
    const monStand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.12), darkMetal);
    monStand.position.set(-0.1, 0.94, -0.18);

    // Tall Filing & Binder Bookcase on Back-Left
    const officeShelf = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.55, 0.48), darkMetal);
    officeShelf.position.set(-3.2, 1.28, -0.35);
    for (let sy = 0.55; sy <= 2.15; sy += 0.52) {
      const shelfDiv = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.04, 0.44), walnutMat);
      shelfDiv.position.set(-3.2, sy, -0.33);
      office.add(shelfDiv);
    }

    // Swivel Desk Chair
    const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.1, 0.54), darkMetal);
    chairSeat.position.set(-0.1, 0.48, 0.55);
    const chairPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.44, 10), chromeMat);
    chairPole.position.set(-0.1, 0.24, 0.55);

    office.add(wbBoard, deskTop, officeMonitor, monStand, officeShelf, chairSeat, chairPole);
    office.visible = false;
    this.roomPropGroups.set('office_room', office);
    this.group.add(office);

    // =========================================================================
    // Room 4: Cooking Kitchen (Full Fitted Cabinets, Range Hood, Fridge & Island)
    // =========================================================================
    const kitchen = new THREE.Group();
    kitchen.position.set(-0.55, 0, -3.72);
    const cabMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.62 });
    const marbleMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.22 });

    const counterBase = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.86, 0.94), cabMat);
    counterBase.position.set(0.2, 0.43, 0);
    counterBase.castShadow = true;
    const marbleTop = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.08, 1.02), marbleMat);
    marbleTop.position.set(0.2, 0.9, 0);

    // Upper Kitchen Wall Cabinets + Stainless Range Hood
    for (const cx of [-1.25, 1.65]) {
      const upperCab = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.95, 0.44), cabMat);
      upperCab.position.set(cx, 2.55, -0.35);
      kitchen.add(upperCab);
    }
    const rangeHood = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.52, 4), chromeMat);
    rangeHood.rotation.y = Math.PI / 4;
    rangeHood.position.set(0.15, 2.38, -0.25);
    const hoodChimney = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.65, 0.28), chromeMat);
    hoodChimney.position.set(0.15, 3.35, -0.32);

    this.stoveBurnerMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.9,
    });
    const burner1 = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.024, 8, 24), this.stoveBurnerMat);
    burner1.rotation.x = Math.PI / 2;
    burner1.position.set(0.15, 0.95, 0);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.24, 18), chromeMat);
    pot.position.set(0.15, 1.08, 0);
    const cuttingBoard = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.04, 0.4),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 })
    );
    cuttingBoard.position.set(1.25, 0.96, 0.08);

    // Tall Two-Door Refrigerator on Back-Left
    const fridgeBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 2.25, 0.88),
      new THREE.MeshStandardMaterial({ color: 0xd1fae5, roughness: 0.28, metalness: 0.15 })
    );
    fridgeBody.position.set(-3.1, 1.125, -0.08);
    fridgeBody.castShadow = true;
    const fridgeHandle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.65, 0.05), chromeMat);
    fridgeHandle.position.set(-2.72, 1.38, 0.38);

    kitchen.add(
      counterBase,
      marbleTop,
      rangeHood,
      hoodChimney,
      burner1,
      pot,
      cuttingBoard,
      fridgeBody,
      fridgeHandle
    );
    kitchen.visible = false;
    this.roomPropGroups.set('cooking_room', kitchen);
    this.group.add(kitchen);

    // =========================================================================
    // Room 5: Cosplay Sewing Atelier (Vanity Mirror, Garment Rack, Mannequin & Moodboard)
    // =========================================================================
    const atelier = new THREE.Group();
    atelier.position.set(-1.1, 0, -3.72);

    // Dressmaker Mannequin
    const manBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.05, 16), darkMetal);
    manBase.position.set(-3.5, 0.04, 0.25);
    const manPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.15, 10), darkMetal);
    manPole.position.set(-3.5, 0.6, 0.25);
    const manBust = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.25, 0.62, 16),
      new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.85 })
    );
    manBust.position.set(-3.5, 1.32, 0.25);
    manBust.castShadow = true;

    // Illuminated Vanity Mirror with Bulbs
    const mirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.15, 0.08), walnutMat);
    mirrorFrame.position.set(-2.15, 1.15, -0.35);
    const mirrorGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 1.95),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.08, metalness: 0.92 })
    );
    mirrorGlass.position.set(-2.15, 1.15, -0.3);

    // Rolling Gold Cosplay Garment Rack with 3 Dresses
    const rackBar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.1, 10), chromeMat);
    rackBar.rotation.z = Math.PI / 2;
    rackBar.position.set(0.25, 1.78, -0.25);
    for (const rx of [-0.78, 1.28]) {
      const rackPost = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.78, 10), chromeMat);
      rackPost.position.set(rx, 0.89, -0.25);
      atelier.add(rackPost);
    }
    const dressColors = [0x1e1b2e, 0xfb7185, 0x38bdf8];
    dressColors.forEach((dc, idx) => {
      const dress = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, 1.05, 12),
        new THREE.MeshStandardMaterial({ color: dc, roughness: 0.78 })
      );
      dress.position.set(-0.35 + idx * 0.58, 1.18, -0.25);
      atelier.add(dress);
    });

    // Moodboard pinned on Back Wall + Sewing Table
    const moodboard = this.createFramedPoster('moodboard', 2.0, 1.08, 0x785535);
    moodboard.position.set(0.25, 2.85, -0.55);

    const sewingTable = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.76, 0.78), walnutMat);
    sewingTable.position.set(2.45, 0.38, -0.1);
    const sewingBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.32, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.3 })
    );
    sewingBody.position.set(2.45, 0.92, -0.1);

    atelier.add(manBase, manPole, manBust, mirrorFrame, mirrorGlass, rackBar, moodboard, sewingTable, sewingBody);
    atelier.visible = false;
    this.roomPropGroups.set('cosplay_atelier', atelier);
    this.group.add(atelier);

    // =========================================================================
    // Room 6: Neon Gaming Loft (RGB Acoustic Hex Tiles, Dual Rig, Arcade Cabinet)
    // =========================================================================
    const gaming = new THREE.Group();
    gaming.position.set(-0.35, 0, -3.72);
    this.gamingRgbMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });

    // Gaming Desk + Dual Curved Monitors + Glowing PC Tower
    const gamingDesk = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.08, 0.88), darkMetal);
    gamingDesk.position.set(0, 0.76, 0);
    for (const lx of [-1.45, 1.45]) {
      const gLeg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, 0.82), darkMetal);
      gLeg.position.set(lx, 0.37, 0);
      gaming.add(gLeg);
    }
    for (const side of [-0.65, 0.65]) {
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.68, 0.05), darkMetal);
      bezel.position.set(side, 1.18, -0.12);
      bezel.rotation.y = side > 0 ? -0.18 : 0.18;
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.58), this.gamingRgbMat);
      scr.position.set(side, 1.18, -0.09);
      scr.rotation.y = side > 0 ? -0.18 : 0.18;
      gaming.add(bezel, scr);
    }
    const pcTower = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.62, 0.52), darkMetal);
    pcTower.position.set(1.25, 1.11, 0.05);
    const pcGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.48), this.gamingRgbMat);
    pcGlow.rotation.y = -Math.PI / 2;
    pcGlow.position.set(1.085, 1.11, 0.05);

    // Acoustic Hex Wall Tiles + Retro Arcade Poster on Back Wall
    for (let h = 0; h < 6; h++) {
      const hex = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 0.05, 6),
        h % 2 === 0 ? this.gamingRgbMat : darkMetal
      );
      hex.rotation.x = Math.PI / 2;
      hex.position.set(-1.35 + (h % 3) * 0.62 + Math.floor(h / 3) * 0.31, 2.35 + Math.floor(h / 3) * 0.52, -0.54);
      gaming.add(hex);
    }
    const arcadePoster = this.createFramedPoster('arcade_retro', 0.9, 1.32, 0x0f172a);
    arcadePoster.position.set(1.75, 2.45, -0.55);

    // Upright Retro Arcade Cabinet on Back-Left
    const cabBody = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.05, 0.85), darkMetal);
    cabBody.position.set(-3.45, 1.025, -0.05);
    const cabMarquee = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.24), this.gamingRgbMat);
    cabMarquee.position.set(-3.45, 1.88, 0.385);
    const cabScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.56), this.gamingRgbMat);
    cabScreen.position.set(-3.45, 1.36, 0.385);

    gaming.add(gamingDesk, pcTower, pcGlow, arcadePoster, cabBody, cabMarquee, cabScreen);
    gaming.visible = false;
    this.roomPropGroups.set('gaming_loft', gaming);
    this.group.add(gaming);

    // =========================================================================
    // Room 7: Sakura Terrace (Shoji Lattice Screens, Engawa Deck, Cherry Tree & Lantern)
    // =========================================================================
    const sakura = new THREE.Group();
    sakura.position.set(-0.6, 0, -3.65);
    const shojiPaperMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfda4af,
      emissiveIntensity: 0.22,
      roughness: 0.85,
    });
    // Back Wall Shoji Sliding Screen Panels
    for (const sx of [-1.2, 1.2]) {
      const shojiFrame = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.8, 0.08), walnutMat);
      shojiFrame.position.set(sx, 1.45, -0.58);
      const shojiPaper = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 2.55), shojiPaperMat);
      shojiPaper.position.set(sx, 1.45, -0.53);
      sakura.add(shojiFrame, shojiPaper);
    }
    // Raised Engawa Timber Step & Chabudai Tea Table
    const engawa = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 1.08), walnutMat);
    engawa.position.set(0, 0.07, -0.1);
    const teaTable = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.32, 0.72), walnutMat);
    teaTable.position.set(0.2, 0.3, -0.05);
    const teapot = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35 })
    );
    teapot.position.set(0.2, 0.54, -0.05);

    // Blooming Cherry Blossom Tree on Back-Left
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.2, 2.55, 10),
      new THREE.MeshStandardMaterial({ color: 0x4a2e2b, roughness: 0.9 })
    );
    trunk.position.set(-3.8, 1.28, -0.05);
    trunk.rotation.z = -0.12;
    const blossomMat = new THREE.MeshStandardMaterial({
      color: 0xf9a8d4,
      emissive: 0xf472b6,
      emissiveIntensity: 0.28,
      roughness: 0.78,
    });
    const canopy1 = new THREE.Mesh(new THREE.SphereGeometry(1.05, 16, 12), blossomMat);
    canopy1.position.set(-3.55, 2.55, 0.05);
    const canopy2 = new THREE.Mesh(new THREE.SphereGeometry(0.78, 14, 12), blossomMat);
    canopy2.position.set(-4.25, 2.2, -0.15);

    // Carved Stone Toro Lantern
    const lanternBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.65, 0.46),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 })
    );
    lanternBase.position.set(2.9, 0.33, 0.15);
    const lanternGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.24, 0.26),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    lanternGlow.position.set(2.9, 0.74, 0.15);

    sakura.add(engawa, teaTable, teapot, trunk, canopy1, canopy2, lanternBase, lanternGlow);
    sakura.visible = false;
    this.roomPropGroups.set('sakura_balcony', sakura);
    this.group.add(sakura);

    // =========================================================================
    // Room 8: Study Library (Floor-to-Ceiling Bookcases, Study Desk & Banker's Lamp)
    // =========================================================================
    const library = new THREE.Group();
    library.position.set(-0.5, 0, -3.72);
    const bookColors = [0xf43f5e, 0x38bdf8, 0xfbbf24, 0x10b981, 0xa855f7];

    for (const bx of [-2.35, 1.35]) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.15, 3.15, 0.52), walnutMat);
      shelf.position.set(bx, 1.58, -0.3);
      shelf.castShadow = true;
      library.add(shelf);
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i < 8; i++) {
          const book = new THREE.Mesh(
            new THREE.BoxGeometry(0.13, 0.38, 0.28),
            new THREE.MeshStandardMaterial({
              color: bookColors[(i + row) % bookColors.length],
              roughness: 0.72,
            })
          );
          book.position.set(bx - 0.78 + i * 0.22, 0.85 + row * 0.72, -0.14);
          library.add(book);
        }
      }
    }
    const botanicalArt = this.createFramedPoster('botanical', 1.15, 1.55, 0x4b3222);
    botanicalArt.position.set(-0.5, 2.55, -0.55);

    const studyDesk = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.76, 0.78), walnutMat);
    studyDesk.position.set(-0.5, 0.38, 0.05);
    const bankerLamp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.16, 0.14, 12),
      new THREE.MeshStandardMaterial({ color: 0x15803d, emissive: 0x22c55e, emissiveIntensity: 0.45 })
    );
    bankerLamp.position.set(-1.05, 1.02, -0.05);

    library.add(botanicalArt, studyDesk, bankerLamp);
    library.visible = false;
    this.roomPropGroups.set('study_library', library);
    this.group.add(library);

    // =========================================================================
    // Room 9: Idol & YouTube Stage (LED Backdrop Wall, Overhead Truss & Center Ring)
    // =========================================================================
    const stage = new THREE.Group();
    this.stageLedMat = new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0x9333ea,
      emissiveIntensity: 0.72,
      roughness: 0.22,
    });
    const stageRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.35, 0.055, 10, 48),
      new THREE.MeshBasicMaterial({ color: 0xc084fc })
    );
    stageRing.rotation.x = Math.PI / 2;
    stageRing.position.set(0, 0.03, 0.35);

    const trussLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.6, 8), darkMetal);
    trussLeft.position.set(-2.95, 1.8, -3.55);
    const trussRight = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.6, 8), darkMetal);
    trussRight.position.set(2.95, 1.8, -3.55);
    const trussTop = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.16, 0.16), darkMetal);
    trussTop.position.set(0, 3.6, -3.55);

    // Backstage LED Equalizer Wall Mounted on Back Wall
    const ledBackdrop = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.55, 0.12), darkMetal);
    ledBackdrop.position.set(-0.2, 1.85, -4.22);
    const idolPoster = this.createFramedPoster('idol_stage', 1.25, 1.75, 0x2b1e4d);
    idolPoster.position.set(-0.2, 1.95, -4.14);
    for (let b = 0; b < 6; b++) {
      const eqBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.55 - (b % 3) * 0.35, 0.06), this.stageLedMat);
      eqBar.position.set(b < 3 ? -2.2 + b * 0.38 : 0.95 + (b - 3) * 0.38, 1.65, -4.13);
      stage.add(eqBar);
    }

    // Par-Can Stage Spotlights hung from Truss
    for (const sx of [-2.0, -0.7, 0.7, 2.0]) {
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.24, 12), darkMetal);
      can.position.set(sx, 3.44, -3.52);
      can.rotation.x = 0.45;
      stage.add(can);
    }

    stage.add(stageRing, trussLeft, trussRight, trussTop, ledBackdrop, idolPoster);
    stage.visible = false;
    this.roomPropGroups.set('stage_concert', stage);
    this.group.add(stage);
  }

  private buildCornerPlants() {
    const soilMat = new THREE.MeshStandardMaterial({
      color: 0x261a14,
      roughness: 0.96,
      metalness: 0.0,
    });
    const stemMat = new THREE.MeshStandardMaterial({
      color: 0x3f6212,
      roughness: 0.84,
      metalness: 0.02,
    });
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x5c3a28,
      roughness: 0.9,
      metalness: 0.02,
    });
    const brassRingMat = new THREE.MeshStandardMaterial({
      color: 0xd9b878,
      roughness: 0.24,
      metalness: 0.88,
    });
    const shadowGeo = new THREE.PlaneGeometry(0.95, 0.95);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.contactShadowTex,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });

    const addShadow = (root: THREE.Group, scale = 1) => {
      const shadow = new THREE.Mesh(shadowGeo, shadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.004;
      shadow.scale.setScalar(scale);
      root.add(shadow);
    };

    // 1. Back-Left Corner (-5.90, 0, -3.88): Fiddle-Leaf / Monstera Tree in Terracotta Pot
    {
      const root = new THREE.Group();
      root.position.set(-5.9, 0, -3.88);
      addShadow(root, 0.95);

      const potMat = new THREE.MeshStandardMaterial({ color: 0xc26d4a, roughness: 0.78, metalness: 0.04 });
      const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.04, 18), potMat);
      saucer.position.y = 0.02;
      saucer.receiveShadow = true;

      const potBody = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.16, 0.38, 18), potMat);
      potBody.position.y = 0.23;
      potBody.castShadow = true;
      potBody.receiveShadow = true;

      const potRim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.024, 10, 24), potMat);
      potRim.rotation.x = Math.PI / 2;
      potRim.position.y = 0.415;

      const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.03, 16), soilMat);
      soil.position.y = 0.39;

      const foliagePivot = new THREE.Group();
      foliagePivot.position.y = 0.4;

      const mainTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.042, 0.52, 10), trunkMat);
      mainTrunk.position.y = 0.26;
      mainTrunk.castShadow = true;
      foliagePivot.add(mainTrunk);

      const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.38, metalness: 0.06 });
      const accentMat = new THREE.MeshStandardMaterial({
        color: 0x4ade80,
        emissive: 0x22c55e,
        emissiveIntensity: 0.08,
        roughness: 0.35,
      });

      const leaves: CornerPlantLeaf[] = [];
      const leafConfigs = [
        { y: 0.22, yaw: 0.3, tilt: 0.68, scale: 0.85 },
        { y: 0.3, yaw: 2.2, tilt: 0.62, scale: 0.92 },
        { y: 0.38, yaw: 4.1, tilt: 0.58, scale: 1.0 },
        { y: 0.46, yaw: 1.1, tilt: 0.48, scale: 0.95 },
        { y: 0.52, yaw: 3.3, tilt: 0.44, scale: 0.88 },
        { y: 0.58, yaw: 5.2, tilt: 0.36, scale: 0.82 },
        { y: 0.64, yaw: 0.6, tilt: 0.22, scale: 0.72 },
      ];
      leafConfigs.forEach((cfg, idx) => {
        const branchPivot = new THREE.Group();
        branchPivot.position.y = cfg.y;
        branchPivot.rotation.y = cfg.yaw;

        const leafPivot = new THREE.Group();
        leafPivot.rotation.x = cfg.tilt;

        const petiole = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.24 * cfg.scale, 6), stemMat);
        petiole.position.y = 0.12 * cfg.scale;

        const blade = new THREE.Mesh(
          new THREE.SphereGeometry(0.16 * cfg.scale, 12, 10),
          idx === 6 ? accentMat : leafMat
        );
        blade.scale.set(1.05, 0.16, 1.48);
        blade.position.set(0, 0.24 * cfg.scale, 0.13 * cfg.scale);
        blade.rotation.x = 0.28;
        blade.castShadow = true;

        leafPivot.add(petiole, blade);
        branchPivot.add(leafPivot);
        foliagePivot.add(branchPivot);
        leaves.push({
          pivot: leafPivot,
          baseRotX: cfg.tilt,
          baseRotZ: 0,
          phase: idx * 0.95,
        });
      });

      root.add(saucer, potBody, potRim, soil, foliagePivot);
      this.cornerPlantsGroup.add(root);
      this.cornerPlants.push({
        x: -5.9,
        z: -3.88,
        phase: 0.2,
        root,
        foliagePivot,
        leaves,
        accentMat,
        tiltX: 0,
        tiltZ: 0,
        velX: 0,
        velZ: 0,
        excite: 0,
        flutterPhase: 0,
        burstCooldown: 0,
      });
    }

    // 2. Front-Left Corner (-5.78, 0, 3.68): Bird-of-Paradise Palm in Glazed Cream Ceramic Planter
    {
      const root = new THREE.Group();
      root.position.set(-5.78, 0, 3.68);
      addShadow(root, 1.08);

      const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xf1ebe1, roughness: 0.24, metalness: 0.08 });
      const standMat = new THREE.MeshStandardMaterial({ color: 0x4b3222, roughness: 0.68, metalness: 0.04 });

      for (let f = 0; f < 3; f++) {
        const angle = (f / 3) * Math.PI * 2 + 0.4;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.016, 0.24, 8), standMat);
        leg.position.set(Math.cos(angle) * 0.21, 0.12, Math.sin(angle) * 0.21);
        leg.rotation.z = -Math.cos(angle) * 0.18;
        leg.rotation.x = Math.sin(angle) * 0.18;
        root.add(leg);
      }

      const potBody = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.2, 0.42, 20), ceramicMat);
      potBody.position.y = 0.29;
      potBody.castShadow = true;
      potBody.receiveShadow = true;

      const potCollar = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.022, 10, 24), ceramicMat);
      potCollar.rotation.x = Math.PI / 2;
      potCollar.position.y = 0.495;

      const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.03, 16), soilMat);
      soil.position.y = 0.47;

      const foliagePivot = new THREE.Group();
      foliagePivot.position.y = 0.48;

      const frondMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.42, metalness: 0.05 });
      const accentMat = new THREE.MeshStandardMaterial({
        color: 0xfb7185,
        emissive: 0xf43f5e,
        emissiveIntensity: 0.12,
        roughness: 0.34,
      });

      const leaves: CornerPlantLeaf[] = [];
      for (let i = 0; i < 8; i++) {
        const yaw = (i / 8) * Math.PI * 2 + (i % 2) * 0.18;
        const heightBoost = (i % 3) * 0.14;
        const tilt = 0.34 + (i % 2) * 0.22;

        const branch = new THREE.Group();
        branch.rotation.y = yaw;

        const frondPivot = new THREE.Group();
        frondPivot.rotation.x = tilt;

        const stalk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.012, 0.018, 0.48 + heightBoost, 7),
          stemMat
        );
        stalk.position.y = (0.48 + heightBoost) * 0.5;

        const paddle = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), frondMat);
        paddle.scale.set(0.72, 2.1, 0.14);
        paddle.position.set(0, 0.56 + heightBoost, 0.04);
        paddle.rotation.x = 0.24;
        paddle.castShadow = true;

        frondPivot.add(stalk, paddle);
        branch.add(frondPivot);
        foliagePivot.add(branch);

        leaves.push({
          pivot: frondPivot,
          baseRotX: tilt,
          baseRotZ: 0,
          phase: i * 0.78,
        });
      }

      // Two stylized tropical coral blooms in the crown
      for (let b = 0; b < 2; b++) {
        const bloomPivot = new THREE.Group();
        bloomPivot.rotation.y = b * 2.5 + 0.8;
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.62, 6), stemMat);
        stalk.position.y = 0.31;
        const crest = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 6), accentMat);
        crest.position.set(0, 0.63, 0.04);
        crest.rotation.x = 0.85;
        bloomPivot.add(stalk, crest);
        foliagePivot.add(bloomPivot);
        leaves.push({
          pivot: bloomPivot,
          baseRotX: 0.12,
          baseRotZ: 0,
          phase: b * 1.9 + 0.4,
        });
      }

      root.add(potBody, potCollar, soil, foliagePivot);
      this.cornerPlantsGroup.add(root);
      this.cornerPlants.push({
        x: -5.78,
        z: 3.68,
        phase: 1.4,
        root,
        foliagePivot,
        leaves,
        accentMat,
        tiltX: 0,
        tiltZ: 0,
        velX: 0,
        velZ: 0,
        excite: 0,
        flutterPhase: 0,
        burstCooldown: 0,
      });
    }

    // 3. Back-Right Corner (5.78, 0, -3.72): Sculpted Blossom Camellia / Bonsai in Slate Glazed Pot
    {
      const root = new THREE.Group();
      root.position.set(5.78, 0, -3.72);
      addShadow(root, 1.0);

      const slatePotMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.28, metalness: 0.18 });
      const potBody = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.34, 18), slatePotMat);
      potBody.position.y = 0.17;
      potBody.castShadow = true;
      potBody.receiveShadow = true;

      const potRim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.022, 10, 24), brassRingMat);
      potRim.rotation.x = Math.PI / 2;
      potRim.position.y = 0.335;

      const soil = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 8), soilMat);
      soil.scale.set(1, 0.26, 1);
      soil.position.y = 0.32;

      const foliagePivot = new THREE.Group();
      foliagePivot.position.y = 0.34;

      const lowerTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.056, 0.42, 10), trunkMat);
      lowerTrunk.position.set(-0.02, 0.2, 0);
      lowerTrunk.rotation.z = 0.14;
      lowerTrunk.castShadow = true;

      const upperTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.036, 0.38, 10), trunkMat);
      upperTrunk.position.set(-0.01, 0.5, 0.02);
      upperTrunk.rotation.z = -0.18;
      upperTrunk.castShadow = true;
      foliagePivot.add(lowerTrunk, upperTrunk);

      const canopyMat = new THREE.MeshStandardMaterial({ color: 0x1e6b43, roughness: 0.52, metalness: 0.04 });
      const accentMat = new THREE.MeshStandardMaterial({
        color: 0xf9a8d4,
        emissive: 0xf472b6,
        emissiveIntensity: 0.14,
        roughness: 0.42,
      });

      const leaves: CornerPlantLeaf[] = [];
      const clouds = [
        { x: -0.16, y: 0.5, z: 0.06, r: 0.18 },
        { x: 0.16, y: 0.62, z: -0.04, r: 0.2 },
        { x: -0.02, y: 0.78, z: 0.04, r: 0.22 },
        { x: 0.08, y: 0.46, z: 0.14, r: 0.15 },
      ];
      clouds.forEach((c, idx) => {
        const padPivot = new THREE.Group();
        padPivot.position.set(c.x, c.y, c.z);

        const pad = new THREE.Mesh(new THREE.SphereGeometry(c.r, 14, 10), canopyMat);
        pad.scale.set(1.25, 0.62, 1.15);
        pad.castShadow = true;
        padPivot.add(pad);

        // Delicate cherry-camellia blossoms perched on each pad
        for (let p = 0; p < 3; p++) {
          const ba = (p / 3) * Math.PI * 2 + idx;
          const blossom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.045, 0), accentMat);
          blossom.position.set(Math.cos(ba) * c.r * 0.78, c.r * 0.36, Math.sin(ba) * c.r * 0.78);
          padPivot.add(blossom);
        }

        foliagePivot.add(padPivot);
        leaves.push({
          pivot: padPivot,
          baseRotX: 0,
          baseRotZ: 0,
          phase: idx * 1.25,
        });
      });

      root.add(potBody, potRim, soil, foliagePivot);
      this.cornerPlantsGroup.add(root);
      this.cornerPlants.push({
        x: 5.78,
        z: -3.72,
        phase: 2.7,
        root,
        foliagePivot,
        leaves,
        accentMat,
        tiltX: 0,
        tiltZ: 0,
        velX: 0,
        velZ: 0,
        excite: 0,
        flutterPhase: 0,
        burstCooldown: 0,
      });
    }

    // 4. Front-Right Corner (5.68, 0, 3.72): Variegated Snake Plant & Fern in Sage Ceramic Pot
    {
      const root = new THREE.Group();
      root.position.set(5.68, 0, 3.72);
      addShadow(root, 0.96);

      const sagePotMat = new THREE.MeshStandardMaterial({ color: 0x6b8f71, roughness: 0.32, metalness: 0.1 });
      const potBody = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.38, 16), sagePotMat);
      potBody.position.y = 0.19;
      potBody.castShadow = true;
      potBody.receiveShadow = true;

      const brassBand = new THREE.Mesh(new THREE.CylinderGeometry(0.218, 0.212, 0.045, 20), brassRingMat);
      brassBand.position.y = 0.32;

      const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.198, 0.198, 0.03, 16), soilMat);
      soil.position.y = 0.36;

      const foliagePivot = new THREE.Group();
      foliagePivot.position.y = 0.37;

      const swordMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.44, metalness: 0.04 });
      const accentMat = new THREE.MeshStandardMaterial({
        color: 0xa3e635,
        emissive: 0x65a30d,
        emissiveIntensity: 0.08,
        roughness: 0.38,
      });

      const leaves: CornerPlantLeaf[] = [];
      for (let i = 0; i < 7; i++) {
        const yaw = (i / 7) * Math.PI * 2 + 0.25;
        const height = 0.44 + (i % 3) * 0.14;
        const lean = 0.14 + (i % 2) * 0.1;
        const radius = i % 2 === 0 ? 0.06 : 0.11;

        const bladeGroup = new THREE.Group();
        bladeGroup.rotation.y = yaw;
        bladeGroup.position.set(Math.sin(yaw) * radius, 0, Math.cos(yaw) * radius);

        const bladePivot = new THREE.Group();
        bladePivot.rotation.x = lean;

        const blade = new THREE.Mesh(
          new THREE.ConeGeometry(0.055, height, 6),
          i % 3 === 0 ? accentMat : swordMat
        );
        blade.scale.set(1.0, 1.0, 0.28);
        blade.position.y = height * 0.5;
        blade.castShadow = true;

        bladePivot.add(blade);
        bladeGroup.add(bladePivot);
        foliagePivot.add(bladeGroup);

        leaves.push({
          pivot: bladePivot,
          baseRotX: lean,
          baseRotZ: 0,
          phase: i * 0.88,
        });
      }

      // Soft arching fern plumes around the pot rim
      for (let f = 0; f < 4; f++) {
        const yaw = (f / 4) * Math.PI * 2 + 0.5;
        const fernGroup = new THREE.Group();
        fernGroup.rotation.y = yaw;
        fernGroup.position.set(Math.sin(yaw) * 0.14, 0, Math.cos(yaw) * 0.14);

        const fernPivot = new THREE.Group();
        fernPivot.rotation.x = 0.78;
        const plume = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), stemMat);
        plume.scale.set(0.75, 1.7, 0.24);
        plume.position.y = 0.14;
        fernPivot.add(plume);
        fernGroup.add(fernPivot);
        foliagePivot.add(fernGroup);

        leaves.push({
          pivot: fernPivot,
          baseRotX: 0.78,
          baseRotZ: 0,
          phase: f * 1.4 + 0.3,
        });
      }

      root.add(potBody, brassBand, soil, foliagePivot);
      this.cornerPlantsGroup.add(root);
      this.cornerPlants.push({
        x: 5.68,
        z: 3.72,
        phase: 3.9,
        root,
        foliagePivot,
        leaves,
        accentMat,
        tiltX: 0,
        tiltZ: 0,
        velX: 0,
        velZ: 0,
        excite: 0,
        flutterPhase: 0,
        burstCooldown: 0,
      });
    }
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
        if (item.kind !== 'clock' && item.kind !== 'weather' && item.kind !== 'memo') {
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
    } else if (item.kind === 'weather') {
      bodyMat = new THREE.MeshStandardMaterial({
        map: this.deskWeather.texture,
        emissiveMap: this.deskWeather.texture,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.9,
        roughness: 0.18,
      });

      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.42, 0.06, 20),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.25, metalness: 0.85 })
      );
      base.position.y = 0.03;

      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.1), darkMat);
      neck.position.set(0, 0.1, -0.04);

      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.52, 0.12), darkMat);
      housing.position.set(0, 0.34, 0);
      housing.rotation.x = -0.2;
      housing.castShadow = true;

      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.45), bodyMat);
      face.position.set(0, 0.35, 0.065);
      face.rotation.x = -0.2;

      const orbMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.85,
        roughness: 0.18,
        metalness: 0.1,
      });
      this.weatherOrbMesh = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 16), orbMat);
      this.weatherOrbMesh.position.set(0.45, 0.63, 0.02);

      modelGroup.add(base, neck, housing, face, this.weatherOrbMesh);
    } else if (item.kind === 'memo') {
      bodyMat = new THREE.MeshStandardMaterial({
        map: this.deskMemo.texture,
        emissiveMap: this.deskMemo.texture,
        emissive: new THREE.Color(0xfffbeb),
        emissiveIntensity: 0.16,
        roughness: 0.84,
        metalness: 0.02,
      });

      const boardMat = new THREE.MeshStandardMaterial({
        color: 0x5b3b28,
        roughness: 0.66,
        metalness: 0.06,
      });
      const brassMat = new THREE.MeshStandardMaterial({
        color: 0xd4a34f,
        roughness: 0.24,
        metalness: 0.86,
      });
      const padStackMat = new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        roughness: 0.92,
        metalness: 0.0,
      });

      // Angled walnut notepad tray resting on desk
      const wedgeBase = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 0.56), boardMat);
      wedgeBase.position.set(0, 0.03, 0);
      wedgeBase.castShadow = true;

      const boardSlope = new THREE.Group();
      boardSlope.position.set(0, 0.24, -0.02);
      boardSlope.rotation.x = -0.34;

      const backboard = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.66, 0.04), boardMat);
      backboard.castShadow = true;

      const padStack = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.56, 0.038), padStackMat);
      padStack.position.set(0, -0.02, 0.036);
      padStack.castShadow = true;

      const topSheet = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.55), bodyMat);
      topSheet.position.set(0, -0.02, 0.058);

      const brassClip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.065, 0.042), brassMat);
      brassClip.position.set(0, 0.285, 0.048);
      brassClip.castShadow = true;

      const clipRing = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 8, 18), brassMat);
      clipRing.position.set(0, 0.33, 0.044);

      // Colorful sticky page-marker flags peeking out the right edge
      const tabColors = [0xf43f5e, 0x38bdf8, 0x10b981];
      tabColors.forEach((hex, idx) => {
        const flag = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.055, 0.008),
          new THREE.MeshStandardMaterial({ color: hex, roughness: 0.72 })
        );
        flag.position.set(0.36, 0.14 - idx * 0.1, 0.032);
        boardSlope.add(flag);
      });

      // Resting desk pen along front pen groove
      const penBarrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.016, 0.56, 12),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.45 })
      );
      penBarrel.rotation.z = Math.PI / 2 - 0.06;
      penBarrel.position.set(0.02, 0.072, 0.22);
      penBarrel.castShadow = true;

      const penTip = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.06, 10), brassMat);
      penTip.rotation.z = -Math.PI / 2;
      penTip.position.set(0.33, 0.088, 0.22);

      boardSlope.add(backboard, padStack, topSheet, brassClip, clipRing);
      modelGroup.add(wedgeBase, boardSlope, penBarrel, penTip);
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

  public setLivestreamRig(isLive: boolean) {
    this.streamRingLight.visible = isLive;
  }

  public setArPassthrough(enabled: boolean) {
    this.skyMesh.visible = !enabled;
    this.roomShellGroup.visible = !enabled;
    this.skylineGroup.visible = !enabled;
  }

  public setGameOverlay(overlay: PhysicalGameOverlay | null) {
    this.activeGameOverlay = overlay;
    if (!overlay || !overlay.active) {
      this.gameArenaGroup.visible = false;
      return;
    }
    this.gameArenaGroup.visible = true;

    const cells = overlay.snakeCells ?? [];
    for (let i = 0; i < this.snakeTilePool.length; i++) {
      const m = this.snakeTilePool[i];
      if (i < cells.length) {
        m.visible = true;
        m.material = i === 0 ? this.snakeHeadMat : this.snakeBodyMat;
        m.position.set(cells[i][0], 0.08, cells[i][1]);
      } else {
        m.visible = false;
      }
    }

    if (overlay.foodCell) {
      this.appleMesh.visible = true;
      this.appleMesh.position.set(overlay.foodCell[0], 0.34, overlay.foodCell[1]);
    } else {
      this.appleMesh.visible = false;
    }

    if (overlay.beaconPos) {
      this.beaconGroup.visible = true;
      this.beaconGroup.position.set(overlay.beaconPos[0], 0, overlay.beaconPos[1]);
    } else {
      this.beaconGroup.visible = false;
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

    const activeAccent = this.neonColorOverride || t.rimLight;
    this.deskRimMat.emissive.set(activeAccent);
    this.coveLedMat.color.set(activeAccent);
    this.coveLedMat.emissive.set(activeAccent);
    this.rugBorderMat.color.set(activeAccent);
    this.rugBorderMat.emissive.set(activeAccent);
    this.dustMat.color.set(activeAccent);

    const newFloorTex = createRoomFloorTexture(themeId, t.deskColor, t.gridColor, this.maxAnisotropy);
    this.deskSurfaceMat.map?.dispose();
    this.deskSurfaceMat.map = newFloorTex;
    this.deskSurfaceMat.roughness =
      themeId === 'swimming_pool' || themeId === 'cooking_room' ? 0.42 : 0.64;
    this.deskSurfaceMat.needsUpdate = true;

    this.applyWallTexture();

    for (const [id, grp] of this.roomPropGroups.entries()) {
      grp.visible = id === this.activeRoomId;
    }
  }

  public setWallSettings(settings: RoomWallSettings) {
    this.wallSettings = normalizeWallSettings(settings);
    this.applyWallTexture();
    this.applyWallArtSettings();
  }

  private applyWallArtSettings() {
    const wallArt = this.wallSettings.wallArt;
    for (const [slotId, slot] of this.customWallArtSlots.entries()) {
      const cfg = wallArt?.[slotId];
      if (!cfg || cfg.artworkId === 'none') {
        slot.root.visible = false;
        continue;
      }

      slot.root.visible = true;
      const isPoster = cfg.frameStyle === 'frameless_poster';
      const styleOpt = getWallFrameStyleOption(cfg.frameStyle);

      slot.frameGroup.visible = !isPoster;
      slot.matMesh.visible = !isPoster;
      slot.glassMesh.visible = !isPoster;
      slot.lightBarGroup.visible = !isPoster;
      slot.pinsGroup.visible = isPoster;

      if (isPoster) {
        slot.artMesh.scale.set(slot.posterArtScale[0], slot.posterArtScale[1], 1);
      } else {
        slot.artMesh.scale.set(slot.framedArtScale[0], slot.framedArtScale[1], 1);
        slot.frameMat.color.set(styleOpt.frameHex);
        slot.frameMat.roughness = styleOpt.roughness;
        slot.frameMat.metalness = styleOpt.metalness;
        slot.matMat.color.set(styleOpt.matHex);
      }

      const artKey = `${cfg.artworkId}|${cfg.customImageDataUrl ?? ''}`;
      if (artKey !== slot.lastArtKey) {
        slot.lastArtKey = artKey;
        const nextTex = createCustomGalleryArtTexture(
          cfg.artworkId,
          cfg.customImageDataUrl,
          this.maxAnisotropy
        );
        slot.artMat.map?.dispose();
        slot.artMat.map = nextTex;
        slot.artMat.emissiveMap = nextTex;
        slot.artMat.needsUpdate = true;
      }
    }
  }

  private applyWallTexture() {
    const t = WORKSPACE_ROOMS[this.activeRoomId] ?? WORKSPACE_ROOMS.desktop_hood;
    const newWallTex = createCustomWallTexture(
      this.activeRoomId,
      this.wallSettings,
      this.maxAnisotropy
    );
    this.wallMat.map?.dispose();
    this.wallMat.map = newWallTex;

    const preset = getWallFinishPreset(this.wallSettings.finishId);
    this.wallMat.roughness = preset.roughness;
    this.wallMat.needsUpdate = true;

    if (this.wallSettings.finishId === 'room_default') {
      this.trimMat.color.set(t.gridColor).lerp(new THREE.Color('#2a2634'), 0.45);
    } else if (this.wallSettings.finishId === 'patterned_tile') {
      this.trimMat.color
        .set(this.wallSettings.tileGroutColor || '#4c433e')
        .lerp(new THREE.Color(this.wallSettings.tileColorB || '#5f8575'), 0.22);
    } else if (this.wallSettings.finishId === 'custom_paint') {
      this.trimMat.color
        .set(this.wallSettings.customColor || '#3a2f52')
        .multiplyScalar(0.75);
    } else {
      this.trimMat.color.set(preset.trimHex);
    }
  }

  public setLightingControls(neonGlow: number, neonColor: string) {
    this.neonGlowMultiplier = neonGlow;
    this.neonColorOverride = neonColor;
    const t = WORKSPACE_ROOMS[this.activeRoomId] ?? WORKSPACE_ROOMS.desktop_hood;
    const accent = neonColor || t.rimLight;

    this.deskRimMat.emissive.set(accent);
    this.deskRimMat.emissiveIntensity = 0.25 * neonGlow;
    this.coveLedMat.color.set(accent);
    this.coveLedMat.emissive.set(accent);
    this.coveLedMat.emissiveIntensity = 0.75 * neonGlow;
    this.rugBorderMat.color.set(accent);
    this.rugBorderMat.emissive.set(accent);
    this.rugBorderMat.emissiveIntensity = 0.45 * neonGlow;
    this.dustMat.color.set(accent);
    this.dustMat.opacity = Math.min(0.88, 0.12 + 0.32 * neonGlow);
    if (this.stageLedMat) {
      this.stageLedMat.emissiveIntensity = 0.38 + 0.48 * neonGlow;
    }
    if (this.gamingRgbMat) {
      this.gamingRgbMat.emissiveIntensity = 0.45 + 0.48 * neonGlow;
    }

    for (const vis of this.itemVisuals.values()) {
      if (vis.item.kind === 'app') {
        vis.bodyMat.emissiveIntensity = 0.35 + 0.38 * neonGlow;
      }
    }
  }

  public setWeatherData(weather: RoomWeatherData | null, useFahrenheit: boolean) {
    this.weatherData = weather;
    this.useFahrenheit = useFahrenheit;
    this.deskWeather.update(weather, useFahrenheit);
    if (this.weatherOrbMesh && weather && !weather.loading && !weather.error) {
      const mat = this.weatherOrbMesh.material as THREE.MeshStandardMaterial;
      const t = weather.conditionType.toUpperCase();
      if (t.includes('THUNDER') || t.includes('STORM')) {
        mat.color.setHex(0xa855f7);
        mat.emissive.setHex(0x9333ea);
      } else if (t.includes('RAIN') || t.includes('SHOWER') || t.includes('DRIZZLE')) {
        mat.color.setHex(0x38bdf8);
        mat.emissive.setHex(0x0284c7);
      } else if (t.includes('SNOW')) {
        mat.color.setHex(0xe0f2fe);
        mat.emissive.setHex(0x7dd3fc);
      } else if (t.includes('CLOUD') || t.includes('OVERCAST')) {
        mat.color.setHex(0x94a3b8);
        mat.emissive.setHex(0x475569);
      } else {
        mat.color.setHex(weather.isDaytime ? 0xfbbf24 : 0x818cf8);
        mat.emissive.setHex(weather.isDaytime ? 0xf59e0b : 0x4f46e5);
      }
    }
  }

  public setMemoPreview(fileName: string, content: string, statusLabel: string) {
    this.deskMemo.update(fileName, content, statusLabel);
  }

  public update(
    delta: number,
    elapsed: number,
    tvState: TvState,
    marinPos?: THREE.Vector3
  ) {
    this.tvScreen.update(elapsed, tvState);
    this.deskClock.update();
    this.deskWeather.update(this.weatherData, this.useFahrenheit);
    if (this.weatherOrbMesh) {
      this.weatherOrbMesh.position.y = 0.63 + Math.sin(elapsed * 2.4) * 0.025;
    }
    if (this.activeRoomId === 'swimming_pool' && this.poolWaterMesh && this.poolFloatieMesh) {
      const wMat = this.poolWaterMesh.material as THREE.MeshStandardMaterial;
      wMat.emissiveIntensity = 0.4 + Math.sin(elapsed * 2.2) * 0.14;
      this.poolFloatieMesh.position.y = 0.16 + Math.sin(elapsed * 2.0) * 0.02;
      this.poolFloatieMesh.rotation.z = Math.sin(elapsed * 0.7) * 0.15;
    }
    if (this.activeRoomId === 'cooking_room' && this.stoveBurnerMat) {
      this.stoveBurnerMat.emissiveIntensity = 0.75 + Math.sin(elapsed * 4.0) * 0.25;
    }
    if (this.streamRingLight.visible) {
      this.streamRingLight.scale.setScalar(1 + Math.sin(elapsed * 4.0) * 0.04);
    }
    if (this.gameArenaGroup.visible) {
      if (this.appleMesh.visible) {
        this.appleMesh.position.y = 0.32 + Math.sin(elapsed * 4.5) * 0.07;
        this.appleMesh.rotation.y = elapsed * 2.2;
      }
      if (this.beaconGroup.visible) {
        this.beaconCrystal.position.y = 0.56 + Math.sin(elapsed * 4.0) * 0.1;
        this.beaconCrystal.rotation.y = elapsed * 2.6;
        const s = 1 + Math.sin(elapsed * 5.0) * 0.08;
        this.beaconGroup.scale.set(s, 1, s);
      }
    }

    this.tvScreenMat.emissiveIntensity = tvState.isOn ? 0.92 : 0.08;
    const lampScale = 0.45 + 0.75 * this.neonGlowMultiplier;
    this.lampPointLight.intensity = (tvState.isOn ? 1.8 : 1.1) * lampScale;
    this.lampBulbMat.emissiveIntensity = (tvState.isOn ? 2.0 : 1.1) * lampScale;

    this.updateCornerPlants(delta, elapsed, marinPos);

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

  private updateCornerPlants(delta: number, elapsed: number, marinPos?: THREE.Vector3) {
    let marinSpeed = 0;
    if (marinPos) {
      if (this.hasPrevMarinPos && delta > 0.0005) {
        _marinVel.copy(marinPos).sub(this.prevMarinPos).divideScalar(delta);
        marinSpeed = Math.hypot(_marinVel.x, _marinVel.z);
      } else {
        _marinVel.set(0, 0, 0);
        this.hasPrevMarinPos = true;
      }
      this.prevMarinPos.copy(marinPos);
    }

    const dt = Math.min(delta, 0.05);
    const stiffness = 68;
    const damping = 6.2;

    for (const plant of this.cornerPlants) {
      if (plant.burstCooldown > 0) {
        plant.burstCooldown = Math.max(0, plant.burstCooldown - dt);
      }

      // Gentle idle air-current sway
      let goalTiltX = Math.sin(elapsed * 1.1 + plant.phase) * 0.022;
      let goalTiltZ = Math.cos(elapsed * 0.9 + plant.phase * 1.3) * 0.018;
      let exciteTarget = 0;

      if (marinPos) {
        const dx = plant.x - marinPos.x;
        const dz = plant.z - marinPos.z;
        const dist = Math.hypot(dx, dz);
        const triggerRadius = 1.8;

        if (dist < triggerRadius) {
          const proximity = 1 - dist / triggerRadius;
          const speedBoost = THREE.MathUtils.clamp(marinSpeed / 1.35, 0.25, 1.5);
          const invDist = 1 / Math.max(dist, 0.05);
          const dirX = dx * invDist;
          const dirZ = dz * invDist;

          // Radial push away from Marin + airy wake from her movement velocity
          const pushStrength = (0.14 + 0.18 * proximity) * speedBoost;
          goalTiltZ += -dirX * pushStrength + _marinVel.x * 0.045 * proximity;
          goalTiltX += dirZ * pushStrength + _marinVel.z * 0.045 * proximity;

          // Impulse kick to spring velocity as she brushes past
          if (marinSpeed > 0.22) {
            const kick = proximity * Math.min(marinSpeed, 3.0) * 0.85 * dt;
            plant.velZ += -dirX * kick * 18;
            plant.velX += dirZ * kick * 18;
          }

          exciteTarget = THREE.MathUtils.clamp(0.35 + proximity * 0.72 * speedBoost, 0, 1);

          if (marinSpeed > 0.25 && dist < 1.6 && plant.burstCooldown <= 0) {
            this.spawnBurst(plant.x, 0.9, plant.z);
            plant.burstCooldown = 1.9;
          }
        }
      }

      // Second-order spring oscillator integration for organic bouncy plant sway
      const accX = stiffness * (goalTiltX - plant.tiltX) - damping * plant.velX;
      const accZ = stiffness * (goalTiltZ - plant.tiltZ) - damping * plant.velZ;
      plant.velX += accX * dt;
      plant.velZ += accZ * dt;
      plant.tiltX = THREE.MathUtils.clamp(plant.tiltX + plant.velX * dt, -0.42, 0.42);
      plant.tiltZ = THREE.MathUtils.clamp(plant.tiltZ + plant.velZ * dt, -0.42, 0.42);

      plant.foliagePivot.rotation.x = plant.tiltX;
      plant.foliagePivot.rotation.z = plant.tiltZ;

      plant.excite = THREE.MathUtils.damp(plant.excite, exciteTarget, 7, dt);
      plant.flutterPhase += dt * (2.0 + plant.excite * 13.0);

      // Subtle happy perk & glowing blossom/shoot shimmer when Marin walks close
      plant.foliagePivot.scale.set(
        1 + plant.excite * 0.04,
        1 + plant.excite * 0.075,
        1 + plant.excite * 0.04
      );
      plant.accentMat.emissiveIntensity = 0.09 + plant.excite * 0.72;

      for (const leaf of plant.leaves) {
        const flutter = Math.sin(plant.flutterPhase + leaf.phase) * (0.018 + plant.excite * 0.14);
        leaf.pivot.rotation.x = leaf.baseRotX + flutter;
        leaf.pivot.rotation.z =
          leaf.baseRotZ + Math.cos(plant.flutterPhase * 0.85 + leaf.phase) * (0.01 + plant.excite * 0.09);
      }
    }
  }

  public dispose() {
    this.tvScreen.dispose();
    this.deskClock.dispose();
    this.deskWeather.dispose();
    this.deskMemo.dispose();
    this.contactShadowTex.dispose();
    this.deskSurfaceMat.map?.dispose();
    this.deskSurfaceMat.dispose();
    this.wallMat.map?.dispose();
    this.wallMat.dispose();
    for (const tex of this.wallArtTextures) {
      tex.dispose();
    }
    this.wallArtTextures = [];
    for (const slot of this.customWallArtSlots.values()) {
      slot.artMat.map?.dispose();
      slot.artMat.dispose();
      slot.frameMat.dispose();
      slot.matMat.dispose();
    }
    this.customWallArtSlots.clear();
  }
}
