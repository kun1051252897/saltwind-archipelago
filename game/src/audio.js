// Synthesised sound: a gentle harbour-music loop, filtered-noise waves and
// WebAudio effects for pickups, bells, sails and celebrations. No audio
// files, no network — everything is oscillators and noise buffers.

const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
const CHORDS = [[0, 2, 4], [5, 0, 2], [3, 5, 0], [4, 6, 1]];

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.step = 0;
    this.nextNoteAt = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startWaves();
    this.nextNoteAt = this.ctx.currentTime + 0.2;
    return true;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  startWaves() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0.055;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.03;
    lfo.connect(lfoGain).connect(gain.gain);
    src.connect(filter).connect(gain).connect(this.master);
    src.start();
    lfo.start();
  }

  tone(freq, { type = "sine", dur = 0.25, vol = 0.16, slide = 0, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  // Called every frame; schedules the next plucked note when it is due.
  updateMusic(sailing) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (now < this.nextNoteAt) return;
    const chord = CHORDS[Math.floor(this.step / 8) % CHORDS.length];
    const pick = chord[this.step % chord.length] + (this.step % 16 >= 12 ? 2 : 0);
    const freq = SCALE[pick % SCALE.length] * (pick >= SCALE.length ? 2 : 1);
    this.tone(freq, { type: "triangle", dur: 0.9, vol: sailing ? 0.075 : 0.06 });
    if (this.step % 8 === 0) {
      this.tone(SCALE[chord[0]] / 2, { type: "sine", dur: 2.6, vol: 0.07 });
    }
    this.step++;
    this.nextNoteAt = now + (sailing ? 0.34 : 0.42);
  }

  pickup() { this.tone(880, { type: "triangle", dur: 0.18, vol: 0.14 }); this.tone(1318, { type: "triangle", dur: 0.28, vol: 0.12, delay: 0.07 }); }
  shard() { [659, 880, 1174].forEach((f, i) => this.tone(f, { type: "triangle", dur: 0.4, vol: 0.13, delay: i * 0.09 })); }
  talk() { this.tone(520, { type: "sine", dur: 0.12, vol: 0.08, slide: 120 }); }
  questDone() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, { type: "triangle", dur: 0.55, vol: 0.14, delay: i * 0.11 })); }
  bell() { this.tone(196, { type: "sine", dur: 2.4, vol: 0.22 }); this.tone(294, { type: "sine", dur: 1.8, vol: 0.1 }); this.tone(392, { type: "sine", dur: 1.2, vol: 0.06 }); }
  chimes() { [1174, 1568, 1318, 1760, 1568].forEach((f, i) => this.tone(f, { type: "sine", dur: 0.8, vol: 0.09, delay: i * 0.13 })); }
  splash() { this.tone(300, { type: "sine", dur: 0.22, vol: 0.07, slide: -170 }); }
  hurt() { this.tone(220, { type: "sawtooth", dur: 0.25, vol: 0.09, slide: -110 }); }
  board() { this.tone(392, { type: "triangle", dur: 0.3, vol: 0.12 }); this.tone(587, { type: "triangle", dur: 0.4, vol: 0.1, delay: 0.12 }); }
  horn() { this.tone(174, { type: "triangle", dur: 0.9, vol: 0.16 }); this.tone(261, { type: "triangle", dur: 0.9, vol: 0.08 }); }
  fanfare() { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => this.tone(f, { type: "triangle", dur: 0.7, vol: 0.15, delay: i * 0.16 })); }
}
