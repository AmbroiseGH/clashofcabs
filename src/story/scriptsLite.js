import { G, gx } from '../core/save.js';
import { say } from './talk.js';

/* ================= Clash of Cab's Lite: the end of the trial year (Pascale Matué) ================= */
export const LITE_SCRIPTS = {
  async liteEnd() {
    await say('mentor', 'happy', `${G.pseudo} ! Une année d'exercice déjà : tes démarches, tes premiers remplacements, ta première déclaration 2035… Bravo !`);
    await say('mentor', 'happy', "Merci d'avoir joué à la version Lite de Clash of Cab's !");
    await say('mentor', 'think', 'Plein de nouveaux personnages sont en cours de conception… après les partiels, bien sûr !');
    await say('mentor', 'happy', `Et un mode en ligne est à l'étude. Alors reste bien ${gx('branché', 'branchée')} !`);
    await say('mentor', 'think', 'En attendant, tu peux continuer à jouer : remplacements chez Thomas, questions des passants, Kinédex, déclaration 2035 chaque janvier. Ton propre cabinet et les voyages vers les autres régions arriveront avec la version finale.');
    await say('mentor', 'happy', "Et bon courage pour l'examen de l'UE14 : tu viens de tout réviser en jouant !");
  }
};
