// ============================================================================
// Web Audio API 程序合成音频模块（零外部音频依赖，100% CC0 原创程序合成）
// ============================================================================

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private bgmTimer: number | null = null;
  private stepIndex = 0;
  private muted = false;
  private bgmActive = false;
  private userGestured = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined' || !this.userGestured) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.7;
      this.masterGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.16;
      this.bgmGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.6;
      this.sfxGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.userGestured = true;
    this.ensureContext();
    if (this.bgmActive && this.bgmTimer === null) {
      this.scheduleBgmLoop();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.7, this.ctx.currentTime, 0.02);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public startBgm(): void {
    this.bgmActive = true;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.scheduleBgmLoop();
  }

  public stopBgm(): void {
    this.bgmActive = false;
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private scheduleBgmLoop(): void {
    if (this.bgmTimer !== null) window.clearInterval(this.bgmTimer);
    // 轻快可爱的五声音阶循环旋律（Hz）
    const melody = [
      523.25, 659.25, 783.99, 659.25,
      880.00, 783.99, 659.25, 587.33,
      523.25, 587.33, 659.25, 783.99,
      659.25, 587.33, 523.25, 0,
    ];
    const bass = [
      261.63, 0, 196.00, 0,
      220.00, 0, 196.00, 0,
      174.61, 0, 196.00, 0,
      261.63, 0, 196.00, 0,
    ];

    const playStep = () => {
      if (!this.bgmActive || !this.ctx || !this.bgmGain || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const idx = this.stepIndex % melody.length;
      const note = melody[idx];
      const bassNote = bass[idx];

      if (note > 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(note, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.exponentialRampToValueAtTime(0.28, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
        osc.connect(g);
        g.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + 0.22);
      }

      if (bassNote > 0) {
        const oscB = this.ctx.createOscillator();
        const gB = this.ctx.createGain();
        oscB.type = 'sine';
        oscB.frequency.setValueAtTime(bassNote, now);
        gB.gain.setValueAtTime(0.001, now);
        gB.gain.exponentialRampToValueAtTime(0.22, now + 0.03);
        gB.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        oscB.connect(gB);
        gB.connect(this.bgmGain);
        oscB.start(now);
        oscB.stop(now + 0.29);
      }

      this.stepIndex++;
    };

    playStep();
    this.bgmTimer = window.setInterval(playStep, 230);
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume = 0.35,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, start);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), start + duration);
    }
    g.gain.setValueAtTime(0.001, start);
    g.gain.exponentialRampToValueAtTime(volume, start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(start);
    osc.stop(start + duration + 0.01);
  }

  public playClick(): void {
    this.playTone(620, 860, 0.07, 'sine', 0.28);
  }

  public playSwitch(): void {
    this.playTone(440, 680, 0.09, 'triangle', 0.3);
    this.playTone(680, 920, 0.09, 'sine', 0.25, 0.05);
  }

  public playEat(tier: 'normal' | 'gold' | 'rainbow', isDouble: boolean): void {
    const jitter = 0.94 + Math.random() * 0.12;
    if (tier === 'rainbow') {
      this.playTone(660 * jitter, 880 * jitter, 0.1, 'triangle', 0.36, 0);
      this.playTone(880 * jitter, 1174 * jitter, 0.12, 'sine', 0.36, 0.06);
      this.playTone(1318 * jitter, 1760 * jitter, 0.18, 'sine', 0.34, 0.12);
    } else if (tier === 'gold') {
      this.playTone(587 * jitter, 880 * jitter, 0.11, 'triangle', 0.34, 0);
      this.playTone(880 * jitter, 1174 * jitter, 0.14, 'sine', 0.32, 0.07);
    } else {
      this.playTone(460 * jitter, 690 * jitter, 0.1, 'sine', 0.3, 0);
    }

    if (isDouble) {
      this.playTone(1046.5, 1567.98, 0.15, 'triangle', 0.3, 0.09);
    }
  }

  public playCombo(comboCount: number): void {
    if (comboCount < 2) return;
    // 五声音阶步进升调连击音效（连击越高音高越明亮清脆）
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];
    const idx = Math.min(scale.length - 1, comboCount - 2);
    const freq = scale[idx];
    this.playTone(freq, freq * 1.03, 0.12, 'triangle', 0.28, 0.05);
    this.playTone(freq * 1.5, freq * 1.52, 0.14, 'sine', 0.22, 0.1);
  }

  public playTrophy(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.02, 0.22, 'triangle', 0.35, idx * 0.07);
    });
  }

  public playEmp(): void {
    this.playTone(980, 180, 0.32, 'sawtooth', 0.28, 0);
    this.playTone(420, 120, 0.28, 'square', 0.18, 0.08);
    this.playTone(740, 210, 0.24, 'sawtooth', 0.2, 0.18);
  }

  public playRecover(): void {
    this.playTone(523, 784, 0.12, 'sine', 0.26, 0);
    this.playTone(784, 1046, 0.16, 'triangle', 0.26, 0.08);
  }

  public playBomb(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    // 白噪声爆炸冲击 + 低频下潜
    const duration = 0.65;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.18));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(90, ctx.currentTime + duration);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.75, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    noise.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    noise.start();

    this.playTone(150, 36, 0.55, 'sawtooth', 0.45, 0);
  }

  public playGameOver(): void {
    const notes = [440, 392, 349.23, 261.63];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 0.96, 0.26, 'triangle', 0.3, idx * 0.15);
    });
  }

  public playSceneTransition(): void {
    this.playTone(320, 640, 0.45, 'sine', 0.18, 0);
  }
}

export const soundEngine = new SoundEngine();
