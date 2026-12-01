// Procedural audio, so the game needs no audio files yet.
export class Sound {
  constructor() {
    this.ctx = null;
    // Set by main.js: called on every player footstep as (speedRatio, crouching) so the
    // creature can hear it. Fires even if audio hasn't started.
    this.onNoise = null;
  }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const c = (this.ctx = new AudioContext());
    const master = (this.master = c.createGain());
    master.gain.value = 0.8;
    master.connect(c.destination);

    // Low building drone
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 170;
    lp.connect(master);
    const g = c.createGain();
    g.gain.value = 0.05;
    g.connect(lp);
    [48, 48.7, 72].forEach((f) => {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.connect(g);
      o.start();
    });

    const len = Math.floor(c.sampleRate * 0.3);
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  pause() { if (this.ctx) this.ctx.suspend(); }
  resume() { if (this.ctx) this.ctx.resume(); }

  step(v, crouch) {
    if (this.onNoise) this.onNoise(v, crouch);
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = crouch ? 260 : 420;
    const g = c.createGain();
    g.gain.setValueAtTime((crouch ? 0.08 : 0.18) * (0.4 + v), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    s.connect(f).connect(g).connect(this.master);
    s.start(t);
    s.stop(t + 0.15);
  }

  /** Heavy footstep of the creature. `vol` is 0..1 and should fall off with distance. */
  thud(vol = 1) {
    if (!this.ctx || !this.noise) return;
    const c = this.ctx, t = c.currentTime;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 140;
    const g = c.createGain();
    g.gain.setValueAtTime(0.55 * vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    s.connect(f).connect(g).connect(this.master);
    s.start(t);
    s.stop(t + 0.25);
  }

  /** Low snarl, played when the creature spots you or catches you. */
  growl(vol = 1) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 320;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.28 * vol, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
    lp.connect(g).connect(this.master);
    [55, 58.5].forEach((f) => {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 1.4);
      o.connect(lp);
      o.start(t);
      o.stop(t + 1.55);
    });
  }


  /** Three hollow knocks on a nearby wooden door. */
  knock() {
    if (!this.ctx) return;
    const c = this.ctx, start = c.currentTime;
    [0, 0.28, 0.56].forEach((offset, i) => {
      const t = start + offset;
      const o = c.createOscillator();
      const lp = c.createBiquadFilter();
      const g = c.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(i === 1 ? 92 : 78, t);
      o.frequency.exponentialRampToValueAtTime(38, t + 0.12);
      lp.type = 'lowpass';
      lp.frequency.value = 240;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.22, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      o.connect(lp).connect(g).connect(this.master);
      o.start(t);
      o.stop(t + 0.17);
    });
  }

  /** An indistinct, almost-human voice from the other side of the door. */
  voice() {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    const lp = c.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(520, t);
    lp.frequency.linearRampToValueAtTime(760, t + 0.8);
    lp.frequency.linearRampToValueAtTime(430, t + 2.2);
    lp.Q.value = 1.1;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.055, t + 0.18);
    g.gain.setValueAtTime(0.045, t + 1.6);
    g.gain.exponentialRampToValueAtTime(0.001, t + 2.6);
    lp.connect(g).connect(this.master);
    [132, 137.5].forEach((freq, i) => {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(freq, t);
      o.frequency.linearRampToValueAtTime(freq * (i ? 1.12 : 0.92), t + 1.1);
      o.frequency.linearRampToValueAtTime(freq * 0.84, t + 2.4);
      o.connect(lp);
      o.start(t);
      o.stop(t + 2.65);
    });
  }

  blip(freq, dur = 0.2, type = 'sine', vol = 0.12, glideTo = freq) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur);
  }
}
