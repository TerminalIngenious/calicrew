import type { UserProgress } from '../types';
import { getCardById, getCardsBySet, RARITY_ORDER } from './cards';
import { SEASONS, lastStartedSeasonIndex } from './passes';
import { SET_INTERGALACTIQUE } from './intergalactique';
import { CARTES as CARTES_AVENT, RARETES as RARETES_AVENT, carteParSlug } from './avent';
import { CARTES as CARTES_FACEID, carteParId, faceLabel } from './faceid';

/**
 * L'avatar, quelle que soit la carte dont il vient.
 *
 * Les cartes de saison vivent dans `ownedCards`, celles des events dans leur
 * propre champ de `userProgress` : trois catalogues, trois façons de nommer
 * une carte. Sans un endroit unique pour les réunir, chaque écran qui affiche
 * un avatar devait choisir son catalogue — et le choix se voyait : la grille
 * du groupe et le chat ne regardaient que la saison en cours, donc un avatar
 * de la saison 1 y retombait sur l'initiale du pseudo.
 */

/*
 * Les identifiants des events sont préfixés avant d'être rangés en base.
 *
 * Un slug d'avent est un nom nu (`eva-elfie`) et pourrait un jour tomber sur
 * l'identifiant d'une carte de saison. Le préfixe dit de quel catalogue vient
 * la carte, donc la lecture ne devine jamais.
 */
export const PREFIXE_AVENT = 'avent:';
export const PREFIXE_FACEID = 'faceid:';

export interface AvatarCarte {
  /** Ce qui est rangé dans `userProgress.avatarCardId`. */
  id: string;
  nom: string;
  image?: string;
  /** Replis quand la carte n'a pas de visuel — seules les saisons en ont. */
  emoji?: string;
}

/** La carte derrière un avatar, ou rien si elle ne se trouve plus. */
export function avatarParId(id?: string): AvatarCarte | undefined {
  if (!id) return undefined;

  if (id.startsWith(PREFIXE_AVENT)) {
    const carte = carteParSlug(id.slice(PREFIXE_AVENT.length));
    return carte && { id, nom: carte.nom, image: carte.image };
  }

  if (id.startsWith(PREFIXE_FACEID)) {
    const carte = carteParId(id.slice(PREFIXE_FACEID.length));
    return carte && { id, nom: `${carte.nom} — ${faceLabel(carte.face)}`, image: carte.image };
  }

  const carte = getCardById(id);
  if (!carte) return undefined;
  const nom = carte.subtitle ? `${carte.name} — ${carte.subtitle}` : carte.name;
  return { id: carte.id, nom, image: carte.image, emoji: carte.emoji };
}

export interface LotAvatars {
  titre: string;
  cartes: AvatarCarte[];
}

/**
 * Tout ce qu'un joueur peut mettre en avatar, par collection.
 *
 * Groupé et titré plutôt qu'en une seule grille : mélangées sans séparation,
 * quarante-cinq cartes d'event noieraient les cartes de saison, et on ne
 * retrouverait plus la sienne.
 */
export function avatarsPossedes(progress?: UserProgress): LotAvatars[] {
  const lots: LotAvatars[] = [];
  const possedees = progress?.ownedCards || {};

  const ouvertes = SEASONS.filter((_, i) => i <= lastStartedSeasonIndex()).reverse();
  for (const saison of ouvertes) {
    const cartes = getCardsBySet(saison.id);
    const miennes = RARITY_ORDER.flatMap((r) =>
      cartes.filter((c) => c.rarity === r && (possedees[c.id] || 0) > 0)
    );
    if (miennes.length > 0) {
      lots.push({
        titre: saison.name,
        cartes: miennes.map((c) => avatarParId(c.id)!),
      });
    }
  }

  // Son propre set, donc absente de la boucle des saisons.
  const intergalactiques = getCardsBySet(SET_INTERGALACTIQUE)
    .filter((c) => (possedees[c.id] || 0) > 0);
  if (intergalactiques.length > 0) {
    lots.push({
      titre: 'Intergalactique',
      cartes: intergalactiques.map((c) => avatarParId(c.id)!),
    });
  }

  const avent = progress?.avent?.cartes || {};
  const mesAvent = RARETES_AVENT.flatMap((r) =>
    CARTES_AVENT.filter((c) => c.rarete === r && (avent[c.slug] || 0) > 0)
  );
  if (mesAvent.length > 0) {
    lots.push({
      titre: 'Branlette Hivernale',
      cartes: mesAvent.map((c) => ({ id: `${PREFIXE_AVENT}${c.slug}`, nom: c.nom, image: c.image })),
    });
  }

  const faceid = progress?.faceid?.cartes || {};
  const mesFaceId = CARTES_FACEID.filter((c) => (faceid[c.id] || 0) > 0);
  if (mesFaceId.length > 0) {
    lots.push({
      titre: 'FaceID',
      cartes: mesFaceId.map((c) => ({
        id: `${PREFIXE_FACEID}${c.id}`,
        nom: `${c.nom} — ${faceLabel(c.face)}`,
        image: c.image,
      })),
    });
  }

  return lots;
}
