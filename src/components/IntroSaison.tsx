import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { getCardsBySet, getFamilies } from '../lib/cards';
/* La scène et sa bibliothèque 3D ne sont chargées qu'au moment de jouer
   l'intro, c'est-à-dire une fois par saison. Dans le paquet principal,
   elles rallongeaient le démarrage de l'app pour tout le monde, tous les
   jours, au bénéfice de dix secondes par trimestre. */
const IntroVille3D = lazy(() => import('./IntroVille3D'));
import { deuxLignes, motEcrivable, T_FIN } from '../lib/introPartition';
import type { Season } from '../types';
import './IntroSaison.css';

/**
 * L'intro d'une nouvelle saison.
 *
 * Elle se joue une fois par saison et raconte une seule chose : la ligne
 * de bus de la saison. On plonge du ciel sur une ville de nuit, on suit un
 * bus qui dessert les familles de cartes arrêt par arrêt, puis on reprend
 * de l'altitude pendant qu'il accélère et écrit le nom de la saison avec
 * sa traînée.
 *
 * La scène est en trois dimensions, dans IntroVille3D : vue de dessus,
 * une ville à plat qu'on agrandit resterait une image qu'on agrandit,
 * alors qu'ici les façades se découvrent en descendant. Ici il ne reste
 * que ce qui est du texte : le nom de la saison, la signature, et le
 * bouton pour passer.
 */

/** Durée de la séquence, puis du fondu. Voir VilleIntro et IntroSaison.css. */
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
  const lignes = useMemo(() => deuxLignes(season.theme), [season.theme]);
  const tracable = useMemo(() => motEcrivable(lignes), [lignes]);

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
        <IntroVille3D familles={familles} lignes={tracable ? lignes : []} />
      </Suspense>

      <span className="intro-nom">{season.name}</span>

      {/* Le titre en texte n'apparaît que si le bus n'a pas pu l'écrire :
          une saison dont le nom demande des lettres qui ne sont pas encore
          dessinées doit quand même s'annoncer. */}
      {!tracable && <span className="intro-titre">{season.theme}</span>}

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
