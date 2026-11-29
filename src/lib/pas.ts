import { useCallback, useEffect, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { useAuth } from '../contexts/AuthContext';
import type { UserProgress } from '../types';
import { dayKey } from './creatine';
import { ENDURANCE_XP_MAX_JOUR, getCurrentSeason, needsSeasonReset, startNewSeason, accordeXp } from './passes';

/**
 * Les pas de la journée.
 *
 * Tout le monde a un podomètre dans la poche, mais aucun moyen de le lire
 * depuis une page web : HealthKit n'a pas d'API web, et passer par l'app
 * Raccourcis demanderait à chacun d'installer quelque chose. On saisit donc
 * le chiffre à la main, comme la créatine.
 *
 * Le barème n'est pas inventé : il se déduit de celui qui existe déjà. Courir
 * vaut 48 XP de l'heure, marcher la moitié, soit 24. Une marche normale fait
 * environ 6 000 pas de l'heure. D'où 250 pas pour 1 XP — c'est le tarif de la
 * marche, exprimé en pas au lieu de minutes.
 *
 * Et les pas rapportent de l'XP, jamais des reps : 10 000 pas ne doivent pas
 * venir écraser 300 tractions au classement du mois.
 */

/** Les trois premiers mille pas sont ceux de la vie courante, pas du sport. */
export const PAS_SEUIL = 3000;

/** 250 pas = 1 XP, soit le tarif horaire de la marche converti. */
export const PAS_PAR_XP = 250;

/** Au-delà, c'est une faute de frappe — personne ne fait cent mille pas. */
export const PAS_MAX = 100000;

export function pasXp(pas: number): number {
  return Math.max(0, Math.floor((pas - PAS_SEUIL) / PAS_PAR_XP));
}

/**
 * La longueur d'un pas, en mètres.
 *
 * Une valeur unique pour tout le monde : la longueur d'un pas dépend de la
 * taille et de l'allure, mais la demander à chacun ferait un réglage de plus
 * à remplir pour une précision dont personne n'a besoin ici. 0,75 m est la
 * moyenne adulte habituelle ; l'écart réel va de 0,70 à 0,80, soit moins de
 * 7 % sur le total.
 */
export const METRES_PAR_PAS = 0.75;

/**
 * Les pas d'une journée convertis en kilomètres.
 *
 * Le seuil des 3 000 pas s'applique ici comme pour l'XP, et pour la même
 * raison : ce sont les pas de la vie courante. Sans lui, une quête « parcours
 * 10 km à pied » se validerait toute seule en une semaine d'existence
 * ordinaire, sans que personne ait marché pour.
 */
export function pasKm(pas: number): number {
  return (Math.max(0, pas - PAS_SEUIL) * METRES_PAR_PAS) / 1000;
}

/**
 * Les kilomètres marchés entre deux instants, d'après les pas notés.
 *
 * On avance de jour en date plutôt qu'en ajoutant vingt-quatre heures : les
 * deux nuits de changement d'heure font des journées de 23 et 25 heures, et
 * un pas de 24 h y saute ou répète une clé.
 *
 * La fenêtre d'une quête commence à 10 h et non à minuit, alors que les pas
 * sont comptés par jour calendaire. Les journées retenues sont donc celles
 * que la fenêtre traverse : pour une semaine qui s'ouvre le lundi à 10 h,
 * les sept jours du lundi au dimanche.
 */
export function kmDesPas(
  jours: Record<string, number> | undefined,
  debut: number,
  fin: number
): number {
  if (!jours) return 0;
  let total = 0;
  for (const d = new Date(debut); d.getTime() < fin; d.setDate(d.getDate() + 1)) {
    total += pasKm(jours[dayKey(d)] || 0);
  }
  return total;
}

/** Les pas qu'il reste à faire avant le prochain XP. */
export function prochainPalier(pas: number): number {
  if (pas < PAS_SEUIL) return PAS_SEUIL - pas;
  return PAS_PAR_XP - ((pas - PAS_SEUIL) % PAS_PAR_XP);
}

interface Jour { date: string; xp: number }

/**
 * Ce que vaut une nouvelle saisie, en tenant compte de ce qui a déjà été payé.
 *
 * Trois choses s'entremêlent ici et aucune ne peut être ignorée :
 *
 * - on peut corriger ses pas dix fois dans la journée, et il ne faut payer
 *   que la différence — sinon saisir 5 000 puis 10 000 rapporterait le prix
 *   de 15 000 ;
 * - le plafond quotidien était partagé avec la course et le vélo, du temps
 *   où une sortie versait du CaliPass. Elle n'en verse plus, donc le terme
 *   `autre` vaut zéro passé le jour en cours — il reste pour solder
 *   proprement les journées déjà entamées, pas par nostalgie ;
 * - une correction à la baisse doit reprendre l'XP versée en trop, d'où un
 *   delta qui peut être négatif.
 */
export function recalcule(
  pas: number,
  jour: string,
  enduranceJour: Jour | undefined,
  pasJour: Jour | undefined
): { delta: number; endurance: Jour; pas: Jour } {
  const dejaPas = pasJour?.date === jour ? pasJour.xp : 0;
  const dejaTout = enduranceJour?.date === jour ? enduranceJour.xp : 0;
  // Ce qui vient de la course et du vélo, et qui n'est pas à nous.
  const autre = Math.max(0, dejaTout - dejaPas);

  const cible = Math.max(0, Math.min(pasXp(pas), ENDURANCE_XP_MAX_JOUR - autre));
  return {
    delta: cible - dejaPas,
    endurance: { date: jour, xp: autre + cible },
    pas: { date: jour, xp: cible },
  };
}

/** On garde un an de saisies, comme la créatine. */
const GARDE_JOURS = 400;

export function usePas() {
  const { user } = useAuth();
  /*
   * L'uid est gardé avec la donnée plutôt que remis à zéro dans l'effet : un
   * `setJours({})` au début de l'effet provoquerait un rendu de plus à chaque
   * changement de joueur, et surtout afficherait les pas du précédent le
   * temps que l'abonnement se rebranche.
   */
  const [etat, setEtat] = useState<{ uid?: string; jours: Record<string, number> }>({ jours: {} });

  useEffect(() => {
    if (!user) return;
    return onSnapshot(
      doc(db, 'userProgress', user.uid),
      (snap) => {
        const data = snap.data();
        setEtat({ uid: user.uid, jours: (data?.pasJours as Record<string, number>) || {} });
      },
      (err) => {
        console.error('Pas indisponibles :', err);
        setEtat({ uid: user.uid, jours: {} });
      }
    );
  }, [user]);

  const aJour = etat.uid === user?.uid;
  const jours = aJour ? etat.jours : {};
  const loading = !!user && !aJour;

  const aujourdhui = dayKey();
  const pasDuJour = jours[aujourdhui] || 0;

  const enregistre = useCallback(
    async (valeur: number) => {
      if (!user) return;
      const pas = Math.max(0, Math.min(PAS_MAX, Math.round(valeur)));
      const snap = await import('firebase/firestore').then(({ getDoc }) =>
        getDoc(doc(db, 'userProgress', user.uid))
      );
      const data = snap.data() || {};

      const { delta, endurance, pas: compteur } = recalcule(
        pas,
        aujourdhui,
        data.enduranceXpDay,
        data.pasXpDay
      );

      /*
       * La bascule de saison se fait d'ordinaire à l'ouverture du Pass.
       *
       * Si elle n'a pas encore eu lieu, l'XP des pas s'ajouterait au total de
       * la saison précédente et disparaîtrait à la première visite du Pass,
       * sans que personne ne voie rien passer. On fait donc ici la même chose
       * que l'enregistrement d'une séance.
       */
      const saison = getCurrentSeason();
      const bascule =
        saison && needsSeasonReset(data as UserProgress, saison.id)
          ? startNewSeason(data as UserProgress, saison.id)
          : null;
      const base = (bascule || data) as UserProgress;

      /* Les coffres des paliers franchis passent par accordeXp : les pas
         donnent de l'XP de pass comme une quête, ils doivent donner les
         mêmes récompenses de palier. */
      const { passXp, chestsToOpen } = accordeXp(base, delta, saison);

      /* La liste des coffres n'est réécrite que si elle change vraiment.
         Entre la lecture et l'écriture, un coffre a pu être gagné ailleurs —
         le renvoyer telle qu'on l'a lue l'effacerait. */
      const coffresBouges =
        !!bascule || chestsToOpen.length !== ((data.chestsToOpen as unknown[] | undefined)?.length || 0);

      // On élague les vieilles entrées à l'écriture : sans ça la carte de
      // progression grossirait indéfiniment, un champ par jour.
      const suivants: Record<string, number> = { ...(data.pasJours || {}), [aujourdhui]: pas };
      const gardes = Object.keys(suivants).sort().slice(-GARDE_JOURS);
      const elague = Object.fromEntries(gardes.map((k) => [k, suivants[k]]));

      await setDoc(
        doc(db, 'userProgress', user.uid),
        {
          pasJours: elague,
          pasXpDay: compteur,
          enduranceXpDay: endurance,
          passXp,
          ...(coffresBouges ? { chestsToOpen } : {}),
          /* Le champ de saison ne part que s'il y a bascule : un document de
             progression né d'un `merge` n'en a pas forcément, et Firestore
             refuse d'écrire `undefined`. */
          ...(bascule ? { currentSeasonId: bascule.currentSeasonId } : {}),
        },
        { merge: true }
      );
    },
    [user, aujourdhui]
  );

  return { pasDuJour, jours, loading, enregistre };
}


// ── Les pas qu'on a marchés en séance ──

/**
 * Pas par kilomètre.
 *
 * Une foulée de marche fait environ 77 cm, soit 1 300 pas au kilomètre. Un
 * seul chiffre pour la marche et la marche rapide : la foulée rapide est un
 * peu plus longue, mais la précision qu'on gagnerait à la distinguer serait
 * fausse de toute façon — personne ne mesure sa foulée.
 */
export const PAS_PAR_KM = 1300;

const EXOS_MARCHE = new Set(['walk', 'fast-walk']);

interface SeanceMarche {
  date?: string;
  createdAt?: number;
  completed?: boolean;
  exercises?: { exerciseId?: string; runDistance?: number }[];
}

/** Les pas d'une séance, déduits des kilomètres marchés. */
export function pasDeSeance(session: SeanceMarche): number {
  const km = (session.exercises || [])
    .filter((ex) => ex.exerciseId && EXOS_MARCHE.has(ex.exerciseId))
    .reduce((total, ex) => total + (ex.runDistance || 0), 0);
  return Math.round(km * PAS_PAR_KM);
}

/**
 * Les pas d'un mois, saisie à la main et marches loguées confondues.
 *
 * Le maximum des deux par jour, et surtout pas la somme : le podomètre du
 * téléphone a déjà compté les pas de la marche qu'on vient de loguer, donc
 * les additionner reviendrait à les compter deux fois. Le plus élevé des
 * deux est la meilleure estimation de ce qu'on a réellement marché — celui
 * qui n'ouvre jamais la tuile a au moins ses marches, celui qui saisit son
 * total du téléphone a déjà tout.
 */
export function pasDuMoisTotal(
  jours: Record<string, number> | undefined,
  sessions: SeanceMarche[],
  mois: string
): number {
  // Les marches du jour s'additionnent entre elles — deux sorties font deux
  // fois les pas. C'est seulement face à la saisie manuelle qu'on prend le
  // plus grand des deux.
  const marches = new Map<string, number>();
  for (const s of sessions) {
    if (!s.completed) continue;
    const jour = s.createdAt ? dayKey(new Date(s.createdAt)) : s.date;
    if (!jour || !jour.startsWith(mois)) continue;
    const pas = pasDeSeance(s);
    if (pas === 0) continue;
    marches.set(jour, (marches.get(jour) || 0) + pas);
  }

  const parJour = new Map<string, number>(marches);
  for (const [jour, n] of Object.entries(jours || {})) {
    if (!jour.startsWith(mois)) continue;
    parJour.set(jour, Math.max(parJour.get(jour) || 0, n || 0));
  }

  return [...parJour.values()].reduce((total, n) => total + n, 0);
}
