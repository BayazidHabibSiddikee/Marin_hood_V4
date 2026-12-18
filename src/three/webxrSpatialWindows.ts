import * as THREE from 'three';
import type {
  LivestreamState,
  MarinModeId,
  MarinOutfitId,
  OpenWindow,
  RoomWeatherData,
  TvState,
  WallpaperThemeId,
  WindowType,
} from '../types/desktop';
import { MARIN_MODES, MARIN_OUTFITS, WORKSPACE_ROOMS } from '../data/initialDesktop';

export interface SpatialWindowContext {
  windows: OpenWindow[];
  themeId: WallpaperThemeId;
  outfitId: MarinOutfitId;
  modeId: MarinModeId;
  tvState: TvState;
  livestreamState: LivestreamState;
  weatherData: RoomWeatherData | null;
  useFahrenheit: boolean;
  latestSpeech: string;
  activeGestureLabel: string | null;
}

export type SpatialHitAction =
  | { kind: 'open_window'; windowType: WindowType }
  | { kind: 'focus_window'; windowId: string }
  | { kind: 'minimize_window'; windowId: string }
  | { kind: 'close_window'; windowId: string }
  | { kind: 'drag_window'; windowId: string }
  | { kind: 'drag_launcher' }
  | { kind: 'window_action'; windowId: string; windowType: WindowType; slot: 'a' | 'b' }
  | { kind: 'marin_dance' }
  | { kind: 'capture_photo' }
  | { kind: 'toggle_hand_menu_pin' }
  | { kind: 'toggle_hand_menu_open' }
  | { kind: 'exit_xr' };

interface LauncherButtonDef {
  label: string;
  accent: string;
  action: SpatialHitAction;
}

const LAUNCHER_BUTTONS: LauncherButtonDef[] = [
  { label: 'AGI Brain', accent: '#f43f5e', action: { kind: 'open_window', windowType: 'brain' } },
  { label: 'TV Web', accent: '#38bdf8', action: { kind: 'open_window', windowType: 'tv_browser' } },
  { label: 'Live', accent: '#ef4444', action: { kind: 'open_window', windowType: 'livestream' } },
  { label: 'Modes', accent: '#a855f7', action: { kind: 'open_window', windowType: 'studio' } },
  { label: 'Games', accent: '#10b981', action: { kind: 'open_window', windowType: 'games' } },
  { label: 'Photo', accent: '#f59e0b', action: { kind: 'open_window', windowType: 'camera_booth' } },
  { label: 'Weather', accent: '#22d3ee', action: { kind: 'open_window', windowType: 'weather' } },
  { label: 'Dance', accent: '#ec4899', action: { kind: 'marin_dance' } },
  { label: 'Exit XR', accent: '#64748b', action: { kind: 'exit_xr' } },
];

const WINDOW_CARD_ACTIONS: Record<WindowType, [string, string]> = {
  brain: ['Wave Hi', 'Idol Dance'],
  tv_browser: ['Toggle TV', 'Lofi Beats'],
  livestream: ['Start / Stop', 'Cheer Chat'],
  studio: ['Next Outfit', 'Next Room'],
  games: ['Idol Dance', 'Twirl Pose'],
  youtube_creator: ['Idol Dance', 'Focus Card'],
  schedule: ['Wave Hi', 'Focus Card'],
  camera_booth: ['Snap Photo', 'Next Filter'],
  weather: ['Cheer Sun', 'Focus Card'],
  workspace: ['Wave Hi', 'Focus Card'],
  explorer: ['Idol Dance', 'Focus Card'],
  editor: ['Wave Hi', 'Focus Card'],
};

interface SpatialCardEntry {
  windowId: string;
  group: THREE.Group;
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  panelMesh: THREE.Mesh;
  frameMat: THREE.MeshStandardMaterial;
  customPlaced: boolean;
  lastRenderSig: string;
}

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

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const word of words) {
    const next = cur ? `${cur} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && cur) {
      lines.push(cur);
      cur = word;
      if (lines.length >= maxLines) break;
    } else {
      cur = next;
    }
  }
  if (cur && lines.length < maxLines) {
    lines.push(cur);
  }
  if (lines.length === 0) return ['Ready in immersive VR/AR space.'];
  return lines;
}

export class WebXRSpatialWindowManager {
  public readonly group = new THREE.Group();
  private readonly launcherGroup = new THREE.Group();
  private readonly cardsGroup = new THREE.Group();
  private readonly maxAnisotropy: number;

  private launcherCanvas: HTMLCanvasElement;
  private launcherTexture: THREE.CanvasTexture;
  private launcherMat: THREE.MeshStandardMaterial;
  private launcherButtonMats: THREE.MeshBasicMaterial[] = [];
  private launcherCustomPlaced = false;
  private lastGestureRendered = '';

  private cards = new Map<string, SpatialCardEntry>();
  private hoveredHitKey: string | null = null;
  private visible = false;

  constructor(maxAnisotropy: number) {
    this.maxAnisotropy = maxAnisotropy;
    this.group.visible = false;
    this.group.add(this.launcherGroup);
    this.group.add(this.cardsGroup);

    this.launcherCanvas = document.createElement('canvas');
    this.launcherCanvas.width = 900;
    this.launcherCanvas.height = 176;
    this.launcherTexture = new THREE.CanvasTexture(this.launcherCanvas);
    this.launcherTexture.colorSpace = THREE.SRGBColorSpace;
    this.launcherTexture.anisotropy = maxAnisotropy;

    this.launcherMat = new THREE.MeshStandardMaterial({
      map: this.launcherTexture,
      roughness: 0.42,
      metalness: 0.1,
      emissive: new THREE.Color(0x0f172a),
      emissiveIntensity: 0.35,
    });

    this.buildLauncherConsole();
    this.drawLauncherCanvas(null);
  }

  private buildLauncherConsole() {
    const width = 1.26;
    const height = 0.246;

    const backing = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.03, height + 0.03, 0.018),
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.5,
        metalness: 0.35,
      })
    );
    backing.position.z = -0.01;
    this.launcherGroup.add(backing);

    const screen = new THREE.Mesh(new THREE.PlaneGeometry(width, height), this.launcherMat);
    screen.position.z = 0.002;
    this.launcherGroup.add(screen);

    // Grab bar below the launcher so users can fist-grab or pinch-drag the console
    const grabBar = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.011, 0.36, 4, 10),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.65,
        roughness: 0.3,
      })
    );
    grabBar.rotation.z = Math.PI / 2;
    grabBar.position.set(0, -height / 2 - 0.034, 0.012);
    grabBar.layers.set(1);
    grabBar.userData.xrAction = { kind: 'drag_launcher' } satisfies SpatialHitAction;
    grabBar.userData.xrHitKey = 'launcher-grab';
    grabBar.userData.xrHoverLabel = 'Pinch or Fist-Grab to move VR/AR Dock';
    grabBar.userData.xrGrabTarget = this.launcherGroup;
    this.launcherGroup.add(grabBar);

    const colWidth = width / LAUNCHER_BUTTONS.length;
    LAUNCHER_BUTTONS.forEach((btn, idx) => {
      const hitMat = new THREE.MeshBasicMaterial({
        color: btn.accent,
        transparent: true,
        opacity: 0.01,
        depthWrite: false,
      });
      this.launcherButtonMats.push(hitMat);
      const hit = new THREE.Mesh(
        new THREE.PlaneGeometry(colWidth * 0.9, height * 0.58),
        hitMat
      );
      const x = -width / 2 + colWidth * (idx + 0.5);
      hit.position.set(x, -0.018, 0.008);
      hit.layers.set(1);
      hit.userData.xrAction = btn.action;
      hit.userData.xrHitKey = `launcher-${idx}`;
      hit.userData.xrHoverLabel = `Pinch: ${btn.label}`;
      this.launcherGroup.add(hit);
    });
  }

  private drawLauncherCanvas(gestureLabel: string | null) {
    const ctx = this.launcherCanvas.getContext('2d');
    if (!ctx) return;
    const W = this.launcherCanvas.width;
    const H = this.launcherCanvas.height;

    ctx.fillStyle = '#0b101d';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, 4, 4, W - 8, H - 8, 18);
    ctx.stroke();

    // Header strip
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
    ctx.fillText('MARIN OS · XR HAND GESTURE CONSOLE', 24, 34);

    ctx.fillStyle = gestureLabel ? '#67e8f9' : '#94a3b8';
    ctx.font = '600 18px system-ui, -apple-system, sans-serif';
    const badge = gestureLabel
      ? `Gesture: ${gestureLabel}`
      : 'Pinch to Tap · Reach to Touch Marin · Wave / Two-Hand Cheer';
    const bw = ctx.measureText(badge).width;
    ctx.fillText(badge, W - bw - 24, 33);

    const padX = 18;
    const gap = 10;
    const totalW = W - padX * 2 - gap * (LAUNCHER_BUTTONS.length - 1);
    const btnW = totalW / LAUNCHER_BUTTONS.length;
    const btnY = 54;
    const btnH = 102;

    LAUNCHER_BUTTONS.forEach((btn, idx) => {
      const x = padX + idx * (btnW + gap);
      const isHovered = this.hoveredHitKey === `launcher-${idx}`;
      ctx.fillStyle = isHovered ? 'rgba(34, 211, 238, 0.24)' : 'rgba(255, 255, 255, 0.06)';
      drawRoundedRect(ctx, x, btnY, btnW, btnH, 14);
      ctx.fill();

      ctx.strokeStyle = isHovered ? '#22d3ee' : 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = isHovered ? 3 : 1.5;
      ctx.stroke();

      ctx.fillStyle = btn.accent;
      drawRoundedRect(ctx, x + 12, btnY + 14, btnW - 24, 10, 5);
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
      const tw = ctx.measureText(btn.label).width;
      ctx.fillText(btn.label, x + (btnW - tw) / 2, btnY + 66);
    });

    this.launcherTexture.needsUpdate = true;
  }

  public setVisible(visible: boolean, marinPos?: THREE.Vector3) {
    this.visible = visible;
    this.group.visible = visible;
    if (visible && marinPos && !this.launcherCustomPlaced) {
      this.launcherGroup.position.set(marinPos.x, 0.92, marinPos.z + 0.95);
      this.launcherGroup.rotation.set(-0.34, 0, 0);
    }
  }

  public setHoveredHitKey(hitKey: string | null) {
    if (this.hoveredHitKey === hitKey) return;
    this.hoveredHitKey = hitKey;
    this.drawLauncherCanvas(this.lastGestureRendered || null);
    this.cards.forEach((entry) => {
      const cardActive = hitKey?.startsWith(`win-${entry.windowId}`);
      entry.frameMat.emissive.set(cardActive ? 0x22d3ee : 0x0f172a);
      entry.frameMat.emissiveIntensity = cardActive ? 0.55 : 0.2;
    });
  }

  public setGestureLabel(label: string | null) {
    const next = label || '';
    if (next === this.lastGestureRendered) return;
    this.lastGestureRendered = next;
    if (this.visible) {
      this.drawLauncherCanvas(label);
    }
  }

  public markCustomPlaced(target: THREE.Object3D) {
    if (target === this.launcherGroup) {
      this.launcherCustomPlaced = true;
      return;
    }
    this.cards.forEach((entry) => {
      if (entry.group === target) {
        entry.customPlaced = true;
      }
    });
  }

  public getDraggableTarget(hitObj: THREE.Object3D): THREE.Object3D | null {
    if (hitObj.userData.xrGrabTarget instanceof THREE.Object3D) {
      return hitObj.userData.xrGrabTarget;
    }
    return null;
  }

  public sync(ctx: SpatialWindowContext, marinPos: THREE.Vector3) {
    const openWins = ctx.windows.filter((w) => !w.minimized);
    const activeIds = new Set(openWins.map((w) => w.id));

    // Remove closed or minimized cards
    for (const [id, entry] of this.cards.entries()) {
      if (!activeIds.has(id)) {
        this.cardsGroup.remove(entry.group);
        this.disposeCardEntry(entry);
        this.cards.delete(id);
      }
    }

    const count = openWins.length;
    openWins.forEach((win, idx) => {
      let entry = this.cards.get(win.id);
      if (!entry) {
        entry = this.createCardEntry(win);
        this.cards.set(win.id, entry);
        this.cardsGroup.add(entry.group);
      }

      if (!entry.customPlaced) {
        // Arrange floating windows in an ergonomic semi-circle flanking Marin
        const spreadAngle = count <= 1 ? -0.45 : -0.78 + (idx / Math.max(count - 1, 1)) * 1.56;
        const radius = 1.32;
        const cx = marinPos.x + Math.sin(spreadAngle) * radius;
        const cz = marinPos.z + 1.45 - Math.cos(spreadAngle) * radius * 0.65;
        const cy = 1.36 + (idx % 2 === 0 ? 0.06 : -0.08);
        entry.group.position.set(cx, cy, cz);
        entry.group.lookAt(marinPos.x, 1.35, marinPos.z + 1.65);
      }

      const bodySummary = this.buildWindowSummary(win.type, ctx);
      const sig = `${win.title}|${win.zIndex}|${bodySummary}|${this.hoveredHitKey ?? ''}`;
      if (sig !== entry.lastRenderSig) {
        entry.lastRenderSig = sig;
        this.drawCardCanvas(entry, win, bodySummary);
      }
    });
  }

  private buildWindowSummary(type: WindowType, ctx: SpatialWindowContext): string {
    const room = WORKSPACE_ROOMS[ctx.themeId];
    const mode = MARIN_MODES[ctx.modeId];
    const outfit = MARIN_OUTFITS[ctx.outfitId];

    switch (type) {
      case 'brain':
        return `Marin says: "${ctx.latestSpeech}"`;
      case 'tv_browser':
        return `${ctx.tvState.isOn ? 'TV ON' : 'TV STANDBY'} · ${ctx.tvState.title} — ${ctx.tvState.summary}`;
      case 'livestream':
        return ctx.livestreamState.isLive
          ? `LIVE (${ctx.livestreamState.viewerCount} viewers) · ${ctx.livestreamState.title}`
          : 'Stream Standby · Ready for solo or co-host live stream';
      case 'studio':
        return `Mode: ${mode.label} · Outfit: ${outfit.label} · Room: ${room.label}`;
      case 'weather': {
        if (!ctx.weatherData || ctx.weatherData.loading) return 'Loading room weather forecast...';
        const temp = ctx.useFahrenheit
          ? `${Math.round((ctx.weatherData.tempC * 9) / 5 + 32)}°F`
          : `${Math.round(ctx.weatherData.tempC)}°C`;
        return `${ctx.weatherData.locationLabel}: ${temp}, ${ctx.weatherData.conditionText}`;
      }
      case 'games':
        return 'Gaming Room · 7 physical & gesture games ready to play together!';
      case 'camera_booth':
        return 'Camera Booth · Spring camera presets, 10 color grades & room lighting';
      case 'youtube_creator':
        return 'Daily YouTube Creator Studio · Ready to record today’s vlog';
      case 'schedule':
        return `Routine synced to ${room.label} & live weather`;
      case 'workspace':
        return 'Google Workspace Hub · Drive, Gmail, Meet & Forms';
      default:
        return `${room.label} · Interactive Marin OS Spatial Window`;
    }
  }

  private createCardEntry(win: OpenWindow): SpatialCardEntry {
    const group = new THREE.Group();
    const cardW = 0.72;
    const cardH = 0.48;

    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.42,
      metalness: 0.3,
      emissive: new THREE.Color(0x0f172a),
      emissiveIntensity: 0.2,
    });

    const backing = new THREE.Mesh(
      new THREE.BoxGeometry(cardW + 0.025, cardH + 0.025, 0.016),
      frameMat
    );
    backing.position.z = -0.01;
    group.add(backing);

    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 426;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = this.maxAnisotropy;

    const panelMat = new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.4,
      metalness: 0.08,
      emissive: new THREE.Color(0x090d16),
      emissiveIntensity: 0.25,
    });
    const panelMesh = new THREE.Mesh(new THREE.PlaneGeometry(cardW, cardH), panelMat);
    panelMesh.position.z = 0.002;
    group.add(panelMesh);

    const invisibleMat = () =>
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.008,
        depthWrite: false,
      });

    // Title drag bar (pinch or fist-grab to reposition window in 3D space)
    const dragHit = new THREE.Mesh(new THREE.PlaneGeometry(cardW * 0.72, 0.082), invisibleMat());
    dragHit.position.set(-0.08, cardH / 2 - 0.045, 0.009);
    dragHit.layers.set(1);
    dragHit.userData.xrAction = { kind: 'drag_window', windowId: win.id } satisfies SpatialHitAction;
    dragHit.userData.xrHitKey = `win-${win.id}-drag`;
    dragHit.userData.xrHoverLabel = `Drag "${win.title}" in 3D space`;
    dragHit.userData.xrGrabTarget = group;
    group.add(dragHit);

    // Minimize button (-)
    const minHit = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.068), invisibleMat());
    minHit.position.set(cardW / 2 - 0.115, cardH / 2 - 0.045, 0.01);
    minHit.layers.set(1);
    minHit.userData.xrAction = { kind: 'minimize_window', windowId: win.id } satisfies SpatialHitAction;
    minHit.userData.xrHitKey = `win-${win.id}-min`;
    minHit.userData.xrHoverLabel = `Minimize ${win.title}`;
    group.add(minHit);

    // Close button (x)
    const closeHit = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.068), invisibleMat());
    closeHit.position.set(cardW / 2 - 0.04, cardH / 2 - 0.045, 0.01);
    closeHit.layers.set(1);
    closeHit.userData.xrAction = { kind: 'close_window', windowId: win.id } satisfies SpatialHitAction;
    closeHit.userData.xrHitKey = `win-${win.id}-close`;
    closeHit.userData.xrHoverLabel = `Close ${win.title}`;
    group.add(closeHit);

    // Body focus hit plane
    const bodyHit = new THREE.Mesh(new THREE.PlaneGeometry(cardW * 0.94, cardH * 0.52), invisibleMat());
    bodyHit.position.set(0, 0.01, 0.008);
    bodyHit.layers.set(1);
    bodyHit.userData.xrAction = { kind: 'focus_window', windowId: win.id } satisfies SpatialHitAction;
    bodyHit.userData.xrHitKey = `win-${win.id}-body`;
    bodyHit.userData.xrHoverLabel = `Focus ${win.title}`;
    bodyHit.userData.xrGrabTarget = group;
    group.add(bodyHit);

    // Action A & Action B buttons along bottom of card
    const [actALabel, actBLabel] = WINDOW_CARD_ACTIONS[win.type] ?? ['Action', 'Focus'];
    const actAHit = new THREE.Mesh(new THREE.PlaneGeometry(cardW * 0.43, 0.095), invisibleMat());
    actAHit.position.set(-cardW * 0.235, -cardH / 2 + 0.068, 0.01);
    actAHit.layers.set(1);
    actAHit.userData.xrAction = {
      kind: 'window_action',
      windowId: win.id,
      windowType: win.type,
      slot: 'a',
    } satisfies SpatialHitAction;
    actAHit.userData.xrHitKey = `win-${win.id}-a`;
    actAHit.userData.xrHoverLabel = `${win.title}: ${actALabel}`;
    group.add(actAHit);

    const actBHit = new THREE.Mesh(new THREE.PlaneGeometry(cardW * 0.43, 0.095), invisibleMat());
    actBHit.position.set(cardW * 0.235, -cardH / 2 + 0.068, 0.01);
    actBHit.layers.set(1);
    actBHit.userData.xrAction = {
      kind: 'window_action',
      windowId: win.id,
      windowType: win.type,
      slot: 'b',
    } satisfies SpatialHitAction;
    actBHit.userData.xrHitKey = `win-${win.id}-b`;
    actBHit.userData.xrHoverLabel = `${win.title}: ${actBLabel}`;
    group.add(actBHit);

    return {
      windowId: win.id,
      group,
      canvas,
      texture,
      panelMesh,
      frameMat,
      customPlaced: false,
      lastRenderSig: '',
    };
  }

  private drawCardCanvas(entry: SpatialCardEntry, win: OpenWindow, bodySummary: string) {
    const ctx = entry.canvas.getContext('2d');
    if (!ctx) return;
    const W = entry.canvas.width;
    const H = entry.canvas.height;

    ctx.fillStyle = '#0d1322';
    ctx.fillRect(0, 0, W, H);

    // Header Bar
    ctx.fillStyle = '#151f36';
    ctx.fillRect(0, 0, W, 72);
    ctx.fillStyle = '#fb7185';
    ctx.fillRect(0, 70, W, 3);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
    ctx.fillText(win.title, 22, 44);

    // Minimize & Close visual pills
    const drawCtrl = (cx: number, symbol: string, active: boolean, bg: string) => {
      ctx.fillStyle = active ? bg : 'rgba(255,255,255,0.12)';
      drawRoundedRect(ctx, cx, 16, 44, 40, 10);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
      const sw = ctx.measureText(symbol).width;
      ctx.fillText(symbol, cx + (44 - sw) / 2, 44);
    };
    drawCtrl(W - 122, '–', this.hoveredHitKey === `win-${win.id}-min`, '#0284c7');
    drawCtrl(W - 64, '×', this.hoveredHitKey === `win-${win.id}-close`, '#e11d48');

    // Content summary box
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    drawRoundedRect(ctx, 22, 92, W - 44, 222, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '23px system-ui, -apple-system, sans-serif';
    const lines = wrapTextLines(ctx, bodySummary, W - 84, 5);
    lines.forEach((line, i) => {
      ctx.fillText(line, 40, 134 + i * 36);
    });

    // Bottom Interactive Spatial Buttons
    const [actALabel, actBLabel] = WINDOW_CARD_ACTIONS[win.type] ?? ['Action', 'Focus'];
    const drawActionBtn = (x: number, label: string, hovered: boolean, color: string) => {
      ctx.fillStyle = hovered ? color : 'rgba(56, 189, 248, 0.16)';
      drawRoundedRect(ctx, x, 336, 282, 68, 14);
      ctx.fill();
      ctx.strokeStyle = hovered ? '#ffffff' : 'rgba(56, 189, 248, 0.5)';
      ctx.lineWidth = hovered ? 3 : 2;
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 23px system-ui, -apple-system, sans-serif';
      const lw = ctx.measureText(label).width;
      ctx.fillText(label, x + (282 - lw) / 2, 378);
    };

    drawActionBtn(22, actALabel, this.hoveredHitKey === `win-${win.id}-a`, '#e11d48');
    drawActionBtn(W - 304, actBLabel, this.hoveredHitKey === `win-${win.id}-b`, '#0891b2');

    entry.texture.needsUpdate = true;
  }

  private disposeCardEntry(entry: SpatialCardEntry) {
    entry.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    entry.texture.dispose();
  }

  public dispose() {
    for (const entry of this.cards.values()) {
      this.disposeCardEntry(entry);
    }
    this.cards.clear();
    this.launcherGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    this.launcherTexture.dispose();
  }
}
