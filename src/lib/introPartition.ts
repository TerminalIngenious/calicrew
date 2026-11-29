/**
 * La partition de l'intro de saison, et l'alphabet que le bus sait tracer.
 *
 * Séparé de la scène 3D parce que trois endroits s'en servent — la scène,
 * le composant qui pose le texte, et la feuille de style qui cale ses
 * délais dessus — et qu'un module qui n'exporte pas qu'un composant casse
 * le rechargement à chaud de Vite.
 *
 * Toutes les longueurs sont en unités monde, et une unité vaut à peu près
 * un mètre : un immeuble fait vingt unités de large, une lettre vingt-deux
 * de haut.
 */

/**
 * Les repères, en secondes. IntroSaison.css s'y cale.
 *
 * Le bus roule depuis la première image : on plonge sur une ligne déjà en
 * service, pas sur un bus qui attend qu'on arrive. Son trajet est le mot
 * lui-même, et c'est en reprenant de l'altitude qu'on s'en aperçoit.
 */
export const T_PLONGEE = 1.2;   // fin de la descente sur la ville
export const T_MONTEE = 4.9;    // la caméra commence à prendre de l'altitude
export const T_TRACE_FIN = 6.6; // le bus finit sa ligne, le mot est entier
export const T_REVELE = 7.4;    // la caméra est à son altitude finale
export const T_FIN = 8.6;       // fin de la tenue, début du fondu

/** Largeur de monde visible à l'écran, en unités. C'est l'altitude. */
export const VUE_CIEL = 900;
export const VUE_RUE = 130;

/**
 * Chaque lettre est une polyligne unique, dans une boîte de 0 à 1.
 *
 * Une seule ligne par lettre, parce que le bus ne peut pas sauter : là où
 * un tracé normal lèverait le crayon — la barre du F, le ventre du B — il
 * repasse sur son propre trait, ce qui ne se voit pas sur une traînée.
 *
 * Seules les lettres de « Fous du bus » sont dessinées. Une saison dont le
 * nom en demande d'autres les ajoute ici ; en attendant, `motEcrivable`
 * le dit et l'intro affiche son titre en texte plutôt que des trous.
 */
const LETTRES: Record<string, [number, number][]> = {
  F: [[1, 0], [0, 0], [0, 1], [0, 0.46], [0.74, 0.46]],
  O: cercle(),
  U: [[0, 0], [0, 0.62], [0.08, 0.84], [0.28, 0.97], [0.5, 1], [0.72, 0.97], [0.92, 0.84], [1, 0.62], [1, 0]],
  S: [[0.96, 0.14], [0.74, 0.02], [0.36, 0], [0.09, 0.1], [0.02, 0.27], [0.16, 0.42], [0.56, 0.5],
      [0.9, 0.58], [1, 0.74], [0.93, 0.91], [0.64, 1], [0.26, 0.98], [0.04, 0.86]],
  D: [[0, 1], [0, 0], [0.5, 0], [0.82, 0.14], [0.98, 0.42], [0.98, 0.6], [0.82, 0.86], [0.5, 1], [0, 1]],
  B: [[0, 1], [0, 0], [0.58, 0], [0.86, 0.12], [0.9, 0.3], [0.62, 0.47], [0, 0.47],
      [0.62, 0.47], [0.94, 0.62], [0.9, 0.86], [0.58, 1], [0, 1]],
};

function cercle(): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 26; i++) {
    const a = -Math.PI / 2 + (i / 26) * Math.PI * 2;
    pts.push([0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5]);
  }
  return pts;
}

export function motEcrivable(lignes: string[]): boolean {
  return lignes.length > 0 && lignes.every((l) => [...l].every((c) => c === ' ' || !!LETTRES[c]));
}

/*
 * Les lettres font la taille de plusieurs pâtés de maisons.
 *
 * C'est ce qui permet de ne pas les reconnaître depuis la rue : à hauteur
 * de bus, le trajet n'est qu'une succession de virages, et le mot
 * n'apparaît qu'en prenant de l'altitude. Des lettres plus petites se
 * liraient d'emblée et il n'y aurait plus rien à révéler.
 */
const LARGEUR_L = 34;
const HAUTEUR_L = 50;
const ECART_L = 13;
const ESPACE = 24;
const INTERLIGNE = 30;

/** Un point du tracé, à plat sur le sol. `trace` à faux = le bus se déplace sans fumer. */
export interface PointTrace { x: number; z: number; trace: boolean }

/** Les points du mot, dans l'ordre où le bus les parcourt. */
export function cheminMot(lignes: string[], cx: number, cz: number): PointTrace[] {
  const hauteurBloc = lignes.length * HAUTEUR_L + (lignes.length - 1) * INTERLIGNE;
  const points: PointTrace[] = [];
  let premier = true;

  lignes.forEach((ligne, rang) => {
    const largeur = [...ligne].reduce(
      (somme, c) => somme + (c === ' ' ? ESPACE : LARGEUR_L) + ECART_L, -ECART_L
    );
    let x = cx - largeur / 2;
    const z = cz - hauteurBloc / 2 + rang * (HAUTEUR_L + INTERLIGNE);

    for (const c of ligne) {
      if (c === ' ') { x += ESPACE + ECART_L; continue; }
      const forme = LETTRES[c];
      if (!forme) { x += LARGEUR_L + ECART_L; continue; }
      forme.forEach(([u, v], i) => {
        points.push({
          x: x + u * LARGEUR_L,
          z: z + v * HAUTEUR_L,
          // Le déplacement vers une nouvelle lettre ne laisse pas de
          // fumée : c'est ce qui sépare les mots au lieu de les souligner.
          trace: !(i === 0 && !premier),
        });
        premier = false;
      });
      x += LARGEUR_L + ECART_L;
    }
  });
  return points;
}

/**
 * Le nom de la saison, coupé en deux lignes pour un écran de téléphone.
 *
 * La coupe se fait au mot le plus proche du milieu : « Fous du bus » donne
 * « FOUS » et « DU BUS », pas « FOUS DU » et « BUS », qui laisserait une
 * seconde ligne de trois lettres sous une première deux fois plus longue.
 */
export function deuxLignes(titre: string): string[] {
  const mots = titre.toUpperCase().split(/\s+/).filter(Boolean);
  if (mots.length < 2) return mots;
  let coupe = 1;
  let meilleur = Infinity;
  for (let i = 1; i < mots.length; i++) {
    const ecart = Math.abs(mots.slice(0, i).join(' ').length - mots.slice(i).join(' ').length);
    if (ecart < meilleur) { meilleur = ecart; coupe = i; }
  }
  return [mots.slice(0, coupe).join(' '), mots.slice(coupe).join(' ')];
}

// ── Petites courbes, partagées par la scène ───────────────────────────────

export const borne = (v: number) => Math.max(0, Math.min(1, v));
/** Part de l'intervalle [a, b] écoulée à l'instant t. */
export const part = (t: number, a: number, b: number) => borne((t - a) / (b - a));
export const sortie = (p: number) => 1 - Math.pow(1 - p, 3);
export const entreeSortie = (p: number) =>
  p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
