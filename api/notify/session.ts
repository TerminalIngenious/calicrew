import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getDb, configureWebPush, sendTo, getDayKey } from '../_lib/push.js';
import { uidDuJeton } from '../_lib/auth.js';
import {
  lisAbonnements, veutGroupe, lisNoms, statsDe, lisMois, classement,
  type Abonnement,
} from '../_lib/groupe.js';
import { DOUBLE, auHasard } from '../_lib/messages.js';

/**
 * Appelée à la fin d'une séance.
 *
 * Une seule notification en sort, celle qui pique : « untel vient de te
 * doubler », envoyée aux seuls joueurs qui viennent de perdre une place.
 *
 * Il y en avait une seconde, qui annonçait au reste du groupe qu'untel avait
 * fini sa séance. Elle est retirée : à dix-neuf, c'est une notification par
 * jour et par personne qui ne demande rien et n'apprend rien — l'info est
 * dans le classement, qui est à un doigt. Celle du doublage reste, parce
 * qu'elle s'adresse à quelqu'un en particulier et qu'elle appelle une
 * réponse.
 *
 * Le corps de la requête ne sert à rien : le serveur recalcule lui-même les
 * compteurs du joueur depuis ses séances. Ce qui arrive du téléphone ne
 * décide donc ni du contenu, ni des destinataires.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const uid = await uidDuJeton(req);
  if (!uid) return res.status(401).json({ error: 'Unauthorized' });

  configureWebPush();
  const db = getDb();

  const progressRef = db.collection('userProgress').doc(uid);
  const avant = lisMois((await progressRef.get()).data());
  const stats = await statsDe(db, uid);
  const apres = stats.mois;

  await progressRef.set({ moisCourant: apres }, { merge: true });

  const abonnes = await lisAbonnements(db);
  const parUid = new Map<string, Abonnement>(abonnes.map((a) => [a.uid, a]));
  const noms = await lisNoms(db);
  const moi = noms.get(uid) || 'Quelqu\'un';

  const groupes = await db.collection('groups').where('memberIds', 'array-contains', uid).get();
  if (groupes.empty) return res.status(200).json({ doubles: 0, envoyes: 0 });

  // Une seule notification par personne, même si on partage plusieurs groupes.
  const doubles = new Set<string>();
  const places = new Map<string, number>();

  for (const g of groupes.docs) {
    const membres = await classement(db, (g.data().memberIds as string[]) || [], noms);
    membres.forEach((m, i) => {
      if (m.uid === uid) return;
      // Dépassé : il était devant avant la séance, il est derrière après.
      if (m.reps >= avant.reps && m.reps < apres.reps) {
        doubles.add(m.uid);
        places.set(m.uid, i + 1);
      }
    });
  }

  const envois: Promise<boolean>[] = [];

  for (const cible of doubles) {
    const sub = parUid.get(cible);
    if (!sub || !veutGroupe(sub)) continue;
    envois.push(sendTo(sub, {
      title: 'Classement',
      body: auHasard(DOUBLE)(moi, places.get(cible) || 0),
      /* Une étiquette par doubleur et par jour : avec une étiquette fixe,
         se faire doubler deux fois dans la journée n'alertait qu'une fois —
         la seconde notification remplaçait la première en silence. */
      tag: `double-${uid}-${getDayKey()}`,
      url: '/group',
    }));
  }

  const envoyes = (await Promise.all(envois)).filter(Boolean).length;
  return res.status(200).json({ doubles: doubles.size, envoyes });
}
