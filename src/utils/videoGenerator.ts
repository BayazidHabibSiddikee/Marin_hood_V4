export interface GeneratedVideoResult {
  blob: Blob;
  url: string;
  durationSec: number;
}

/**
 * Renders a real, playable WebM video using an offscreen 2D Canvas + WebAudio soundtrack
 * captured via MediaRecorder so Marin produces genuine downloadable daily YouTube videos.
 */
export async function recordMarinDailyVlogVideo(params: {
  title: string;
  hook: string;
  scriptLines: string[];
  roomLabel: string;
  dateKey: string;
}): Promise<GeneratedVideoResult> {
  const width = 960;
  const height = 540;
  const durationSec = Math.max(7, Math.min(12, params.scriptLines.length * 2.5));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const canvasStream = canvas.captureStream(30);
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

  let audioCtx: AudioContext | null = null;
  let combinedStream = canvasStream;
  let stopAudioTimer: number | null = null;

  try {
    audioCtx = new AudioCtx();
    const dest = audioCtx.createMediaStreamDestination();
    const masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.14;
    masterGain.connect(dest);

    const notes = [392.0, 440.0, 493.88, 587.33, 659.25, 587.33, 493.88, 440.0];
    let step = 0;
    const playNote = () => {
      if (!audioCtx || audioCtx.state === 'closed') return;
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const env = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(notes[step % notes.length], now);
      env.gain.setValueAtTime(0.001, now);
      env.gain.exponentialRampToValueAtTime(0.5, now + 0.04);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(env);
      env.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.45);
      step += 1;
    };
    playNote();
    stopAudioTimer = window.setInterval(playNote, 480);

    combinedStream = new MediaStream([
      ...canvasStream.getVideoTracks(),
      ...dest.stream.getAudioTracks(),
    ]);
  } catch {
    combinedStream = canvasStream;
  }

  const mimeCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  const mimeType =
    mimeCandidates.find((m) =>
      typeof MediaRecorder !== 'undefined' ? MediaRecorder.isTypeSupported(m) : false
    ) || '';

  const recorder = mimeType
    ? new MediaRecorder(combinedStream, { mimeType, videoBitsPerSecond: 1_800_000 })
    : new MediaRecorder(combinedStream);

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const donePromise = new Promise<GeneratedVideoResult>((resolve, reject) => {
    recorder.onerror = () => reject(new Error('Video recorder failed during vlog capture.'));
    recorder.onstop = () => {
      if (stopAudioTimer !== null) window.clearInterval(stopAudioTimer);
      if (audioCtx && audioCtx.state !== 'closed') {
        void audioCtx.close().catch(() => {});
      }
      const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
      const url = URL.createObjectURL(blob);
      resolve({ blob, url, durationSec });
    };
  });

  recorder.start(200);
  const startTime = performance.now();
  const totalMs = durationSec * 1000;

  await new Promise<void>((resolveFrames) => {
    const drawFrame = () => {
      const elapsedMs = performance.now() - startTime;
      const t = Math.min(1, elapsedMs / totalMs);
      const sec = elapsedMs / 1000;

      // Dynamic Anime Vlog Background
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, '#130b1c');
      grad.addColorStop(0.55, '#1b1230');
      grad.addColorStop(1, '#2d1227');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Animated bokeh hearts & sparkles
      for (let i = 0; i < 16; i++) {
        const px = ((i * 97 + sec * 32) % (width + 80)) - 40;
        const py = 75 + ((i * 53) % 390) + Math.sin(sec * 2 + i) * 14;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(244, 63, 94, 0.22)' : 'rgba(56, 189, 248, 0.2)';
        ctx.beginPath();
        ctx.arc(px, py, 10 + (i % 4) * 5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Top YouTube Studio Header Strip
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(28, 24, 152, 34);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 15px "Outfit", sans-serif';
      ctx.fillText('MARIN DAILY VLOG', 42, 46);

      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.font = '500 14px "JetBrains Mono", monospace';
      ctx.fillText(`${params.dateKey} · ${params.roomLabel}`, 196, 46);

      // Stylized Marin Portrait Badge (Left)
      const cx = 175;
      const cy = 248 + Math.sin(sec * 3.4) * 8;
      ctx.fillStyle = 'rgba(244, 63, 94, 0.18)';
      ctx.beginPath();
      ctx.arc(cx, cy, 118, 0, Math.PI * 2);
      ctx.fill();

      // Hair silhouette
      ctx.fillStyle = '#f7d07a';
      ctx.beginPath();
      ctx.arc(cx, cy - 8, 86, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(cx - 78, cy + 44, 24, 48);
      ctx.fillRect(cx + 54, cy + 44, 24, 48);

      // Face
      ctx.fillStyle = '#fde2d4';
      ctx.beginPath();
      ctx.arc(cx, cy, 66, 0, Math.PI * 2);
      ctx.fill();

      // Eyes + Blush
      ctx.fillStyle = 'rgba(244, 63, 94, 0.42)';
      ctx.beginPath();
      ctx.arc(cx - 32, cy + 16, 12, 0, Math.PI * 2);
      ctx.arc(cx + 32, cy + 16, 12, 0, Math.PI * 2);
      ctx.fill();

      const blinking = Math.sin(sec * 2.5) > 0.94;
      ctx.fillStyle = '#c02669';
      if (blinking) {
        ctx.fillRect(cx - 36, cy - 6, 20, 4);
        ctx.fillRect(cx + 16, cy - 6, 20, 4);
      } else {
        ctx.beginPath();
        ctx.ellipse(cx - 26, cy - 6, 9, 13, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 26, cy - 6, 9, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx - 29, cy - 11, 3.5, 0, Math.PI * 2);
        ctx.arc(cx + 23, cy - 11, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Expressive mouth animated with talking cadence
      ctx.strokeStyle = '#9f3f4c';
      ctx.lineWidth = 4;
      ctx.beginPath();
      const openAmt = 4 + Math.abs(Math.sin(sec * 9)) * 7;
      ctx.ellipse(cx, cy + 28, 10, openAmt, 0, 0, Math.PI);
      ctx.stroke();

      // Right Column: Title, Hook, Waveform
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 30px "Outfit", sans-serif';
      const titleWords = params.title.split(' ');
      let tLine1 = '';
      let tLine2 = '';
      for (const w of titleWords) {
        if ((tLine1 + ' ' + w).length < 32 && !tLine2) {
          tLine1 = (tLine1 ? tLine1 + ' ' : '') + w;
        } else {
          tLine2 = (tLine2 ? tLine2 + ' ' : '') + w;
        }
      }
      ctx.fillText(tLine1, 330, 145);
      if (tLine2) ctx.fillText(tLine2.slice(0, 34), 330, 185);

      ctx.fillStyle = '#fda4af';
      ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(params.hook.slice(0, 56), 330, 232);

      // Live audio waveform bars
      for (let b = 0; b < 26; b++) {
        const bh = 12 + Math.abs(Math.sin(sec * 6.5 + b * 0.55)) * 46;
        ctx.fillStyle = b % 2 === 0 ? '#f43f5e' : '#38bdf8';
        ctx.fillRect(330 + b * 22, 325 - bh, 12, bh);
      }

      // Synchronized Subtitle Bar (Bottom)
      const lines =
        params.scriptLines.length > 0 ? params.scriptLines : [params.hook || params.title];
      const lineIdx = Math.min(lines.length - 1, Math.floor(t * lines.length));
      const activeCaption = lines[lineIdx] || '';

      ctx.fillStyle = 'rgba(10, 12, 20, 0.86)';
      ctx.fillRect(28, height - 118, width - 56, 86);
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(28, height - 118, width - 56, 86);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(activeCaption.slice(0, 74), 48, height - 76);
      if (activeCaption.length > 74) {
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '500 17px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(activeCaption.slice(74, 148), 48, height - 48);
      }

      // Progress Bar
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.fillRect(0, height - 6, width, 6);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(0, height - 6, width * t, 6);

      if (elapsedMs < totalMs) {
        requestAnimationFrame(drawFrame);
      } else {
        resolveFrames();
      }
    };
    requestAnimationFrame(drawFrame);
  });

  if (recorder.state !== 'inactive') {
    recorder.stop();
  }
  return donePromise;
}
