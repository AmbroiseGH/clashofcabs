import { ASSETS, LAZY_MUSIC, LIGHT, URLS } from '../core/assets.js';
import { prefs } from '../core/prefs.js';
import { G, state } from '../core/save.js';
import { MAPS } from '../data/worlds.js';
import { rand, wait } from '../core/utils.js';

/* ================= Audio: music themes, effects, abstract voices ================= */
const VOICES = {
  mentor: { base: 255, wave: 'sawtooth', fm: 1.18, spread: 0.14, dur: 0.085, vol: 0.55 },
  player: { base: 145, wave: 'sawtooth', fm: 0.94, spread: 0.16, dur: 0.09, vol: 0.55 },
  goblin: { base: 360, wave: 'square', fm: 1.5, spread: 0.32, dur: 0.07, vol: 0.32, vib: 26 },
  ambroise: { base: 165, wave: 'sawtooth', fm: 1.02, spread: 0.18, dur: 0.08, vol: 0.52 },
  mathieu: { base: 190, wave: 'sawtooth', fm: 1.08, spread: 0.2, dur: 0.075, vol: 0.5 },
  marvin: { base: 210, wave: 'square', fm: 1.22, spread: 0.26, dur: 0.07, vol: 0.34, vib: 9 },
  menton: { base: 108, wave: 'sawtooth', fm: 0.86, spread: 0.12, dur: 0.1, vol: 0.6 },
  thomas: { base: 175, wave: 'sawtooth', fm: 1.12, spread: 0.2, dur: 0.075, vol: 0.5 },
  julien: { base: 98, wave: 'sawtooth', fm: 0.8, spread: 0.1, dur: 0.11, vol: 0.62 },
  etienne: { base: 158, wave: 'triangle', fm: 1.0, spread: 0.24, dur: 0.08, vol: 0.62 },
  damien: { base: 132, wave: 'sawtooth', fm: 0.92, spread: 0.18, dur: 0.085, vol: 0.6 },
  patient: { base: 230, wave: 'triangle', fm: 1.1, spread: 0.22, dur: 0.08, vol: 0.6 },
  playerf: { base: 245, wave: 'sawtooth', fm: 1.12, spread: 0.18, dur: 0.08, vol: 0.5 },
  gabriel: { base: 170, wave: 'square', fm: 1.05, spread: 0.22, dur: 0.07, vol: 0.32 },
  mathis: { base: 185, wave: 'sawtooth', fm: 1.1, spread: 0.24, dur: 0.07, vol: 0.5 },
  paul: { base: 150, wave: 'triangle', fm: 0.95, spread: 0.2, dur: 0.09, vol: 0.62 },
  fee: { base: 420, wave: 'triangle', fm: 1.4, spread: 0.3, dur: 0.06, vol: 0.55, vib: 14 },
  sage: { base: 95, wave: 'sawtooth', fm: 0.78, spread: 0.1, dur: 0.12, vol: 0.6 },
  chad: { base: 85, wave: 'sawtooth', fm: 0.82, spread: 0.14, dur: 0.1, vol: 0.62 },
  clement: { base: 160, wave: 'sawtooth', fm: 1.06, spread: 0.2, dur: 0.075, vol: 0.5 },
  suzie: { base: 300, wave: 'triangle', fm: 1.3, spread: 0.34, dur: 0.065, vol: 0.6, vib: 7 },
  alien: { base: 520, wave: 'square', fm: 1.7, spread: 0.4, dur: 0.06, vol: 0.28, vib: 30 },
  cowboy: { base: 120, wave: 'sawtooth', fm: 0.88, spread: 0.16, dur: 0.09, vol: 0.55 },
  mini: { base: 260, wave: 'triangle', fm: 1.2, spread: 0.26, dur: 0.07, vol: 0.6 },
  /* v6.3: a quavering old doctor, a cheerful tennis fan, a sugar-rushed teacher, a deep dungeon voice */
  echog: { base: 140, wave: 'sawtooth', fm: 0.86, spread: 0.06, dur: 0.12, vol: 0.5, vib: 7 },
  florent: { base: 178, wave: 'sawtooth', fm: 1.12, spread: 0.24, dur: 0.07, vol: 0.5 },
  seb: { base: 215, wave: 'square', fm: 1.28, spread: 0.32, dur: 0.055, vol: 0.32 },
  yan: { base: 74, wave: 'sawtooth', fm: 0.7, spread: 0.1, dur: 0.13, vol: 0.62 }
};
const VOWELS = { a: [800, 1250], e: [470, 1900], i: [310, 2300], o: [480, 900], u: [330, 820] };
/* ---------- voices computed in JavaScript (phones), following the Web Audio definitions ---------- */
const WAVES = {};
/* one period of the oscillator's wave, band-limited like Web Audio's (harmonics up to half the sample rate), peak 1 */
function waveTable(type, f0, sr) {
  const key = type + f0 + ':' + sr; if (WAVES[key]) return WAVES[key];
  const N = 2048, t = new Float32Array(N + 1), H = type === 'sine' ? 1 : Math.max(1, Math.floor(sr / 2 / (f0 * 1.08)));
  for (let k = 1; k <= H; k++) {
    let a = 0;
    if (type === 'sine') a = k === 1 ? 1 : 0;
    else if (type === 'square') a = k % 2 ? 4 / (Math.PI * k) : 0;
    else if (type === 'sawtooth') a = (k % 2 ? 2 : -2) / (Math.PI * k);
    else if (type === 'triangle') a = k % 2 ? (8 * Math.sin(Math.PI * k / 2)) / (Math.PI * Math.PI * k * k) : 0;
    if (!a) continue;
    const w = 2 * Math.PI * k / N; for (let i = 0; i < N; i++) t[i] += a * Math.sin(w * i);
  }
  let m = 0; for (let i = 0; i < N; i++) m = Math.max(m, Math.abs(t[i]));
  if (m > 0) for (let i = 0; i < N; i++) t[i] /= m;
  t[N] = t[0];
  return (WAVES[key] = t);
}
/* a biquad of the Web Audio spec (direct form I) */
function biquad(type, fr, q, sr) {
  const w = 2 * Math.PI * Math.min(fr, sr / 2 - 1) / sr, cs = Math.cos(w), sn = Math.sin(w);
  const al = type === 'lowpass' ? sn / (2 * Math.pow(10, q / 20)) : sn / (2 * q);
  const a0 = 1 + al, a1 = -2 * cs / a0, a2 = (1 - al) / a0;
  const b = type === 'lowpass' ? [(1 - cs) / 2 / a0, (1 - cs) / a0, (1 - cs) / 2 / a0] : [al / a0, 0, -al / a0];
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x) => { const y = b[0] * x + b[1] * x1 + b[2] * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
}
/* the syllable of synth() at its base pitch, without glide (the player of the buffer adds pitch and glide) */
function renderVoice(p, v, sr) {
  const dur = p.dur, f0 = p.base, n = Math.ceil(sr * (dur + 0.05)), out = new Float32Array(n);
  const tab = waveTable(p.wave, f0, sr), N = tab.length - 1, stop = dur + 0.03;
  const bp1 = biquad('bandpass', v[0] * p.fm, 4, sr), bp2 = biquad('bandpass', v[1] * p.fm, 6, sr), lp = biquad('lowpass', 700 * p.fm, 1, sr);
  const a = 0.012, h = dur * 0.5;
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let x = 0;
    if (t < stop) {
      const j = ph * N, j0 = j | 0; x = tab[j0] + (tab[j0 + 1] - tab[j0]) * (j - j0);
      const f = p.vib ? f0 + f0 * 0.07 * Math.sin(2 * Math.PI * p.vib * t) : f0;
      ph += f / sr; ph -= Math.floor(ph);
    }
    /* envelope: 0.0001 → 1 (exponential, 12 ms), held, then 1 → 0.0001 (exponential) from half the syllable to its end */
    const g = t < a ? 0.0001 * Math.pow(1e4, t / a) : t < h ? 1 : t < dur ? Math.pow(1e-4, (t - h) / (dur - h)) : 0.0001;
    out[i] = (bp1(x) + 0.7 * bp2(x) + 0.35 * lp(x)) * g;
  }
  return out;
}
export const AudioSys = {
  ctx: null, musicGain: null, sfxGain: null, voiceGain: null, buffers: {}, src: null, els: {}, playing: false, noise: null, ducked: false, theme: 'main', lazyStarted: false,
  init() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      this.ctx = new AC();
      this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = 0; this.musicGain.connect(this.ctx.destination);
      this.sfxGain = this.ctx.createGain(); this.sfxGain.gain.value = 0.55; this.sfxGain.connect(this.ctx.destination);
      this.voiceGain = this.ctx.createGain(); this.voiceGain.gain.value = 0.85; this.voiceGain.connect(this.ctx.destination);
    } catch (e) { this.ctx = null; }
  },
  decodeAB(ab) {
    if (!this.ctx || !ab) return Promise.resolve(null);
    return new Promise((res) => { try { const p = this.ctx.decodeAudioData(ab, res, () => res(null)); if (p && p.then) p.then(res, () => res(null)); } catch (e) { res(null); } });
  },
  /* Lite on phones (LIGHT): the music is never decoded whole (a decoded theme weighs about 50 MB); it is read
     little by little by an <audio> element routed into the music gain (iPhones ignore the volume of an <audio>). */
  async decode(ab) { if (!LIGHT) this.buffers.main = await this.decodeAB(ab); },
  route(el) {
    /* phones: the <audio> element plays on its own (routing it through Web Audio crashed some in-app browsers); iPhones then ignore the volume slider for the music */
    return;
    if (!this.ctx || el._routed) return;
    try { this.ctx.createMediaElementSource(el).connect(this.musicGain); el._routed = true; } catch (e) {}
  },
  /* Fetch and decode one theme (the one you need first comes first), then the others in the background. */
  themeJobs: {},
  loadTheme(k) {
    if (!LAZY_MUSIC[k]) return Promise.resolve();
    if (this.themeJobs[k]) return this.themeJobs[k];
    return (this.themeJobs[k] = (async () => {
      try {
        const res = await fetch(LAZY_MUSIC[k]); if (!res.ok) throw 0;
        const blob = await res.blob(); URLS['m_' + k] = URL.createObjectURL(blob);
        if (this.ctx && !LIGHT) this.buffers[k] = await this.decodeAB(await blob.arrayBuffer());
      } catch (e) { URLS['m_' + k] = LAZY_MUSIC[k]; }
      this.upgrade(k);
    })());
  },
  /* Lite: the themes are no longer all decoded in advance (a decoded theme weighs 40 to 70 MB): each one is loaded when
     it starts playing (setTheme, play), and the ones that stopped playing are freed (freeThemes). */
  async loadThemes() {
    if (this.lazyStarted) return; this.lazyStarted = true;
  },
  freeThemes(keep) {
    for (const k in LAZY_MUSIC) if (k !== keep && this.buffers[k]) { delete this.buffers[k]; delete this.themeJobs[k]; }
  },
  /* A theme that started on an <audio> element (its buffer was not ready) moves to the looping buffer as soon as it is decoded:
     an <audio> element read from the network or the offline cache may not loop (the file cannot be seeked back to 0). */
  upgrade(k) {
    const el = this.els[k], buf = this.buffers[k];
    if (!el || el.paused || !buf || !this.ctx || this.src || this.theme !== k || !this.playing) return;
    const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(this.musicGain);
    const t = this.ctx.currentTime, g = this.musicGain.gain; g.cancelScheduledValues(t); g.setValueAtTime(this.target(), t);
    s.start(0, (el.currentTime || 0) % buf.duration); this.src = s; el.pause();
  },
  ok() { return this.ctx && this.ctx.state === 'running'; },
  unlock() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); },
  target() { return prefs.volume * 0.9 * (this.ducked ? 0.45 : 1); },
  urlOf(name) { return name === 'main' ? (URLS.music || ASSETS.music[0]) : (URLS['m_' + name] || LAZY_MUSIC[name]); },
  startMusic() {
    if (!prefs.music || this.playing) return;
    this.playing = true; this.play(this.theme, 2.2);
  },
  play(name, fadeIn = 1) {
    const buf = this.buffers[name];
    if (this.ctx && buf) {
      const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(this.musicGain); s.start(); this.src = s;
      const t = this.ctx.currentTime, g = this.musicGain.gain; g.cancelScheduledValues(t); g.setValueAtTime(0.0001, t); g.linearRampToValueAtTime(this.target(), t + fadeIn);
    } else {
      let el = this.els[name];
      if (!el) {
        el = this.els[name] = new Audio(this.urlOf(name)); el.loop = true;
        /* safety net: if the element does not loop, start the theme again */
        el.addEventListener('ended', () => { if (this.playing && this.theme === name && !this.src) { if (this.buffers[name]) this.play(name, 0.3); else { el.currentTime = 0; el.play().catch(() => {}); } } });
      }
      this.route(el);
      if (el._routed) { el.volume = 1; const t = this.ctx.currentTime, g = this.musicGain.gain; g.cancelScheduledValues(t); g.setValueAtTime(0.0001, t); g.linearRampToValueAtTime(this.target(), t + fadeIn); }
      else el.volume = this.target();
      el.currentTime = 0; el.play().catch(() => {});
      if (name !== 'main') this.loadTheme(name);
    }
  },
  stopCurrent(fade = 0.5) {
    if (this.src) { const s = this.src; this.src = null; if (this.ctx) { const t = this.ctx.currentTime, g = this.musicGain.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + fade); try { s.stop(t + fade + 0.05); } catch (e) {} } }
    for (const k in this.els) this.els[k].pause();
  },
  stopMusic() { if (!this.playing) return; this.playing = false; this.stopCurrent(0.5); },
  /* Switch to another theme (main, urssaf, cnam) with a short crossfade. */
  async setTheme(name) {
    if (name !== 'main' && !this.buffers[name]) await Promise.race([this.loadTheme(name), wait(2500)]);
    if (this.theme === name) return;
    this.theme = name;
    this.freeThemes(name);
    if (!this.playing) return;
    this.stopCurrent(0.45);
    await wait(380);
    if (this.playing && this.theme === name) this.play(name, 0.8);
  },
  setVolume() {
    if (this.src && this.ctx) { const t = this.ctx.currentTime; this.musicGain.gain.cancelScheduledValues(t); this.musicGain.gain.setTargetAtTime(this.target(), t, 0.15); }
    for (const k in this.els) { const el = this.els[k]; if (el._routed) { if (!this.src && this.ctx) { const t = this.ctx.currentTime; this.musicGain.gain.cancelScheduledValues(t); this.musicGain.gain.setTargetAtTime(this.target(), t, 0.15); } } else el.volume = this.target(); }
  },
  duck(on) { this.ducked = on; this.setVolume(); },
  note(type, f, delay, dur, vol, f2) {
    if (!prefs.sfx || !this.ok()) return;
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur * 0.9);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.sfxGain); o.start(t); o.stop(t + dur + 0.02);
  },
  pop() { this.note('triangle', 420, 0, 0.16, 0.5, 980); this.note('sine', 900, 0.05, 0.1, 0.18, 1500); },
  tap() { this.note('sine', 1100, 0, 0.08, 0.28, 620); },
  coin() { this.note('square', 1318, 0, 0.09, 0.12); this.note('square', 1976, 0.07, 0.25, 0.12); },
  tick() { this.note('triangle', 2100, 0, 0.05, 0.08); },
  stamp() { this.note('sine', 150, 0, 0.22, 0.7, 55); this.note('triangle', 880, 0.06, 0.3, 0.14); this.note('triangle', 1320, 0.12, 0.36, 0.11); },
  right() { [523, 659, 784, 1047].forEach((f, i) => this.note('triangle', f, i * 0.07, 0.24, 0.24)); },
  wrong() { this.note('square', 240, 0, 0.18, 0.12, 200); this.note('square', 180, 0.16, 0.32, 0.12, 140); },
  success() { [659, 784, 988, 1319].forEach((f, i) => this.note('triangle', f, i * 0.08, 0.3, 0.2)); this.note('sine', 330, 0.3, 0.6, 0.18); },
  fanfare() { [523, 659, 784].forEach((f, i) => this.note('triangle', f, i * 0.11, 0.26, 0.24)); [1047, 1319, 1568].forEach((f) => this.note('triangle', f, 0.36, 0.9, 0.12)); this.note('sine', 262, 0.36, 1, 0.22); },
  build() { this.note('sine', 120, 0, 0.32, 0.8, 45); this.whoosh(0.5, false); [784, 988, 1175, 1568].forEach((f, i) => this.note('triangle', f, 0.35 + i * 0.08, 0.22, 0.16)); },
  hammer() { this.note('square', 220, 0, 0.06, 0.12, 120); this.note('triangle', 1400, 0.01, 0.05, 0.08); },
  cash() { this.note('square', 1568, 0, 0.07, 0.1); this.note('square', 2093, 0.06, 0.08, 0.1); this.note('triangle', 2637, 0.12, 0.35, 0.16); this.note('sine', 1319, 0.14, 0.4, 0.12); },
  horn() { this.note('square', 392, 0, 0.16, 0.09); this.note('square', 494, 0, 0.16, 0.07); this.note('square', 392, 0.22, 0.26, 0.09); this.note('square', 494, 0.22, 0.26, 0.07); },
  bell() { this.note('sine', 988, 0, 0.6, 0.3); this.note('sine', 784, 0.32, 0.8, 0.3); },
  ring() { for (let k = 0; k < 2; k++) for (let i = 0; i < 8; i++) this.note('square', i % 2 ? 1320 : 1100, k * 0.5 + i * 0.045, 0.045, 0.05); },
  chime() { [784, 1047, 1319].forEach((f, i) => this.note('sine', f, i * 0.12, 0.5, 0.22)); },
  page() { this.whoosh(0.35, true); },
  whoosh(dur = 0.8, up = true) {
    if (!prefs.sfx || !this.ok()) return;
    if (!this.noise) { const b = this.ctx.createBuffer(1, this.ctx.sampleRate * 1.5, this.ctx.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = b; }
    const t = this.ctx.currentTime, s = this.ctx.createBufferSource(); s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.9;
    f.frequency.setValueAtTime(up ? 280 : 1800, t); f.frequency.exponentialRampToValueAtTime(up ? 1800 : 260, t + dur);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.42, t + dur * 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfxGain); s.start(t); s.stop(t + dur + 0.05);
  },
  /* the theme that plays where you are */
  home() {
    if (state.screen === 'town') { const M = MAPS[G.map]; return M ? M.music : 'main'; }
    if (state.screen === 'interior' && state.interior === 'urssaf') return 'urssaf';
    return 'main';
  },
  /* One syllable of gibberish: an oscillator shaped by two vowel formants. */
  voice(whoId, vowel, opt = {}) {
    if (whoId === 'player' && G.gender === 'f') whoId = 'playerf';
    if (!prefs.voice || !this.ok()) return;
    const p = VOICES[whoId]; if (!p) return;
    const v = VOWELS[vowel] || VOWELS.a;
    const t = this.ctx.currentTime + 0.004 + (opt.delay || 0);
    const dur = opt.dur || p.dur;
    const f0 = p.base * (opt.mul || 1) * (1 + rand(-p.spread, p.spread) * (opt.steady ? 0.2 : 1));
    const glide = opt.glide || rand(0.9, 1.1);
    /* phones (LIGHT): each character's five vowels are made once (voiceBuf), then replayed at the right pitch:
       one sound player per syllable instead of about ten live synth parts */
    if (LIGHT) {
      const b = this.voiceBuf(whoId, vowel);
      if (!b) { this.synth(this.ctx, this.voiceGain, p, v, t, f0, glide, dur, p.vol * (opt.vol || 1)); return; }
      const s = this.ctx.createBufferSource(), r = f0 / p.base; s.buffer = b;
      s.playbackRate.setValueAtTime(r, t); s.playbackRate.linearRampToValueAtTime(r * glide, t + b.duration / r);
      const g = this.ctx.createGain(); g.gain.value = p.vol * (opt.vol || 1);
      s.connect(g); g.connect(this.voiceGain); s.start(t);
      return;
    }
    this.synth(this.ctx, this.voiceGain, p, v, t, f0, glide, dur, p.vol * (opt.vol || 1));
  },
  /* One syllable of gibberish: an oscillator shaped by two vowel formants (live, or rendered once on phones). */
  synth(ctx, dest, p, v, t, f0, glide, dur, vol) {
    const o = ctx.createOscillator(); o.type = p.wave;
    o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * glide, t + dur);
    if (p.vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = p.vib; lg.gain.value = f0 * 0.07; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.03); }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.setValueAtTime(vol, t + dur * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    for (const [fr, q, gain] of [[v[0] * p.fm, 4, 1], [v[1] * p.fm, 6, 0.7]]) {
      const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = fr; b.Q.value = q;
      const bg = ctx.createGain(); bg.gain.value = gain; o.connect(b); b.connect(bg); bg.connect(g);
    }
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700 * p.fm;
    const lg2 = ctx.createGain(); lg2.gain.value = 0.35; o.connect(lp); lp.connect(lg2); lg2.connect(g);
    g.connect(dest); o.start(t); o.stop(t + dur + 0.03);
  },
  /* phones: one syllable per character and vowel, computed once in plain JavaScript (a few KB each) and kept.
     Not with an OfflineAudioContext: on iPhones those stop rendering after a few dozen (WebKit bug 224279), and the
     voices fell silent. Same sound as synth(): band-limited wave, vibrato, the two vowel filters, the low-pass, the envelope. */
  voiceBufs: {},
  voiceBuf(whoId, vowel) {
    const key = whoId + ':' + vowel, c = this.voiceBufs;
    if (key in c) return c[key];
    c[key] = null;
    try {
      const p = VOICES[whoId], v = VOWELS[vowel] || VOWELS.a, sr = this.ctx.sampleRate;
      const data = renderVoice(p, v, sr), b = this.ctx.createBuffer(1, data.length, sr);
      if (b.copyToChannel) b.copyToChannel(data, 0); else b.getChannelData(0).set(data);
      c[key] = b;
    } catch (e) { /* the live synth plays instead */ }
    return c[key];
  },
  blip(whoId, ch, prog, question) {
    const c = ch.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const vowel = 'aeiou'.includes(c) ? c : 'aeiou'[(Math.random() * 5) | 0];
    const mul = (1 - prog * 0.1) * (question && prog > 0.7 ? 1.3 : 1);
    this.voice(whoId, vowel, { mul });
  },
  emote(whoId, expr, entering) {
    if (whoId === 'goblin') { if (entering) [0, 0.13, 0.26].forEach((d, i) => this.voice('goblin', 'e', { delay: d, mul: 1.25 - i * 0.08, dur: 0.09 })); return; }
    if (expr === 'scared') this.voice(whoId, 'a', { mul: 1.1, glide: 1.6, dur: 0.2, steady: true });
    else if (expr === 'think') this.voice(whoId, 'u', { mul: 0.95, glide: 0.82, dur: 0.32, vol: 0.8, steady: true });
    else if (entering) this.voice(whoId, 'o', { mul: 1.05, glide: 1.25, dur: 0.14, steady: true });
  }
};
/* iPhone: a phone call, Siri or another app's sound can leave the game's sound paused while the page stays on screen;
   the next touch wakes it up (unlock does nothing when the sound already runs) */
for (const t of ['touchend', 'pointerup', 'keydown']) addEventListener(t, () => { if (state.started) AudioSys.unlock(); }, true);
document.addEventListener('visibilitychange', () => {
  if (!AudioSys.ctx || !state.started) return;
  if (document.hidden) AudioSys.ctx.suspend().catch(() => {}); else AudioSys.ctx.resume().catch(() => {});
  for (const k in AudioSys.els) { const el = AudioSys.els[k]; if (k === AudioSys.theme && AudioSys.playing) { document.hidden ? el.pause() : el.play().catch(() => {}); } }
});
