import { paletteDepuisTeinte } from '../lib/badgesExploits';
import BadgeHex, { type EncresGlyphe } from './BadgeHex';
import type { RankCategory } from '../types';

/**
 * La médaille de recordman d'un classement.
 *
 * Elle n'est pas dans la liste des badges d'exploit, et c'est voulu : ceux-là
 * s'acquièrent et restent, celui-ci se détient et se perd le jour où
 * quelqu'un fait un meilleur mois. Il n'est donc écrit dans la progression de
 * personne — il se déduit du document des records, ce qui le rend impossible
 * à oublier sur l'ancien détenteur.
 *
 * Une teinte par classement, reprise de celle que porte déjà sa catégorie
 * dans les badges de podium : le rouge-orangé des reps, le violet de la
 * variété, le turquoise du temps, le vert des pas, le bleu des poids. Deux
 * couleurs pour la même catégorie, ce serait deux catégories.
 */
const TEINTE: Record<RankCategory, number> = {
  reps: 14,
  variety: 272,
  time: 186,
  pas: 86,
  poids: 222,
};

export default function BadgeRecord({
  categorie,
  size = 72,
}: {
  categorie: RankCategory;
  size?: number;
}) {
  // Rang 1 : un record est toujours le palier le plus haut de sa famille.
  const p = paletteDepuisTeinte(`record-${categorie}`, TEINTE[categorie], 1);
  return <BadgeHex p={p} size={size} glyphe={(e) => <Coupe e={e} />} />;
}

/** Une coupe. Rien d'autre ne dit « premier » aussi vite. */
function Coupe({ e }: { e: EncresGlyphe }) {
  return (
    <g>
      {/* La vasque, et les deux anses qui débordent. */}
      <path
        d="M28 14h44v22c0 13-10 22-22 22s-22-9-22-22z"
        fill={e.encre}
      />
      <path
        d="M28 20h-9a13 13 0 0 0 13 13h2zM72 20h9a13 13 0 0 1-13 13h-2z"
        fill={e.encre}
        opacity="0.78"
      />
      {/* Le pied et son socle. */}
      <rect x="44" y="56" width="12" height="16" fill={e.encre} />
      <rect x="30" y="72" width="40" height="11" rx="4" fill={e.encre} />
      {/* L'étoile gravée, dans l'accent : c'est le seul détail, et il tient
          la médaille à trente-six pixels comme à cent. */}
      <path
        d="M50 22l4.2 9.4 10.2 1.1-7.6 6.9 2.1 10-8.9-5.2-8.9 5.2 2.1-10-7.6-6.9 10.2-1.1z"
        fill={e.accent}
      />
    </g>
  );
}
