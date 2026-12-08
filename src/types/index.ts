/** Unité d'une série : répétitions, ou secondes pour les exercices isométriques. */
export type SetUnit = 'reps' | 'seconds';

export interface Exercise {
  id: string;
  name: string;
  category: 'push' | 'pull' | 'legs' | 'core' | 'renfo' | 'skill' | 'crossfit' | 'running' | 'velo' | 'sportco' | 'danse';
  isCustom?: boolean;
  canBeWeighted?: boolean;
  /** Unité proposée par défaut. Absent = 'reps'. */
  defaultUnit?: SetUnit;
}

export interface SetLog {
  /** Nombre de répétitions, ou de secondes si l'exercice est en unité 'seconds'. */
  reps: number;
  completed: boolean;
  /** Charge de cette série. Absent = celle de l'exercice, la charge peut varier en cours de séance. */
  weight?: number;
}

export type WeightType = 'body' | 'halteres' | 'barre';

export interface ExerciseLog {
  exerciseId: string;
  exerciseName: string;
  exerciseCategory: string;
  targetSets: number;
  targetReps: number;
  sets: SetLog[];
  /** Absent = 'reps', pour rester compatible avec les séances existantes. */
  unit?: SetUnit;
  weighted?: boolean;
  weight?: number;
  weightType?: WeightType;
  runDuration?: number;
  runDistance?: number;
  runElevation?: number;
}

export interface Session {
  id: string;
  userId: string;
  date: string;
  exercises: ExerciseLog[];
  completed: boolean;
  createdAt: number;
  duration?: number;
  startedAt?: number;
  mode?: 'standard' | 'amrap';
  amrapDuration?: number;
  amrapRounds?: number;
  /**
   * Nom du WOD. Absent sur les anciennes séances, qui étaient toutes des
   * Cindy : l'affichage retombe alors sur « AMRAP ».
   */
  amrapName?: string;
  /**
   * Séance qui ne rapporte pas de coffre : rattrapage d'un défi juste après
   * une vraie séance, ou essai dans l'app. Les reps comptent quand même, c'est
   * la récompense qu'on renonce à toucher deux fois.
   */
  noReward?: boolean;
  /**
   * Façon de dérouler la séance. 'circuit' enchaîne un tour de tous les
   * exercices avant de recommencer, au lieu de finir un exercice puis de
   * passer au suivant. Les données ne changent pas, seul l'ordre d'affichage.
   */
  layout?: 'exercise' | 'circuit';
  /**
   * L'échauffement, à part des exercices.
   *
   * Il fait partie de la séance — on le lance avec elle, son temps court
   * dans son chrono — mais pas de ses chiffres : trente secondes de cercles
   * de bras n'ont rien à faire dans les reps, l'XP ou les records.
   */
  warmup?: WarmupItem[];
  /** Le moment où on est passé à la séance. Absent : l'échauffement reste. */
  warmupDoneAt?: number;
}

export interface WarmupItem {
  id: string;
  name: string;
  value: number;
  unit: 'reps' | 'seconds';
}

// ── Programs ──

export interface ProgramExercise {
  exerciseId: string;
  exerciseName: string;
  exerciseCategory: string;
  targetSets: number;
  targetReps: number;
  unit?: SetUnit;
  weighted?: boolean;
  weight?: number;
  weightType?: WeightType;
}

export interface Program {
  id: string;
  name: string;
  /** Absent = 'standard' : les programmes d'avant sont tous en séries/reps. */
  kind?: 'standard' | 'amrap';
  /** Durée du chrono, pour un programme AMRAP. */
  amrapMinutes?: number;
  description?: string;
  createdBy: string;
  creatorName: string;
  exercises: ProgramExercise[];
  isPublic: boolean;
  createdAt: number;
}

/**
 * La fiche publique d'un membre.
 *
 * Lisible par tout le groupe : le classement, le chat et les profils en ont
 * besoin. Rien de sensible n'y entre — voir UserPrive.
 */
export interface UserProfile {
  uid: string;
  displayName: string;
  createdAt: number;
}

/**
 * Ce qu'un membre est seul à pouvoir lire, dans `usersPrive/{uid}`.
 *
 * À part, et non dans un champ de `users` : une règle Firestore autorise ou
 * refuse un document entier, jamais un champ. Tant que l'adresse e-mail
 * vivait dans la fiche publique, n'importe quel membre connecté pouvait lire
 * celle de tous les autres.
 */
export interface UserPrive {
  email: string;
  /**
   * Date de naissance, au format YYYY-MM-DD.
   *
   * La date et non l'âge : un âge rangé en base devient faux au premier
   * anniversaire, et plus personne ne saurait quand il a été saisi. Absente
   * pour tous les comptes créés avant l'arrivée de l'inscription guidée.
   */
  naissance?: string;
}

export interface Group {
  id: string;
  name: string;
  code: string;
  createdBy: string;
  memberIds: string[];
  pendingIds: string[];
  createdAt: number;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  totalReps: number;
  /** Pas du mois en cours. Lu dans userProgress, pas dans les séances. */
  totalPas: number;
  totalSets: number;
  sessionsCount: number;
  totalDuration: number;
  exerciseVariety: number;
  /** Kilos soulevés dans le mois : somme des charge × reps. */
  totalPoids: number;
  avatarCardId?: string;
  avatarCadre?: CadreAvatar;
}

/**
 * Le cadrage d'un avatar dans son cercle.
 *
 * Les cartes sont des portraits en pied, des photos de groupe recadrées, des
 * visages collés en haut : aucun cadrage automatique ne pouvait convenir aux
 * trois catalogues à la fois. Le joueur place lui-même ce qu'il veut voir.
 *
 * Les décalages sont en pourcentage du diamètre du cercle, pas en pixels :
 * le même cadrage doit tenir sur l'avatar de 64 px du profil comme sur celui
 * de 28 px du chat.
 */
export interface CadreAvatar {
  x: number;
  y: number;
  /** Agrandissement. Jamais sous 1, sinon un vide apparaît dans le cercle. */
  z: number;
}

// ── Cards ──

/*
 * `intergalactique` est au-dessus d'historique.
 *
 * Elle ne concerne qu'une seule carte, hors de toute saison, et ne se tire
 * pas comme les autres : voir lib/intergalactique.ts.
 */
export type CardRarity =
  | 'intergalactique'
  | 'historique'
  | 'legendaire'
  | 'epique'
  | 'rare'
  | 'commune';

export interface Card {
  id: string;
  name: string;
  subtitle?: string;
  emoji: string;
  image?: string;
  rarity: CardRarity;
  category: string;
  set: string;
  baseCardId?: string;
}

// ── Season / Pass ──

export interface Quest {
  id: string;
  label: string;
  description: string;
  target: number;
  type: 'sessions' | 'reps' | 'duration' | 'exercises' | 'sets' | 'amrap' | 'running_sessions' | 'running_duration' | 'running_distance' | 'exercise_reps' | 'exercise_duration';
  xp: number;
  exerciseId?: string;
  exerciseName?: string;
}

export interface PassLevel {
  level: number;
  xpRequired: number;
  freeChest?: CardRarity;
  premiumChest?: CardRarity;
}

export interface Season {
  id: string;
  name: string;
  theme: string;
  startDate: number;
  endDate: number;
  passLevels: PassLevel[];
  quests: Quest[];
}

// ── Achievements ──

export interface Achievement {
  id: string;
  label: string;
  description: string;
  emoji: string;
  target: number;
  type: 'totalSessions' | 'totalReps' | 'totalDuration' | 'totalAmrap' | 'exerciseVariety' | 'totalSets';
  reward: 'oldPassChest' | 'guaranteedEpique' | 'guaranteedLegendaire';
}

// ── Chat ──

export interface ChatMessage {
  id: string;
  groupId: string;
  uid: string;
  displayName: string;
  avatarCardId?: string;
  /* Copié dans le message avec l'identifiant de la carte, comme lui : un
     message déjà envoyé garde l'avatar qu'il avait ce jour-là. */
  avatarCadre?: CadreAvatar;
  text: string;
  createdAt: number;
}

// ── Trades ──

/**
 * Sens de l'annonce. Une offre met une carte à disposition, une recherche
 * réclame une carte qu'on n'a pas — dans les deux cas l'échange final est le
 * même, c'est le côté connu d'avance qui change.
 */
export type TradeKind = 'offre' | 'recherche';

/** Proposition d'un membre sur une annonce. Une seule par personne. */
export interface TradeBid {
  uid: string;
  /** Figé à la proposition : évite une lecture de profil pour l'affichage. */
  displayName: string;
  cardId: string;
  createdAt: number;
}

/**
 * Annonce d'échange, ouverte à tout le groupe.
 *
 * L'auteur met une carte à l'échange, les autres proposent la leur, et c'est
 * l'auteur qui tranche. L'ancien système n'autorisait qu'une offre dirigée
 * vers une seule personne, qu'il fallait deviner.
 */
export interface TradeListing {
  id: string;
  groupId: string;
  ownerUid: string;
  ownerName: string;
  /** Absent = 'offre' : les annonces d'avant ne pouvaient qu'offrir. */
  kind?: TradeKind;
  /** Carte donnée par l'auteur si c'est une offre, réclamée si c'est une recherche. */
  cardId: string;
  bids: TradeBid[];
  status: 'open' | 'completed' | 'cancelled';
  createdAt: number;
  /** Renseignés à la conclusion, pour l'historique. */
  acceptedUid?: string;
  acceptedCardId?: string;
  completedAt?: number;
}

// ── Badges de classement ──

export type RankCategory = 'reps' | 'variety' | 'time' | 'pas' | 'poids';

export interface RankBadge {
  /** `${monthKey}-${category}-${rank}` : sert à ne pas attribuer deux fois le même. */
  id: string;
  /**
   * Absent = badge de classement, le seul qui existait au départ. Un badge
   * d'événement n'a ni podium ni mois : `category`, `rank` et `monthKey` ne
   * sont là que parce que le type est partagé, et ne veulent rien dire.
   */
  kind?: 'rank' | 'event';
  /** Pour un badge d'événement : lequel. */
  eventId?: string;
  category: RankCategory;
  /** 0 = 1er, 1 = 2e, 2 = 3e. */
  rank: number;
  /** Mois gagné, au format 'YYYY-MM'. */
  monthKey: string;
  seasonId: string;
  /** Figé au moment du gain : une saison passée peut être retirée du code. */
  seasonName: string;
  groupName: string;
  earnedAt: number;
}

// ── Weekly Quests ──

export type SportType = 'calisthenics' | 'musculation' | 'running';

export interface WeeklyQuestSelection {
  weekStart: number;
  sports: SportType[];
  chosenQuests: Quest[];
  locked: boolean;
}

// ── Records personnels ──

/** Unité d'un record. 'kg' sert aux maxis de charge (1RM et compagnie). */
export type RecordUnit = 'reps' | 'kg' | 'seconds' | 'km';

/**
 * Record saisi à la main par le joueur. Volontairement déconnecté des séances
 * loguées : un PR se fait souvent hors de l'app, et c'est le joueur qui sait
 * ce qui compte comme record pour lui.
 */
export interface PersonalRecord {
  id: string;
  /** Renseigné quand l'exercice vient du catalogue. */
  exerciseId?: string;
  exerciseName: string;
  /** Catégorie, pour le regroupement. Vide si exercice libre. */
  category: string;
  unit: RecordUnit;
  value: number;
  /** Charge additionnelle, pour un record en reps ou en temps lesté. */
  weight?: number;
  /** Date du record, au format YYYY-MM-DD. Facultative. */
  date?: string;
  /** Précision libre : « en 1h50 », « sans élan »… */
  note?: string;
  updatedAt: number;
}

// ── User Progress ──

export interface UserProgress {
  /**
   * L'arrivée de la carte intergalactique a-t-elle été vue ?
   *
   * Dans la progression et non dans le navigateur : elle ne doit se jouer
   * qu'une fois par personne, pas une fois par appareil.
   */
  vuIntergalactique?: boolean;
  /** Le groupe a-t-il déjà été prévenu que cette personne l'a trouvée ? */
  annonceIntergalactique?: boolean;
  passXp: number;
  /**
   * XP de profil, cumulée à vie.
   *
   * À ne pas confondre avec `passXp`, qui est le CaliPass : celui-ci monte le
   * pass de la saison et repart de zéro à chaque saison, celle-là monte le
   * niveau de profil et ne redescend jamais. Voir lib/niveaux.ts.
   */
  xp?: number;
  /**
   * Niveaux de profil dont la récompense a déjà été donnée.
   *
   * Sans cette liste, un recalcul ou une écriture concurrente redonnerait les
   * coffres des paliers déjà franchis.
   */
  niveauxPris?: number[];
  /**
   * XP de profil déjà accordée aujourd'hui. La date est stockée avec : sans
   * elle, le plafond d'un jour continuerait de s'appliquer le lendemain.
   */
  xpJour?: { date: string; xp: number };
  isPremium: boolean;
  ownedCards: Record<string, number>;
  questsClaimed: Record<string, number>;
  /**
   * `pool` vaut 'current' — la saison en cours au moment de l'ouverture — ou
   * l'id d'un set figé, pour un coffre gagné lors d'une saison passée.
   */
  chestsToOpen: { rarity: CardRarity; pool: string }[];
  achievementsClaimed: string[];
  currentSeasonId: string;
  avatarCardId?: string;
  /** Le cadrage choisi pour cet avatar. Voir CadreAvatar. */
  avatarCadre?: CadreAvatar;
  weeklyQuestSelection?: WeeklyQuestSelection;
  monthlyRewardsClaimed?: string;
  badges?: RankBadge[];
  /**
   * Jours où la créatine a été prise, au format YYYY-MM-DD. Le streak s'en
   * déduit et n'est jamais stocké, pour qu'il ne puisse pas devenir faux.
   */
  creatineDays?: string[];
  /**
   * Jours oubliés rattrapés avec un gel, même format. Séparés des prises :
   * mélangés, on ne pourrait plus recompter le quota du mois.
   */
  creatineGels?: string[];
  /**
   * Le défi surprise du jour, déposé par le cron au moment de la notification.
   *
   * Dans la progression et non dans une collection à part : l'app y est déjà
   * abonnée en direct, et aucune règle d'accès n'a eu à bouger.
   */
  defiDuJour?: {
    /** Jour local du dépôt, YYYY-MM-DD : au-delà, le défi n'est plus à faire. */
    jour: string;
    /**
     * L'instant où le défi disparaît, trois heures après son dépôt.
     * Absent sur les défis déposés avant cette règle : ceux-là tiennent la
     * journée, comme avant.
     */
    expire?: number;
    id: string;
    texte: string;
    /** Vide quand le défi n'a rien de mesurable (s'étirer, prendre l'escalier). */
    exercices: { exerciseId: string; reps: number; unit?: 'reps' | 'seconds' }[];
    /** Durée déclarée de la séance, en secondes. */
    duree: number;
    fait: boolean;
    /** La séance créée en le validant, s'il y en a une. */
    seanceId?: string;
    /** Un coffre a-t-il été donné avec ? Voir DEFI_AVEC_COFFRE. */
    coffre?: boolean;
  };
  /** Records saisis par le joueur lui-même. */
  personalRecords?: PersonalRecord[];
  /**
   * XP d'endurance déjà accordé aujourd'hui. La date est stockée avec : sans
   * elle, le plafond d'un jour continuerait de s'appliquer le lendemain.
   */
  enduranceXpDay?: { date: string; xp: number };
  /** Pas saisis à la main, par jour au format YYYY-MM-DD. Voir lib/pas.ts. */
  pasJours?: Record<string, number>;
  /**
   * Part de l'XP d'endurance du jour qui vient des pas. Sans elle, corriger
   * sa saisie paierait la nouvelle valeur en entier au lieu de la seule
   * différence.
   */
  pasXpDay?: { date: string; xp: number };
  /**
   * Event FaceID. Volontairement à part de `ownedCards` : ces cartes ne font
   * partie d'aucune saison et ne comptent dans aucune collection. Elles
   * peuvent en revanche servir d'avatar — voir lib/avatars.ts, qui réunit les
   * trois catalogues. Voir lib/faceid.ts.
   */
  faceid?: FaceIdProgress;
  /** Voir lib/avent.ts — l'event de décembre, stocké tel quel. */
  avent?: AventProgress;
  /** Compteurs du mois tenus pour les notifications, écrits par le serveur. */
  moisCourant?: {
    mois: string;
    reps: number;
    seances: number;
    derniere: number;
    /** Vestige de la diffusion « untel a fini une séance », retirée. */
    dernierPing?: string | null;
  };
}

/** Voir lib/avent.ts — stocké tel quel dans userProgress. */
export interface AventProgress {
  /** Combien d'exemplaires de chaque carte, par slug. */
  cartes: Record<string, number>;
  /**
   * Boosters dorés en attente : ceux qui ne piochent que dans les épiques et
   * les légendaires. Un seul se gagne, en ouvrant les vingt-cinq portes.
   */
  boostersOr?: number;
  /** Le booster des vingt-cinq portes a déjà été donné. */
  bonusDonne?: boolean;
  /** Les jours déjà ouverts, de 1 à 25. */
  portes: number[];
  boosters: number;
  /** Les quêtes d'event déjà encaissées. */
  questsPrises: string[];
}

/** Voir lib/faceid.ts — stocké tel quel dans userProgress. */
export interface FaceIdProgress {
  cartes: Record<string, number>;
  boosters: number;
  questsPrises: string[];
  bienvenue?: boolean;
  /** Le booster offert à l'agrandissement de l'event, donné une seule fois. */
  rattrapage?: boolean;
}
