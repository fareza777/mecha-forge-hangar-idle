/**
 * Clean Mechanical SFX & Industrial Hangar Ambience Engine (Web Audio API).
 * Zero musical instruments — purely procedural mechanical/industrial sounds
 * (welding arcs, hydraulic clanks, pneumatic vents, blast doors, rocket thrusters).
 */
export class MechanicalAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambienceGain: GainNode | null = null;
  private ambienceStarted = false;

  private sfxVolume = 0.75;
  private ambienceVolume = 0.35;
  private muted = false;

  public configure(sfxVolume: number, ambienceVolume: number, muted: boolean): void {
    this.sfxVolume = Math.max(0, Math.min(1, sfxVolume));
    this.ambienceVolume = Math.max(0, Math.min(1, ambienceVolume));
    this.muted = muted;
    this.syncAmbienceGain();
  }

  public unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.buildNoiseBuffer();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (!this.ambienceStarted && this.ctx.state === 'running') {
        this.startHangarAmbience();
      }
    } catch {
      // Safe fallback on restricted audio contexts
    }
  }

  private buildNoiseBuffer(): void {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const len = sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  private startHangarAmbience(): void {
    if (!this.ctx || !this.noiseBuffer || this.ambienceStarted) return;
    this.ambienceStarted = true;

    // Gentle filtered industrial ventilation & distant hydraulic air hum (non-musical)
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 140;
    filter.Q.value = 1.4;

    const lowShelf = this.ctx.createBiquadFilter();
    lowShelf.type = 'lowpass';
    lowShelf.frequency.value = 260;

    const gain = this.ctx.createGain();
    gain.gain.value = this.muted ? 0 : this.ambienceVolume * 0.08;

    src.connect(filter);
    filter.connect(lowShelf);
    lowShelf.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();
    this.ambienceGain = gain;
  }

  private syncAmbienceGain(): void {
    if (!this.ambienceGain || !this.ctx) return;
    const target = this.muted ? 0 : this.ambienceVolume * 0.08;
    this.ambienceGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.06);
  }

  private canPlaySfx(): boolean {
    if (this.muted || this.sfxVolume <= 0.01) return false;
    if (!this.ctx) return false;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx.state === 'running';
  }

  /** Tactile welding arc spark + crisp mechanical rivet tap */
  public playWeldTap(comboMultiplier = 1): void {
    if (!this.canPlaySfx() || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const vol = this.sfxVolume;

    // 1. Short crisp arc crackle (high-passed white noise burst)
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 2400 + Math.min(2000, comboMultiplier * 320);
    hp.Q.value = 2.2;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.001, now);
    ng.gain.exponentialRampToValueAtTime(0.18 * vol, now + 0.006);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    noise.connect(hp);
    hp.connect(ng);
    ng.connect(this.ctx.destination);
    noise.start(now, Math.random() * 1.5, 0.07);

    // 2. Mechanical rivet impact thud
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    const baseHz = 165 + Math.min(140, (comboMultiplier - 1) * 32);
    osc.frequency.setValueAtTime(baseHz, now);
    osc.frequency.exponentialRampToValueAtTime(70, now + 0.055);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.16 * vol, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(og);
    og.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  /** Hydraulic clank on stage assembly completion or upgrade install */
  public playHydraulicClank(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const vol = this.sfxVolume;

    // Pneumatic hiss
    const hiss = this.ctx.createBufferSource();
    hiss.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1600, now);
    bp.frequency.exponentialRampToValueAtTime(600, now + 0.14);
    const hg = this.ctx.createGain();
    hg.gain.setValueAtTime(0.11 * vol, now);
    hg.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    hiss.connect(bp);
    bp.connect(hg);
    hg.connect(this.ctx.destination);
    hiss.start(now, Math.random(), 0.16);

    // Heavy bolt lock impact
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now + 0.03);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.16);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.24 * vol, now + 0.03);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(lp);
    lp.connect(og);
    og.connect(this.ctx.destination);
    osc.start(now + 0.03);
    osc.stop(now + 0.19);
  }

  /** Crisp UI switch click */
  public playUiClick(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.032);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.11 * this.sfxVolume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  /** Hotspot instant burst pneumatic spark discharge */
  public playHotspotBurst(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const vol = this.sfxVolume;

    // Crisp plasma discharge sweep
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.11);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.2 * vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);

    // Bright arc crackle
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.22 * vol, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    noise.connect(hp);
    hp.connect(ng);
    ng.connect(this.ctx.destination);
    noise.start(now, Math.random(), 0.15);
  }

  /** Hangar blast-door rumble + industrial klaxon pulse */
  public playBlastDoorsOpen(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const vol = this.sfxVolume;

    // Heavy metallic sliding grind
    const rumble = this.ctx.createBufferSource();
    rumble.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(110, now);
    lp.frequency.linearRampToValueAtTime(190, now + 0.55);
    lp.Q.value = 1.6;
    const rg = this.ctx.createGain();
    rg.gain.setValueAtTime(0.01, now);
    rg.gain.linearRampToValueAtTime(0.24 * vol, now + 0.12);
    rg.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    rumble.connect(lp);
    lp.connect(rg);
    rg.connect(this.ctx.destination);
    rumble.start(now, 0, 0.75);

    // Two clean industrial hangar clearance beeps
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.24;
      const beep = this.ctx.createOscillator();
      beep.type = 'square';
      beep.frequency.setValueAtTime(660, t);
      const bfilter = this.ctx.createBiquadFilter();
      bfilter.type = 'lowpass';
      bfilter.frequency.value = 1200;
      const bg = this.ctx.createGain();
      bg.gain.setValueAtTime(0.08 * vol, t);
      bg.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      beep.connect(bfilter);
      bfilter.connect(bg);
      bg.connect(this.ctx.destination);
      beep.start(t);
      beep.stop(t + 0.15);
    }
  }

  /** Roaring Mecha Thruster Ignition & Liftoff Boom */
  public playThrusterLaunch(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const vol = this.sfxVolume;

    // Rocket thrust noise swell
    const roar = this.ctx.createBufferSource();
    roar.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(220, now);
    lp.frequency.exponentialRampToValueAtTime(1400, now + 0.45);
    lp.frequency.exponentialRampToValueAtTime(320, now + 1.35);
    const rg = this.ctx.createGain();
    rg.gain.setValueAtTime(0.02, now);
    rg.gain.linearRampToValueAtTime(0.36 * vol, now + 0.28);
    rg.gain.exponentialRampToValueAtTime(0.001, now + 1.45);
    roar.connect(lp);
    lp.connect(rg);
    rg.connect(this.ctx.destination);
    roar.start(now, 0, 1.5);

    // Sub-bass ignition punch
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(95, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.7);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.32 * vol, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
    sub.connect(sg);
    sg.connect(this.ctx.destination);
    sub.start(now);
    sub.stop(now + 0.78);
  }

  /** Metallic alloy bolts clinking into payout vault */
  public playPayoutClink(): void {
    if (!this.canPlaySfx() || !this.ctx) return;
    const now = this.ctx.currentTime;
    const vol = this.sfxVolume;
    const freqs = [880, 1180, 1560];
    freqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const t = now + idx * 0.055;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.12 * vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }
}

export const audioEngine = new MechanicalAudioEngine();
