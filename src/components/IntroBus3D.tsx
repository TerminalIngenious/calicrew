import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  borne, entre, entreeSortie, freinage, part, sortie,
  T_ARRET, T_DESTINATION, T_FIN, T_GIROUETTE, T_PASSAGE,
} from '../lib/introPartition';

/**
 * L'intro de saison : un bus, dans le noir.
 *
 * Un plateau vide, un sol qui renvoie la lumière, et un seul objet. Le
 * bus traverse le champ à pleine vitesse, freine, s'arrête ; la caméra
 * contourne son capot pendant que sa girouette déroule les familles de
 * cartes et se cale sur le nom de la saison.
 *
 * ── Pourquoi un plateau et pas un décor ──
 *
 * Parce que l'information est sur le bus. La girouette porte le nom de la
 * saison, les bandeaux latéraux portent les familles : tout ce qu'on doit
 * lire est écrit sur l'objet qu'on regarde, et un décor autour ne ferait
 * que disputer l'attention. C'est le parti pris des films de voiture, et
 * il tient pour la même raison.
 *
 * ── Ce qui tient le budget d'un téléphone ──
 *
 * Une quinzaine de maillages, deux textures dessinées à la volée, trois
 * lumières et aucune ombre portée — le contact au sol est une tache
 * dégradée, qui coûte un triangle là où une carte d'ombre coûte une passe
 * de rendu complète par image.
 */

const ORANGE = 0xff7a2a;

/** Le bus, en mètres. */
const LONG = 12;
const LARGE = 2.62;
/** Le châssis : la hauteur sous caisse, celle qui laisse voir les roues. */
const CHASSIS = 0.46;
const HAUT_CAISSE = 1.26;
const HAUT_VITRES = 1.12;
const HAUT_TOIT = 0.5;
const ROUE = 0.64;

/**
 * Un profil de bus aux arêtes adoucies, prêt à être extrudé.
 *
 * En `Shape` extrudée plutôt qu'en boîte : une boîte vue de trois quarts
 * sous une lumière rasante montre trois arêtes vives et ressemble à une
 * caisse. Les congés attrapent la lumière sur toute la longueur, et c'est
 * ce filet brillant qui fait lire une carrosserie.
 */
function profil(largeur: number, hauteur: number, rayon: number): THREE.Shape {
  const x = largeur / 2 - rayon;
  const y = hauteur - rayon;
  const s = new THREE.Shape();
  s.moveTo(-largeur / 2, 0);
  s.lineTo(-largeur / 2, y);
  s.quadraticCurveTo(-largeur / 2, hauteur, -x, hauteur);
  s.lineTo(x, hauteur);
  s.quadraticCurveTo(largeur / 2, hauteur, largeur / 2, y);
  s.lineTo(largeur / 2, 0);
  s.closePath();
  return s;
}

/** Une texture de texte, nette sur l'écran comme sur la girouette. */
function toileTexte(largeur: number, hauteur: number) {
  const toile = document.createElement('canvas');
  toile.width = largeur;
  toile.height = hauteur;
  const texture = new THREE.CanvasTexture(toile);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { toile, ctx: toile.getContext('2d')!, texture };
}

const POLICE = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

/** Écrit un texte en lettres capitales, ajusté à la largeur disponible. */
function ecris(
  ctx: CanvasRenderingContext2D,
  texte: string,
  l: number,
  h: number,
  couleur: string,
  marge = 0.86
) {
  ctx.clearRect(0, 0, l, h);
  ctx.fillStyle = '#07080c';
  ctx.fillRect(0, 0, l, h);
  let taille = h * 0.62;
  do {
    ctx.font = `800 ${taille}px ${POLICE}`;
    if (ctx.measureText(texte).width <= l * marge) break;
    taille -= 2;
  } while (taille > 8);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Le halo : une girouette est rétroéclairée, ses lettres bavent un peu.
  ctx.shadowColor = couleur;
  ctx.shadowBlur = h * 0.3;
  ctx.fillStyle = couleur;
  ctx.fillText(texte, l / 2, h * 0.54);
  ctx.shadowBlur = 0;
}

/** Le dégradé circulaire de la flaque de lumière et du contact au sol. */
function toileHalo(force: number, couleur: string): THREE.Texture {
  const t = document.createElement('canvas');
  t.width = 256;
  t.height = 256;
  const c = t.getContext('2d')!;
  const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, couleur.replace('ALPHA', String(force)));
  g.addColorStop(0.45, couleur.replace('ALPHA', String(force * 0.35)));
  g.addColorStop(1, couleur.replace('ALPHA', '0'));
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(t);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export default function IntroBus3D({
  familles,
  titre,
}: {
  familles: string[];
  titre: string;
}) {
  const hote = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const noeud = hote.current;
    if (!noeud) return;

    const doux = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const debut = Date.now();
    const jetables: { dispose: () => void }[] = [];
    const garde = <T extends { dispose: () => void }>(x: T): T => { jetables.push(x); return x; };

    /*
     * Un PC sans WebGL ne doit pas emporter l'app avec lui.
     *
     * `new WebGLRenderer()` lève quand le navigateur refuse le contexte —
     * accélération matérielle désactivée, pilote sur liste noire, bureau
     * distant. L'erreur partait d'un effet, qu'aucune limite d'erreur ne
     * couvrait au-dessus de l'intro : React vidait la racine, et l'app
     * restait sur un écran noir définitif. Sans la scène, les minuteries de
     * l'intro la terminent toutes seules et on arrive au tableau de bord.
     */
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch (err) {
      console.error('Intro de saison sans 3D :', err);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(noeud.clientWidth, noeud.clientHeight);
    renderer.setClearColor(0x05060a, 1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    noeud.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);

    // ── Lumières ──
    scene.add(new THREE.AmbientLight(0x49537a, 1.5));
    /* Une clé chaude devant, un contre-jour froid derrière. Le contre-jour
       fait tout le travail : c'est lui qui détache le toit du fond noir,
       et sans lui le bus se confond avec le vide. */
    const cle = new THREE.DirectionalLight(0xffd9b0, 2.1);
    cle.position.set(14, 11, 12);
    scene.add(cle);
    const contre = new THREE.DirectionalLight(0x9fb6ff, 2.2);
    contre.position.set(-16, 7, -12);
    scene.add(contre);
    /* Un appoint bas, côté caméra. Sans lui le flanc du bus est noir sur
       noir : la clé passe au-dessus et le contre-jour ne touche que le
       toit. */
    const appoint = new THREE.DirectionalLight(0xbcd0ff, 0.7);
    appoint.position.set(10, 2, 14);
    scene.add(appoint);

    // ── Sol ──
    const sol = new THREE.Mesh(
      garde(new THREE.PlaneGeometry(400, 400)),
      garde(new THREE.MeshStandardMaterial({
        color: 0x080a10, roughness: 0.55, metalness: 0.35,
      }))
    );
    sol.rotation.x = -Math.PI / 2;
    scene.add(sol);

    // La flaque de lumière, posée au sol : elle situe le bus dans l'espace
    // sans qu'on ait à éclairer un décor qui n'existe pas.
    const flaque = new THREE.Mesh(
      garde(new THREE.PlaneGeometry(34, 26)),
      garde(new THREE.MeshBasicMaterial({
        /* Discrète. Au premier essai elle était trois fois plus forte et
           plus large que le bus : le sol virait au blanc et c'est elle
           qu'on regardait. Elle est là pour poser le bus quelque part,
           pas pour éclairer. */
        map: garde(toileHalo(0.055, 'rgba(150, 170, 230, ALPHA)')),
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      }))
    );
    flaque.rotation.x = -Math.PI / 2;
    flaque.position.y = 0.01;
    scene.add(flaque);

    // ── Le bus ──
    /*
     * Monté comme un vrai autocar, par étages : un châssis qui laisse voir
     * les roues, une caisse basse, une bande vitrée coupée de montants, un
     * toit. La première version posait la caisse à même le sol et cachait
     * les roues — ça faisait une boîte, pas un bus.
     */
    const bus = new THREE.Group();
    const corps = new THREE.Group();
    corps.position.y = CHASSIS;
    bus.add(corps);

    const matCaisse = garde(new THREE.MeshStandardMaterial({
      color: 0x1b1d26, roughness: 0.34, metalness: 0.6,
    }));
    const matSombre = garde(new THREE.MeshStandardMaterial({
      color: 0x0a0b11, roughness: 0.6, metalness: 0.3,
    }));
    const matVitre = garde(new THREE.MeshStandardMaterial({
      color: 0x05060b, roughness: 0.06, metalness: 0.95,
    }));

    const extrusion = {
      depth: LONG, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07,
      bevelSegments: 3, curveSegments: 10,
    };

    const caisse = new THREE.Mesh(
      garde(new THREE.ExtrudeGeometry(profil(LARGE, HAUT_CAISSE, 0.3), extrusion)),
      matCaisse
    );
    caisse.position.z = -LONG / 2;
    corps.add(caisse);

    // Le bas de caisse, en retrait et plus sombre : c'est lui qui donne
    // l'épaisseur du châssis et l'ombre au-dessus des roues.
    /* Nettement plus étroit que la caisse : au premier montage il était
       plus large que la voie et cachait les quatre roues d'un coup. */
    const basDeCaisse = new THREE.Mesh(
      garde(new THREE.BoxGeometry(LARGE - 0.78, CHASSIS + 0.1, LONG - 0.6)),
      matSombre
    );
    basDeCaisse.position.y = -CHASSIS / 2;
    corps.add(basDeCaisse);

    // La bande vitrée, un rien plus large que la caisse : ce léger débord
    // donne l'ombre horizontale sous les vitres.
    const vitres = new THREE.Mesh(
      garde(new THREE.BoxGeometry(LARGE + 0.04, HAUT_VITRES, LONG - 0.6)),
      matVitre
    );
    vitres.position.y = HAUT_CAISSE + HAUT_VITRES / 2;
    corps.add(vitres);

    // Les montants entre les vitres. Sans eux la bande vitrée est une
    // rainure noire, et aucun autocar n'a une vitre de douze mètres.
    const geoMontant = garde(new THREE.BoxGeometry(LARGE + 0.08, HAUT_VITRES, 0.1));
    for (let i = 0; i < 6; i++) {
      const montant = new THREE.Mesh(geoMontant, matCaisse);
      montant.position.set(0, HAUT_CAISSE + HAUT_VITRES / 2, -LONG / 2 + 1.1 + i * 1.85);
      corps.add(montant);
    }

    const toit = new THREE.Mesh(
      garde(new THREE.ExtrudeGeometry(profil(LARGE, HAUT_TOIT, 0.46), { ...extrusion, depth: LONG - 0.3 })),
      matCaisse
    );
    toit.position.set(0, HAUT_CAISSE + HAUT_VITRES, -(LONG - 0.3) / 2);
    corps.add(toit);

    // Le filet orange, à hauteur de ceinture.
    const filet = new THREE.Mesh(
      garde(new THREE.BoxGeometry(LARGE + 0.05, 0.085, LONG - 1)),
      garde(new THREE.MeshStandardMaterial({
        color: ORANGE, emissive: ORANGE, emissiveIntensity: 0.55, roughness: 0.4,
      }))
    );
    filet.position.y = HAUT_CAISSE - 0.14;
    corps.add(filet);

    // Le pare-brise : incliné, et il descend plus bas que les vitres
    // latérales, comme sur un autocar.
    const pareBrise = new THREE.Mesh(
      garde(new THREE.BoxGeometry(LARGE - 0.24, HAUT_VITRES + 0.5, 0.12)),
      matVitre
    );
    pareBrise.position.set(0, HAUT_CAISSE + HAUT_VITRES / 2 - 0.2, LONG / 2 - 0.02);
    pareBrise.rotation.x = 0.1;
    corps.add(pareBrise);

    // La lunette arrière.
    const lunette = new THREE.Mesh(
      garde(new THREE.BoxGeometry(LARGE - 0.3, HAUT_VITRES, 0.12)),
      matVitre
    );
    lunette.position.set(0, HAUT_CAISSE + HAUT_VITRES / 2, -LONG / 2 + 0.02);
    corps.add(lunette);

    // La porte avant, en retrait : deux vantaux séparés d'un jour.
    for (const dz of [-0.33, 0.33]) {
      const vantail = new THREE.Mesh(
        garde(new THREE.BoxGeometry(0.06, HAUT_CAISSE - 0.18, 0.6)),
        matVitre
      );
      vantail.position.set(LARGE / 2 - 0.02, (HAUT_CAISSE - 0.18) / 2, LONG / 2 - 2.2 + dz);
      corps.add(vantail);
    }

    // ── La girouette, à l'avant ──
    const girouette = toileTexte(1024, 200);
    const panneau = new THREE.Mesh(
      garde(new THREE.PlaneGeometry(2.0, 0.42)),
      garde(new THREE.MeshBasicMaterial({ map: garde(girouette.texture), toneMapped: false }))
    );
    panneau.position.set(0, HAUT_CAISSE + HAUT_VITRES + 0.26, LONG / 2 - 0.08);
    corps.add(panneau);

    // ── Les bandeaux latéraux : les familles défilent dessus ──
    const bandeau = toileTexte(2048, 128);
    bandeau.texture.wrapS = THREE.RepeatWrapping;
    (() => {
      const { ctx, toile } = bandeau;
      ctx.fillStyle = '#07080c';
      ctx.fillRect(0, 0, toile.width, toile.height);
      ctx.font = `800 62px ${POLICE}`;
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffb774';
      ctx.shadowColor = '#ff8a3a';
      ctx.shadowBlur = 26;
      // Les noms à la suite, séparés par un point médian : le bandeau
      // boucle, il ne doit donc avoir ni début ni fin visibles.
      let x = 0;
      const suite = familles.length > 0 ? familles : ['CALICREW'];
      for (let tour = 0; x < toile.width; tour++) {
        const texte = `${suite[tour % suite.length].toUpperCase()}   ·   `;
        ctx.fillText(texte, x, toile.height * 0.54);
        x += ctx.measureText(texte).width;
      }
      bandeau.texture.needsUpdate = true;
    })();

    const matBandeau = garde(new THREE.MeshBasicMaterial({
      map: garde(bandeau.texture), toneMapped: false,
    }));
    for (const cote of [-1, 1]) {
      const strip = new THREE.Mesh(garde(new THREE.PlaneGeometry(6.4, 0.42)), matBandeau);
      strip.position.set(cote * (LARGE / 2 + 0.03), HAUT_CAISSE + HAUT_VITRES * 0.5, -1.6);
      strip.rotation.y = cote * Math.PI / 2;
      corps.add(strip);
    }

    // ── Roues ──
    /* Elles dépassent sous la caisse et portent une jante claire : des
     * roues noires enfoncées dans un bas de caisse noir ne se voient pas,
     * et c'est la première chose qui manquait au bus. */
    const geoPneu = garde(new THREE.CylinderGeometry(ROUE, ROUE, 0.4, 26));
    const matPneu = garde(new THREE.MeshStandardMaterial({ color: 0x23252d, roughness: 0.95 }));
    const geoJante = garde(new THREE.CylinderGeometry(ROUE * 0.6, ROUE * 0.6, 0.44, 20));
    /* Une jante mate et claire, pas un chrome. Sans ciel à refléter, un
       métal poli ne renvoie rien et redevient un disque noir — c'est la
       lumière ambiante qui doit la faire exister. */
    const matJante = garde(new THREE.MeshStandardMaterial({
      color: 0xb6bdcc, roughness: 0.5, metalness: 0.15,
    }));
    const geoArche = garde(new THREE.TorusGeometry(ROUE + 0.06, 0.07, 8, 20, Math.PI));
    const roues: THREE.Object3D[] = [];
    for (const z of [LONG / 2 - 2.1, -LONG / 2 + 2.6]) {
      for (const x of [-1, 1]) {
        const roue = new THREE.Group();
        roue.position.set(x * (LARGE / 2 - 0.07), ROUE, z);
        const pneu = new THREE.Mesh(geoPneu, matPneu);
        pneu.rotation.z = Math.PI / 2;
        roue.add(pneu);
        const jante = new THREE.Mesh(geoJante, matJante);
        jante.rotation.z = Math.PI / 2;
        jante.position.x = x * 0.03;
        roue.add(jante);
        bus.add(roue);
        roues.push(roue);

        // Le passage de roue, qui referme la découpe dans la carrosserie.
        const arche = new THREE.Mesh(geoArche, matCaisse);
        arche.position.set(x * (LARGE / 2 - 0.02), ROUE, z);
        arche.rotation.y = Math.PI / 2;
        bus.add(arche);
      }
    }

    // ── Pare-chocs, phares, feux arrière ──
    const matPhare = garde(new THREE.MeshBasicMaterial({ color: 0xfff1d6, toneMapped: false }));
    const geoPhare = garde(new THREE.CapsuleGeometry(0.11, 0.42, 4, 10));
    const matFaisceau = garde(new THREE.MeshBasicMaterial({
      map: garde(toileHalo(0.5, 'rgba(255, 214, 160, ALPHA)')),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    const pareChocs = new THREE.Mesh(
      garde(new THREE.BoxGeometry(LARGE - 0.06, 0.34, 0.3)),
      matSombre
    );
    pareChocs.position.set(0, CHASSIS + 0.1, LONG / 2 + 0.05);
    bus.add(pareChocs);

    for (const x of [-0.82, 0.82]) {
      const phare = new THREE.Mesh(geoPhare, matPhare);
      phare.rotation.z = Math.PI / 2;
      phare.position.set(x, CHASSIS + 0.52, LONG / 2 + 0.1);
      bus.add(phare);
      const halo = new THREE.Mesh(garde(new THREE.PlaneGeometry(2.6, 2.6)), matFaisceau);
      halo.position.set(x, CHASSIS + 0.52, LONG / 2 + 0.14);
      bus.add(halo);
    }

    /* Les feux arrière, rouges. Ils ne servent qu'une seconde — le temps
     * que le bus traverse le champ — mais sans eux l'arrière est une face
     * noire, et c'est la seule chose qu'on voit pendant le freinage. */
    const matFeu = garde(new THREE.MeshBasicMaterial({ color: 0xff2a18, toneMapped: false }));
    const matHaloFeu = garde(new THREE.MeshBasicMaterial({
      map: garde(toileHalo(0.45, 'rgba(255, 60, 30, ALPHA)')),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    const feux: THREE.Mesh[] = [];
    for (const x of [-0.86, 0.86]) {
      const feu = new THREE.Mesh(garde(new THREE.BoxGeometry(0.2, 0.5, 0.08)), matFeu);
      feu.position.set(x, CHASSIS + 0.7, -LONG / 2 - 0.04);
      bus.add(feu);
      feux.push(feu);
      const halo = new THREE.Mesh(garde(new THREE.PlaneGeometry(1.7, 1.7)), matHaloFeu);
      halo.position.set(x, CHASSIS + 0.7, -LONG / 2 - 0.08);
      halo.rotation.y = Math.PI;
      bus.add(halo);
    }

    // Le contact au sol : une tache, et non une ombre portée. Une carte
    // d'ombre coûterait une passe de rendu complète par image pour un
    // résultat qu'on ne verrait pas sur un sol déjà noir.
    const contact = new THREE.Mesh(
      garde(new THREE.PlaneGeometry(LONG + 3, LARGE + 2.4)),
      garde(new THREE.MeshBasicMaterial({
        map: garde(toileHalo(0.6, 'rgba(0, 0, 0, ALPHA)')),
        transparent: true, depthWrite: false,
      }))
    );
    contact.rotation.x = -Math.PI / 2;
    contact.position.y = 0.02;
    contact.rotation.z = Math.PI / 2;
    bus.add(contact);

    // Le bus roule vers +X : on le fait pivoter plutôt que de tout
    // redessiner dans l'autre sens.
    bus.rotation.y = Math.PI / 2;
    scene.add(bus);

    // ── La caméra, en trois mouvements ──
    /* Trois positions, et une dérive lente par-dessus. Rien n'est jamais
       immobile : une caméra parfaitement fixe sur la dernière image fait
       tomber l'animation à plat au moment où elle doit tenir. */
    const vues = [
      { t: 0, pos: [3.4, 1.5, 9.4], vise: [-16, 2.0, 0] },
      { t: T_PASSAGE, pos: [8.5, 1.8, 10.6], vise: [-2.5, 2.1, 0] },
      { t: T_ARRET, pos: [15.2, 2.6, 9.2], vise: [3.6, 2.2, 0] },
      { t: T_DESTINATION, pos: [12.8, 2.85, 6.6], vise: [2.8, 2.4, 0] },
    ];

    const position = new THREE.Vector3();
    const vise = new THREE.Vector3();

    function placeCamera(t: number) {
      let i = 0;
      while (i < vues.length - 2 && vues[i + 1].t < t) i++;
      const d = vues[i];
      const f = vues[i + 1];
      const p = entreeSortie(part(t, d.t, f.t));
      position.set(
        entre(d.pos[0], f.pos[0], p), entre(d.pos[1], f.pos[1], p), entre(d.pos[2], f.pos[2], p)
      );
      vise.set(
        entre(d.vise[0], f.vise[0], p), entre(d.vise[1], f.vise[1], p), entre(d.vise[2], f.vise[2], p)
      );
      // La dérive : un lent travelling qui ne s'arrête jamais.
      const derive = t * 0.055;
      position.x += Math.sin(derive) * 0.5;
      position.y += Math.sin(derive * 1.7) * 0.12;
      camera.position.copy(position);
      camera.lookAt(vise);
    }

    // ── La girouette : elle déroule, puis se cale ──
    let dernierCran = -1;
    function majGirouette(t: number) {
      const { ctx, toile, texture } = girouette;
      if (t >= T_DESTINATION) {
        if (dernierCran === -2) return;
        dernierCran = -2;
        ecris(ctx, titre.toUpperCase(), toile.width, toile.height, '#ffd9a8');
        texture.needsUpdate = true;
        return;
      }
      if (t < T_GIROUETTE) {
        if (dernierCran === -3) return;
        dernierCran = -3;
        ecris(ctx, 'CALICREW', toile.width, toile.height, '#ffb774');
        texture.needsUpdate = true;
        return;
      }
      /* Les familles défilent de plus en plus lentement, comme une
         girouette mécanique qui cherche son cran. Au rythme constant, on
         ne voyait qu'un clignotement. */
      const p = part(t, T_GIROUETTE, T_DESTINATION);
      const avance = sortie(p) * (familles.length * 2 + 2);
      const cran = Math.floor(avance);
      if (cran === dernierCran || familles.length === 0) return;
      dernierCran = cran;
      ecris(ctx, familles[cran % familles.length].toUpperCase(), toile.width, toile.height, '#ffb774');
      texture.needsUpdate = true;
    }

    function redimensionne() {
      const l = noeud!.clientWidth;
      const h = noeud!.clientHeight;
      renderer.setSize(l, h);
      camera.aspect = l / Math.max(h, 1);
      camera.updateProjectionMatrix();
      // En portrait, le bus ne tient pas dans le champ : on élargit.
      camera.fov = camera.aspect < 0.8 ? 58 : 42;
      camera.updateProjectionMatrix();
    }

    function dessine() {
      const t = doux ? T_FIN - 0.5 : (Date.now() - debut) / 1000;

      // L'arrivée : plein régime, puis un freinage long.
      const x = entre(-52, 0, freinage(part(t, 0, T_ARRET)));
      bus.position.x = x;
      // Le tangage du freinage : le nez plonge, puis se relève.
      const freine = part(t, T_PASSAGE, T_ARRET);
      bus.rotation.z = -Math.sin(freine * Math.PI) * 0.016;

      // Les roues tournent à la vitesse du sol, et s'arrêtent avec lui.
      const vitesse = (x - (bus.userData.xAvant ?? x)) / 0.56;
      bus.userData.xAvant = x;
      for (const roue of roues) roue.rotation.x -= vitesse;

      /* Les feux rouges forcent pendant le freinage : c'est le seul
         moment où l'arrière du bus est face à la caméra, et un feu qui
         ne réagit pas au freinage est un feu décoratif. */
      const freinage2 = Math.sin(borne(freine) * Math.PI);
      for (const feu of feux) {
        (feu.material as THREE.MeshBasicMaterial).color.setRGB(
          1, 0.16 - freinage2 * 0.05, 0.09 - freinage2 * 0.03
        );
        feu.scale.y = 1 + freinage2 * 0.12;
      }

      // Le bandeau défile tant que le bus roule.
      bandeau.texture.offset.x = (bandeau.texture.offset.x - 0.0016 - Math.abs(vitesse) * 0.004) % 1;

      majGirouette(t);

      // La destination s'allume d'un coup quand elle se cale.
      const eclat = borne((t - T_DESTINATION) / 0.35);
      (panneau.material as THREE.MeshBasicMaterial).color.setScalar(1 + eclat * 0.9);
      cle.intensity = 2.1 + eclat * 0.5;
      flaque.scale.setScalar(entre(1, 1.1, eclat));

      placeCamera(t);
      renderer.render(scene, camera);
      image = requestAnimationFrame(dessine);
    }

    let image = 0;
    redimensionne();
    window.addEventListener('resize', redimensionne);
    image = requestAnimationFrame(dessine);

    return () => {
      cancelAnimationFrame(image);
      window.removeEventListener('resize', redimensionne);
      for (const j of jetables) j.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      noeud.removeChild(renderer.domElement);
    };
  }, [familles, titre]);

  return <div ref={hote} className="intro-ville" aria-hidden="true" />;
}
