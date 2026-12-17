import * as THREE from 'three';
import type {
  MarinActionType,
  MarinMood,
  MarinOutfitId,
  MirrorPose,
} from '../types/desktop';
import { MARIN_OUTFITS } from '../data/initialDesktop';
import { createContactShadowTexture, drawMarinFaceCanvas } from './textures';

const _dirVec = new THREE.Vector3();

export class MarinCharacter {
  public root: THREE.Group;
  private hips: THREE.Group;
  private torsoGroup: THREE.Group;
  private headGroup: THREE.Group;
  private leftArmPivot: THREE.Group;
  private rightArmPivot: THREE.Group;
  private leftLegPivot: THREE.Group;
  private rightLegPivot: THREE.Group;
  private skirtMesh: THREE.Mesh;
  private frillRing: THREE.Mesh;
  private hoodMesh: THREE.Mesh;
  private hairLeftTip: THREE.Mesh;
  private hairRightTip: THREE.Mesh;

  // Outfit materials updated dynamically
  private topMat: THREE.MeshStandardMaterial;
  private skirtMat: THREE.MeshStandardMaterial;
  private ribbonMat: THREE.MeshStandardMaterial;
  private sockMat: THREE.MeshStandardMaterial;
  private shoeMat: THREE.MeshStandardMaterial;
  private hairPinkTipMat: THREE.MeshStandardMaterial;

  private faceCanvas: HTMLCanvasElement;
  private faceTexture: THREE.CanvasTexture;
  private mood: MarinMood = 'happy';
  private blinking = false;
  private blinkTimer = 2.4;

  // Navigation & kinematics
  private targetPos = new THREE.Vector3(0, 0, 0.35);
  private lookTarget = new THREE.Vector3(0, 0.9, 5);
  private hasLookOverride = false;
  private isWalking = false;
  private isSitting = false;
  private reachTimer = 0;
  private headpatTimer = 0;
  private pokeTimer = 0;
  private danceTimer = 0;
  private twirlTimer = 0;
  private waveTimer = 0;
  private cheerTimer = 0;
  private walkPhase = 0;

  // Live2D cursor gaze & webcam mirror pose
  private cursorGaze = { x: 0, y: 0 };
  private mirrorActive = false;
  private mirrorPose: MirrorPose = { headYaw: 0, headPitch: 0, bodyLean: 0, handRaise: 0 };

  // Background music beat reactivity
  private musicPlaying = false;
  private beatEnergy = 0;
  private groovePhase = 0;

  private onArriveCallback: (() => void) | null = null;

  constructor(maxAnisotropy: number) {
    this.root = new THREE.Group();
    this.root.position.set(0, 0, 0.35);

    const shadowGeo = new THREE.PlaneGeometry(1.15, 1.15);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.015;
    this.root.add(shadowMesh);

    const defaultOutfit = MARIN_OUTFITS.school_uniform;

    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xfde2d4,
      roughness: 0.72,
      metalness: 0.02,
    });
    this.topMat = new THREE.MeshStandardMaterial({
      color: defaultOutfit.topColor,
      roughness: 0.84,
      metalness: 0.02,
    });
    this.skirtMat = new THREE.MeshStandardMaterial({
      color: defaultOutfit.skirtColor,
      roughness: 0.82,
      metalness: 0.04,
    });
    this.ribbonMat = new THREE.MeshStandardMaterial({
      color: defaultOutfit.ribbonColor,
      roughness: 0.42,
      metalness: 0.14,
    });
    const chokerMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.35,
      metalness: 0.4,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.22,
      metalness: 0.9,
    });
    const hairBlondeMat = new THREE.MeshStandardMaterial({
      color: 0xf7d07a,
      roughness: 0.48,
      metalness: 0.08,
    });
    this.hairPinkTipMat = new THREE.MeshStandardMaterial({
      color: defaultOutfit.hairTipColor,
      roughness: 0.42,
      metalness: 0.1,
    });
    this.sockMat = new THREE.MeshStandardMaterial({
      color: defaultOutfit.sockColor,
      roughness: 0.88,
      metalness: 0.0,
    });
    this.shoeMat = new THREE.MeshStandardMaterial({
      color: defaultOutfit.shoeColor,
      roughness: 0.28,
      metalness: 0.18,
    });

    const tagInteractive = (obj: THREE.Object3D, zone: 'head' | 'body' | 'hand') => {
      obj.layers.enable(1);
      obj.userData.marinZone = zone;
    };

    // Hips group
    this.hips = new THREE.Group();
    this.hips.position.y = 0.72;
    this.root.add(this.hips);

    // Upper torso group (allows Live2D body lean)
    this.torsoGroup = new THREE.Group();
    this.hips.add(this.torsoGroup);

    // Legs
    const createLeg = (side: -1 | 1): THREE.Group => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.11, 0.72, 0);

      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.24, 6, 12), skinMat);
      thigh.position.y = -0.18;
      thigh.castShadow = true;
      pivot.add(thigh);

      const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.3, 14), this.sockMat);
      sock.position.y = -0.45;
      sock.castShadow = true;
      pivot.add(sock);

      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 0.19), this.shoeMat);
      shoe.position.set(0, -0.66, 0.035);
      shoe.castShadow = true;
      pivot.add(shoe);

      tagInteractive(thigh, 'body');
      tagInteractive(sock, 'body');
      return pivot;
    };

    this.leftLegPivot = createLeg(-1);
    this.rightLegPivot = createLeg(1);
    this.root.add(this.leftLegPivot, this.rightLegPivot);

    // Pleated Skirt + Gothic Frill Layer
    this.skirtMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.31, 0.28, 22),
      this.skirtMat
    );
    this.skirtMesh.position.y = -0.02;
    this.skirtMesh.castShadow = true;
    tagInteractive(this.skirtMesh, 'body');
    this.hips.add(this.skirtMesh);

    this.frillRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.045, 10, 24),
      this.ribbonMat
    );
    this.frillRing.rotation.x = Math.PI / 2;
    this.frillRing.position.y = -0.13;
    this.frillRing.visible = false;
    this.hips.add(this.frillRing);

    // Torso / Dress Bodice
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155, 0.16, 0.38, 16),
      this.topMat
    );
    torso.position.y = 0.24;
    torso.castShadow = true;
    tagInteractive(torso, 'body');
    this.torsoGroup.add(torso);

    // Cozy Hoodie Back Collar / Hood (shown for cozy_hoodie outfit)
    this.hoodMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.17, 0.065, 10, 20, Math.PI * 1.4),
      this.topMat
    );
    this.hoodMesh.rotation.x = Math.PI * 0.42;
    this.hoodMesh.rotation.z = -Math.PI * 0.2;
    this.hoodMesh.position.set(0, 0.43, -0.06);
    this.hoodMesh.visible = false;
    this.torsoGroup.add(this.hoodMesh);

    // Ribbon bow
    const bowCenter = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.04), this.ribbonMat);
    bowCenter.position.set(0, 0.35, 0.16);
    const bowLeft = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.12, 4), this.ribbonMat);
    bowLeft.position.set(-0.05, 0.35, 0.165);
    bowLeft.rotation.z = -Math.PI / 2.4;
    const bowRight = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.12, 4), this.ribbonMat);
    bowRight.position.set(0.05, 0.35, 0.165);
    bowRight.rotation.z = Math.PI / 2.4;
    this.torsoGroup.add(bowCenter, bowLeft, bowRight);

    // Neck + Choker + Gold Stud
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.064, 0.12, 12), skinMat);
    neck.position.y = 0.46;
    const choker = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.032, 14), chokerMat);
    choker.position.y = 0.46;
    const chokerRing = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 8, 16), goldMat);
    chokerRing.position.set(0, 0.455, 0.065);
    this.torsoGroup.add(neck, choker, chokerRing);

    // Articulated Arms
    const createArm = (side: -1 | 1): THREE.Group => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.21, 0.39, 0);

      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.19, 6, 10), this.topMat);
      upper.position.y = -0.11;
      upper.castShadow = true;
      pivot.add(upper);

      const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.18, 6, 10), skinMat);
      forearm.position.y = -0.3;
      forearm.castShadow = true;
      pivot.add(forearm);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), skinMat);
      hand.position.y = -0.43;
      pivot.add(hand);

      if (side === 1) {
        const bracelet = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.008, 8, 16), goldMat);
        bracelet.rotation.x = Math.PI / 2;
        bracelet.position.y = -0.38;
        pivot.add(bracelet);
      }

      tagInteractive(upper, 'hand');
      tagInteractive(forearm, 'hand');
      tagInteractive(hand, 'hand');
      return pivot;
    };

    this.leftArmPivot = createArm(-1);
    this.rightArmPivot = createArm(1);
    this.torsoGroup.add(this.leftArmPivot, this.rightArmPivot);

    // Head Group + Face CanvasTexture
    this.headGroup = new THREE.Group();
    this.headGroup.position.y = 0.65;
    this.torsoGroup.add(this.headGroup);

    const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.21, 24, 24), skinMat);
    headSphere.castShadow = true;
    tagInteractive(headSphere, 'head');
    this.headGroup.add(headSphere);

    this.faceCanvas = document.createElement('canvas');
    this.faceCanvas.width = 256;
    this.faceCanvas.height = 256;
    drawMarinFaceCanvas(this.faceCanvas, this.mood, false);
    this.faceTexture = new THREE.CanvasTexture(this.faceCanvas);
    this.faceTexture.colorSpace = THREE.SRGBColorSpace;
    this.faceTexture.anisotropy = maxAnisotropy;

    const faceGeo = new THREE.SphereGeometry(
      0.213,
      24,
      20,
      Math.PI * 0.24,
      Math.PI * 0.52,
      Math.PI * 0.22,
      Math.PI * 0.56
    );
    const faceMat = new THREE.MeshStandardMaterial({
      map: this.faceTexture,
      roughness: 0.72,
      metalness: 0.0,
    });
    const faceMesh = new THREE.Mesh(faceGeo, faceMat);
    tagInteractive(faceMesh, 'head');
    this.headGroup.add(faceMesh);

    const hairCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.225, 22, 20, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairBlondeMat
    );
    hairCrown.position.y = 0.015;
    hairCrown.rotation.x = -0.18;
    hairCrown.castShadow = true;
    tagInteractive(hairCrown, 'head');
    this.headGroup.add(hairCrown);

    const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.42, 0.14), hairBlondeMat);
    backHair.position.set(0, -0.14, -0.15);
    backHair.castShadow = true;
    tagInteractive(backHair, 'head');
    this.headGroup.add(backHair);

    const sideLeft = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.28, 6, 10), hairBlondeMat);
    sideLeft.position.set(-0.2, -0.1, 0.04);
    sideLeft.rotation.z = 0.12;
    this.hairLeftTip = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.22, 10), this.hairPinkTipMat);
    this.hairLeftTip.position.set(-0.23, -0.34, 0.03);
    this.hairLeftTip.rotation.z = Math.PI - 0.12;

    const sideRight = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.28, 6, 10), hairBlondeMat);
    sideRight.position.set(0.2, -0.1, 0.04);
    sideRight.rotation.z = -0.12;
    this.hairRightTip = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.22, 10), this.hairPinkTipMat);
    this.hairRightTip.position.set(0.23, -0.34, 0.03);
    this.hairRightTip.rotation.z = Math.PI + 0.12;

    for (let i = -2; i <= 2; i++) {
      const bang = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.14, 6), hairBlondeMat);
      bang.position.set(i * 0.062, 0.13, 0.19 - Math.abs(i) * 0.02);
      bang.rotation.x = Math.PI * 0.88;
      bang.rotation.z = i * -0.08;
      this.headGroup.add(bang);
    }

    const hairpin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.018, 0.018), goldMat);
    hairpin.position.set(0.14, 0.15, 0.16);
    hairpin.rotation.z = -0.35;

    tagInteractive(sideLeft, 'head');
    tagInteractive(sideRight, 'head');
    tagInteractive(this.hairLeftTip, 'head');
    tagInteractive(this.hairRightTip, 'head');

    this.headGroup.add(
      sideLeft,
      sideRight,
      this.hairLeftTip,
      this.hairRightTip,
      hairpin
    );
  }

  public setOutfit(outfitId: MarinOutfitId) {
    const o = MARIN_OUTFITS[outfitId];
    if (!o) return;
    this.topMat.color.setHex(o.topColor);
    this.skirtMat.color.setHex(o.skirtColor);
    this.ribbonMat.color.setHex(o.ribbonColor);
    this.sockMat.color.setHex(o.sockColor);
    this.shoeMat.color.setHex(o.shoeColor);
    this.hairPinkTipMat.color.setHex(o.hairTipColor);
    this.frillRing.visible = o.hasFrills;
    this.hoodMesh.visible = o.hasHood;
  }

  public setCursorGaze(nx: number, ny: number) {
    this.cursorGaze.x = THREE.MathUtils.clamp(nx, -1, 1);
    this.cursorGaze.y = THREE.MathUtils.clamp(ny, -1, 1);
  }

  public setMirrorState(active: boolean, pose?: MirrorPose) {
    this.mirrorActive = active;
    if (pose) {
      this.mirrorPose = pose;
    }
  }

  public setMusicState(playing: boolean, beatEnergy: number) {
    this.musicPlaying = playing;
    this.beatEnergy = THREE.MathUtils.clamp(beatEnergy, 0, 1);
  }

  public setMood(mood: MarinMood) {
    if (this.mood === mood) return;
    this.mood = mood;
    drawMarinFaceCanvas(this.faceCanvas, this.mood, this.blinking);
    this.faceTexture.needsUpdate = true;
  }

  public walkTo(
    x: number,
    z: number,
    lookAtPos?: THREE.Vector3,
    onArrive?: () => void
  ) {
    this.isSitting = false;
    this.targetPos.set(x, 0, z);
    this.isWalking = true;
    this.onArriveCallback = onArrive ?? null;
    if (lookAtPos) {
      this.lookTarget.copy(lookAtPos);
      this.hasLookOverride = true;
    } else {
      this.hasLookOverride = false;
    }
  }

  public triggerTouchReaction(zone: 'head' | 'body' | 'hand') {
    if (zone === 'head') {
      this.headpatTimer = 1.6;
      this.setMood('blush');
    } else if (zone === 'hand') {
      this.waveTimer = 1.5;
      this.setMood('excited');
    } else {
      this.pokeTimer = 1.1;
      this.setMood('surprised');
    }
  }

  public triggerAction(action: MarinActionType) {
    if (action !== 'sit_lounge') this.isSitting = false;
    if (action === 'touch_item') {
      this.reachTimer = 1.4;
      this.setMood('focused');
    } else if (action === 'wave') {
      this.waveTimer = 1.8;
      this.setMood('happy');
    } else if (action === 'idol_dance') {
      this.danceTimer = 3.2;
      this.setMood('excited');
    } else if (action === 'twirl_pose') {
      this.twirlTimer = 1.6;
      this.setMood('excited');
    } else if (action === 'cheer') {
      this.cheerTimer = 2.0;
      this.setMood('excited');
    } else if (action === 'sit_lounge') {
      this.walkTo(2.55, 0.55, new THREE.Vector3(3.2, 1.1, -1.2), () => {
        this.isSitting = true;
        this.setMood('happy');
      });
    } else if (action === 'groove') {
      this.danceTimer = 3.6;
      this.setMood('excited');
    } else if (action === 'headpat') {
      this.headpatTimer = 1.6;
      this.setMood('blush');
    }
  }

  public update(delta: number, elapsed: number) {
    // Blinking controller
    this.blinkTimer -= delta;
    if (this.blinkTimer <= 0) {
      if (!this.blinking) {
        this.blinking = true;
        this.blinkTimer = 0.12;
      } else {
        this.blinking = false;
        this.blinkTimer = 2.4 + Math.random() * 2.8;
      }
      drawMarinFaceCanvas(this.faceCanvas, this.mood, this.blinking);
      this.faceTexture.needsUpdate = true;
    }

    _dirVec.subVectors(this.targetPos, this.root.position);
    _dirVec.y = 0;
    const dist = _dirVec.length();

    if (dist > 0.08) {
      this.isWalking = true;
      const step = Math.min(dist, delta * 2.35);
      _dirVec.normalize();
      this.root.position.x += _dirVec.x * step;
      this.root.position.z += _dirVec.z * step;

      const targetYaw = Math.atan2(_dirVec.x, _dirVec.z);
      let diff = targetYaw - this.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.root.rotation.y += diff * (1 - Math.exp(-10 * delta));

      this.walkPhase += delta * 9.5;
    } else if (this.isWalking) {
      this.isWalking = false;
      if (this.hasLookOverride) {
        _dirVec.subVectors(this.lookTarget, this.root.position);
        this.root.rotation.y = Math.atan2(_dirVec.x, _dirVec.z);
      }
      if (this.onArriveCallback) {
        const cb = this.onArriveCallback;
        this.onArriveCallback = null;
        cb();
      }
    } else if (this.twirlTimer > 0) {
      this.root.rotation.y += delta * Math.PI * 2.6;
    } else if (this.hasLookOverride) {
      _dirVec.subVectors(this.lookTarget, this.root.position);
      const targetYaw = Math.atan2(_dirVec.x, _dirVec.z);
      let diff = targetYaw - this.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.root.rotation.y += diff * (1 - Math.exp(-7 * delta));
    }

    // Decay timers
    if (this.reachTimer > 0) this.reachTimer = Math.max(0, this.reachTimer - delta);
    if (this.headpatTimer > 0) {
      this.headpatTimer = Math.max(0, this.headpatTimer - delta);
      if (this.headpatTimer === 0) this.setMood('happy');
    }
    if (this.pokeTimer > 0) {
      this.pokeTimer = Math.max(0, this.pokeTimer - delta);
      if (this.pokeTimer === 0) this.setMood('happy');
    }
    if (this.waveTimer > 0) {
      this.waveTimer = Math.max(0, this.waveTimer - delta);
      if (this.waveTimer === 0 && this.mood === 'excited') this.setMood('happy');
    }
    if (this.danceTimer > 0) {
      this.danceTimer = Math.max(0, this.danceTimer - delta);
      if (this.danceTimer === 0) this.setMood('happy');
    }
    if (this.twirlTimer > 0) {
      this.twirlTimer = Math.max(0, this.twirlTimer - delta);
      if (this.twirlTimer === 0) this.setMood('happy');
    }
    if (this.cheerTimer > 0) {
      this.cheerTimer = Math.max(0, this.cheerTimer - delta);
      if (this.cheerTimer === 0) this.setMood('happy');
    }

    let leftLegTarget = 0;
    let rightLegTarget = 0;
    let leftArmZ = 0.16;
    let rightArmZ = -0.16;
    let rightArmX = 0;
    let leftArmX = 0;
    let headTiltZ = Math.sin(elapsed * 1.1) * 0.03;
    let headTiltX = -this.cursorGaze.y * 0.18;
    let headYaw = this.cursorGaze.x * 0.32;
    let torsoLeanZ = -this.cursorGaze.x * 0.05;
    let hipYTarget = 0.72 + Math.sin(elapsed * 2.2) * 0.014;

    if (this.mirrorActive) {
      headYaw = this.mirrorPose.headYaw;
      headTiltX = this.mirrorPose.headPitch;
      torsoLeanZ = this.mirrorPose.bodyLean;
      if (this.mirrorPose.handRaise > 0.35) {
        rightArmZ = -2.1 - this.mirrorPose.handRaise * 0.4;
        leftArmZ = 0.65;
      }
    }

    if (this.musicPlaying) {
      this.groovePhase += delta * (5.2 + this.beatEnergy * 4.5);
    }

    if (this.isSitting) {
      hipYTarget = 0.38;
      leftLegTarget = -1.25;
      rightLegTarget = -1.25;
      leftArmX = -0.35;
      rightArmX = -0.35;
      if (this.musicPlaying) {
        const e = 0.35 + this.beatEnergy * 0.65;
        headTiltX += Math.sin(this.groovePhase) * 0.1 * e;
        headTiltZ = Math.sin(this.groovePhase * 0.5) * 0.1 * e;
        torsoLeanZ = Math.sin(this.groovePhase * 0.5) * 0.06 * e;
      }
    } else if (
      this.musicPlaying &&
      !this.isWalking &&
      this.danceTimer === 0 &&
      this.twirlTimer === 0 &&
      this.cheerTimer === 0 &&
      this.reachTimer === 0 &&
      this.waveTimer === 0
    ) {
      const e = 0.35 + this.beatEnergy * 0.65;
      hipYTarget = 0.72 + Math.abs(Math.sin(this.groovePhase)) * 0.065 * e;
      torsoLeanZ = Math.sin(this.groovePhase * 0.5) * 0.11 * e;
      headTiltZ = Math.sin(this.groovePhase * 0.5) * 0.15 * e;
      headTiltX += Math.sin(this.groovePhase) * 0.09 * e;
      leftArmZ = 0.45 + Math.sin(this.groovePhase * 0.5) * 0.55 * e;
      rightArmZ = -0.45 - Math.cos(this.groovePhase * 0.5) * 0.55 * e;
      leftArmX = Math.cos(this.groovePhase * 0.5) * 0.28 * e;
      rightArmX = Math.sin(this.groovePhase * 0.5) * 0.28 * e;
      leftLegTarget = Math.sin(this.groovePhase * 0.5) * 0.14 * e;
      rightLegTarget = -Math.sin(this.groovePhase * 0.5) * 0.14 * e;
    }

    if (this.isWalking) {
      const swing = Math.sin(this.walkPhase) * 0.55;
      leftLegTarget = swing;
      rightLegTarget = -swing;
      leftArmX = -swing * 0.65;
      rightArmX = swing * 0.65;
      hipYTarget = 0.72 + Math.abs(Math.sin(this.walkPhase)) * 0.04;
    }

    if (this.reachTimer > 0) {
      rightArmX = -1.25;
      rightArmZ = -0.08;
      headTiltX = 0.12;
    }

    if (this.waveTimer > 0) {
      rightArmZ = -2.35 + Math.sin(elapsed * 12) * 0.35;
      rightArmX = -0.2;
      headTiltZ = -0.14;
    }

    if (this.headpatTimer > 0) {
      headTiltZ = Math.sin(elapsed * 6) * 0.18;
      headTiltX = -0.1;
      hipYTarget += 0.02;
    }

    if (this.pokeTimer > 0) {
      hipYTarget += Math.sin(elapsed * 20) * 0.04;
      leftArmZ = 0.55;
      rightArmZ = -0.55;
    }

    if (this.cheerTimer > 0) {
      const bounce = Math.abs(Math.sin(elapsed * 9));
      hipYTarget += bounce * 0.11;
      leftArmZ = 2.4 + Math.sin(elapsed * 10) * 0.2;
      rightArmZ = -2.4 - Math.sin(elapsed * 10) * 0.2;
    }

    if (this.danceTimer > 0) {
      const beat = elapsed * 8.5;
      hipYTarget = 0.72 + Math.abs(Math.sin(beat)) * 0.09;
      leftArmZ = 1.15 + Math.sin(beat) * 0.85;
      rightArmZ = -1.15 - Math.cos(beat) * 0.85;
      leftArmX = Math.cos(beat * 0.5) * 0.45;
      rightArmX = Math.sin(beat * 0.5) * 0.45;
      torsoLeanZ = Math.sin(beat * 0.5) * 0.14;
      headTiltZ = Math.sin(beat * 0.5) * 0.18;
      leftLegTarget = Math.sin(beat) * 0.28;
      rightLegTarget = -Math.sin(beat) * 0.28;
    }

    if (this.twirlTimer > 0) {
      leftArmZ = 1.35;
      rightArmZ = -2.45;
      hipYTarget += 0.05;
    }

    const k = 12;
    this.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.leftLegPivot.rotation.x, leftLegTarget, k, delta);
    this.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.rightLegPivot.rotation.x, rightLegTarget, k, delta);
    this.leftLegPivot.position.y = THREE.MathUtils.damp(this.leftLegPivot.position.y, hipYTarget, k, delta);
    this.rightLegPivot.position.y = THREE.MathUtils.damp(this.rightLegPivot.position.y, hipYTarget, k, delta);
    this.leftArmPivot.rotation.z = THREE.MathUtils.damp(this.leftArmPivot.rotation.z, leftArmZ, k, delta);
    this.rightArmPivot.rotation.z = THREE.MathUtils.damp(this.rightArmPivot.rotation.z, rightArmZ, k, delta);
    this.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.leftArmPivot.rotation.x, leftArmX, k, delta);
    this.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.rightArmPivot.rotation.x, rightArmX, k, delta);
    this.torsoGroup.rotation.z = THREE.MathUtils.damp(this.torsoGroup.rotation.z, torsoLeanZ, k, delta);
    this.headGroup.rotation.z = THREE.MathUtils.damp(this.headGroup.rotation.z, headTiltZ, k, delta);
    this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, headTiltX, k, delta);
    this.headGroup.rotation.y = THREE.MathUtils.damp(this.headGroup.rotation.y, headYaw, k, delta);
    this.hips.position.y = THREE.MathUtils.damp(this.hips.position.y, hipYTarget, k, delta);

    this.skirtMesh.rotation.z = THREE.MathUtils.damp(
      this.skirtMesh.rotation.z,
      this.isWalking ? Math.sin(this.walkPhase) * 0.06 : 0,
      8,
      delta
    );
    this.hairLeftTip.rotation.x = Math.sin(elapsed * 2.1) * 0.05;
    this.hairRightTip.rotation.x = Math.cos(elapsed * 2.1) * 0.05;
  }

  public dispose() {
    this.faceTexture.dispose();
  }
}
