// All musik och alla ljudeffekter syntetiseras med Web Audio API.
const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const freq = n => {
  const m = n.match(/^([A-G]#?)(\d)$/);
  return 440 * Math.pow(2, (NOTE[m[1]] + (+m[2] + 1) * 12 - 69) / 12);
};
const seq = s => s.trim().split(/\s+/);

// "-" = paus. Varje steg är en åttondel.
const SONGS = {
  village: { // Jingle Bells (public domain)
    bpm: 132,
    lead: seq(`E5 - E5 - E5 - - - E5 - E5 - E5 - - - E5 - G5 - C5 - - D5 E5 - - - - - - -
               F5 - F5 - F5 - - F5 F5 - E5 - E5 - E5 E5 E5 - D5 - D5 - E5 - D5 - - - G5 - - -
               E5 - E5 - E5 - - - E5 - E5 - E5 - - - E5 - G5 - C5 - - D5 E5 - - - - - - -
               F5 - F5 - F5 - - F5 F5 - E5 - E5 - E5 E5 G5 - G5 - F5 - D5 - C5 - - - - - - -`),
    bass: seq('C3 G3 C3 G3 C3 G3 C3 G3 C3 G3 C3 G3 C3 G3 C3 G3 F3 C3 F3 C3 C3 G3 C3 G3 D3 A3 D3 A3 G3 D3 G3 B2')
  },
  metal: {
    bpm: 150,
    lead: seq(`E4 - E4 - E4 - - - E4 - E4 - E4 - - - E4 - G4 - C4 - D4 - E4 - - - - - - -
               F4 - F4 - F4 - - F4 F4 - D#4 - D#4 - D#4 D#4 D4 - D4 - D#4 - D4 - - - G4 - - -`),
    bass: seq('E2 E2 E2 G2 E2 E2 A#2 A2 E2 E2 E2 G2 E2 E2 C3 B2 C2 C2 C2 D#2 D2 D2 F2 F#2')
  },
  boss: { // Carol of the Bells-motiv (public domain)
    bpm: 176,
    lead: seq(`A#4 - A4 A#4 G4 - A#4 - A4 A#4 G4 - A#4 - A4 A#4 G4 - A#4 - A4 A#4 G4 -
               D5 - C5 D5 A#4 - D5 - C5 D5 A#4 - G5 - F#5 G5 D5 - G5 - F#5 G5 D5 -`),
    bass: seq('G2 G2 G2 G2 G2 G2 A#2 G2 D#2 D#2 D#2 D#2 D2 D2 F2 F#2')
  },
  drone: { bpm: 60, lead: seq('- - - - - - A#3 - - - - - - - E3 -'), bass: seq('E1 - - - F1 - - -') },
  victory: {
    bpm: 96,
    lead: seq('C5 - E5 - G5 - C6 - B5 - G5 - A5 - - - F5 - A5 - G5 - E5 - D5 - G5 - C5 - - -'),
    bass: seq('C3 - G3 - A2 - F3 - F2 - C3 - G2 - C3 -')
  }
};

class AudioEngine {
  ctx = null;
  muted = false;
  track = null;
  step = 0;
  nextTime = 0;

  // Måste anropas från en användarhändelse.
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      // spela även när iPhones ljudreglage står på tyst
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
      const c = this.ctx = new AC();
      this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : .7;
      const comp = c.createDynamicsCompressor();
      this.master.connect(comp); comp.connect(c.destination);
      this.music = c.createGain(); this.music.gain.value = .5; this.music.connect(this.master);
      this.fx = c.createGain(); this.fx.gain.value = .9; this.fx.connect(this.master);
      const buf = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
      this.dist = c.createWaveShaper();
      const curve = new Float32Array(1024);
      for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh((i / 511.5 - 1) * 9);
      this.dist.curve = curve;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
      const dg = c.createGain(); dg.gain.value = .22;
      this.dist.connect(lp); lp.connect(dg); dg.connect(this.music);
      this.nextTime = c.currentTime + .05;
      setInterval(() => this.schedule(), 40);
    }
    if (this.ctx.state !== 'running') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : .7;
  }

  play(name) {
    if (name === this.track) return;
    this.track = name;
    this.step = 0;
    if (this.ctx) {
      // byt buss så att redan schemalagda toner tystnar
      this.music.gain.setTargetAtTime(0, this.ctx.currentTime, .03);
      this.music.gain.setTargetAtTime(.5, this.ctx.currentTime + .15, .05);
      this.nextTime = this.ctx.currentTime + .18;
    }
  }

  tone(f, t, dur, { type = 'square', vol = .15, to, out, attack = .005 } = {}) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(out || this.fx);
    o.start(t); o.stop(t + dur + .02);
  }

  noise(t, dur, { vol = .3, type = 'highpass', f = 1000, to, out, q = 1 } = {}) {
    const s = this.ctx.createBufferSource(), fl = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noiseBuf; s.loop = true;
    fl.type = type; fl.Q.value = q;
    fl.frequency.setValueAtTime(f, t);
    if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(out || this.fx);
    s.start(t, Math.random() * .5); s.stop(t + dur + .02);
  }

  schedule() {
    const song = SONGS[this.track];
    if (!song || this.ctx.state !== 'running') return;
    const len = 30 / song.bpm;
    if (this.nextTime < this.ctx.currentTime) this.nextTime = this.ctx.currentTime + .02;
    while (this.nextTime < this.ctx.currentTime + .15) {
      this.playStep(song, this.step, this.nextTime, len);
      this.step++;
      this.nextTime += len;
    }
  }

  playStep(song, i, t, len) {
    const out = this.music;
    const lead = song.lead[i % song.lead.length];
    const bass = song.bass[i % song.bass.length];
    const name = this.track;
    if (name === 'village' || name === 'victory') {
      if (lead !== '-') {
        this.tone(freq(lead), t, len * 1.8, { type: 'triangle', vol: .22, out });
        this.tone(freq(lead) * 2, t, len * 1.2, { type: 'sine', vol: .07, out }); // klocka
      }
      if (bass !== '-' && i % 2 === 0) this.tone(freq(bass), t, len * 1.5, { type: 'square', vol: .06, out });
      if (name === 'village') this.noise(t, .05, { vol: i % 2 ? .05 : .09, f: 7000, out }); // bjällror
    } else if (name === 'drone') {
      if (bass !== '-') {
        this.tone(freq(bass), t, len * 4, { type: 'sawtooth', vol: .25, out, attack: .4 });
        this.tone(freq(bass) * 1.015, t, len * 4, { type: 'sawtooth', vol: .2, out, attack: .4 });
      }
      if (lead !== '-') this.tone(freq(lead), t, len * 3, { type: 'sine', vol: .1, to: freq(lead) * .94, out, attack: .2 });
    } else {
      // metal / boss
      this.tone(freq(bass), t, len * .9, { type: 'sawtooth', vol: .5, out: this.dist });
      this.tone(freq(bass) * 1.5, t, len * .9, { type: 'sawtooth', vol: .35, out: this.dist });
      if (lead !== '-') {
        this.tone(freq(lead), t, len * 1.6, { type: 'square', vol: .1, out });
        this.tone(freq(lead) * 1.006, t, len * 1.6, { type: 'sawtooth', vol: .06, out });
      }
      const beat = i % 4;
      if (beat === 0 || (name === 'boss' && beat === 2) || i % 8 === 5) this.tone(140, t, .14, { type: 'sine', vol: .7, to: 40, out });
      if (i % 4 === 2) { this.noise(t, .16, { vol: .35, f: 1500, out }); this.tone(190, t, .1, { type: 'triangle', vol: .3, to: 100, out }); }
      this.noise(t, .04, { vol: .1, f: 8000, out });
    }
  }

  sfx(name) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const n = (dur, o) => this.noise(t, dur, o);
    const s = (f, dur, o, d = 0) => this.tone(f, t + d, dur, o);
    switch (name) {
      case 'jump': s(260, .18, { to: 620, vol: .12 }); break;
      case 'bounce': s(180, .3, { type: 'sine', to: 900, vol: .3 }); break;
      case 'gift': [784, 988, 1175, 1568].forEach((f, i) => s(f, .2, { type: 'triangle', vol: .25 }, i * .07)); break;
      case 'cookie': [0, .08].forEach(d => this.noise(t + d, .06, { type: 'bandpass', f: 1800, vol: .5 })); s(1300, .1, { type: 'sine', vol: .15 }, .1); break;
      case 'pickup': [523, 659, 1047].forEach((f, i) => s(f, .15, { type: 'triangle', vol: .3 }, i * .06)); break;
      case 'scratch':
        [0, .13, .26].forEach((d, i) => this.noise(t + d, .12, { type: 'bandpass', f: i % 2 ? 500 : 3000, to: i % 2 ? 3500 : 300, q: 8, vol: .9 }));
        s(900, .5, { type: 'sawtooth', to: 40, vol: .2 }, .3); break;
      case 'swing': n(.16, { type: 'bandpass', f: 500, to: 2500, q: 3, vol: .3 }); break;
      case 'whack':
        n(.12, { type: 'lowpass', f: 3500, vol: .8 });
        s(180, .2, { type: 'sine', to: 45, vol: .8 }); s(820, .06, { type: 'square', to: 300, vol: .2 }); break;
      case 'hurt': s(300, .25, { type: 'sawtooth', to: 80, vol: .3 }); n(.1, { type: 'lowpass', f: 900, vol: .4 }); break;
      case 'splat': n(.18, { type: 'lowpass', f: 1200, to: 200, vol: .5 }); break;
      case 'throw': s(500, .2, { type: 'triangle', to: 250, vol: .2 }); break;
      case 'homerun': s(400, .35, { type: 'square', to: 1600, vol: .2 }); n(.3, { f: 3000, vol: .25 }); break;
      case 'rage':
        s(110, 1, { type: 'sawtooth', to: 880, vol: .3 });
        [0, .2, .4, .6].forEach(d => this.noise(t + d, .18, { type: 'bandpass', f: 400, to: 3000, q: 4, vol: .4 })); break;
      case 'roar':
        s(120, .9, { type: 'sawtooth', to: 55, vol: .45, attack: .1 }); s(127, .9, { type: 'square', to: 50, vol: .2, attack: .1 });
        n(.8, { type: 'lowpass', f: 700, vol: .45 }); break;
      case 'slam': s(90, .5, { type: 'sine', to: 25, vol: 1 }); n(.4, { type: 'lowpass', f: 800, to: 100, vol: .7 }); break;
      case 'tear': [0, .09, .2].forEach(d => this.noise(t + d, .2, { type: 'bandpass', f: 900, to: 4000, q: 2, vol: .6 })); break;
      case 'explosion': n(1.6, { type: 'lowpass', f: 2500, to: 60, vol: 1 }); s(70, 1.4, { type: 'sine', to: 20, vol: 1 }); break;
      case 'blip': s(440 + Math.random() * 120, .04, { vol: .05 }); break;
      case 'select': s(660, .08, { vol: .15 }); s(990, .12, { vol: .15 }, .08); break;
      case 'lose': [392, 330, 262, 196].forEach((f, i) => s(f, .35, { type: 'triangle', vol: .3 }, i * .22)); break;
    }
  }
}

export const audio = new AudioEngine();
