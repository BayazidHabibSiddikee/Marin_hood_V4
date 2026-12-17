import * as THREE from 'three';
import type { DesktopItemKind, MarinMood, TvState } from '../types/desktop';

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
