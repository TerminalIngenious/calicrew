import { useState } from 'react';
import IntroSaison from '../components/IntroSaison';
import { SEASONS } from '../lib/passes';

/**
 * L'intro de saison, rejouable à volonté.
 *
 * Réservée au créateur par sa route : l'intro ne se joue qu'une fois par
 * saison et par appareil, et il faut bien pouvoir la revoir pour la
 * régler. Elle n'écrit rien — la vraie, elle, note qu'elle a été vue.
 *
 * C'est la saison 2 qui est montrée, et pas la saison en cours : celle
 * qu'on vient régler est toujours celle qui arrive.
 */
export default function IntroTest() {
  const [n, setN] = useState(0);
  const saison = SEASONS[SEASONS.length - 1];
  return <IntroSaison key={n} season={saison} onDone={() => setN((x) => x + 1)} />;
}
