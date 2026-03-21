"use client";

class SoundEngine {
  private ctx: AudioContext | null = null;
  private whirOsc: OscillatorNode | null = null;
  private whirGain: GainNode | null = null;

  private init() {
    if (!this.ctx && typeof window !== "undefined") {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        this.ctx = new AudioContextClass();
      }
    }
  }

  private resume() {
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  public playTick() {
    if (typeof window === "undefined") return;
    this.init();
    this.resume();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    // High frequency pop synth
    osc.type = "sine";
    osc.frequency.setValueAtTime(1000, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(100, this.ctx.currentTime + 0.05);

    gain.gain.setValueAtTime(0.05, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.05);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.05);
  }

  public startWhir() {
    if (typeof window === "undefined") return;
    this.init();
    this.resume();
    if (!this.ctx) return;
    if (this.whirOsc) return;

    this.whirOsc = this.ctx.createOscillator();
    this.whirGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    // Low-frequency mechanized sawtooth
    this.whirOsc.type = "sawtooth";
    this.whirOsc.frequency.value = 45; // Dark, droning frequency

    filter.type = "lowpass";
    filter.frequency.value = 350; // Filter out harsh high-end

    this.whirGain.gain.setValueAtTime(0, this.ctx.currentTime);
    this.whirGain.gain.linearRampToValueAtTime(0.02, this.ctx.currentTime + 1);

    this.whirOsc.connect(filter);
    filter.connect(this.whirGain);
    this.whirGain.connect(this.ctx.destination);

    this.whirOsc.start();
  }

  public stopWhir() {
    if (this.whirGain && this.ctx) {
      this.whirGain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.5);
      const oscToStop = this.whirOsc;
      const gainToStop = this.whirGain;
      
      this.whirOsc = null;
      this.whirGain = null;

      setTimeout(() => {
        oscToStop?.stop();
        oscToStop?.disconnect();
        gainToStop?.disconnect();
      }, 500);
    }
  }

  public playChime() {
    if (typeof window === "undefined") return;
    this.init();
    this.resume();
    if (!this.ctx) return;

    // Major 7th chord representation (futuristic and resolving)
    const freqs = [523.25, 659.25, 783.99, 987.77]; // C5, E5, G5, B5
    
    freqs.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();

      osc.type = "sine";
      osc.frequency.value = freq;

      gain.gain.setValueAtTime(0, this.ctx!.currentTime);
      // Soft attack, lush delay-like release
      gain.gain.linearRampToValueAtTime(0.06, this.ctx!.currentTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx!.currentTime + 2.0);

      osc.connect(gain);
      gain.connect(this.ctx!.destination);

      // Stagger notes for an arpeggiated glassmorphic feel
      osc.start(this.ctx!.currentTime + i * 0.08);
      osc.stop(this.ctx!.currentTime + 2.5);
    });
  }
}

export const soundEngine = new SoundEngine();
