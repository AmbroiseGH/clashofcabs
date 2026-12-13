import { G, state } from './save.js';
import { prefs } from './prefs.js';
import { PREV_CRASH } from './trace.js';
import { TEST } from './utils.js';

/* ================= Statistiques anonymes (tableau de bord stats.html) =================
   Le jeu n'a pas de serveur : chaque partie envoie une petite fiche à une base Firebase (Realtime Database),
   que le tableau de bord stats.html lit avec le secret de la base (jamais écrit dans le code).
   - Anonyme : un numéro tiré au hasard la première fois (localStorage « coc-stats-id »), aucun nom, aucun pseudo,
     aucune adresse ; seulement le type d'appareil et l'avancée dans le jeu.
   - Léger : une requête de quelques centaines d'octets au lancement puis toutes les 30 s tant que le jeu est à l'écran
     (aucune bibliothèque, aucune requête quand l'écran est caché).
   - Éteint dans les tests, en local et dans la Beta (sauf ?stats), et tant que STATS_DB est vide. */
export const STATS_DB = 'https://ifmkgames-default-rtdb.europe-west1.firebasedatabase.app';
const BEAT = 30;              // secondes entre deux nouvelles

const QS = new URLSearchParams(location.search);
/* not in the Beta Environment either (index.html: window.__beta), so that tests never count as players of the promotion */
const on = () => !!STATS_DB && !TEST && (QS.has('stats') || (!globalThis.__beta && !['localhost', '127.0.0.1', ''].includes(location.hostname)));
const rnd = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b % 36).toString(36)).join('');

function playerId() {
  try {
    let id = localStorage.getItem('coc-stats-id');
    if (!id) { id = rnd(10); localStorage.setItem('coc-stats-id', id); localStorage.setItem('coc-stats-n', '0'); }
    return id;
  } catch (e) { return 'x' + rnd(9); }   // navigation privée : un joueur par session
}
function device() {
  const ua = navigator.userAgent;
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const os = /iPhone|iPod/.test(ua) || ipad ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : 'Autre';
  const kind = ipad || (/Android/.test(ua) && !/Mobile/.test(ua)) ? 'tablette' : /iPhone|iPod|Android.*Mobile|Mobile/.test(ua) ? 'téléphone' : 'ordinateur';
  const br = /FBAN|FBAV|FB_IAB|Messenger|Instagram/.test(ua) ? 'Messenger/Instagram' : /Edg\//.test(ua) ? 'Edge' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /SamsungBrowser/.test(ua) ? 'Samsung' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Autre';
  const inst = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  return { d: kind, os, br, inst };
}
/* où en est le joueur : ce que le tableau de bord montre de sa progression */
function progress() {
  const g = G, n = (o) => (o && Object.keys(o).length) || 0;
  return {
    scr: state.started ? state.screen : 'chargement',
    ph: g.phase, mo: g.months || 0, mr: g.monthsRempl || 0, lv: g.level || 1, pat: g.patients || 0,
    dem: n(g.steps), decl: n(g.decl), fin: !!(g.flags && g.flags.ending),   // the end of the game (Suzie, the Moon); `end` was the end of the former Lite trial
    cn: (g.consult && g.consult.n) || 0, co: (g.consult && g.consult.ok) || 0,
    qn: (g.street && g.street.total) || 0, qo: (g.street && g.street.right) || 0,
    nn: (g.ngap && g.ngap.n) || 0, no: (g.ngap && g.ngap.ok) || 0,
    kx: (g.kdx && g.kdx.found) || n(g.kdx && g.kdx.cards), g: g.gender
  };
}

let sid = '', t0 = 0, active = 0, shownAt = 0, timer = 0;
function send(body, keepalive) {
  fetch(`${STATS_DB}/s/${sid}.json`, { method: 'PATCH', body: JSON.stringify(body), keepalive }).catch(() => {});
}
const seconds = () => Math.round(active + (shownAt ? (Date.now() - shownAt) / 1000 : 0));
function beat(keepalive) { send({ t1: Date.now(), a: seconds(), ...progress() }, keepalive); }
function show(quiet) { if (!shownAt) shownAt = Date.now(); clearInterval(timer); timer = setInterval(() => beat(false), BEAT * 1000); if (!quiet) beat(false); }
function hide() { if (shownAt) { active += (Date.now() - shownAt) / 1000; shownAt = 0; } clearInterval(timer); beat(true); }

export const Stats = {
  start() {
    if (!on() || sid) return;
    const p = playerId();
    let n = 0; try { n = +(localStorage.getItem('coc-stats-n') || 0) + 1; localStorage.setItem('coc-stats-n', String(n)); } catch (e) { /* privé */ }
    t0 = Date.now(); sid = t0.toString(36) + rnd(4);   // les fiches se rangent d'elles-mêmes par date
    send({ p, n, t0, t1: t0, a: 0, ...device(), crash: !!PREV_CRASH, adm: !!prefs.admin, host: location.hostname, ...progress() });
    if (document.visibilityState === 'visible') show(true);
    addEventListener('visibilitychange', () => (document.visibilityState === 'visible' ? show() : hide()));
    addEventListener('pagehide', hide);
  },
  /* un moment marquant : la fiche est mise à jour tout de suite (écran titre, entrée en jeu, fin de l'essai) */
  now() { if (sid && shownAt) beat(false); }
};
