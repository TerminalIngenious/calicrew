import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { CadreAvatar } from '../types';
import { borne, styleCadre } from '../lib/avatars';
import type { AvatarCarte } from '../lib/avatars';

/**
 * Le cadrage d'un avatar, fait à la main dans le cercle réel.
 *
 * La scène est le cercle lui-même, à la taille où on le manipule : ce qu'on
 * voit en glissant est exactement ce qui finira à côté du pseudo. Un cadre
 * carré avec un cercle dessiné par-dessus aurait montré une image que
 * personne ne verrait jamais.
 */

interface Props {
  carte: AvatarCarte;
  /** Le cadrage de départ : celui déjà choisi, ou celui par défaut. */
  depart: CadreAvatar;
  onAnnuler: () => void;
  onValider: (cadre: CadreAvatar) => void;
  enregistrement?: boolean;
}

export default function CadreurAvatar({ carte, depart, onAnnuler, onValider, enregistrement }: Props) {
  const [cadre, setCadre] = useState<CadreAvatar>(depart);
  /* Le rapport largeur/hauteur de la photo, lu au chargement : sans lui, on
     ne peut pas savoir de quel côté elle déborde du cercle, donc jusqu'où
     elle a le droit de glisser. */
  const [ratio, setRatio] = useState(1);
  const scene = useRef<HTMLDivElement>(null);
  const geste = useRef<{ x: number; y: number; cadre: CadreAvatar } | null>(null);

  function commence(e: ReactPointerEvent<HTMLDivElement>) {
    geste.current = { x: e.clientX, y: e.clientY, cadre };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function bouge(e: ReactPointerEvent<HTMLDivElement>) {
    const g = geste.current;
    const taille = scene.current?.clientWidth || 1;
    if (!g) return;
    // Le doigt parcourt des pixels, le cadrage se range en pourcentage du
    // cercle : c'est la conversion qui rend le même geste valable partout.
    const suivant = {
      ...g.cadre,
      x: g.cadre.x + ((e.clientX - g.x) / taille) * 100,
      y: g.cadre.y + ((e.clientY - g.y) / taille) * 100,
    };
    setCadre(borne(suivant, ratio));
  }

  function termine() {
    geste.current = null;
  }

  return (
    <div className="cadreur-overlay" onClick={onAnnuler}>
      <div className="cadreur" onClick={(e) => e.stopPropagation()}>
        <h3 className="cadreur-titre">{carte.nom}</h3>
        <p className="cadreur-aide">Glisse la photo pour choisir ce qu'on verra.</p>

        <div
          className="cadreur-scene"
          ref={scene}
          onPointerDown={commence}
          onPointerMove={bouge}
          onPointerUp={termine}
          onPointerCancel={termine}
        >
          {carte.image ? (
            <img
              className="cadreur-photo"
              src={carte.image}
              alt={carte.nom}
              draggable={false}
              style={styleCadre(cadre)}
              onLoad={(e) => {
                const img = e.currentTarget;
                const r = img.naturalWidth / img.naturalHeight || 1;
                setRatio(r);
                // Un cadrage hérité peut sortir des limites d'une autre
                // photo : on le ramène dès qu'on connaît ses proportions.
                setCadre((c) => borne(c, r));
              }}
            />
          ) : (
            <span className="cadreur-emoji">{carte.emoji}</span>
          )}
        </div>

        <label className="cadreur-zoom">
          <span>Zoom</span>
          <input
            type="range"
            min={1}
            max={4}
            step={0.02}
            value={cadre.z}
            onChange={(e) => setCadre(borne({ ...cadre, z: Number(e.target.value) }, ratio))}
          />
        </label>

        <div className="cadreur-actions">
          <button className="secondary-btn" onClick={onAnnuler}>Annuler</button>
          <button className="primary-btn" onClick={() => onValider(cadre)} disabled={enregistrement}>
            {enregistrement ? '...' : 'Utiliser cette carte'}
          </button>
        </div>
      </div>
    </div>
  );
}
