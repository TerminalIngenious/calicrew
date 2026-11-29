import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { getCardsBySet, getFamilies } from '../lib/cards';
import { T_FIN } from '../lib/introPartition';
import type { Season } from '../types';
import './IntroSaison.css';

/* La scène et sa bibliothèque 3D ne sont chargées qu'au moment de jouer
   l'intro, c'est-à-dire une fois par saison. Dans le paquet principal,
   elles rallongeaient le démarrage de l'app pour tout le monde, tous les
   jours, au bénéfice de huit secondes par trimestre. */
const IntroBus3D = lazy(() => import('./IntroBus3D'));

/**
 * L'intro d'une nouvelle saison.
 *
 * Elle se joue une fois par saison. Un plateau noir, un bus qui traverse
 * le champ et freine, et la caméra qui contourne son capot pendant que sa
 * girouette déroule les familles de cartes avant de se caler sur le nom
 * de la saison.
 *
 * Tout ce qu'il y a à lire est écrit sur le bus — c'est le parti pris de
 * la scène. Ici il ne reste donc que le numéro de la saison, la
 * signature, et le bouton pour passer.
 */

const FIN = T_FIN * 1000;
const SORTIE = 700;

export default function IntroSaison({
  season,
  onDone,
}: {
  season: Season;
  onDone: () => void;
}) {
  const [sortie, setSortie] = useState(false);
  const familles = useMemo(() => getFamilies(getCardsBySet(season.id)), [season.id]);

  useEffect(() => {
    const t1 = window.setTimeout(() => setSortie(true), FIN);
    const t2 = window.setTimeout(onDone, FIN + SORTIE);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [onDone]);

  return (
    <div
      className={`intro-saison ${sortie ? 'sort' : ''}`}
      onClick={onDone}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onDone(); }}
      aria-label={`${season.name} — ${season.theme}. Passer l'intro.`}
    >
      <Suspense fallback={null}>
        <IntroBus3D familles={familles} titre={season.theme} />
      </Suspense>

      <span className="intro-nom">{season.name}</span>
      <span className="intro-signature">CaliCrew</span>

      <button
        className="intro-passer"
        onClick={(e) => { e.stopPropagation(); onDone(); }}
      >
        Passer
      </button>
    </div>
  );
}
