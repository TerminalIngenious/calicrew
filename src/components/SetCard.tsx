import { useEffect, useRef, useState } from 'react';
import { Check, Square, Timer } from 'lucide-react';
import { isTimeBased, setWeight } from '../lib/stats';
import type { ExerciseLog, SetLog } from '../types';

/**
 * Une série, avec ses contrôles. Partagée par les deux façons de dérouler une
 * séance — exercice par exercice, ou en circuit — pour que les deux vues ne
 * puissent pas diverger.
 */
export default function SetCard({
  exercise,
  set,
  label,
  sublabel,
  onAdjustReps,
  onAdjustWeight,
  onValidate,
  onChrono,
}: {
  exercise: ExerciseLog;
  set: SetLog;
  label: string;
  /** Second niveau de titre : le nom de l'exercice en vue circuit. */
  sublabel?: string;
  onAdjustReps: (delta: number) => void;
  onAdjustWeight: (delta: number) => void;
  onValidate: () => void;
  /** Secondes réellement tenues, à l'arrivée du chrono ou à son arrêt. */
  onChrono: (secondes: number) => void;
}) {
  const timed = isTimeBased(exercise);
  const step = timed ? 5 : 1;
  const unit = timed ? ' s' : '';

  /*
   * Le chrono d'une série tenue.
   *
   * `null` quand il ne tourne pas. On vise une heure de fin plutôt que de
   * décrémenter un compteur : un téléphone qui met l'onglet en veille gèle
   * les intervalles, et un gainage de 30 s en aurait affiché 24 au réveil.
   */
  const [restant, setRestant] = useState<number | null>(null);
  const finRef = useRef(0);
  const tickRef = useRef<ReturnType<typeof setInterval>>(undefined);

  function arrete() {
    if (tickRef.current) clearInterval(tickRef.current);
    tickRef.current = undefined;
  }
  useEffect(() => arrete, []);

  function demarre() {
    const cible = exercise.targetReps;
    finRef.current = Date.now() + cible * 1000;
    setRestant(cible);
    arrete();
    tickRef.current = setInterval(() => {
      const r = Math.max(0, Math.ceil((finRef.current - Date.now()) / 1000));
      setRestant(r);
      if (r > 0) return;
      arrete();
      setRestant(null);
      // La même vibration que le chrono de pause : le téléphone est posé.
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
      onChrono(cible);
    }, 200);
  }

  /** Lâché avant la fin : on compte ce qui a été tenu, pas l'objectif. */
  function interrompt() {
    const tenu = Math.max(0, exercise.targetReps - (restant ?? 0));
    arrete();
    setRestant(null);
    if (tenu > 0) onChrono(tenu);
  }

  return (
    <div className={`set-item ${set.completed ? 'completed' : ''}`}>
      <div className="set-header">
        <span className="set-label">
          {label}
          {sublabel && <em className="set-sublabel">{sublabel}</em>}
        </span>
        <span className="set-target">Obj: {exercise.targetReps}{unit}</span>
      </div>
      <div className="set-controls">
        <button className="reps-btn" onClick={() => onAdjustReps(-step)}>−</button>
        <span className="reps-value">{set.reps}{unit}</span>
        <button className="reps-btn" onClick={() => onAdjustReps(step)}>+</button>
      </div>
      <div className="set-weight">
        <button className="set-weight-btn" onClick={() => onAdjustWeight(-0.5)}>−</button>
        <span className="set-weight-value">
          {setWeight(exercise, set) > 0 ? `${setWeight(exercise, set)} kg` : '—'}
        </span>
        <button className="set-weight-btn" onClick={() => onAdjustWeight(0.5)}>+</button>
      </div>
      {timed && !set.completed && (
        restant === null ? (
          <button className="set-chrono" onClick={demarre}>
            <Timer size={14} /> Lancer {exercise.targetReps} s
          </button>
        ) : (
          <button className="set-chrono tourne" onClick={interrompt}>
            <Square size={14} /> {restant} s
          </button>
        )
      )}
      <button className={`validate-btn ${set.completed ? 'done' : ''}`} onClick={onValidate}>
        <Check size={16} />
        {set.completed ? 'Fait' : 'Valider'}
      </button>
    </div>
  );
}
