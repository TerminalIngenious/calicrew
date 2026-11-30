import { Component, lazy, Suspense, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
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
 * Le filet de la scène 3D.
 *
 * L'intro se joue par-dessus toute l'app et vit en dehors de
 * `LimiteChargement`, qui ne couvre que les routes. Une scène qui échoue —
 * WebGL refusé, morceau de code introuvable après une mise en ligne — vidait
 * donc la racine de React sans que rien ne la rattrape : écran noir, pour
 * toujours. On n'affiche rien à la place, et les minuteries de l'intro
 * enchaînent sur l'app comme si elle s'était jouée.
 */
class SansScene extends Component<{ children: ReactNode }, { echec: boolean }> {
  state = { echec: false };

  static getDerivedStateFromError() {
    return { echec: true };
  }

  componentDidCatch(erreur: Error) {
    console.error('Intro de saison non jouée :', erreur);
  }

  render() {
    return this.state.echec ? null : this.props.children;
  }
}

/**
 * L'intro d'une nouvelle saison.
 *
 * Elle se joue une fois par saison. Un plateau noir, un bus qui traverse
 * le champ et freine, et la caméra qui contourne son capot pendant que sa
 * girouette déroule les familles de cartes avant de se caler sur le nom
 * de la saison.
 *
 * Tout ce qu'il y a à lire est écrit sur le bus — c'est le parti pris de
 * la scène. Ici il ne reste donc que le numéro de la saison et la
 * signature.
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

  /*
   * Rien à toucher : l'intro va jusqu'au bout.
   *
   * Elle ne se joue qu'une fois par saison et dure huit secondes. Un
   * bouton pour l'interrompre revenait à demander à chacun s'il veut voir
   * l'ouverture de sa saison, et on sait ce que la moitié des gens
   * répondent par réflexe. Les deux minuteries la terminent seules, et
   * celui qui a demandé moins d'animations voit son image finale d'emblée.
   */
  return (
    <div className={`intro-saison ${sortie ? 'sort' : ''}`} aria-hidden="true">
      <SansScene>
        <Suspense fallback={null}>
          <IntroBus3D familles={familles} titre={season.theme} />
        </Suspense>
      </SansScene>

      <span className="intro-nom">{season.name}</span>
      <span className="intro-signature">CaliCrew</span>
    </div>
  );
}
