import { $ } from './utils.js';
import { HALF } from '../data/half.js';
import { trace } from './trace.js';

/* ================= Assets =================
   ASSETS are fetched before the title screen (with the progress bar).
   LATER assets are fetched in the background once the game has started (other maps, interiors, characters…);
   a scene that needs one of them waits for it with need([...]). */
export const ASSETS = {
  logo_clean: ['assets/logo_clean.webp', 184e3],
  title: ['assets/title.webp', 430e3], logo: ['assets/logo.webp', 86e3], logo_hud: ['assets/logo_hud.webp', 60e3], pill: ['assets/pill.webp', 14e3],
  char_l: ['assets/char_l.webp', 87e3], char_w: ['assets/char_w.webp', 54e3], char_r: ['assets/char_r.webp', 53e3],
  map_main: ['assets/map_main.webp', 885e3], fleche: ['assets/fleche.webp', 8e3], btnshop: ['assets/btnshop.webp', 9e3], btnquests: ['assets/btnquests.webp', 7e3],
  card_ordre: ['assets/card_ordre.webp', 79e3], card_cpam: ['assets/card_cpam.webp', 52e3],
  cab_l1: ['assets/cab_l1.webp', 19e3], cab_l5: ['assets/cab_l5.webp', 40e3],
  mentor_happy: ['assets/mentor_happy.webp', 76e3], mentor_think: ['assets/mentor_think.webp', 70e3], mentor_scared: ['assets/mentor_scared.webp', 74e3],
  player_happy: ['assets/player_happy.webp', 75e3], player_think: ['assets/player_think.webp', 65e3], player_scared: ['assets/player_scared.webp', 83e3],
  playerf_happy: ['assets/playerf_happy.webp', 60e3], playerf_joy: ['assets/playerf_joy.webp', 64e3], playerf_think: ['assets/playerf_think.webp', 61e3],
  goblin: ['assets/goblin.webp', 159e3],
  intro1: ['assets/intro1.webp', 172e3], intro2: ['assets/intro2.webp', 157e3], intro3: ['assets/intro3.webp', 166e3],
  intro4: ['assets/intro4.webp', 147e3], intro5: ['assets/intro5.webp', 195e3], intro6: ['assets/intro6.webp', 174e3],
  cab_in: ['assets/cab_in.webp', 342e3], hud: ['assets/hud.webp', 34e3], table_premium: ['assets/table_premium.webp', 17e3],
  p_walk_side: ['assets/p_walk_side.webp', 171e3], p_walk_front: ['assets/p_walk_front.webp', 152e3], p_walk_back: ['assets/p_walk_back.webp', 138e3],
  p_squat: ['assets/p_squat.webp', 150e3], p_plank: ['assets/p_plank.webp', 160e3], p_pushup: ['assets/p_pushup.webp', 138e3],
  p_march: ['assets/p_march.webp', 170e3], p_squat_march: ['assets/p_squat_march.webp', 171e3],
  q_walk_side: ['assets/q_walk_side.webp', 186e3], q_walk_front: ['assets/q_walk_front.webp', 142e3], q_walk_back: ['assets/q_walk_back.webp', 137e3],
  c45: ['assets/c45.webp', 180e3], c40: ['assets/c40.webp', 169e3],
  cv: ['assets/cv.webp', 17e3], btn_kinedex: ['assets/btn_kinedex.webp', 27e3],
  av_player: ['assets/av_player.webp', 11e3], av_playerf: ['assets/av_playerf.webp', 14e3], av_pascale: ['assets/av_pascale.webp', 11e3], av_goblin: ['assets/av_goblin.webp', 11e3],
  music: ['assets/music.mp3', 1.52e6]
};
export const LATER = {
  /* v6: cars, the exercises of the new patients, their portraits, the characters of the démarches */
  cars8: 0, q_squat: 0, q_plank: 0, q_lunge: 0, q_pushup: 0, q_crunch: 0,
  c41: 0, c42: 0, sage_happy: 0, sage_joy: 0, sage_think: 0, fee_happy: 0, fee_joy: 0, fee_think: 0, av_fee: 0, av_sage: 0,
  /* the town, the institutions and the characters you meet first */
  c30: 0, c46: 0, c47: 0, c48: 0, c49: 0, cab_in_X: 0, cab_in_R: 0, cab_in_M: 0, cab_in_L: 0,
  ambroise_happy: 0, ambroise_joy: 0, ambroise_think: 0, thomas_happy: 0, thomas_think: 0, thomas_scared: 0,
  etienne_happy: 0, etienne_joy: 0, etienne_think: 0, julien_happy: 0, julien_think: 0, julien_scared: 0,
  av_thomas: 0, av_etienne: 0, av_julien: 0, av_mathieu: 0, av_marvin: 0, av_menton: 0, av_damien: 0,
  in_ordre: 0, cab_l2: 0, cab_l3: 0, cab_l4: 0, cab_l6: 0, cab_l7: 0, cab_l8: 0, cab_l9: 0,
  cab_s1: 0, cab_s2: 0, cab_s3: 0, cab_s4: 0, cab_s5: 0, veh_velo: 0, veh_bateau: 0, veh_jet: 0,
  eq_rack: 0, ic_rack: 0, eq_bike_app: 0, ic_bike_app: 0, eq_ondes: 0, ic_ondes: 0, eq_echo: 0, ic_echo: 0, eq_fontaine: 0, ic_fontaine: 0, eq_lampe: 0, ic_lampe: 0, eq_babyfoot: 0, ic_babyfoot: 0, eq_arcade: 0, ic_arcade: 0, eq_aquarium: 0, ic_aquarium: 0, eq_squelette: 0, ic_squelette: 0, eq_tesla: 0, ic_tesla: 0, eq_desanusseur: 0, ic_desanusseur: 0,
  eq_mat_blue: 0, eq_mat_teal: 0, eq_espalier: 0, eq_step: 0, eq_freeman: 0, eq_chairs: 0, eq_electro: 0, eq_sculpture: 0, eq_gun: 0, eq_computer: 0,
  ic_mat_blue: 0, ic_mat_teal: 0, ic_espalier: 0, ic_step: 0, ic_freeman: 0, ic_chairs: 0, ic_electro: 0, ic_sculpture: 0, ic_gun: 0, ic_computer: 0, ic_table: 0,
  c12: 0, c13: 0, c14: 0, c21: 0, c22: 0, c23: 0, c31: 0, c36: 0,
  marvin_happy: 0, marvin_think: 0, marvin_scared: 0, menton_happy: 0, menton_think: 0, menton_scared: 0,
  mathieu_happy: 0, mathieu_joy: 0, mathieu_think: 0, damien_happy: 0, damien_think: 0, damien_scared: 0,
  in_urssaf: 0, in_carpimko: 0, in_syndicats: 0, in_assurances: 0, in_tribunal: 0, donjon: 0,
  map_maransin: 0, map_reunion: 0, map_michigan: 0, c39: 0, chad_happy: 0, chad_joy: 0, chad_think: 0, av_chad: 0,
  c33: 0, c34: 0, c35: 0, gabriel_happy: 0, gabriel_joy: 0, gabriel_think: 0, mathis_happy: 0, mathis_joy: 0, mathis_think: 0,
  paul_happy: 0, paul_joy: 0, paul_think: 0, av_gabriel: 0, av_mathis: 0, av_paul: 0,
  introf1: 0, introf2: 0, introf3: 0, introf4: 0, introf5: 0, introf6: 0,
  qte_night: 0, qte_logo: 0, qte_gauge: 0, qte_text: 0, qd_kine: 0, qd_menton: 0, qd_goblin: 0, qd_marvin: 0,
  qte_bills: 0, qte_cards: 0, qte_lanes: 0, qte_btns: 0,
  /* v6: Clément, the Moon, the cowboys, the minis of La Réunion */
  c43: 0, clement_happy: 0, clement_joy: 0, clement_think: 0, av_clement: 0, v_cowboy: 0, v_mini: 0,
  map_moon: 0, c44: 0, suzie_happy: 0, suzie_joy: 0, suzie_think: 0, av_suzie: 0, v_alien: 0, alien_happy: 0, alien_joy: 0, alien_think: 0, av_alien: 0, fusee: 0,
  c32: 0, av_ambroise: 0,
  /* v6.3: the four new characters (Doc Échografikos, Florent Céplula, Sébastien Saccharose, Yan Ducachot) and the title of the Kinédex.
     The pictures of the Kinédex (cards, chest) are fetched only when you open it, with need(). */
  c50: 0, c51: 0, c52: 0, c53: 0, av_echog: 0, av_florent: 0, av_seb: 0, av_yan: 0, kinedex_title: 0,
  echog_think: 0, echog_happy: 0, echog_scared: 0, florent_think: 0, florent_happy: 0, florent_joy: 0,
  seb_think: 0, seb_happy: 0, seb_joy: 0, yan_think: 0, yan_happy: 0, yan_joy: 0
};
for (let i = 0; i < 19; i++) for (const e of ['calm', 'happy', 'scared']) LATER[`pat${i}_${e}`] = 0;
/* Music themes, fetched after the start screen. */
export const LAZY_MUSIC = { urssaf: 'assets/urssaf.mp3', cnam: 'assets/cnam.mp3', maransin: 'assets/maransin.mp3', reunion: 'assets/reunion.mp3', michigan: 'assets/michigan.mp3', moon: 'assets/moon.mp3' };
/* images drawn on a canvas need a decoded Image object */
const CANVAS = /^(p_|q_|v_|eq_|av_|c\d|cab_|qd_|qte_|veh_|cars8$|table_premium$|fusee$|kx_|kxb$|kxchest$|kxfx$|kxfont$|kxxp$|cv$)/;
/* Lite, phones and tablets: lighter pictures (assets/m/, made by images_legeres.py in the project files).
   A picture in memory weighs width × height × 4 bytes whatever its file, and an iPhone closes the page past about 1 GB:
   the big pictures come at half size (maps 0.6, full-screen backgrounds 0.7), listed with their factor in data/half.js.
   They still show at the same size: the canvases scale the source rectangles back (drawImage below) and the page's
   <img> get a « 0.5x » srcset, so a picture without a CSS size keeps its size. ?hd forces the full pictures, ?leger the light ones. */
const QS = new URLSearchParams(location.search), UA = navigator.userAgent || '';
const MOBILE = /iPhone|iPod|iPad|Android/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
export const LIGHT = !QS.has('hd') && (QS.has('leger') || MOBILE);
export const URLS = {};
/* Decoded pictures for the canvases. On phones nothing is decoded in advance: a scene asks for its pictures with need(),
   and a picture drawn without having been asked for is fetched the first time someone looks for it (it shows a moment later). */
const IMG_RAW = {};
/* pictures whose last try failed (mobile network cut for a moment), with the time: need() tries them again 10 s later */
const failed = {};
/* an <img> of the page that failed for the same reason loads again by itself, three times at most */
addEventListener('error', (e) => {
  const im = e.target;
  if (!im || im.tagName !== 'IMG') return;
  const src = im.getAttribute('src'); if (!src || /^(blob|data):/.test(src)) return;
  const n = +(im.dataset.retry || 0); if (n >= 3) return;
  im.dataset.retry = n + 1;
  setTimeout(() => { if (im.getAttribute('src') === src && im.complete && !im.naturalWidth) { im.removeAttribute('src'); im.setAttribute('src', src); } }, 2000 * (n + 1));
}, true);
/* for the black box: how many pictures are decoded for the canvases, and their weight in memory */
/* phones (LIGHT): a drawing surface that shows nothing for now gives its memory back (park), and gets its size back before drawing (unpark) */
export function park(cv) { if (LIGHT && cv && !cv.dataset.w && cv.width > 1) { cv.dataset.w = cv.width; cv.dataset.h = cv.height; cv.width = cv.height = 1; } }
export function unpark(cv) { if (cv && cv.dataset.w) { cv.width = +cv.dataset.w; cv.height = +cv.dataset.h; delete cv.dataset.w; delete cv.dataset.h; } }
/* phones: the decoded pictures of a scene that is over are let go (they come back from the browser's cache when needed again) */
export function forget(re) { if (!LIGHT) return; for (const k in IMG_RAW) if (re.test(k)) { delete IMG_RAW[k]; delete jobs[k]; delete warmJobs[k]; } }
export function decodedStats() { let n = 0, b = 0; for (const k in IMG_RAW) { const i = IMG_RAW[k]; n++; b += (i.naturalWidth || 0) * (i.naturalHeight || 0) * 4; } return `${n} images décodées (≈ ${Math.round(b / 1e6)} Mo)`; }
export const IMG = LIGHT ? new Proxy(IMG_RAW, { get(t, k) { if (typeof k === 'string' && !(k in t) && CANVAS.test(k)) need([k]); return t[k]; } }) : IMG_RAW;
const HALF_URL = new Map();
const pathOf = (key) => { const p = ASSETS[key] ? ASSETS[key][0] : `assets/${key}.webp`; return LIGHT && HALF[key] ? p.replace('assets/', 'assets/m/') : p; };
const setUrl = (key, url) => { URLS[key] = url; if (LIGHT && HALF[key]) HALF_URL.set(url, HALF[key]); return url; };
if (LIGHT) {
  document.documentElement.classList.add('light');   // styles/lite.css: no blur on the backdrop behind the stage
  const P = CanvasRenderingContext2D.prototype, draw = P.drawImage;
  P.drawImage = function (img, a, b, c, d, e, f, g, h) {
    const k = img && img.__k;
    if (!k) return draw.apply(this, arguments);
    if (arguments.length >= 9) return draw.call(this, img, a * k, b * k, c * k, d * k, e, f, g, h);
    if (arguments.length >= 5) return draw.call(this, img, a, b, c, d);
    return draw.call(this, img, a, b, img.width / k, img.height / k);
  };
  const fix = (im) => {
    const src = im.getAttribute('src'), k = src && HALF_URL.get(src);
    if (k) { const set = `${src} ${k}x`; if (im.getAttribute('srcset') !== set) { im.setAttribute('srcset', set); im.dataset.hx = '1'; } }
    else if (im.dataset.hx) { im.removeAttribute('srcset'); delete im.dataset.hx; }
  };
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'attributes') { if (m.target.tagName === 'IMG') fix(m.target); continue; }
      for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.tagName === 'IMG') fix(n); else if (n.firstElementChild) n.querySelectorAll('img[src]').forEach(fix); }
    }
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['src'] });
}
for (const k in LATER) setUrl(k, pathOf(k));
/* Lite, phones: the loading screen only waits for what the title screen shows (about 0.7 MB instead of 8 MB);
   the rest of ASSETS comes right after, into the browser's cache, in the order the game needs it (warmCore below) */
export const TITLE_KEYS = ['logo_clean', 'title', 'logo', 'pill', 'char_l', 'char_w', 'char_r'];
const BAR = LIGHT ? TITLE_KEYS : Object.keys(ASSETS);
if (LIGHT) for (const k in ASSETS) if (k !== 'music') setUrl(k, pathOf(k));
const loaded = {}, expected = {};
for (const k in ASSETS) { loaded[k] = 0; expected[k] = ASSETS[k][1]; }
let musicData = null, decodeDone = false; export function takeMusicData() { const d = musicData; musicData = null; return d; } export function markDecoded() { decodeDone = true; setProgress(); }
function setProgress() {
  let a = 0, b = 0;
  for (const k of BAR) { a += Math.min(loaded[k], expected[k]); b += expected[k]; }
  const p = decodeDone ? 1 : Math.min(b ? a / b : 0, 0.97);
  const pc = Math.round(p * 100);
  $('barFill').style.width = pc + '%';
  $('barLabel').textContent = 'Chargement… ' + pc + ' %';
  document.querySelector('.bar').setAttribute('aria-valuenow', pc);
}
export async function fetchAsset(key) {
  const url = pathOf(key), core = !!ASSETS[key];
  /* phones: no copy of the file kept in the page; the picture is read straight from the browser's cache when shown */
  if (LIGHT && !core) return setUrl(key, url);
  try {
    /* phones: the pictures of the title screen were asked for by index.html while the code downloaded (window.__early) */
    const early = window.__early && window.__early[url]; if (early) delete window.__early[url];
    const res = (early && await early) || await fetch(url);
    if (!res.ok) throw new Error(res.status);
    const len = +res.headers.get('content-length'); if (len && core) expected[key] = len;
    let blob;
    if (core && res.body && res.body.getReader) {
      const reader = res.body.getReader(); const chunks = [];
      for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); loaded[key] += value.length; setProgress(); }
      blob = new Blob(chunks, { type: res.headers.get('content-type') || '' });
    } else blob = await res.blob();
    if (core) { loaded[key] = expected[key] = blob.size || expected[key]; setProgress(); }
    if (LIGHT) { setUrl(key, url); return url; }   // phones: the file was only fetched for the progress bar (and the cache)
    if (key === 'music') musicData = await blob.arrayBuffer();
    setUrl(key, URL.createObjectURL(blob));
  } catch (e) { setUrl(key, url); if (core) { loaded[key] = expected[key]; setProgress(); } }
  return URLS[key];
}
export function imgReady(img, src) {
  return new Promise((resolve) => {
    img.onload = () => resolve(); img.onerror = () => resolve(); img.src = src;
    if (img.decode) img.decode().then(resolve, () => {});
  });
}
/* Decoded Image objects, used by the canvases (sprites, equipment, cars, avatars) and to warm up the portraits. */
export function loadImg(key) {
  return new Promise((r) => {
    let n = 0;   // a failed picture is tried again twice (2.5 s, then 5 s later) before the scene goes on without it
    const go = () => { const i = new Image(); i.onload = () => { if (LIGHT && HALF[key]) i.__k = HALF[key]; IMG_RAW[key] = i; delete failed[key]; r(); }; i.onerror = () => { if (++n <= 2) setTimeout(go, n * 2500); else { failed[key] = Date.now(); trace('image manquante ' + key); r(); } }; i.src = URLS[key] || pathOf(key); };
    go();
  });
}
export const isCanvasImg = (k) => CANVAS.test(k);
/* ---------- background loading of the LATER assets ---------- */
const jobs = {};
export function need(keys) {
  return Promise.all(keys.filter(Boolean).map((k) => {
    if (failed[k] && Date.now() - failed[k] > 10000) { delete failed[k]; delete jobs[k]; delete warmJobs[k]; }   // failed earlier: try again
    if (!jobs[k]) {
      if (LIGHT && CANVAS.test(k)) trace('image ' + k);
      /* phones: a file of ASSETS may still be on its way (warmCore): wait for it */
      if (LIGHT && ASSETS[k]) jobs[k] = warmOne(k);
      else if (ASSETS[k]) jobs[k] = IMG_RAW[k] || !CANVAS.test(k) ? Promise.resolve() : loadImg(k);
      /* Lite: only the pictures drawn on a canvas keep a decoded Image; the others are shown by the page, which decodes
         them when needed. Phones still wait until the file is in the browser's cache, so that the picture shows at once. */
      else if (LIGHT && !CANVAS.test(k)) jobs[k] = toCache(pathOf(k));
      else jobs[k] = fetchAsset(k).then(() => (CANVAS.test(k) ? loadImg(k) : null));
    }
    return jobs[k];
  }));
}
/* Lite: pictures of the rest of the game (far regions, own cabinet, assistants, missions) are never preloaded.
   They still load on demand with need() if something asks for them. Decoded pictures weigh a lot (a map: 17 MB),
   and a phone (iPhone 12: Safari closes the page past about 1 GB) cannot hold the whole game at once. */
const LITE_SKIP = /^(map_reunion|map_michigan|map_moon|c39|chad_|av_chad|c43|clement_|av_clement|v_cowboy|v_mini|c44|suzie_|av_suzie|v_alien|alien_|av_alien|fusee|cab_l[2-9]|cab_s\d|cab_in_[RML]$|veh_bateau|veh_jet|c3[345]$|gabriel_|mathis_|paul_|av_gabriel|av_mathis|av_paul|mathieu_|av_mathieu|qte_|qd_|c5[0-3]$)/;   // the fraud mini-game and the guests (c50–c53) ask for theirs with need()
/* brings a file into the browser's cache without keeping a copy in the page */
const toCache = (url) => fetch(url).then((r) => (r.ok ? r.blob() : null)).catch(() => null).then(() => {});
/* Phones: the files of ASSETS that the title screen does not show, fetched right after the loading screen, four at a time.
   First what the character choice and the intro show, then the portraits of the first dialogues, then the town.
   The pictures drawn on a canvas get their Image object (decoded only when drawn). `onEach` puts the others in their <img>. */
const FIRST = /^(player_happy|playerf_happy|av_player|av_playerf|intro\d|mentor_|player_|playerf_|goblin|av_pascale|av_goblin)/;
const warmJobs = {};
let onWarm = null;
function warmOne(k) {
  if (!warmJobs[k]) warmJobs[k] = (CANVAS.test(k) ? (IMG_RAW[k] ? Promise.resolve() : loadImg(k)) : toCache(pathOf(k))).then(() => { if (onWarm) onWarm(k); });
  return warmJobs[k];
}
let coreDone = Promise.resolve();
export function warmCore(each) {
  onWarm = each;
  const keys = Object.keys(ASSETS).filter((k) => k !== 'music' && !TITLE_KEYS.includes(k));
  keys.sort((a, b) => (FIRST.test(b) ? 1 : 0) - (FIRST.test(a) ? 1 : 0));
  let i = 0; trace('fichiers du jeu : ' + keys.length);
  const lane = async () => { while (i < keys.length) await warmOne(keys[i++]); };
  coreDone = Promise.all([lane(), lane(), lane(), lane()]).then(() => trace('fichiers du jeu : terminé'));
  return coreDone;
}
export async function loadLater() {
  await coreDone;
  const keys = Object.keys(LATER).filter((k) => !LITE_SKIP.test(k));
  /* phones: nothing is decoded in advance (only what a scene asks for, with need()); the files are just brought into the
     browser's cache one by one, so that the next scenes open fast and the game works offline */
  if (LIGHT) {
    for (let i = 0; i < keys.length; i++) {
      if (i % 20 === 0) trace(`fichiers en arrière-plan ${i}/${keys.length}`);
      try { const res = await fetch(pathOf(keys[i])); if (res.ok) await res.blob(); } catch (e) {}
      await new Promise((r) => setTimeout(r, 150));
    }
    trace('fichiers en arrière-plan : terminé'); return;
  }
  for (let i = 0; i < keys.length; i += 6) await need(keys.slice(i, i + 6));
}
