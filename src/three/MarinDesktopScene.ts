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
  TvState,
  WallpaperThemeId,
} from '../types/desktop';
import { INITIAL_TV_STATE, WORKSPACE_ROOMS } from '../data/initialDesktop';
import { MarinCharacter } from './marinCharacter';
import { DesktopEnvironment } from './desktopEnvironment';

export interface SceneCallbacks {
  onTouchMarin: (zone: 'head' | 'body' | 'hand') => void;
  onClickDesktopItem: (itemId: string) => void;
  onHoverLabel: (label: string | null) => void;
  onContextLostChange?: (lost: boolean) => void;
}

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  desktop: { pos: [0, 5.2, 8.8], target: [0, 0.75, -0.2] },
  marin: { pos: [0.5, 1.85, 3.1], target: [0, 1.05, 0.35] },
  tv_lounge: { pos: [2.4, 2.25, 3.3], target: [3.2, 0.95, -0.6] },
  wallpaper: { pos: [-1.4, 3.4, 7.2], target: [0.4, 0.8, -0.2] },
};

const _pointer = new THREE.Vector2();
const _targetCamPos = new THREE.Vector3();
const _targetLookPos = new THREE.Vector3();
const _lookAtItemVec = new THREE.Vector3();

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
  private desiredCamPos = new THREE.Vector3(...CAMERA_PRESETS.desktop.pos);
  private desiredLookAt = new THREE.Vector3(...CAMERA_PRESETS.desktop.target);

  constructor(container: HTMLElement, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 240);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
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
    this.scene.background = new THREE.Color(initTheme.skyBottom);
    this.scene.fog = new THREE.FogExp2(initTheme.fogColor, 0.022);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 120);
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
        canvas.style.cursor = 'pointer';
        if (obj.userData.marinZone === 'head') {
          this.callbacks.onHoverLabel('Pat Marin’s head');
        } else if (obj.userData.marinZone === 'hand') {
          this.callbacks.onHoverLabel('High-five Marin');
        } else if (obj.userData.marinZone === 'body') {
          this.callbacks.onHoverLabel('Poke Marin');
        } else if (obj.userData.desktopItemId) {
          const itemId = String(obj.userData.desktopItemId);
          this.callbacks.onHoverLabel(
            itemId === 'tv-lounge'
              ? 'Open TV Web & YouTube Browser'
              : itemId === 'desk-clock'
              ? 'Check Table Clock (Date & Time)'
              : `Open ${itemId.replace(/^(file|folder|app)-/, '')}`
          );
        } else {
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

  public setWallpaperTheme(themeId: WallpaperThemeId) {
    const t = WORKSPACE_ROOMS[themeId] ?? WORKSPACE_ROOMS.desktop_hood;
    this.scene.background = new THREE.Color(t.skyBottom);
    this.scene.fog = new THREE.FogExp2(t.fogColor, 0.022);
    this.keyLight.color.set(t.keyLight);
    this.rimLight.color.set(t.rimLight);
    this.env.setTheme(WORKSPACE_ROOMS[themeId] ? themeId : 'desktop_hood');
  }

  public setCameraPreset(presetId: CameraPresetId) {
    const preset = CAMERA_PRESETS[presetId];
    this.desiredCamPos.set(...preset.pos);
    this.desiredLookAt.set(...preset.target);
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
    const tick = () => {
      if (this.disposed) return;
      const rawDelta = this.clock.getDelta();
      const delta = Math.min(rawDelta, 0.08);
      const elapsed = this.clock.getElapsedTime();

      if (this.isCameraTransitioning) {
        const k = 6.5;
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.desiredCamPos.x, k, delta);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.desiredCamPos.y, k, delta);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.desiredCamPos.z, k, delta);

        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.desiredLookAt.x, k, delta);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.desiredLookAt.y, k, delta);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.desiredLookAt.z, k, delta);

        _targetCamPos.copy(this.camera.position).sub(this.desiredCamPos);
        _targetLookPos.copy(this.controls.target).sub(this.desiredLookAt);
        if (_targetCamPos.lengthSq() < 0.0005 && _targetLookPos.lengthSq() < 0.0005) {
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
