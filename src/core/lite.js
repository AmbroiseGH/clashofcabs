import { G } from './save.js';

/* ================= Clash of Cab's Lite (branche « lite ») =================
   Une version d'essai pour réviser l'UE14 avant l'examen, sans donner le jeu complet avant sa version finale.
   L'essai dure une année fictive d'exercice : les démarches, les remplacements chez Thomas (Mériniaque) et Julien
   (Maransin), la première déclaration 2035. Après le 12e mois de remplacement, Pascale Matué remercie le joueur
   (Career.liteEnd) au lieu de faire venir Mathieu avec son offre d'assistanat.
   Ensuite, on peut continuer à jouer (remplacements chez Thomas, passants, Kinédex, 2035 chaque janvier), mais
   la création du cabinet et les voyages vers les autres régions restent fermés jusqu'à la version finale.
   Leaf module: it only reads the save. */
export const LITE = true;
export const liteOver = () => !!(G.flags && G.flags.liteEnd);
export const LITE_LOCK = 'Disponible dans la <b>version finale</b> du jeu !';
export const LITE_SHORT = 'Version finale';
/* the maps of the Lite: Mériniaque always, Maransin only during the trial year (Julien's remplacements) */
export const liteMapOpen = (to) => to === 'main' || (to === 'maransin' && !liteOver());
/* the map each vehicle of the shop leads to */
export const VEH_MAP = { velo: 'maransin', bateau: 'reunion', jet: 'michigan', fusee: 'moon' };
/* the remplacements go on: during the year, and after the end of the trial (Thomas still needs remplaçants) */
export const remplGoesOn = () => G.monthsRempl < 12 || liteOver();
