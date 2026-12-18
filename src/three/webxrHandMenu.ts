import * as THREE from 'three';
import type { SpatialHitAction } from './webxrSpatialWindows';

export interface HandAnchorSample {
  tracked: boolean;
  handedness: 'left' | 'right' | 'unknown';
  worldPos: THREE.Vector3;
}

interface HoloAppButton {
  label: string;
  sub: string;
  accent: string;
  action: SpatialHitAction;
}

const HOLO_APPS: HoloAppButton[] = [
  { label: 'AGI Brain', sub: 'Chat & Voice', accent: '#fb7185', action: { kind: 'open_window', windowType: 'brain' } },
  { label: 'TV Web', sub: 'Browser & YT', accent: '#38bdf8', action: { kind: 'open_window', windowType: 'tv_browser' } },
  { label: 'Live', sub: 'Stream Studio', accent: '#f87171', action: { kind: 'open_window', windowType: 'livestream' } },
  { label: 'Modes', sub: 'Rooms & Dress', accent: '#c084fc', action: { kind: 'open_window', windowType: 'studio' } },
  { label: 'Games', sub: '7 XR Games', accent: '#34d399', action: { kind: 'open_window', windowType: 'games' } },
  { label: 'YouTube', sub: 'Daily Vlog', accent: '#f43f5e', action: { kind: 'open_window', windowType: 'youtube_creator' } },
  { label: 'Photo', sub: 'Filters & Light', accent: '#fbbf24', action: { kind: 'open_window', windowType: 'camera_booth' } },
  { label: 'Weather', sub: 'Room Forecast', accent: '#22d3ee', action: { kind: 'open_window', windowType: 'weather' } },
  { label: 'Routine', sub: 'Daily Schedule', accent: '#818cf8', action: { kind: 'open_window', windowType: 'schedule' } },
];

const HOLO_FOOTER_ACTIONS: Array<{ label: string; accent: string; action: SpatialHitAction }> = [
  { label: 'Dance!', accent: '#ec4899', action: { kind: 'marin_dance' } },
  { label: 'Snap 3D', accent: '#fbbf24', action: { kind: 'capture_photo' } },
  { label: 'Pin / Hand', accent: '#22d3ee', action: { kind: 'toggle_hand_menu_pin' } },
  { label: 'Exit XR', accent: '#94a3b8', action: { kind: 'exit_xr' } },
];

// Zero-GC scratch vectors, matrices & quaternions
const _targetPos = new THREE.Vector3();
const _camWorld = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _wristPos = new THREE.Vector3();
const _emitterTarget = new THREE.Vector3();
const _springAcc = new THREE.Vector3();
const _lookMat = new THREE.Matrix4();
const _goalQuat = new THREE.Quaternion();
const _tiltQuat = new THREE.Quaternion();
const _eulerBank = new THREE.Euler(0, 0, 0, 'YXZ');
const _upVec = new THREE.Vector3(0, 1, 0);

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class WebXRHolographicHandMenu {
  public readonly group = new THREE.Group();
  private readonly panelPivot = new THREE.Group();
  private readonly emitterGroup = new THREE.Group();

  private readonly canvas: HTMLCanvasElement;
  private readonly texture: THREE.CanvasTexture;
  private readonly holoShaderMat: THREE.ShaderMaterial;
  private readonly projectorConeMat: THREE.MeshBasicMaterial;
  private readonly emitterRingMat: THREE.MeshBasicMaterial;
  private readonly hitMaterials: THREE.MeshBasicMaterial[] = [];

  private active = false;
  private expanded = true;
  private pinned = false;
  private hasAnchoredOnce = false;
  private unfoldAmount = 0;
  private unfoldVelocity = 0;
  private hoveredHitKey: string | null = null;
  private needsRedraw = true;

  // Second-order spring-physics floating rig (panel + wrist jitter filter)
  private readonly filteredWrist = new THREE.Vector3();
  private readonly panelSpringPos = new THREE.Vector3();
  private readonly panelSpringVel = new THREE.Vector3();
  private readonly emitterSpringPos = new THREE.Vector3();
  private readonly emitterSpringVel = new THREE.Vector3();

  private readonly panelW = 0.42;
  private readonly panelH = 0.285;

  constructor(maxAnisotropy: number) {
    this.group.visible = false;
    this.group.add(this.panelPivot);
    this.group.add(this.emitterGroup);

    this.canvas = document.createElement('canvas');
    this.canvas.width = 680;
    this.canvas.height = 460;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = maxAnisotropy;

    this.holoShaderMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: this.texture },
        uTime: { value: 0 },
        uUnfold: { value: 0 },
        uGlowColor: { value: new THREE.Color(0x22d3ee) },
        uAccentColor: { value: new THREE.Color(0xfb7185) },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        uniform float uTime;
        uniform float uUnfold;

        void main() {
          vUv = uv;
          vec3 pos = position;
          // Subtle holographic edge shimmer when unfolding
          float wave = sin(uv.x * 12.0 + uTime * 3.5) * 0.0018 * uUnfold;
          pos.z += wave;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D uMap;
        uniform float uTime;
        uniform float uUnfold;
        uniform vec3 uGlowColor;
        uniform vec3 uAccentColor;

        void main() {
          vec4 tex = texture2D(uMap, vUv);

          // Animated horizontal holographic scanlines
          float scan = 0.93 + 0.07 * sin(vUv.y * 190.0 - uTime * 5.2);

          // Edge Fresnel / holographic rim highlight
          vec2 edgeDist = min(vUv, 1.0 - vUv);
          float borderMask = 1.0 - smoothstep(0.0, 0.045, min(edgeDist.x, edgeDist.y));
          float cornerGrad = mix(uGlowColor.r, uAccentColor.r, vUv.x);
          vec3 rimColor = mix(uGlowColor, uAccentColor, vUv.x * 0.65);

          // Traveling hologram sweep band
          float sweepPos = fract(uTime * 0.24);
          float sweep = exp(-pow((vUv.y - sweepPos) * 14.0, 2.0)) * 0.14;

          vec3 col = tex.rgb * scan + rimColor * (borderMask * 0.55 + sweep);
          float alpha = clamp((tex.a * 0.92 + borderMask * 0.32) * uUnfold, 0.0, 0.97);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    this.projectorConeMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.emitterRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });

    this.buildGeometry();
    this.redrawCanvas();
  }

  private buildGeometry() {
    // 1. Main Holographic Menu Plane
    const screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(this.panelW, this.panelH, 12, 4),
      this.holoShaderMat
    );
    this.panelPivot.add(screenMesh);

    // Subtle holographic projector cone from bottom edge toward wrist emitter
    const coneGeo = new THREE.CylinderGeometry(0.14, 0.024, 0.11, 20, 1, true);
    const coneMesh = new THREE.Mesh(coneGeo, this.projectorConeMat);
    coneMesh.position.set(0, -this.panelH / 2 - 0.052, -0.01);
    this.panelPivot.add(coneMesh);

    const makeHitMat = () => {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.008,
        depthWrite: false,
      });
      this.hitMaterials.push(mat);
      return mat;
    };

    // 2. Hit Zones for 3x3 Quick App Launcher Grid (matching redrawCanvas coordinates)
    const cols = 3;
    const rows = 3;
    const cellW = (this.panelW * 0.91) / cols;
    const cellH = (this.panelH * 0.56) / rows;
    const startX = -this.panelW * 0.455 + cellW * 0.5;
    const startY = this.panelH * 0.21;

    HOLO_APPS.forEach((app, idx) => {
      const c = idx % cols;
      const r = Math.floor(idx / cols);
      const hit = new THREE.Mesh(
        new THREE.PlaneGeometry(cellW * 0.9, cellH * 0.86),
        makeHitMat()
      );
      hit.position.set(startX + c * cellW, startY - r * cellH, 0.008);
      hit.layers.set(1);
      hit.userData.xrAction = app.action;
      hit.userData.xrHitKey = `holo-app-${idx}`;
      hit.userData.xrHoverLabel = `Launch ${app.label}`;
      this.panelPivot.add(hit);
    });

    // 3. Hit Zones for Bottom Utility Row (Dance, Snap 3D, Pin/Hand, Exit XR)
    const footW = (this.panelW * 0.91) / HOLO_FOOTER_ACTIONS.length;
    const footStartX = -this.panelW * 0.455 + footW * 0.5;
    HOLO_FOOTER_ACTIONS.forEach((item, idx) => {
      const hit = new THREE.Mesh(
        new THREE.PlaneGeometry(footW * 0.9, 0.044),
        makeHitMat()
      );
      hit.position.set(footStartX + idx * footW, -this.panelH * 0.375, 0.008);
      hit.layers.set(1);
      hit.userData.xrAction = item.action;
      hit.userData.xrHitKey = `holo-foot-${idx}`;
      hit.userData.xrHoverLabel = item.label;
      this.panelPivot.add(hit);
    });

    // 4. Wrist Emitter Orb (pinch anytime to collapse/summon the floating holo panel)
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.017, 16, 14),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.9,
      })
    );
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.023, 0.031, 24),
      this.emitterRingMat
    );
    halo.rotation.x = -Math.PI / 2;

    const emitterHit = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 10, 10),
      makeHitMat()
    );
    emitterHit.layers.set(1);
    emitterHit.userData.xrAction = { kind: 'toggle_hand_menu_open' } satisfies SpatialHitAction;
    emitterHit.userData.xrHitKey = 'holo-emitter-toggle';
    emitterHit.userData.xrHoverLabel = 'Toggle Holographic Hand Menu';

    this.emitterGroup.add(orb, halo, emitterHit);
  }

  private redrawCanvas() {
    this.needsRedraw = false;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    const W = this.canvas.width;
    const H = this.canvas.height;

    ctx.clearRect(0, 0, W, H);

    // Translucent holographic slate backdrop
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, 'rgba(6, 18, 36, 0.88)');
    grad.addColorStop(0.55, 'rgba(13, 20, 42, 0.84)');
    grad.addColorStop(1, 'rgba(26, 12, 38, 0.88)');
    ctx.fillStyle = grad;
    drawRoundedRect(ctx, 4, 4, W - 8, H - 8, 22);
    ctx.fill();

    // Inner glowing border
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.65)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Header bar
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 21px system-ui, -apple-system, sans-serif';
    ctx.fillText('MARIN OS · HOLO DECK', 24, 38);

    const statusPill = this.pinned ? 'PINNED IN AIR' : 'HAND FOLLOW';
    ctx.fillStyle = this.pinned ? 'rgba(251, 113, 133, 0.25)' : 'rgba(34, 211, 238, 0.22)';
    drawRoundedRect(ctx, W - 186, 14, 162, 32, 10);
    ctx.fill();
    ctx.strokeStyle = this.pinned ? '#fb7185' : '#22d3ee';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = this.pinned ? '#fda4af' : '#67e8f9';
    ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
    const sw = ctx.measureText(statusPill).width;
    ctx.fillText(statusPill, W - 186 + (162 - sw) / 2, 35);

    // 3x3 Quick App Grid
    const cols = 3;
    const padX = 28;
    const gapX = 14;
    const gapY = 12;
    const gridTop = 62;
    const cellW = (W - padX * 2 - gapX * (cols - 1)) / cols;
    const cellH = 82;

    HOLO_APPS.forEach((app, idx) => {
      const c = idx % cols;
      const r = Math.floor(idx / cols);
      const x = padX + c * (cellW + gapX);
      const y = gridTop + r * (cellH + gapY);
      const hovered = this.hoveredHitKey === `holo-app-${idx}`;

      ctx.fillStyle = hovered ? 'rgba(34, 211, 238, 0.28)' : 'rgba(15, 23, 42, 0.72)';
      drawRoundedRect(ctx, x, y, cellW, cellH, 14);
      ctx.fill();

      ctx.strokeStyle = hovered ? '#ffffff' : `${app.accent}88`;
      ctx.lineWidth = hovered ? 3 : 1.75;
      ctx.stroke();

      // Accent top indicator bar
      ctx.fillStyle = app.accent;
      drawRoundedRect(ctx, x + 12, y + 11, 42, 6, 3);
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
      ctx.fillText(app.label, x + 14, y + 44);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '14px system-ui, -apple-system, sans-serif';
      ctx.fillText(app.sub, x + 14, y + 66);
    });

    // Bottom Quick Action Row
    const footTop = gridTop + 3 * cellH + 3 * gapY + 10;
    const footGap = 10;
    const footW = (W - padX * 2 - footGap * (HOLO_FOOTER_ACTIONS.length - 1)) / HOLO_FOOTER_ACTIONS.length;
    const footH = 56;

    HOLO_FOOTER_ACTIONS.forEach((item, idx) => {
      const x = padX + idx * (footW + footGap);
      const hovered = this.hoveredHitKey === `holo-foot-${idx}`;

      ctx.fillStyle = hovered ? 'rgba(251, 113, 133, 0.34)' : 'rgba(255, 255, 255, 0.08)';
      drawRoundedRect(ctx, x, footTop, footW, footH, 12);
      ctx.fill();

      ctx.strokeStyle = hovered ? '#ffffff' : `${item.accent}88`;
      ctx.lineWidth = hovered ? 2.5 : 1.5;
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 17px system-ui, -apple-system, sans-serif';
      const label =
        item.action.kind === 'toggle_hand_menu_pin'
          ? this.pinned
            ? 'Follow Hand'
            : 'Pin Panel'
          : item.label;
      const lw = ctx.measureText(label).width;
      ctx.fillText(label, x + (footW - lw) / 2, footTop + 34);
    });

    this.texture.needsUpdate = true;
  }

  public setActive(active: boolean, marinPos?: THREE.Vector3) {
    this.active = active;
    this.group.visible = active;
    if (active) {
      this.expanded = true;
      this.pinned = false;
      this.hasAnchoredOnce = false;
      this.unfoldAmount = 0.04;
      this.unfoldVelocity = 0;
      this.panelSpringVel.set(0, 0, 0);
      this.emitterSpringVel.set(0, 0, 0);
      if (marinPos) {
        this.panelSpringPos.set(marinPos.x - 0.38, 1.24, marinPos.z + 1.15);
        this.emitterSpringPos.set(marinPos.x - 0.38, 1.02, marinPos.z + 1.15);
        this.panelPivot.position.copy(this.panelSpringPos);
        this.emitterGroup.position.copy(this.emitterSpringPos);
      }
      this.needsRedraw = true;
      this.redrawCanvas();
    } else {
      this.hoveredHitKey = null;
    }
  }

  public setHoveredHitKey(hitKey: string | null) {
    if (this.hoveredHitKey === hitKey) return;
    const relevantNow = Boolean(hitKey?.startsWith('holo-'));
    const relevantPrev = Boolean(this.hoveredHitKey?.startsWith('holo-'));
    this.hoveredHitKey = hitKey;
    if (relevantNow || relevantPrev) {
      this.needsRedraw = true;
    }
  }

  public togglePinned(): boolean {
    this.pinned = !this.pinned;
    this.needsRedraw = true;
    return this.pinned;
  }

  public toggleExpanded(): boolean {
    this.expanded = !this.expanded;
    this.needsRedraw = true;
    return this.expanded;
  }

  public update(
    delta: number,
    elapsed: number,
    camera: THREE.Camera,
    anchors: HandAnchorSample[]
  ) {
    if (!this.active) return;

    this.holoShaderMat.uniforms.uTime.value = elapsed;

    // Choose left hand first (leaving right hand free to point & pinch), else any tracked hand
    const preferred =
      anchors.find((a) => a.tracked && a.handedness === 'left') ??
      anchors.find((a) => a.tracked);

    camera.getWorldPosition(_camWorld);
    _camRight.set(1, 0, 0).applyQuaternion(camera.quaternion).normalize();

    const justAnchored = !this.hasAnchoredOnce && Boolean(preferred);

    if (preferred) {
      _wristPos.copy(preferred.worldPos);
      if (!this.hasAnchoredOnce) {
        this.filteredWrist.copy(_wristPos);
      } else {
        // Soft exponential pre-filter eliminates raw optical hand-tracking jitter
        this.filteredWrist.lerp(_wristPos, 1 - Math.exp(-16 * delta));
      }

      _emitterTarget.copy(this.filteredWrist).addScaledVector(_camRight, 0.045);
      _emitterTarget.y += 0.055;

      if (!this.hasAnchoredOnce) {
        this.emitterSpringPos.copy(_emitterTarget);
        this.emitterSpringVel.set(0, 0, 0);
      }

      if (!this.pinned) {
        const sideSign = preferred.handedness === 'right' ? -1 : 1;
        _targetPos.copy(this.filteredWrist).addScaledVector(_camRight, 0.14 * sideSign);
        _targetPos.y += 0.21;

        if (!this.hasAnchoredOnce) {
          this.panelSpringPos.copy(_targetPos);
          this.panelSpringVel.set(0, 0, 0);
          this.hasAnchoredOnce = true;
        }
      } else if (!this.hasAnchoredOnce) {
        this.hasAnchoredOnce = true;
      }
      this.emitterGroup.visible = true;
    } else {
      this.emitterGroup.visible = false;
      if (!this.hasAnchoredOnce) {
        _targetPos.copy(this.panelSpringPos);
      }
    }

    if (this.pinned || !preferred) {
      _targetPos.copy(this.panelSpringPos);
    }

    // Subtle anti-gravity holographic float bob
    const floatBobY = Math.sin(elapsed * 2.1) * 0.008;
    const floatBobX = Math.cos(elapsed * 1.45) * 0.003;
    _targetPos.y += floatBobY;
    _targetPos.addScaledVector(_camRight, floatBobX);

    // Sub-stepped second-order damped spring physics for jitter-free floating motion
    const steps = Math.max(1, Math.min(4, Math.ceil(delta / (1 / 72))));
    const subDt = delta / steps;
    const targetUnfold = this.expanded ? 1.0 : 0.0;

    for (let s = 0; s < steps; s++) {
      // Panel floating spring (k = 68, zeta = 0.88 -> c = 14.51)
      if (!this.pinned && preferred) {
        _springAcc
          .copy(this.panelSpringPos)
          .sub(_targetPos)
          .multiplyScalar(-68)
          .addScaledVector(this.panelSpringVel, -14.51);
        this.panelSpringVel.addScaledVector(_springAcc, subDt);
        this.panelSpringPos.addScaledVector(this.panelSpringVel, subDt);
      }

      // Wrist emitter spring (snappier k = 150, zeta = 0.90 -> c = 22.04)
      if (preferred) {
        _springAcc
          .copy(this.emitterSpringPos)
          .sub(_emitterTarget)
          .multiplyScalar(-150)
          .addScaledVector(this.emitterSpringVel, -22.04);
        this.emitterSpringVel.addScaledVector(_springAcc, subDt);
        this.emitterSpringPos.addScaledVector(this.emitterSpringVel, subDt);
      }

      // Hologram unfold spring (slight crisp sci-fi overshoot: k = 135, zeta = 0.72 -> c = 16.73)
      const unfoldAcc =
        -135 * (this.unfoldAmount - targetUnfold) - 16.73 * this.unfoldVelocity;
      this.unfoldVelocity += unfoldAcc * subDt;
      this.unfoldAmount += this.unfoldVelocity * subDt;
    }

    const clampedUnfold = THREE.MathUtils.clamp(this.unfoldAmount, 0, 1.08);
    this.holoShaderMat.uniforms.uUnfold.value = Math.min(1, clampedUnfold);
    this.panelPivot.visible = clampedUnfold > 0.02;
    this.panelPivot.scale.set(
      0.86 + 0.14 * clampedUnfold,
      Math.max(0.02, clampedUnfold),
      1
    );
    this.projectorConeMat.opacity = 0.14 * Math.min(1, clampedUnfold);
    this.emitterRingMat.opacity =
      this.hoveredHitKey === 'holo-emitter-toggle' ? 1.0 : 0.72 + 0.2 * Math.sin(elapsed * 4.0);

    // Apply spring-filtered position + subtle floating bob when pinned
    this.panelPivot.position.copy(this.panelSpringPos);
    if (this.pinned || !preferred) {
      this.panelPivot.position.y += floatBobY;
      this.panelPivot.position.addScaledVector(_camRight, floatBobX);
    }
    this.emitterGroup.position.copy(this.emitterSpringPos);

    // Smooth quaternion slerp toward user's headset + subtle velocity inertia bank
    _lookMat.lookAt(_camWorld, this.panelPivot.position, _upVec);
    _goalQuat.setFromRotationMatrix(_lookMat);
    const velX = THREE.MathUtils.clamp(this.panelSpringVel.dot(_camRight), -1.2, 1.2);
    const velY = THREE.MathUtils.clamp(this.panelSpringVel.y, -1.2, 1.2);
    _eulerBank.set(velY * 0.09, 0, -velX * 0.11);
    _tiltQuat.setFromEuler(_eulerBank);
    _goalQuat.multiply(_tiltQuat);
    if (justAnchored) {
      this.panelPivot.quaternion.copy(_goalQuat);
    } else {
      this.panelPivot.quaternion.slerp(_goalQuat, 1 - Math.exp(-10 * delta));
    }

    if (this.needsRedraw) {
      this.redrawCanvas();
    }
  }

  public dispose() {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
      }
    });
    this.holoShaderMat.dispose();
    this.projectorConeMat.dispose();
    this.emitterRingMat.dispose();
    for (const m of this.hitMaterials) m.dispose();
    this.hitMaterials.length = 0;
    this.texture.dispose();
  }
}
