import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  borne, cheminMot, entreeSortie, part,
  T_FIN, T_MONTEE, T_PLONGEE, T_REVELE, T_TRACE_FIN,
  VUE_CIEL, VUE_RUE,
  type PointTrace,
} from '../lib/introPartition';

/**
 * L'intro de saison en trois dimensions.
 *
 * On plonge du ciel sur une ville de nuit et on tombe sur un bus déjà en
 * route. Il dessert les familles de cartes, arrêt après arrêt, en laissant
 * derrière lui une traînée orange. Puis la caméra reprend de l'altitude et
 * on découvre ce que sa ligne dessinait depuis le début : le nom de la
 * saison.
 *
 * ── Le point de toute l'animation ──
 *
 * Le trajet du bus *est* le mot. Il n'y a pas un parcours puis un tracé :
 * les arrêts sont posés sur les lettres, et c'est pour ça que le mot ne
 * peut pas se lire depuis la rue. Une lettre fait la taille de plusieurs
 * pâtés de maisons ; à hauteur de bus on ne voit que des virages.
 *
 * ── Pourquoi de la 3D ──
 *
 * Parce que la plongée est le premier geste. Vue de dessus, une ville à
 * plat qu'on agrandit reste une image qu'on agrandit ; ici les immeubles
 * ont une hauteur et leurs façades se découvrent en descendant.
 *
 * ── Ce qui tient le budget ──
 *
 * Les immeubles et leurs fenêtres sont deux `InstancedMesh`, donc deux
 * appels de rendu pour toute la ville. La traînée est construite une fois
 * pour toutes et se révèle en déplaçant la plage de dessin, pas en
 * reconstruisant la géométrie à chaque image. Aucune ombre portée : sur un
 * téléphone elles coûtent plus que tout le reste réuni, et de nuit vu de
 * haut elles ne se voient pas.
 */

const AMBRE = 0xffb774;
const FUMEE = 0xff7a2a;

/** Le quadrillage des rues, en unités monde. */
const PATE = 26;

/** Dégagement autour du trajet : aucun immeuble ne doit cacher la ligne. */
const MARGE_TRAJET = 11;

/** Nombre de bouffées de fumée vivantes en même temps. */
const BOUFFEES = 260;

interface Ruban {
  geometrie: THREE.BufferGeometry;
  /** Longueur cumulée au bout de chaque segment, pour révéler au bon endroit. */
  longueurs: number[];
  total: number;
}

/**
 * Un ruban plat posé au sol le long d'une polyligne.
 *
 * Construit à la main plutôt qu'avec `TubeGeometry` : les sommets sortent
 * dans l'ordre du parcours, ce qui permet de révéler le tracé avec
 * `setDrawRange` — autrement dit sans reconstruire la géométrie à chaque
 * image, ce qui est exactement ce qui fait tomber un téléphone à quinze
 * images par seconde.
 */
function faisRuban(points: { x: number; z: number }[], demiLargeur: number): Ruban {
  const sommets: number[] = [];
  const longueurs: number[] = [];
  let cumul = 0;

  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const d = Math.hypot(dx, dz) || 1e-6;
    const nx = (-dz / d) * demiLargeur;
    const nz = (dx / d) * demiLargeur;
    sommets.push(
      a.x + nx, 0, a.z + nz, a.x - nx, 0, a.z - nz, b.x - nx, 0, b.z - nz,
      a.x + nx, 0, a.z + nz, b.x - nx, 0, b.z - nz, b.x + nx, 0, b.z + nz,
    );
    cumul += d;
    longueurs.push(cumul);
  }

  const geometrie = new THREE.BufferGeometry();
  geometrie.setAttribute('position', new THREE.Float32BufferAttribute(sommets, 3));
  return { geometrie, longueurs, total: cumul };
}

/** Le point à une distance donnée du départ, et le cap du bus. */
function surChemin(points: { x: number; z: number }[], longueurs: number[], d: number) {
  const cible = Math.max(0, Math.min(d, longueurs[longueurs.length - 1]));
  let i = 0;
  while (i < longueurs.length - 1 && longueurs[i] < cible) i++;
  const a = points[i];
  const b = points[i + 1];
  const debut = i === 0 ? 0 : longueurs[i - 1];
  const p = (cible - debut) / ((longueurs[i] - debut) || 1);
  return {
    x: a.x + (b.x - a.x) * p,
    z: a.z + (b.z - a.z) * p,
    cap: Math.atan2(b.x - a.x, b.z - a.z),
    /** Le segment en cours : sert à savoir si le bus trace ou se déplace. */
    segment: i + 1,
  };
}

/** Distance d'un point au segment [a, b], dans le plan du sol. */
function distanceSegment(px: number, pz: number, a: PointTrace, b: PointTrace): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const l2 = dx * dx + dz * dz;
  const u = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / l2));
  return Math.hypot(px - (a.x + u * dx), pz - (a.z + u * dz));
}

/** Une étiquette de texte, en image, pour la poser en panneau dans la scène. */
function etiquette(texte: string): THREE.Sprite {
  const echelle = 2;
  const mesure = document.createElement('canvas').getContext('2d')!;
  const police = `700 ${13 * echelle}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
  mesure.font = police;

  const toile = document.createElement('canvas');
  toile.width = Math.ceil(mesure.measureText(texte).width) + 26 * echelle;
  toile.height = 30 * echelle;
  const c = toile.getContext('2d')!;
  c.font = police;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#ffe0bb';
  c.fillText(texte, toile.width / 2, toile.height / 2);

  const texture = new THREE.CanvasTexture(toile);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, opacity: 0 })
  );
  sprite.renderOrder = 5;
  sprite.userData.rapport = toile.width / toile.height;
  return sprite;
}

/** Un disque dégradé, pour les bouffées de fumée. */
function textureFumee(): THREE.Texture {
  const t = document.createElement('canvas');
  t.width = 64;
  t.height = 64;
  const c = t.getContext('2d')!;
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255, 190, 130, 0.85)');
  g.addColorStop(0.4, 'rgba(255, 120, 40, 0.3)');
  g.addColorStop(1, 'rgba(255, 90, 20, 0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(t);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Un générateur déterministe : la ville doit être la même à chaque lecture. */
function graine(n: number): () => number {
  let s = n;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export default function IntroVille3D({
  familles,
  lignes,
}: {
  familles: string[];
  lignes: string[];
}) {
  const hote = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const noeud = hote.current;
    if (!noeud) return;

    const doux = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const debut = Date.now();
    const jetables: { dispose: () => void }[] = [];
    const garde = <T extends { dispose: () => void }>(x: T): T => { jetables.push(x); return x; };

    // ── Le trajet : le mot lui-même ──
    const mot = cheminMot(lignes.length > 0 ? lignes : ['O'], 0, 0);
    const ruban = faisRuban(mot, 2.6);
    const rubanHalo = faisRuban(mot, 7);

    /*
     * Le temps de parcours, qui n'est pas la distance.
     *
     * Près d'un tiers du trajet est fait de liaisons d'une lettre à la
     * suivante, que le bus ne trace pas. Réglé sur la distance, il passait
     * ce tiers du temps à rouler dans le noir, et la liaison entre les
     * deux lignes — deux cents unités d'un coup — figeait l'image une
     * seconde entière. Il les franchit donc quatre fois plus vite : c'est
     * un bus qui rejoint la rue suivante, pas un bus qui dessert.
     */
    const tempo: number[] = [];
    let cumulTempo = 0;
    for (let i = 1; i < mot.length; i++) {
      const d = Math.hypot(mot[i].x - mot[i - 1].x, mot[i].z - mot[i - 1].z);
      cumulTempo += mot[i].trace ? d : d * 0.25;
      tempo.push(cumulTempo);
    }
    const totalTempo = cumulTempo;

    const boite = mot.reduce(
      (b, p) => ({
        minX: Math.min(b.minX, p.x), maxX: Math.max(b.maxX, p.x),
        minZ: Math.min(b.minZ, p.z), maxZ: Math.max(b.maxZ, p.z),
      }),
      { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity }
    );
    const centre = { x: (boite.minX + boite.maxX) / 2, z: (boite.minZ + boite.maxZ) / 2 };

    // ── Le rendu ──
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(noeud.clientWidth, noeud.clientHeight);
    renderer.setClearColor(0x05060b, 1);
    noeud.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    /* Pas de brouillard, et un plan lointain généreux : vu du ciel la
       caméra est à plus de deux mille unités du sol, et les deux premiers
       essais ont effacé la ville à l'image même où on devait la
       découvrir. L'obscurité suffit à perdre les bords. */
    const camera = new THREE.PerspectiveCamera(46, 1, 1, 9000);

    scene.add(new THREE.AmbientLight(0x6a78a8, 1.1));
    const lune = new THREE.DirectionalLight(0xaab6e0, 1.5);
    lune.position.set(-60, 120, 40);
    scene.add(lune);

    // ── Le sol et les rues ──
    const sol = new THREE.Mesh(
      garde(new THREE.PlaneGeometry(2600, 2600)),
      garde(new THREE.MeshBasicMaterial({ color: 0x080a11 }))
    );
    sol.rotation.x = -Math.PI / 2;
    sol.position.set(centre.x, -0.2, centre.z);
    scene.add(sol);

    const rues = new THREE.GridHelper(2600, Math.round(2600 / PATE), 0x2a2f44, 0x2a2f44);
    rues.position.set(centre.x, 0, centre.z);
    (rues.material as THREE.Material).transparent = true;
    (rues.material as THREE.Material).opacity = 0.45;
    scene.add(rues);
    jetables.push(rues.geometry, rues.material as THREE.Material);

    // ── La ville ──
    const alea = graine(20262);
    const blocs: { x: number; z: number; l: number; p: number; h: number }[] = [];
    for (let gx = centre.x - 700; gx < centre.x + 700; gx += PATE) {
      for (let gz = centre.z - 600; gz < centre.z + 600; gz += PATE) {
        const n = 1 + Math.floor(alea() * 2);
        for (let k = 0; k < n; k++) {
          const l = 5 + alea() * 9;
          const p = 5 + alea() * 9;
          const x = gx + 4 + alea() * (PATE - l - 8) + l / 2;
          const z = gz + 4 + alea() * (PATE - p - 8) + p / 2;
          /* Rien ne pousse sur la ligne de bus. Un immeuble à cheval sur
             le trajet cacherait le tracé vu d'en haut, et c'est lui qu'on
             est venu voir. */
          let dehors = true;
          for (let i = 1; i < mot.length && dehors; i++) {
            if (distanceSegment(x, z, mot[i - 1], mot[i]) < MARGE_TRAJET + Math.max(l, p) / 2) {
              dehors = false;
            }
          }
          if (!dehors) continue;
          blocs.push({ x, z, l, p, h: 3 + alea() * alea() * 24 });
        }
      }
    }

    const geoBloc = garde(new THREE.BoxGeometry(1, 1, 1));
    const matBloc = garde(new THREE.MeshLambertMaterial({ color: 0xffffff }));
    const ville = new THREE.InstancedMesh(geoBloc, matBloc, blocs.length);
    const mat4 = new THREE.Matrix4();
    const teinte = new THREE.Color();
    blocs.forEach((b, i) => {
      mat4.makeScale(b.l, b.h, b.p);
      mat4.setPosition(b.x, b.h / 2, b.z);
      ville.setMatrixAt(i, mat4);
      // Des gris légèrement bleutés, inégaux : une ville d'une seule
      // couleur ressemble à un rendu de test.
      const g = 0.1 + alea() * 0.12;
      ville.setColorAt(i, teinte.setRGB(g * 0.92, g * 0.95, g * 1.25));
    });
    ville.instanceMatrix.needsUpdate = true;
    scene.add(ville);
    jetables.push(ville);

    // Les fenêtres allumées, en toiture : elles ne s'allument pas toutes,
    // sinon la ville est un sapin.
    const fenetres: THREE.Matrix4[] = [];
    for (const b of blocs) {
      if (alea() > 0.4) continue;
      const combien = 1 + Math.floor(alea() * 3);
      for (let k = 0; k < combien; k++) {
        const m = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
        m.setPosition(
          b.x + (alea() - 0.5) * b.l * 0.5,
          b.h + 0.06,
          b.z + (alea() - 0.5) * b.p * 0.5
        );
        fenetres.push(m.multiply(new THREE.Matrix4().makeScale(1.4 + alea(), 1, 1.4 + alea())));
      }
    }
    const geoFenetre = garde(new THREE.PlaneGeometry(1, 1));
    const matFenetre = garde(new THREE.MeshBasicMaterial({
      color: 0xffc98a, transparent: true, opacity: 0.55,
    }));
    const lumieres = new THREE.InstancedMesh(geoFenetre, matFenetre, fenetres.length);
    fenetres.forEach((m, i) => lumieres.setMatrixAt(i, m));
    lumieres.instanceMatrix.needsUpdate = true;
    scene.add(lumieres);
    jetables.push(lumieres);

    // ── La traînée ──
    /* Les sauts d'une lettre à l'autre sont écrasés sur un point : la
       plage de dessin avance toujours dans l'ordre du parcours, et les
       aplatir est plus simple que de tenir deux géométries en parallèle. */
    function efface(r: Ruban) {
      const pos = r.geometrie.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 1; i < mot.length; i++) {
        if (mot[i].trace) continue;
        for (let s = 0; s < 6; s++) pos.setXYZ((i - 1) * 6 + s, mot[i - 1].x, 0, mot[i - 1].z);
      }
      pos.needsUpdate = true;
    }
    efface(ruban);
    efface(rubanHalo);

    const trace = new THREE.Mesh(
      garde(ruban.geometrie),
      garde(new THREE.MeshBasicMaterial({
        color: 0xffd9a8, transparent: true, opacity: 0.95,
        blending: THREE.AdditiveBlending, depthWrite: false,
        /* Des deux côtés : un ruban à plat suit la direction de son
           segment, donc la moitié des virages tourne le dos à la caméra
           et disparaît. C'est ce qui rendait le tracé invisible. */
        side: THREE.DoubleSide,
      }))
    );
    trace.position.y = 0.3;
    trace.geometry.setDrawRange(0, 0);
    scene.add(trace);

    const halo = new THREE.Mesh(
      garde(rubanHalo.geometrie),
      garde(new THREE.MeshBasicMaterial({
        color: FUMEE, transparent: true, opacity: 0.34,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      }))
    );
    halo.position.y = 0.2;
    halo.geometry.setDrawRange(0, 0);
    scene.add(halo);

    // ── Les arrêts ──
    const geoArret = garde(new THREE.RingGeometry(2.2, 3.4, 26));
    const arrets = familles.map((nom, i) => {
      const d = totalTempo * (0.06 + (i / Math.max(familles.length - 1, 1)) * 0.88);
      const p = surChemin(mot, tempo, d);
      const anneau = new THREE.Mesh(
        geoArret,
        garde(new THREE.MeshBasicMaterial({
          color: AMBRE, transparent: true, opacity: 0,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        }))
      );
      anneau.rotation.x = -Math.PI / 2;
      anneau.position.set(p.x, 0.5, p.z);
      scene.add(anneau);

      const panneau = etiquette(nom.toUpperCase());
      panneau.position.set(p.x, 3, p.z + (i % 2 === 0 ? -9 : 9));
      scene.add(panneau);
      jetables.push(panneau.material, panneau.material.map!);

      return { d, anneau, panneau };
    });

    // ── La fumée ──
    const posFumee = new Float32Array(BOUFFEES * 3);
    const ageFumee = new Float32Array(BOUFFEES).fill(1);
    const geoFumee = garde(new THREE.BufferGeometry());
    geoFumee.setAttribute('position', new THREE.BufferAttribute(posFumee, 3));
    const matFumee = garde(new THREE.PointsMaterial({
      map: garde(textureFumee()), size: 11, transparent: true, opacity: 0.6,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
    }));
    const fumee = new THREE.Points(geoFumee, matFumee);
    fumee.frustumCulled = false;
    scene.add(fumee);
    let prochaineBouffee = 0;

    // ── Le bus ──
    const bus = new THREE.Group();
    const caisse = new THREE.Mesh(
      garde(new THREE.BoxGeometry(3.2, 2.8, 8.4)),
      garde(new THREE.MeshLambertMaterial({ color: 0xffd9a8, emissive: 0x3a2a14 }))
    );
    caisse.position.y = 1.4;
    bus.add(caisse);
    const toit = new THREE.Mesh(
      garde(new THREE.BoxGeometry(2.6, 0.12, 3.2)),
      garde(new THREE.MeshBasicMaterial({ color: 0x2a1c0e }))
    );
    toit.position.set(0, 2.82, 1.8);
    bus.add(toit);
    // Les phares : un plan additif posé devant, qui tient lieu de faisceau.
    const faisceau = new THREE.Mesh(
      garde(new THREE.PlaneGeometry(9, 20)),
      garde(new THREE.MeshBasicMaterial({
        color: 0xffd9a0, transparent: true, opacity: 0.14,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }))
    );
    faisceau.rotation.x = -Math.PI / 2;
    faisceau.position.set(0, 0.4, 14);
    bus.add(faisceau);
    scene.add(bus);

    // ── La caméra ──
    const cible = new THREE.Vector3();

    /** L'altitude qui fait tenir `largeur` unités dans la largeur de l'écran. */
    function altitude(largeur: number): number {
      const hauteurVue = largeur / Math.max(camera.aspect, 0.001);
      return hauteurVue / 2 / Math.tan((camera.fov * Math.PI) / 360);
    }

    /**
     * Le cadrage final, déduit du mot et non écrit en dur.
     *
     * Une valeur fixe tenait pour « Fous du bus » et déborderait au
     * premier nom plus long. On prend la contrainte la plus serrée des
     * deux — la largeur ou la hauteur du mot.
     */
    function vueFinale(): number {
      const parLargeur = (boite.maxX - boite.minX) / 0.8;
      const parHauteur = ((boite.maxZ - boite.minZ) / 0.72) * camera.aspect;
      return Math.max(parLargeur, parHauteur, VUE_RUE);
    }

    function redimensionne() {
      const l = noeud!.clientWidth;
      const h = noeud!.clientHeight;
      renderer.setSize(l, h);
      camera.aspect = l / Math.max(h, 1);
      camera.updateProjectionMatrix();
    }

    function dessine() {
      const t = doux ? T_FIN - 0.6 : (Date.now() - debut) / 1000;

      /* L'avancée du bus. Le terme au carré donne l'accélération de la
         fin : il part au ralenti, le temps qu'on le rejoigne, et finit sa
         ligne lancé. */
      const p = borne(t / T_TRACE_FIN);
      const avance = (0.28 * p + 0.72 * p * p) * totalTempo;
      /* Repéré sur l'échelle du temps et non sur celle des distances : les
         deux partagent leurs segments, et la fraction parcourue dans l'un
         vaut celle de l'autre. */
      const sur = surChemin(mot, tempo, avance);
      bus.position.set(sur.x, 0, sur.z);
      bus.rotation.y = sur.cap;

      // La caméra : descente du ciel à la rue, puis montée sur le mot. Le
      // zoom se calcule en logarithmique, sinon la descente passe les neuf
      // dixièmes du temps presque arrivée.
      const descente = entreeSortie(part(t, 0, T_PLONGEE));
      const montee = entreeSortie(part(t, T_MONTEE, T_REVELE));
      const vueBasse = Math.exp(Math.log(VUE_CIEL) + (Math.log(VUE_RUE) - Math.log(VUE_CIEL)) * descente);
      const haute = vueFinale();
      const vue = Math.exp(Math.log(vueBasse) + (Math.log(haute) - Math.log(vueBasse)) * montee);
      const h = altitude(vue);

      cible.set(
        sur.x + (centre.x - sur.x) * montee,
        0,
        sur.z + (centre.z - sur.z) * montee
      );

      /* Une inclinaison qui s'efface en montant. De près elle découvre les
         façades ; de haut elle ne ferait que tordre le mot. */
      const inclinaison = (0.42 - 0.38 * montee) * (0.35 + 0.65 * descente);
      camera.position.set(
        cible.x,
        cible.y + h * Math.cos(inclinaison),
        cible.z + h * Math.sin(inclinaison)
      );
      camera.lookAt(cible);

      // Le tracé : on révèle les segments déjà parcourus.
      let segments = 0;
      while (segments < tempo.length && tempo[segments] <= avance) segments++;
      trace.geometry.setDrawRange(0, segments * 6);
      halo.geometry.setDrawRange(0, segments * 6);

      // Les arrêts s'allument au passage du bus. Ils restent allumés : ce
      // sont eux qui jalonnent le mot quand on le découvre.
      const recul = 1 - montee;
      for (const a of arrets) {
        const vu = borne((avance - a.d) / 14);
        (a.anneau.material as THREE.MeshBasicMaterial).opacity = 0.8 * vu;
        a.anneau.scale.setScalar(1 + 0.45 * Math.sin(Math.min(vu, 1) * Math.PI));
        // Les noms s'effacent en montant : à cette altitude ils se
        // chevaucheraient et cacheraient le mot.
        a.panneau.material.opacity = vu * recul;
        // Taille constante à l'écran, sinon un arrêt vu de haut rend son
        // nom illisible au moment précis où il s'allume.
        const taille = vue * 0.055;
        a.panneau.scale.set(taille * (a.panneau.userData.rapport as number), taille, 1);
      }

      (matFenetre as THREE.MeshBasicMaterial).opacity = 0.55 * (0.3 + 0.7 * descente);

      /* La fumée, soufflée par le bus tant qu'il dessert.
         Pas sur les liaisons : une file de bouffées entre deux lettres
         relie les mots et le tracé se lit comme un seul trait. */
      if (t < T_TRACE_FIN + 0.3 && !doux && mot[sur.segment]?.trace) {
        prochaineBouffee = (prochaineBouffee + 1) % BOUFFEES;
        posFumee[prochaineBouffee * 3] = sur.x + (Math.random() - 0.5) * 3;
        posFumee[prochaineBouffee * 3 + 1] = 1 + Math.random();
        posFumee[prochaineBouffee * 3 + 2] = sur.z + (Math.random() - 0.5) * 3;
        ageFumee[prochaineBouffee] = 0;
      }
      for (let i = 0; i < BOUFFEES; i++) {
        if (ageFumee[i] >= 1) continue;
        ageFumee[i] = Math.min(1, ageFumee[i] + 0.011);
        posFumee[i * 3 + 1] += 0.09;
      }
      (geoFumee.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;

      renderer.render(scene, camera);
    }

    redimensionne();
    window.addEventListener('resize', redimensionne);
    renderer.setAnimationLoop(dessine);

    return () => {
      renderer.setAnimationLoop(null);
      window.removeEventListener('resize', redimensionne);
      for (const j of jetables) j.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      noeud.removeChild(renderer.domElement);
    };
  }, [familles, lignes]);

  return <div ref={hote} className="intro-ville" aria-hidden="true" />;
}
