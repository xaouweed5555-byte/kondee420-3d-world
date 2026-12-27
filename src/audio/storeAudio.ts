class StoreAudioEngine {
  private ctx: AudioContext | null = null;
  private bgmTimer: ReturnType<typeof setInterval> | null = null;
  public bgmOn = false;
  public muted = false;
  private chordStep = 0;

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public toggleBgm(): boolean {
    this.bgmOn = !this.bgmOn;
    if (this.bgmOn) {
      this.ensure();
      this.playWarmChord();
      if (this.bgmTimer) clearInterval(this.bgmTimer);
      this.bgmTimer = setInterval(() => {
        if (this.bgmOn && !this.muted) this.playWarmChord();
      }, 3200);
    } else if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    return this.bgmOn;
  }

  private playWarmChord() {
    const ctx = this.ensure();
    if (!ctx) return;
    // Chill Lo-fi Jazz chords (Cmaj7 -> Am7 -> Dm7 -> G7)
    const chords = [
      [261.63, 329.63, 392.0, 493.88],
      [220.0, 261.63, 329.63, 392.0],
      [293.66, 349.23, 440.0, 523.25],
      [246.94, 293.66, 349.23, 392.0]
    ];
    const notes = chords[this.chordStep % chords.length];
    this.chordStep++;
    const now = ctx.currentTime;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 0.5, now + idx * 0.04);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 620;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + idx * 0.04);
      gain.gain.linearRampToValueAtTime(0.032, now + idx * 0.04 + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 3.0);

      osc.connect(lp).connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.04);
      osc.stop(now + 3.1);
    });
  }

  public playAddToCart() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 880].forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.07);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.16, now + i * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.22);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.24);
    });
  }

  public playCheckoutScan() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Authentic POS scanner beep + success chime
    const beep = ctx.createOscillator();
    beep.type = 'square';
    beep.frequency.setValueAtTime(2150, now);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.14, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    beep.connect(bg).connect(ctx.destination);
    beep.start(now);
    beep.stop(now + 0.1);

    [659.25, 987.77, 1318.5].forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + 0.12 + i * 0.06);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14, now + 0.12 + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.35 + i * 0.06);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + 0.12 + i * 0.06);
      osc.stop(now + 0.38 + i * 0.06);
    });
  }

  public playSitSofa() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.16);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playChatPop() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.07);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playWaterBubble() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const base = 240 + Math.random() * 190;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 2.1, now + 0.065);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playComboChime(combo = 1) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const base = 440 * Math.pow(1.12, Math.min(8, combo));
    [base, base * 1.25, base * 1.5].forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.045);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14, now + i * 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.24);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.26);
    });
  }
}

export const storeAudio = new StoreAudioEngine();
