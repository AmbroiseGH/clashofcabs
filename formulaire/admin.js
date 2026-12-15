/* Page admin du formulaire Clash of Cab's
   Lit la base Firebase avec son code secret (le même que la page des statistiques des joueurs, gardé dans ce
   navigateur sous coc-dash-key), puis affiche les avis, les notes et le trombinoscope. Les photos en grand ne sont
   téléchargées qu'à la demande. Le code secret ouvre tout (il passe outre les règles) : ne le donner à personne. */
import { DB as DEFAULT_DB } from './config.js';

const $ = (id) => document.getElementById(id);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const NB = ' ';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fold = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const plural = (n, one, many) => `${n.toLocaleString('fr-FR')} ${n > 1 ? many : one}`;
const pct = (x) => `${Math.round(x * 100)}${NB}%`;
const QS = new URLSearchParams(location.search);
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const DB = ((LOCAL && QS.get('db')) || DEFAULT_DB).replace(/\/+$/, '');
const LS = { key: 'coc-dash-key' };
let KEY = '';
try { KEY = localStorage.getItem(LS.key) || ''; } catch (e) { KEY = ''; }

const NOTE_WORD = ['Catastrophe', 'Très décevant', 'Très décevant', 'Bof', 'Bof', 'Moyen', 'Pas mal', 'Bien', 'Très bien', 'Excellent', 'Incroyable'];
const NOTE_BG = ['#ffc9c0', '#ffc9c0', '#ffc9c0', '#ffd9a8', '#ffd9a8', '#ffeaa0', '#ffeaa0', '#d4f3bf', '#d4f3bf', '#b9f1cd', '#b9f1cd'];
const PLAYED = { oui: 'A joué', essaye: 'A essayé, sans succès', non: 'Pas encore joué' };
const WHAT = { perso: 'Retirer son personnage', avis: 'Effacer ses réponses signées', autre: 'Autre demande' };
/* texte des autorisations que la personne a cochées (formulaire/index.html, #legal data-version) */
const legalDate = (v) => { const d = /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? new Date(v + 'T12:00:00Z') : null; return d ? d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : ''; };
const S = { fb: {}, tr: {}, ret: {}, orphans: [], thumbs: new Map(), fulls: new Map(), tab: 'fb', fbf: 'all', trf: 'all', q: '', at: 0, timer: 0 };

/* ---------------- base ---------------- */
async function api(path, { method = 'GET', body, query = '' } = {}) {
  const r = await fetch(`${DB}/${path}.json?auth=${encodeURIComponent(KEY)}${query}`, { method, cache: 'no-store', body: body === undefined ? undefined : JSON.stringify(body) });
  if (r.status === 401 || r.status === 403) { const e = new Error('auth'); e.auth = true; throw e; }
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
const asList = (v) => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.keys(v).sort().map((k) => v[k]) : []);

let toastT = 0;
function toast(msg, ms = 2800) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }

/* ---------------- connexion ---------------- */
function showLogin(msg) {
  clearInterval(S.timer);
  $('dash').hidden = true; $('actions').hidden = true; $('login').hidden = false;
  $('loginErr').textContent = msg || '';
  setTimeout(() => $('key').focus(), 50);
}
$('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const k = $('key').value.trim(); if (!k) { $('loginErr').textContent = 'Colle le code secret de la base.'; return; }
  $('loginErr').textContent = ''; KEY = k;
  try {
    await api('fb', { query: '&shallow=true' });
    try { localStorage.setItem(LS.key, KEY); } catch (err) { /* navigation privée : on reste connecté jusqu'à la fermeture */ }
    $('key').value = ''; enter();
  } catch (err) {
    KEY = '';
    $('loginErr').textContent = err.auth ? 'La base refuse ce code. Vérifie que tu as copié le code secret en entier (Comptes de service › Codes secrets de la base de données).'
      : 'Impossible de joindre la base. Vérifie ta connexion internet.';
  }
});
$('logout').addEventListener('click', () => { try { localStorage.removeItem(LS.key); } catch (e) { /* rien */ } KEY = ''; S.fulls.clear(); S.thumbs.clear(); showLogin('Déconnecté de cet appareil.'); });
function enter() {
  $('login').hidden = true; $('dash').hidden = false; $('actions').hidden = false;
  load(true);
  clearInterval(S.timer);
  S.timer = setInterval(() => { if (!document.hidden) load(); }, 30000);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && KEY && !$('dash').hidden && Date.now() - S.at > 10000) load(); });

/* ---------------- chargement ---------------- */
let loading = false;
async function load(first) {
  if (loading || !KEY) return;
  loading = true; $('live').classList.add('busy'); $('live').textContent = 'Actualisation…';
  try {
    const [fb, tr, trt, ret] = await Promise.all([api('fb'), api('tr'), api('trt', { query: '&shallow=true' }), api('ret')]);
    S.fb = fb || {}; S.tr = tr || {}; S.ret = ret || {};
    S.orphans = Object.keys(trt || {}).filter((id) => !S.tr[id]);
    S.at = Date.now(); render();
  } catch (e) {
    if (e.auth) { try { localStorage.removeItem(LS.key); } catch (err) { /* rien */ } KEY = ''; showLogin('La base a refusé le code enregistré : colle-le à nouveau.'); }
    else toast(first ? 'Impossible de joindre la base. Vérifie ta connexion.' : 'Actualisation impossible pour le moment.');
  } finally {
    loading = false; $('live').classList.remove('busy');
    if (S.at) $('live').textContent = 'À jour à ' + new Date(S.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }
}
$('refresh').addEventListener('click', () => load());

/* ---------------- calculs ---------------- */
const fbList = () => Object.entries(S.fb).filter(([, r]) => r && typeof r === 'object').map(([id, r]) => ({ id, ...r })).sort((a, b) => (b.t || 0) - (a.t || 0));
const trList = () => Object.entries(S.tr).filter(([, r]) => r && typeof r === 'object').map(([id, r]) => ({ id, ...r })).sort((a, b) => String(a.name).localeCompare(String(b.name), 'fr'));
const retList = () => Object.entries(S.ret).filter(([, r]) => r && typeof r === 'object').map(([id, r]) => ({ id, ...r })).sort((a, b) => (!b.done - !a.done) || (b.t || 0) - (a.t || 0));
const fbOfTr = () => { const m = {}; for (const r of fbList()) if (r.tr && r.anon === false) m[r.tr] = r.id; return m; };
function dateOf(r) {
  if (!r.t) return 'Date inconnue';
  const d = new Date(r.t);
  if (r.anon !== false) return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) + ' · heure masquée (anonyme)';
  return `${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
}

/* ---------------- rendu ---------------- */
function render() {
  const fbs = fbList(), trs = trList();
  kpis(fbs, trs); notesChart(fbs); hbars(fbs);
  $('nFb').textContent = fbs.length; $('nTr').textContent = trs.length + S.orphans.length;
  const newFb = fbs.filter((r) => !r.done).length, newTr = trs.filter((r) => !r.done).length;
  $('fbFilters').querySelector('[data-f="new"]').innerHTML = `Non lus${newFb ? ` <i>${newFb}</i>` : ''}`;
  $('trFilters').querySelector('[data-f="new"]').innerHTML = `Non lues${newTr ? ` <i>${newTr}</i>` : ''}`;
  const rets = retList(), todo = rets.filter((r) => !r.done).length;
  $('nRet').textContent = rets.length; $('tab-ret').classList.toggle('alert', todo > 0);
  $('alerts').innerHTML = todo ? `<div class="a-alert"><svg><use href="#i-alert"/></svg><span><b>${plural(todo, 'demande', 'demandes')} sur les données à traiter.</b> La loi demande une réponse au plus tard sous un mois.</span><button type="button" class="btn btn-yellow btn-sm" data-go-ret>Voir</button></div>` : '';
  renderFb(fbs); renderTr(trs); renderRet(rets);
}
function kpis(fbs, trs) {
  const n = fbs.length, notes = fbs.filter((r) => r.played === 'oui' && typeof r.note === 'number');
  const mean = notes.length ? notes.reduce((a, r) => a + r.note, 0) / notes.length : null;
  const c = (k) => fbs.filter((r) => r.played === k).length, anon = fbs.filter((r) => r.anon !== false).length;
  const bugs = fbs.filter((r) => r.bugs), bugsNew = bugs.filter((r) => !r.done).length, unread = fbs.filter((r) => !r.done).length;
  const photos = trs.reduce((a, r) => a + (r.n || 0), 0);
  const tile = (label, value, sub) => `<div class="a-kpi"><span class="k-label">${label}</span><span class="k-value">${value}</span><span class="k-sub">${sub}</span></div>`;
  $('kpis').innerHTML = [
    tile('Réponses', n.toLocaleString('fr-FR'), unread ? `<b>${plural(unread, 'non lue', 'non lues')}</b>` : n ? 'tout est lu' : 'en attente des premières'),
    tile('Note moyenne', mean === null ? '—' : `${mean.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}<small>/10</small>`, notes.length ? `sur ${plural(notes.length, 'note', 'notes')}` : 'pas encore de note'),
    tile('Ont joué', n ? pct(c('oui') / n) : '—', `${c('oui')} oui · ${c('essaye')} sans succès · ${c('non')} pas encore`),
    tile('Bugs signalés', bugs.length.toLocaleString('fr-FR'), bugsNew ? `<b>${plural(bugsNew, 'non lu', 'non lus')}</b>` : bugs.length ? 'tous lus' : 'aucun pour l’instant'),
    tile('Trombinoscope', trs.length.toLocaleString('fr-FR'), `${plural(photos, 'photo', 'photos')}${S.orphans.length ? ` · ${plural(S.orphans.length, 'envoi incomplet', 'envois incomplets')}` : ''}`),
    tile('Anonymes', n ? pct(anon / n) : '—', `${plural(n - anon, 'avis signé', 'avis signés')}`)
  ].join('');
}

/* histogramme des notes : une seule série (une couleur), la valeur sur la plus haute colonne, le reste au survol et dans le tableau */
let chartW = 0;
addEventListener('resize', () => { clearTimeout(chartW); chartW = setTimeout(() => { if (!$('dash').hidden) notesChart(fbList()); }, 200); });
function notesChart(fbs) {
  const notes = fbs.filter((r) => r.played === 'oui' && typeof r.note === 'number'), counts = Array(11).fill(0);
  for (const r of notes) counts[Math.max(0, Math.min(10, r.note))]++;
  const box = $('chart'), n = notes.length;
  $('chartSub').textContent = n ? `${plural(n, 'personne a noté', 'personnes ont noté')} le jeu` : 'Les notes de celles et ceux qui ont joué';
  $('chartTable').innerHTML = '<tr><th>Note</th><th>Réponses</th><th>Part</th></tr>' + counts.map((c, i) => `<tr><td>${i}${NB}/${NB}10</td><td>${c}</td><td>${n ? pct(c / n) : '—'}</td></tr>`).join('');
  if (!n) { box.innerHTML = '<div class="a-nodata">Pas encore de note.</div>'; return; }
  /* dessiné à la taille réelle de la carte, pour que les textes gardent leur taille sur téléphone */
  const W = Math.max(300, Math.round(box.clientWidth || 640)), H = W < 480 ? 220 : 250, L = 30, R = 8, T = 30, B = 28, pw = W - L - R, ph = H - T - B, band = pw / 11, bw = Math.min(24, band * 0.6);
  const max = Math.max(...counts), step = max <= 5 ? 1 : max <= 10 ? 2 : max <= 25 ? 5 : max <= 50 ? 10 : Math.ceil(max / 50) * 10, top = Math.max(step, Math.ceil(max / step) * step);
  const y = (v) => T + ph - (v / top) * ph;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Répartition des notes sur 10 : ${counts.map((c, i) => `${i} : ${c}`).join(', ')}">`;
  for (let v = 0; v <= top; v += step) s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="${v ? '#dde6f2' : '#9fb0c9'}" stroke-width="1"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" font-size="12" font-weight="800" fill="#4a5878">${v}</text>`;
  counts.forEach((c, i) => {
    const x = L + band * i + (band - bw) / 2, h = (c / top) * ph, yy = T + ph - h, r = Math.min(4, h, bw / 2);
    s += `<rect class="hit" data-i="${i}" x="${L + band * i}" y="${T - 10}" width="${band}" height="${ph + 10}"/>`;
    if (c) s += `<path class="col" data-i="${i}" fill="#2a6fd6" d="M${x},${yy + h}V${yy + r}Q${x},${yy} ${x + r},${yy}H${x + bw - r}Q${x + bw},${yy} ${x + bw},${yy + r}V${yy + h}Z"/>`;
    if (c && c === max) s += `<text x="${x + bw / 2}" y="${yy - 7}" text-anchor="middle" font-size="13" font-weight="900" fill="#1d2744">${c}</text>`;
    s += `<text x="${L + band * i + band / 2}" y="${H - 8}" text-anchor="middle" font-size="12.5" font-weight="800" fill="#4a5878">${i}</text>`;
  });
  const mean = notes.reduce((a, r) => a + r.note, 0) / n, mx = L + band * (mean + 0.5);
  s += `<line x1="${mx}" x2="${mx}" y1="${T - 14}" y2="${T + ph}" stroke="#1d2744" stroke-width="2"/><text x="${mx}" y="${T - 19}" text-anchor="${mean > 8.5 ? 'end' : mean < 1.5 ? 'start' : 'middle'}" font-size="12.5" font-weight="900" fill="#1d2744">moyenne ${mean.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}</text>`;
  box.innerHTML = s + '</svg><div class="a-tip" hidden></div>';
  const svg = box.querySelector('svg'), tip = box.querySelector('.a-tip');
  const showTip = (e) => {
    const t = e.target.closest('.hit'); if (!t) { tip.hidden = true; return; }
    const i = +t.dataset.i, c = counts[i], rb = box.getBoundingClientRect(), k = rb.width / W;
    tip.innerHTML = `<b>${i}${NB}/${NB}10</b> · ${NOTE_WORD[i]}<br>${plural(c, 'réponse', 'réponses')} (${pct(c / n)})`;
    tip.style.left = `${(L + band * i + band / 2) * k}px`; tip.style.top = `${y(c) * k}px`; tip.hidden = false;
    $$('.col', svg).forEach((p) => p.classList.toggle('on', +p.dataset.i === i));
  };
  svg.addEventListener('pointermove', showTip); svg.addEventListener('pointerdown', showTip);
  svg.addEventListener('pointerleave', () => { tip.hidden = true; $$('.col', svg).forEach((p) => p.classList.remove('on')); });
}
/* barres horizontales : nombre au bout, part au survol */
function hbars(fbs) {
  const n = fbs.length, rows = (box, list) => {
    const max = Math.max(1, ...list.map((x) => x[1]));
    $(box).innerHTML = list.map(([label, c]) => `<div class="a-hbar" title="${esc(label)} : ${c} (${n ? pct(c / n) : '0 %'})"><span>${esc(label)}</span><span class="h-track"><i class="h-fill" style="width:calc((100% - 46px) * ${c / max})${c ? '' : ';display:none'}"></i><b class="h-val">${c}</b></span></div>`).join('');
  };
  const c = (k) => fbs.filter((r) => r.played === k).length, anon = fbs.filter((r) => r.anon !== false).length;
  $('playedSub').textContent = n ? `${plural(n, 'réponse', 'réponses')} au total` : 'Aucune réponse pour l’instant';
  rows('played', [['Oui, a joué', c('oui')], ['A essayé, sans succès', c('essaye')], ['Pas encore', c('non')]]);
  rows('anons', [['Signés', n - anon], ['Anonymes', anon]]);
}

/* ---------------- les avis ---------------- */
function mark(text, q) {
  const safe = esc(text); if (!q) return safe;
  const re = new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
  return safe.replace(re, '<mark>$1</mark>');
}
function renderFb(all) {
  const q = S.q.trim(), fq = fold(q);
  const list = all.filter((r) => {
    if (S.fbf === 'new' && r.done) return false;
    if (S.fbf === 'bugs' && !r.bugs) return false;
    if (S.fbf === 'idees' && !r.idees) return false;
    if (S.fbf === 'named' && r.anon !== false) return false;
    if (S.fbf === 'anon' && r.anon === false) return false;
    if (fq && !fold([r.name, r.avis, r.idees, r.bugs, r.dev].join(' ')).includes(fq)) return false;
    return true;
  });
  if (!list.length) {
    $('listFb').innerHTML = all.length ? '<div class="a-none"><b>Rien ici</b>Aucun avis ne correspond à ce filtre.</div>'
      : '<div class="a-none"><b>Pas encore d’avis</b>Partage le lien du formulaire à la promo : les réponses arrivent ici toutes seules.</div>';
    return;
  }
  const trOk = (id) => !!S.tr[id];
  $('listFb').innerHTML = list.map((r) => {
    const named = r.anon === false, sec = [];
    if (r.avis) sec.push(`<div class="a-sec"><h3>Avis</h3><p>${mark(r.avis, q)}</p></div>`);
    if (r.idees) sec.push(`<div class="a-sec"><h3>Idées</h3><p>${mark(r.idees, q)}</p></div>`);
    if (r.bugs || r.dev) sec.push(`<div class="a-sec bug"><h3>Bugs</h3>${r.bugs ? `<p>${mark(r.bugs, q)}</p>` : ''}${r.dev ? `<small><svg><use href="#i-device"/></svg>${mark(r.dev, q)}</small>` : ''}</div>`);
    const badges = [`<span class="a-badge${r.played === 'essaye' ? ' warn' : ''}">${PLAYED[r.played] || '?'}</span>`];
    if (r.played === 'oui' && typeof r.note === 'number') badges.push(`<span class="a-badge note" style="--c:${NOTE_BG[r.note] || '#e2eaf6'}">${r.note}${NB}/${NB}10 · ${NOTE_WORD[r.note] || ''}</span>`);
    if (named && r.tr) badges.push(`<span class="a-badge tr">${trOk(r.tr) ? 'Dans le trombinoscope' : 'Fiche photo supprimée'}</span>`);
    return `<article class="a-fb${r.done ? ' done' : ' new'}" id="fb-${esc(r.id)}" data-id="${esc(r.id)}">
      <header class="a-head"><span class="a-who">${named ? mark(r.name, q) : '<svg><use href="#i-lock"/></svg>Anonyme'}</span><span class="a-date">${esc(dateOf(r))}</span><span class="a-badges">${badges.join('')}</span></header>
      ${sec.join('') || '<p class="a-empty-txt">Pas de texte : seulement les réponses ci-dessus.</p>'}
      <footer class="a-foot">
        <button type="button" data-act="done" class="${r.done ? 'ok' : ''}"><svg><use href="#i-check"/></svg>${r.done ? 'Lu' : 'Marquer comme lu'}</button>
        ${named && r.tr && trOk(r.tr) ? '<button type="button" data-act="see-tr"><svg><use href="#i-camera"/></svg>Voir sa fiche photo</button>' : ''}
        <button type="button" data-act="del" class="del"><svg><use href="#i-trash"/></svg>Supprimer</button>
      </footer></article>`;
  }).join('');
}
$('fbFilters').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  S.fbf = b.dataset.f; $$('button', $('fbFilters')).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); renderFb(fbList());
});
let qT = 0;
$('q').addEventListener('input', () => { clearTimeout(qT); qT = setTimeout(() => { S.q = $('q').value; renderFb(fbList()); }, 120); });
$('listFb').addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-act]'); if (!b) return;
  const card = b.closest('.a-fb'), id = card.dataset.id, r = S.fb[id]; if (!r) return;
  if (b.dataset.act === 'done') {
    b.disabled = true;
    try { await api(`fb/${id}`, { method: 'PATCH', body: { done: r.done ? null : true } }); if (r.done) delete r.done; else r.done = true; render(); }
    catch (err) { b.disabled = false; toast('Impossible d’enregistrer pour le moment.'); }
  } else if (b.dataset.act === 'see-tr') { tab('tr'); focusCard(`tr-${r.tr}`); }
  else if (b.dataset.act === 'del') {
    const who = r.anon === false ? `de ${r.name}` : 'anonyme';
    if (!(await ask('Supprimer cet avis ?', `L’avis ${who} sera effacé de la base pour de bon. Sa fiche photo, s’il y en a une, reste dans le trombinoscope.`))) return;
    try { await api(`fb/${id}`, { method: 'DELETE' }); delete S.fb[id]; render(); toast('Avis supprimé.'); }
    catch (err) { toast('Suppression impossible pour le moment.'); }
  }
});

/* ---------------- le trombinoscope ---------------- */
const kx = (src, alt, name, wait) => `<div class="kx-card${wait ? ' wait' : ''}"><div class="kx-photo"><img alt="${esc(alt)}"${src ? ` src="${src}"` : ''}></div><img class="kx-frame" src="img/cadre-kinedex.webp" alt="" width="584" height="694">${name ? `<span class="kx-name"><b>${esc(name)}</b></span>` : ''}</div>`;
let io = null;
function renderTr(all) {
  const list = all.filter((r) => S.trf !== 'new' || !r.done), links = fbOfTr();
  const cards = list.map((r) => {
    const th = S.thumbs.get(r.id), n = Math.max(1, Math.min(3, r.n || 1)), pics = [];
    if (r.gone) pics.push(`<div class="a-gone">${kx('', '', r.pun || r.name, false)}<span>Photos effacées<br>(personnage dessiné)</span></div>`);
    else for (let i = 0; i < n; i++) pics.push(`<button type="button" data-act="photo" data-i="${i}" aria-label="Voir la photo ${i + 1} de ${esc(r.name)}">${kx(th && th[i], `Photo ${i + 1}`, i === 0 ? (r.pun || r.name) : '', !th)}</button>`);
    const lg = r.lg ? `<span class="a-ok"><svg><use href="#i-shield"/></svg>4 autorisations données (texte du ${legalDate(r.lg)})</span>` : '<span class="a-ok old">Accord donné (ancienne version du formulaire)</span>';
    return `<article class="a-tr${r.done ? ' done' : ' new'}" id="tr-${esc(r.id)}" data-id="${esc(r.id)}">
      <div class="a-pics">${pics.join('')}</div>
      <div class="a-info"><b>${esc(r.name)}</b>${r.pun ? `<span class="pun">${esc(r.pun)}</span>` : ''}${r.req ? `<p>${esc(r.req)}</p>` : '<p class="a-empty-txt">Pas de demande particulière.</p>'}
        ${lg}<small>${r.gone ? 'Photos effacées' : plural(r.n || 0, 'photo', 'photos')}${links[r.id] ? ' · a aussi donné un avis signé' : ''}</small></div>
      <footer class="a-foot">
        <button type="button" data-act="done" class="${r.done ? 'ok' : ''}"><svg><use href="#i-check"/></svg>${r.done ? 'Lue' : 'Marquer comme lue'}</button>
        ${r.gone ? '' : '<button type="button" data-act="zip"><svg><use href="#i-download"/></svg>Photos (ZIP)</button><button type="button" data-act="drop"><svg><use href="#i-brush"/></svg>Personnage dessiné&#8239;: effacer les photos</button>'}
        ${links[r.id] ? '<button type="button" data-act="see-fb"><svg><use href="#i-link"/></svg>Son avis</button>' : ''}
        <button type="button" data-act="del" class="del"><svg><use href="#i-trash"/></svg>Supprimer</button>
      </footer></article>`;
  });
  if (S.trf === 'all') for (const id of S.orphans) {
    const th = S.thumbs.get(id), n = th ? th.filter(Boolean).length : 1, pics = [];
    for (let i = 0; i < Math.max(1, n); i++) pics.push(`<button type="button" data-act="photo" data-i="${i}" aria-label="Voir la photo ${i + 1}">${kx(th && th[i], `Photo ${i + 1}`, '', !th)}</button>`);
    cards.push(`<article class="a-tr orphan" id="tr-${esc(id)}" data-id="${esc(id)}" data-orphan="1">
      <div class="a-pics">${pics.join('')}</div>
      <div class="a-info"><b>Envoi incomplet</b><p>Des photos sont arrivées sans leur fiche : l’envoi a été coupé (ou il est en train de se faire). La personne pourra le reprendre depuis son téléphone.</p></div>
      <footer class="a-foot"><button type="button" data-act="del" class="del"><svg><use href="#i-trash"/></svg>Supprimer ces photos</button></footer></article>`);
  }
  $('listTr').innerHTML = cards.join('') || (all.length ? '<div class="a-none"><b>Tout est lu</b>Aucune fiche non lue.</div>'
    : '<div class="a-none"><b>Pas encore de fiche</b>Les photos de celles et ceux qui veulent devenir un personnage arriveront ici.</div>');
  /* vignettes chargées quand la fiche arrive à l'écran */
  if (io) io.disconnect();
  io = new IntersectionObserver((entries) => { for (const en of entries) if (en.isIntersecting) { io.unobserve(en.target); loadThumbs(en.target.dataset.id); } }, { rootMargin: '300px' });
  for (const c of $$('.a-tr', $('listTr'))) if (!S.thumbs.has(c.dataset.id) && !(S.tr[c.dataset.id] || {}).gone) io.observe(c);
}
const thumbJobs = new Map();
function loadThumbs(id) {
  if (S.thumbs.has(id) || thumbJobs.has(id)) return;
  thumbJobs.set(id, api(`trt/${id}`).then((v) => {
    S.thumbs.set(id, asList(v));
    const card = $(`tr-${id}`); if (!card) return;
    $$('.a-pics .kx-card', card).forEach((k, i) => { k.classList.remove('wait'); const src = S.thumbs.get(id)[i]; if (src) k.querySelector('.kx-photo img').src = src; });
  }).catch(() => {}).finally(() => thumbJobs.delete(id)));
}
$('trFilters').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  S.trf = b.dataset.f; $$('button', $('trFilters')).forEach((x) => x.setAttribute('aria-pressed', String(x === b))); renderTr(trList());
});
$('listTr').addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-act]'); if (!b) return;
  const card = b.closest('.a-tr'), id = card.dataset.id, r = S.tr[id], orphan = !!card.dataset.orphan;
  const act = b.dataset.act;
  if (act === 'photo') { Box.open(id, +b.dataset.i, orphan ? 'Envoi incomplet' : r.name, orphan ? (S.thumbs.get(id) || []).filter(Boolean).length || 1 : r.n || 1); return; }
  if (act === 'zip' && r) { zipPeople([id]); return; }
  if (act === 'drop' && r) {
    if (!(await ask('Effacer ses photos ?', `Le personnage de ${r.name} est dessiné : ses photos vont être effacées de la base, comme promis dans le formulaire. Sa fiche (nom, jeu de mots, demandes, autorisations) reste. Télécharge-les avant si tu en as encore besoin.`))) return;
    try {
      await Promise.all([api(`trp/${id}`, { method: 'DELETE' }), api(`trt/${id}`, { method: 'DELETE' })]);
      await api(`tr/${id}`, { method: 'PATCH', body: { gone: true } });
      r.gone = true; S.thumbs.delete(id); render(); toast('Photos effacées, fiche gardée.');
    } catch (err) { toast('Effacement impossible pour le moment.'); }
    return;
  }
  if (act === 'see-fb') { const f = fbOfTr()[id]; tab('fb'); S.fbf = 'all'; S.q = ''; $('q').value = ''; $$('button', $('fbFilters')).forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.f === 'all'))); renderFb(fbList()); focusCard(`fb-${f}`); return; }
  if (act === 'done' && r) {
    b.disabled = true;
    try { await api(`tr/${id}`, { method: 'PATCH', body: { done: r.done ? null : true } }); if (r.done) delete r.done; else r.done = true; render(); }
    catch (err) { b.disabled = false; toast('Impossible d’enregistrer pour le moment.'); }
    return;
  }
  if (act === 'del') {
    const name = orphan ? 'ces photos' : `la fiche de ${r.name}`;
    if (!(await ask(orphan ? 'Supprimer ces photos ?' : 'Supprimer cette fiche ?', `Tu vas effacer ${name} et ses photos de la base, pour de bon. Pense à les télécharger avant si tu en as besoin.`))) return;
    try {
      await Promise.all([orphan ? null : api(`tr/${id}`, { method: 'DELETE' }), api(`trp/${id}`, { method: 'DELETE' }), api(`trt/${id}`, { method: 'DELETE' })]);
      delete S.tr[id]; S.orphans = S.orphans.filter((x) => x !== id); S.thumbs.delete(id); render(); toast(orphan ? 'Photos supprimées.' : 'Fiche supprimée.');
    } catch (err) { toast('Suppression impossible pour le moment.'); }
  }
});
function tab(name) {
  S.tab = name;
  for (const t of ['fb', 'tr', 'ret']) { $(`tab-${t}`).setAttribute('aria-selected', String(t === name)); $(`pane-${t}`).hidden = t !== name; }
}
$('tab-fb').addEventListener('click', () => tab('fb'));
$('tab-tr').addEventListener('click', () => tab('tr'));
$('tab-ret').addEventListener('click', () => tab('ret'));
$('alerts').addEventListener('click', (e) => { if (e.target.closest('[data-go-ret]')) { tab('ret'); $('pane-ret').scrollIntoView({ behavior: 'smooth', block: 'start' }); } });

/* ---------------- demandes sur les données (retrait du personnage, effacement…) ---------------- */
/* une demande retrouve la fiche et les avis signés par leur référence (envoyée par l'appareil qui a rempli le formulaire)
   ou par le nom ; un avis anonyme ne peut pas être retrouvé */
function matchesOf(r) {
  const ids = (k) => String(r[k] || '').split(/\s+/).filter(Boolean), nm = fold(r.name).replace(/\s+/g, ' ').trim();
  const sameName = (x) => nm && fold(x).replace(/\s+/g, ' ').trim() === nm;
  const trs = trList().filter((t) => ids('tr').includes(t.id) || sameName(t.name)).map((t) => ({ ...t, byId: ids('tr').includes(t.id) }));
  const fbs = fbList().filter((f) => f.anon === false && (ids('fb').includes(f.id) || sameName(f.name))).map((f) => ({ ...f, byId: ids('fb').includes(f.id) }));
  return { trs, fbs };
}
function renderRet(all) {
  if (!all.length) { $('listRet').innerHTML = '<div class="a-none"><b>Aucune demande</b>Si quelqu’un veut retirer son personnage ou effacer ses données depuis le formulaire, sa demande arrive ici.</div>'; return; }
  $('listRet').innerHTML = all.map((r) => {
    const m = matchesOf(r), d = r.t ? new Date(r.t) : null;
    const when = d ? `${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : 'Date inconnue';
    const late = d && !r.done ? Math.max(0, 30 - Math.floor((Date.now() - r.t) / 864e5)) : null;
    const found = [
      ...m.trs.map((t) => `<li><svg><use href="#i-camera"/></svg><span>Fiche du trombinoscope&#8239;: <b>${esc(t.name)}</b>${t.byId ? ' (même appareil)' : ' (même nom)'}</span><button type="button" data-act="see-tr" data-id="${esc(t.id)}">Voir</button></li>`),
      ...m.fbs.map((f) => `<li><svg><use href="#i-chat"/></svg><span>Avis signé du ${esc(dateOf(f))}${f.byId ? ' (même appareil)' : ' (même nom)'}</span><button type="button" data-act="see-fb" data-id="${esc(f.id)}">Voir</button></li>`)
    ];
    const big = r.what === 'perso' && m.trs.length ? `<button type="button" data-act="wipe-tr" class="del"><svg><use href="#i-trash"/></svg>Effacer ${m.trs.length > 1 ? 'ses fiches' : 'sa fiche'} et ses photos</button>`
      : r.what === 'avis' && m.fbs.length ? `<button type="button" data-act="wipe-fb" class="del"><svg><use href="#i-trash"/></svg>Effacer ${plural(m.fbs.length, 'avis signé', 'avis signés')}</button>` : '';
    return `<article class="a-ret${r.done ? ' done' : ' new'}" id="ret-${esc(r.id)}" data-id="${esc(r.id)}">
      <header class="a-head"><span class="a-who">${esc(r.name)}</span><span class="a-date">${esc(when)}</span><span class="a-badges"><span class="a-badge ${r.what === 'autre' ? '' : 'warn'}">${WHAT[r.what] || r.what}</span>${late !== null ? `<span class="a-badge ${late <= 7 ? 'late' : ''}">${late ? `réponse sous ${plural(late, 'jour', 'jours')}` : 'délai d’un mois dépassé'}</span>` : ''}</span></header>
      ${r.msg ? `<div class="a-sec"><h3>Message</h3><p>${esc(r.msg)}</p></div>` : ''}
      ${r.contact ? `<div class="a-sec"><h3>Pour lui répondre</h3><p>${esc(r.contact)}</p></div>` : ''}
      <div class="a-sec"><h3>Retrouvé dans la base</h3>${found.length ? `<ul class="a-found">${found.join('')}</ul>` : '<p class="a-empty-txt">Rien trouvé à ce nom (déjà effacé, nom écrit autrement, ou avis anonyme).</p>'}</div>
      <footer class="a-foot">
        ${big}
        <button type="button" data-act="done" class="${r.done ? 'ok' : ''}"><svg><use href="#i-check"/></svg>${r.done ? 'Traitée' : 'Marquer comme traitée'}</button>
        <button type="button" data-act="del" class="del soft"><svg><use href="#i-x"/></svg>Supprimer la demande</button>
      </footer></article>`;
  }).join('');
}
$('listRet').addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-act]'); if (!b) return;
  const card = b.closest('.a-ret'), id = card.dataset.id, r = S.ret[id]; if (!r) return;
  const act = b.dataset.act, m = matchesOf(r);
  if (act === 'see-tr') { tab('tr'); S.trf = 'all'; $$('button', $('trFilters')).forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.f === 'all'))); renderTr(trList()); focusCard(`tr-${b.dataset.id}`); return; }
  if (act === 'see-fb') { tab('fb'); S.fbf = 'all'; S.q = ''; $('q').value = ''; $$('button', $('fbFilters')).forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.f === 'all'))); renderFb(fbList()); focusCard(`fb-${b.dataset.id}`); return; }
  if (act === 'done') {
    b.disabled = true;
    try { await api(`ret/${id}`, { method: 'PATCH', body: { done: r.done ? null : true } }); if (r.done) delete r.done; else r.done = true; render(); }
    catch (err) { b.disabled = false; toast('Impossible d’enregistrer pour le moment.'); }
    return;
  }
  if (act === 'wipe-tr') {
    const names = m.trs.map((t) => t.name).join(', ');
    if (!(await ask('Retirer son personnage ?', `La fiche de ${names} et ses photos vont être effacées de la base, pour de bon. Pense aussi à retirer son personnage du jeu à la prochaine mise à jour. La demande sera marquée comme traitée.`))) return;
    try {
      for (const t of m.trs) await Promise.all([api(`tr/${t.id}`, { method: 'DELETE' }), api(`trp/${t.id}`, { method: 'DELETE' }), api(`trt/${t.id}`, { method: 'DELETE' })]);
      await api(`ret/${id}`, { method: 'PATCH', body: { done: true } });
      for (const t of m.trs) { delete S.tr[t.id]; S.thumbs.delete(t.id); }
      r.done = true; render(); toast('Fiche et photos effacées. N’oublie pas le personnage dans le jeu.', 4200);
    } catch (err) { toast('Effacement impossible pour le moment.'); }
    return;
  }
  if (act === 'wipe-fb') {
    if (!(await ask('Effacer ses avis signés ?', `${plural(m.fbs.length, 'avis signé', 'avis signés')} de ${r.name} vont être effacés de la base, pour de bon. La demande sera marquée comme traitée.`))) return;
    try {
      for (const f of m.fbs) await api(`fb/${f.id}`, { method: 'DELETE' });
      await api(`ret/${id}`, { method: 'PATCH', body: { done: true } });
      for (const f of m.fbs) delete S.fb[f.id];
      r.done = true; render(); toast('Avis effacés.');
    } catch (err) { toast('Effacement impossible pour le moment.'); }
    return;
  }
  if (act === 'del') {
    if (!(await ask('Supprimer cette demande ?', `La demande de ${r.name} sera effacée de la base. Garde-la plutôt (marquée comme traitée) tant que tu n’as pas fini de t’en occuper.`))) return;
    try { await api(`ret/${id}`, { method: 'DELETE' }); delete S.ret[id]; render(); toast('Demande supprimée.'); }
    catch (err) { toast('Suppression impossible pour le moment.'); }
  }
});
function focusCard(id) {
  const el = $(id); if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
}

/* ---------------- photos en grand ---------------- */
async function fullPhoto(id, i) {
  const k = `${id}/${i}`;
  if (S.fulls.has(k)) return S.fulls.get(k);
  const v = await api(`trp/${id}/${i}`);
  S.fulls.set(k, v);
  if (S.fulls.size > 12) S.fulls.delete(S.fulls.keys().next().value); /* garder la mémoire légère */
  return v;
}
const Box = {
  id: null, i: 0, n: 1, name: '', token: 0,
  open(id, i, name, n) { this.id = id; this.i = i; this.n = n; this.name = name; $('box').hidden = false; document.body.style.overflow = 'hidden'; this.show(); $('boxClose').focus(); },
  async show() {
    const my = ++this.token, img = $('boxImg');
    $('boxName').textContent = this.name; $('boxCount').textContent = `Photo ${this.i + 1} sur ${this.n}`;
    $('boxPrev').disabled = this.i <= 0; $('boxNext').disabled = this.i >= this.n - 1;
    const th = (S.thumbs.get(this.id) || [])[this.i];
    if (th) img.src = th; else img.removeAttribute('src');
    $('boxSpin').hidden = false;
    try { const src = await fullPhoto(this.id, this.i); if (my !== this.token) return; if (src) img.src = src; else toast('Cette photo n’est pas (ou plus) dans la base.'); }
    catch (e) { if (my === this.token) toast('Impossible de charger la photo.'); }
    finally { if (my === this.token) $('boxSpin').hidden = true; }
  },
  go(d) { const j = this.i + d; if (j < 0 || j >= this.n) return; this.i = j; this.show(); },
  close() { $('box').hidden = true; document.body.style.overflow = ''; this.token++; $('boxImg').removeAttribute('src'); }
};
$('boxClose').addEventListener('click', () => Box.close());
$('boxPrev').addEventListener('click', () => Box.go(-1));
$('boxNext').addEventListener('click', () => Box.go(1));
$('box').addEventListener('click', (e) => { if (e.target === $('box')) Box.close(); });
$('boxDl').addEventListener('click', async () => {
  try { const src = await fullPhoto(Box.id, Box.i); if (src) save(toBlob(src), `${fileName(Box.name)} - photo ${Box.i + 1}.jpg`); }
  catch (e) { toast('Téléchargement impossible pour le moment.'); }
});
addEventListener('keydown', (e) => {
  if (!$('box').hidden) { if (e.key === 'Escape') Box.close(); else if (e.key === 'ArrowLeft') Box.go(-1); else if (e.key === 'ArrowRight') Box.go(1); }
  else if (e.key === 'Escape') closePop();
});

/* ---------------- confirmation ---------------- */
function ask(title, txt) {
  return new Promise((res) => {
    $('askTitle').textContent = title; $('askTxt').textContent = txt; $('ask').hidden = false; $('askNo').focus();
    const done = (v) => { $('ask').hidden = true; $('askYes').onclick = $('askNo').onclick = null; res(v); };
    $('askYes').onclick = () => done(true); $('askNo').onclick = () => done(false);
  });
}

/* ---------------- exports ---------------- */
const today = () => new Date().toISOString().slice(0, 10);
const fileName = (s) => String(s || 'Sans nom').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Sans nom';
function save(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 8000);
}
function toBytes(dataUrl) {
  const bin = atob(dataUrl.slice(dataUrl.indexOf(',') + 1)), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}
const toBlob = (dataUrl) => new Blob([toBytes(dataUrl)], { type: (dataUrl.match(/^data:([^;,]+)/) || [])[1] || 'image/jpeg' });
function csv(rows) {
  return new Blob(['﻿' + rows.map((r) => r.map((v) => { const s = v === undefined || v === null ? '' : String(v); return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
}
function exportFb() {
  const rows = [['Date', 'Heure', 'Signé', 'Nom', 'A joué', 'Note sur 10', 'Avis', 'Idées', 'Bugs', 'Appareil', 'Dans le trombinoscope', 'Lu']];
  for (const r of fbList()) {
    const d = r.t ? new Date(r.t) : null, named = r.anon === false;
    rows.push([d ? d.toLocaleDateString('fr-FR', named ? {} : { timeZone: 'UTC' }) : '', d && named ? d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '', named ? 'oui' : 'non (anonyme)', named ? r.name : '',
      PLAYED[r.played] || r.played || '', typeof r.note === 'number' ? r.note : '', r.avis || '', r.idees || '', r.bugs || '', r.dev || '', named && r.tr ? 'oui' : '', r.done ? 'oui' : 'non']);
  }
  save(csv(rows), `formulaire-avis-${today()}.csv`); toast('Tableau des avis téléchargé.');
}
function exportTr() {
  const links = fbOfTr(), rows = [['Nom', 'Jeu de mots', 'Demandes pour le personnage', 'Photos', 'Autorisations', 'A aussi donné un avis signé', 'Lue']];
  for (const r of trList()) rows.push([r.name, r.pun || '', r.req || '', r.gone ? 'effacées (personnage dessiné)' : r.n || 0, r.lg ? `les 4, texte du ${legalDate(r.lg)}` : 'accord donné', links[r.id] ? 'oui' : '', r.done ? 'oui' : 'non']);
  save(csv(rows), `formulaire-trombinoscope-${today()}.csv`); toast('Tableau du trombinoscope téléchargé.');
}
/* ZIP sans compression (les JPEG sont déjà compressés), noms en UTF-8 */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u) { let c = 0xffffffff; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function zip(files) {
  const enc = new TextEncoder(), parts = [], central = [], now = new Date();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1), date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  let off = 0;
  for (const f of files) {
    const name = enc.encode(f.name), crc = crc32(f.data), size = f.data.length;
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, time, true); h.setUint16(12, date, true);
    h.setUint32(14, crc, true); h.setUint32(18, size, true); h.setUint32(22, size, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
    parts.push(new Uint8Array(h.buffer), name, f.data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true); c.setUint16(12, time, true); c.setUint16(14, date, true);
    c.setUint32(16, crc, true); c.setUint32(20, size, true); c.setUint32(24, size, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), name);
    off += 30 + name.length + size;
  }
  const cs = central.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: 'application/zip' });
}
let zipping = false;
async function zipPeople(ids) {
  if (zipping) return;
  const people = ids.map((id) => [id, S.tr[id]]).filter(([, r]) => r);
  if (!people.length) { toast('Pas encore de photo à télécharger.'); return; }
  zipping = true; $('busy').hidden = false; $('busyFill').style.setProperty('--w', '0%');
  const enc = new TextEncoder(), files = [], used = new Set(), links = fbOfTr();
  try {
    for (let k = 0; k < people.length; k++) {
      const [id, r] = people[k];
      $('busyTxt').textContent = `Photos de ${r.name} (${k + 1} sur ${people.length})…`;
      let folder = fileName(r.name), j = 2; while (used.has(folder.toLowerCase())) folder = `${fileName(r.name)} (${j++})`; used.add(folder.toLowerCase());
      const photos = r.gone ? [] : asList(await api(`trp/${id}`));
      photos.forEach((src, i) => { if (typeof src === 'string' && src.startsWith('data:')) files.push({ name: `${folder}/photo-${i + 1}.jpg`, data: toBytes(src) }); });
      const info = [`Nom : ${r.name}`, `Jeu de mots : ${r.pun || '(aucun)'}`, `Demandes pour le personnage : ${r.req || '(aucune)'}`, `Photos : ${r.gone ? 'effacées (personnage dessiné)' : r.n || photos.length}`, r.lg ? `Autorisations : les 4 données (droit à l’image, photos personnelles, 18 ans ou accord d’un parent, données personnelles), texte du ${legalDate(r.lg)}` : 'Accord pour créer le personnage : oui', links[id] ? 'A aussi donné un avis signé dans le formulaire.' : ''].filter(Boolean).join('\r\n');
      files.push({ name: `${folder}/infos.txt`, data: enc.encode('﻿' + info + '\r\n') });
      $('busyFill').style.setProperty('--w', `${Math.round(((k + 1) / people.length) * 100)}%`);
    }
    const one = people.length === 1;
    save(zip(files), one ? `${fileName(people[0][1].name)} - photos.zip` : `trombinoscope-clash-of-cabs-${today()}.zip`);
    toast(one ? 'Photos téléchargées.' : `${plural(people.length, 'fiche', 'fiches')} dans le ZIP.`);
  } catch (e) {
    toast('Le ZIP n’a pas pu être préparé. Réessaie dans un moment.');
  } finally { zipping = false; $('busy').hidden = true; }
}
function closePop() { $('exportPop').hidden = true; $('exportBtn').setAttribute('aria-expanded', 'false'); }
$('exportBtn').addEventListener('click', (e) => { e.stopPropagation(); const open = $('exportPop').hidden; $('exportPop').hidden = !open; $('exportBtn').setAttribute('aria-expanded', String(open)); });
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-exp]');
  if (b) { closePop(); const k = b.dataset.exp; if (k === 'fb') exportFb(); else if (k === 'tr') exportTr(); else zipPeople(trList().map((r) => r.id)); return; }
  if (!e.target.closest('.a-menu')) closePop();
});

/* ---------------- démarrage ---------------- */
if (KEY) enter(); else showLogin();
window.__admin = { S, load };
