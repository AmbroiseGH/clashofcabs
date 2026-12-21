/* Formulaire Clash of Cab's (décembre 2026)
   Une page à part du jeu : Pascale Matué guide la personne étape par étape, avec la voix, les sons et la musique du jeu.
   - Les réponses restent en brouillon sur l'appareil (localStorage, photos dans IndexedDB) jusqu'à l'envoi.
   - L'envoi écrit chaque morceau par une requête PUT dans la base Firebase (config.js) : vignettes, photos, fiche du
     trombinoscope, puis l'avis. Un envoi coupé reprend là où il s'était arrêté (les règles de la base n'acceptent que
     des fiches neuves : une fiche déjà écrite répond « refusé », ce qui veut dire « déjà là »).
   - Anonymat : un avis anonyme n'a ni nom, ni lien vers le trombinoscope, ni heure (seulement le jour), et la fiche du
     trombinoscope n'a aucune date. Rien ne permet de relier les deux. */
import { BASE, LIMITS, PHOTO } from './config.js';

const $ = (id) => document.getElementById(id);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const WIDE = matchMedia('(min-width: 980px)');
const NB = ' ';
/* espaces fines insécables du français avant ! ? : ; » et après « */
const fr = (s) => String(s).replace(/ ([!?:;»])/g, NB + '$1').replace(/« /g, '«' + NB);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);
const clean = (s) => String(s || '').replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').trim();
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const firstName = (n) => { const f = clean(n).split(/\s+/)[0] || ''; return f.charAt(0).toUpperCase() + f.slice(1); };

/* ---------------- mémoire de l'appareil ---------------- */
const LS = { draft: 'coc-form-v1-draft', job: 'coc-form-v1-job', sent: 'coc-form-v1-sent', sound: 'coc-form-sound', mine: 'coc-form-v1-mine' };
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* stockage plein ou interdit : tant pis pour le brouillon */ } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* rien */ } }
};
/* les photos du brouillon (trop lourdes pour localStorage) */
const IDB = {
  p: null,
  open() {
    if (this.p) return this.p;
    return (this.p = new Promise((res) => {
      try {
        const r = indexedDB.open('coc-form', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('photos');
        r.onsuccess = () => res(r.result); r.onerror = () => res(null); r.onblocked = () => res(null);
      } catch (e) { res(null); }
    }));
  },
  async run(mode, fn) {
    const db = await this.open(); if (!db) return null;
    return new Promise((res) => {
      try {
        const tx = db.transaction('photos', mode), st = tx.objectStore('photos'), out = fn(st);
        tx.oncomplete = () => res(out && 'result' in out ? out.result : true); tx.onerror = tx.onabort = () => res(null);
      } catch (e) { res(null); }
    });
  },
  save(list) { return this.run('readwrite', (st) => { st.clear(); list.forEach((p, i) => st.put(p, i)); }); },
  load() { return this.run('readonly', (st) => st.getAll()); },
  clear() { return this.run('readwrite', (st) => { st.clear(); }); }
};

/* ---------------- les réponses ---------------- */
const BLANK = { anon: null, name: '', played: null, note: 5, noteSet: false, avis: '', idees: '', bugs: '', devOk: true,
  trombi: null, tname: '', tnameOwn: false, pun: '', req: '', okImg: false, okOwn: false, okAge: false, okData: false };
const OKS = ['okImg', 'okOwn', 'okAge', 'okData'];
const allOk = () => OKS.every((k) => A[k] === true);
const A = { ...BLANK };
let photos = []; /* [{ full, thumb, w, h }] : JPEG en texte (data URL) */
const ORDER = ['who', 'played', 'avis', 'idees', 'bugs', 'trombi', 'recap'];
const steps = () => ORDER.filter((s) => s !== 'bugs' || A.played !== 'non');
const stepEl = (name) => document.querySelector(`.step[data-step="${name}"]`);
let cur = 'who', phase = 'splash', editing = false, sending = false;

/* ---------------- sons : effets du jeu, jingle, musique, voix de Pascale ---------------- */
const SFX = ['click', 'tick', 'swish', 'whoosh', 'coins', 'card_flip', 'new_card', 'error', 'chest_thud', 'reward', 'rev_legendary', 'deploy', 'surge', 'gems'];
const GAIN = { click: 0.55, tick: 0.42, swish: 0.55, whoosh: 0.5, coins: 0.5, deploy: 0.7, error: 0.75, chest_thud: 0.95, surge: 0.55, gems: 0.55, jingle: 0.75 };
const MUSIC = 0.2;
const Sound = {
  ctx: null, out: null, bus: {}, buf: {}, music: null, job: null, on: store.get(LS.sound) !== false,
  /* à appeler pendant un geste de la personne (sinon les navigateurs gardent le son coupé) */
  init() {
    if (this.ctx) { this.wake(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      const c = (this.ctx = new AC());
      this.out = c.createGain(); this.out.gain.value = this.on ? 1 : 0; this.out.connect(c.destination);
      for (const [k, v] of [['sfx', 0.62], ['voice', 0.8], ['music', 0]]) { const g = c.createGain(); g.gain.value = v; g.connect(this.out); this.bus[k] = g; }
      /* iPhone : un son vide joué pendant le geste débloque la sortie audio */
      const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(0);
      if (c.state !== 'running') c.resume().catch(() => {});
    } catch (e) { this.ctx = null; return; }
    this.load();
  },
  ready() { return !!(this.ctx && this.on && this.ctx.state === 'running'); },
  wake() { if (this.ctx && this.on && !document.hidden && this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); },
  decode(ab) {
    return new Promise((res) => { try { const p = this.ctx.decodeAudioData(ab, res, () => res(null)); if (p && p.then) p.then(res, () => res(null)); } catch (e) { res(null); } });
  },
  fetch(url) { return fetch(url).then((r) => (r.ok ? r.arrayBuffer() : null)).then((ab) => (ab ? this.decode(ab) : null)).catch(() => null); },
  /* environ 0,4 Mo d'effets, puis le jingle, puis la musique (0,76 Mo) : jamais bloquant, un son absent est juste muet */
  load() {
    if (this.job) return this.job;
    return (this.job = Promise.all(SFX.map((n) => this.fetch(`../assets/sfx/${n}.mp3`).then((b) => { if (b) this.buf[n] = b; })))
      .then(() => this.fetch('../assets/jingle.mp3')).then((b) => { if (b) this.buf.jingle = b; })
      .then(() => this.fetch('son/musique.mp3')).then((b) => { if (b) { this.buf.music = b; this.startMusic(); } }));
  },
  play(name, o = {}) {
    if (!this.ready() || !this.buf[name]) return;
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain();
    s.buffer = this.buf[name]; s.playbackRate.value = o.rate || 1;
    g.gain.value = (o.v === undefined ? 1 : o.v) * (GAIN[name] || 1);
    s.connect(g); g.connect(this.bus.sfx); s.start(c.currentTime + (o.at || 0));
  },
  startMusic() {
    if (this.music || !this.buf.music || !this.ctx || phase === 'splash') return;
    const s = this.ctx.createBufferSource(); s.buffer = this.buf.music; s.loop = true; s.connect(this.bus.music); s.start();
    this.music = s; this.level(MUSIC, 3);
  },
  level(v, sec = 0.6) {
    if (!this.ctx) return;
    const g = this.bus.music.gain, t = this.ctx.currentTime;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(v, t + sec);
  },
  jingle() {
    if (!this.ready() || !this.buf.jingle) return;
    this.level(0.03, 0.25); this.play('jingle');
    setTimeout(() => this.level(MUSIC, 2.5), 4300);
  },
  toggle() {
    this.on = !this.on; store.set(LS.sound, this.on);
    if (this.ctx) {
      const t = this.ctx.currentTime; this.out.gain.cancelScheduledValues(t); this.out.gain.setTargetAtTime(this.on ? 1 : 0, t, 0.04);
      if (this.on) { this.wake(); this.startMusic(); } else setTimeout(() => { if (!this.on && this.ctx) this.ctx.suspend().catch(() => {}); }, 300);
    }
    paintSound();
    if (this.on) setTimeout(() => this.play('click'), 60);
  }
};
function paintSound() {
  const b = $('sndBtn');
  b.setAttribute('aria-pressed', String(Sound.on));
  b.setAttribute('aria-label', Sound.on ? 'Couper le son' : 'Remettre le son');
  b.querySelector('use').setAttribute('href', Sound.on ? '#i-sound' : '#i-mute');
}
/* iPhone : un appel ou Siri peut laisser le son en pause, le geste suivant le réveille */
for (const ev of ['touchend', 'pointerup', 'keydown']) addEventListener(ev, () => Sound.wake(), true);
document.addEventListener('visibilitychange', () => {
  if (!Sound.ctx) return;
  if (document.hidden) Sound.ctx.suspend().catch(() => {}); else Sound.wake();
});

/* La voix de Pascale : celle du jeu (src/audio/audio.js, VOICES.mentor), des syllabes de charabia faites d'une onde
   en dents de scie passée dans deux filtres de voyelle. Chaque syllabe est calculée une fois en JavaScript, puis rejouée. */
const VOICE = { base: 255, fm: 1.18, spread: 0.14, dur: 0.085, vol: 0.55 };
const VOWELS = { a: [800, 1250], e: [470, 1900], i: [310, 2300], o: [480, 900], u: [330, 820] };
function sawTable(f0, sr) {
  const N = 2048, t = new Float32Array(N + 1), H = Math.max(1, Math.floor(sr / 2 / (f0 * 1.08)));
  for (let k = 1; k <= H; k++) { const a = (k % 2 ? 2 : -2) / (Math.PI * k), w = 2 * Math.PI * k / N; for (let i = 0; i < N; i++) t[i] += a * Math.sin(w * i); }
  let m = 0; for (let i = 0; i < N; i++) m = Math.max(m, Math.abs(t[i]));
  if (m > 0) for (let i = 0; i < N; i++) t[i] /= m;
  t[N] = t[0];
  return t;
}
function biquad(type, fr0, q, sr) {
  const w = 2 * Math.PI * Math.min(fr0, sr / 2 - 1) / sr, cs = Math.cos(w), sn = Math.sin(w);
  const al = type === 'lowpass' ? sn / (2 * Math.pow(10, q / 20)) : sn / (2 * q);
  const a0 = 1 + al, a1 = -2 * cs / a0, a2 = (1 - al) / a0;
  const b = type === 'lowpass' ? [(1 - cs) / 2 / a0, (1 - cs) / a0, (1 - cs) / 2 / a0] : [al / a0, 0, -al / a0];
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x) => { const y = b[0] * x + b[1] * x1 + b[2] * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
}
let SAW = null;
function renderSyllable(v, dur, sr) {
  const f0 = VOICE.base, n = Math.ceil(sr * (dur + 0.05)), out = new Float32Array(n);
  const tab = SAW || (SAW = sawTable(f0, sr)), N = tab.length - 1, stop = dur + 0.03;
  const bp1 = biquad('bandpass', v[0] * VOICE.fm, 4, sr), bp2 = biquad('bandpass', v[1] * VOICE.fm, 6, sr), lp = biquad('lowpass', 700 * VOICE.fm, 1, sr);
  const a = 0.012, h = dur * 0.5;
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let x = 0;
    if (t < stop) { const j = ph * N, j0 = j | 0; x = tab[j0] + (tab[j0 + 1] - tab[j0]) * (j - j0); ph += f0 / sr; ph -= Math.floor(ph); }
    const g = t < a ? 0.0001 * Math.pow(1e4, t / a) : t < h ? 1 : t < dur ? Math.pow(1e-4, (t - h) / (dur - h)) : 0.0001;
    out[i] = (bp1(x) + 0.7 * bp2(x) + 0.35 * lp(x)) * g;
  }
  return out;
}
const Voice = {
  bufs: {},
  buf(vowel, dur) {
    const k = vowel + dur; if (k in this.bufs) return this.bufs[k];
    let b = null;
    try {
      const c = Sound.ctx, data = renderSyllable(VOWELS[vowel] || VOWELS.a, dur, c.sampleRate);
      b = c.createBuffer(1, data.length, c.sampleRate); b.getChannelData(0).set(data);
    } catch (e) { b = null; }
    return (this.bufs[k] = b);
  },
  syl(vowel, o = {}) {
    if (!Sound.ready()) return;
    const c = Sound.ctx, b = this.buf(vowel, o.dur || VOICE.dur); if (!b) return;
    const t = c.currentTime + 0.004, f0 = VOICE.base * (o.mul || 1) * (1 + rand(-VOICE.spread, VOICE.spread) * (o.steady ? 0.2 : 1));
    const glide = o.glide || rand(0.9, 1.1), r = f0 / VOICE.base, s = c.createBufferSource(), g = c.createGain();
    s.buffer = b; s.playbackRate.setValueAtTime(r, t); s.playbackRate.linearRampToValueAtTime(r * glide, t + b.duration / r);
    g.gain.value = VOICE.vol * (o.vol || 1); s.connect(g); g.connect(Sound.bus.voice); s.start(t);
  },
  blip(ch, prog, question) {
    const c = ch.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    this.syl('aeiou'.includes(c) ? c : 'aeiou'[(Math.random() * 5) | 0], { mul: (1 - prog * 0.1) * (question && prog > 0.7 ? 1.3 : 1) });
  },
  emote(expr) {
    if (expr === 'scared') this.syl('a', { mul: 1.1, glide: 1.6, dur: 0.2, steady: true });
    else if (expr === 'think') this.syl('u', { mul: 0.95, glide: 0.82, dur: 0.32, vol: 0.8, steady: true });
    else this.syl('o', { mul: 1.05, glide: 1.25, dur: 0.14, steady: true });
  }
};

/* ---------------- Pascale qui parle (machine à écrire du jeu) ---------------- */
const Talk = {
  token: 0, finish: null, expr: 'happy', spoke: false,
  src(e) { return `../assets/${WIDE.matches ? '' : 'm/'}mentor_${e}.webp`; },
  face(e) {
    const img = $('pascale');
    if (e !== this.expr || !img.dataset.set) { this.expr = e; img.dataset.set = '1'; img.src = this.src(e); }
    img.classList.remove('bump'); void img.offsetWidth; img.classList.add('bump');
  },
  say(e, raw) {
    const text = fr(raw), my = ++this.token, b = $('bubble');
    if (e !== this.expr || !this.spoke) Voice.emote(e);
    this.spoke = true; this.face(e);
    $('sayLive').textContent = text;
    const said = b.querySelector('.typed'), rest = b.querySelector('.rest');
    b.classList.remove('done', 'talk'); void b.offsetWidth; b.classList.add('talk');
    let i = 0, acc = 0, last = performance.now(), letters = 0, shown = -1;
    const total = text.length, question = /\?\s*$/.test(text);
    const render = () => { if (i === shown) return; shown = i; said.textContent = text.slice(0, i); rest.textContent = text.slice(i); };
    const finish = () => { if (this.token !== my) return; i = total; render(); this.finish = null; b.classList.add('done'); };
    this.finish = finish; render();
    if (REDUCE) { finish(); return; }
    const step = (t) => {
      if (this.token !== my || this.finish !== finish) return;
      acc += Math.min(80, t - last); last = t;
      while (acc >= 0 && i < total) {
        const ch = text[i++];
        acc -= '.!?…'.includes(ch) ? 240 : ',;:'.includes(ch) ? 120 : 1000 / 46;
        if (/[A-Za-zÀ-ÿ]/.test(ch) && letters++ % 3 === 0) Voice.blip(ch, i / total, question);
      }
      render();
      if (i >= total) finish(); else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  },
  skip() { if (this.finish) this.finish(); }
};
WIDE.addEventListener?.('change', () => { $('pascale').src = Talk.src(Talk.expr); });

/* ce que dit Pascale */
const NOTE_WORD = ['Catastrophe', 'Très décevant', 'Très décevant', 'Bof', 'Bof', 'Moyen', 'Pas mal', 'Bien', 'Très bien', 'Excellent', 'Incroyable !'];
const NOTE_COLOR = ['#ff6b57', '#ff6b57', '#ff6b57', '#ffa53a', '#ffa53a', '#ffd43a', '#ffd43a', '#a6ec72', '#a6ec72', '#63f08f', '#63f08f'];
const SAY = {
  who: ['happy', 'Bonjour ! Je suis Pascale Matué, présidente de l’Ordre. Bienvenue dans le formulaire officiel de Clash of Cab’s ! Pour commencer : tu signes, ou tu restes anonyme ?'],
  whoAgain: ['happy', 'Tu signes, ou tu restes anonyme ? Les deux me vont très bien.'],
  anonNo: ['happy', 'Parfait ! Écris ton prénom et ton nom, je les inscris au tableau de l’Ordre.'],
  anonYes: ['think', 'Très bien, secret professionnel ! Personne ne saura que c’est toi, pas même moi.'],
  played: ['happy', 'Dis-moi tout : as-tu déjà joué à Clash of Cab’s ?'],
  playedOui: ['happy', 'Génial ! Alors, quelle note lui donnes-tu sur 10 ? Fais glisser l’étoile, et sois honnête : l’Ordre veille !'],
  playedEssaye: ['scared', 'Oh non… Le jeu t’a fait faux bond ? Tu pourras tout me raconter à l’étape des bugs.'],
  playedNon: ['happy', 'Pas de souci ! Ton avis et tes idées comptent quand même. Le jeu t’attend quand tu veux.'],
  notes: [
    [10, 'happy', 'Dix sur dix ?! Je fais graver ta note en lettres d’or sur la façade de l’Ordre !'],
    [9, 'happy', 'Waouh ! Je vais encadrer cette note dans mon bureau.'],
    [7, 'happy', 'Très belle note ! L’équipe va être ravie.'],
    [5, 'think', 'Pas mal, mais pas encore au sommet de sa forme. Dis-nous comment le muscler !'],
    [3, 'scared', 'Hmm, peut mieux faire… Tes conseils vont nous aider à le rééduquer !'],
    [0, 'scared', 'Aïe… Ça fait aussi mal qu’une entorse ! Raconte-moi ce qui n’a pas plu, on va soigner ça.']
  ],
  avis: {
    oui: ['think', 'Qu’est-ce qui t’a plu, ou déplu ? Les patients, les cotations, l’histoire, les personnages… Je veux tout savoir !'],
    essaye: ['think', 'Même si le jeu n’a pas voulu démarrer, dis-moi ce que tu en penses : l’idée, ce que tu en attends…'],
    non: ['think', 'Même sans y avoir joué, tu en as sûrement entendu parler. Qu’en penses-tu ?']
  },
  idees: ['happy', 'Place à ton imagination ! Une idée pour améliorer le jeu ? Même la plus folle, je la note.'],
  bugs: {
    oui: ['scared', 'Un bug, c’est comme une entorse : mieux vaut le signaler tôt ! Raconte-moi ce que tu faisais quand c’est arrivé.'],
    essaye: ['scared', 'Raconte-moi ce qui s’est passé quand tu as voulu jouer : j’envoie le coupable au cachot, avec Yan !']
  },
  trombi: ['happy', 'Et maintenant, le meilleur : deviens un personnage de Clash of Cab’s ! Envoie jusqu’à 3 photos de toi, l’équipe s’occupe du reste.'],
  trombiOui: ['happy', 'Excellent choix ! De face, avec une bonne lumière et ton plus beau sourire : le dessinateur va adorer.'],
  trombiNon: ['think', 'Pas de souci, ton visage reste top secret !'],
  photo1: ['happy', 'Magnifique ! Tu as déjà une tête de carte du Kinédex.'],
  photo3: ['happy', 'Trois photos ! Le dessinateur va être aux anges.'],
  pun: ['happy', 'Ha ha ! Celui-là, je le garde pour la prochaine réunion de l’Ordre.'],
  legalOk: ['happy', 'Tout est en règle ! L’Ordre valide ta candidature au Kinédex.'],
  recap: ['think', 'Je relis ton dossier avant de le tamponner… Vérifie que tout est juste, puis envoie-le !'],
  edit: ['think', 'Change ce que tu veux, puis reviens au récapitulatif.'],
  stamp: ['happy', 'Tamponné ! J’envoie tout ça au conseil de l’Ordre.'],
  oops: ['scared', 'Oups, quelque chose bloque… Tes réponses sont gardées sur ton appareil : tu pourras réessayer.'],
  err: {
    anon: ['think', 'Dis-moi d’abord si tu signes ou si tu restes anonyme.'],
    name: ['think', 'Il me manque ton prénom et ton nom pour le tableau de l’Ordre !'],
    played: ['think', 'Dis-moi d’abord si tu as joué au jeu.'],
    note: ['think', 'Il me manque ta note : fais glisser l’étoile !'],
    trombi: ['think', 'Alors, tu veux devenir un personnage du jeu, ou pas ?'],
    tname: ['think', 'Il me faut ton prénom et ton nom, sinon le dessinateur ne saura pas qui tu es !'],
    photos: ['think', 'Il me faut au moins une photo de toi pour créer ton personnage.'],
    consent: ['think', 'Il me faut tes 4 autorisations : c’est la loi, et l’Ordre ne plaisante pas avec ça !']
  }
};
const say = (line) => Talk.say(line[0], line[1]);

/* ---------------- petites choses ---------------- */
let toastT = 0;
function toast(msg, ms = 2800) {
  const t = $('toast'); t.textContent = fr(msg); t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms);
}
/* le type d'appareil, joint aux bugs si la personne le veut */
let DEVICE = (() => {
  const ua = navigator.userAgent || '', v = (re) => { const x = ua.match(re); return x ? x[1] : null; };
  const ios = ua.match(/OS (\d+)[_.](\d+)/);
  let os = 'Ordinateur', x;
  if (/iPhone/.test(ua)) os = 'iPhone' + (ios ? ` · iOS ${ios[1]}.${ios[2]}` : '');
  else if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) os = 'iPad' + (ios ? ` · iPadOS ${ios[1]}.${ios[2]}` : '');
  else if (/Android/.test(ua)) {
    const m = ua.match(/Android [\d.]+; ([^;)]+?)(?: Build[^;)]*)?\)/);
    os = 'Android' + ((x = v(/Android ([\d.]+)/)) ? ' ' + x : '') + (m && m[1].trim().length > 2 ? ' · ' + m[1].trim() : '');
  } else if (/Windows/.test(ua)) os = 'Windows';
  else if (/CrOS/.test(ua)) os = 'Chromebook';
  else if (/Macintosh/.test(ua)) os = 'Mac';
  else if (/Linux/.test(ua)) os = 'Linux';
  let br = 'navigateur';
  if (/Instagram/.test(ua)) br = 'Instagram';
  else if (/FBAN|FBAV|FB_IAB|FBIOS|MESSENGER/i.test(ua)) br = 'Messenger / Facebook';
  else if (/Snapchat/.test(ua)) br = 'Snapchat';
  else if ((x = v(/SamsungBrowser\/(\d+)/))) br = 'Samsung Internet ' + x;
  else if ((x = v(/Edg(?:A|iOS)?\/(\d+)/))) br = 'Edge ' + x;
  else if ((x = v(/OPR\/(\d+)/))) br = 'Opera ' + x;
  else if ((x = v(/(?:Firefox|FxiOS)\/(\d+)/))) br = 'Firefox ' + x;
  else if ((x = v(/CriOS\/(\d+)/))) br = 'Chrome ' + x;
  else if ((x = v(/Chrome\/(\d+)/))) br = 'Chrome ' + x;
  else if ((x = v(/Version\/([\d.]+).*Safari/))) br = 'Safari ' + x;
  else if (/Safari/.test(ua)) br = 'Safari';
  return `${os} · ${br} · écran ${screen.width}×${screen.height}`.slice(0, 160);
})();
/* Chrome cache la vraie version d'Android et le modèle dans son « user agent » : il les donne si on les demande */
try {
  navigator.userAgentData?.getHighEntropyValues(['model', 'platformVersion']).then((d) => {
    const ua = navigator.userAgentData;
    if (ua.platform === 'Android') {
      DEVICE = DEVICE.replace(/^Android[^·]*(· (?!Chrome|Edge|Samsung|Opera|Firefox|Instagram|Messenger|Snapchat)[^·]*)?/, `Android ${parseInt(d.platformVersion, 10) || ''}${d.model ? ' · ' + d.model : ''} `).replace(/\s+·/g, ' ·');
    } else if (ua.platform === 'Windows' && d.platformVersion) DEVICE = DEVICE.replace(/^Windows/, parseInt(d.platformVersion, 10) >= 13 ? 'Windows 11' : 'Windows 10');
    $('devName').textContent = DEVICE;
  }).catch(() => {});
} catch (e) { /* rien */ }

/* confettis aux couleurs du jeu */
const Confetti = {
  cv: $('confetti'), g: null, P: [], raf: 0, last: 0, d: 1,
  fit() { this.d = Math.min(2, devicePixelRatio || 1); this.cv.width = innerWidth * this.d; this.cv.height = innerHeight * this.d; },
  start() {
    if (!this.g) { this.g = this.cv.getContext('2d'); addEventListener('resize', () => { if (this.raf) this.fit(); }); }
    if (!this.raf) { this.fit(); this.cv.classList.add('on'); this.last = performance.now(); this.raf = requestAnimationFrame((t) => this.tick(t)); }
  },
  add(x, y, vx, vy) {
    const C = ['#ffd43a', '#8be35c', '#6fbcff', '#c59bff', '#ff7b6b', '#ffffff', '#ffa53a'];
    this.P.push({ x, y, vx, vy, a: rand(0, 6.3), va: rand(-9, 9), w: rand(6, 11), h: rand(9, 16), c: C[(Math.random() * C.length) | 0], t: 0, ttl: rand(2.4, 3.6), round: Math.random() < 0.22, wob: rand(0, 6.3) });
  },
  burst(x, y, n = 90, power = 1) {
    if (REDUCE) return;
    for (let i = 0; i < n; i++) { const an = rand(-Math.PI * 0.95, -Math.PI * 0.05), sp = rand(380, 900) * power; this.add(x, y, Math.cos(an) * sp, Math.sin(an) * sp); }
    this.start();
  },
  rain(n = 150) {
    if (REDUCE) return;
    for (let i = 0; i < n; i++) this.add(rand(0, innerWidth), rand(-innerHeight * 0.6, -20), rand(-60, 60), rand(80, 260));
    this.start();
  },
  tick(t) {
    const dt = Math.min(0.05, (t - this.last) / 1000), g = this.g, d = this.d, H = innerHeight;
    this.last = t;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.cv.width, this.cv.height);
    this.P = this.P.filter((p) => (p.t += dt) < p.ttl && p.y < H + 40);
    for (const p of this.P) {
      p.vy += 820 * dt; p.vx *= 1 - 1.6 * dt; p.vy *= 1 - 1.1 * dt; p.wob += 7 * dt;
      p.x += (p.vx + Math.sin(p.wob) * 40) * dt; p.y += p.vy * dt; p.a += p.va * dt;
      g.setTransform(d, 0, 0, d, p.x * d, p.y * d); g.rotate(p.a);
      g.globalAlpha = Math.min(1, (p.ttl - p.t) * 2); g.fillStyle = p.c;
      if (p.round) { g.beginPath(); g.arc(0, 0, p.w * 0.45, 0, 6.3); g.fill(); } else { const sy = Math.abs(Math.cos(p.wob)); g.fillRect(-p.w / 2, -p.h * sy / 2, p.w, p.h * sy + 0.5); }
    }
    g.globalAlpha = 1;
    if (this.P.length) this.raf = requestAnimationFrame((tt) => this.tick(tt));
    else { this.raf = 0; this.cv.classList.remove('on'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.cv.width, this.cv.height); }
  }
};
function burstFrom(el, n, power) { const r = el.getBoundingClientRect(); Confetti.burst(r.left + r.width / 2, r.top + r.height / 2, n, power); }

/* ---------------- les choix en tuiles ---------------- */
function paintChoices() {
  for (const b of $$('.opt')) b.setAttribute('aria-checked', String(A[b.dataset.field] === b.dataset.value));
  for (const g of $$('.opts')) g.classList.toggle('picked', !!g.querySelector('[aria-checked="true"]'));
  for (const r of $$('.reveal')) { const [f, v] = r.dataset.show.split('='); r.classList.toggle('on', A[f] === v); }
  $('anonNote').hidden = A.anon !== 'yes';
  $('avisLabel').textContent = fr(A.played === 'oui' ? 'Qu’as-tu pensé du jeu ?' : A.played === 'essaye' ? 'Même sans y avoir vraiment joué, qu’en penses-tu ?' : 'D’après ce que tu en sais, qu’en penses-tu ?');
}
function pick(field, value) {
  const was = A[field];
  A[field] = value;
  if (field === 'anon' && value === 'no' && !A.tnameOwn) { A.tname = A.name; $('tname').value = A.name; }
  if (field === 'anon' && value === 'yes' && !A.tnameOwn) { A.tname = ''; $('tname').value = ''; }
  paintChoices(); clearErr(field); paintNext(); preview();
  Sound.play('swish', { rate: 1.2 }); Sound.play('click', { rate: rand(0.97, 1.05) });
  if (was === value) return;
  if (field === 'anon') { say(value === 'no' ? SAY.anonNo : SAY.anonYes); if (value === 'no') setTimeout(() => { if (cur === 'who' && !A.name) $('name').focus({ preventScroll: true }); }, 380); }
  if (field === 'played') say(value === 'oui' ? SAY.playedOui : value === 'essaye' ? SAY.playedEssaye : SAY.playedNon);
  if (field === 'trombi') say(value === 'oui' ? SAY.trombiOui : SAY.trombiNon);
  if (field === 'played' && value === 'oui' && !A.noteSet) $('rate').classList.add('untouched');
  /* ce qui vient d'apparaître sous les tuiles est amené à l'écran */
  if (field === 'played' && value === 'oui') reveal($('rate'));
  if (field === 'trombi' && value === 'oui') reveal(clean(A.tname) ? $('slots') : $('tname'));
  saveSoon();
}
function reveal(el) {
  setTimeout(() => {
    const r = el.getBoundingClientRect(), nav = $('nav').getBoundingClientRect().top;
    if (r.top < 70 || r.bottom > nav - 8) el.scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth', block: 'center' });
  }, 380);
}
for (const b of $$('.opt')) {
  b.addEventListener('click', () => pick(b.dataset.field, b.dataset.value));
  /* flèches du clavier dans un groupe de choix, comme de vrais boutons radio */
  b.addEventListener('keydown', (e) => {
    const k = e.key; if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(k)) return;
    const all = $$('.opt', b.parentElement), i = all.indexOf(b), n = all[(i + (k === 'ArrowDown' || k === 'ArrowRight' ? 1 : -1) + all.length) % all.length];
    e.preventDefault(); n.focus(); n.click();
  });
}

/* ---------------- les champs ---------------- */
const TEXTS = { name: 'name', avis: 'avis', idees: 'idees', bugs: 'bugs', tname: 'tname', pun: 'pun', req: 'req' };
function paintCount(k) {
  const el = document.querySelector(`.count[data-count="${k}"]`); if (!el) return;
  const n = $(k).value.length, max = +$(k).maxLength || LIMITS.text;
  el.textContent = n ? `${n.toLocaleString('fr-FR')}${NB}/${NB}${max.toLocaleString('fr-FR')}` : '';
  el.style.color = n > max * 0.92 ? '#c0291b' : '';
}
for (const k in TEXTS) {
  const el = $(k);
  el.addEventListener('input', () => {
    A[k] = el.value;
    if (k === 'name' && !A.tnameOwn) { A.tname = el.value; $('tname').value = el.value; }
    if (k === 'tname') A.tnameOwn = el.value.trim() !== '' && el.value !== A.name;
    clearErr(k); paintCount(k); paintNext(); preview(); saveSoon();
  });
}
/* le jeu de mots fait rire Pascale (une fois) */
let punLaughed = false;
$('pun').addEventListener('change', () => { if (!punLaughed && clean(A.pun).length > 3) { punLaughed = true; say(SAY.pun); } });
$('devOk').addEventListener('change', () => { A.devOk = $('devOk').checked; Sound.play('tick'); saveSoon(); });
/* les 4 autorisations : le tampon « En règle » tombe quand tout est coché */
function paintLegal(anim) {
  for (const c of $$('[data-ok]')) c.checked = A[c.dataset.ok] === true;
  const st = $('lgStamp'), ok = allOk();
  st.classList.toggle('still', ok && !anim);
  if (!ok) st.classList.remove('on');
  else if (anim) { st.classList.remove('on'); void st.offsetWidth; st.classList.add('on'); }
  else st.classList.add('on');
}
for (const c of $$('[data-ok]')) c.addEventListener('change', () => {
  const was = allOk();
  A[c.dataset.ok] = c.checked; clearErr('consent');
  Sound.play(c.checked ? 'tick' : 'click', { rate: 0.9 });
  const now = allOk(); paintLegal(now && !was);
  if (now && !was) { Sound.play('chest_thud', { v: 0.55, at: 0.12 }); say(SAY.legalOk); }
  saveSoon();
});
$('devName').textContent = DEVICE;

/* débuts de phrases : ajoutés au texte d'un toucher */
for (const box of $$('.chips')) {
  box.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip'); if (!chip) return;
    const f = $(box.dataset.for), add = chip.textContent.replace(/ /g, ' ').replace(/ +$/, ' ');
    const before = f.value.replace(/\s+$/, '');
    if ((before ? before.length + 1 : 0) + add.length > f.maxLength) { toast('Le texte est déjà bien rempli !'); return; }
    f.value = before ? `${before}\n${add}` : add;
    f.dispatchEvent(new Event('input'));
    chip.classList.add('used'); Sound.play('tick', { rate: rand(1, 1.15) });
    f.focus({ preventScroll: false }); const end = f.value.length; try { f.setSelectionRange(end, end); } catch (err) { /* rien */ }
    if (f.tagName === 'TEXTAREA') f.scrollTop = f.scrollHeight;
  });
}

/* ---------------- la note sur 10 ---------------- */
const note = $('note'), rate = $('rate');
$('rate').querySelector('.ticks').innerHTML = Array.from({ length: 11 }, (_, i) => `<button type="button" data-v="${i}" tabindex="-1" aria-hidden="true">${i}</button>`).join('');
function paintNote(pop) {
  const v = A.note, num = $('noteNum');
  rate.classList.toggle('untouched', !A.noteSet);
  note.value = String(v);
  note.style.setProperty('--p', `calc(22px + (100% - 44px) * ${v / 10})`);
  if (!A.noteSet) { num.textContent = '?'; num.style.removeProperty('--c'); $('noteWord').textContent = fr('Fais glisser l’étoile'); note.setAttribute('aria-valuetext', 'pas encore notée'); }
  else { num.textContent = String(v); num.style.setProperty('--c', NOTE_COLOR[v]); $('noteWord').textContent = fr(NOTE_WORD[v]); note.setAttribute('aria-valuetext', `${v} sur 10, ${NOTE_WORD[v].replace(' !', '')}`); }
  for (const b of $$('button', rate.querySelector('.ticks'))) b.classList.toggle('on', A.noteSet && +b.dataset.v === v);
  if (pop) { num.classList.remove('pop'); void num.offsetWidth; num.classList.add('pop'); }
}
let noteT = 0, lastSaid = -1;
function setNote(v, user) {
  v = Math.max(0, Math.min(10, Math.round(v)));
  const changed = v !== A.note || !A.noteSet;
  A.note = v; A.noteSet = true; clearErr('note'); paintNote(changed);
  if (user && changed) Sound.play('tick', { rate: 0.8 + v * 0.06 });
  saveSoon();
}
/* Pascale réagit à la note une fois qu'on la lâche */
function reactNote() {
  clearTimeout(noteT);
  noteT = setTimeout(() => {
    const v = A.note; if (!A.noteSet || v === lastSaid) return;
    lastSaid = v;
    const line = SAY.notes.find((l) => v >= l[0]); say([line[1], line[2]]);
    if (v === 10) { Sound.play('rev_legendary', { v: 0.55 }); burstFrom($('noteNum'), 120, 1.1); }
    else if (v === 9) { Sound.play('gems'); burstFrom($('noteNum'), 50, 0.8); }
  }, 450);
}
note.addEventListener('input', () => setNote(+note.value, true));
note.addEventListener('change', reactNote);
/* toucher l'étoile sans la bouger valide quand même la note affichée */
note.addEventListener('pointerup', () => { if (!A.noteSet) { setNote(+note.value, true); reactNote(); } });
note.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !A.noteSet) { e.preventDefault(); setNote(+note.value, true); reactNote(); } });
rate.querySelector('.ticks').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; setNote(+b.dataset.v, true); reactNote(); });

/* ---------------- les photos du trombinoscope ---------------- */
function loadImage(url) {
  return new Promise((res, rej) => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = () => rej(new Error('lecture')); im.src = url; });
}
/* réduit par moitiés successives (plus net qu'en une fois), puis JPEG ; repeint sur du blanc (photos transparentes) */
function encode(img, W, H, max, q) {
  const k = Math.min(1, max / Math.max(W, H)), w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k));
  let src = img, sw = W, sh = H;
  const tmp = [];
  while (sw > w * 2.2) {
    const c = document.createElement('canvas'); c.width = Math.round(sw / 2); c.height = Math.round(sh / 2);
    const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height);
    tmp.push(c); src = c; sw = c.width; sh = c.height;
  }
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, w, h);
  const out = c.toDataURL('image/jpeg', q);
  for (const t of [...tmp, c]) { t.width = 0; t.height = 0; }
  return { url: out, w, h };
}
/* Une photo devient deux JPEG : la photo (1920 px au plus) et sa vignette (360 px). Le JPEG refait ici ne garde
   aucune donnée cachée de la photo d'origine (lieu GPS, appareil…). */
async function makePhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url), W = img.naturalWidth, H = img.naturalHeight;
    if (!W || !H) throw new Error('vide');
    let full = encode(img, W, H, PHOTO.max, PHOTO.q);
    for (const [m, q] of [[PHOTO.max, 0.78], [1600, 0.76], [1280, 0.72], [1024, 0.7]]) { if (full.url.length <= PHOTO.len) break; full = encode(img, W, H, m, q); }
    if (full.url.length > PHOTO.len) throw new Error('lourde');
    let thumb = encode(img, W, H, PHOTO.thumb, PHOTO.tq);
    if (thumb.url.length > PHOTO.tlen) thumb = encode(img, W, H, 260, 0.7);
    return { full: full.url, thumb: thumb.url, w: full.w, h: full.h, small: Math.max(W, H) < 500 };
  } finally { URL.revokeObjectURL(url); }
}
let fresh = -1;
const card = (src, alt, name) => `<div class="kx-card"><div class="kx-photo"><img alt="${esc(alt)}" src="${src}"></div><img class="kx-frame" src="img/cadre-kinedex.webp" alt="" width="584" height="694">${name ? `<span class="kx-name"><b>${esc(name)}</b></span>` : ''}</div>`;
function paintSlots() {
  const box = $('slots'), busy = $$('.slot.busy', box).map((s) => +s.dataset.i);
  box.innerHTML = [0, 1, 2].map((i) => {
    const p = photos[i];
    if (p) return `<div class="slot filled" data-i="${i}">${card(p.thumb, `Ta photo ${i + 1}`)}<button type="button" class="s-x" data-i="${i}" aria-label="Retirer la photo ${i + 1}"><svg><use href="#i-x"/></svg></button></div>`;
    const icon = i === photos.length ? 'i-camera' : 'i-plus';
    return `<button type="button" class="slot${busy.includes(i) ? ' busy' : ''}" data-i="${i}" aria-label="Ajouter une photo"><span class="s-empty"><svg><use href="#${icon}"/></svg><b>Photo ${i + 1}</b></span></button>`;
  }).join('');
  $$('.slot.filled .kx-card', box).forEach((c, i) => { if (i !== fresh) c.style.animation = 'none'; });
  fresh = -1;
  preview();
}
function preview() {
  const pv = $('kxPreview'), img = pv.querySelector('.kx-photo img'), p = photos[0];
  if (p) { if (img.getAttribute('src') !== p.full) img.src = p.full; } else img.removeAttribute('src');
  pv.classList.toggle('shine', !!p);
  pv.querySelector('.kx-name b').textContent = clean(A.pun) || clean(A.tname) || 'Ton nom ici';
}
$('slots').addEventListener('click', (e) => {
  const x = e.target.closest('.s-x');
  if (x) {
    photos.splice(+x.dataset.i, 1); paintSlots(); IDB.save(photos); saveSoon();
    Sound.play('click', { rate: 0.8 }); toast('Photo retirée'); return;
  }
  const s = e.target.closest('button.slot'); if (!s || s.classList.contains('busy')) return;
  Sound.play('click'); $('file').value = ''; $('file').click();
});
$('file').addEventListener('change', async () => {
  const all = Array.from($('file').files || []), room = LIMITS.photos - photos.length, files = all.slice(0, room);
  if (!files.length) return;
  if (all.length > room) toast(room === 1 ? 'Il ne restait qu’une place : j’ai gardé la première photo.' : `Il restait ${room} places : j’ai gardé les ${room} premières photos.`, 3600);
  clearErr('photos');
  let added = 0, small = false;
  for (const f of files) {
    const i = photos.length, slot = document.querySelector(`#slots .slot[data-i="${i}"]`);
    if (slot) slot.classList.add('busy');
    try {
      const p = await makePhoto(f); photos.push(p); added++; small = small || p.small;
      fresh = i; paintSlots(); Sound.play('card_flip'); Sound.play('new_card', { v: 0.5, at: 0.12 });
    } catch (err) {
      if (slot) slot.classList.remove('busy');
      Sound.play('error');
      toast(err.message === 'lourde' ? 'Cette photo est trop lourde, même réduite. Essaie une autre photo.' : 'Je n’arrive pas à lire cette photo. Essaie une photo au format JPG ou PNG (ou une capture d’écran).', 4200);
    }
  }
  if (!added) return;
  IDB.save(photos); saveSoon();
  if (small) toast('Cette photo est petite : le dessinateur aimera une photo plus grande, si tu en as une.', 4200);
  if (photos.length === LIMITS.photos) say(SAY.photo3);
  else if (photos.length === added) say(SAY.photo1);
  const prev = $('kxPreview'); if (photos.length && prev.offsetParent) setTimeout(() => { prev.classList.remove('shine'); void prev.offsetWidth; prev.classList.add('shine'); }, 50);
});

/* ---------------- erreurs ---------------- */
function clearErr(k) {
  const e = document.querySelector(`.f-err[data-err="${k}"]`); if (e) e.textContent = '';
  const f = $(k); if (f && f.classList) f.classList.remove('bad');
}
function validate(name, quiet) {
  const errs = [];
  if (name === 'who') {
    if (!A.anon) errs.push(['anon', 'Choisis une des deux réponses.']);
    else if (A.anon === 'no' && clean(A.name).length < 2) errs.push(['name', 'Écris ton prénom et ton nom.']);
  } else if (name === 'played') {
    if (!A.played) errs.push(['played', 'Choisis une des trois réponses.']);
    else if (A.played === 'oui' && !A.noteSet) errs.push(['note', 'Fais glisser l’étoile pour donner ta note.']);
  } else if (name === 'trombi') {
    if (!A.trombi) errs.push(['trombi', 'Choisis une des deux réponses.']);
    else if (A.trombi === 'oui') {
      if (clean(A.tname).length < 2) errs.push(['tname', 'Écris ton prénom et ton nom.']);
      if (!photos.length) errs.push(['photos', 'Ajoute au moins une photo de toi.']);
      if (!allOk()) errs.push(['consent', 'Coche les 4 autorisations pour devenir un personnage. Tu ne veux pas ? Choisis « Non merci » plus haut.']);
    }
  }
  if (quiet || !errs.length) return !errs.length;
  for (const [k, msg] of errs) {
    const e = document.querySelector(`.f-err[data-err="${k}"]`);
    if (e) { e.textContent = fr(msg); e.classList.remove('shake'); void e.offsetWidth; e.classList.add('shake'); }
    const f = $(k); if (f && ((f.tagName === 'INPUT' || f.tagName === 'TEXTAREA') && f.type !== 'checkbox' && f.type !== 'range' || k === 'consent')) f.classList.add('bad');
  }
  const [k0] = errs[0], f0 = $(k0), target = f0 && f0.offsetParent ? f0 : document.querySelector(`.f-err[data-err="${k0}"]`);
  const st = stepEl(name); st.classList.remove('shake', 'back'); void st.offsetWidth; st.classList.add('shake');
  if (target) {
    target.scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth', block: 'center' });
    if (f0 && (f0.tagName === 'INPUT' && f0.type === 'text')) setTimeout(() => f0.focus({ preventScroll: true }), 350);
  }
  Sound.play('error'); say(SAY.err[k0]);
  return false;
}

/* ---------------- navigation entre les étapes ---------------- */
function paintNext() {
  const lbl = $('nextLabel'), use = $('nextBtn').querySelector('use');
  let t = 'Continuer', icon = '#i-right';
  if (cur === 'recap') { t = 'Envoyer mon dossier'; icon = '#i-check'; }
  else if (editing) t = 'Retour au récapitulatif';
  else if (['avis', 'idees', 'bugs'].includes(cur) && !clean(A[cur])) t = 'Passer';
  lbl.textContent = t; use.setAttribute('href', icon);
  $('nextBtn').classList.toggle('btn-yellow', cur === 'recap'); $('nextBtn').classList.toggle('btn-green', cur !== 'recap');
}
function paintXp(done) {
  const list = steps(), i = list.indexOf(cur), total = list.length;
  const p = done ? 100 : Math.round(((i + 1) / (total + 1)) * 100);
  $('xpFill').style.setProperty('--w', p + '%');
  $('xpNum').textContent = done ? '★' : String(i + 1);
  $('xpLabel').textContent = done ? 'Formulaire envoyé !' : cur === 'recap' ? 'Dernière étape' : `Étape ${i + 1} sur ${total}`;
  $('top').querySelector('.xp').setAttribute('aria-valuenow', String(p));
}
function lineFor(name) {
  if (name === 'who') return Talk.spoke ? SAY.whoAgain : SAY.who;
  if (name === 'played') {
    const f = A.anon === 'no' ? firstName(A.name) : '';
    return f ? ['happy', `Enchantée, ${f} ! ${SAY.played[1]}`] : SAY.played;
  }
  if (name === 'avis') return SAY.avis[A.played] || SAY.avis.oui;
  if (name === 'bugs') return SAY.bugs[A.played] || SAY.bugs.oui;
  return SAY[name];
}
function show(name, dir = 1, quietLine) {
  const list = steps(); if (!list.includes(name)) name = list[0];
  cur = name;
  if (name === 'recap') { editing = false; buildRecap(); }
  for (const el of $$('.step')) el.hidden = el.dataset.step !== name;
  const el = stepEl(name), i = list.indexOf(name);
  el.classList.remove('back', 'shake'); void el.offsetWidth; if (dir < 0) el.classList.add('back');
  const n = el.querySelector('.b-title .n'); if (n) n.textContent = String(i + 1);
  $('backBtn').style.visibility = i === 0 ? 'hidden' : 'visible';
  $('stamp').classList.remove('slam');
  paintXp(); paintNext();
  if (!quietLine) say(editing ? SAY.edit : lineFor(name));
  scrollTo({ top: 0, behavior: REDUCE ? 'auto' : 'smooth' });
  const h = el.querySelector('h2'); h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true });
  saveSoon();
}
function go(name, dir) { history.pushState({ coc: name }, ''); show(name, dir); }
/* des étoiles d'XP filent du bouton vers la jauge du haut */
function stars() {
  const from = $('nextBtn').getBoundingClientRect(), to = $('xpNum').getBoundingClientRect();
  if (!REDUCE) {
    for (let k = 0; k < 3; k++) {
      const s = document.createElement('span'), x = from.left + from.width / 2 + (k - 1) * 34, y = from.top + 6;
      s.className = 'xp-float'; s.innerHTML = '<img src="../assets/kxxp.webp" alt="">';
      s.style.left = x + 'px'; s.style.top = y + 'px';
      s.style.setProperty('--dx', `calc(-50% + ${Math.round(to.left + to.width / 2 - x)}px)`);
      s.style.setProperty('--dy', `${Math.round(to.top + to.height / 2 - y - 13)}px`);
      s.style.animationDelay = k * 0.07 + 's';
      s.addEventListener('animationend', () => s.remove()); document.body.append(s);
    }
  }
  setTimeout(() => {
    const st = document.querySelector('.xp-star'); st.classList.remove('bump'); void st.offsetWidth; st.classList.add('bump');
    Sound.play('coins', { v: 0.6 });
  }, REDUCE ? 0 : 820);
}
function next() {
  if (phase !== 'flow' || sending) return;
  Talk.skip();
  if (cur === 'recap') { submit(); return; }
  if (!validate(cur)) return;
  const list = steps(), target = editing ? 'recap' : list[list.indexOf(cur) + 1];
  Sound.play('whoosh', { rate: 1.1 });
  stars();
  go(target, 1);
}
$('form').addEventListener('submit', (e) => { e.preventDefault(); next(); });
$('backBtn').addEventListener('click', () => {
  if (sending) return;
  Sound.play('click', { rate: 0.82, v: 0.8 });
  if (history.state && history.state.coc) history.back();
  else { const list = steps(), i = list.indexOf(cur); if (i > 0) show(list[i - 1], -1); }
});
window.addEventListener('popstate', (e) => {
  if (!$('pv').hidden) { Pv.close(true); return; }
  const s = e.state && e.state.coc;
  if (sending) { history.pushState({ coc: cur }, ''); return; }
  if (phase === 'done' || !s) { showSplash(); return; }
  const list = steps();
  if (phase === 'splash') { begin(s); return; }
  show(s, list.indexOf(s) < list.indexOf(cur) ? -1 : 1);
});
$('bubble').addEventListener('click', () => Talk.skip());
$('bubble').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); Talk.skip(); } });
$('sndBtn').addEventListener('click', () => { Sound.init(); Sound.toggle(); });


/* ---------------- tes données et tes droits ; demande de retrait ---------------- */
const Pv = {
  from: null,
  open(panel, opts = {}) {
    const box = $('pv'), first = box.hidden;
    if (first) {
      Pv.from = document.activeElement;
      history.pushState({ ...(history.state || {}), pv: 1 }, '');
      box.hidden = false; document.body.style.overflow = 'hidden';
      $('app').inert = true; $('top').inert = true;
      Sound.play('swish', { rate: 1.1 });
    } else Sound.play('click');
    for (const p of $$('.pv-panel', box)) p.hidden = p.dataset.panel !== panel;
    if (panel === 'ask') Ask.prepare(opts.what);
    const at = opts.at && $(opts.at);
    box.scrollTop = 0;
    if (at) setTimeout(() => at.scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth', block: 'start' }), first ? 380 : 50);
    $$('.pv-panel', box).find((p) => !p.hidden).querySelector('h2').setAttribute('tabindex', '-1');
    $$('.pv-panel', box).find((p) => !p.hidden).querySelector('h2').focus({ preventScroll: true });
  },
  close(fromHistory) {
    const box = $('pv'); if (box.hidden) return;
    if (!fromHistory && history.state && history.state.pv) { history.back(); return; }
    box.hidden = true; document.body.style.overflow = '';
    $('app').inert = false; $('top').inert = false;
    Sound.play('click', { rate: 0.9 });
    if (Pv.from && Pv.from.focus) Pv.from.focus({ preventScroll: true });
  }
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-pv]');
  if (b) { e.preventDefault(); Sound.init(); Pv.open(b.dataset.pv, { what: b.dataset.what, at: b.dataset.at }); return; }
  if (e.target.closest('[data-pv-close]') || e.target === $('pv')) Pv.close();
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('pv').hidden) Pv.close(); });

const Ask = {
  what: '',
  mine: () => (store.get(LS.mine) || []).filter((m) => m && (m.tr || m.fb)),
  prepare(what) {
    $('askErr').textContent = '';
    for (const k of ['askName', 'askWhat', 'askMsg']) clearErr(k);
    const mine = Ask.mine(), last = mine[mine.length - 1];
    if (!clean($('askName').value)) $('askName').value = (last && last.name) || clean(A.tname) || clean(A.name);
    $('askMine').hidden = !mine.length;
    if (what) Ask.pick(what, true);
  },
  pick(what, quiet) {
    Ask.what = what;
    for (const b of $$('.pv-what')) b.setAttribute('aria-checked', String(b.dataset.what === what));
    $('askMsgOpt').textContent = what === 'autre' ? '(obligatoire)' : '(facultatif)';
    clearErr('askWhat'); if (!quiet) Sound.play('tick');
  },
  reset() { Ask.what = ''; $('askForm').reset(); for (const b of $$('.pv-what')) b.setAttribute('aria-checked', 'false'); $('askMsgOpt').textContent = '(facultatif)'; }
};
$('askWhat').addEventListener('click', (e) => { const b = e.target.closest('.pv-what'); if (b) Ask.pick(b.dataset.what); });
$('askWhat').addEventListener('keydown', (e) => {
  const list = $$('.pv-what'), i = list.indexOf(document.activeElement); if (i < 0) return;
  const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return;
  e.preventDefault(); const n = list[(i + d + list.length) % list.length]; n.focus(); Ask.pick(n.dataset.what);
});
for (const k of ['askName', 'askMsg']) $(k).addEventListener('input', () => clearErr(k));
$('askForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = clean($('askName').value), msg = clean($('askMsg').value), contact = clean($('askContact').value);
  const errs = [];
  if (name.length < 2) errs.push(['askName', 'Écris ton prénom et ton nom.']);
  if (!Ask.what) errs.push(['askWhat', 'Choisis ce que tu veux.']);
  if (Ask.what === 'autre' && msg.length < 2) errs.push(['askMsg', 'Écris ta demande en quelques mots.']);
  if (errs.length) {
    for (const [k, m] of errs) { const el = document.querySelector(`.f-err[data-err="${k}"]`); el.textContent = fr(m); el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
    const f = $(errs[0][0]); f.scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth', block: 'center' }); if (f.tagName !== 'DIV') f.focus({ preventScroll: true });
    Sound.play('error'); return;
  }
  if (!navigator.onLine) { $('askErr').textContent = fr('Pas de connexion internet pour le moment : réessaie dès que tu as du réseau.'); Sound.play('error'); return; }
  const mine = Ask.mine(), rec = { v: 1, name: name.slice(0, 80), what: Ask.what, t: { '.sv': 'timestamp' } };
  if (msg) rec.msg = msg.slice(0, 1000);
  if (contact) rec.contact = contact.slice(0, 120);
  const ids = (k) => mine.map((m) => m[k]).filter((x) => typeof x === 'string' && /^[a-z0-9]{12,24}$/.test(x)).slice(-5).join(' ');
  if (ids('tr')) rec.tr = ids('tr');
  if (ids('fb')) rec.fb = ids('fb');
  const btn = $('askSend'), label = btn.querySelector('span');
  btn.disabled = true; label.textContent = 'Envoi…'; $('askErr').textContent = '';
  const code = await put(`ret/${rid()}`, JSON.stringify(rec));
  btn.disabled = false; label.textContent = 'Envoyer ma demande';
  if (code !== 200) {
    $('askErr').textContent = fr(code === -1 || code === 0 ? 'La demande n’est pas partie : la connexion a lâché. Réessaie dans un instant.' : 'La base a refusé la demande. Réessaie dans un moment.');
    Sound.play('error'); return;
  }
  Ask.reset(); Sound.play('reward');
  for (const p of $$('.pv-panel')) p.hidden = p.dataset.panel !== 'sent';
  $('pv').scrollTop = 0;
});

/* ---------------- récapitulatif ---------------- */
function buildRecap() {
  const it = (k, v, step, extra = '') => `<div class="r-item"><span class="r-k">${k}</span><div class="r-v${v ? '' : ' empty'}">${v || 'Rien d’écrit'}</div>${extra}<button type="button" class="r-edit" data-go="${step}" aria-label="Modifier : ${esc(k)}"><svg><use href="#i-pen"/></svg></button></div>`;
  const txt = (s) => esc(fr(clean(s)));
  const rows = [];
  rows.push(it('Toi', A.anon === 'yes' ? '<svg class="t-ico"><use href="#i-lock"/></svg>Anonyme' : txt(A.name), 'who'));
  const played = { oui: 'Oui', essaye: 'J’ai essayé, mais ça n’a pas marché', non: 'Pas encore' }[A.played] || '';
  const stars = A.played === 'oui' && A.noteSet ? `<br><span class="r-stars" aria-hidden="true">${'★'.repeat(A.note)}${'☆'.repeat(10 - A.note)}</span><br><b>${A.note}${NB}/${NB}10</b> · ${esc(fr(NOTE_WORD[A.note]))}` : '';
  rows.push(it('As-tu joué ?', esc(fr(played)) + stars, 'played'));
  rows.push(it('Ton avis', txt(A.avis), 'avis'));
  rows.push(it('Tes idées', txt(A.idees), 'idees'));
  if (A.played !== 'non') rows.push(it('Bugs', txt(A.bugs) + (A.devOk && clean(A.bugs) ? `<br><small class="r-dev">${esc(DEVICE)}</small>` : ''), 'bugs'));
  if (A.trombi === 'oui') {
    const extra = `<div class="r-photos">${photos.map((p, i) => card(p.thumb, `Photo ${i + 1}`)).join('')}</div>`;
    const lines = [txt(A.tname)];
    if (clean(A.pun)) lines.push(`Jeu de mots${NB}: <b>${txt(A.pun)}</b>`);
    if (clean(A.req)) lines.push(`Demandes${NB}: ${txt(A.req)}`);
    if (allOk()) lines.push(`<span class="r-ok"><svg><use href="#i-shield"/></svg>Les 4 autorisations sont données</span>`);
    rows.push(it('Trombinoscope', lines.join('<br>'), 'trombi', extra));
  } else rows.push(it('Trombinoscope', 'Non merci', 'trombi'));
  $('recap').innerHTML = rows.join('');
}
$('recap').addEventListener('click', (e) => {
  const b = e.target.closest('.r-edit'); if (!b || sending) return;
  Sound.play('click'); editing = true; go(b.dataset.go, -1);
});

/* ---------------- brouillon ---------------- */
let saveT = 0;
function save() { if (phase === 'done') return; store.set(LS.draft, { v: 1, A: { ...A }, step: cur, at: Date.now() }); }
function saveSoon() { clearTimeout(saveT); saveT = setTimeout(save, 400); }
addEventListener('pagehide', () => { if (phase === 'flow') save(); });
function fill() {
  for (const k in TEXTS) { $(k).value = A[k] || ''; paintCount(k); }
  $('devOk').checked = A.devOk !== false; paintLegal(false);
  paintChoices(); paintNote(false); preview();
}
function restore() {
  const d = store.get(LS.draft); if (!d || d.v !== 1 || !d.A) return null;
  for (const k in BLANK) if (k in d.A && typeof d.A[k] === typeof BLANK[k] || (BLANK[k] === null && typeof d.A[k] === 'string')) A[k] = d.A[k];
  fill();
  return d;
}
function hasDraft(d) { return !!d && (d.step !== 'who' || !!A.anon || !!A.name); }
async function resetAll() {
  Object.assign(A, BLANK); photos = []; punLaughed = false; lastSaid = -1; editing = false;
  store.del(LS.draft); store.del(LS.job); await IDB.clear();
  for (const c of $$('.chip.used')) c.classList.remove('used');
  fill(); paintSlots(); cur = 'who';
}

/* ---------------- envoi ---------------- */
/* la version (date) du texte des autorisations qu'on a coché, gardée avec la fiche comme preuve de l'accord */
const LEGAL_VERSION = $('legal').dataset.version;
const rid = () => { const a = new Uint8Array(18); crypto.getRandomValues(a); return Array.from(a, (x) => 'abcdefghijklmnopqrstuvwxyz0123456789'[x % 36]).join(''); };
function hash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); }
function records(job) {
  const named = A.anon === 'no', trombi = A.trombi === 'oui';
  const fb = { v: 1, anon: !named, played: A.played };
  if (named) { fb.name = clean(A.name).slice(0, LIMITS.name); fb.t = { '.sv': 'timestamp' }; }
  else fb.t = Math.floor(Date.now() / 864e5) * 864e5; /* un avis anonyme ne garde que le jour */
  if (A.played === 'oui') fb.note = A.note;
  for (const k of ['avis', 'idees']) if (clean(A[k])) fb[k] = clean(A[k]).slice(0, LIMITS.text);
  if (A.played !== 'non' && clean(A.bugs)) fb.bugs = clean(A.bugs).slice(0, LIMITS.text);
  if (A.played !== 'non' && A.devOk && (clean(A.bugs) || A.played === 'essaye')) fb.dev = DEVICE;
  if (named && trombi) fb.tr = job.tr;
  const parts = [];
  if (trombi) {
    const tr = { v: 1, name: clean(A.tname).slice(0, LIMITS.name), n: photos.length, ok: true, lg: LEGAL_VERSION };
    if (clean(A.pun)) tr.pun = clean(A.pun).slice(0, LIMITS.pun);
    if (clean(A.req)) tr.req = clean(A.req).slice(0, LIMITS.req);
    photos.forEach((p, i) => parts.push({ k: `trt${i}`, path: `trt/${job.tr}/${i}`, body: JSON.stringify(p.thumb), msg: 'Je prépare ta fiche du trombinoscope…' }));
    photos.forEach((p, i) => parts.push({ k: `trp${i}`, path: `trp/${job.tr}/${i}`, body: JSON.stringify(p.full), msg: photos.length > 1 ? `J’envoie ta photo ${i + 1} sur ${photos.length} au dessinateur…` : 'J’envoie ta photo au dessinateur…' }));
    parts.push({ k: 'tr', path: `tr/${job.tr}`, body: JSON.stringify(tr), msg: 'Je range ta fiche dans le trombinoscope…' });
  }
  parts.push({ k: 'fb', path: `fb/${job.fb}`, body: JSON.stringify(fb), msg: 'Je transmets tes réponses au conseil de l’Ordre…', fb });
  return parts;
}
function put(path, body, onProgress) {
  return new Promise((resolve) => {
    const x = new XMLHttpRequest();
    x.open('PUT', `${BASE}/${path}.json`);
    x.timeout = body.length > 200000 ? 240000 : 30000;
    if (onProgress && x.upload) x.upload.onprogress = (e) => { if (e.lengthComputable && e.total) onProgress(e.loaded / e.total); };
    x.onload = () => resolve(x.status);
    x.onerror = () => resolve(0);
    x.ontimeout = () => resolve(-1);
    try { x.send(body); } catch (e) { resolve(0); }
  });
}
function sendUI(on) {
  $('sending').hidden = !on;
  document.body.style.overflow = on ? 'hidden' : '';
}
function sendState(title, txt, pct, expr) {
  if (title) $('sendTitle').textContent = fr(title);
  if (txt) $('sendTxt').textContent = fr(txt);
  if (pct !== undefined) { const p = Math.max(0, Math.min(100, pct)); $('sendFill').style.setProperty('--w', p + '%'); $('sendPct').textContent = `${Math.floor(p)}${NB}%`; }
  if (expr) { const src = `../assets/m/mentor_${expr}.webp`; if (!$('sendPascale').src.endsWith(src.slice(2))) $('sendPascale').src = src; }
}
async function submit() {
  if (sending) return;
  for (const s of steps()) {
    if (s !== 'recap' && !validate(s, true)) { go(s, -1); setTimeout(() => validate(s), 450); return; }
  }
  sending = true;
  const st = $('stamp'); st.classList.remove('slam'); void st.offsetWidth; st.classList.add('slam');
  Sound.play('chest_thud'); say(SAY.stamp);
  setTimeout(() => { const p = stepEl('recap'); p.classList.remove('shake', 'back'); void p.offsetWidth; p.classList.add('shake'); }, 260);
  await wait(REDUCE ? 200 : 1000);
  sendUI(true); $('sendErr').hidden = true;
  sendState('Envoi de ton dossier…', 'Je transmets tout au conseil de l’Ordre.', 0, 'think');
  Sound.play('surge');
  await send();
}
async function send() {
  $('sendErr').hidden = true; $('sendPct').hidden = false;
  if (!navigator.onLine) { failed('Pas de connexion internet pour le moment. Tes réponses sont gardées sur ton appareil : réessaie dès que tu as du réseau.'); return; }
  const sig = hash(JSON.stringify(A) + photos.map((p) => p.thumb.length + ':' + p.full.length + p.thumb.slice(-40)).join());
  let job = store.get(LS.job);
  if (!job || job.sig !== sig) job = { sig, fb: rid(), tr: rid(), st: {} };
  store.set(LS.job, job);
  const parts = records(job), total = parts.reduce((a, p) => a + p.body.length, 0);
  let doneLen = parts.filter((p) => job.st[p.k] === 'ok').reduce((a, p) => a + p.body.length, 0);
  sendState('Envoi de ton dossier…', null, (doneLen / total) * 100, 'think');
  for (const p of parts) {
    if (job.st[p.k] === 'ok') continue;
    sendState(null, p.msg);
    const wasTried = job.st[p.k] === 'try';
    job.st[p.k] = 'try'; store.set(LS.job, job);
    let code = await put(p.path, p.body, (f) => sendState(null, null, ((doneLen + f * p.body.length) / total) * 100));
    /* une horloge d'appareil très fausse : l'avis anonyme part sans date plutôt que pas du tout */
    if ((code === 401 || code === 403) && !wasTried && p.fb && p.fb.anon && 't' in p.fb) {
      const fb = { ...p.fb }; delete fb.t; p.body = JSON.stringify(fb);
      code = await put(p.path, p.body);
    }
    if (code === 200 || ((code === 401 || code === 403) && wasTried)) {
      job.st[p.k] = 'ok'; store.set(LS.job, job); doneLen += p.body.length;
      sendState(null, null, (doneLen / total) * 100);
      continue;
    }
    if (code > 0) { delete job.st[p.k]; store.set(LS.job, job); }
    failed(code === 401 || code === 403 ? 'La base a refusé ton dossier. Réessaie dans un moment ; si ça recommence, préviens l’équipe du jeu.'
      : code === 413 ? 'Une photo est trop lourde pour la base. Retire-la et essaie une autre photo.'
        : code === -1 ? 'La connexion est trop lente pour le moment. Tes réponses sont gardées : réessaie avec un meilleur réseau (le wifi, par exemple).'
          : 'La connexion a lâché pendant l’envoi. Tes réponses sont gardées sur ton appareil : réessaie dans un instant.');
    return;
  }
  sendState('Dossier reçu !', 'Le conseil de l’Ordre a tout bien reçu.', 100, 'happy');
  $('sendPct').hidden = true;
  Sound.play('reward');
  await wait(REDUCE ? 300 : 1100);
  finish();
}
function failed(msg) {
  sendState('Oups, l’envoi a échoué', null, undefined, 'scared');
  $('sendTxt').textContent = fr('Rien n’est perdu.');
  $('sendErrTxt').textContent = fr(msg); $('sendErr').hidden = false; $('sendPct').hidden = true;
  Sound.play('error'); say(SAY.oops);
  $('retryBtn').focus({ preventScroll: true });
}
$('retryBtn').addEventListener('click', () => { Sound.play('click'); sendState('Envoi de ton dossier…', 'Je réessaie…', undefined, 'think'); send(); });
$('cancelSend').addEventListener('click', () => { Sound.play('click', { rate: 0.82 }); sending = false; sendUI(false); $('stamp').classList.remove('slam'); });

/* ---------------- merci ! ---------------- */
async function finish() {
  const named = A.anon === 'no', first = named ? firstName(A.name) : '', trombi = A.trombi === 'oui';
  const kx = trombi ? { src: photos[0] && photos[0].full, name: clean(A.pun) || clean(A.tname) } : null;
  const job = store.get(LS.job);
  /* cet appareil garde la référence de sa fiche et de son avis signé (jamais celle d'un avis anonyme) */
  if (job && (trombi || named)) {
    const mine = (store.get(LS.mine) || []).slice(-4);
    mine.push({ tr: trombi ? job.tr : undefined, fb: named ? job.fb : undefined, name: clean(trombi ? A.tname : A.name).slice(0, 80), at: Date.now() });
    store.set(LS.mine, mine);
  }
  phase = 'done'; sending = false;
  store.set(LS.sent, { at: Date.now() });
  clearTimeout(saveT); store.del(LS.draft); store.del(LS.job); IDB.clear();
  sendUI(false); $('stamp').classList.remove('slam');
  $('flow').hidden = true; $('done').hidden = false; paintXp(true);
  $('doneTxt').textContent = fr(named ? `Merci ${first} ! Ton dossier est bien arrivé à l’Ordre. Grâce à toi, le jeu de la promo va encore grandir.`
    : 'Merci ! Ton avis anonyme est bien arrivé à l’Ordre. Grâce à toi, le jeu de la promo va encore grandir.');
  $('doneKx').hidden = !kx;
  if (kx) { const c = $('kxDone'); c.querySelector('.kx-photo img').src = kx.src || ''; c.querySelector('.kx-name b').textContent = kx.name; c.classList.add('shine'); }
  history.pushState({ coc: 'done' }, '');
  scrollTo({ top: 0 });
  Sound.jingle(); Confetti.rain(170);
  setTimeout(() => burstFrom($('doneTitle'), 90, 1), 350);
  if (kx) { Sound.play('card_flip', { at: 0.45 }); Sound.play('rev_legendary', { v: 0.5, at: 0.9 }); }
  /* le formulaire est vierge pour une prochaine fois */
  Object.assign(A, BLANK); photos = []; fill(); paintSlots(); cur = 'who';
}
$('shareBtn').addEventListener('click', async () => {
  Sound.play('click');
  const url = location.origin + location.pathname.replace(/index\.html$/, '');
  const data = { title: 'Formulaire Clash of Cab’s', text: fr('Donne ton avis sur Clash of Cab’s et deviens un personnage du jeu !'), url };
  if (navigator.share) { try { await navigator.share(data); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); toast('Lien copié ! Colle-le dans le groupe de la promo.'); } catch (e) { toast(url, 6000); }
});

/* ---------------- accueil ---------------- */
function paintSplash(d) {
  const sent = store.get(LS.sent), al = $('already');
  if (hasDraft(d)) {
    const list = steps(), i = Math.max(0, list.indexOf(d.step));
    al.textContent = fr(`Ton formulaire t’attend : tu en étais à l’étape ${i + 1} sur ${list.length}.`);
    al.hidden = false; $('startLabel').textContent = 'Reprendre'; $('restartBtn').hidden = false;
  } else if (sent && sent.at) {
    const day = new Date(sent.at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
    al.textContent = fr(`Merci, ton formulaire est bien arrivé le ${day} ! Une nouvelle idée, un bug ? Tu peux en envoyer un autre.`);
    al.hidden = false; $('startLabel').textContent = 'Nouveau formulaire'; $('restartBtn').hidden = true;
  } else { al.hidden = true; $('startLabel').textContent = 'Commencer'; $('restartBtn').hidden = true; }
}
function showSplash() {
  if (phase === 'flow') save();
  phase = 'splash'; sending = false; sendUI(false); $('stamp').classList.remove('slam');
  $('flow').hidden = true; $('done').hidden = true; $('top').hidden = true; $('splash').hidden = false;
  Sound.level(0.06, 0.8);
  paintSplash(store.get(LS.draft));
  scrollTo({ top: 0 });
}
function begin(step) {
  phase = 'flow';
  $('splash').hidden = true; $('done').hidden = true; $('top').hidden = false; $('flow').hidden = false;
  if (Sound.music) Sound.level(MUSIC, 1.2); else Sound.startMusic();
  for (const e of ['happy', 'think', 'scared']) { const im = new Image(); im.src = Talk.src(e); }
  show(step, 1);
}
$('startBtn').addEventListener('click', () => {
  Sound.init(); Sound.play('deploy'); Sound.play('whoosh', { at: 0.05 });
  const d = store.get(LS.draft), step = hasDraft(d) && steps().includes(d.step) ? d.step : 'who';
  if (step === 'who' || !hasDraft(d)) history.pushState({ coc: 'who' }, '');
  else {
    /* reprendre un brouillon : l'historique refait le chemin, pour que le bouton « retour » du téléphone recule d'une étape */
    const list = steps(); for (const s of list.slice(0, list.indexOf(step) + 1)) history.pushState({ coc: s }, '');
  }
  begin(step);
});
$('restartBtn').addEventListener('click', async () => {
  await resetAll(); paintSplash(null); Sound.play('click', { rate: 0.9 });
  toast('Formulaire remis à zéro.');
});

/* ---------------- démarrage ---------------- */
document.body.append($('stamp'));
paintSound();
const D0 = restore();
paintSlots();
IDB.load().then((list) => {
  if (!list || !list.length || photos.length) return;
  photos = list.filter((p) => p && p.full && p.thumb).slice(0, LIMITS.photos); paintSlots();
});
paintSplash(D0);
history.replaceState(null, '');
window.__form = { A, get photos() { return photos; }, Sound, Talk, show, steps, BASE };
