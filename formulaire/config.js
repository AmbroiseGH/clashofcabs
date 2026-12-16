/* Formulaire Clash of Cab's : réglages communs au formulaire (index.html) et à sa page admin (admin.html).
   Les réponses vont dans la même base Firebase que les statistiques du jeu (Realtime Database « ifmkgames »),
   écrites par simples requêtes REST, sans bibliothèque. Les règles de la base (regles-firebase.json) n'acceptent
   que des fiches neuves et bien formées, et personne ne peut les lire sans le secret de la base (page admin).
   - fb/<id>   un avis : anonyme ou signé, a joué ou non, note sur 10, avis, idées, bugs (+ type d'appareil)
   - tr/<id>   une fiche du trombinoscope : nom, jeu de mots, demandes, nombre de photos, accord pour les photos
   - trp/<id>/<n>, trt/<id>/<n>   ses photos (JPEG en texte base64) et leurs vignettes
   Une fiche anonyme n'est jamais reliée au trombinoscope : les deux partent séparément. */
export const DB = 'https://ifmkgames-default-rtdb.europe-west1.firebasedatabase.app';

/* tests en local : ?db=http://127.0.0.1:9101 (émulateur Firebase) ; ignoré sur le vrai site */
const QS = new URLSearchParams(location.search);
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
export const BASE = ((LOCAL && QS.get('db')) || DB).replace(/\/+$/, '');

/* les mêmes limites que les règles de la base */
export const LIMITS = { name: 80, text: 4000, pun: 200, req: 2000, photos: 3 };
/* photos : côté le plus long et qualité JPEG ; la base refuse au-delà de 1 600 000 caractères (photo) et 160 000 (vignette) */
export const PHOTO = { max: 1920, q: 0.86, len: 1600000, thumb: 360, tq: 0.8, tlen: 160000 };
