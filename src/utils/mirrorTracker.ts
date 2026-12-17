import type { MirrorPose } from '../types/desktop';

/**
 * Ultra-lightweight browser-only optical motion & centroid mirror tracker (64x48).
 * Zero external ML weights — runs on low storage and mirrors head lean, nod, and hand waves.
 */
export class WebcamMirrorTracker {
  private stream: MediaStream | null = null;
  private video: HTMLVideoElement | null = null;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private prevFrame: Uint8ClampedArray | null = null;
  private rafId = 0;
  private running = false;
  private smoothedPose: MirrorPose = {
    headYaw: 0,
    headPitch: 0,
    bodyLean: 0,
    handRaise: 0,
  };

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 64;
    this.canvas.height = 48;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true })!;
  }

  public async start(onPose: (pose: MirrorPose) => void): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Webcam access is not available in this browser.');
    }

    this.stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 160, height: 120, facingMode: 'user' },
      audio: false,
    });

    const video = document.createElement('video');
    video.srcObject = this.stream;
    video.muted = true;
    video.playsInline = true;
    await video.play();

    this.video = video;
    this.running = true;
    this.prevFrame = null;

    const loop = () => {
      if (!this.running || !this.video) return;
      this.ctx.drawImage(this.video, 0, 0, 64, 48);
      const data = this.ctx.getImageData(0, 0, 64, 48).data;

      if (this.prevFrame) {
        let sumX = 0;
        let sumY = 0;
        let motionWeight = 0;
        let topMotion = 0;

        for (let y = 0; y < 48; y++) {
          for (let x = 0; x < 64; x++) {
            const idx = (y * 64 + x) * 4;
            const diff =
              Math.abs(data[idx] - this.prevFrame[idx]) +
              Math.abs(data[idx + 1] - this.prevFrame[idx + 1]) +
              Math.abs(data[idx + 2] - this.prevFrame[idx + 2]);

            if (diff > 48) {
              const w = diff / 255;
              sumX += (63 - x) * w; // mirrored X
              sumY += y * w;
              motionWeight += w;
              if (y < 16) topMotion += w;
            }
          }
        }

        if (motionWeight > 12) {
          const cx = sumX / motionWeight / 64; // 0..1
          const cy = sumY / motionWeight / 48; // 0..1
          const targetYaw = (cx - 0.5) * 1.1;
          const targetPitch = (cy - 0.45) * 0.6;
          const targetLean = (cx - 0.5) * 0.35;
          const targetHand = Math.min(1, topMotion / Math.max(motionWeight, 1) * 2.2);

          this.smoothedPose.headYaw += (targetYaw - this.smoothedPose.headYaw) * 0.2;
          this.smoothedPose.headPitch += (targetPitch - this.smoothedPose.headPitch) * 0.2;
          this.smoothedPose.bodyLean += (targetLean - this.smoothedPose.bodyLean) * 0.2;
          this.smoothedPose.handRaise += (targetHand - this.smoothedPose.handRaise) * 0.25;
          onPose({ ...this.smoothedPose });
        } else {
          // Gently relax handRaise when still
          this.smoothedPose.handRaise *= 0.92;
          onPose({ ...this.smoothedPose });
        }
      }

      this.prevFrame = new Uint8ClampedArray(data);
      this.rafId = requestAnimationFrame(loop);
    };

    this.rafId = requestAnimationFrame(loop);
  }

  public stop() {
    this.running = false;
    cancelAnimationFrame(this.rafId);
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.video = null;
    this.prevFrame = null;
  }
}
