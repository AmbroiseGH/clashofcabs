import { LIGHT } from '../core/assets.js';

/* ================= Phones: no page zoom, landscape full screen (Lite) =================
   - A double tap or a pinch must never zoom the page (it made phones crash): the viewport forbids it
     (index.html), styles/lite.css gives every element `touch-action: pan-x pan-y`, and here the iPhone's
     own gesture events are cancelled. The town's own pinch zoom uses pointer events, so it still works.
   - Android: the first touches put the game in full screen and lock it in landscape (the browser only
     allows both after a touch, and only in full screen). If the player leaves full screen, the next touch
     brings it back, at most every 8 seconds. iPhones do not let a web page do either: there, the installed
     game (home screen) is what opens without the browser's bars. */
const stop = (e) => { if (e.cancelable) e.preventDefault(); };
for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, stop, { passive: false });
document.addEventListener('dblclick', stop, { passive: false });
document.addEventListener('touchmove', (e) => { if (e.touches && e.touches.length > 1 && e.scale !== undefined && e.scale !== 1) stop(e); }, { passive: false });

const ua = navigator.userAgent;
const android = /Android/i.test(ua) && !/FBAN|FBAV|FB_IAB|Messenger|Instagram/i.test(ua);
const standalone = () => !!(window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches));
const lockLand = () => { try { const p = screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'); if (p && p.catch) p.catch(() => {}); } catch (e) {} };
let lastTry = -1e9;
function fullLand() {
  if (standalone()) { lockLand(); return; }
  const el = document.documentElement;
  if (document.fullscreenElement || !el.requestFullscreen || performance.now() - lastTry < 8000) return;
  lastTry = performance.now();
  el.requestFullscreen({ navigationUI: 'hide' }).then(lockLand).catch(() => {});
}
if (LIGHT && android && !window.__COC_TEST) addEventListener('pointerup', fullLand, true);
