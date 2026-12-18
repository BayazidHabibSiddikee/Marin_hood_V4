import * as THREE from 'three';
import type {
  DesktopItemKind,
  MarinMood,
  RoomTilePatternId,
  RoomWallSettings,
  TvState,
  WallArtworkPresetId,
  WallpaperThemeId,
} from '../types/desktop';

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 126);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createDesktopSurfaceTexture(
  deskColor: string,
  gridColor: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = deskColor;
  ctx.fillRect(0, 0, 1024, 1024);

  const rad = ctx.createRadialGradient(512, 512, 40, 512, 512, 512);
  rad.addColorStop(0, 'rgba(255, 255, 255, 0.05)');
  rad.addColorStop(1, 'rgba(0, 0, 0, 0.16)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 1024, 1024);

  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.42;
  const step = 64;
  for (let i = 0; i <= 1024; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 1024);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(1024, i);
    ctx.stroke();
  }

  ctx.globalAlpha = 0.65;
  ctx.fillStyle = gridColor;
  for (let x = step * 2; x < 1024; x += step * 2) {
    for (let y = step * 2; y < 1024; y += step * 2) {
      ctx.fillRect(x - 3, y - 0.75, 6, 1.5);
      ctx.fillRect(x - 0.75, y - 3, 1.5, 6);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Printed directly onto the physical body of folders, files, and app screens
 * (no floating text banners hovering above items).
 */
export function createObjectBodyTexture(
  name: string,
  kind: DesktopItemKind,
  accentColor: string,
  editedByMarin: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  if (kind === 'folder') {
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(11, 13, 20, 0.28)';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle pocket crease
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(0, 0, 256, 10);

    // Printed sticker label right on the folder body
    ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
    ctx.beginPath();
    ctx.roundRect(22, 132, 212, 82, 12);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.font = '700 26px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    const label = name.length > 13 ? name.slice(0, 12) + '…' : name;
    ctx.fillText(label, 34, 165);

    ctx.fillStyle = '#64748b';
    ctx.font = '500 16px "JetBrains Mono", monospace';
    ctx.fillText(editedByMarin ? 'MARIN FOLDER' : 'FOLDER', 34, 195);
  } else if (kind === 'file') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 256);

    // Top colored document strip
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 0, 256, 48);

    // Filename printed right on the top strip of the paper body
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 21px "JetBrains Mono", monospace';
    ctx.textBaseline = 'middle';
    const label = name.length > 15 ? name.slice(0, 14) + '…' : name;
    ctx.fillText(label, 16, 25);

    // Clean document lines
    ctx.fillStyle = '#cbd5e1';
    for (let y = 76; y <= 212; y += 26) {
      const w = y === 154 ? 140 : y === 206 ? 110 : 196;
      ctx.fillRect(22, y, w, 10);
    }

    if (editedByMarin) {
      ctx.fillStyle = '#f43f5e';
      ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('★ Marin edited', 22, 236);
    }
  } else {
    // App screen face
    ctx.fillStyle = '#0d111a';
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 240, 240);

    // App icon circle on screen
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.arc(128, 96, 36, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 28px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name.slice(0, 2).toUpperCase(), 128, 98);

    // App title on bezel screen
    ctx.fillStyle = '#f1f5f9';
    ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(name, 128, 182);
    ctx.textAlign = 'left';
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function drawMarinFaceCanvas(
  canvas: HTMLCanvasElement,
  mood: MarinMood,
  blinking: boolean
) {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = '#fde2d4';
  ctx.fillRect(0, 0, w, h);

  const leftCheek = ctx.createRadialGradient(w * 0.28, h * 0.63, 4, w * 0.28, h * 0.63, 44);
  leftCheek.addColorStop(
    0,
    mood === 'blush' ? 'rgba(244, 63, 94, 0.58)' : 'rgba(251, 113, 133, 0.26)'
  );
  leftCheek.addColorStop(1, 'rgba(251, 113, 133, 0)');
  ctx.fillStyle = leftCheek;
  ctx.fillRect(0, 0, w, h);

  const rightCheek = ctx.createRadialGradient(w * 0.72, h * 0.63, 4, w * 0.72, h * 0.63, 44);
  rightCheek.addColorStop(
    0,
    mood === 'blush' ? 'rgba(244, 63, 94, 0.58)' : 'rgba(251, 113, 133, 0.26)'
  );
  rightCheek.addColorStop(1, 'rgba(251, 113, 133, 0)');
  ctx.fillStyle = rightCheek;
  ctx.fillRect(0, 0, w, h);

  if (mood === 'blush' || mood === 'excited' || mood === 'romantic' || mood === 'teasing') {
    ctx.strokeStyle =
      mood === 'romantic' ? 'rgba(225, 29, 72, 0.88)' : 'rgba(244, 63, 94, 0.75)';
    ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(w * 0.25 + i * 11, h * 0.61);
      ctx.lineTo(w * 0.22 + i * 11, h * 0.66);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(w * 0.75 + i * 11, h * 0.61);
      ctx.lineTo(w * 0.78 + i * 11, h * 0.66);
      ctx.stroke();
    }
  }

  const drawEye = (cx: number, cy: number, isClosedHappy: boolean, isWink = false) => {
    if (blinking || isClosedHappy || isWink) {
      ctx.strokeStyle = '#312529';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (isWink) {
        ctx.moveTo(cx - 20, cy + 2);
        ctx.lineTo(cx + 16, cy - 6);
        ctx.lineTo(cx - 16, cy + 12);
      } else if (mood === 'blush' || mood === 'happy') {
        ctx.arc(cx, cy + 6, 22, Math.PI * 1.15, Math.PI * 1.85);
      } else {
        ctx.moveTo(cx - 22, cy + 4);
        ctx.lineTo(cx + 22, cy + 4);
      }
      ctx.stroke();
      return;
    }

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 24, 28, 0, 0, Math.PI * 2);
    ctx.fill();

    const irisGrad = ctx.createLinearGradient(cx, cy - 22, cx, cy + 22);
    irisGrad.addColorStop(0, mood === 'romantic' ? '#e11d48' : '#c02669');
    irisGrad.addColorStop(0.55, '#fb7185');
    irisGrad.addColorStop(1, '#fbbf24');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 1, 16, 21, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1e101d';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, 7.5, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 6, cy - 8, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + 6, cy + 9, 3, 0, Math.PI * 2);
    ctx.fill();

    if (mood === 'romantic') {
      ctx.fillStyle = '#ffe4e6';
      ctx.beginPath();
      ctx.arc(cx - 3, cy + 10, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = '#2b1d22';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 25, 28, 0, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  };

  drawEye(w * 0.34, h * 0.48, mood === 'blush', false);
  drawEye(w * 0.66, h * 0.48, mood === 'blush', mood === 'teasing');

  ctx.strokeStyle = '#a17c42';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  const browOffset = mood === 'surprised' ? -10 : mood === 'focused' ? 4 : 0;
  ctx.beginPath();
  ctx.moveTo(w * 0.25, h * 0.32 + browOffset);
  ctx.quadraticCurveTo(w * 0.34, h * 0.29 + browOffset, w * 0.41, h * 0.32 + browOffset);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(w * 0.59, h * 0.32 + browOffset);
  ctx.quadraticCurveTo(w * 0.66, h * 0.29 + browOffset, w * 0.75, h * 0.32 + browOffset);
  ctx.stroke();

  ctx.fillStyle = '#e5a998';
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.6, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#9f3f4c';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  if (mood === 'excited') {
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.71, 14, 0, Math.PI);
    ctx.fill();
    ctx.stroke();
  } else if (mood === 'teasing') {
    ctx.beginPath();
    ctx.arc(w * 0.46, h * 0.71, 8, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w * 0.54, h * 0.71, 8, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  } else if (mood === 'romantic') {
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.7, 15, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.fill();
    ctx.stroke();
  } else if (mood === 'surprised') {
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.73, 8, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (mood === 'focused') {
    ctx.beginPath();
    ctx.moveTo(w * 0.45, h * 0.73);
    ctx.lineTo(w * 0.55, h * 0.72);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.7, 13, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length >= maxLines) break;
    } else {
      line = test;
    }
  }
  if (line && lines.length < maxLines) {
    lines.push(line);
  }
  return lines;
}

export class TvScreenRenderer {
  public canvas: HTMLCanvasElement;
  public texture: THREE.CanvasTexture;
  private ctx: CanvasRenderingContext2D;
  private lastStaticKey = '';

  constructor(maxAnisotropy: number) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 320;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = maxAnisotropy;
  }

  public update(elapsed: number, tv: TvState) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    if (!tv.isOn) {
      if (this.lastStaticKey === 'off') return;
      this.lastStaticKey = 'off';
      ctx.fillStyle = '#090b10';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.font = '500 18px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('TV STANDBY — TAP TO BROWSE', w / 2, h / 2);
      ctx.textAlign = 'left';
      this.texture.needsUpdate = true;
      return;
    }

    if (tv.mode === 'lofi') {
      this.lastStaticKey = '';
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#13162b');
      grad.addColorStop(1, '#311536');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#fda4af';
      ctx.beginPath();
      ctx.arc(380, 92, 42, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0d0f1c';
      const heights = [90, 140, 110, 175, 130, 195, 120, 155, 100];
      heights.forEach((bh, i) => {
        ctx.fillRect(i * 58, h - bh, 54, bh);
      });

      for (let i = 0; i < 24; i++) {
        const barH = 18 + Math.abs(Math.sin(elapsed * 3.5 + i * 0.55)) * 46;
        ctx.fillStyle = i % 2 === 0 ? '#f43f5e' : '#38bdf8';
        ctx.fillRect(28 + i * 19, h - 22 - barH, 11, barH);
      }

      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('TOKYO LO-FI STREAM', 24, 36);
      this.texture.needsUpdate = true;
      return;
    }

    if (tv.mode === 'youtube') {
      this.lastStaticKey = '';
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#180d14');
      grad.addColorStop(1, '#0e111a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // YouTube Red header strip
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(0, 0, w, 44);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 18px "Outfit", sans-serif';
      ctx.fillText('▶ YOUTUBE MUSIC / VIDEO ON MARIN TV', 20, 28);

      // Title
      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
      const titleLines = wrapTextLines(ctx, tv.title || 'YouTube Playing', w - 48, 2);
      titleLines.forEach((l, i) => ctx.fillText(l, 24, 88 + i * 26));

      // Live visualizer bars synced with time
      for (let i = 0; i < 22; i++) {
        const barH = 22 + Math.abs(Math.sin(elapsed * 5.2 + i * 0.65)) * 74;
        ctx.fillStyle = i % 3 === 0 ? '#f43f5e' : '#38bdf8';
        ctx.fillRect(28 + i * 21, h - 28 - barH, 13, barH);
      }

      this.texture.needsUpdate = true;
      return;
    }

    if (tv.mode === 'livestream') {
      this.lastStaticKey = '';
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#1c0b16');
      grad.addColorStop(1, '#0d111c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#dc2626';
      ctx.fillRect(0, 0, w, 46);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 18px "Outfit", sans-serif';
      ctx.fillText('● ON AIR · MARIN LIVE STREAM', 20, 29);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 22px "Outfit", sans-serif';
      const titleLines = wrapTextLines(ctx, tv.title || 'Live Broadcast', w - 48, 2);
      titleLines.forEach((l, i) => ctx.fillText(l, 24, 90 + i * 28));

      ctx.fillStyle = '#fda4af';
      ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
      const subLines = wrapTextLines(ctx, tv.summary || 'Streaming live from Desktop Hood', w - 48, 2);
      subLines.forEach((l, i) => ctx.fillText(l, 24, 155 + i * 22));

      for (let i = 0; i < 20; i++) {
        const barH = 16 + Math.abs(Math.sin(elapsed * 4.5 + i * 0.7)) * 52;
        ctx.fillStyle = i % 2 === 0 ? '#f43f5e' : '#38bdf8';
        ctx.fillRect(28 + i * 23, h - 24 - barH, 13, barH);
      }

      this.texture.needsUpdate = true;
      return;
    }

    if (tv.mode === 'youtube_vlog') {
      this.lastStaticKey = '';
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#1e0b18');
      grad.addColorStop(1, '#101424');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#ef4444';
      ctx.fillRect(0, 0, w, 46);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 18px "Outfit", sans-serif';
      ctx.fillText('▶ MARIN DAILY YOUTUBE CHANNEL', 20, 29);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 22px "Outfit", sans-serif';
      const titleLines = wrapTextLines(ctx, tv.title || 'Daily Vlog Ready', w - 48, 2);
      titleLines.forEach((l, i) => ctx.fillText(l, 24, 92 + i * 28));

      ctx.fillStyle = '#fda4af';
      ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
      const sumLines = wrapTextLines(ctx, tv.summary || 'New daily vlog uploaded!', w - 48, 2);
      sumLines.forEach((l, i) => ctx.fillText(l, 24, 158 + i * 22));

      for (let i = 0; i < 18; i++) {
        const barH = 14 + Math.abs(Math.sin(elapsed * 4 + i * 0.6)) * 46;
        ctx.fillStyle = i % 2 === 0 ? '#ef4444' : '#f472b6';
        ctx.fillRect(28 + i * 25, h - 24 - barH, 15, barH);
      }

      this.texture.needsUpdate = true;
      return;
    }

    if (tv.mode === 'arcade' || tv.mode === 'game') {
      this.lastStaticKey = '';
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
      ctx.lineWidth = 2;
      for (let y = 170; y <= h; y += 22) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      const bx = 256 + Math.sin(elapsed * 2.2) * 140;
      const by = 115 + Math.cos(elapsed * 3.4) * 26;
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(bx, by, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22d3ee';
      ctx.font = '700 20px "JetBrains Mono", monospace';
      ctx.fillText(tv.mode === 'game' ? (tv.title || 'MARIN GAMING ROOM').toUpperCase().slice(0, 32) : 'RETRO ARCADE DECK', 24, 38);
      this.texture.needsUpdate = true;
      return;
    }

    // Real Browser View rendered directly on the 3D TV Mesh!
    const staticKey = `${tv.url}|${tv.title}|${tv.summary}|${tv.loading}|${tv.error ?? ''}`;
    if (!tv.loading && this.lastStaticKey === staticKey) return;
    this.lastStaticKey = tv.loading ? '' : staticKey;

    ctx.fillStyle = '#0d111a';
    ctx.fillRect(0, 0, w, h);

    // Browser Chrome / URL Bar
    ctx.fillStyle = '#161c2c';
    ctx.fillRect(0, 0, w, 54);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(0, 52, w, 2);

    ctx.fillStyle = '#0a0d14';
    ctx.beginPath();
    ctx.roundRect(16, 12, w - 32, 30, 8);
    ctx.fill();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 14px "JetBrains Mono", monospace';
    const urlText = (tv.url || tv.query || 'marin://browser').slice(0, 48);
    ctx.fillText(urlText, 28, 32);

    if (tv.loading) {
      const sweepX = ((elapsed * 240) % (w + 140)) - 140;
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(sweepX, 51, 140, 3);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 22px "Outfit", sans-serif';
      ctx.fillText(`Searching: ${tv.query.slice(0, 30)}`, 24, 110);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '400 16px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Marin is browsing the web for you...', 24, 145);
      this.texture.needsUpdate = true;
      return;
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 22px "Outfit", sans-serif';
    const titleLines = wrapTextLines(ctx, tv.title || tv.query, w - 48, 2);
    titleLines.forEach((line, idx) => {
      ctx.fillText(line, 24, 90 + idx * 28);
    });

    const bodyStartY = 92 + titleLines.length * 28 + 14;
    ctx.fillStyle = tv.error ? '#fca5a5' : '#cbd5e1';
    ctx.font = '400 15px "Plus Jakarta Sans", sans-serif';
    const bodyText = tv.error ? tv.error : tv.summary;
    const bodyLines = wrapTextLines(ctx, bodyText, w - 48, 5);
    bodyLines.forEach((line, idx) => {
      ctx.fillText(line, 24, bodyStartY + idx * 22);
    });

    if (tv.citations.length > 0) {
      ctx.fillStyle = '#151b2a';
      ctx.fillRect(16, h - 48, w - 32, 34);
      ctx.fillStyle = '#38bdf8';
      ctx.font = '500 13px "JetBrains Mono", monospace';
      const citeLabel = `${tv.citations.length} live web source${
        tv.citations.length > 1 ? 's' : ''
      } · Tap TV to browse`;
      ctx.fillText(citeLabel, 28, h - 27);
    }

    this.texture.needsUpdate = true;
  }

  public dispose() {
    this.texture.dispose();
  }
}

/**
 * Live 3D Table Clock Texture showing local time & date on Marin's desk.
 */
export class DeskClockRenderer {
  public canvas: HTMLCanvasElement;
  public texture: THREE.CanvasTexture;
  private ctx: CanvasRenderingContext2D;
  private lastSecond = -1;

  constructor(maxAnisotropy: number) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 384;
    this.canvas.height = 192;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = maxAnisotropy;
    this.update();
  }

  public update() {
    const now = new Date();
    const sec = now.getSeconds();
    if (sec === this.lastSecond) return;
    this.lastSecond = sec;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.fillStyle = '#090c14';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, w - 12, h - 12);

    const timeStr = now.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const dateStr = now.toLocaleDateString([], {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 54px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(timeStr, w / 2, h * 0.43);

    ctx.fillStyle = '#fb7185';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(dateStr, w / 2, h * 0.77);
    ctx.textAlign = 'left';

    this.texture.needsUpdate = true;
  }

  public dispose() {
    this.texture.dispose();
  }
}

function drawWeatherGlyph(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  conditionType: string,
  isDaytime: boolean
) {
  const t = conditionType.toUpperCase();
  const isStorm = t.includes('THUNDER') || t.includes('STORM');
  const isRain = t.includes('RAIN') || t.includes('SHOWER') || t.includes('DRIZZLE');
  const isSnow = t.includes('SNOW') || t.includes('ICE') || t.includes('SLEET');
  const isCloud = t.includes('CLOUD') || t.includes('OVERCAST') || t.includes('FOG') || t.includes('MIST');
  const isClear = !isStorm && !isRain && !isSnow && !isCloud;

  ctx.save();
  if (isClear || t.includes('PARTLY')) {
    ctx.fillStyle = isDaytime ? '#fbbf24' : '#cbd5e1';
    ctx.beginPath();
    ctx.arc(isClear ? cx : cx - 10, isClear ? cy : cy - 8, isClear ? 22 : 15, 0, Math.PI * 2);
    ctx.fill();
  }

  if (!isClear) {
    ctx.fillStyle = isStorm ? '#94a3b8' : '#e2e8f0';
    ctx.beginPath();
    ctx.arc(cx - 10, cy + 2, 13, 0, Math.PI * 2);
    ctx.arc(cx + 6, cy - 2, 16, 0, Math.PI * 2);
    ctx.arc(cx + 18, cy + 4, 11, 0, Math.PI * 2);
    ctx.fill();
  }

  if (isRain || isStorm) {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 11, cy + 16);
      ctx.lineTo(cx + i * 11 - 4, cy + 26);
      ctx.stroke();
    }
  }

  if (isStorm) {
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(cx + 2, cy + 8);
    ctx.lineTo(cx - 6, cy + 20);
    ctx.lineTo(cx + 1, cy + 20);
    ctx.lineTo(cx - 4, cy + 32);
    ctx.lineTo(cx + 9, cy + 17);
    ctx.lineTo(cx + 2, cy + 17);
    ctx.closePath();
    ctx.fill();
  }

  if (isSnow) {
    ctx.fillStyle = '#e0f2fe';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(cx + i * 12, cy + 21, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export class DeskWeatherRenderer {
  public canvas: HTMLCanvasElement;
  public texture: THREE.CanvasTexture;
  private ctx: CanvasRenderingContext2D;
  private lastKey = '';

  constructor(maxAnisotropy: number) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 256;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = maxAnisotropy;
  }

  public update(
    weather: import('../types/desktop').RoomWeatherData | null,
    useFahrenheit: boolean
  ) {
    const key = weather
      ? `${weather.roomLabel}|${weather.locationLabel}|${weather.tempC}|${weather.conditionType}|${weather.loading}|${weather.error ?? ''}|${useFahrenheit}|${weather.forecast.length}`
      : 'empty';
    if (key === this.lastKey) return;
    this.lastKey = key;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0c1322');
    bg.addColorStop(1, '#14192a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, w - 12, h - 12);

    if (!weather || weather.loading) {
      ctx.fillStyle = '#38bdf8';
      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.fillText('ROOM WEATHER FORECAST', 24, 42);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        weather ? `Syncing ${weather.locationLabel}...` : 'Connecting live forecast...',
        24,
        122
      );
      this.texture.needsUpdate = true;
      return;
    }

    if (weather.error) {
      ctx.fillStyle = '#fbbf24';
      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.fillText(`${weather.roomLabel.toUpperCase()} · ${weather.locationLabel}`, 24, 40);
      ctx.fillStyle = '#fca5a5';
      ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
      const lines = wrapTextLines(ctx, weather.error, w - 48, 3);
      lines.forEach((l, idx) => ctx.fillText(l, 24, 96 + idx * 28));
      this.texture.needsUpdate = true;
      return;
    }

    // Header
    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 16px "JetBrains Mono", monospace';
    ctx.fillText(
      `${weather.roomLabel.toUpperCase()} · ${weather.locationLabel.toUpperCase()}`,
      22,
      34
    );

    // Icon + Temp
    drawWeatherGlyph(ctx, 64, 98, weather.conditionType, weather.isDaytime);

    const fmtTemp = (c: number) =>
      useFahrenheit ? `${Math.round((c * 9) / 5 + 32)}°F` : `${Math.round(c)}°C`;

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 54px "Outfit", sans-serif';
    ctx.fillText(fmtTemp(weather.tempC), 112, 114);

    // Condition & Metrics
    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 21px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(weather.conditionText.slice(0, 22), 265, 86);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 15px "JetBrains Mono", monospace';
    ctx.fillText(
      `HUM ${weather.humidity}%  WIND ${Math.round(weather.windKmh)}km/h`,
      265,
      118
    );

    // 3-Day Mini Forecast Strip
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(18, 152, w - 36, 78);

    const days = weather.forecast.slice(0, 3);
    const colW = (w - 36) / Math.max(days.length, 1);
    days.forEach((d, idx) => {
      const x = 28 + idx * colW;
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '700 15px "JetBrains Mono", monospace';
      ctx.fillText(d.dateLabel, x, 178);

      ctx.fillStyle = '#fbbf24';
      ctx.font = '600 17px "Outfit", sans-serif';
      const hi = useFahrenheit ? Math.round((d.maxTempC * 9) / 5 + 32) : Math.round(d.maxTempC);
      const lo = useFahrenheit ? Math.round((d.minTempC * 9) / 5 + 32) : Math.round(d.minTempC);
      ctx.fillText(`${hi}°/${lo}°`, x, 206);

      ctx.fillStyle = '#38bdf8';
      ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`${d.precipChance}%`, x + 88, 206);
    });

    this.texture.needsUpdate = true;
  }

  public dispose() {
    this.texture.dispose();
  }
}

/**
 * Live 3D Quick Scratchpad Memo Pad Texture synced to the desktop file system.
 */
export class DeskMemoRenderer {
  public canvas: HTMLCanvasElement;
  public texture: THREE.CanvasTexture;
  private ctx: CanvasRenderingContext2D;
  private lastKey = '';

  constructor(maxAnisotropy: number) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 384;
    this.canvas.height = 320;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = maxAnisotropy;
    this.update('Notes/scratchpad.md', '# Quick Desk Memo\n\n- Jot notes here...', 'Auto-saved');
  }

  public update(fileName: string, content: string, statusLabel: string) {
    const key = `${fileName}|${content.slice(0, 600)}|${statusLabel}`;
    if (key === this.lastKey) return;
    this.lastKey = key;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    const paperGrad = ctx.createLinearGradient(0, 0, 0, h);
    paperGrad.addColorStop(0, '#fef9c3');
    paperGrad.addColorStop(1, '#fef08a');
    ctx.fillStyle = paperGrad;
    ctx.fillRect(0, 0, w, h);

    // Top amber notepad binding strip
    ctx.fillStyle = '#d97706';
    ctx.fillRect(0, 0, w, 46);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(0, 44, w, 3);

    ctx.fillStyle = '#fffbeb';
    ctx.font = '700 15px "JetBrains Mono", monospace';
    ctx.fillText('QUICK MEMO', 16, 28);

    ctx.fillStyle = '#fef3c7';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(fileName.slice(0, 22), w - 16, 28);
    ctx.textAlign = 'left';

    // Vertical red margin + horizontal ruled notebook lines
    ctx.strokeStyle = 'rgba(225, 29, 72, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(40, 47);
    ctx.lineTo(40, h - 30);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(180, 130, 50, 0.22)';
    ctx.lineWidth = 1.5;
    for (let y = 78; y <= h - 34; y += 28) {
      ctx.beginPath();
      ctx.moveTo(12, y);
      ctx.lineTo(w - 12, y);
      ctx.stroke();
    }

    // Wrapped live memo lines
    const rawLines = (content || 'Tap to jot a quick note...').split('\n');
    const displayLines: string[] = [];
    ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
    for (const raw of rawLines) {
      if (displayLines.length >= 7) break;
      const trimmed = raw.trim();
      if (!trimmed) {
        displayLines.push('');
        continue;
      }
      const wrapped = wrapTextLines(ctx, trimmed, w - 68, 7 - displayLines.length);
      for (const line of wrapped) {
        if (displayLines.length < 7) displayLines.push(line);
      }
    }

    ctx.fillStyle = '#1e293b';
    displayLines.forEach((line, idx) => {
      ctx.fillText(line, 50, 72 + idx * 28);
    });

    // Bottom auto-save footer bar
    ctx.fillStyle = 'rgba(146, 64, 14, 0.1)';
    ctx.fillRect(0, h - 30, w, 30);
    ctx.fillStyle = '#92400e';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.fillText(statusLabel.toUpperCase().slice(0, 34), 16, h - 10);

    this.texture.needsUpdate = true;
  }

  public dispose() {
    this.texture.dispose();
  }
}

function drawWoodPlanks(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseHex: string,
  grainHex: string,
  seamHex: string,
  plankRows = 12
) {
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  const rowH = h / plankRows;
  for (let r = 0; r < plankRows; r++) {
    const y = r * rowH;
    const toneDelta = ((r * 37) % 5) - 2;
    ctx.fillStyle =
      toneDelta > 0
        ? `rgba(255, 245, 230, ${0.025 * toneDelta})`
        : `rgba(10, 6, 4, ${0.03 * Math.abs(toneDelta)})`;
    ctx.fillRect(0, y, w, rowH);

    // Subtle wood grain streaks
    ctx.strokeStyle = grainHex;
    ctx.lineWidth = 1.2;
    ctx.globalAlpha = 0.22;
    for (let g = 0; g < 6; g++) {
      const gy = y + ((g + 0.5) / 6) * rowH;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(
        w * 0.33,
        gy + Math.sin(r + g) * 4,
        w * 0.66,
        gy - Math.cos(r + g) * 4,
        w,
        gy
      );
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Horizontal bevel seam
    ctx.fillStyle = seamHex;
    ctx.fillRect(0, y, w, 2);

    // Staggered vertical plank joints
    const offset = (r % 3) * (w / 3) + (r % 2) * 85;
    for (let j = 0; j < 3; j++) {
      const x = (offset + j * (w / 2)) % w;
      ctx.fillRect(x, y, 2, rowH);
    }
  }
}

function drawTileGrid(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  tileA: string,
  tileB: string,
  grout: string,
  cols: number,
  rows: number,
  checker = false
) {
  ctx.fillStyle = grout;
  ctx.fillRect(0, 0, w, h);

  const cw = w / cols;
  const ch = h / rows;
  const pad = Math.max(2, Math.round(cw * 0.03));

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const useB = checker ? (r + c) % 2 === 1 : ((r * 7 + c * 13) % 4 === 0);
      ctx.fillStyle = useB ? tileB : tileA;
      ctx.fillRect(c * cw + pad, r * ch + pad, cw - pad * 2, ch - pad * 2);

      // Subtle glossy highlight strip
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(c * cw + pad, r * ch + pad, cw - pad * 2, Math.max(2, ch * 0.14));
    }
  }
}

/**
 * Generates realistic architectural floor textures per room theme
 * (hardwood oak planks, limestone pool tiles, parquet, kitchen ceramic tiles, etc.).
 */
export function createRoomFloorTexture(
  themeId: WallpaperThemeId,
  deskColor: string,
  gridColor: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  const w = 1024;
  const h = 1024;

  switch (themeId) {
    case 'desktop_hood': {
      drawWoodPlanks(ctx, w, h, '#3a2b24', '#221712', 'rgba(15,10,8,0.48)', 14);
      // Soft ambient woven rug border tint toward center
      const g = ctx.createRadialGradient(w / 2, h / 2, 80, w / 2, h / 2, 520);
      g.addColorStop(0, 'rgba(255,244,235,0.04)');
      g.addColorStop(1, 'rgba(10,12,20,0.22)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case 'swimming_pool': {
      drawTileGrid(ctx, w, h, '#194964', '#1d5675', '#0d2c3f', 10, 10, false);
      // Subtle resort travertine outer apron
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.16)';
      ctx.lineWidth = 20;
      ctx.strokeRect(20, 20, w - 40, h - 40);
      break;
    }
    case 'office_room': {
      drawTileGrid(ctx, w, h, '#1e2636', '#232c3e', '#111622', 8, 8, true);
      break;
    }
    case 'cooking_room': {
      drawTileGrid(ctx, w, h, '#3a2820', '#483227', '#20140f', 10, 10, true);
      break;
    }
    case 'cosplay_atelier': {
      drawWoodPlanks(ctx, w, h, '#4d3a3a', '#352424', 'rgba(26,16,18,0.42)', 16);
      break;
    }
    case 'gaming_loft': {
      drawWoodPlanks(ctx, w, h, '#131b2b', '#0a0f1c', 'rgba(56,189,248,0.16)', 12);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.18)';
      ctx.lineWidth = 4;
      ctx.strokeRect(24, 24, w - 48, h - 48);
      break;
    }
    case 'sakura_balcony': {
      drawWoodPlanks(ctx, w, h, '#442b29', '#2b1918', 'rgba(18,10,12,0.55)', 18);
      break;
    }
    case 'study_library': {
      drawWoodPlanks(ctx, w, h, '#312117', '#1c120c', 'rgba(12,8,5,0.55)', 14);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.14)';
      ctx.lineWidth = 6;
      ctx.strokeRect(36, 36, w - 72, h - 72);
      break;
    }
    case 'stage_concert': {
      drawWoodPlanks(ctx, w, h, '#161326', '#0c0a17', 'rgba(192,132,252,0.16)', 12);
      break;
    }
    default: {
      return createDesktopSurfaceTexture(deskColor, gridColor, maxAnisotropy);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates architectural room wall textures (plaster + wainscoting, subway tile,
 * acoustic foam, shikkui cedar, mahogany library paneling, etc.).
 */
export function createRoomWallTexture(
  themeId: WallpaperThemeId,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const w = 1024;
  const h = 512;

  const drawWainscot = (upperColor: string, lowerColor: string, trimColor: string) => {
    const splitY = Math.round(h * 0.72);
    const upperGrad = ctx.createLinearGradient(0, 0, 0, splitY);
    upperGrad.addColorStop(0, upperColor);
    upperGrad.addColorStop(1, lowerColor);
    ctx.fillStyle = upperGrad;
    ctx.fillRect(0, 0, w, splitY);

    // Subtle matte wall plaster stipple
    ctx.fillStyle = 'rgba(255,255,255,0.02)';
    for (let i = 0; i < 600; i++) {
      const px = (i * 193) % w;
      const py = (i * 97) % splitY;
      ctx.fillRect(px, py, 3, 2);
    }

    // Lower wainscoting zone
    ctx.fillStyle = lowerColor;
    ctx.fillRect(0, splitY, w, h - splitY);

    // Molded chair rail
    ctx.fillStyle = trimColor;
    ctx.fillRect(0, splitY - 6, w, 12);

    // Recessed shaker panels
    const cols = 8;
    const colW = w / cols;
    for (let c = 0; c < cols; c++) {
      ctx.strokeStyle = 'rgba(0,0,0,0.28)';
      ctx.lineWidth = 4;
      ctx.strokeRect(c * colW + 14, splitY + 18, colW - 28, h - splitY - 34);
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 2;
      ctx.strokeRect(c * colW + 18, splitY + 22, colW - 36, h - splitY - 42);
    }
  };

  switch (themeId) {
    case 'desktop_hood':
      drawWainscot('#2c2840', '#201c2e', '#3b3454');
      break;
    case 'swimming_pool':
      drawTileGrid(ctx, w, h, '#1b4d68', '#1f5a79', '#0e3043', 24, 12, false);
      break;
    case 'office_room':
      drawWainscot('#222b3d', '#18202e', '#334155');
      // Subtle vertical walnut slat section
      ctx.fillStyle = 'rgba(71, 46, 30, 0.38)';
      for (let x = 40; x < 340; x += 22) {
        ctx.fillRect(x, 0, 12, Math.round(h * 0.72));
      }
      break;
    case 'cooking_room':
      drawWainscot('#3d2922', '#2b1b15', '#54382d');
      // Subway tile backsplash belt in middle-lower region
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, Math.round(h * 0.44), w, Math.round(h * 0.28));
      ctx.clip();
      drawTileGrid(ctx, w, h, '#e8dfd5', '#dfd3c5', '#8c7a6b', 22, 14, false);
      ctx.restore();
      break;
    case 'cosplay_atelier':
      drawWainscot('#3b2535', '#2a1826', '#54334b');
      // Delicate atelier vertical stripes
      ctx.fillStyle = 'rgba(251, 113, 133, 0.05)';
      for (let x = 0; x < w; x += 32) {
        ctx.fillRect(x, 0, 14, Math.round(h * 0.72));
      }
      break;
    case 'gaming_loft':
      drawWainscot('#111827', '#0b111e', '#1e293b');
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.14)';
      ctx.lineWidth = 2;
      for (let x = 24; x < w; x += 64) {
        ctx.strokeRect(x, 40, 48, 220);
      }
      break;
    case 'sakura_balcony':
      drawWainscot('#3c2432', '#2a1822', '#4c2c26');
      // Subtle shoji timber frame lines
      ctx.fillStyle = 'rgba(92, 56, 42, 0.28)';
      for (let x = 0; x < w; x += 128) {
        ctx.fillRect(x, 0, 8, Math.round(h * 0.72));
      }
      break;
    case 'study_library':
      drawWainscot('#2d2018', '#211610', '#4a3324');
      break;
    case 'stage_concert':
      drawWainscot('#161028', '#0e0a1a', '#2b1e4d');
      ctx.fillStyle = 'rgba(192, 132, 252, 0.06)';
      for (let x = 0; x < w; x += 48) {
        ctx.fillRect(x, 0, 20, h);
      }
      break;
    default:
      drawWainscot('#252a3a', '#1b1f2c', '#363d52');
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function drawWallWainscotSection(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  lowerColor: string,
  trimColor: string
) {
  const splitY = Math.round(h * 0.72);
  ctx.fillStyle = lowerColor;
  ctx.fillRect(0, splitY, w, h - splitY);

  ctx.fillStyle = trimColor;
  ctx.fillRect(0, splitY - 6, w, 12);

  const cols = 8;
  const colW = w / cols;
  for (let c = 0; c < cols; c++) {
    ctx.strokeStyle = 'rgba(0,0,0,0.32)';
    ctx.lineWidth = 4;
    ctx.strokeRect(c * colW + 14, splitY + 18, colW - 28, h - splitY - 34);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 2;
    ctx.strokeRect(c * colW + 18, splitY + 22, colW - 36, h - splitY - 42);
  }
}

/**
 * Generates custom selectable room wall textures and wallpapers (brick, sakura mural,
 * Parisian stripes, marble, acoustic hex, shoji lattice, subway tile, starry damask,
 * custom paint color, and optional user-uploaded image wallpaper).
 */
export function createCustomWallTexture(
  themeId: WallpaperThemeId,
  settings: RoomWallSettings,
  maxAnisotropy: number
): THREE.CanvasTexture {
  if (settings.finishId === 'room_default') {
    return createRoomWallTexture(themeId, maxAnisotropy);
  }

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const w = 1024;
  const h = 512;
  const splitY = Math.round(h * 0.72);

  switch (settings.finishId) {
    case 'exposed_brick': {
      ctx.fillStyle = '#362420';
      ctx.fillRect(0, 0, w, splitY);
      const brickH = 26;
      const brickW = 72;
      const shades = ['#6e3226', '#7d3a2c', '#5e2a20', '#874232', '#683024'];
      for (let row = 0; row * brickH < splitY; row++) {
        const y = row * brickH;
        const offset = (row % 2) * (brickW / 2);
        for (let x = -brickW; x < w + brickW; x += brickW) {
          const idx = Math.abs((row * 13 + Math.round(x / brickW) * 7) % shades.length);
          ctx.fillStyle = shades[idx];
          ctx.fillRect(x + offset + 3, y + 3, brickW - 6, brickH - 6);
          ctx.fillStyle = 'rgba(255,220,200,0.06)';
          ctx.fillRect(x + offset + 3, y + 3, brickW - 6, 4);
        }
      }
      drawWallWainscotSection(ctx, w, h, '#241816', '#3d2a25');
      break;
    }

    case 'sakura_wallpaper': {
      const grad = ctx.createLinearGradient(0, 0, 0, splitY);
      grad.addColorStop(0, '#3e2139');
      grad.addColorStop(1, '#582e4d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, splitY);

      // Painted diagonal sakura branches
      ctx.strokeStyle = '#4a262c';
      ctx.lineCap = 'round';
      for (let b = 0; b < 4; b++) {
        const bx = b * 270 + 30;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.quadraticCurveTo(bx + 70, 95, bx + 150, 175);
        ctx.stroke();

        // Blossom clusters along branch
        for (let p = 0; p < 16; p++) {
          const t = p / 15;
          const px = bx + t * 155 + Math.sin(p * 3.1) * 26;
          const py = t * 170 + Math.cos(p * 2.7) * 22;
          ctx.fillStyle = p % 3 === 0 ? '#fbcfe8' : p % 2 === 0 ? '#f9a8d4' : '#fda4af';
          ctx.beginPath();
          ctx.arc(px, py, 8 + (p % 4) * 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Drifting petals across wallpaper
      for (let i = 0; i < 42; i++) {
        const px = (i * 197 + 41) % w;
        const py = (i * 89 + 23) % (splitY - 12);
        ctx.fillStyle = 'rgba(253, 164, 175, 0.52)';
        ctx.beginPath();
        ctx.ellipse(px, py, 5, 2.8, (i * 0.7) % Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }

      drawWallWainscotSection(ctx, w, h, '#2c1727', '#5a344c');
      break;
    }

    case 'pastel_stripes': {
      const stripeW = 32;
      for (let x = 0; x < w; x += stripeW * 2) {
        ctx.fillStyle = '#4e3144';
        ctx.fillRect(x, 0, stripeW, splitY);
        ctx.fillStyle = '#3b2434';
        ctx.fillRect(x + stripeW, 0, stripeW, splitY);
        ctx.fillStyle = 'rgba(255,235,240,0.06)';
        ctx.fillRect(x + stripeW - 2, 0, 2, splitY);
      }
      drawWallWainscotSection(ctx, w, h, '#2d1b28', '#68445c');
      break;
    }

    case 'marble_wainscot': {
      const mGrad = ctx.createLinearGradient(0, 0, w, splitY);
      mGrad.addColorStop(0, '#ebe9e6');
      mGrad.addColorStop(0.5, '#f6f5f3');
      mGrad.addColorStop(1, '#dedbd6');
      ctx.fillStyle = mGrad;
      ctx.fillRect(0, 0, w, splitY);

      // Organic Carrara veins
      ctx.lineCap = 'round';
      for (let v = 0; v < 14; v++) {
        ctx.strokeStyle =
          v % 3 === 0 ? 'rgba(100, 116, 139, 0.24)' : 'rgba(148, 163, 184, 0.16)';
        ctx.lineWidth = v % 3 === 0 ? 3.2 : 1.5;
        ctx.beginPath();
        const startX = (v * 97) % w;
        ctx.moveTo(startX, 0);
        ctx.bezierCurveTo(
          startX + 90,
          splitY * 0.35,
          startX - 60,
          splitY * 0.68,
          (startX + 140) % w,
          splitY
        );
        ctx.stroke();
      }
      drawWallWainscotSection(ctx, w, h, '#334155', '#64748b');
      break;
    }

    case 'acoustic_hex': {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, h);
      const r = 28;
      const dx = r * 1.68;
      const dy = r * 1.48;
      for (let row = 0; row * dy < splitY + r; row++) {
        for (let col = 0; col * dx < w + r; col++) {
          const cx = col * dx + (row % 2) * (dx / 2);
          const cy = row * dy;
          const accent = (row * 5 + col * 3) % 7 === 0;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const ang = (Math.PI / 3) * k + Math.PI / 6;
            const hx = cx + (r - 3) * Math.cos(ang);
            const hy = cy + (r - 3) * Math.sin(ang);
            if (k === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.fillStyle = accent ? '#16324f' : '#182234';
          ctx.fill();
          ctx.strokeStyle = accent ? 'rgba(34,211,238,0.42)' : 'rgba(148,163,184,0.14)';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }
      drawWallWainscotSection(ctx, w, h, '#090e1a', '#1e293b');
      break;
    }

    case 'shoji_cedar': {
      const washi = ctx.createLinearGradient(0, 0, 0, splitY);
      washi.addColorStop(0, '#f4e8d1');
      washi.addColorStop(1, '#e6d6b8');
      ctx.fillStyle = washi;
      ctx.fillRect(0, 0, w, splitY);

      // Mulberry paper fibers
      ctx.fillStyle = 'rgba(120, 82, 52, 0.06)';
      for (let i = 0; i < 220; i++) {
        ctx.fillRect((i * 139) % w, (i * 71) % splitY, 16, 1.5);
      }

      // Hinoki lattice kumiko grid
      ctx.fillStyle = '#5c3a28';
      for (let x = 0; x <= w; x += 64) {
        ctx.fillRect(x - 3, 0, 6, splitY);
      }
      for (let y = 0; y <= splitY; y += 54) {
        ctx.fillRect(0, y - 3, w, 6);
      }
      drawWallWainscotSection(ctx, w, h, '#462c20', '#694331');
      break;
    }

    case 'subway_tile': {
      ctx.fillStyle = '#8b7b6e';
      ctx.fillRect(0, 0, w, splitY);
      const tileH = 26;
      const tileW = 64;
      for (let row = 0; row * tileH < splitY; row++) {
        const y = row * tileH;
        const offset = (row % 2) * (tileW / 2);
        for (let x = -tileW; x < w + tileW; x += tileW) {
          ctx.fillStyle = (row + Math.round(x / tileW)) % 3 === 0 ? '#eee6dc' : '#e5dbd0';
          ctx.fillRect(x + offset + 2, y + 2, tileW - 4, tileH - 4);
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          ctx.fillRect(x + offset + 2, y + 2, tileW - 4, 4);
        }
      }
      drawWallWainscotSection(ctx, w, h, '#38251d', '#5c3d30');
      break;
    }

    case 'starry_damask': {
      const nGrad = ctx.createLinearGradient(0, 0, 0, splitY);
      nGrad.addColorStop(0, '#0a0f24');
      nGrad.addColorStop(1, '#1a1538');
      ctx.fillStyle = nGrad;
      ctx.fillRect(0, 0, w, splitY);

      // Subtle damask lattice diamonds
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.1)';
      ctx.lineWidth = 1.5;
      for (let x = 0; x < w; x += 64) {
        for (let y = 0; y < splitY; y += 64) {
          ctx.beginPath();
          ctx.moveTo(x + 32, y + 4);
          ctx.lineTo(x + 60, y + 32);
          ctx.lineTo(x + 32, y + 60);
          ctx.lineTo(x + 4, y + 32);
          ctx.closePath();
          ctx.stroke();
        }
      }

      // Gold stars & sparkles
      for (let s = 0; s < 65; s++) {
        const sx = (s * 173 + 29) % w;
        const sy = (s * 67 + 19) % (splitY - 12);
        ctx.fillStyle = s % 4 === 0 ? '#fde68a' : '#e0f2fe';
        ctx.beginPath();
        ctx.arc(sx, sy, s % 5 === 0 ? 3.2 : 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      drawWallWainscotSection(ctx, w, h, '#101224', '#312b54');
      break;
    }

    case 'patterned_tile': {
      const pattern: RoomTilePatternId = settings.tilePattern ?? 'herringbone';
      const colorA = settings.tileColorA || '#e7ded3';
      const colorB = settings.tileColorB || '#5f8575';
      const grout = settings.tileGroutColor || '#4c433e';

      drawCustomPatternedTiles(ctx, w, splitY, pattern, colorA, colorB, grout);

      const groutCol = new THREE.Color(grout);
      const dadoLower = groutCol.clone().multiplyScalar(0.86);
      const dadoTrim = new THREE.Color(colorB).lerp(groutCol, 0.35);
      drawWallWainscotSection(
        ctx,
        w,
        h,
        `#${dadoLower.getHexString()}`,
        `#${dadoTrim.getHexString()}`
      );
      break;
    }

    case 'custom_paint':
    default: {
      const base = new THREE.Color(settings.customColor || '#3a2f52');
      const upper = base.clone();
      const lower = base.clone().multiplyScalar(0.72);
      const trim = base.clone().lerp(new THREE.Color('#ffffff'), 0.22);

      const pGrad = ctx.createLinearGradient(0, 0, 0, splitY);
      pGrad.addColorStop(0, `#${upper.getHexString()}`);
      pGrad.addColorStop(1, `#${lower.getHexString()}`);
      ctx.fillStyle = pGrad;
      ctx.fillRect(0, 0, w, splitY);

      drawWallWainscotSection(ctx, w, h, `#${lower.getHexString()}`, `#${trim.getHexString()}`);
      break;
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;

  if (settings.finishId === 'custom_paint' && settings.customWallpaperDataUrl) {
    const img = new Image();
    img.onload = () => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, splitY - 6);
      ctx.clip();
      const scale = Math.max(w / Math.max(img.width, 1), splitY / Math.max(img.height, 1));
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, (w - dw) / 2, (splitY - dh) / 2, dw, dh);
      ctx.restore();
      tex.needsUpdate = true;
    };
    img.src = settings.customWallpaperDataUrl;
  }

  return tex;
}

function drawCustomPatternedTiles(
  ctx: CanvasRenderingContext2D,
  w: number,
  splitY: number,
  pattern: RoomTilePatternId,
  colorA: string,
  colorB: string,
  grout: string
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, splitY);
  ctx.clip();

  ctx.fillStyle = grout;
  ctx.fillRect(0, 0, w, splitY);

  if (pattern === 'subway') {
    const tileH = 30;
    const tileW = 72;
    for (let row = 0; row * tileH < splitY; row++) {
      const y = row * tileH;
      const offset = (row % 2) * (tileW / 2);
      for (let x = -tileW; x < w + tileW; x += tileW) {
        const colIdx = Math.round(x / tileW);
        const isAccent = (row + Math.abs(colIdx)) % 4 === 1;
        ctx.fillStyle = isAccent ? colorB : colorA;
        ctx.fillRect(x + offset + 2.5, y + 2.5, tileW - 5, tileH - 5);
        ctx.fillStyle = 'rgba(255,255,255,0.24)';
        ctx.fillRect(x + offset + 2.5, y + 2.5, tileW - 5, 4);
      }
    }
  } else if (pattern === 'checker') {
    const size = 46;
    for (let r = 0; r * size < splitY; r++) {
      for (let c = 0; c * size < w; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? colorA : colorB;
        ctx.fillRect(c * size + 2, r * size + 2, size - 4, size - 4);
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.fillRect(c * size + 2, r * size + 2, size - 4, 5);
      }
    }
  } else if (pattern === 'herringbone') {
    // Stepped 45-degree rotated herringbone tile field
    ctx.save();
    ctx.translate(w / 2, splitY / 2);
    ctx.rotate(Math.PI / 4);
    const unit = 30;
    const pad = 2.5;
    for (let gy = -24; gy <= 24; gy++) {
      for (let gx = -24; gx <= 24; gx++) {
        const px = gx * unit;
        const py = gy * unit;
        if ((gx + gy) % 2 === 0) {
          ctx.fillStyle = (gx * 3 + gy) % 4 === 0 ? colorB : colorA;
          ctx.fillRect(px + pad, py + pad, unit * 2 - pad * 2, unit - pad * 2);
          ctx.fillStyle = 'rgba(255,255,255,0.2)';
          ctx.fillRect(px + pad, py + pad, unit * 2 - pad * 2, 3);
        } else {
          ctx.fillStyle = (gx + gy * 2) % 3 === 0 ? colorA : colorB;
          ctx.fillRect(px + pad, py + pad, unit - pad * 2, unit * 2 - pad * 2);
          ctx.fillStyle = 'rgba(255,255,255,0.2)';
          ctx.fillRect(px + pad, py + pad, unit - pad * 2, 3);
        }
      }
    }
    ctx.restore();
  } else if (pattern === 'mosaic_hex') {
    const r = 24;
    const dx = r * 1.66;
    const dy = r * 1.44;
    for (let row = 0; row * dy < splitY + r; row++) {
      for (let col = 0; col * dx < w + r; col++) {
        const cx = col * dx + (row % 2) * (dx / 2);
        const cy = row * dy;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = (Math.PI / 3) * k + Math.PI / 6;
          const hx = cx + (r - 2.5) * Math.cos(ang);
          const hy = cy + (r - 2.5) * Math.sin(ang);
          if (k === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.fillStyle = (row * 3 + col) % 3 === 0 ? colorB : colorA;
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(cx - r * 0.45, cy - r * 0.55, r * 0.9, 3);
      }
    }
  } else if (pattern === 'diamond') {
    const dw = 56;
    const dh = 46;
    for (let r = -1; r * dh < splitY + dh; r++) {
      for (let c = -1; c * dw < w + dw; c++) {
        const cx = c * dw + (r % 2 === 0 ? 0 : dw / 2);
        const cy = r * dh;
        ctx.beginPath();
        ctx.moveTo(cx, cy - dh + 3);
        ctx.lineTo(cx + dw / 2 - 3, cy);
        ctx.lineTo(cx, cy + dh - 3);
        ctx.lineTo(cx - dw / 2 + 3, cy);
        ctx.closePath();
        ctx.fillStyle = (r + c) % 2 === 0 ? colorA : colorB;
        ctx.fill();
        ctx.strokeStyle = grout;
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
  } else {
    // Terrazzo grid with speckled mineral stone chips
    const size = 64;
    for (let r = 0; r * size < splitY; r++) {
      for (let c = 0; c * size < w; c++) {
        const tx = c * size + 2;
        const ty = r * size + 2;
        const tw = size - 4;
        ctx.fillStyle = colorA;
        ctx.fillRect(tx, ty, tw, tw);
        for (let k = 0; k < 9; k++) {
          const sx = tx + 7 + ((r * 29 + c * 17 + k * 23) % (tw - 14));
          const sy = ty + 7 + ((r * 13 + c * 31 + k * 19) % (tw - 14));
          ctx.fillStyle = k % 3 === 0 ? colorB : k % 2 === 0 ? grout : 'rgba(255,255,255,0.55)';
          ctx.beginPath();
          ctx.arc(sx, sy, 2.2 + (k % 3) * 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  ctx.restore();
}

export type WallArtVariant =
  | 'shizuku'
  | 'black_lobelia'
  | 'vlog_poster'
  | 'arcade_retro'
  | 'botanical'
  | 'whiteboard'
  | 'moodboard'
  | 'idol_stage';

/**
 * Generates crisp framed wall art, whiteboard notes, or studio moodboards
 * to mount onto the enclosed room walls.
 */
export function createWallArtTexture(
  variant: WallArtVariant,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = variant === 'whiteboard' || variant === 'moodboard' ? 512 : 256;
  canvas.height = variant === 'whiteboard' || variant === 'moodboard' ? 256 : 384;
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;

  if (variant === 'whiteboard') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 0, w, 34);
    ctx.fillStyle = '#1e293b';
    ctx.font = '700 16px "Outfit", sans-serif';
    ctx.fillText('MARIN WORKSPACE SPRINT BOARD', 18, 23);

    // Column lines & sticky notes
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    for (const x of [170, 340]) {
      ctx.beginPath();
      ctx.moveTo(x, 42);
      ctx.lineTo(x, h - 14);
      ctx.stroke();
    }
    const notes = [
      { x: 18, y: 54, c: '#fef08a', t: 'Daily Vlog' },
      { x: 90, y: 120, c: '#fda4af', t: 'Cosplay Fit' },
      { x: 186, y: 60, c: '#bae6fd', t: 'Gmail Inbox' },
      { x: 356, y: 62, c: '#bbf7d0', t: 'Done ✓' },
      { x: 356, y: 142, c: '#ddd6fe', t: 'Stream 9PM' },
    ];
    for (const n of notes) {
      ctx.fillStyle = n.c;
      ctx.fillRect(n.x, n.y, 128, 60);
      ctx.fillStyle = '#0f172a';
      ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(n.t, n.x + 10, n.y + 34);
    }
  } else if (variant === 'moodboard') {
    ctx.fillStyle = '#c49a6c';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#785535';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w - 10, h - 10);

    const swatches = ['#f43f5e', '#c084fc', '#38bdf8', '#fbbf24', '#18181b', '#fda4af'];
    swatches.forEach((c, idx) => {
      const sx = 32 + (idx % 3) * 155;
      const sy = 28 + Math.floor(idx / 3) * 108;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx - 6, sy - 6, 128, 92);
      ctx.fillStyle = c;
      ctx.fillRect(sx, sy, 116, 72);
      ctx.fillStyle = '#be123c';
      ctx.beginPath();
      ctx.arc(sx + 58, sy + 2, 5, 0, Math.PI * 2);
      ctx.fill();
    });
  } else {
    const palettes: Record<string, [string, string, string, string]> = {
      shizuku: ['#181024', '#9333ea', '#f43f5e', 'SHIZUKU-TAN'],
      black_lobelia: ['#0f172a', '#2563eb', '#fbbf24', 'BLACK LOBELIA'],
      vlog_poster: ['#230b18', '#f43f5e', '#fda4af', 'MARIN CHANNEL'],
      arcade_retro: ['#090d1e', '#22d3ee', '#f472b6', 'PIXEL QUEST'],
      botanical: ['#f5f0e6', '#15803d', '#86efac', 'BOTANICA'],
      idol_stage: ['#160926', '#c084fc', '#f43f5e', 'LIVE ON STAGE'],
    };
    const [bg, accent, accent2, title] = palettes[variant] ?? palettes.shizuku;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, bg);
    g.addColorStop(1, accent);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Stylized geometric/silhouette art
    ctx.fillStyle = accent2;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.42, 68, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = variant === 'botanical' ? '#14532d' : '#ffffff';
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.42, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = variant === 'botanical' ? '#14532d' : '#ffffff';
    ctx.font = '700 22px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, w / 2, h - 42);
    ctx.textAlign = 'left';
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates high-detail 512x640 gallery posters & framed fine-art illustrations
 * (plus custom user-uploaded photography/artwork cover-cropped onto canvas).
 */
export function createCustomGalleryArtTexture(
  artworkId: WallArtworkPresetId,
  customImageDataUrl: string | null | undefined,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;

  switch (artworkId) {
    case 'shizuku_edition': {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#140b24');
      grad.addColorStop(0.55, '#581c87');
      grad.addColorStop(1, '#be185d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Ornate gothic rose halo behind silhouette
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.42, 138, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(244, 114, 182, 0.42)';
      ctx.lineWidth = 2;
      for (let r = 0; r < 12; r++) {
        const ang = (r / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + Math.cos(ang) * 90, h * 0.42 + Math.sin(ang) * 90);
        ctx.lineTo(w * 0.5 + Math.cos(ang) * 145, h * 0.42 + Math.sin(ang) * 145);
        ctx.stroke();
      }

      // Stylized gothic idol silhouette + crimson ribbon accent
      ctx.fillStyle = '#0d0618';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.36, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(w * 0.34, h * 0.72);
      ctx.quadraticCurveTo(w * 0.5, h * 0.44, w * 0.66, h * 0.72);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.48);
      ctx.lineTo(w * 0.42, h * 0.56);
      ctx.lineTo(w * 0.58, h * 0.56);
      ctx.closePath();
      ctx.fill();

      // Floating sakura & star motes
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(253, 164, 175, 0.78)' : 'rgba(253, 224, 71, 0.75)';
        ctx.beginPath();
        ctx.arc((i * 113 + 39) % w, (i * 89 + 27) % (h - 140), i % 3 === 0 ? 4.5 : 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.font = '700 32px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SHIZUKU-TAN', w / 2, h - 92);
      ctx.fillStyle = '#fda4af';
      ctx.font = '600 15px "JetBrains Mono", monospace';
      ctx.fillText('SPECIAL EDITION ARCHIVE', w / 2, h - 56);
      ctx.textAlign = 'left';
      break;
    }

    case 'tokyo_sunset': {
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.72);
      sky.addColorStop(0, '#1e1b4b');
      sky.addColorStop(0.5, '#be185d');
      sky.addColorStop(1, '#f97316');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Striped retro sunset sun
      const sunY = h * 0.44;
      const sunR = 112;
      ctx.save();
      ctx.beginPath();
      ctx.arc(w / 2, sunY, sunR, 0, Math.PI * 2);
      ctx.clip();
      const sunGrad = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
      sunGrad.addColorStop(0, '#fde047');
      sunGrad.addColorStop(1, '#f43f5e');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(w / 2 - sunR, sunY - sunR, sunR * 2, sunR * 2);
      ctx.fillStyle = '#be185d';
      for (let s = 0; s < 5; s++) {
        ctx.fillRect(w / 2 - sunR, sunY + 14 + s * 20, sunR * 2, 5 + s * 1.5);
      }
      ctx.restore();

      // Tokyo skyline silhouette
      const bldgs = [
        [24, 150, 52],
        [82, 210, 44],
        [134, 175, 58],
        [202, 260, 48],
        [262, 195, 62],
        [334, 240, 46],
        [390, 180, 54],
        [452, 145, 42],
      ];
      ctx.fillStyle = '#0c0a1d';
      ctx.fillRect(0, h * 0.68, w, h * 0.32);
      for (const [bx, bh, bw] of bldgs) {
        ctx.fillRect(bx, h * 0.68 - bh, bw, bh);
        ctx.fillStyle = 'rgba(253, 224, 71, 0.55)';
        for (let wy = h * 0.68 - bh + 16; wy < h * 0.66; wy += 18) {
          ctx.fillRect(bx + 8, wy, bw - 16, 4);
        }
        ctx.fillStyle = '#0c0a1d';
      }

      ctx.fillStyle = '#fef3c7';
      ctx.font = '700 30px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SHIBUYA TWILIGHT', w / 2, h - 78);
      ctx.fillStyle = '#fb7185';
      ctx.font = '500 15px "JetBrains Mono", monospace';
      ctx.fillText('TOKYO · 1988', w / 2, h - 46);
      ctx.textAlign = 'left';
      break;
    }

    case 'botanical_monstera': {
      ctx.fillStyle = '#f5efe4';
      ctx.fillRect(0, 0, w, h);

      // Subtle museum border line
      ctx.strokeStyle = '#c8bca6';
      ctx.lineWidth = 3;
      ctx.strokeRect(28, 28, w - 56, h - 56);

      // Arch background behind specimen
      ctx.fillStyle = '#e7decb';
      ctx.beginPath();
      ctx.arc(w / 2, 230, 145, Math.PI, 0);
      ctx.lineTo(w / 2 + 145, 445);
      ctx.lineTo(w / 2 - 145, 445);
      ctx.closePath();
      ctx.fill();

      // Stem + sculptural Monstera leaves
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(w / 2, 460);
      ctx.quadraticCurveTo(w / 2 - 12, 320, w / 2 + 6, 200);
      ctx.stroke();

      const drawLeaf = (cx: number, cy: number, rx: number, ry: number, rot: number, col: string) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#f5efe4';
        ctx.lineWidth = 3.5;
        for (let k = -2; k <= 2; k++) {
          ctx.beginPath();
          ctx.moveTo(0, k * 16);
          ctx.lineTo(rx * 0.88, k * 18 - 8);
          ctx.stroke();
        }
        ctx.restore();
      };

      drawLeaf(w * 0.42, 230, 74, 96, -0.35, '#15803d');
      drawLeaf(w * 0.62, 295, 64, 84, 0.42, '#166534');
      drawLeaf(w * 0.44, 360, 56, 72, -0.45, '#1e7b47');

      ctx.fillStyle = '#1e293b';
      ctx.font = '700 24px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('MONSTERA DELICIOSA', w / 2, h - 105);
      ctx.fillStyle = '#64748b';
      ctx.font = '500 14px "JetBrains Mono", monospace';
      ctx.fillText('HERBARIUM PLATE NO. 04', w / 2, h - 74);
      ctx.textAlign = 'left';
      break;
    }

    case 'minimal_bauhaus': {
      ctx.fillStyle = '#f2eadc';
      ctx.fillRect(0, 0, w, h);

      // Terracotta arch
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.arc(w * 0.42, 280, 128, Math.PI, 0);
      ctx.lineTo(w * 0.42 + 128, 520);
      ctx.lineTo(w * 0.42 - 128, 520);
      ctx.closePath();
      ctx.fill();

      // Sun disc
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.arc(w * 0.66, 200, 68, 0, Math.PI * 2);
      ctx.fill();

      // Deep charcoal geometric counterweight
      ctx.fillStyle = '#1f2937';
      ctx.beginPath();
      ctx.arc(w * 0.56, 420, 74, 0, Math.PI);
      ctx.fill();

      ctx.strokeStyle = '#1f2937';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(64, 520);
      ctx.lineTo(w - 64, 520);
      ctx.stroke();

      ctx.fillStyle = '#1f2937';
      ctx.font = '700 20px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FORM & EQUILIBRIUM', w / 2, h - 62);
      ctx.textAlign = 'left';
      break;
    }

    case 'sakura_ukiyoe': {
      const nGrad = ctx.createLinearGradient(0, 0, 0, h);
      nGrad.addColorStop(0, '#172038');
      nGrad.addColorStop(0.6, '#432844');
      nGrad.addColorStop(1, '#8c3b5c');
      ctx.fillStyle = nGrad;
      ctx.fillRect(0, 0, w, h);

      // Full pale gold moon
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(w * 0.68, 175, 62, 0, Math.PI * 2);
      ctx.fill();

      // Distant Mt. Fuji silhouette
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.moveTo(0, 525);
      ctx.lineTo(195, 345);
      ctx.lineTo(255, 345);
      ctx.lineTo(445, 525);
      ctx.closePath();
      ctx.fill();

      // Snow cap
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(195, 345);
      ctx.lineTo(255, 345);
      ctx.lineTo(290, 385);
      ctx.lineTo(245, 372);
      ctx.lineTo(222, 392);
      ctx.lineTo(198, 374);
      ctx.lineTo(162, 384);
      ctx.closePath();
      ctx.fill();

      // Sweeping sakura branch from top-left
      ctx.strokeStyle = '#2d181a';
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-10, 120);
      ctx.quadraticCurveTo(160, 165, 355, 255);
      ctx.stroke();

      for (let b = 0; b < 22; b++) {
        const t = b / 21;
        const bx = 18 + t * 345 + Math.sin(b * 2.4) * 24;
        const by = 115 + t * 145 + Math.cos(b * 3.1) * 22;
        ctx.fillStyle = b % 3 === 0 ? '#fce7f3' : b % 2 === 0 ? '#f9a8d4' : '#fda4af';
        ctx.beginPath();
        ctx.arc(bx, by, 12 + (b % 4) * 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Red artist hanko stamp
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(w - 92, h - 102, 42, 42);
      ctx.strokeStyle = '#fff1f2';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(w - 86, h - 96, 30, 30);

      ctx.fillStyle = '#fef3c7';
      ctx.font = '700 22px "Outfit", sans-serif';
      ctx.fillText('SPRING IN EDO', 44, h - 68);
      break;
    }

    case 'neon_arcade': {
      ctx.fillStyle = '#070b18';
      ctx.fillRect(0, 0, w, h);

      // Perspective synthwave grid
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.52)';
      ctx.lineWidth = 2;
      const horizonY = 390;
      for (let y = horizonY; y <= h; y += 26) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      for (let i = -6; i <= 6; i++) {
        ctx.beginPath();
        ctx.moveTo(w / 2 + i * 24, horizonY);
        ctx.lineTo(w / 2 + i * 95, h);
        ctx.stroke();
      }

      // Glowing neon diamond emblem
      ctx.strokeStyle = '#ec4899';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(w / 2, 110);
      ctx.lineTo(w / 2 + 118, 235);
      ctx.lineTo(w / 2, 360);
      ctx.lineTo(w / 2 - 118, 235);
      ctx.closePath();
      ctx.stroke();

      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 5;
      ctx.strokeRect(w / 2 - 64, 172, 128, 128);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 34px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CYBER AKIBA', w / 2, h - 102);
      ctx.fillStyle = '#22d3ee';
      ctx.font = '700 16px "JetBrains Mono", monospace';
      ctx.fillText('INSERT COIN · STAGE 09', w / 2, h - 66);
      ctx.textAlign = 'left';
      break;
    }

    case 'starry_constellation': {
      const grad = ctx.createRadialGradient(w / 2, h * 0.44, 24, w / 2, h * 0.44, 340);
      grad.addColorStop(0, '#1e1b4b');
      grad.addColorStop(1, '#090d1f');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Gold astrolabe rings
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
      ctx.lineWidth = 2.5;
      for (const r of [84, 138, 184]) {
        ctx.beginPath();
        ctx.arc(w / 2, h * 0.43, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Constellation star points + lines
      const stars: Array<[number, number]> = [
        [152, 210],
        [214, 178],
        [256, 250],
        [324, 222],
        [358, 304],
        [256, 336],
        [182, 310],
      ];
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      stars.forEach(([sx, sy], idx) => {
        if (idx === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.closePath();
      ctx.stroke();

      stars.forEach(([sx, sy]) => {
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(sx, sy, 6, 0, Math.PI * 2);
        ctx.fill();
      });

      for (let i = 0; i < 48; i++) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
        ctx.beginPath();
        ctx.arc((i * 151 + 29) % w, (i * 97 + 19) % (h - 110), 1.7, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#fde68a';
      ctx.font = '700 24px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CELESTIAL ATLAS', w / 2, h - 76);
      ctx.font = '500 13px "JetBrains Mono", monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('NORTHERN HEMISPHERE', w / 2, h - 48);
      ctx.textAlign = 'left';
      break;
    }

    case 'marin_polaroid': {
      // Warm corkboard gallery with 4 angled Polaroids & washi tape
      ctx.fillStyle = '#c8a378';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(92, 58, 33, 0.08)';
      for (let i = 0; i < 400; i++) {
        ctx.fillRect((i * 137) % w, (i * 83) % h, 4, 4);
      }

      const cards = [
        { x: 145, y: 175, rot: -0.1, bg: '#f43f5e', label: 'Shibuya!' },
        { x: 355, y: 185, rot: 0.08, bg: '#38bdf8', label: 'Cosplay Fit' },
        { x: 155, y: 425, rot: 0.06, bg: '#a855f7', label: 'Live Stream' },
        { x: 360, y: 420, rot: -0.09, bg: '#f59e0b', label: 'Sakura Date' },
      ];
      for (const c of cards) {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(-78, -96, 162, 200);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-82, -100, 164, 200);
        ctx.fillStyle = c.bg;
        ctx.fillRect(-68, -86, 136, 138);
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.beginPath();
        ctx.arc(0, -18, 32, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1e293b';
        ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(c.label, 0, 78);

        // Pink washi tape strip
        ctx.fillStyle = 'rgba(244, 114, 182, 0.78)';
        ctx.fillRect(-26, -110, 52, 18);
        ctx.restore();
      }
      ctx.textAlign = 'left';
      break;
    }

    case 'custom_upload':
    default: {
      ctx.fillStyle = '#131724';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(244, 114, 182, 0.45)';
      ctx.lineWidth = 4;
      ctx.strokeRect(24, 24, w - 48, h - 48);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 22px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CUSTOM ARTWORK', w / 2, h / 2);
      ctx.textAlign = 'left';
      break;
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;

  if (artworkId === 'custom_upload' && customImageDataUrl) {
    const img = new Image();
    img.onload = () => {
      const scale = Math.max(w / Math.max(img.width, 1), h / Math.max(img.height, 1));
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      tex.needsUpdate = true;
    };
    img.src = customImageDataUrl;
  }

  return tex;
}

