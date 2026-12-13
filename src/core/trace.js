/* ================= Boîte noire (Lite) =================
   Chaque étape du lancement est notée dans le stockage du navigateur. Si un téléphone ferme la page en plein jeu
   (manque de mémoire : « Impossible d'ouvrir cette page »), rien ne peut s'afficher sur le moment ; au lancement
   suivant, l'écran de chargement affiche donc la dernière étape atteinte, pour savoir où ça casse.
   ?debug dans l'adresse montre les étapes en direct. Leaf module. */
const KEY = globalThis.__beta ? 'coc-beta-trace' : 'coc-lite-trace', T0 = Date.now();   // the Beta Environment keeps its own
let prev = null;
try { prev = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { prev = null; }
/* the last step of the previous launch if it ended in a crash ('' otherwise): main.js then starts in a careful mode */
export const PREV_CRASH = prev && !prev.clean && prev.steps && prev.steps.length ? prev.steps[prev.steps.length - 1][1] : '';
const cur = { at: new Date().toISOString(), steps: [], clean: false, ua: navigator.userAgent };
const DEBUG = /[?&]debug\b/.test(location.search);
let box = null;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cur)); } catch (e) {} };
export function trace(step) {
  const s = Math.round((Date.now() - T0) / 100) / 10;
  cur.steps.push([s, String(step).slice(0, 120)]); if (cur.steps.length > 25) cur.steps.splice(0, cur.steps.length - 25);
  save();
  if (DEBUG && box) box.textContent = cur.steps.slice(-8).map(([t, x]) => `${t} s · ${x}`).join('\n');
}
/* the page was left normally: nothing to report next time */
addEventListener('pagehide', () => { cur.clean = true; save(); });
addEventListener('pageshow', (e) => { if (e.persisted) { cur.clean = false; save(); } });
addEventListener('error', (e) => trace('ERREUR ' + (e.message || e.type) + (e.filename ? ' @' + e.filename.split('/').pop() + ':' + e.lineno : '')));
addEventListener('unhandledrejection', (e) => trace('ERREUR promesse ' + (e.reason && (e.reason.message || e.reason))));
/* every 5 s: how long the page has lived (without pushing out the real steps) */
let probe = null;
/* main.js gives a function that describes the moment (screen, decoded pictures), saved with every heartbeat */
export function setProbe(fn) { probe = fn; }
setInterval(() => { cur.alive = Math.round((Date.now() - T0) / 1000); try { if (probe) cur.info = probe(); } catch (e) {} save(); }, 5000);
/* called once the DOM is there: shows what happened at the previous launch, if it did not end normally */
export function showTrace(parent, extra = '') {
  const last = prev && !prev.clean && prev.steps && prev.steps.length ? prev.steps.slice(-8) : null;
  if (!DEBUG) return;                       // players never see it: only with ?debug
  box = document.createElement('pre'); box.id = 'traceBox';
  box.textContent = last
    ? `Le dernier lancement s'est arrêté au bout de ${Math.max(prev.alive || 0, Math.round(last[last.length - 1][0]))} s environ.\nDernières étapes :\n` + last.map(([t, x]) => `${t} s · ${x}`).join('\n') + (prev.info ? '\nÀ ce moment-là : ' + prev.info : '') + (extra ? '\n' + extra : '') + '\n(Une capture de ce message aide l’équipe à corriger.)'
    : 'Boîte noire activée (?debug)';
  parent.appendChild(box);
}
trace('démarrage');
