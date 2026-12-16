import type { Exercise, SetUnit } from '../types';

/**
 * Le catalogue, et l'unité de chaque exercice.
 *
 * `defaultUnit: 'seconds'` pour tout ce qui se tient au lieu de se compter.
 * L'unité n'est pas qu'un libellé : une série en secondes range sa valeur
 * dans le même champ qu'une série en reps, et c'est l'unité qui dit aux
 * stats de ne pas l'additionner aux répétitions (voir lib/stats.ts). Un
 * mountain climber en « reps » offrait donc 90 répétitions pour 90 secondes
 * d'effort, dans les totaux comme dans le classement.
 *
 * Le catalogue est aussi la vraie parade : quand un exercice manque, il est
 * recréé à la main, et le sélecteur d'unité reste sur « Reps » par défaut.
 * Tout ce qui revenait souvent en exercice personnalisé est donc entré ici,
 * avec la bonne unité.
 */

export const DEFAULT_EXERCISES: Exercise[] = [
  { id: 'pull-ups', name: 'Tractions', category: 'pull', canBeWeighted: true },
  { id: 'chin-ups', name: 'Chin-ups', category: 'pull', canBeWeighted: true },
  { id: 'muscle-ups', name: 'Muscle-ups', category: 'pull', canBeWeighted: true },
  { id: 'australian-rows', name: 'Rowings australiens', category: 'pull', canBeWeighted: true },
  { id: 'rowing-barre', name: 'Rowing barre', category: 'pull', canBeWeighted: true },
  { id: 'rowing-haltere', name: 'Rowing haltère', category: 'pull', canBeWeighted: true },
  { id: 'curl-biceps', name: 'Curl biceps', category: 'pull', canBeWeighted: true },
  { id: 'curl-marteau', name: 'Curl marteau', category: 'pull', canBeWeighted: true },
  { id: 'oiseau', name: 'Oiseau', category: 'pull', canBeWeighted: true },
  { id: 'shrugs', name: 'Shrugs', category: 'pull', canBeWeighted: true },
  { id: 'pull-over', name: 'Pull-over', category: 'pull', canBeWeighted: true },
  { id: 'tirage-vertical', name: 'Tirage vertical', category: 'pull', canBeWeighted: true },
  { id: 'tirage-horizontal', name: 'Tirage horizontal', category: 'pull', canBeWeighted: true },
  { id: 'face-pull', name: 'Face pull', category: 'pull', canBeWeighted: true },
  { id: 'extension-lombaire', name: 'Extension lombaire', category: 'pull', canBeWeighted: true },
  { id: 'suspension-barre', name: 'Suspension à la barre', category: 'pull', canBeWeighted: true, defaultUnit: 'seconds' },
  { id: 'dips', name: 'Dips', category: 'push', canBeWeighted: true },
  { id: 'push-ups', name: 'Pompes', category: 'push', canBeWeighted: true },
  { id: 'diamond-push-ups', name: 'Pompes diamant', category: 'push', canBeWeighted: true },
  { id: 'pike-push-ups', name: 'Pike push-ups', category: 'push', canBeWeighted: true },
  { id: 'handstand-push-ups', name: 'HSPU', category: 'push', canBeWeighted: true },
  { id: 'developpe-couche', name: 'Développé couché', category: 'push', canBeWeighted: true },
  { id: 'developpe-incline', name: 'Développé incliné', category: 'push', canBeWeighted: true },
  { id: 'developpe-decline', name: 'Développé décliné', category: 'push', canBeWeighted: true },
  { id: 'developpe-militaire', name: 'Développé militaire', category: 'push', canBeWeighted: true },
  { id: 'extension-triceps', name: 'Extension triceps', category: 'push', canBeWeighted: true },
  { id: 'barre-au-front', name: 'Barre au front', category: 'push', canBeWeighted: true },
  { id: 'elevations-laterales', name: 'Élévations latérales', category: 'push', canBeWeighted: true },
  { id: 'elevations-frontales', name: 'Élévations frontales', category: 'push', canBeWeighted: true },
  { id: 'ecarte-halteres', name: 'Écarté haltères', category: 'push', canBeWeighted: true },
  { id: 'chest-press', name: 'Chest press', category: 'push', canBeWeighted: true },
  { id: 'dips-sur-banc', name: 'Dips sur banc', category: 'push', canBeWeighted: true },
  { id: 'hand-release-push-ups', name: 'Pompes mains levées', category: 'push' },
  { id: 'atr-tenue', name: 'ATR (tenue)', category: 'push', defaultUnit: 'seconds' },
  { id: 'pistol-squats', name: 'Pistol squats', category: 'legs', canBeWeighted: true },
  { id: 'squats', name: 'Squats', category: 'legs', canBeWeighted: true },
  { id: 'lunges', name: 'Fentes', category: 'legs', canBeWeighted: true },
  { id: 'calf-raises', name: 'Mollets debout', category: 'legs', canBeWeighted: true },
  { id: 'souleve-de-terre', name: 'Soulevé de terre', category: 'legs', canBeWeighted: true },
  { id: 'souleve-de-terre-roumain', name: 'Soulevé de terre roumain', category: 'legs', canBeWeighted: true },
  { id: 'hip-thrust', name: 'Hip thrust', category: 'legs', canBeWeighted: true },
  { id: 'squat-bulgare', name: 'Squat bulgare', category: 'legs', canBeWeighted: true },
  { id: 'presse-a-cuisses', name: 'Presse à cuisses', category: 'legs', canBeWeighted: true },
  { id: 'leg-extension', name: 'Leg extension', category: 'legs', canBeWeighted: true },
  { id: 'leg-curl', name: 'Leg curl', category: 'legs', canBeWeighted: true },
  { id: 'abducteurs', name: 'Abducteurs', category: 'legs', canBeWeighted: true },
  { id: 'adducteurs', name: 'Adducteurs', category: 'legs', canBeWeighted: true },
  { id: 'chaise', name: 'Chaise', category: 'legs', defaultUnit: 'seconds' },
  { id: 'l-sit', name: 'L-sit', category: 'core', canBeWeighted: true, defaultUnit: 'seconds' },
  { id: 'leg-raises', name: 'Relevés de jambes', category: 'core', canBeWeighted: true },
  { id: 'dragon-flags', name: 'Dragon flags', category: 'core', canBeWeighted: true },
  { id: 'crunch', name: 'Crunch', category: 'core', canBeWeighted: true },
  { id: 'gainage', name: 'Gainage', category: 'core', defaultUnit: 'seconds' },
  { id: 'gainage-lateral', name: 'Gainage latéral', category: 'core', defaultUnit: 'seconds' },
  { id: 'hollow-hold', name: 'Hollow hold', category: 'core', defaultUnit: 'seconds' },
  { id: 'bateau', name: 'Bateau', category: 'core', defaultUnit: 'seconds' },
  { id: 'superman', name: 'Superman', category: 'core', defaultUnit: 'seconds' },
  // Les grimpeurs : un mouvement qu'on ne compte pas, on le tient. C'est
  // l'exercice qui revenait le plus souvent recréé à la main, en reps.
  { id: 'mountain-climbers', name: 'Mountain climbers', category: 'core', defaultUnit: 'seconds' },
  { id: 'sit-ups', name: 'Sit-ups', category: 'core', canBeWeighted: true },
  { id: 'russian-twist', name: 'Russian twist', category: 'core', canBeWeighted: true },
  { id: 'knees-to-elbow', name: 'Knees to elbow', category: 'core' },
  { id: 'battements-de-jambes', name: 'Battements de jambes', category: 'core' },
  { id: 'touches-epaules', name: "Touchés d'épaules en planche", category: 'core' },
  { id: 'lever-de-bassin', name: 'Lever de bassin', category: 'core', canBeWeighted: true },
  /*
   * Renfo : le travail qui soutient le reste.
   *
   * Gainage postural, prévention de blessure, muscles qu'on ne voit pas et
   * qui lâchent les premiers. Ils existent à part des quatre groupes parce
   * qu'ils ne se rangent pas dedans : la planche chinoise n'est ni du
   * tirage ni de la poussée, et des rotations d'épaule à l'élastique n'ont
   * rien à faire au milieu des développés.
   *
   * Tout ce qui se tient est en secondes : compter des répétitions sur un
   * maintien fausse les totaux et le classement (voir lib/stats.ts).
   */
  { id: 'chinese-plank', name: 'Planche chinoise', category: 'renfo', canBeWeighted: true, defaultUnit: 'seconds' },
  { id: 'copenhagen-plank', name: 'Planche de Copenhague', category: 'renfo', defaultUnit: 'seconds' },
  { id: 'nordic-curl', name: 'Leg curl nordique', category: 'renfo', canBeWeighted: true },
  { id: 'sissy-squat', name: 'Sissy squat', category: 'renfo', canBeWeighted: true },
  { id: 'step-up', name: 'Montée sur banc', category: 'renfo', canBeWeighted: true },
  { id: 'good-morning', name: 'Good morning', category: 'renfo', canBeWeighted: true },
  { id: 'jefferson-curl', name: 'Jefferson curl', category: 'renfo', canBeWeighted: true },
  { id: 'pont-fessier-unilateral', name: 'Pont fessier unilatéral', category: 'renfo', canBeWeighted: true },
  { id: 'clamshell', name: 'Coquille', category: 'renfo' },
  { id: 'monster-walk', name: 'Monster walk', category: 'renfo', defaultUnit: 'seconds' },
  { id: 'mollets-assis', name: 'Mollets assis', category: 'renfo', canBeWeighted: true },
  { id: 'releves-tibiaux', name: 'Relevés tibiaux', category: 'renfo', canBeWeighted: true },
  { id: 'bird-dog', name: 'Bird dog', category: 'renfo' },
  { id: 'dead-bug', name: 'Dead bug', category: 'renfo' },
  { id: 'tractions-scapulaires', name: 'Tractions scapulaires', category: 'renfo' },
  { id: 'band-pull-apart', name: 'Écarté à l\'élastique', category: 'renfo' },
  { id: 'rotations-externes', name: 'Rotations externes épaule', category: 'renfo', canBeWeighted: true },
  { id: 'curl-poignets', name: 'Curl poignets', category: 'renfo', canBeWeighted: true },
  { id: 'planche', name: 'Planche', category: 'skill', canBeWeighted: true, defaultUnit: 'seconds' },
  { id: 'front-lever', name: 'Front lever', category: 'skill', canBeWeighted: true, defaultUnit: 'seconds' },
  { id: 'back-lever', name: 'Back lever', category: 'skill', canBeWeighted: true, defaultUnit: 'seconds' },
  { id: 'human-flag', name: 'Human flag', category: 'skill', canBeWeighted: true, defaultUnit: 'seconds' },
  // Haltérophilie
  { id: 'clean', name: 'Épaulé', category: 'crossfit', canBeWeighted: true },
  { id: 'power-clean', name: 'Power clean', category: 'crossfit', canBeWeighted: true },
  { id: 'clean-and-jerk', name: 'Épaulé-jeté', category: 'crossfit', canBeWeighted: true },
  { id: 'snatch', name: 'Arraché', category: 'crossfit', canBeWeighted: true },
  { id: 'thruster', name: 'Thruster', category: 'crossfit', canBeWeighted: true },
  { id: 'front-squat', name: 'Front squat', category: 'crossfit', canBeWeighted: true },
  { id: 'overhead-squat', name: 'Overhead squat', category: 'crossfit', canBeWeighted: true },
  { id: 'push-press', name: 'Push press', category: 'crossfit', canBeWeighted: true },
  { id: 'push-jerk', name: 'Push jerk', category: 'crossfit', canBeWeighted: true },
  // Gymnastique
  { id: 'toes-to-bar', name: 'Pointes aux barres', category: 'crossfit', canBeWeighted: true },
  { id: 'chest-to-bar', name: 'Chest to bar', category: 'crossfit', canBeWeighted: true },
  { id: 'bar-muscle-up', name: 'Bar muscle-up', category: 'crossfit', canBeWeighted: true },
  { id: 'ring-muscle-up', name: 'Muscle-up aux anneaux', category: 'crossfit', canBeWeighted: true },
  { id: 'ring-dips', name: 'Dips aux anneaux', category: 'crossfit', canBeWeighted: true },
  { id: 'ghd-sit-ups', name: 'GHD sit-ups', category: 'crossfit', canBeWeighted: true },
  { id: 'wall-walk', name: 'Wall walk', category: 'crossfit' },
  { id: 'handstand-walk', name: 'Marche en ATR', category: 'crossfit', defaultUnit: 'seconds' },
  { id: 'rope-climb', name: 'Montée de corde', category: 'crossfit' },
  // Conditionnement
  { id: 'burpees', name: 'Burpees', category: 'crossfit' },
  { id: 'burpee-box-jump-over', name: 'Burpee box jump over', category: 'crossfit' },
  { id: 'box-jumps', name: 'Box jumps', category: 'crossfit' },
  { id: 'wall-balls', name: 'Wall balls', category: 'crossfit', canBeWeighted: true },
  { id: 'double-unders', name: 'Double unders', category: 'crossfit' },
  { id: 'corde-a-sauter', name: 'Corde à sauter', category: 'crossfit', defaultUnit: 'seconds' },
  { id: 'montees-de-genoux', name: 'Montées de genoux', category: 'crossfit', defaultUnit: 'seconds' },
  { id: 'jumping-jacks', name: 'Jumping jacks', category: 'crossfit', defaultUnit: 'seconds' },
  { id: 'kettlebell-swing', name: 'Kettlebell swing', category: 'crossfit', canBeWeighted: true },
  { id: 'goblet-squat', name: 'Goblet squat', category: 'crossfit', canBeWeighted: true },
  { id: 'turkish-get-up', name: 'Turkish get-up', category: 'crossfit', canBeWeighted: true },
  { id: 'dumbbell-snatch', name: 'Arraché haltère', category: 'crossfit', canBeWeighted: true },
  { id: 'renegade-rows', name: 'Renegade rows', category: 'crossfit', canBeWeighted: true },
  { id: 'devil-press', name: 'Devil press', category: 'crossfit', canBeWeighted: true },
  { id: 'farmers-walk', name: "Farmer's walk", category: 'crossfit', canBeWeighted: true, defaultUnit: 'seconds' },
  { id: 'sled-push', name: 'Poussée de traîneau', category: 'crossfit', canBeWeighted: true, defaultUnit: 'seconds' },
  // Machines : mesurées au temps, l'app n'a pas de champ mètres hors running.
  { id: 'rameur', name: 'Rameur', category: 'crossfit', defaultUnit: 'seconds' },
  { id: 'assault-bike', name: 'Assault bike', category: 'crossfit', defaultUnit: 'seconds' },
  /* L'escalier mécanique de la salle. En secondes comme les deux au-dessus :
     ce qu'il affiche — étages, marches, calories — change d'une machine à
     l'autre, alors que le temps passé dessus est le même partout. Le nom
     porte les deux mots, parce qu'on le cherche aussi bien en français
     qu'en anglais. */
  { id: 'stair-climber', name: 'Escalier (stair climber)', category: 'crossfit', defaultUnit: 'seconds' },
  { id: 'running', name: 'Course', category: 'running' },
  { id: 'sprint', name: 'Sprint', category: 'running' },
  { id: 'interval-run', name: 'Fractionné', category: 'running' },
  { id: 'hill-run', name: 'Course en côte', category: 'running' },
  { id: 'tempo-run', name: 'Tempo run', category: 'running' },
  { id: 'fast-walk', name: 'Marche rapide', category: 'running' },
  { id: 'walk', name: 'Marche', category: 'running' },
  { id: 'velo-route', name: 'Vélo route', category: 'velo' },
  { id: 'vtt', name: 'VTT', category: 'velo' },
  { id: 'gravel', name: 'Gravel', category: 'velo' },
  { id: 'velo-ville', name: 'Vélo de ville', category: 'velo' },
  { id: 'home-trainer', name: 'Home trainer', category: 'velo' },
  { id: 'velo-appartement', name: "Vélo d'appartement", category: 'velo' },
  { id: 'spinning', name: 'Spinning', category: 'velo' },
  { id: 'fractionne-velo', name: 'Fractionné vélo', category: 'velo' },
  { id: 'velo-cote', name: 'Vélo en côte', category: 'velo' },
  { id: 'football', name: 'Football', category: 'sportco' },
  { id: 'basketball', name: 'Basketball', category: 'sportco' },
  { id: 'handball', name: 'Handball', category: 'sportco' },
  { id: 'volleyball', name: 'Volleyball', category: 'sportco' },
  { id: 'rugby', name: 'Rugby', category: 'sportco' },
  { id: 'tennis', name: 'Tennis', category: 'sportco' },
  { id: 'padel', name: 'Padel', category: 'sportco' },
  { id: 'badminton', name: 'Badminton', category: 'sportco' },
  { id: 'ping-pong', name: 'Ping-pong', category: 'sportco' },
  { id: 'futsal', name: 'Futsal', category: 'sportco' },
  { id: 'water-polo', name: 'Water-polo', category: 'sportco' },
  { id: 'hockey', name: 'Hockey', category: 'sportco' },
  { id: 'ultimate', name: 'Ultimate', category: 'sportco' },
  { id: 'squash', name: 'Squash', category: 'sportco' },
  { id: 'autre-sport-co', name: 'Autre sport co', category: 'sportco' },
  // Danse : saisie en durée, comme un sport co — on ne compte pas les pas.
  { id: 'hip-hop', name: 'Hip-hop', category: 'danse' },
  { id: 'street-dance', name: 'Street dance', category: 'danse' },
  { id: 'breakdance', name: 'Breakdance', category: 'danse' },
  { id: 'popping', name: 'Popping', category: 'danse' },
  { id: 'locking', name: 'Locking', category: 'danse' },
  { id: 'krump', name: 'Krump', category: 'danse' },
  { id: 'house-dance', name: 'House dance', category: 'danse' },
  { id: 'dancehall', name: 'Dancehall', category: 'danse' },
  { id: 'afro-dance', name: 'Danse afro', category: 'danse' },
  { id: 'voguing', name: 'Voguing', category: 'danse' },
  { id: 'k-pop-dance', name: 'K-pop', category: 'danse' },
  { id: 'twerk', name: 'Twerk', category: 'danse' },
  { id: 'ragga-jam', name: 'Ragga jam', category: 'danse' },
  { id: 'danse-classique', name: 'Danse classique', category: 'danse' },
  { id: 'danse-contemporaine', name: 'Danse contemporaine', category: 'danse' },
  { id: 'modern-jazz', name: 'Modern jazz', category: 'danse' },
  { id: 'claquettes', name: 'Claquettes', category: 'danse' },
  { id: 'flamenco', name: 'Flamenco', category: 'danse' },
  { id: 'danse-orientale', name: 'Danse orientale', category: 'danse' },
  { id: 'pole-dance', name: 'Pole dance', category: 'danse' },
  { id: 'salsa', name: 'Salsa', category: 'danse' },
  { id: 'bachata', name: 'Bachata', category: 'danse' },
  { id: 'kizomba', name: 'Kizomba', category: 'danse' },
  { id: 'tango', name: 'Tango', category: 'danse' },
  { id: 'rock-danse', name: 'Rock', category: 'danse' },
  { id: 'valse', name: 'Valse', category: 'danse' },
  { id: 'danse-country', name: 'Danse country', category: 'danse' },
  { id: 'danse-de-salon', name: 'Danse de salon', category: 'danse' },
  { id: 'zumba', name: 'Zumba', category: 'danse' },
  { id: 'autre-danse', name: 'Autre danse', category: 'danse' },
];

export const CATEGORY_LABELS: Record<Exercise['category'], string> = {
  push: 'Poussée',
  pull: 'Tirage',
  legs: 'Jambes',
  core: 'Abdos',
  renfo: 'Renfo',
  skill: 'Skills',
  crossfit: 'CrossFit',
  running: 'Running',
  velo: 'Vélo',
  sportco: 'Sport Co',
  danse: 'Danse',
};

/**
 * Les catégories qui se saisissent en durée seule.
 *
 * Ni séries ni répétitions, et pas de distance non plus : un match et un
 * cours de danse se déclarent par leur durée. Elles partagent donc le même
 * formulaire, et leur XP se calcule au temps (voir lib/niveaux.ts).
 */
export function estDuree(categorie: string): boolean {
  return categorie === 'sportco' || categorie === 'danse';
}

/**
 * L'unité que le nom d'un exercice laisse deviner.
 *
 * Le formulaire d'exercice personnalisé propose « Reps » par défaut, et
 * presque personne ne touche au sélecteur : c'est comme ça que les mountain
 * climbers sont entrés trois fois en répétitions. Un gainage compté en reps
 * n'est pas qu'un libellé de travers — sa valeur s'ajoute aux répétitions
 * dans les totaux et le classement.
 *
 * Alors on devine, et on ne décide pas : le sélecteur reste là, visible, et
 * la personne garde le dernier mot. On ne reconnaît que le vocabulaire de
 * ce qui se tient — un verbe d'effort continu, pas un mouvement qu'on
 * compte.
 */
const TENUS: RegExp[] = [
  // Ancrés, et non en simple sous-chaîne : « chaise » seul rangeait les
  // « dips chaise » en secondes, et « lever » attrapait « lever de bassin ».
  /^(gainage|planche|hollow|chaise|superman|bateau|suspension|équilibre|equilibre)\b/,
  /\b(front|back|straddle|tuck|ice ?cream) lever\b/,
  /\bl-?sit\b/,
  /\b(hold|tenue|isom[ée]tri)/,
  /\b(mountain|montain|montin) ?climb/,
  /\bclimbers?\b/,
  /\b(dead ?hang|wall ?sit|human flag)\b/,
  /\bcorde à sauter\b|\bcorde a sauter\b/,
  /\bmont[ée]es? de genoux\b/,
  /\b(atr|handstand)\b/,
  /\b(rameur|assault ?bike)\b/,
  /\b(stair ?climb|stepper|escalier)\b/,
];

export function uniteProbable(nom: string): SetUnit | null {
  const n = nom.trim().toLowerCase();
  if (n.length < 3) return null;
  // Un exercice déjà au catalogue tranche mieux qu'un motif : on prend son
  // unité, y compris quand elle est en répétitions.
  const connu = DEFAULT_EXERCISES.find((e) => e.name.toLowerCase() === n);
  if (connu) return connu.defaultUnit === 'seconds' ? 'seconds' : 'reps';
  return TENUS.some((re) => re.test(n)) ? 'seconds' : null;
}
