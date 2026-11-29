/**
 * La partition de l'intro de saison.
 *
 * Séparée de la scène parce que la feuille de style cale ses délais
 * dessus, et qu'un module qui n'exporte pas qu'un composant casse le
 * rechargement à chaud de Vite.
 *
 * Les longueurs de la scène sont en mètres : le bus en fait douze.
 */

/** Les repères, en secondes. IntroSaison.css s'y cale. */
export const T_PASSAGE = 2.1;    // le bus finit de passer devant l'objectif
export const T_ARRET = 3.7;      // il est à l'arrêt, la caméra est devant
export const T_GIROUETTE = 4.1;  // la girouette commence à défiler
export const T_DESTINATION = 5.9;// elle se cale sur le nom de la saison
export const T_FIN = 7.8;        // fin de la tenue, début du fondu

// ── Petites courbes ──────────────────────────────────────────────────────

export const borne = (v: number) => Math.max(0, Math.min(1, v));
/** Part de l'intervalle [a, b] écoulée à l'instant t. */
export const part = (t: number, a: number, b: number) => borne((t - a) / (b - a));
export const sortie = (p: number) => 1 - Math.pow(1 - p, 3);
/** Un freinage : très vite au début, posé à la fin. */
export const freinage = (p: number) => 1 - Math.pow(1 - p, 4.5);
export const entreeSortie = (p: number) =>
  p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
/** Interpolation entre deux valeurs. */
export const entre = (a: number, b: number, p: number) => a + (b - a) * p;
