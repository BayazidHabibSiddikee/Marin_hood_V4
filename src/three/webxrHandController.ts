import * as THREE from 'three';
import { XRHandModelFactory } from 'three/addons/webxr/XRHandModelFactory.js';
import type { SpatialHitAction, WebXRSpatialWindowManager } from './webxrSpatialWindows';
import type { HandAnchorSample } from './webxrHandMenu';

export type HandGesturePose = 'none' | 'open' | 'point' | 'pinch' | 'fist';

export interface WebXRHandCallbacks {
  onTouchMarin: (zone: 'head' | 'body' | 'hand') => void;
  onClickDesktopItem: (itemId: string) => void;
  onWalkToFloor: (x: number, z: number) => void;
  onSpatialAction: (action: SpatialHitAction) => void;
  onWaveAtMarin: () => void;
  onTwoHandCheer: () => void;
  onGestureStatus?: (label: string | null) => void;
  onHoverHitKey?: (hitKey: string | null) => void;
}

interface HandChannel {
  index: number;
  handedness: 'left' | 'right' | 'unknown';
  isTracked: boolean;
  controller: THREE.XRTargetRaySpace;
  hand: THREE.XRHandSpace;
  wandGroup: THREE.Group;
  beamMesh: THREE.Mesh;
  beamMat: THREE.MeshBasicMaterial;
  cursorMesh: THREE.Mesh;
  cursorMat: THREE.MeshBasicMaterial;
  reticleRing: THREE.Mesh;
  pinchActive: boolean;
  fistActive: boolean;
  controllerTriggerActive: boolean;
  pose: HandGesturePose;
  hasHandData: boolean;
  prevWristWorld: THREE.Vector3;
  hasPrevWrist: boolean;
  waveScore: number;
  waveCooldown: number;
  touchCooldown: number;
  dragTarget: THREE.Object3D | null;
  dragDistance: number;
  dragOffset: THREE.Vector3;
  rayOrigin: THREE.Vector3;
  rayDir: THREE.Vector3;
  wristWorld: THREE.Vector3;
}

// Pre-allocated math scratch helpers (Zero-GC inside XR animation loop)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _vecWrist = new THREE.Vector3();
const _vecThumb = new THREE.Vector3();
const _vecIndex = new THREE.Vector3();
const _vecIndexProx = new THREE.Vector3();
const _vecMid = new THREE.Vector3();
const _vecRing = new THREE.Vector3();
const _vecPinky = new THREE.Vector3();
const _matRot = new THREE.Matrix4();
const _marinHead = new THREE.Vector3();
const _marinBody = new THREE.Vector3();
const _marinLeftHand = new THREE.Vector3();
const _marinRightHand = new THREE.Vector3();

const PINCH_ENTER_DIST = 0.028;
const PINCH_EXIT_DIST = 0.044;
const RAY_DEFAULT_LEN = 2.6;

export class WebXRHandGestureController {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly xrRig: THREE.Group;
  private readonly spatialWindows: WebXRSpatialWindowManager;
  private readonly callbacks: WebXRHandCallbacks;
  private readonly raycaster = new THREE.Raycaster();
  private readonly handFactory = new XRHandModelFactory();
  private readonly channels: HandChannel[] = [];
  private readonly handAnchors: HandAnchorSample[] = [];

  private twoHandHoldTime = 0;
  private twoHandCooldown = 0;
  private activeHoverKey: string | null = null;
  private activeGestureLabel: string | null = null;
  private cleanupFns: Array<() => void> = [];

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    xrRig: THREE.Group,
    spatialWindows: WebXRSpatialWindowManager,
    callbacks: WebXRHandCallbacks
  ) {
    this.renderer = renderer;
    this.scene = scene;
    this.xrRig = xrRig;
    this.spatialWindows = spatialWindows;
    this.callbacks = callbacks;
    this.raycaster.layers.set(1);
    this.raycaster.far = 8.5;

    for (let i = 0; i < 2; i++) {
      const ch = this.createChannel(i);
      this.channels.push(ch);
      this.handAnchors.push({
        tracked: false,
        handedness: 'unknown',
        worldPos: ch.wristWorld,
      });
    }
  }

  private createChannel(index: number): HandChannel {
    const controller = this.renderer.xr.getController(index);
    const hand = this.renderer.xr.getHand(index);
    // Procedural instanced sphere joint mesh — zero external network/404 dependencies
    const handModel = this.handFactory.createHandModel(hand, 'spheres');
    hand.add(handModel);

    // Sleek procedural controller wand when physical VR controllers are used
    const wandGroup = new THREE.Group();
    const gripMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.014, 0.12, 12),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.6 })
    );
    gripMesh.rotation.x = Math.PI * 0.36;
    const tipRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.019, 0.004, 8, 18),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.75,
        roughness: 0.2,
      })
    );
    tipRing.position.set(0, 0.015, -0.055);
    wandGroup.add(gripMesh, tipRing);
    wandGroup.visible = false;
    controller.add(wandGroup);

    // Aim Laser Beam (lives in scene root so world coordinates update directly)
    const beamGeo = new THREE.CylinderGeometry(0.0022, 0.0034, 1, 8);
    beamGeo.translate(0, 0.5, 0);
    beamGeo.rotateX(-Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const beamMesh = new THREE.Mesh(beamGeo, beamMat);
    beamMesh.visible = false;
    this.scene.add(beamMesh);

    const cursorMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.9,
    });
    const cursorMesh = new THREE.Mesh(new THREE.SphereGeometry(0.015, 12, 12), cursorMat);
    cursorMesh.visible = false;
    this.scene.add(cursorMesh);

    const reticleRing = new THREE.Mesh(
      new THREE.RingGeometry(0.022, 0.032, 24),
      new THREE.MeshBasicMaterial({
        color: 0xfb7185,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    reticleRing.visible = false;
    this.scene.add(reticleRing);

    this.xrRig.add(controller);
    this.xrRig.add(hand);

    const ch: HandChannel = {
      index,
      handedness: index === 0 ? 'left' : 'right',
      isTracked: false,
      controller,
      hand,
      wandGroup,
      beamMesh,
      beamMat,
      cursorMesh,
      cursorMat,
      reticleRing,
      pinchActive: false,
      fistActive: false,
      controllerTriggerActive: false,
      pose: 'none',
      hasHandData: false,
      prevWristWorld: new THREE.Vector3(),
      hasPrevWrist: false,
      waveScore: 0,
      waveCooldown: 0,
      touchCooldown: 0,
      dragTarget: null,
      dragDistance: 1.2,
      dragOffset: new THREE.Vector3(),
      rayOrigin: new THREE.Vector3(),
      rayDir: new THREE.Vector3(0, 0, -1),
      wristWorld: new THREE.Vector3(),
    };

    const onControllerConnected = (e: { data: XRInputSource }) => {
      const hasHand = Boolean(e.data?.hand);
      ch.hasHandData = hasHand;
      ch.handedness =
        e.data?.handedness === 'left' || e.data?.handedness === 'right'
          ? e.data.handedness
          : 'unknown';
      ch.wandGroup.visible = !hasHand;
    };
    const onControllerDisconnected = () => {
      ch.hasHandData = false;
      ch.isTracked = false;
      ch.wandGroup.visible = false;
      ch.dragTarget = null;
      ch.beamMesh.visible = false;
      ch.cursorMesh.visible = false;
      ch.reticleRing.visible = false;
    };
    const onSelectStart = () => {
      if (ch.hasHandData) return; // Hand-tracking pinch handles selection cleanly
      ch.controllerTriggerActive = true;
      this.triggerPrimarySelect(ch);
    };
    const onSelectEnd = () => {
      ch.controllerTriggerActive = false;
      if (!ch.pinchActive && !ch.fistActive) {
        ch.dragTarget = null;
      }
    };
    const onSqueezeStart = () => {
      if (ch.hasHandData) return;
      this.triggerGrabStart(ch);
    };
    const onSqueezeEnd = () => {
      if (!ch.pinchActive && !ch.fistActive) {
        ch.dragTarget = null;
      }
    };

    controller.addEventListener('connected', onControllerConnected);
    controller.addEventListener('disconnected', onControllerDisconnected);
    controller.addEventListener('selectstart', onSelectStart);
    controller.addEventListener('selectend', onSelectEnd);
    controller.addEventListener('squeezestart', onSqueezeStart);
    controller.addEventListener('squeezeend', onSqueezeEnd);

    this.cleanupFns.push(() => {
      controller.removeEventListener('connected', onControllerConnected);
      controller.removeEventListener('disconnected', onControllerDisconnected);
      controller.removeEventListener('selectstart', onSelectStart);
      controller.removeEventListener('selectend', onSelectEnd);
      controller.removeEventListener('squeezestart', onSqueezeStart);
      controller.removeEventListener('squeezeend', onSqueezeEnd);
    });

    return ch;
  }

  public getHandAnchors(): HandAnchorSample[] {
    return this.handAnchors;
  }

  public setActive(active: boolean) {
    if (!active) {
      for (let i = 0; i < this.channels.length; i++) {
        const ch = this.channels[i];
        ch.isTracked = false;
        ch.beamMesh.visible = false;
        ch.cursorMesh.visible = false;
        ch.reticleRing.visible = false;
        ch.dragTarget = null;
        ch.pinchActive = false;
        ch.fistActive = false;
        this.handAnchors[i].tracked = false;
      }
      this.spatialWindows.setHoveredHitKey(null);
      this.callbacks.onHoverHitKey?.(null);
      this.spatialWindows.setGestureLabel(null);
      this.emitGestureStatus(null);
    }
  }

  private emitGestureStatus(label: string | null) {
    if (this.activeGestureLabel === label) return;
    this.activeGestureLabel = label;
    this.spatialWindows.setGestureLabel(label);
    this.callbacks.onGestureStatus?.(label);
  }

  public update(delta: number, marinRoot: THREE.Group) {
    if (this.twoHandCooldown > 0) this.twoHandCooldown = Math.max(0, this.twoHandCooldown - delta);

    // Compute Marin world touch anchor points
    const sinY = Math.sin(marinRoot.rotation.y);
    const cosY = Math.cos(marinRoot.rotation.y);
    _marinHead.set(marinRoot.position.x, marinRoot.position.y + 1.44, marinRoot.position.z);
    _marinBody.set(marinRoot.position.x, marinRoot.position.y + 0.96, marinRoot.position.z);
    _marinLeftHand.set(
      marinRoot.position.x - 0.34 * cosY + 0.14 * sinY,
      marinRoot.position.y + 0.92,
      marinRoot.position.z + 0.34 * sinY + 0.14 * cosY
    );
    _marinRightHand.set(
      marinRoot.position.x + 0.34 * cosY + 0.14 * sinY,
      marinRoot.position.y + 0.92,
      marinRoot.position.z - 0.34 * sinY + 0.14 * cosY
    );

    let nextHoverKey: string | null = null;
    let statusLabel: string | null = null;
    let raisedHandsCount = 0;

    for (const ch of this.channels) {
      if (ch.waveCooldown > 0) ch.waveCooldown = Math.max(0, ch.waveCooldown - delta);
      if (ch.touchCooldown > 0) ch.touchCooldown = Math.max(0, ch.touchCooldown - delta);

      const joints = ch.hand.joints;
      const wrist = joints['wrist'];
      const thumbTip = joints['thumb-tip'];
      const indexTip = joints['index-finger-tip'];
      const indexProx = joints['index-finger-phalanx-proximal'];
      const midTip = joints['middle-finger-tip'];
      const ringTip = joints['ring-finger-tip'];
      const pinkyTip = joints['pinky-finger-tip'];

      const handTracked = Boolean(wrist && wrist.visible && thumbTip?.visible && indexTip?.visible);

      if (handTracked && wrist && thumbTip && indexTip) {
        ch.hasHandData = true;
        ch.isTracked = true;
        ch.wandGroup.visible = false;

        wrist.getWorldPosition(_vecWrist);
        ch.wristWorld.copy(_vecWrist);
        thumbTip.getWorldPosition(_vecThumb);
        indexTip.getWorldPosition(_vecIndex);

        if (_vecWrist.y > this.xrRig.position.y + 1.44) {
          raisedHandsCount += 1;
        }

        // 1) Pinch detection with hysteresis
        const pinchDist = _vecThumb.distanceTo(_vecIndex);
        const wasPinched = ch.pinchActive;
        if (!ch.pinchActive && pinchDist < PINCH_ENTER_DIST) {
          ch.pinchActive = true;
        } else if (ch.pinchActive && pinchDist > PINCH_EXIT_DIST) {
          ch.pinchActive = false;
        }

        // 2) Finger extension lengths relative to wrist
        const idxExt = _vecIndex.distanceTo(_vecWrist);
        const midExt = midTip?.visible ? midTip.getWorldPosition(_vecMid).distanceTo(_vecWrist) : 0.12;
        const ringExt = ringTip?.visible ? ringTip.getWorldPosition(_vecRing).distanceTo(_vecWrist) : 0.12;
        const pinkyExt = pinkyTip?.visible ? pinkyTip.getWorldPosition(_vecPinky).distanceTo(_vecWrist) : 0.12;

        const isFist =
          !ch.pinchActive &&
          idxExt < 0.102 &&
          midExt < 0.102 &&
          ringExt < 0.102 &&
          pinkyExt < 0.102;

        const isOpenPalm =
          !ch.pinchActive &&
          idxExt > 0.135 &&
          midExt > 0.135 &&
          ringExt > 0.132 &&
          pinkyExt > 0.122;

        const isPoint =
          !ch.pinchActive &&
          idxExt > 0.135 &&
          midExt < 0.115 &&
          ringExt < 0.112;

        const wasFist = ch.fistActive;
        ch.fistActive = isFist;
        ch.pose = ch.pinchActive
          ? 'pinch'
          : isFist
          ? 'fist'
          : isPoint
          ? 'point'
          : isOpenPalm
          ? 'open'
          : 'none';

        // 3) Compute Ray origin & direction from hand (controller ray when available, else index vector)
        if (ch.controller.visible) {
          _matRot.identity().extractRotation(ch.controller.matrixWorld);
          ch.rayOrigin.addVectors(_vecThumb, _vecIndex).multiplyScalar(0.5);
          ch.rayDir.set(0, 0, -1).applyMatrix4(_matRot).normalize();
        } else if (indexProx?.visible) {
          indexProx.getWorldPosition(_vecIndexProx);
          ch.rayOrigin.copy(_vecIndex);
          ch.rayDir.subVectors(_vecIndex, _vecIndexProx).normalize();
        } else {
          ch.rayOrigin.copy(_vecIndex);
          ch.rayDir.subVectors(_vecIndex, _vecWrist).normalize();
        }

        // 4) Direct Physical Hand Touch with Marin (Headpat, High-Five, Body Poke)
        if (ch.touchCooldown <= 0) {
          const distHead = _vecIndex.distanceTo(_marinHead);
          const distLHand = _vecIndex.distanceTo(_marinLeftHand);
          const distRHand = _vecIndex.distanceTo(_marinRightHand);
          const distBody = _vecIndex.distanceTo(_marinBody);

          if (distHead < 0.27) {
            ch.touchCooldown = 1.45;
            this.callbacks.onTouchMarin('head');
            statusLabel = 'Direct Headpat!';
          } else if (distLHand < 0.24 || distRHand < 0.24) {
            ch.touchCooldown = 1.45;
            this.callbacks.onTouchMarin('hand');
            statusLabel = 'VR High-Five!';
          } else if (distBody < 0.25) {
            ch.touchCooldown = 1.45;
            this.callbacks.onTouchMarin('body');
            statusLabel = 'Direct Touch';
          }
        }

        // 5) Open-Palm Wave Detection (lateral wrist velocity)
        if (ch.hasPrevWrist && delta > 0.001) {
          const vx = (_vecWrist.x - ch.prevWristWorld.x) / delta;
          if (isOpenPalm && Math.abs(vx) > 0.55) {
            ch.waveScore = Math.min(2.0, ch.waveScore + delta * 3.2);
          } else {
            ch.waveScore = Math.max(0, ch.waveScore - delta * 2.2);
          }
          if (ch.waveScore > 0.45 && ch.waveCooldown <= 0) {
            ch.waveCooldown = 3.2;
            ch.waveScore = 0;
            this.callbacks.onWaveAtMarin();
            statusLabel = 'Open-Palm Wave!';
          }
        }
        ch.prevWristWorld.copy(_vecWrist);
        ch.hasPrevWrist = true;

        // 6) Pinch / Fist transitions -> trigger interactions or grab floating 3D windows
        if (ch.pinchActive && !wasPinched) {
          this.triggerPrimarySelect(ch);
        } else if (!ch.pinchActive && wasPinched && !ch.fistActive) {
          ch.dragTarget = null;
        }

        if (ch.fistActive && !wasFist) {
          this.triggerGrabStart(ch);
        } else if (!ch.fistActive && wasFist && !ch.pinchActive) {
          ch.dragTarget = null;
        }

        if (!statusLabel) {
          if (ch.dragTarget) statusLabel = 'Moving 3D Window';
          else if (ch.pose === 'pinch') statusLabel = 'Pinch Select';
          else if (ch.pose === 'fist') statusLabel = 'Fist Grab';
          else if (ch.pose === 'point') statusLabel = 'Laser Point';
          else if (ch.pose === 'open') statusLabel = 'Open Palm';
        }
      } else if (ch.controller.visible) {
        // Fallback: Physical VR Controller Tracking
        ch.isTracked = true;
        _matRot.identity().extractRotation(ch.controller.matrixWorld);
        ch.rayOrigin.setFromMatrixPosition(ch.controller.matrixWorld);
        ch.wristWorld.copy(ch.rayOrigin);
        ch.rayDir.set(0, 0, -1).applyMatrix4(_matRot).normalize();
        if (ch.rayOrigin.y > this.xrRig.position.y + 1.44) {
          raisedHandsCount += 1;
        }
        if (ch.dragTarget) statusLabel = 'Moving 3D Window';
      } else {
        ch.isTracked = false;
        this.handAnchors[ch.index].tracked = false;
        ch.beamMesh.visible = false;
        ch.cursorMesh.visible = false;
        ch.reticleRing.visible = false;
        continue;
      }

      this.handAnchors[ch.index].tracked = ch.isTracked;
      this.handAnchors[ch.index].handedness = ch.handedness;

      // 7) Update Dragged Spatial Window / Launcher in 3D VR/AR space
      if (ch.dragTarget) {
        _vecA.copy(ch.rayOrigin).addScaledVector(ch.rayDir, ch.dragDistance).add(ch.dragOffset);
        _vecA.y = THREE.MathUtils.clamp(_vecA.y, 0.52, 2.35);
        ch.dragTarget.position.lerp(_vecA, Math.min(1, delta * 18));
        // Keep floating window tilted gently toward the user's head/rig
        _vecB.set(this.xrRig.position.x, 1.38, this.xrRig.position.z);
        ch.dragTarget.lookAt(_vecB);
        this.spatialWindows.markCustomPlaced(ch.dragTarget);
      }

      // 8) Update Aim Raycast Beam & Reticle Cursor
      this.raycaster.set(ch.rayOrigin, ch.rayDir);
      const hits = this.raycaster.intersectObjects(this.scene.children, true);

      let rayLen = RAY_DEFAULT_LEN;
      let hitMarin = false;
      let hitSpatial = false;
      let hitItemOrFloor = false;

      if (hits.length > 0) {
        const hit = hits[0];
        rayLen = Math.min(hit.distance, 6.5);
        const obj = hit.object;

        if (obj.userData.xrHitKey) {
          nextHoverKey = String(obj.userData.xrHitKey);
          hitSpatial = true;
        } else if (obj.userData.marinZone) {
          hitMarin = true;
        } else if (obj.userData.desktopItemId || obj.userData.desktopFloor) {
          hitItemOrFloor = true;
        }

        ch.cursorMesh.position.copy(hit.point);
        ch.cursorMesh.visible = true;

        ch.reticleRing.position.copy(hit.point).addScaledVector(ch.rayDir, -0.012);
        ch.reticleRing.lookAt(ch.rayOrigin);
        ch.reticleRing.visible = true;
      } else {
        ch.cursorMesh.position.copy(ch.rayOrigin).addScaledVector(ch.rayDir, rayLen);
        ch.cursorMesh.visible = ch.pose === 'point' || ch.pose === 'pinch' || ch.controller.visible;
        ch.reticleRing.visible = false;
      }

      ch.beamMesh.position.copy(ch.rayOrigin);
      _vecC.copy(ch.rayOrigin).addScaledVector(ch.rayDir, rayLen);
      ch.beamMesh.lookAt(_vecC);
      ch.beamMesh.scale.set(1, 1, Math.max(0.08, rayLen));
      ch.beamMesh.visible =
        ch.pose === 'point' ||
        ch.pose === 'pinch' ||
        ch.dragTarget !== null ||
        ch.controller.visible;

      const colorHex = ch.dragTarget
        ? 0x34d399
        : hitMarin
        ? 0xfb7185
        : hitSpatial
        ? 0x22d3ee
        : hitItemOrFloor
        ? 0xfbbf24
        : 0x94a3b8;
      ch.beamMat.color.setHex(colorHex);
      ch.cursorMat.color.setHex(colorHex);
      ch.beamMat.opacity = ch.pinchActive || ch.controllerTriggerActive ? 0.88 : 0.48;
    }

    // Two-Hand Cheer Gesture when both tracked hands rise above shoulder/head level
    if (raisedHandsCount === 2) {
      this.twoHandHoldTime += delta;
      if (this.twoHandHoldTime > 0.28 && this.twoHandCooldown <= 0) {
        this.twoHandCooldown = 3.8;
        this.twoHandHoldTime = 0;
        this.callbacks.onTwoHandCheer();
        statusLabel = 'Two-Hand Idol Cheer!';
      }
    } else {
      this.twoHandHoldTime = 0;
    }

    if (this.activeHoverKey !== nextHoverKey) {
      this.activeHoverKey = nextHoverKey;
      this.spatialWindows.setHoveredHitKey(nextHoverKey);
      this.callbacks.onHoverHitKey?.(nextHoverKey);
    }

    this.emitGestureStatus(statusLabel);
  }

  private triggerPrimarySelect(ch: HandChannel) {
    this.raycaster.set(ch.rayOrigin, ch.rayDir);
    const hits = this.raycaster.intersectObjects(this.scene.children, true);
    if (hits.length === 0) return;

    const hit = hits[0];
    const obj = hit.object;
    const xrAction = obj.userData.xrAction as SpatialHitAction | undefined;

    if (xrAction) {
      if (xrAction.kind === 'drag_window' || xrAction.kind === 'drag_launcher') {
        this.attachDragTarget(ch, obj, hit.distance, hit.point);
        return;
      }
      this.callbacks.onSpatialAction(xrAction);
      return;
    }

    if (obj.userData.marinZone) {
      this.callbacks.onTouchMarin(obj.userData.marinZone as 'head' | 'body' | 'hand');
      return;
    }

    if (obj.userData.desktopItemId) {
      this.callbacks.onClickDesktopItem(String(obj.userData.desktopItemId));
      return;
    }

    if (obj.userData.desktopFloor) {
      const clampedX = THREE.MathUtils.clamp(hit.point.x, -5.2, 5.2);
      const clampedZ = THREE.MathUtils.clamp(hit.point.z, -3.2, 3.4);
      this.callbacks.onWalkToFloor(clampedX, clampedZ);
    }
  }

  private triggerGrabStart(ch: HandChannel) {
    this.raycaster.set(ch.rayOrigin, ch.rayDir);
    const hits = this.raycaster.intersectObjects(this.scene.children, true);
    if (hits.length === 0) return;
    const hit = hits[0];
    const target = this.spatialWindows.getDraggableTarget(hit.object);
    if (target) {
      this.attachDragTarget(ch, hit.object, hit.distance, hit.point);
    }
  }

  private attachDragTarget(
    ch: HandChannel,
    hitObj: THREE.Object3D,
    distance: number,
    hitPoint: THREE.Vector3
  ) {
    const target = this.spatialWindows.getDraggableTarget(hitObj);
    if (!target) return;
    ch.dragTarget = target;
    ch.dragDistance = THREE.MathUtils.clamp(distance, 0.55, 2.8);
    ch.dragOffset.subVectors(target.position, hitPoint);
  }

  public dispose() {
    for (const fn of this.cleanupFns) fn();
    this.cleanupFns = [];
    for (const ch of this.channels) {
      ch.beamMesh.geometry.dispose();
      ch.beamMat.dispose();
      ch.cursorMesh.geometry.dispose();
      ch.cursorMat.dispose();
      ch.reticleRing.geometry.dispose();
      if (ch.reticleRing.material instanceof THREE.Material) {
        ch.reticleRing.material.dispose();
      }
      ch.wandGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
    }
    this.channels.length = 0;
  }
}
