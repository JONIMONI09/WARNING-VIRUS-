class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.paused = false;
  }

  setPaused(paused) {
    this.paused = Boolean(paused);
    if (!this.ctx) return;
    if (this.paused && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    } else if (!this.paused && !this.muted && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _ensureContext() {
    if (this.muted || this.paused) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone(type, freqStart, freqEnd, duration, volume = 0.08) {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playAttack(tier = 1) {
    const pitch = 520 + tier * 90;
    this._tone('sawtooth', pitch, 140, 0.14, 0.05);
  }

  playUltra() {
    this._tone('sawtooth', 160, 740, 0.25, 0.09);
    setTimeout(() => this._tone('triangle', 680, 70, 0.52, 0.11), 90);
  }

  playJump(isDouble = false) {
    this._tone('sine', isDouble ? 360 : 210, isDouble ? 760 : 480, 0.16, 0.06);
  }

  playJumpPad() {
    this._tone('triangle', 220, 980, 0.34, 0.09);
  }

  playSlam() {
    this._tone('square', 140, 38, 0.28, 0.09);
  }

  playCrystal() {
    this._tone('sine', 660, 1180, 0.15, 0.06);
  }

  playHit() {
    this._tone('square', 180, 65, 0.09, 0.045);
  }

  playLevelUp() {
    this._tone('triangle', 440, 660, 0.15, 0.08);
    setTimeout(() => this._tone('triangle', 660, 880, 0.16, 0.08), 120);
    setTimeout(() => this._tone('sine', 880, 1320, 0.28, 0.09), 250);
  }

  playUpgrade() {
    this._tone('triangle', 520, 1040, 0.22, 0.08);
  }
}

export const sfx = new SoundEngine();
