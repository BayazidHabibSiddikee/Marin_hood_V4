import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  CameraPresetId,
  DesktopItem,
  MarinActionType,
  MarinMood,
  MarinOutfitId,
  MirrorPose,
  MusicState,
  PhysicalGameOverlay,
  RoomWeatherData,
  TvState,
  WallpaperThemeId,
} from '../types/desktop';
import { INITIAL_TV_STATE, WORKSPACE_ROOMS } from '../data/initialDesktop';
import { MarinCharacter } from './marinCharacter';
import { DesktopEnvironment } from './desktopEnvironment';

export interface SceneCallbacks {
  onTouchMarin: (zone: 'head' | 'body' | 'hand') => void;
  onClickDesktopItem: (itemId: string) => void;
  onWalkToFloor?: (x: number, z: number) => void;
  onHoverLabel: (label: string | null) => void;
  onContextLostChange?: (lost: boolean) => void;
  onWebXrChange?: (mode: 'none' | 'vr' | 'ar', error?: string) => void;
}

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { pos: [number, number, number]; target: [number, number, number]; fov: number }
> = {
  desktop: { pos: [0, 5.2, 8.8], target: [0, 0.75, -0.2], fov: 44 },
  marin: { pos: [0.55, 1.78, 2.95], target: [0, 1.05, 0.35], fov: 38 },
  tv_lounge: { pos: [2.15, 2.05, 3.1], target: [3.2, 1.05, -0.65], fov: 40 },
  wallpaper: { pos: [-1.8, 3.55, 7.6], target: [0.4, 0.85, -0.2], fov: 48 },
};

const _pointer = new THREE.Vector2();
const _lookAtItemVec = new THREE.Vector3();
const _unitForward = new THREE.Vector3(0, 0, 1);
const _camQuatCurr = new THREE.Quaternion();
const _camOffsetCurr = new THREE.Vector3();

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

  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private marin: MarinCharacter;
  private env: DesktopEnvironment;
  private callbacks: SceneCallbacks;

  private tvState: TvState = INITIAL_TV_STATE;
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private lastHoverCheck = 0;
  private pointerDownPos = { x: 0, y: 0 };

  private isCameraTransitioning = false;
  private transitionProgress = 0;
  private transitionDuration = 1.05;
  private transitionArcLift = 0.45;
  private startLookAt = new THREE.Vector3(...CAMERA_PRESETS.desktop.target);
  private endLookAt = new THREE.Vector3(...CAMERA_PRESETS.desktop.target);
  private startCamQuat = new THREE.Quaternion();
  private endCamQuat = new THREE.Quaternion();
  private startCamRadius = 10;
  private endCamRadius = 10;
  private startFov = 44;
  private endFov = 44;
  private endCamPos = new THREE.Vector3(...CAMERA_PRESETS.desktop.pos);

  private xrRig: THREE.Group;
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
    this.controls.minDistance = 2.0;
    this.controls.maxDistance = 15.5;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.minPolarAngle = 0.2;
    this.controls.addEventListener('start', () => {
      this.isCameraTransitioning = false;
    });

    const hemiLight = new THREE.HemisphereLight(0xbcd4ff, 0x1b1626, 0.85);
    this.scene.add(hemiLight);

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

    const maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.env = new DesktopEnvironment(maxAnisotropy);
    this.scene.add(this.env.group);

    this.marin = new MarinCharacter(maxAnisotropy);
    this.scene.add(this.marin.root);

    this.raycaster = new THREE.Raycaster();
    this.raycaster.layers.set(1);

    // WebXR Controller Select Interactions (VR trigger / AR screen tap)
    for (let idx = 0; idx < 2; idx++) {
      const controller = this.renderer.xr.getController(idx);
      controller.addEventListener('selectstart', () => {
        if (this.xrMode === 'none') return;
        this.marin.triggerTouchReaction('head');
        this.env.spawnBurst(
          this.marin.root.position.x,
          1.45,
          this.marin.root.position.z
        );
        this.callbacks.onTouchMarin('head');
      });
      this.xrRig.add(controller);
    }

    if (!this.isSoftwareGl) {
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
              : `Open ${itemId.replace(/^(file|folder|app)-/, '')}`
          );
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
    this.rimLight.color.set(t.rimLight);
    this.env.setTheme(WORKSPACE_ROOMS[themeId] ? themeId : 'desktop_hood');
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
        this.marin.update(delta, elapsed);
        this.env.update(delta, elapsed, this.tvState);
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
    const preset = CAMERA_PRESETS[presetId];
    this.startLookAt.copy(this.controls.target);
    this.endLookAt.set(...preset.target);
    this.endCamPos.set(...preset.pos);

    const startOffset = _camOffsetCurr.copy(this.camera.position).sub(this.startLookAt);
    this.startCamRadius = Math.max(0.5, startOffset.length());
    startOffset.normalize();
    this.startCamQuat.setFromUnitVectors(_unitForward, startOffset);

    const endOffset = _lookAtItemVec.copy(this.endCamPos).sub(this.endLookAt);
    this.endCamRadius = Math.max(0.5, endOffset.length());
    endOffset.normalize();
    this.endCamQuat.setFromUnitVectors(_unitForward, endOffset);

    const travelDist = this.camera.position.distanceTo(this.endCamPos);
    this.transitionDuration = THREE.MathUtils.clamp(0.75 + travelDist * 0.075, 0.85, 1.45);
    this.transitionArcLift = THREE.MathUtils.clamp(travelDist * 0.065, 0.15, 0.72);
    this.transitionProgress = 0;

    this.startFov = this.camera.fov;
    this.endFov = preset.fov;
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
        this.transitionProgress = Math.min(
          1,
          this.transitionProgress + delta / this.transitionDuration
        );
        const t = this.transitionProgress;
        // Quintic ease-in-out for silky cinematic slow-in & slow-out
        const ease =
          t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;

        this.controls.target.lerpVectors(this.startLookAt, this.endLookAt, ease);

        _camQuatCurr.slerpQuaternions(this.startCamQuat, this.endCamQuat, ease);
        const radius = THREE.MathUtils.lerp(this.startCamRadius, this.endCamRadius, ease);
        _camOffsetCurr.copy(_unitForward).applyQuaternion(_camQuatCurr).multiplyScalar(radius);
        _camOffsetCurr.y += Math.sin(ease * Math.PI) * this.transitionArcLift;

        this.camera.position.copy(this.controls.target).add(_camOffsetCurr);

        const nextFov = THREE.MathUtils.lerp(this.startFov, this.endFov, ease);
        if (Math.abs(this.camera.fov - nextFov) > 0.01) {
          this.camera.fov = nextFov;
          this.camera.updateProjectionMatrix();
        }

        if (this.transitionProgress >= 1) {
          this.camera.position.copy(this.endCamPos);
          this.controls.target.copy(this.endLookAt);
          this.camera.fov = this.endFov;
          this.camera.updateProjectionMatrix();
          this.isCameraTransitioning = false;
        }
      }

      this.controls.update();
      this.marin.update(delta, elapsed);
      this.env.update(delta, elapsed, this.tvState);
      this.renderer.render(this.scene, this.camera);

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
    this.marin.dispose();
    this.env.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
