import { MOIS_DEBUT_POIDS } from './badges';
import type { RankCategory } from '../types';

/**
 * Les records des classements du groupe.
 *
 * À ne pas confondre avec `lib/records.ts`, qui tient les records personnels
 * saisis à la main — un maxi au développé, un temps sur 21 km. Ceux-ci ne se
 * saisissent pas : ils se gagnent sur les classements mensuels.
 *
 * Chaque mois, cinq classements désignent un podium : reps, variété, temps,
 * pas et poids. Un record, c'est le **meilleur total mensuel jamais atteint** dans
 * l'un d'eux, et celui qui le détient le garde jusqu'à ce qu'un mois le batte.
 *
 * ── Pourquoi « meilleur mois » et non « meilleur total » ──
 *
 * Parce que c'est la mesure du classement. Un record calculé autrement
 * contredirait l'écran juste à côté : on verrait un record de 12 000 reps
 * sous un classement dont le vainqueur du mois en a fait 4 000, et rien à
 * l'écran n'expliquerait l'écart. Le record est la plus haute marche jamais
 * gravie sur ce podium-là.
 *
 * ── Pourquoi par groupe ──
 *
 * Parce que le classement l'est. Un record « toutes personnes confondues »
 * posé sous un classement de groupe serait un mélange des deux, et son
 * détenteur pourrait ne figurer dans aucun classement visible.
 */

export const CATEGORIES_RECORD: RankCategory[] = ['reps', 'variety', 'time', 'pas', 'poids'];

/** Ce qu'on dit du record, par classement. */
export const LIBELLE_RECORD: Record<RankCategory, { titre: string; court: string; unite: string }> = {
  reps: { titre: 'Recordman des reps', court: 'Reps', unite: 'reps' },
  variety: { titre: 'Recordman de la variété', court: 'Variété', unite: 'exercices' },
  time: { titre: 'Recordman du temps', court: 'Temps', unite: '' },
  pas: { titre: 'Recordman des pas', court: 'Pas', unite: 'pas' },
  poids: { titre: 'Recordman des poids', court: 'Poids', unite: 'kg' },
};

export interface Detenteur {
  uid: string;
  /** Figé au moment du record : un pseudo se change, le record non. */
  nom: string;
  valeur: number;
  /** Le mois où il a été établi, au format YYYY-MM. */
  mois: string;
}

/** Le document `records/{groupId}`. */
export type RecordsGroupe = Partial<Record<RankCategory, Detenteur>>;

/** Les totaux d'une personne sur un mois, un par classement. */
export interface TotauxMois {
  uid: string;
  nom: string;
  reps: number;
  variety: number;
  time: number;
  pas: number;
  poids: number;
}

/**
 * Les records après un mois de plus.
 *
 * Fonction pure, et c'est ce qui permet de la rejouer : sur le mois qui
 * vient de finir comme sur les sept mois d'archive, dans l'ordre ou dans le
 * désordre, le résultat est le même. C'est aussi ce qui la rend sûre à
 * écrire depuis plusieurs téléphones le 1er du mois — chacun ne peut que
 * monter la barre, jamais la baisser.
 *
 * À égalité, le premier à l'avoir fait garde son record : arriver à la même
 * valeur ne destitue personne.
 */
export function appliqueMois(
  actuels: RecordsGroupe,
  mois: string,
  totaux: TotauxMois[]
): RecordsGroupe {
  const suite: RecordsGroupe = { ...actuels };
  for (const cat of CATEGORIES_RECORD) {
    // Le classement des poids n'existe qu'à partir de son mois d'ouverture :
    // un record posé sur un mois antérieur serait gagné sans course.
    if (cat === 'poids' && mois < MOIS_DEBUT_POIDS) continue;
    for (const t of totaux) {
      const valeur = t[cat];
      if (!valeur || valeur <= 0) continue;
      const tenant = suite[cat];
      if (tenant && tenant.valeur >= valeur) continue;
      suite[cat] = { uid: t.uid, nom: t.nom, valeur, mois };
    }
  }
  return suite;
}

/** Les classements dont cette personne détient le record. */
export function recordsDe(records: RecordsGroupe | null, uid: string | undefined): RankCategory[] {
  if (!records || !uid) return [];
  return CATEGORIES_RECORD.filter((c) => records[c]?.uid === uid);
}

/** « 4 186 reps », « 23 h 53 », « 149 602 pas », « 11 710 kg ». */
export function valeurLisible(cat: RankCategory, valeur: number): string {
  if (cat === 'time') {
    const h = Math.floor(valeur / 3600);
    const m = Math.round((valeur % 3600) / 60);
    return h > 0 ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`;
  }
  const n = valeur.toLocaleString('fr-FR');
  const u = LIBELLE_RECORD[cat].unite;
  return u ? `${n} ${u}` : n;
}

const MOIS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];

/** « novembre 2026 » à partir de « 2026-11 ». */
export function moisLisible(mois: string): string {
  const [an, m] = mois.split('-');
  return `${MOIS[Number(m) - 1] ?? m} ${an}`;
}
