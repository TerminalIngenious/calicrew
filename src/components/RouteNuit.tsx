import { useEffect, useRef } from 'react';

/**
 * La route de nuit, sous l'intro de saison : le bitume qui défile, puis les
 * phares du bus qui arrive, puis l'arrêt.
 *
 * En canvas et non en CSS. Trente bandes de marquage en DOM feraient trente
 * couches à composer à chaque image, et le téléphone décroche bien avant.
 * Ici tout tient dans un élément et une boucle de rendu.
 *
 * La séquence est pilotée par le temps écoulé depuis le montage, et non
 * par des classes posées de l'extérieur : le fond doit rester d'accord
 * avec l'animation CSS du panneau. Les deux horloges partent au même
 * rendu — celle-ci à l'effet, l'autre à la première peinture — et les
 * quelques millisecondes d'écart ne se voient sur aucun des repères.
 */

/** Les repères, en secondes, alignés sur IntroSaison.css. */
const T_APPROCHE = 1.4;
const T_ARRET = 4.4;
const T_DEPART = 6.9;

/** La ligne d'horizon, en part de hauteur. Haute : on regarde le bus venir. */
const HORIZON = 0.52;

/** Combien de bandes de marquage. Moins sur un petit écran. */
function combien(largeur: number): number {
  return largeur < 500 ? 16 : 24;
}

export default function RouteNuit() {
  const toile = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const depart = Date.now();
    const c = toile.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    let L = 0;
    let H = 0;
    /* Chaque bande est un simple avancement de 0 (horizon) à 1 (sous nos
       pieds). La perspective vient de la courbe appliquée au tracé, pas
       d'un calcul en trois dimensions : une route droite n'en a pas besoin. */
    let bandes: number[] = [];
    let image = 0;

    function redimensionne() {
      if (!c || !ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      L = c.clientWidth;
      H = c.clientHeight;
      c.width = Math.round(L * dpr);
      c.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = combien(L);
      if (bandes.length !== n) {
        bandes = Array.from({ length: n }, (_, i) => i / n);
      }
    }

    /**
     * La vitesse à un instant donné.
     *
     * Le bus roule, accélère en arrivant, s'arrête net à l'arrêt — c'est
     * l'arrêt qui fait le silence, pas un ralentissement — puis repart.
     */
    function vitesse(t: number): number {
      if (t >= T_DEPART) {
        const p = Math.min((t - T_DEPART) / 0.7, 1);
        return p * p * 0.020;
      }
      if (t >= T_ARRET) return 0;
      if (t >= T_APPROCHE) {
        const p = (t - T_APPROCHE) / (T_ARRET - T_APPROCHE);
        // Freinage : vite au début de l'approche, presque rien à la fin.
        return 0.0125 * (1 - p) * (1 - p) + 0.0008;
      }
      return 0.0045 + (t / T_APPROCHE) * 0.008;
    }

    /** La perspective : une bande au loin avance lentement à l'écran. */
    function projette(p: number): { y: number; k: number } {
      const k = p * p * p;
      return { y: H * HORIZON + (H - H * HORIZON) * k, k };
    }

    function dessine() {
      if (!ctx) return;
      const t = (Date.now() - depart) / 1000;
      const v = vitesse(t);
      const yh = H * HORIZON;

      ctx.clearRect(0, 0, L, H);

      /* Le halo des phares, qui grandit à l'approche et reste allumé une
         fois le bus à l'arrêt : un bus arrêté n'éteint pas ses phares. */
      const approche = Math.min(Math.max((t - 0.2) / (T_ARRET - 0.2), 0), 1);
      const rayon = (0.12 + approche * 0.55) * Math.max(L, H);
      const halo = ctx.createRadialGradient(L / 2, yh, 0, L / 2, yh, rayon);
      halo.addColorStop(0, `rgba(255, 214, 170, ${0.1 + approche * 0.22})`);
      halo.addColorStop(0.45, `rgba(255, 140, 60, ${0.04 + approche * 0.08})`);
      halo.addColorStop(1, 'rgba(255, 120, 40, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, L, H);

      // Les deux bords de la chaussée, du point de fuite aux coins bas.
      const bord = ctx.createLinearGradient(0, yh, 0, H);
      bord.addColorStop(0, 'rgba(255, 170, 110, 0)');
      bord.addColorStop(1, 'rgba(255, 170, 110, 0.16)');
      ctx.strokeStyle = bord;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(L / 2, yh);
      ctx.lineTo(-L * 0.35, H);
      ctx.moveTo(L / 2, yh);
      ctx.lineTo(L * 1.35, H);
      ctx.stroke();

      // Le marquage central.
      for (let i = 0; i < bandes.length; i++) {
        bandes[i] += v;
        if (bandes[i] >= 1) bandes[i] -= 1;
        const { y, k } = projette(bandes[i]);
        const largeur = 1.5 + k * 13;
        const hauteur = 3 + k * 46;
        // Les bandes lointaines s'effacent dans la nuit plutôt que de
        // s'empiler en un trait continu à l'horizon.
        ctx.fillStyle = `rgba(255, 196, 140, ${0.06 + k * 0.5})`;
        ctx.fillRect(L / 2 - largeur / 2, y, largeur, hauteur);
      }

      image = requestAnimationFrame(dessine);
    }

    redimensionne();
    window.addEventListener('resize', redimensionne);
    image = requestAnimationFrame(dessine);
    return () => {
      cancelAnimationFrame(image);
      window.removeEventListener('resize', redimensionne);
    };
  }, []);

  return <canvas ref={toile} className="intro-route" aria-hidden="true" />;
}
