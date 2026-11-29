/**
 * Les textes des rappels quotidiens.
 *
 * Un rappel identique tous les soirs finit par ne plus être lu : au bout de
 * deux semaines, « Chef, t'as pris ta créatine ?? » ne fait plus sourire
 * personne et la notification se balaie sans la lire. On tourne donc sur une
 * liste, un texte par jour.
 *
 * Le texte du jour est choisi par le numéro du jour et non au hasard : tout
 * le groupe reçoit le même, et c'est précisément ce qui le rend drôle — on
 * peut en parler entre nous le soir même. Un tirage aléatoire par personne
 * aurait enlevé ça.
 */

export const CREATINE_MESSAGES = [
  // L'original reste en tête de liste : c'est devenu la phrase du groupe.
  "Chef, t'as pris ta créatine ??",
  'La créatine ne se prend pas toute seule.',
  'Tes 5 grammes t\'attendent. Ils commencent à trouver le temps long.',
  'Pas de créatine, pas de muscle-up. C\'est la science.',
  'Le shaker te regarde depuis ce matin.',
  'Un scoop. Un seul. Tu peux le faire.',
  'La créatine, c\'est comme les tractions : c\'est tous les jours.',
  'Quelqu\'un a encore oublié sa créatine. On ne dira pas qui.',
  '5 g. Pas 4. Pas 6. 5.',
  'Si tu lis ça, c\'est que t\'as toujours pas pris ta créatine.',
  'Créatine. Maintenant. On en parle plus.',
  'Tes muscles ont appelé. Ils demandent de l\'eau et de la poudre.',
  'Jour de repos ? La créatine, elle, ne se repose pas.',
  'Rappel : la créatine se prend aussi les jours où t\'as la flemme.',
  'Trente secondes de ta soirée. C\'est tout ce qu\'elle demande.',
];

export const DAILY_CHALLENGE_MESSAGES = [
  // L'original, là aussi.
  "T'as pas encore fait ton défi du jour ! Il te reste la soirée.",
  'Le défi du jour est toujours là. Lui, il ne lâche rien.',
  'Défi du jour : toujours pas coché. On attend.',
  'Minuit approche et ton défi est intact.',
  'Ton défi du jour prend la poussière.',
  'Encore le temps de sauver ta journée.',
  'Le défi du jour ne se fera pas tout seul. On a vérifié.',
  'De l\'XP gratuite, et tu laisses passer ?',
  'Il te reste la soirée. Après, c\'est fini pour aujourd\'hui.',
  'Ton défi du jour t\'a envoyé un message. C\'est celui-ci.',
  'Les autres ont fait le leur. Enfin, certains.',
  'Un défi par jour. On n\'en demande pas plus.',
  'Ce serait dommage de casser la série ce soir.',
  'Le canapé peut attendre dix minutes.',
];

/**
 * Le texte du jour. Le modulo est protégé contre les numéros de jour négatifs
 * (getDayNumber compte depuis le 1er janvier 2026).
 */
export function messageDuJour(messages: string[], jour: number): string {
  return messages[((jour % messages.length) + messages.length) % messages.length];
}

// ──────────────────────────────────────────────────────────────────────────
// Les vannes du soir
// ──────────────────────────────────────────────────────────────────────────
// Même principe que les rappels : une liste, un texte par jour, le même pour
// tout le monde. Celles-ci parlent du groupe, donc elles prennent un nom ou
// un nombre — d'où des fonctions plutôt que des chaînes toutes faites.

/** Le groupe entier n'a rien fait de la journée. */
export const GROUPE_VIDE = [
  'Zéro séance aujourd\'hui. Pour personne. Bravo à tous.',
  'Journée blanche pour le groupe. Les barres n\'ont vu personne.',
  'Aucun d\'entre vous n\'a touché une barre aujourd\'hui. On note.',
  'Le parc a passé la journée seul. Il ne dit rien, mais il pense fort.',
  'Record du jour : 0 séance, 19 excuses.',
];

/** Un membre tient la tête du classement depuis un moment. */
export const LEADER_INTOUCHABLE = [
  (nom: string, jours: number) => `${nom} est en tête depuis ${jours} jours. Quelqu'un compte réagir ?`,
  (nom: string, jours: number) => `${jours} jours que ${nom} mène le classement. C'est long, ${jours} jours.`,
  (nom: string, jours: number) => `${nom} squatte la première place depuis ${jours} jours. Au sens propre, lui au moins.`,
  (nom: string) => `Toujours ${nom} en tête. Toujours.`,
];

/** Un membre n'a pas fait de séance depuis longtemps. */
export const MEMBRE_DISPARU = [
  (nom: string, jours: number) => `${nom} n'a pas touché une barre depuis ${jours} jours. On pense à lui.`,
  (nom: string, jours: number) => `Avis de recherche : ${nom}, vu pour la dernière fois il y a ${jours} jours.`,
  (nom: string, jours: number) => `${jours} jours sans séance pour ${nom}. Le canapé a gagné.`,
  (nom: string) => `Si quelqu'un croise ${nom}, qu'il lui rappelle qu'on fait du sport ici.`,
];

/** Le dimanche soir, le bilan de la semaine. */
export const BILAN_DIMANCHE = [
  (total: number, nom: string, best: number) =>
    `${total} séances pour le groupe cette semaine. ${nom} en a fait ${best} à lui tout seul.`,
  (total: number, nom: string) =>
    `Semaine terminée : ${total} séances au total, et ${nom} devant tout le monde.`,
  (total: number) => `${total} séances cette semaine. La semaine prochaine, on fait mieux.`,
];

/** Dimanche en fin d'après-midi, pour ceux qui n'ont encore rien fait. */
export const DERNIERE_CHANCE = [
  'Il te reste la soirée pour sauver ta semaine. Zéro séance, pour l\'instant.',
  'Dimanche soir. Ta semaine est encore vide. Ça se joue maintenant.',
  'Dernière ligne droite : aucune séance cette semaine. Une suffirait.',
];

/** Le 1er du mois, quand le classement repart de zéro. */
export const RESET_MOIS = [
  'Nouveau mois, classement remis à zéro. Tout le monde à égalité. Ça ne durera pas.',
  'Le classement vient d\'être effacé. Première place à prendre.',
  'Nouveau mois : tes reps d\'hier ne valent plus rien. À toi de jouer.',
];

/** Quand rien de particulier ne se passe — la vanne de fond. */
export const VANNE_GENERIQUE = [
  'Un muscle-up par jour éloigne le médecin. Enfin, pas sûr.',
  'Petit rappel : les tractions ne se font pas toutes seules.',
  'La barre t\'attend. Elle est patiente, mais pas éternelle.',
  'Quelqu\'un dans ce groupe est en train de s\'entraîner. Pas toi.',
  'Le meilleur moment pour s\'entraîner, c\'était hier. Le deuxième meilleur, c\'est là.',
  'Tes bras ne vont pas pousser en regardant ton téléphone.',
  'Rappel du soir : tu as un corps, il sert aussi à ça.',
  'Il paraît que les dips, c\'est bien. On dit ça comme ça.',
];

// ──────────────────────────────────────────────────────────────────────────
// Le défi surprise de l'après-midi
// ──────────────────────────────────────────────────────────────────────────
// Une notification qui demande dix secondes d'effort là où on est. Le but est
// qu'on la lise et qu'on s'exécute en riant.
//
// Ceux qui se comptent portent leurs exercices : s'ils sont validés dans
// l'app, ils s'enregistrent en séance pour de vrai. Les autres — s'étirer,
// prendre l'escalier — restent à cocher sans rien derrière, parce qu'il n'y a
// honnêtement rien à mesurer.
//
// Les identifiants d'exercice sont ceux de `src/lib/exercises.ts` : le client
// y retrouve le nom et la catégorie, qui n'ont donc pas à être recopiés ici.

export interface DefiSurprise {
  id: string;
  texte: string;
  exercices?: { exerciseId: string; reps: number; unit?: 'reps' | 'seconds' }[];
  /** Durée déclarée de la séance, en secondes. Un ordre de grandeur. */
  duree?: number;
}

export const DEFIS_SURPRISE: DefiSurprise[] = [
  {
    id: 'pompes-10',
    texte: 'Fais 10 pompes. Maintenant. Oui, là où tu es.',
    exercices: [{ exerciseId: 'push-ups', reps: 10 }],
    duree: 45,
  },
  {
    id: 'squats-20',
    texte: '20 squats. Tout de suite. Personne ne regarde.',
    exercices: [{ exerciseId: 'squats', reps: 20 }],
    duree: 60,
  },
  {
    id: 'gainage-30',
    texte: 'Gainage, 30 secondes. Le chrono tourne.',
    exercices: [{ exerciseId: 'gainage', reps: 30, unit: 'seconds' }],
    duree: 30,
  },
  {
    id: 'squats-15',
    texte: 'Lève-toi et fais 15 squats. On attend.',
    exercices: [{ exerciseId: 'squats', reps: 15 }],
    duree: 45,
  },
  {
    id: 'traction-1',
    texte: 'Cherche une barre, un portique, une branche. Une traction. Une seule.',
    exercices: [{ exerciseId: 'pull-ups', reps: 1 }],
    duree: 30,
  },
  {
    id: 'pompes-10-reunion',
    texte: '10 pompes. Si t\'es en réunion, 10 pompes mentales, on ne jugera pas.',
    exercices: [{ exerciseId: 'push-ups', reps: 10 }],
    duree: 45,
  },
  // Pas d'exercice pour la chaise contre le mur : la bibliothèque n'en a pas,
  // et la ranger en gainage fausserait les records de gainage.
  { id: 'chaise-30', texte: '30 secondes de chaise contre le mur. C\'est court. Ça ne va pas le paraître.' },
  { id: 'escaliers', texte: 'Monte les escaliers au lieu de l\'ascenseur. Ça compte aussi.' },
  {
    id: 'fentes-15',
    texte: '15 fentes. Oui, en pantalon. On fait avec ce qu\'on a.',
    exercices: [{ exerciseId: 'lunges', reps: 15 }],
    duree: 60,
  },
  { id: 'etirements', texte: 'Étire-toi. Là. Tu viens de le sentir, hein ?' },
];

/** Le défi du jour, choisi comme les autres messages : par le numéro du jour. */
export function defiDuJour(jour: number): DefiSurprise {
  const n = DEFIS_SURPRISE.length;
  return DEFIS_SURPRISE[((jour % n) + n) % n];
}

/** Le membre tiré au sort pour la journée. */
export const PATRON_DU_JOUR = [
  (nom: string) => `${nom} est le patron du jour. Ses règles, sa journée.`,
  (nom: string) => `Patron du jour : ${nom}. Tout le monde lui doit le respect jusqu'à minuit.`,
  (nom: string) => `Aujourd'hui, c'est ${nom} qui décide. Demain, quelqu'un d'autre.`,
];

// ──────────────────────────────────────────────────────────────────────────
// Le temps réel
// ──────────────────────────────────────────────────────────────────────────
// Celles-ci partent à l'instant où ça se produit, donc un texte au hasard et
// non un texte par jour : deux doublages dans la même soirée ne doivent pas
// arriver avec la même phrase.

/** Quelqu'un vient de te passer devant au classement. */
export const DOUBLE = [
  (nom: string, place: number) => `${nom} vient de te doubler. Tu es ${place}e.`,
  (nom: string) => `${nom} est passé devant toi au classement. Comme ça, sans prévenir.`,
  (nom: string, place: number) => `Tu viens de perdre une place. Merci ${nom}. Tu es ${place}e.`,
  (nom: string) => `${nom} t'a dépassé. Il va falloir faire quelque chose.`,
];

/** Un membre du groupe vient de finir sa séance. */
export const SEANCE_FINIE = [
  (nom: string, reps: number) => `${nom} vient de finir une séance. ${reps} reps.`,
  (nom: string, reps: number) => `${reps} reps pour ${nom}. Et toi, t'as fait quoi ?`,
  (nom: string, reps: number) => `${nom} a posé ${reps} reps. L'info est gratuite.`,
];

/** Quelqu'un a répondu à ton annonce d'échange. */
export const ECHANGE_REPONSE = [
  (nom: string) => `${nom} a répondu à ton annonce. À toi de voir.`,
  (nom: string) => `Proposition de ${nom} sur ton échange. Va regarder.`,
  (nom: string) => `${nom} veut traiter avec toi. Les affaires reprennent.`,
];

/** Tirage au hasard, pour les notifications qui partent à l'instant. */
export function auHasard<T>(liste: T[]): T {
  return liste[Math.floor(Math.random() * liste.length)];
}

// ──────────────────────────────────────────────────────────────────────────
// L'event FaceID
// ──────────────────────────────────────────────────────────────────────────
// Quatre notifications en trois semaines, à date fixe : elles ne tournent
// donc pas. Chacune est écrite pour son matin et ne sera lue qu'une fois.

/** Lundi 9 novembre, 10h : l'event s'ouvre. */
export const FACEID_LANCEMENT =
  'Trente-six visages sont dans la nature. Deux boosters t\'attendent pour commencer le fichier.';

/** Les bascules de semaine, dans l'ordre. */
export const FACEID_SEMAINE = [
  'Trois nouvelles missions, trois boosters à aller chercher. Celles de la semaine dernière sont perdues.',
  'Dernière série de missions. Après, il n\'y a plus de boosters à gagner.',
];

/**
 * Le jour de la fermeture, et non la veille.
 *
 * La veille, le message tombait le 29 novembre — le jour où commence la
 * saison 2. Deux annonces le même jour, dont une qui parle de la fin d'un
 * event : autant la garder pour le 30, quand il reste vraiment quelques
 * heures et que l'urgence est réelle.
 */
export const FACEID_DERNIER_JOUR =
  'Dernier jour pour boucler les missions. Le fichier ferme ce soir, complet ou non.';

// ──────────────────────────────────────────────────────────────────────────
// Le rappel des pas, 21h
// ──────────────────────────────────────────────────────────────────────────
// Même principe que la créatine : une liste, un texte par jour, le même pour
// tout le monde. 21h parce que la journée de marche est finie et que le
// chiffre du podomètre ne bougera plus — le noter plus tôt revient à en
// perdre une partie.

/**
 * Le rattrapage de 23 h, pour ceux qui n'ont toujours rien noté.
 *
 * Ton différent du rappel de 21 h, et volontairement : à deux heures
 * d'intervalle, le même reproche écrit deux fois de la même façon ne se lit
 * plus. Celui-ci joue l'urgence — il reste une heure avant que le jour
 * bascule et que les pas ne soient plus notables.
 */
export const PAS_MESSAGES_TARD = [
  'Oooh dépêche-toi de noter tes pas ! Minuit arrive et ils partent avec.',
  'Plus qu\u2019une heure ! Note tes pas avant que la journée ne les emporte.',
  'Dernière ligne droite : tes pas du jour ne sont toujours pas notés.',
  'Oooh, tes pas ! Une heure avant minuit, après c\u2019est trop tard.',
  'Minuit approche et ton podomètre est encore au chômage technique.',
  'Vite, tes pas ! Dans une heure ils deviennent les pas d\u2019hier, et hier ne se note pas.',
  'Tu allais oublier. Note tes pas, il te reste une heure.',
  'Oooh dépêche ! Les pas d\u2019aujourd\u2019hui se notent aujourd\u2019hui.',
  'Rattrapage de 23 h : tes pas, maintenant, avant que le jour ne tourne.',
  'Encore debout ? Parfait, note tes pas avant de l\u2019être plus.',
  'Ultime rappel du jour. Tes pas, ou rien.',
  'Une heure avant minuit, et toujours rien de noté. Oooh dépêche-toi !',
];

export const PAS_MESSAGES = [
  'Ouvre CaliCrew et note tes pas du jour. Ton podomètre a bossé, sois correct.',
  'Tes pas du jour ne sont pas notés. Ton podomètre fait semblant de rien, mais il est vexé.',
  'Combien de pas aujourd\u2019hui ? Note-les dans CaliCrew, sinon officiellement tu n\u2019as pas bougé.',
  'Regarde ton podomètre, recopie le chiffre dans CaliCrew. Trente secondes, même en marchant.',
  'Pas notés = pas comptés. Deux secondes de travail pour des kilomètres de gloire.',
  'Note tes pas dans CaliCrew. Oui, même les 400 pas du frigo au canapé.',
  'Il te reste une mission aujourd\u2019hui : noter tes pas. Elle se fait assis.',
  'Ton podomètre a tout vu, tout compté, et attend que tu le recopies dans CaliCrew.',
  'Note tes pas avant de dormir, c\u2019est plus simple que de t\u2019en souvenir demain.',
  'Dernier appel pour les pas du jour. Après, ils deviennent des pas fantômes.',
  'Tu as marché. Bravo. Maintenant ouvre CaliCrew et prouve-le.',
  'Rappel : les pas se notent dans CaliCrew. La marche ne se déclare pas elle-même.',
];

