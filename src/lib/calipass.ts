import { doc, runTransaction } from 'firebase/firestore';
import { db } from './firebase';
import { accordeXp, getCurrentSeason, needsSeasonReset, startNewSeason } from './passes';
import type { CardRarity, UserProgress } from '../types';

/**
 * La seule façon de créditer du CaliPass sur un document de progression.
 *
 * ── Pourquoi une transaction ──
 *
 * `passXp` est un compteur, et trois écrans l'augmentaient chacun à sa façon :
 * on lisait la valeur, on ajoutait, on réécrivait. Entre la lecture et
 * l'écriture, tout ce qui a touché le même champ ailleurs disparaît — et comme
 * personne ne lit son pass en permanence, la perte ne se voit que des heures
 * plus tard.
 *
 * C'est arrivé pour de vrai : un échange de doublons, lui transactionnel, a
 * détruit les cartes et crédité le CaliPass ; une saisie de pas faite ensuite a
 * réécrit `passXp` depuis une version antérieure du document. Les cartes sont
 * restées détruites — la saisie des pas ne touche pas à la collection — et
 * le compteur est revenu à son ancienne valeur. Des milliers de CaliPass partis
 * sans trace, et aucun des deux codes n'était faux pris isolément.
 *
 * Ici la lecture et l'écriture sont dans la même transaction : Firestore
 * rejoue l'opération si le document a bougé entre les deux.
 *
 * ── Ce que la fonction écrit ──
 *
 * Seulement les champs qui changent. Un `updateDoc` avec l'objet entier
 * ramène toutes les valeurs de la copie qu'on tient en mémoire, y compris
 * celles qu'un autre écran vient de modifier — c'est la même perte, par une
 * autre porte.
 */
export async function ajouteCaliPass(
  uid: string,
  /**
   * Ce qu'il y a à faire, calculé sur la version lue dans la transaction —
   * jamais sur une copie d'écran. Rendre `null` annule l'écriture.
   */
  calcule: (stored: UserProgress) => { xp: number; champs?: Record<string, unknown> } | null
): Promise<{ passXp: number; chestsToOpen: { rarity: CardRarity; pool: string }[] } | null> {
  const saison = getCurrentSeason();

  return runTransaction(db, async (tx) => {
    const ref = doc(db, 'userProgress', uid);
    const snap = await tx.get(ref);
    if (!snap.exists()) return null;
    const stored = snap.data() as UserProgress;

    /* La bascule de saison se fait d'ordinaire à l'ouverture du Pass. Si elle
       n'a pas encore eu lieu, ce CaliPass s'ajouterait au total de la saison
       précédente et disparaîtrait à la première visite du Pass. */
    const bascule = saison && needsSeasonReset(stored, saison.id) ? startNewSeason(stored, saison.id) : null;
    const base = bascule || stored;

    const quoi = calcule(base);
    if (!quoi) return null;

    const { passXp, chestsToOpen } = accordeXp(base, quoi.xp, saison);

    /* La liste des coffres n'est réécrite que si elle change vraiment : entre
       deux lectures un coffre a pu être ouvert ailleurs, et la renvoyer telle
       quelle le rendrait. */
    const coffresBouges = !!bascule || chestsToOpen.length !== (stored.chestsToOpen || []).length;

    tx.update(ref, {
      passXp,
      ...(coffresBouges ? { chestsToOpen } : {}),
      // Firestore refuse `undefined` : un document né d'un `merge` n'a pas
      // toujours de champ de saison.
      ...(bascule ? { currentSeasonId: bascule.currentSeasonId } : {}),
      ...(quoi.champs || {}),
    });

    return { passXp, chestsToOpen };
  });
}
