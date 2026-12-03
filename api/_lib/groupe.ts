import type { Firestore } from 'firebase-admin/firestore';
import type { Subscription } from './push.js';

/**
 * Un abonnement avec ses préférences.
 *
 * Les deux nouvelles familles sont volontairement « opt-out » : un champ
 * absent vaut oui. Les abonnements créés avant leur existence n'ont pas ces
 * champs, et les lire comme des refus aurait privé de tout le groupe ceux qui
 * avaient activé les rappels les premiers.
 */
export interface Abonnement extends Subscription {
  creatine?: boolean;
  dailyChallenge?: boolean;
  groupe?: boolean;
  ambiance?: boolean;
}

export async function lisAbonnements(db: Firestore): Promise<Abonnement[]> {
  const snap = await db.collection('pushSubscriptions').get();
  return snap.docs
    .map((d) => d.data() as Abonnement)
    // Un abonnement périmé garde ses préférences, le temps que l'app le
    // répare à la prochaine ouverture, mais n'a plus d'adresse où écrire.
    .filter((a) => !!a.endpoint && !!a.keys);
}

export function veutAmbiance(a: Abonnement): boolean {
  return a.ambiance !== false;
}

export function veutGroupe(a: Abonnement): boolean {
  return a.groupe !== false;
}

/**
 * Compteurs du mois d'un joueur, calculés par `statsDe`.
 *
 * Ils étaient aussi rangés dans `userProgress.moisCourant` pour éviter de
 * relire les séances de tout le groupe à chaque fin de séance. Plus personne
 * ne les lit depuis là : les deux notifications qui s'en servaient — le
 * doublage au classement et l'annonce des séances — ont été retirées.
 */
export interface MoisCourant {
  /** YYYY-MM : des compteurs d'un autre mois doivent être lus comme zéro. */
  mois: string;
  reps: number;
  seances: number;
  /** Fin de la dernière séance, en epoch ms. */
  derniere: number;
  /**
   * Jour du dernier « untel a fini une séance » envoyé au groupe.
   *
   * Plus rien ne l'écrit : la diffusion au groupe a été retirée. Le champ
   * reste déclaré parce qu'il traîne encore dans les documents existants, et
   * qu'un type qui ment sur ce qu'on peut y lire ne sert personne.
   */
  dernierPing?: string;
}

export const MOIS_VIDE: Omit<MoisCourant, 'mois'> = { reps: 0, seances: 0, derniere: 0 };

/** Clé du mois courant à Paris. */
export function moisCourant(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit',
  }).format(new Date());
}

/** Les compteurs d'un joueur, ramenés à zéro s'ils datent d'un autre mois. */

/**
 * Les répétitions d'une séance.
 *
 * Reprend exactement la règle de `src/lib/stats.ts` : une série en secondes
 * range sa valeur dans le même champ `reps`, et la compter ici ferait d'un
 * gainage de 60 s le meilleur exercice du groupe.
 */
export function repsDeSeance(session: Record<string, unknown>): number {
  const exercices = (session.exercises as ExerciceLog[] | undefined) || [];
  return exercices.reduce((total, ex) => {
    if (ex.unit === 'seconds') return total;
    return total + (ex.sets || []).reduce((s, set) => s + (set.completed ? set.reps || 0 : 0), 0);
  }, 0);
}

interface ExerciceLog {
  unit?: string;
  sets?: { completed?: boolean; reps?: number }[];
}


export interface Stats {
  mois: MoisCourant;
  /** Séances depuis lundi, et depuis minuit. */
  semaine: number;
  aujourdhui: number;
}

/** Tout ce qu'on sait d'un joueur en une lecture de ses séances. */
export async function statsDe(db: Firestore, uid: string): Promise<Stats> {
  const mois = moisCourant();
  const debutMois = debutDuMois();
  const debutSemaine = debutDeSemaine();
  const debutJour = debutDuJour();
  const snap = await db.collection('sessions').where('userId', '==', uid).get();

  let reps = 0;
  let seances = 0;
  let derniere = 0;
  let semaine = 0;
  let aujourdhui = 0;
  for (const d of snap.docs) {
    const s = d.data();
    if (!s.completed) continue;
    const quand = (s.createdAt as number) || 0;
    if (quand > derniere) derniere = quand;
    if (quand >= debutSemaine) semaine += 1;
    if (quand >= debutJour) aujourdhui += 1;
    if (quand < debutMois) continue;
    seances += 1;
    reps += repsDeSeance(s);
  }

  return { mois: { mois, reps, seances, derniere }, semaine, aujourdhui };
}

/**
 * Lundi de cette semaine à minuit, heure de Paris.
 *
 * Le recul se fait sur la date civile et non en retirant des millisecondes :
 * la semaine du changement d'heure dure 167 ou 169 heures, et un calcul en
 * millisecondes placerait la frontière à 23h ou 1h du matin.
 */
export function debutDeSemaine(): number {
  const jour = jourDeSemaine();
  // Dimanche appartient à la semaine qui s'achève, pas à celle qui commence.
  const recul = jour === 0 ? 6 : jour - 1;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const lundi = new Date(Date.UTC(get('year'), get('month') - 1, get('day') - recul));
  return zonedToEpoch(lundi.getUTCFullYear(), lundi.getUTCMonth() + 1, lundi.getUTCDate(), 0);
}

/** Premier jour du mois à minuit, heure de Paris. */
export function debutDuMois(): number {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return zonedToEpoch(get('year'), get('month'), 1, 0);
}

/** Minuit d'aujourd'hui, heure de Paris. */
export function debutDuJour(): number {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return zonedToEpoch(get('year'), get('month'), get('day'), 0);
}

/** Jour de la semaine à Paris, 0 = dimanche. */
export function jourDeSemaine(): number {
  const nom = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Paris', weekday: 'short',
  }).format(new Date());
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(nom);
}

/** Quantième du mois à Paris. */
export function quantieme(): number {
  return Number(
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', day: '2-digit' })
      .format(new Date())
  );
}

function zonedToEpoch(y: number, m: number, d: number, hour: number): number {
  const guess = Date.UTC(y, m - 1, d, hour, 0, 0);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Paris',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false,
  }).formatToParts(new Date(guess));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(
    get('year'), get('month') - 1, get('day'), get('hour') % 24, get('minute'), get('second')
  );
  return guess - (asUtc - guess);
}

export interface Membre {
  uid: string;
  nom: string;
  reps: number;
  seances: number;
  derniere: number;
}

/** Les noms d'affichage, par uid. */
export async function lisNoms(db: Firestore): Promise<Map<string, string>> {
  const snap = await db.collection('users').get();
  const noms = new Map<string, string>();
  for (const d of snap.docs) {
    const data = d.data();
    if (data.uid) noms.set(data.uid as string, (data.displayName as string) || 'Quelqu\'un');
  }
  return noms;
}


/**
 * L'heure du jour pour une famille de notifications.
 *
 * Le plan Hobby ne déclenche un cron qu'une fois par jour : impossible de
 * tirer une heure au hasard depuis un cron unique. On inscrit donc un cron
 * par heure possible, chacun portant la sienne en paramètre, et c'est la
 * fonction ci-dessous qui dit laquelle est de service aujourd'hui. Les autres
 * se réveillent, lisent, et repartent sans rien envoyer.
 *
 * Le tirage dépend du numéro du jour et de rien d'autre : tout le groupe doit
 * recevoir la notification à la même heure, sinon la vanne du soir n'est plus
 * une vanne partagée. Le brassage évite la régularité d'un simple modulo, qui
 * aurait donné un cycle visible en quatre jours.
 *
 * Les heures sont en UTC et ne suivent pas le changement d'heure : ces
 * notifications sont faites pour tomber n'importe quand, une heure de
 * décalage entre l'été et l'hiver ne se remarque pas. Seules la créatine et
 * le défi du jour ont une heure à tenir.
 */
export function heureDuJour(jour: number, heures: number[], sel: number): number {
  // Un brassage par bits et non une multiplication : sur quatre heures, une
  // suite linéaire du numéro du jour redonnait un cycle de quatre jours,
  // parfaitement prévisible au bout d'une semaine.
  let h = (jour + sel) | 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x45d9f3b);
  h ^= h >>> 16;
  h = Math.imul(h, 0x45d9f3b);
  h ^= h >>> 16;
  return heures[Math.abs(h) % heures.length];
}
