/*
 * Le thème de l'app : la couleur, pas la saison.
 *
 * Deux choses se superposent sur <html> et ne font pas le même travail.
 * `data-season` vient du calendrier (Halloween, Noël, Octobre rose) et porte
 * le décor — la neige, les sapins, les rubans. `data-theme` vient d'un choix
 * de l'utilisateur dans son profil et ne porte que la palette.
 *
 * Le thème gagne sur l'accent de la saison : c'est une décision prise à la
 * main, elle passe devant une date. Le décor, lui, reste en place — choisir
 * le fuchsia n'éteint pas Noël, il le repeint.
 */

export type Theme = 'defaut' | 'fuchsia';

export interface DescriptionTheme {
  id: Theme;
  nom: string;
  /** Les trois couleurs montrées dans la pastille du sélecteur. */
  apercu: [string, string, string];
}

export const THEMES: DescriptionTheme[] = [
  { id: 'defaut', nom: 'Orange', apercu: ['#000000', '#f5f5f7', '#ff9f0a'] },
  { id: 'fuchsia', nom: 'Fuchsia', apercu: ['#000000', '#ffffff', '#ff2d95'] },
];

const CLE = 'calicrew-theme';

function valide(v: string | null): Theme {
  return THEMES.some((t) => t.id === v) ? (v as Theme) : 'defaut';
}

export function themeStocke(): Theme {
  try {
    return valide(localStorage.getItem(CLE));
  } catch {
    // Navigation privée : pas de choix mémorisé, on retombe sur l'orange.
    return 'defaut';
  }
}

export function appliqueTheme(theme: Theme): void {
  const root = document.documentElement;
  if (theme === 'defaut') delete root.dataset.theme;
  else root.dataset.theme = theme;
  try {
    localStorage.setItem(CLE, theme);
  } catch { /* le thème s'applique quand même, il ne survivra pas au rechargement */ }
}

/** Appelé avant le premier rendu, pour ne pas afficher l'orange une seconde. */
export function restaureTheme(): void {
  const theme = themeStocke();
  if (theme !== 'defaut') document.documentElement.dataset.theme = theme;
}
