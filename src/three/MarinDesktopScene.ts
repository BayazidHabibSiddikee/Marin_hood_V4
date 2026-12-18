import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import type {
  CameraPresetId,
  DesktopItem,
  MarinActionType,
  MarinMood,
  MarinOutfitId,
  MirrorPose,
  MusicState,
  PhotoGradeSettings,
  PhysicalGameOverlay,
  RoomWallSettings,
  RoomWeatherData,
  SceneLightingSettings,
  TvState,
  WallArtSlotId,
  WallpaperThemeId,
} from '../types/desktop';
import { INITIAL_TV_STATE, WORKSPACE_ROOMS } from '../data/initialDesktop';
import {
  buildCssFilterString,
  buildEffectiveGrade,
  captureGradedImageFromSource,
  isNeutralGrade,
  PhotoGradeShader,
} from '../utils/photoFilters';
import { DEFAULT_SCENE_LIGHTING } from '../utils/sceneLighting';
import { MarinCharacter } from './marinCharacter';
import { DesktopEnvironment } from './desktopEnvironment';
import {
  WebXRSpatialWindowManager,
  type SpatialHitAction,
  type SpatialWindowContext,
} from './webxrSpatialWindows';
import { WebXRHandGestureController } from './webxrHandController';
import { WebXRHolographicHandMenu } from './webxrHandMenu';

export interface SceneCallbacks {
  onTouchMarin: (zone: 'head' | 'body' | 'hand') => void;
  onClickDesktopItem: (itemId: string) => void;
  onClickWallArt?: (slotId: WallArtSlotId) => void;
  onWalkToFloor?: (x: number, z: number) => void;
  onHoverLabel: (label: string | null) => void;
  onContextLostChange?: (lost: boolean) => void;
  onWebXrChange?: (mode: 'none' | 'vr' | 'ar', error?: string) => void;
  onSpatialWindowAction?: (action: SpatialHitAction) => void;
  onWebXrGesture?: (gesture: 'wave' | 'cheer' | 'status', label?: string | null) => void;
}

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { pos: [number, number, number]; target: [number, number, number]; fov: number }
> = {
  desktop: { pos: [0, 4.55, 8.65], target: [0, 1.15, -0.45], fov: 46 },
  marin: { pos: [0.65, 1.72, 2.75], target: [0, 1.02, 0.1], fov: 38 },
  portrait: { pos: [0.28, 1.56, 1.48], target: [0, 1.32, 0.05], fov: 32 },
  tv_lounge: { pos: [2.15, 2.05, 3.1], target: [3.2, 1.05, -0.65], fov: 40 },
  wallpaper: { pos: [-1.5, 3.15, 7.5], target: [0.45, 1.25, -0.55], fov: 48 },
  overhead: { pos: [0, 10.6, 2.4], target: [0, 0.35, -0.1], fov: 42 },
};

const _pointer = new THREE.Vector2();
const _lookAtItemVec = new THREE.Vector3();
const _springAcc = new THREE.Vector3();
const _springGoalPos = new THREE.Vector3();
const _springGoalTarget = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export class MarinDesktopScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private raycaster: THREE.Raycaster;
  private isSoftwareGl: boolean;

  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private neonPointLight: THREE.PointLight;
  private heroSpotLight: THREE.SpotLight;
  private marin: MarinCharacter;
  private env: DesktopEnvironment;
  private callbacks: SceneCallbacks;
  private activeLighting: SceneLightingSettings = { ...DEFAULT_SCENE_LIGHTING };

  private tvState: TvState = INITIAL_TV_STATE;
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private lastHoverCheck = 0;
  private pointerDownPos = { x: 0, y: 0 };

  // Second-order spring-physics damped camera transition + cinematic easing
  private isCameraTransitioning = false;
  private camGuideProgress = 1;
  private camGuideDuration = 0.55;
  private camArcLift = 0.35;
  private camStartPos = new THREE.Vector3(...CAMERA_PRESETS.desktop.pos);
  private camEndPos = new THREE.Vector3(...CAMERA_PRESETS.desktop.pos);
  private camStartTarget = new THREE.Vector3(...CAMERA_PRESETS.desktop.target);
  private camEndTarget = new THREE.Vector3(...CAMERA_PRESETS.desktop.target);
  private camStartFov = 44;
  private camEndFov = 44;
  private camSpringPos = new THREE.Vector3(...CAMERA_PRESETS.desktop.pos);
  private camSpringPosVel = new THREE.Vector3();
  private camSpringTarget = new THREE.Vector3(...CAMERA_PRESETS.desktop.target);
  private camSpringTargetVel = new THREE.Vector3();
  private camSpringFov = 44;
  private camSpringFovVel = 0;

  // Real-time GPU post-processing color grading & photo filter pass
  private composer: EffectComposer | null = null;
  private gradePass: ShaderPass | null = null;
  private activeGrade: PhotoGradeSettings = buildEffectiveGrade('natural', 1);

  private xrRig: THREE.Group;
  private spatialWindows: WebXRSpatialWindowManager;
  private handMenu: WebXRHolographicHandMenu;
  private xrHands: WebXRHandGestureController;
  private lastSpatialContext: SpatialWindowContext | null = null;
  private xrMode: 'none' | 'vr' | 'ar' = 'none';
  private activeXrSession: XRSession | null = null;
  private activeThemeId: WallpaperThemeId = 'desktop_hood';

  constructor(container: HTMLElement, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 240);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.xr.enabled = true;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const initTheme = WORKSPACE_ROOMS.desktop_hood;
    this.renderer.setClearColor(initTheme.skyBottom, 1);
    this.scene.background = new THREE.Color(initTheme.skyBottom);
    this.scene.fog = new THREE.FogExp2(initTheme.fogColor, 0.022);

    this.xrRig = new THREE.Group();
    this.scene.add(this.xrRig);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(CAMERA_PRESETS.desktop.fov, width / height, 0.1, 120);
    this.camera.position.set(...CAMERA_PRESETS.desktop.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...CAMERA_PRESETS.desktop.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 1.15;
    this.controls.maxDistance = 15.5;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.minPolarAngle = 0.16;
    this.controls.addEventListener('start', () => {
      this.isCameraTransitioning = false;
      this.camSpringPosVel.set(0, 0, 0);
      this.camSpringTargetVel.set(0, 0, 0);
      this.camSpringFovVel = 0;
    });

    this.hemiLight = new THREE.HemisphereLight(0xbcd4ff, 0x1b1626, 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(initTheme.keyLight, 2.2);
    this.keyLight.position.set(5.5, 8.5, 6.2);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.left = -7;
    this.keyLight.shadow.camera.right = 7;
    this.keyLight.shadow.camera.top = 7;
    this.keyLight.shadow.camera.bottom = -7;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(initTheme.rimLight, 1.35);
    this.rimLight.position.set(-6, 4.5, -6);
    this.scene.add(this.rimLight);

    this.neonPointLight = new THREE.PointLight(initTheme.rimLight, 2.4, 11, 1.5);
    this.neonPointLight.position.set(-2.6, 2.1, -1.8);
    this.scene.add(this.neonPointLight);

    this.heroSpotLight = new THREE.SpotLight(0xfff5eb, 4.2, 20, Math.PI / 5.2, 0.52, 1.15);
    this.heroSpotLight.position.set(1.25, 6.2, 3.6);
    this.heroSpotLight.target.position.set(0, 1.0, 0);
    this.scene.add(this.heroSpotLight.target);
    this.scene.add(this.heroSpotLight);

    const maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.env = new DesktopEnvironment(maxAnisotropy);
    this.scene.add(this.env.group);

    this.marin = new MarinCharacter(maxAnisotropy);
    this.scene.add(this.marin.root);

    this.spatialWindows = new WebXRSpatialWindowManager(maxAnisotropy);
    this.scene.add(this.spatialWindows.group);

    this.handMenu = new WebXRHolographicHandMenu(maxAnisotropy);
    this.scene.add(this.handMenu.group);

    this.raycaster = new THREE.Raycaster();
    this.raycaster.layers.set(1);

    this.xrHands = new WebXRHandGestureController(
      this.renderer,
      this.scene,
      this.xrRig,
      this.spatialWindows,
      {
        onTouchMarin: (zone) => {
          this.marin.triggerTouchReaction(zone);
          this.env.spawnBurst(
            this.marin.root.position.x,
            zone === 'head' ? 1.55 : 1.0,
            this.marin.root.position.z
          );
          this.callbacks.onTouchMarin(zone);
        },
        onClickDesktopItem: (itemId) => {
          this.env.highlightItem(itemId);
          this.callbacks.onClickDesktopItem(itemId);
        },
        onWalkToFloor: (x, z) => {
          this.walkMarinToPoint(x, z);
          this.callbacks.onWalkToFloor?.(x, z);
        },
        onSpatialAction: (action) => {
          if (action.kind === 'exit_xr') {
            void this.exitWebXR();
            return;
          }
          if (action.kind === 'toggle_hand_menu_pin') {
            this.handMenu.togglePinned();
            this.callbacks.onSpatialWindowAction?.(action);
            return;
          }
          if (action.kind === 'toggle_hand_menu_open') {
            this.handMenu.toggleExpanded();
            this.callbacks.onSpatialWindowAction?.(action);
            return;
          }
          if (action.kind === 'marin_dance') {
            this.commandMarin('idol_dance', 'excited');
          }
          this.callbacks.onSpatialWindowAction?.(action);
        },
        onWaveAtMarin: () => {
          this.commandMarin('wave', 'happy');
          this.callbacks.onWebXrGesture?.('wave');
        },
        onTwoHandCheer: () => {
          this.commandMarin('cheer', 'excited');
          this.callbacks.onWebXrGesture?.('cheer');
        },
        onGestureStatus: (label) => {
          this.callbacks.onWebXrGesture?.('status', label);
        },
        onHoverHitKey: (hitKey) => {
          this.handMenu.setHoveredHitKey(hitKey);
        },
      }
    );

    if (!this.isSoftwareGl) {
      const rt = new THREE.WebGLRenderTarget(width, height, {
        type: THREE.HalfFloatType,
        samples: 4,
      });
      this.composer = new EffectComposer(this.renderer, rt);
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(width, height);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.composer.addPass(new OutputPass());
      this.gradePass = new ShaderPass(PhotoGradeShader);
      this.composer.addPass(this.gradePass);
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.startLoop();
  }

  private bindEvents() {
    const canvas = this.renderer.domElement;

    const onPointerDown = (e: PointerEvent) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      if (dx * dx + dy * dy > 36) return;

      const rect = canvas.getBoundingClientRect();
      _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(_pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.scene.children, true);
      if (hits.length === 0) return;

      const hitObj = hits[0].object;
      if (hitObj.userData.marinZone) {
        const zone = hitObj.userData.marinZone as 'head' | 'body' | 'hand';
        this.marin.triggerTouchReaction(zone);
        this.env.spawnBurst(
          this.marin.root.position.x,
          zone === 'head' ? 1.55 : 1.0,
          this.marin.root.position.z
        );
        this.callbacks.onTouchMarin(zone);
      } else if (hitObj.userData.desktopItemId) {
        const itemId = hitObj.userData.desktopItemId as string;
        this.env.highlightItem(itemId);
        this.callbacks.onClickDesktopItem(itemId);
      } else if (hitObj.userData.wallArtSlot) {
        this.callbacks.onClickWallArt?.(hitObj.userData.wallArtSlot as WallArtSlotId);
      } else if (hitObj.userData.desktopFloor) {
        const pt = hits[0].point;
        const clampedX = THREE.MathUtils.clamp(pt.x, -5.2, 5.2);
        const clampedZ = THREE.MathUtils.clamp(pt.z, -3.2, 3.4);
        this.walkMarinToPoint(clampedX, clampedZ);
        this.callbacks.onWalkToFloor?.(clampedX, clampedZ);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      // Live2D-style subtle cursor gaze tracking
      this.marin.setCursorGaze(nx, ny);

      const now = performance.now();
      if (now - this.lastHoverCheck < 50) return;
      this.lastHoverCheck = now;

      _pointer.set(nx, ny);
      this.raycaster.setFromCamera(_pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.scene.children, true);
      if (hits.length > 0) {
        const obj = hits[0].object;
        if (obj.userData.marinZone === 'head') {
          canvas.style.cursor = 'pointer';
          this.callbacks.onHoverLabel('Pat Marin’s head');
        } else if (obj.userData.marinZone === 'hand') {
          canvas.style.cursor = 'pointer';
          this.callbacks.onHoverLabel('High-five Marin');
        } else if (obj.userData.marinZone === 'body') {
          canvas.style.cursor = 'pointer';
          this.callbacks.onHoverLabel('Poke Marin');
        } else if (obj.userData.desktopItemId) {
          canvas.style.cursor = 'pointer';
          const itemId = String(obj.userData.desktopItemId);
          this.callbacks.onHoverLabel(
            itemId === 'tv-lounge'
              ? 'Open TV Web & YouTube Browser'
              : itemId === 'desk-clock'
              ? 'Check Table Clock (Date & Time)'
              : itemId === 'desk-weather'
              ? 'Check Room Weather Forecast'
              : itemId === 'desk-memo'
              ? 'Open Quick Scratchpad Memo'
              : itemId === 'app-workspace'
              ? 'Open Google Workspace (Drive · Gmail · Meet · Forms)'
              : itemId === 'app-livestream'
              ? 'Open Marin Live Stream Studio'
              : itemId === 'app-games'
              ? 'Open Gaming Room (7 Physical & Gesture Games)'
              : itemId === 'app-youtube'
              ? 'Open Daily YouTube Creator Studio'
              : itemId === 'app-schedule'
              ? 'Open Time & Weather Daily Schedule'
              : itemId === 'app-camera'
              ? 'Open Photo Filters & Screenshot Studio'
              : `Open ${itemId.replace(/^(file|folder|app)-/, '')}`
          );
        } else if (obj.userData.wallArtSlot) {
          canvas.style.cursor = 'pointer';
          this.callbacks.onHoverLabel('Customize Wall Artwork & Frame');
        } else if (obj.userData.desktopFloor) {
          canvas.style.cursor = 'crosshair';
          this.callbacks.onHoverLabel('Click desktop to walk Marin here');
        } else {
          canvas.style.cursor = 'grab';
          this.callbacks.onHoverLabel(null);
        }
      } else {
        canvas.style.cursor = 'grab';
        this.callbacks.onHoverLabel(null);
      }
    };

    const onResize = () => {
      if (this.disposed) return;
      const w = Math.max(this.container.clientWidth, 320);
      const h = Math.max(this.container.clientHeight, 240);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      if (this.composer) {
        this.composer.setPixelRatio(this.renderer.getPixelRatio());
        this.composer.setSize(w, h);
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      this.callbacks.onContextLostChange?.(true);
    };

    const onContextRestored = () => {
      this.callbacks.onContextLostChange?.(false);
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);
    window.addEventListener('resize', onResize);

    this.cleanupListeners = () => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      window.removeEventListener('resize', onResize);
    };
  }

  private cleanupListeners: () => void = () => {};

  public syncDesktopItems(items: DesktopItem[]) {
    this.env.syncDesktopItems(items);
  }

  public setTvState(tv: TvState) {
    this.tvState = tv;
  }

  public setMarinOutfit(outfitId: MarinOutfitId) {
    this.marin.setOutfit(outfitId);
    this.env.spawnBurst(this.marin.root.position.x, 1.1, this.marin.root.position.z);
  }

  public setMirrorState(active: boolean, pose?: MirrorPose) {
    this.marin.setMirrorState(active, pose);
  }

  public setMusicState(music: MusicState) {
    this.marin.setMusicState(music.isPlaying, music.beatEnergy);
  }

  public setWeatherData(weather: RoomWeatherData | null, useFahrenheit: boolean) {
    this.env.setWeatherData(weather, useFahrenheit);
  }

  public setMemoPreview(fileName: string, content: string, statusLabel: string) {
    this.env.setMemoPreview(fileName, content, statusLabel);
  }

  public setLivestreamRig(isLive: boolean) {
    this.env.setLivestreamRig(isLive);
  }

  public setGameOverlay(overlay: PhysicalGameOverlay | null) {
    this.env.setGameOverlay(overlay);
  }

  public walkMarinToPoint(x: number, z: number, speed = 2.55, silent = false) {
    if (!silent) {
      this.env.spawnBurst(x, 0.15, z);
    }
    this.marin.walkTo(x, z, undefined, undefined, speed);
  }

  public setWallpaperTheme(themeId: WallpaperThemeId) {
    this.activeThemeId = themeId;
    const t = WORKSPACE_ROOMS[themeId] ?? WORKSPACE_ROOMS.desktop_hood;
    this.renderer.setClearColor(t.skyBottom, this.xrMode === 'ar' ? 0 : 1);
    if (this.xrMode !== 'ar') {
      this.scene.background = new THREE.Color(t.skyBottom);
      this.scene.fog = new THREE.FogExp2(t.fogColor, 0.022);
    }
    this.keyLight.color.set(t.keyLight);
    const activeNeon = this.activeLighting.neonColor || t.rimLight;
    this.rimLight.color.set(activeNeon);
    this.neonPointLight.color.set(activeNeon);
    this.env.setTheme(WORKSPACE_ROOMS[themeId] ? themeId : 'desktop_hood');
    this.env.setLightingControls(this.activeLighting.neonGlow, this.activeLighting.neonColor);
  }

  public setRoomWallSettings(settings: RoomWallSettings) {
    this.env.setWallSettings(settings);
  }

  public setSceneLighting(settings: SceneLightingSettings) {
    this.activeLighting = { ...settings };
    const t = WORKSPACE_ROOMS[this.activeThemeId] ?? WORKSPACE_ROOMS.desktop_hood;
    const accent = settings.neonColor || t.rimLight;

    this.hemiLight.intensity = 0.85 * settings.ambientIntensity;
    this.scene.environmentIntensity = THREE.MathUtils.clamp(
      0.16 + 0.84 * settings.ambientIntensity,
      0.08,
      2.0
    );
    this.keyLight.intensity =
      0.35 + 1.85 * Math.min(settings.ambientIntensity, 1.5);

    this.rimLight.color.set(accent);
    this.rimLight.intensity = 1.35 * settings.neonGlow;
    this.neonPointLight.color.set(accent);
    this.neonPointLight.intensity = 2.6 * settings.neonGlow;

    this.heroSpotLight.color.set(settings.spotlightColor || '#fff5eb');
    this.heroSpotLight.intensity = 6.2 * settings.spotlightIntensity;

    this.env.setLightingControls(settings.neonGlow, settings.neonColor);
  }

  public setPhotoGrade(grade: PhotoGradeSettings) {
    this.activeGrade = grade;
    if (this.gradePass) {
      const u = this.gradePass.uniforms;
      u.uExposure.value = grade.exposure;
      u.uContrast.value = grade.contrast;
      u.uSaturation.value = grade.saturation;
      u.uTemperature.value = grade.temperature;
      u.uTint.value = grade.tint;
      u.uVignette.value = grade.vignette;
      u.uGrain.value = grade.grain;
      u.uFade.value = grade.fade;
      (u.uShadowTint.value as THREE.Vector3).set(...grade.shadowTint);
      u.uShadowStrength.value = grade.shadowStrength;
      (u.uHighlightTint.value as THREE.Vector3).set(...grade.highlightTint);
      u.uHighlightStrength.value = grade.highlightStrength;
      u.uIntensity.value = grade.intensity;
    }

    if (this.isSoftwareGl) {
      this.renderer.domElement.style.filter = isNeutralGrade(grade)
        ? 'none'
        : buildCssFilterString(grade);
    } else {
      this.renderer.domElement.style.filter = 'none';
    }
  }

  public captureLiveScreenshot(grade?: PhotoGradeSettings): string {
    const effective = grade ?? this.activeGrade;
    const canvas = this.renderer.domElement;
    // Synchronous render immediately before reading drawing buffer (per Three.js guidelines)
    this.renderer.render(this.scene, this.camera);
    return captureGradedImageFromSource(canvas, canvas.width, canvas.height, effective, 1280);
  }

  public async getXrSupport(): Promise<{ vr: boolean; ar: boolean }> {
    if (typeof navigator === 'undefined' || !('xr' in navigator) || !navigator.xr) {
      return { vr: false, ar: false };
    }
    try {
      const [vr, ar] = await Promise.all([
        navigator.xr.isSessionSupported('immersive-vr').catch(() => false),
        navigator.xr.isSessionSupported('immersive-ar').catch(() => false),
      ]);
      return { vr, ar };
    } catch {
      return { vr: false, ar: false };
    }
  }

  public syncSpatialWindows(ctx: SpatialWindowContext) {
    this.lastSpatialContext = ctx;
    this.spatialWindows.sync(ctx, this.marin.root.position);
  }

  public async enterWebXR(sessionMode: 'immersive-vr' | 'immersive-ar'): Promise<void> {
    if (typeof navigator === 'undefined' || !('xr' in navigator) || !navigator.xr) {
      const msg = 'WebXR is not available in this browser. Open on a VR/AR headset or WebXR browser.';
      this.callbacks.onWebXrChange?.('none', msg);
      return;
    }

    if (this.activeXrSession) {
      await this.exitWebXR();
    }

    try {
      const supported = await navigator.xr.isSessionSupported(sessionMode);
      if (!supported) {
        const label = sessionMode === 'immersive-ar' ? 'AR pass-through' : 'VR headset';
        const msg = `${label} mode is not supported on this device/browser.`;
        this.callbacks.onWebXrChange?.('none', msg);
        return;
      }

      const session = await navigator.xr.requestSession(sessionMode, {
        optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
      });

      this.activeXrSession = session;
      this.xrMode = sessionMode === 'immersive-ar' ? 'ar' : 'vr';
      this.controls.enabled = false;
      this.isCameraTransitioning = false;

      // Place XR rig right in front of Marin at eye-level scale
      this.xrRig.position.set(
        this.marin.root.position.x,
        0,
        this.marin.root.position.z + 1.65
      );
      this.xrRig.add(this.camera);
      this.camera.position.set(0, 1.45, 0);

      this.spatialWindows.setVisible(true, this.marin.root.position);
      if (this.lastSpatialContext) {
        this.spatialWindows.sync(this.lastSpatialContext, this.marin.root.position);
      }
      this.handMenu.setActive(true, this.marin.root.position);
      this.xrHands.setActive(true);

      if (this.xrMode === 'ar') {
        this.scene.background = null;
        this.scene.fog = null;
        this.renderer.setClearAlpha(0);
        this.env.setArPassthrough(true);
      }

      try {
        this.renderer.xr.setReferenceSpaceType('local-floor');
      } catch {
        this.renderer.xr.setReferenceSpaceType('local');
      }

      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);

      await this.renderer.xr.setSession(session);
      this.renderer.setAnimationLoop(() => {
        if (this.disposed) return;
        const delta = Math.min(this.clock.getDelta(), 0.08);
        const elapsed = this.clock.getElapsedTime();
        this.xrHands.update(delta, this.marin.root);
        this.handMenu.update(delta, elapsed, this.camera, this.xrHands.getHandAnchors());
        this.marin.update(delta, elapsed);
        this.heroSpotLight.target.position.set(
          this.marin.root.position.x,
          1.0,
          this.marin.root.position.z
        );
        this.env.update(delta, elapsed, this.tvState, this.marin.root.position);
        this.renderer.render(this.scene, this.camera);
      });

      session.addEventListener('end', () => {
        this.restoreFromWebXR();
      });

      this.callbacks.onWebXrChange?.(this.xrMode);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to start WebXR session.';
      this.restoreFromWebXR();
      this.callbacks.onWebXrChange?.('none', msg);
    }
  }

  public async exitWebXR(): Promise<void> {
    if (this.activeXrSession) {
      try {
        await this.activeXrSession.end();
      } catch {
        this.restoreFromWebXR();
      }
    }
  }

  private restoreFromWebXR() {
    this.activeXrSession = null;
    this.xrMode = 'none';
    this.renderer.setAnimationLoop(null);
    this.xrHands.setActive(false);
    this.handMenu.setActive(false);
    this.spatialWindows.setVisible(false);

    if (this.camera.parent === this.xrRig) {
      this.xrRig.remove(this.camera);
      this.scene.add(this.camera);
    }

    const t = WORKSPACE_ROOMS[this.activeThemeId] ?? WORKSPACE_ROOMS.desktop_hood;
    this.renderer.setClearColor(t.skyBottom, 1);
    this.renderer.setClearAlpha(1);
    this.scene.background = new THREE.Color(t.skyBottom);
    this.scene.fog = new THREE.FogExp2(t.fogColor, 0.022);
    this.env.setArPassthrough(false);

    this.camera.position.set(...CAMERA_PRESETS.desktop.pos);
    this.controls.target.set(...CAMERA_PRESETS.desktop.target);
    this.controls.enabled = true;
    this.controls.update();

    this.callbacks.onWebXrChange?.('none');
    if (!this.disposed) {
      this.startLoop();
    }
  }

  public setCameraPreset(presetId: CameraPresetId) {
    const preset = CAMERA_PRESETS[presetId] ?? CAMERA_PRESETS.desktop;

    if (!this.isCameraTransitioning) {
      this.camSpringPos.copy(this.camera.position);
      this.camSpringPosVel.set(0, 0, 0);
      this.camSpringTarget.copy(this.controls.target);
      this.camSpringTargetVel.set(0, 0, 0);
      this.camSpringFov = this.camera.fov;
      this.camSpringFovVel = 0;
      this.camStartPos.copy(this.camera.position);
      this.camStartTarget.copy(this.controls.target);
      this.camStartFov = this.camera.fov;
    } else {
      // Carry momentum seamlessly if the user switches angles mid-transition
      this.camStartPos.copy(this.camSpringPos);
      this.camStartTarget.copy(this.camSpringTarget);
      this.camStartFov = this.camSpringFov;
    }

    if (presetId === 'marin' || presetId === 'portrait') {
      const mx = this.marin.root.position.x;
      const mz = this.marin.root.position.z;
      this.camEndPos.set(preset.pos[0] + mx, preset.pos[1], preset.pos[2] + mz);
      this.camEndTarget.set(preset.target[0] + mx, preset.target[1], preset.target[2] + mz);
    } else {
      this.camEndPos.set(...preset.pos);
      this.camEndTarget.set(...preset.target);
    }

    const travelDist = this.camStartPos.distanceTo(this.camEndPos);
    this.camGuideDuration = THREE.MathUtils.clamp(0.32 + travelDist * 0.042, 0.36, 0.72);
    this.camArcLift = THREE.MathUtils.clamp(travelDist * 0.055, 0.1, 0.58);
    this.camGuideProgress = 0;
    this.camEndFov = preset.fov;
    this.isCameraTransitioning = true;
  }

  public moveMarinToItem(item: DesktopItem, onArrive?: () => void) {
    const ix = item.position[0];
    const iz = item.position[2];
    const offsetX = ix >= 0 ? -0.75 : 0.75;
    const standX = THREE.MathUtils.clamp(ix + offsetX, -5.2, 5.2);
    const standZ = THREE.MathUtils.clamp(iz + 0.65, -3.2, 3.4);

    _lookAtItemVec.set(ix, 0.5, iz);
    this.marin.walkTo(standX, standZ, _lookAtItemVec, () => {
      this.marin.triggerAction('touch_item');
      this.env.highlightItem(item.id);
      this.env.spawnBurst(ix, 0.7, iz);
      onArrive?.();
    });
  }

  public commandMarin(action: MarinActionType, mood?: MarinMood) {
    if (mood) this.marin.setMood(mood);
    this.marin.triggerAction(action);
    if (
      action === 'idol_dance' ||
      action === 'twirl_pose' ||
      action === 'cheer' ||
      action === 'headpat' ||
      action === 'groove'
    ) {
      this.env.spawnBurst(
        this.marin.root.position.x,
        1.5,
        this.marin.root.position.z
      );
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop() {
    if (this.xrMode !== 'none') return;
    const tick = () => {
      if (this.disposed || this.xrMode !== 'none') return;
      const rawDelta = this.clock.getDelta();
      const delta = Math.min(rawDelta, 0.08);
      const elapsed = this.clock.getElapsedTime();

      if (this.isCameraTransitioning) {
        // Sub-step spring physics integration for unconditional stability
        const steps = Math.max(1, Math.min(4, Math.ceil(delta / (1 / 60))));
        const subDt = delta / steps;
        for (let s = 0; s < steps; s++) {
          this.camGuideProgress = Math.min(
            1,
            this.camGuideProgress + subDt / this.camGuideDuration
          );
          const t = this.camGuideProgress;
          // Quintic smoothstep cinematic easing on the spring equilibrium curve
          const ease =
            t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;

          _springGoalTarget.lerpVectors(this.camStartTarget, this.camEndTarget, ease);
          _springGoalPos.lerpVectors(this.camStartPos, this.camEndPos, ease);
          _springGoalPos.y += Math.sin(ease * Math.PI) * this.camArcLift;
          const goalFov = THREE.MathUtils.lerp(this.camStartFov, this.camEndFov, ease);

          // Second-order damped harmonic oscillator (pos: k=42, zeta=0.86 -> c=11.14)
          _springAcc
            .copy(this.camSpringPos)
            .sub(_springGoalPos)
            .multiplyScalar(-42)
            .addScaledVector(this.camSpringPosVel, -11.14);
          this.camSpringPosVel.addScaledVector(_springAcc, subDt);
          this.camSpringPos.addScaledVector(this.camSpringPosVel, subDt);

          // Look-at target spring (k=52, zeta=0.90 -> c=12.98)
          _springAcc
            .copy(this.camSpringTarget)
            .sub(_springGoalTarget)
            .multiplyScalar(-52)
            .addScaledVector(this.camSpringTargetVel, -12.98);
          this.camSpringTargetVel.addScaledVector(_springAcc, subDt);
          this.camSpringTarget.addScaledVector(this.camSpringTargetVel, subDt);

          // Lens FOV spring (k=40, zeta=0.90 -> c=11.38)
          const fovAcc = -40 * (this.camSpringFov - goalFov) - 11.38 * this.camSpringFovVel;
          this.camSpringFovVel += fovAcc * subDt;
          this.camSpringFov += this.camSpringFovVel * subDt;
        }

        this.camera.position.copy(this.camSpringPos);
        this.controls.target.copy(this.camSpringTarget);
        if (Math.abs(this.camera.fov - this.camSpringFov) > 0.01) {
          this.camera.fov = this.camSpringFov;
          this.camera.updateProjectionMatrix();
        }

        if (
          this.camGuideProgress >= 1 &&
          this.camSpringPos.distanceTo(this.camEndPos) < 0.005 &&
          this.camSpringPosVel.length() < 0.012 &&
          this.camSpringTarget.distanceTo(this.camEndTarget) < 0.005 &&
          Math.abs(this.camSpringFov - this.camEndFov) < 0.02
        ) {
          this.camera.position.copy(this.camEndPos);
          this.controls.target.copy(this.camEndTarget);
          this.camera.fov = this.camEndFov;
          this.camera.updateProjectionMatrix();
          this.isCameraTransitioning = false;
        }
      }

      this.controls.update();
      this.marin.update(delta, elapsed);
      this.heroSpotLight.target.position.set(
        this.marin.root.position.x,
        1.0,
        this.marin.root.position.z
      );
      this.env.update(delta, elapsed, this.tvState, this.marin.root.position);

      if (
        this.composer &&
        this.gradePass &&
        !this.isSoftwareGl &&
        !isNeutralGrade(this.activeGrade)
      ) {
        this.gradePass.uniforms.uTime.value = elapsed;
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public dispose() {
    this.disposed = true;
    if (this.activeXrSession) {
      void this.activeXrSession.end().catch(() => {});
    }
    this.renderer.setAnimationLoop(null);
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.cleanupListeners();
    this.controls.dispose();
    this.composer?.dispose();
    this.xrHands.dispose();
    this.handMenu.dispose();
    this.spatialWindows.dispose();
    this.marin.dispose();
    this.env.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
