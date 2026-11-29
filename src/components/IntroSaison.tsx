import { useEffect, useMemo, useState } from 'react';
import { getCardsBySet, getFamilies } from '../lib/cards';
import RouteNuit from './RouteNuit';
import type { Season } from '../types';
import './IntroSaison.css';

/**
 * L'intro d'une nouvelle saison.
 *
 * Elle se joue une fois par saison, et elle a une seule idée : le panneau
 * de destination d'un bus de nuit. C'est le seul objet que la saison
 * possède en propre, il déroule les familles de cartes comme un vrai
 * panneau déroule ses destinations, et il s'arrête sur le nom de la
 * saison. Tout le reste — la route, les phares, le titre — est là pour
 * amener ce moment-là et rien d'autre.
 *
 * Toute la chorégraphie tient dans des `animation-delay` déclenchés en une
 * fois, et le fond en canvas lit la même horloge. Un découpage en étapes
 * successives relancerait les animations à chaque changement de classe —
 * le titre se re-floutait à mi-parcours.
 */

/** Durée totale avant la sortie, en millisecondes. Voir IntroSaison.css. */
const FIN = 6900;
const SORTIE = 800;

/**
 * Combien de fois la liste des familles défile avant de s'arrêter.
 *
 * Deux tours : un seul et le panneau a l'air de glisser, trois et on
 * attend. Avec neuf familles ça fait dix-neuf crans en deux secondes, ce
 * qui est juste assez rapide pour qu'on lise sans pouvoir tout retenir —
 * exactement ce que fait un vrai panneau.
 */
const TOURS = 2;

/** Hauteur d'un cran du panneau, en rem. Doit valoir --cran dans le CSS. */
const CRAN = 3.3;

export default function IntroSaison({
  season,
  onDone,
}: {
  season: Season;
  onDone: () => void;
}) {
  const [sortie, setSortie] = useState(false);

  const familles = useMemo(() => getFamilies(getCardsBySet(season.id)), [season.id]);

  /*
   * Les crans du panneau : les familles, répétées, puis la destination.
   *
   * Une saison d'une seule famille — la saison 1 — n'a rien à faire
   * défiler : le panneau affiche sa destination d'emblée plutôt que de
   * répéter neuf fois le même mot.
   */
  const crans = useMemo(() => {
    if (familles.length < 2) return [season.theme];
    const defile: string[] = [];
    for (let tour = 0; tour < TOURS; tour++) defile.push(...familles);
    return [...defile, season.theme];
  }, [familles, season.theme]);

  const course = crans.length - 1;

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
      <RouteNuit />

      {/* Le balayage des phares, qui traverse l'écran juste avant que le
          panneau ne s'allume : c'est lui qui fait exister le bus hors du
          cadre, sans qu'on ait à le dessiner. */}
      <div className="intro-balayage" aria-hidden="true" />

      <div className="intro-scene">
        <span className="intro-ligne-nom">{season.name}</span>

        <div className="intro-panneau">
          <div className="intro-panneau-vitre">
            <div
              className="intro-rouleau"
              style={{ '--course': `-${course * CRAN}rem` } as React.CSSProperties}
            >
              {crans.map((texte, i) => (
                <span
                  key={`${texte}-${i}`}
                  className={`intro-cran ${i === course ? 'arrivee' : ''}`}
                >
                  {texte}
                </span>
              ))}
            </div>
          </div>
          {/* Les quatre vis du cadre : un panneau de bus en a, et c'est ce
              détail qui le sort du rectangle lumineux générique. */}
          <i className="intro-vis hg" /><i className="intro-vis hd" />
          <i className="intro-vis bg" /><i className="intro-vis bd" />
        </div>

        <div className="intro-rail" />
        <span className="intro-signature">CaliCrew</span>
      </div>

      <button
        className="intro-passer"
        onClick={(e) => { e.stopPropagation(); onDone(); }}
      >
        Passer
      </button>
    </div>
  );
}
