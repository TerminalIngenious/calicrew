import { getDb } from '../push.js';
import { DEFAULT_EXERCISES, CATEGORY_LABELS } from '../../../src/lib/exercises.js';
import { repsDeSeance, debutDuMois, lisNoms } from '../groupe.js';
import type { Program, ProgramExercise, Session, UserProgress } from '../../../src/types/index.js';

/**
 * Les outils du serveur MCP.
 *
 * Chacun est au nom du membre qui a autorisé le connecteur : son uid vient
 * du jeton, jamais d'un argument. Un modèle à qui l'on confie un outil
 * essaiera tôt ou tard de lui passer l'identifiant de quelqu'un d'autre, et
 * la seule défense qui tienne est qu'il n'y ait pas de champ pour ça.
 *
 * Le catalogue d'exercices est importé de l'app et non recopié ici : c'est
 * lui qui porte les unités, et deux listes qui divergent auraient fini par
 * faire écrire un gainage en répétitions.
 */

export interface Outil {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  /** Un outil qui écrit l'annonce, pour que le client puisse le signaler. */
  ecrit?: boolean;
  execute: (uid: string, args: Record<string, unknown>) => Promise<unknown>;
}

const AUCUN_ARG = { type: 'object', properties: {}, additionalProperties: false };

/** Les séances terminées d'un membre, de la plus récente à la plus ancienne. */
async function seancesDe(uid: string): Promise<Session[]> {
  const snap = await getDb().collection('sessions').where('userId', '==', uid).get();
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() } as Session))
    .filter((s) => s.completed)
    .sort((a, b) => (b.startedAt || b.createdAt || 0) - (a.startedAt || a.createdAt || 0));
}

/** Une séance, réduite à ce qui se lit. */
function resumeSeance(s: Session) {
  return {
    date: s.date,
    quand: new Date(s.startedAt || s.createdAt).toISOString(),
    minutes: Math.round((s.duration || 0) / 60),
    mode: s.mode === 'amrap' ? (s.amrapName || 'AMRAP') : 'standard',
    exercices: (s.exercises || []).map((ex) => ({
      nom: ex.exerciseName,
      categorie: ex.exerciseCategory,
      unite: ex.unit || 'reps',
      poids: ex.weighted ? ex.weight : undefined,
      series: (ex.sets || [])
        .filter((set) => set.completed)
        .map((set) => ({ valeur: set.reps, poids: set.weight })),
    })),
  };
}

export const OUTILS: Outil[] = [
  {
    name: 'mes_seances',
    title: 'Mes séances',
    description:
      "Les séances terminées du membre, de la plus récente à la plus ancienne, avec "
      + "les exercices, les séries réalisées, les charges et la durée. L'unité de chaque "
      + "exercice est donnée : 'seconds' veut dire que la valeur d'une série est un temps "
      + 'en secondes, pas un nombre de répétitions.',
    inputSchema: {
      type: 'object',
      properties: {
        limite: { type: 'integer', minimum: 1, maximum: 50, description: 'Combien de séances, 10 par défaut.' },
      },
      additionalProperties: false,
    },
    async execute(uid, args) {
      const limite = Math.min(50, Math.max(1, Number(args.limite) || 10));
      const seances = await seancesDe(uid);
      return { total: seances.length, seances: seances.slice(0, limite).map(resumeSeance) };
    },
  },

  {
    name: 'mon_bilan',
    title: 'Mon bilan',
    description:
      'Les totaux du membre : séances, répétitions, temps, niveau, XP, séances de la '
      + 'semaine et du mois, exercices les plus travaillés, et ses records personnels.',
    inputSchema: AUCUN_ARG,
    async execute(uid) {
      const [seances, progSnap] = await Promise.all([
        seancesDe(uid),
        getDb().collection('userProgress').doc(uid).get(),
      ]);
      const prog = (progSnap.exists ? progSnap.data() : {}) as UserProgress;
      const debutMois = debutDuMois();
      const semaine = Date.now() - 7 * 24 * 3600 * 1000;

      const parExo = new Map<string, { seances: number; valeur: number; unite: string }>();
      let reps = 0;
      let secondes = 0;
      for (const s of seances) {
        reps += repsDeSeance(s as unknown as Record<string, unknown>);
        for (const ex of s.exercises || []) {
          const e = parExo.get(ex.exerciseName) || { seances: 0, valeur: 0, unite: ex.unit || 'reps' };
          e.seances += 1;
          const total = (ex.sets || []).reduce((n, set) => n + (set.completed ? set.reps || 0 : 0), 0);
          e.valeur += total;
          if ((ex.unit || 'reps') === 'seconds') secondes += total;
          parExo.set(ex.exerciseName, e);
        }
      }

      return {
        seances: seances.length,
        repetitions: reps,
        secondes_de_maintien: secondes,
        minutes_totales: Math.round(seances.reduce((t, s) => t + (s.duration || 0), 0) / 60),
        seances_7_jours: seances.filter((s) => (s.startedAt || s.createdAt) >= semaine).length,
        seances_du_mois: seances.filter((s) => (s.startedAt || s.createdAt) >= debutMois).length,
        derniere_seance: seances[0] ? resumeSeance(seances[0]) : null,
        xp: prog.xp || 0,
        calipass: prog.passXp || 0,
        records: (prog.personalRecords || []).map((r) => ({
          exercice: r.exerciseName, valeur: r.value, unite: r.unit, poids: r.weight,
        })),
        exercices_travailles: [...parExo.entries()]
          .sort((a, b) => b[1].seances - a[1].seances)
          .slice(0, 15)
          .map(([nom, e]) => ({ nom, seances: e.seances, total: e.valeur, unite: e.unite })),
      };
    },
  },

  {
    name: 'catalogue_exercices',
    title: 'Catalogue des exercices',
    description:
      "La liste des exercices que l'app connaît, avec leur identifiant, leur catégorie "
      + "et leur unité. À lire avant de proposer un programme : seul un exercice de cette "
      + 'liste peut y entrer.',
    inputSchema: {
      type: 'object',
      properties: {
        categorie: {
          type: 'string',
          description: 'Filtre : push, pull, legs, core, renfo, skill, crossfit, running, velo, sportco, danse.',
        },
      },
      additionalProperties: false,
    },
    async execute(_uid, args) {
      const cat = typeof args.categorie === 'string' ? args.categorie : null;
      const liste = cat ? DEFAULT_EXERCISES.filter((e) => e.category === cat) : DEFAULT_EXERCISES;
      return {
        categories: CATEGORY_LABELS,
        exercices: liste.map((e) => ({
          id: e.id,
          nom: e.name,
          categorie: e.category,
          unite: e.defaultUnit || 'reps',
          lestable: !!e.canBeWeighted,
        })),
      };
    },
  },

  {
    name: 'classement_du_mois',
    title: 'Classement du mois',
    description:
      'Le classement du mois en cours pour tout le groupe : séances et répétitions par '
      + 'membre. Sert à situer le membre par rapport aux autres.',
    inputSchema: AUCUN_ARG,
    async execute() {
      const db = getDb();
      const [snap, noms] = await Promise.all([
        db.collection('sessions').where('createdAt', '>=', debutDuMois()).get(),
        lisNoms(db),
      ]);
      const par = new Map<string, { seances: number; reps: number }>();
      for (const d of snap.docs) {
        const s = d.data() as Session;
        if (!s.completed) continue;
        const e = par.get(s.userId) || { seances: 0, reps: 0 };
        e.seances += 1;
        e.reps += repsDeSeance(s as unknown as Record<string, unknown>);
        par.set(s.userId, e);
      }
      return {
        mois: new Date(debutDuMois()).toISOString().slice(0, 7),
        classement: [...par.entries()]
          .map(([uid, e]) => ({ membre: noms.get(uid) || 'Quelqu\'un', ...e }))
          .sort((a, b) => b.reps - a.reps),
      };
    },
  },

  {
    name: 'cree_programme',
    title: 'Créer un programme',
    description:
      "Enregistre un programme dans CaliCrew, au nom du membre. Chaque exercice doit "
      + "porter un identifiant du catalogue. Les séries d'un exercice en secondes se "
      + "déclarent en secondes, pas en répétitions. Le programme apparaît aussitôt dans "
      + "l'app et peut être lancé comme une séance.",
    ecrit: true,
    inputSchema: {
      type: 'object',
      properties: {
        nom: { type: 'string', maxLength: 60, description: 'Le titre du programme.' },
        description: { type: 'string', maxLength: 400 },
        public: { type: 'boolean', description: 'Visible par le groupe. Faux par défaut.' },
        exercices: {
          type: 'array',
          minItems: 1,
          maxItems: 20,
          items: {
            type: 'object',
            properties: {
              id: { type: 'string', description: "L'identifiant exact donné par catalogue_exercices." },
              series: { type: 'integer', minimum: 1, maximum: 20 },
              valeur: {
                type: 'integer',
                minimum: 1,
                maximum: 1000,
                description: 'Répétitions par série, ou secondes de maintien si l\'exercice est en secondes.',
              },
              poids: { type: 'number', minimum: 0, maximum: 500, description: 'Charge en kg, si lestable.' },
            },
            required: ['id', 'series', 'valeur'],
            additionalProperties: false,
          },
        },
      },
      required: ['nom', 'exercices'],
      additionalProperties: false,
    },
    async execute(uid, args) {
      const nom = String(args.nom || '').trim().slice(0, 60);
      if (!nom) throw new Error('Le programme a besoin d\'un nom.');

      const entrees = Array.isArray(args.exercices) ? args.exercices : [];
      if (entrees.length === 0) throw new Error('Un programme sans exercice ne sert à rien.');

      const exercises: ProgramExercise[] = [];
      for (const brut of entrees as Record<string, unknown>[]) {
        const connu = DEFAULT_EXERCISES.find((e) => e.id === brut.id);
        /* Pas de repli sur un exercice inventé : un identifiant inconnu
           ferait entrer dans la base un exercice qui n'existe nulle part
           ailleurs, et le programme serait injouable. Mieux vaut le dire. */
        if (!connu) throw new Error(`Exercice inconnu : « ${String(brut.id)} ». Lis catalogue_exercices.`);
        const lest = Number(brut.poids) || 0;
        exercises.push({
          exerciseId: connu.id,
          exerciseName: connu.name,
          exerciseCategory: connu.category,
          targetSets: Math.min(20, Math.max(1, Math.round(Number(brut.series) || 3))),
          targetReps: Math.min(1000, Math.max(1, Math.round(Number(brut.valeur) || 10))),
          unit: connu.defaultUnit || 'reps',
          ...(connu.canBeWeighted && lest > 0 ? { weighted: true, weight: lest } : {}),
        });
      }

      const db = getDb();
      const profil = await db.collection('users').doc(uid).get();
      const programme: Omit<Program, 'id'> = {
        name: nom,
        kind: 'standard',
        description: String(args.description || '').slice(0, 400),
        createdBy: uid,
        creatorName: (profil.data()?.displayName as string) || 'Quelqu\'un',
        exercises,
        isPublic: args.public === true,
        createdAt: Date.now(),
      };
      const ref = await db.collection('programs').add(programme);
      return {
        id: ref.id,
        enregistre: true,
        nom,
        exercices: exercises.map((e) => `${e.targetSets} × ${e.targetReps}${e.unit === 'seconds' ? ' s' : ''} ${e.exerciseName}`),
      };
    },
  },
];

export function outilParNom(nom: string): Outil | undefined {
  return OUTILS.find((o) => o.name === nom);
}
