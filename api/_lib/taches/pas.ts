import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getDb, configureWebPush, sendTo, getDayKey, getDayNumber } from '../push.js';
import { lisAbonnements } from '../groupe.js';
import { PAS_MESSAGES, PAS_MESSAGES_TARD, messageDuJour } from '../messages.js';

/**
 * Les deux rappels des pas, à 21 h et à 23 h, heure de Paris.
 *
 * Ils partent à tous les abonnés et non à une famille de préférences : les
 * réglages de l'app ne proposent plus qu'un interrupteur, « notifications
 * oui ou non », et les familles ne servent qu'au serveur pour les
 * abonnements d'avant. Un rappel de plus n'a pas besoin de sa propre case.
 *
 * Seuls ceux qui n'ont pas encore noté leurs pas du jour le reçoivent, et le
 * second ne part donc qu'à ceux que le premier n'a pas suffi à convaincre :
 * rappeler quelque chose de déjà fait est le meilleur moyen de faire couper
 * les notifications.
 */
const HEURES_PARIS = [21, 23];

const TZ_PARIS = 'Europe/Paris';

/**
 * Le décalage de Paris sur UTC aujourd'hui : 1 l'hiver, 2 l'été.
 *
 * Vercel déclenche ses crons en UTC et ne connaît pas les fuseaux. Quatre
 * crons sont donc déclarés — 19, 20, 21 et 22 UTC — et seuls les deux qui
 * tombent sur 21 h et 23 h de Paris aujourd'hui vont au bout. Le décalage
 * est mesuré et non écrit en dur, comme pour le défi surprise : sans ça, le
 * rappel de 23 h arriverait à minuit passé au printemps, c'est-à-dire le
 * lendemain, pour une journée qui vient de commencer.
 */
export function decalageParis(maintenant = new Date()): number {
  const paris = new Date(maintenant.toLocaleString('en-US', { timeZone: TZ_PARIS }));
  const utc = new Date(maintenant.toLocaleString('en-US', { timeZone: 'UTC' }));
  return Math.round((paris.getTime() - utc.getTime()) / 3600000);
}

/** L'heure qu'il est à Paris, 0 à 23. */
function heureParis(): number {
  return Number(
    new Intl.DateTimeFormat('en-GB', { timeZone: TZ_PARIS, hour: '2-digit', hour12: false }).format(new Date())
  );
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  /*
   * On compare l'heure *programmée* du cron, et non l'heure qu'il est.
   *
   * Vercel déclenche ses crons dans l'heure, pas à la minute : un cron de
   * 17 h UTC est déjà parti à 17 h 48. En lisant l'horloge, un cron en
   * retard se croirait hors créneau et le rappel ne partirait jamais.
   *
   * Un cron sans `h` est un ancien cron de 20 h UTC resté en place le temps
   * d'un déploiement : on le traite comme le rappel de 21 h.
   */
  const demandee = req.query.h === undefined ? 20 : Number(req.query.h);
  const creneaux = HEURES_PARIS.map((h) => h - decalageParis());
  const rang = creneaux.indexOf(demandee);
  if (rang < 0) return res.status(200).json({ skipped: true, heure: demandee, creneaux });

  /*
   * Le garde-fou de minuit, pour le seul rappel tardif.
   *
   * Si un cron de 22 h UTC part avec une heure de retard, il est minuit
   * passé à Paris : `getDayKey` rend déjà le jour suivant, tout le monde
   * paraît n'avoir rien noté, et le groupe reçoit « dépêche-toi » à
   * 0 h 30 pour une journée qui vient de commencer. Mieux vaut sauter le
   * rappel que l'envoyer faux.
   */
  if (rang === 1 && heureParis() < 12) {
    return res.status(200).json({ skipped: true, raison: 'minuit passé' });
  }

  configureWebPush();
  const db = getDb();

  const abonnes = await lisAbonnements(db);
  if (abonnes.length === 0) return res.status(200).json({ targeted: 0, sent: 0, skipped: 0 });

  const jour = getDayKey();
  const progressions = await db.getAll(
    ...abonnes.map((a) => db.collection('userProgress').doc(a.uid))
  );
  const notes = new Set(
    progressions
      .filter((p) => {
        const pas = (p.data()?.pasJours as Record<string, number> | undefined)?.[jour];
        return typeof pas === 'number' && pas > 0;
      })
      .map((p) => p.id)
  );

  const restants = abonnes.filter((a) => !notes.has(a.uid));
  const tard = rang === 1;

  const results = await Promise.all(
    restants.map((a) =>
      sendTo(a, {
        title: tard ? 'Vite, tes pas ! 👟' : 'Note tes pas 👟',
        body: messageDuJour(tard ? PAS_MESSAGES_TARD : PAS_MESSAGES, getDayNumber()),
        /*
         * Une étiquette par créneau. Avec la même, le rappel de 23 h
         * remplacerait celui de 21 h en silence — sans son ni vibration —
         * et personne ne le verrait avant d'allumer son téléphone.
         */
        tag: `pas-${jour}-${rang}`,
        url: '/',
      })
    )
  );

  const sent = results.filter(Boolean).length;
  return res.status(200).json({ jour, creneau: HEURES_PARIS[rang], targeted: restants.length, sent, skipped: notes.size });
}
