import { STATS_DB } from '../core/stats.js';

/* ================= Codes cadeaux (de l'argent offert à un joueur) =================
   Le jeu n'a pas de serveur de comptes : chaque partie vit dans l'appareil du joueur. Un code cadeau porte donc
   lui-même son montant, avec une petite signature pour qu'on ne puisse pas en inventer un au hasard :
     100K-ABCD-EFGH   = 100 000 € · ABCD = numéro du code · EFGH = signature
   Les codes se créent dans le mode admin (« Codes cadeaux »). Un code ne sert qu'une fois :
   - dans l'appareil (liste des codes déjà pris, localStorage « coc-gifts »), même après « Recommencer la partie » ;
   - pour tous les joueurs : le premier qui l'utilise l'inscrit dans la base Firebase (cad/<numéro>), et la base
     refuse toute deuxième inscription (règle « !data.exists() »). Tant que cette règle n'est pas collée dans Firebase,
     la base refuse de répondre et le code ne sert qu'une fois par appareil.
   La signature est dans ce fichier, lisible par qui ouvre le code source : elle arrête les essais au hasard,
   pas un étudiant curieux qui lirait le code. */
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // ni 0/O, ni 1/I/L : rien à confondre en le recopiant
const SALT = 'coc-cadeau-2026';
const MAX_K = 1000;                                // au plus 1 000 000 € par code
const BETA = typeof window !== 'undefined' && !!window.__beta;
const USED = BETA ? 'coc-beta-gifts' : 'coc-gifts';
const PATH = BETA ? 'beta/cad' : 'cad';

function sign(k, id) {   // FNV-1a 32 bits, écrit en 4 lettres
  let h = 0x811c9dc5;
  for (const c of `${SALT}|${k}|${id}`) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  let s = '';
  for (let i = 0; i < 4; i++) { s += ABC[h % ABC.length]; h = Math.floor(h / ABC.length); }
  return s;
}
const used = () => { try { return JSON.parse(localStorage.getItem(USED) || '[]'); } catch (e) { return []; } };
const markUsed = (id) => { try { localStorage.setItem(USED, JSON.stringify([...used(), id])); } catch (e) { /* navigation privée */ } };

export const Gift = {
  /* nouveau code pour `euros` (arrondi au millier) */
  make(euros) {
    const k = Math.round(euros / 1000);
    if (!(k >= 1 && k <= MAX_K)) return null;
    const id = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => ABC[b % ABC.length]).join('');
    return `${k}K-${id}-${sign(k, id)}`;
  },
  /* lit un code tapé (espaces, tirets et minuscules acceptés) : { k, id, euros } ou null */
  parse(text) {
    const m = String(text || '').toUpperCase().replace(/[^0-9A-Z]/g, '').match(/^(\d{1,4})K([A-Z2-9]{4})([A-Z2-9]{4})$/);
    if (!m) return null;
    const k = +m[1], id = m[2];
    if (!(k >= 1 && k <= MAX_K) || [...id + m[3]].some((c) => !ABC.includes(c)) || sign(k, id) !== m[3]) return null;
    return { k, id, euros: k * 1000 };
  },
  /* vérifie et réserve le code. Réponse : { ok: true, euros } ou { ok: false, why } */
  async redeem(text) {
    const c = Gift.parse(text);
    if (!c) return { ok: false, why: 'Ce code n’existe pas. Vérifie les lettres et les chiffres.' };
    if (used().includes(c.id)) return { ok: false, why: 'Ce code a déjà été utilisé sur cet appareil.' };
    const url = `${STATS_DB}/${PATH}/${c.id}.json`;
    try {
      const r = await fetch(url);
      if (r.ok) {
        if ((await r.json()) !== null) return { ok: false, why: 'Ce code a déjà été utilisé.' };
        const w = await fetch(url, { method: 'PUT', body: JSON.stringify({ '.sv': 'timestamp' }) });
        if (!w.ok) return { ok: false, why: 'Ce code a déjà été utilisé.' };   // pris par quelqu'un d'autre juste avant
      } else if (r.status !== 401 && r.status !== 403) {
        return { ok: false, why: 'Le serveur ne répond pas. Réessaie dans un moment.' };
      }
      /* 401/403 : règles pas encore collées dans Firebase, le code ne sert qu'une fois sur cet appareil */
    } catch (e) {
      return { ok: false, why: 'Il faut être connecté à Internet pour utiliser un code cadeau.' };
    }
    markUsed(c.id);
    return { ok: true, euros: c.euros };
  }
};
