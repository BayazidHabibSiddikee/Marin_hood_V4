// Procedural Web Audio API synthesizer & music beat analyzer — zero external audio dependencies

class ProceduralSoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  // Built-in lo-fi beat loop & analyser
  private synthTimer: number | null = null;
  private synthStep = 0;
  private synthEnergy = 0;
  private synthLastDecay = 0;

  // Local <audio> element analyser
  private mediaAnalyser: AnalyserNode | null = null;
  private mediaFreqData: Uint8Array<ArrayBuffer> | null = null;
  private connectedElements = new WeakSet<HTMLAudioElement>();

  private ensureContext(): AudioContext | null {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playTap(freq = 540) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.35, now + 0.08);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playHeadpat() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const now = ctx.currentTime + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    });
  }

  public playFileEdit() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [440, 587.33];
    notes.forEach((freq, idx) => {
      const now = ctx.currentTime + idx * 0.06;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    });
  }

  public playTvSwitch() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.06);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playCameraShutter() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [
      { t: 0, f1: 1150, f2: 320, dur: 0.038, g: 0.1 },
      { t: 0.048, f1: 860, f2: 240, dur: 0.042, g: 0.08 },
    ].forEach((click) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(click.f1, now + click.t);
      osc.frequency.exponentialRampToValueAtTime(click.f2, now + click.t + click.dur);
      gain.gain.setValueAtTime(click.g, now + click.t);
      gain.gain.exponentialRampToValueAtTime(0.001, now + click.t + click.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + click.t);
      osc.stop(now + click.t + click.dur + 0.01);
    });
  }

  public connectAudioElement(audioEl: HTMLAudioElement) {
    if (this.connectedElements.has(audioEl)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const src = ctx.createMediaElementSource(audioEl);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.72;
      src.connect(analyser);
      analyser.connect(ctx.destination);
      this.mediaAnalyser = analyser;
      this.mediaFreqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      this.connectedElements.add(audioEl);
    } catch {
      // ignore if already connected
    }
  }

  public readLocalAudioBeatEnergy(): number {
    if (!this.mediaAnalyser || !this.mediaFreqData) return 0.35;
    this.mediaAnalyser.getByteFrequencyData(this.mediaFreqData);
    // Average lower 14 bins (bass + low-mid punch)
    let sum = 0;
    const bins = Math.min(14, this.mediaFreqData.length);
    for (let i = 0; i < bins; i++) {
      sum += this.mediaFreqData[i];
    }
    return Math.min(1, sum / (bins * 210));
  }

  public startSynthBeat() {
    this.stopSynthBeat();
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.synthStep = 0;
    const chordRoots = [220, 261.63, 196, 174.61]; // Am - C - G - F

    const triggerStep = () => {
      const step = this.synthStep % 8;
      this.synthStep += 1;
      const now = ctx.currentTime;

      if (!this.muted) {
        // Kick on 0, 3, 4
        if (step === 0 || step === 3 || step === 4) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(125, now);
          osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
          g.gain.setValueAtTime(0.16, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.2);
          this.synthEnergy = 0.95;
        }

        // Snare/hat tick on 2, 6
        if (step === 2 || step === 6) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(420, now);
          osc.frequency.exponentialRampToValueAtTime(180, now + 0.08);
          g.gain.setValueAtTime(0.07, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.1);
          this.synthEnergy = Math.max(this.synthEnergy, 0.7);
        }

        // Warm lo-fi chord pluck on beat 0
        if (step === 0) {
          const bar = Math.floor(this.synthStep / 8) % chordRoots.length;
          const root = chordRoots[bar];
          [root, root * 1.2, root * 1.5].forEach((freq) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now);
            g.gain.setValueAtTime(0.035, now);
            g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
            osc.connect(g);
            g.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + 0.75);
          });
        }
      } else if (step === 0 || step === 4) {
        this.synthEnergy = 0.85;
      }
      this.synthLastDecay = performance.now();
    };

    triggerStep();
    this.synthTimer = window.setInterval(triggerStep, 260); // ~115 BPM eighth notes
  }

  public stopSynthBeat() {
    if (this.synthTimer !== null) {
      window.clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
    this.synthEnergy = 0;
  }

  public readSynthBeatEnergy(): number {
    const now = performance.now();
    const dt = (now - this.synthLastDecay) / 1000;
    this.synthLastDecay = now;
    this.synthEnergy = Math.max(0.25, this.synthEnergy - dt * 2.2);
    return this.synthEnergy;
  }
}

export const soundEngine = new ProceduralSoundEngine();
