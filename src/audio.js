// Musik und Effekte komplett per WebAudio synthetisiert. Eigene Kompositionen, Hirajoshi-/In-sen-Farben.
const SCALE = [0, 2, 3, 7, 8]; // Hirajoshi
const note = (root, d) => root * 2 ** ((SCALE[((d % 5) + 5) % 5] + 12 * Math.floor(d / 5)) / 12);
const _ = null;
// lead/bass: Skalenstufen je Sechzehntel, _ = Pause
const SONGS = {
  title:   { bpm: 84,  root: 110, lead: [[7,_,_,_,9,_,8,_,7,_,_,5,_,_,_,_], [4,_,_,_,5,_,7,_,8,_,_,_,7,_,_,_], [7,_,_,_,9,_,10,_,12,_,_,10,_,_,9,_], [8,_,7,_,5,_,_,_,4,_,_,_,_,_,_,_]], bass: [[0,_,_,_,_,_,0,_,_,_,0,_,_,_,_,_], [-2,_,_,_,_,_,-2,_,_,_,-2,_,_,_,_,_]], kick: '8000000080100000', hat: '0010001000100010', snare: '0000800000008000', wave: 'triangle' },
  schacht: { bpm: 96,  root: 98,  lead: [[_,_,_,_,5,_,_,7,_,_,_,_,_,_,_,_], [_,_,_,_,_,_,_,_,8,_,7,_,5,_,_,_], [_,_,_,_,5,_,_,7,_,_,9,_,_,_,_,_], [_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_]], bass: [[0,_,0,_,_,0,_,_,0,_,_,3,_,_,1,_], [0,_,0,_,_,0,_,_,-1,_,_,-1,_,_,1,_]], kick: '8000001000800000', hat: '1010101010101010', snare: '0000100000001000', wave: 'square' },
  markt:   { bpm: 118, root: 110, lead: [[5,_,7,_,8,_,7,5,_,_,4,_,5,_,_,_], [7,_,8,_,10,_,8,7,_,_,5,_,7,_,_,_], [10,_,9,_,8,_,7,_,8,_,7,_,5,_,4,_], [5,_,_,5,7,_,4,_,2,_,_,_,_,_,_,_]], bass: [[0,_,5,0,_,5,0,_,0,_,5,0,_,5,3,_], [-2,_,3,-2,_,3,-2,_,-1,_,4,-1,_,4,1,_]], kick: '8000800080008000', hat: '0010001000100011', snare: '0000100000001000', wave: 'square' },
  kuehl:   { bpm: 78,  root: 87.3, lead: [[10,_,_,_,_,_,8,_,_,_,_,_,_,_,_,_], [_,_,_,_,9,_,_,_,7,_,_,_,_,_,_,_], [8,_,_,_,_,_,5,_,_,_,_,_,_,_,_,_], [_,_,_,_,_,_,_,_,4,_,5,_,_,_,_,_]], bass: [[0,_,_,_,_,_,_,_,0,_,_,_,_,_,_,_], [-2,_,_,_,_,_,_,_,-1,_,_,_,_,_,_,_]], kick: '8000000000100000', hat: '0000100000001010', snare: '0000000010000000', wave: 'triangle' },
  strom:   { bpm: 124, root: 92.5, lead: [[5,_,5,_,_,5,_,_,8,_,_,7,_,_,_,_], [5,_,5,_,_,5,_,_,4,_,_,3,_,_,_,_], [10,_,10,_,_,9,_,_,8,_,_,7,_,_,_,_], [_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_]], bass: [[0,0,_,0,0,_,0,_,0,0,_,0,3,_,1,_], [0,0,_,0,0,_,0,_,-1,-1,_,-1,-2,_,-1,_]], kick: '8000801080008000', hat: '1011101110111011', snare: '0000100000001001', wave: 'sawtooth' },
  schrein: { bpm: 72,  root: 82.4, lead: [[_,_,_,_,7,_,8,_,7,_,_,_,5,_,_,_], [_,_,_,_,4,_,_,_,5,_,_,_,_,_,_,_], [_,_,_,_,10,_,_,9,_,_,8,_,_,_,7,_], [_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_]], bass: [[0,_,_,_,_,_,0,_,_,_,_,_,_,_,_,_], [1,_,_,_,_,_,0,_,_,_,_,_,_,_,_,_]], kick: '8000000000008000', hat: '0000000000100000', snare: '0000000080000000', wave: 'triangle' },
  boss:    { bpm: 152, root: 82.4, lead: [[5,_,6,_,5,_,_,8,_,_,7,_,5,_,_,_], [5,_,6,_,5,_,_,3,_,_,4,_,_,_,_,_], [10,_,_,9,_,_,8,_,10,_,_,9,_,_,8,_], [7,7,_,7,8,_,7,_,5,_,4,_,3,_,2,_]], bass: [[0,0,5,0,0,5,0,0,1,1,6,1,1,6,1,1], [0,0,5,0,0,5,0,0,-1,-1,4,-1,-2,3,-2,-2]], kick: '8080801080808010', hat: '1111111111111111', snare: '0000100000001011', wave: 'sawtooth' },
};

export class Audio {
  constructor(options) { this.o = options; this.song = null; this.step = 0; this.next = 0; }
  start() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume().catch(() => {}); return; }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return;
    const a = this.ac = new AC(), comp = a.createDynamicsCompressor(); comp.connect(a.destination);
    this.music = a.createGain(); this.fx = a.createGain(); this.music.connect(comp); this.fx.connect(comp);
    const d = this.delay = a.createDelay(1), fb = a.createGain(), wet = a.createGain(); d.delayTime.value = .28; fb.gain.value = .38; wet.gain.value = .35; d.connect(fb); fb.connect(d); d.connect(wet); wet.connect(this.music);
    const n = this.noise = a.createBuffer(1, a.sampleRate, a.sampleRate), b = n.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
    this.volumes(); this.next = a.currentTime + .1;
  }
  volumes() { if (!this.ac) return; this.music.gain.value = this.o.music / 10 * .5; this.fx.gain.value = this.o.sfx / 10 * .8; }
  play(name) { if (this.song === name) return; this.song = name; this.step = 0; if (this.ac) this.next = this.ac.currentTime + .15; }
  tone(out, type, f0, f1, t, len, vol, echo) {
    const a = this.ac, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g); g.connect(out); if (echo) g.connect(this.delay); o.start(t); o.stop(t + len + .02);
  }
  hiss(out, freq, q, t, len, vol, type = 'bandpass') { const a = this.ac, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = this.noise; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * .5); s.stop(t + len + .02); }
  tick() {
    const s = SONGS[this.song]; if (!this.ac || !s || this.ac.state !== 'running') return;
    const now = this.ac.currentTime, len = 15 / s.bpm; if (this.next < now - .3) this.next = now + .05;
    while (this.next < now + .14) {
      const i = this.step % 16, bar = Math.floor(this.step / 16), t = this.next, m = this.music;
      if (this.o.music) {
        const L = s.lead[bar % s.lead.length][i], B = s.bass[(bar >> 1) % s.bass.length][i];
        if (L != null && bar % 16 > 1) { const f = note(s.root * 2, L); this.tone(m, s.wave, f, f, t, len * 5, s.wave === 'triangle' ? .2 : .07, true); this.tone(m, 'triangle', f * 1.004, f, t, len * 3, .07); }
        if (B != null) { const f = note(s.root / 2, B + 5); this.tone(m, 'sawtooth', f, f, t, len * 1.8, .1); this.tone(m, 'triangle', f, f, t, len * 2, .22); }
        if (s.kick[i] !== '0') this.tone(m, 'sine', 130, 40, t, .16, s.kick[i] === '8' ? .5 : .25);
        if (s.snare[i] !== '0' && bar % 8 > 0) { this.hiss(m, 1800, .8, t, .14, .2); this.tone(m, 'triangle', 220, 120, t, .08, .12); }
        if (s.hat[i] !== '0' && bar % 16 > 3) this.hiss(m, 7000, 1, t, .04, .07, 'highpass');
        if (i === 0 && bar % 4 === 0) for (const d of [0, 2, 3]) { const f = note(s.root, d + (bar % 8 ? -1 : 0)); this.tone(m, 'triangle', f, f, t, len * 48, .05); }
      }
      this.step++; this.next += len;
    }
  }
  sfx(n) {
    if (!this.ac || !this.o.sfx || this.ac.state !== 'running') return; const t = this.ac.currentTime, f = this.fx, T = (...a) => this.tone(f, ...a), N = (...a) => this.hiss(f, ...a);
    ({
      jump: () => T('square', 240, 460, t, .1, .06), walljump: () => { T('square', 300, 620, t, .1, .06); N(2500, 1, t, .06, .12); }, land: () => N(300, 1, t, .06, .2), dash: () => { N(1400, .6, t, .22, .3); T('sawtooth', 700, 120, t, .18, .06); },
      throw: () => { N(5200, 2, t, .06, .22); T('triangle', 1300, 700, t, .06, .08); }, stick: () => T('triangle', 1700, 900, t, .05, .07), impulse: () => { T('sawtooth', 200, 1100, t, .25, .12); N(3200, 1, t, .2, .2); }, ready: () => T('square', 880, 1320, t, .12, .05),
      hit: () => { N(900, .8, t, .07, .3); T('square', 330, 160, t, .07, .08); }, tink: () => T('square', 2100, 1900, t, .05, .05), kill: () => { N(500, .5, t, .28, .4); T('sawtooth', 260, 50, t, .25, .12); }, hurt: () => { T('sawtooth', 420, 90, t, .24, .16); N(700, .7, t, .14, .25); }, death: () => { T('sawtooth', 500, 40, t, 1.1, .18); N(400, .5, t, .9, .35); },
      heal: () => [660, 880, 1100].forEach((q, i) => T('triangle', q, q, t + i * .05, .12, .12)), item: () => [0, 2, 4, 5, 7, 9, 10].forEach((d, i) => { const q = note(330, d); T('square', q, q, t + i * .09, .3, .06); T('triangle', q, q, t + i * .09, .4, .12); }), save: () => [5, 7, 10].forEach((d, i) => { const q = note(220, d); T('triangle', q, q, t + i * .14, .8, .14); }),
      charge: () => T('sine', 300, 1200, t, .4, .06), spit: () => T('sawtooth', 700, 220, t, .14, .07), beam: () => { T('sawtooth', 1400, 300, t, .3, .12); N(4000, .6, t, .22, .25); }, blade: () => T('triangle', 1900, 2600, t, .14, .07), slash: () => N(3000, .7, t, .14, .35), slam: () => { T('sine', 110, 30, t, .35, .5); N(200, .6, t, .28, .5); },
      steam: () => N(3600, .5, t, .7, .07), crack: () => { N(600, .6, t, .24, .45); T('square', 160, 60, t, .15, .1); }, door: () => { T('sawtooth', 70, 150, t, .4, .14); N(900, .8, t, .3, .18); }, roar: () => { T('sawtooth', 90, 45, t, 1, .3); T('square', 63, 40, t, 1, .12); N(300, .5, t, .8, .3); }, bossdown: () => { T('sawtooth', 220, 25, t, 1.6, .3); N(300, .4, t, 1.4, .5); }, menu: () => T('square', 620, 620, t, .04, .04), ok: () => T('square', 620, 1240, t, .1, .05),
    })[n]?.();
  }
}
