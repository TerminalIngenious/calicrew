import { useEffect, useState } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from './firebase';
import { CATEGORIES_RECORD, type Detenteur, type RecordsGroupe } from './recordsGroupe';
import type { RankCategory } from '../types';

export interface RecordDetenu {
  categorie: RankCategory;
  detenteur: Detenteur;
}

/**
 * Les records qu'une personne détient, tous groupes confondus.
 *
 * Tous groupes, parce qu'un badge suit la personne et non le groupe où elle
 * l'a obtenu : on l'affiche sur son profil, pas sur un classement.
 *
 * Déduit à la lecture et jamais stocké. Un badge de recordman écrit dans la
 * progression de son détenteur y resterait le jour où il perd le record —
 * il faudrait aller le retirer, depuis un autre téléphone que le sien, et
 * c'est exactement le genre de nettoyage qui n'arrive jamais.
 */
export function useRecordsDetenus(uid: string | undefined): RecordDetenu[] {
  const [detenus, setDetenus] = useState<RecordDetenu[]>([]);

  useEffect(() => {
    // Pas de remise à zéro synchrone ici : poser un état au premier tour
    // d'un effet relance un rendu pour rien, et la page des badges ne
    // change jamais de personne en cours de route.
    if (!uid) return;
    let annule = false;
    getDocs(collection(db, 'records'))
      .then((snap) => {
        if (annule) return;
        const trouves: RecordDetenu[] = [];
        for (const d of snap.docs) {
          const r = d.data() as RecordsGroupe;
          for (const categorie of CATEGORIES_RECORD) {
            const detenteur = r[categorie];
            // Un même classement peut être détenu dans deux groupes : on ne
            // garde que le plus haut, sinon la même médaille s'affiche deux
            // fois avec deux valeurs différentes.
            if (!detenteur || detenteur.uid !== uid) continue;
            const deja = trouves.find((t) => t.categorie === categorie);
            if (deja && deja.detenteur.valeur >= detenteur.valeur) continue;
            if (deja) trouves.splice(trouves.indexOf(deja), 1);
            trouves.push({ categorie, detenteur });
          }
        }
        setDetenus(trouves);
      })
      // Les records sont un ornement : s'ils ne se lisent pas, la section
      // n'apparaît pas et le reste de la page fonctionne.
      .catch(() => setDetenus([]));
    return () => { annule = true; };
  }, [uid]);

  return detenus;
}
