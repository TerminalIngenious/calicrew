import type { ExerciseLog, Session, SetUnit } from '../types';

/**
 * Les séries en secondes stockent leur valeur dans `SetLog.reps`, comme les
 * répétitions. Tout comptage de reps doit donc passer par ces helpers, sinon un
 * gainage de 60 s compte comme 60 répétitions dans les stats et les classements.
 */

export function getUnit(ex: Pick<ExerciseLog, 'unit'>): SetUnit {
  return ex.unit === 'seconds' ? 'seconds' : 'reps';
}

export function isTimeBased(ex: Pick<ExerciseLog, 'unit'>): boolean {
  return getUnit(ex) === 'seconds';
}

/** Libellé court de l'unité, pour l'affichage. */
export function unitLabel(unit: SetUnit): string {
  return unit === 'seconds' ? 'sec' : 'reps';
}

/** Total d'une série d'exercice, toutes unités confondues. */
export function exerciseTotal(ex: ExerciseLog): number {
  return (ex.sets || []).reduce((sum, set) => sum + (set.completed ? set.reps : 0), 0);
}

/** Répétitions d'un exercice — 0 s'il est chronométré. */
export function exerciseReps(ex: ExerciseLog): number {
  return isTimeBased(ex) ? 0 : exerciseTotal(ex);
}

/** Secondes tenues sur un exercice isométrique — 0 s'il est en répétitions. */
export function exerciseSeconds(ex: ExerciseLog): number {
  return isTimeBased(ex) ? exerciseTotal(ex) : 0;
}

export function sessionReps(session: Pick<Session, 'exercises'>): number {
  return (session.exercises || []).reduce((sum, ex) => sum + exerciseReps(ex), 0);
}

export function sessionSeconds(session: Pick<Session, 'exercises'>): number {
  return (session.exercises || []).reduce((sum, ex) => sum + exerciseSeconds(ex), 0);
}

export function totalReps(sessions: Pick<Session, 'exercises'>[]): number {
  return sessions.reduce((sum, s) => sum + sessionReps(s), 0);
}

export function totalSeconds(sessions: Pick<Session, 'exercises'>[]): number {
  return sessions.reduce((sum, s) => sum + sessionSeconds(s), 0);
}

/**
 * Charge effective d'une série : celle propre à la série si elle a été ajustée
 * en cours de séance, sinon celle définie pour l'exercice.
 */
export function setWeight(ex: ExerciseLog, set: { weight?: number }): number {
  if (set.weight !== undefined) return set.weight;
  return ex.weighted ? ex.weight || 0 : 0;
}

/**
 * Kilos soulevés sur une séance : somme des charge × reps.
 *
 * La charge saisie est toujours une charge *ajoutée* — lest, haltères ou
 * barre — jamais le poids de corps. Ce total est donc ce que le joueur a
 * porté en plus de lui-même, et deux personnes de gabarits différents y sont
 * comparables.
 *
 * Les exercices tenus en secondes sont écartés : une planche lestée de 60 s
 * compterait 60 « reps » et sortirait un tonnage qui ne veut rien dire.
 *
 * Aucun plafond, contrairement au tonnage qui sert à l'XP : là le plafond
 * borne une récompense, ici il effacerait une vraie performance du
 * classement.
 */
export function sessionTonnage(session: Pick<Session, 'exercises'>): number {
  let total = 0;
  for (const ex of session.exercises || []) {
    if (isTimeBased(ex)) continue;
    for (const set of ex.sets || []) {
      if (!set.completed) continue;
      total += setWeight(ex, set) * set.reps;
    }
  }
  return Math.round(total);
}

export function totalTonnage(sessions: Pick<Session, 'exercises'>[]): number {
  return sessions.reduce((sum, s) => sum + sessionTonnage(s), 0);
}

/** Séries complétées, indépendamment de l'unité. */
export function sessionSets(session: Pick<Session, 'exercises'>): number {
  return (session.exercises || []).reduce(
    (sum, ex) => sum + (ex.sets || []).filter((set) => set.completed).length,
    0
  );
}
