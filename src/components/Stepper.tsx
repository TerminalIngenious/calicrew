import { useCallback, useEffect, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';

/**
 * Un compteur à deux boutons, qui défile quand on reste appuyé et dont la
 * valeur se tape au doigt.
 *
 * Régler une charge de 60 kg par pas de 0,5 demandait cent vingt appuis. Le
 * remède n'est pas d'agrandir le pas — un pas de 5 kg interdit les 2,5 kg des
 * petites fontes — mais de ne plus obliger à appuyer : la valeur s'ouvre en
 * saisie d'un tap, et un appui maintenu défile de plus en plus vite.
 *
 * Le composant ne connaît ni la borne basse ni la borne haute : il annonce un
 * écart ou une valeur, et c'est l'écran qui décide ce qu'il en fait. Ça lui
 * évite d'avoir à lire une valeur à jour pendant son propre défilement.
 */

/**
 * Les pauses entre deux crans d'un appui maintenu, en millisecondes.
 *
 * La première est longue : c'est elle qui sépare un tap d'un appui, et sans
 * elle un simple tap partirait en défilement. Les suivantes se resserrent
 * jusqu'à un plancher tenable à l'œil.
 */
const PALIERS = [320, 150, 110, 85, 65, 50, 40, 32, 26];

interface Props {
  valeur: number;
  /** Un cran de plus ou de moins. L'écran borne et arrondit. */
  onDelta: (delta: number) => void;
  /** Une valeur tapée à la main. L'écran borne et arrondit. */
  onValeur: (valeur: number) => void;
  pas?: number;
  /** Ce qu'on lit quand on ne saisit pas : « 12,5 kg », « 40 s », « — ». */
  affiche?: (valeur: number) => string;
  /** Nom du réglage, pour les lecteurs d'écran. */
  label: string;
}

export default function Stepper({ valeur, onDelta, onValeur, pas = 1, affiche, label }: Props) {
  /* `null` tant qu'on ne saisit pas. Un brouillon de texte plutôt qu'un
     nombre : « 0, » n'est pas un nombre, et le valider à chaque frappe
     empêcherait d'écrire « 0,5 ». */
  const [saisie, setSaisie] = useState<string | null>(null);
  const minuteur = useRef<number | undefined>(undefined);
  const rang = useRef(0);
  const aDefile = useRef(false);

  const arrete = useCallback(() => {
    if (minuteur.current !== undefined) clearTimeout(minuteur.current);
    minuteur.current = undefined;
    rang.current = 0;
  }, []);

  useEffect(() => arrete, [arrete]);

  function demarre(signe: number) {
    arrete();
    aDefile.current = false;
    const cran = () => {
      minuteur.current = window.setTimeout(() => {
        aDefile.current = true;
        onDelta(signe * pas);
        rang.current += 1;
        cran();
      }, PALIERS[Math.min(rang.current, PALIERS.length - 1)]);
    };
    cran();
  }

  /* Le tap simple est servi par le clic, pas par l'appui : c'est ce qui garde
     les boutons utilisables au clavier. Après un défilement on l'avale, sinon
     le relâchement ajouterait un cran de trop. */
  function clic(signe: number) {
    if (aDefile.current) {
      aDefile.current = false;
      return;
    }
    onDelta(signe * pas);
  }

  function valide() {
    if (saisie !== null) {
      const n = Number(saisie.replace(',', '.').trim());
      if (Number.isFinite(n)) onValeur(n);
    }
    setSaisie(null);
  }

  const bouton = (signe: number, icone: React.ReactNode, nom: string) => (
    <button
      aria-label={`${nom} ${label}`}
      onPointerDown={() => demarre(signe)}
      onPointerUp={arrete}
      onPointerLeave={arrete}
      onPointerCancel={arrete}
      onClick={() => clic(signe)}
    >
      {icone}
    </button>
  );

  return (
    <div className="stepper">
      {bouton(-1, <Minus size={16} />, 'Diminuer')}
      {saisie === null ? (
        <button
          className="stepper-valeur"
          aria-label={`${label} : ${affiche ? affiche(valeur) : valeur}. Toucher pour saisir`}
          onClick={() => setSaisie(valeur ? String(valeur) : '')}
        >
          {affiche ? affiche(valeur) : valeur}
        </button>
      ) : (
        <input
          className="stepper-saisie"
          type="text"
          inputMode="decimal"
          aria-label={label}
          value={saisie}
          autoFocus
          onChange={(e) => setSaisie(e.target.value)}
          onBlur={valide}
          onKeyDown={(e) => {
            if (e.key === 'Enter') valide();
            if (e.key === 'Escape') setSaisie(null);
          }}
        />
      )}
      {bouton(1, <Plus size={16} />, 'Augmenter')}
    </div>
  );
}
