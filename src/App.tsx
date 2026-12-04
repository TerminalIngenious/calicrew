import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { SessionsProvider } from './contexts/SessionsContext';
import { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import { getCurrentSeason } from './lib/passes';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';

/**
 * Les pages au-delà de l'accueil sont chargées à la demande.
 *
 * Tout partait dans un seul fichier de 1,3 Mo qu'il fallait télécharger avant
 * d'afficher quoi que ce soit — dont les graphiques de Progress, à eux seuls
 * un tiers du poids, pour un écran que la plupart des lancements n'ouvrent
 * jamais. Login et Dashboard restent dans le paquet principal : ce sont les
 * deux écrans par lesquels on arrive.
 */
const NewSession = lazy(() => import('./pages/NewSession'));
const LiveSession = lazy(() => import('./pages/LiveSession'));
const Progress = lazy(() => import('./pages/Progress'));
const Group = lazy(() => import('./pages/Group'));
const BattlePass = lazy(() => import('./pages/BattlePass'));
const Collection = lazy(() => import('./pages/Collection'));
const SeasonCards = lazy(() => import('./pages/SeasonCards'));
const Profile = lazy(() => import('./pages/Profile'));
const Programs = lazy(() => import('./pages/Programs'));
const Decouvrir = lazy(() => import('./pages/Decouvrir'));
const Bienvenue = lazy(() => import('./pages/Bienvenue'));
const Autoriser = lazy(() => import('./pages/Autoriser'));
const Badges = lazy(() => import('./pages/Badges'));
const Niveaux = lazy(() => import('./pages/Niveaux'));
const FaceId = lazy(() => import('./pages/FaceId'));
const Avent = lazy(() => import('./pages/Avent'));
const AventCartes = lazy(() => import('./pages/AventCartes'));
const FaceIdCartes = lazy(() => import('./pages/FaceIdCartes'));
import type { ReactNode } from 'react';
import Loader from './components/Loader';
import { ADMIN_UIDS } from './lib/admin';
import NoelDecor from './components/NoelDecor';
import Reveillon from './components/Reveillon';
import HalloweenDecor from './components/HalloweenDecor';
import PinkDecor from './components/PinkDecor';
import MaintenanceScreen from './components/MaintenanceScreen';
import BadgeDeblocage from './components/BadgeDeblocage';
import PorteIntergalactique from './components/PorteIntergalactique';
import IntroSaison from './components/IntroSaison';
import ArriveeTest from './pages/ArriveeTest';
import IntroTest from './pages/IntroTest';
import TestNotif from './pages/TestNotif';
import LimiteChargement from './components/LimiteChargement';
import { getSeasonalTheme } from './lib/seasonalTheme';
import { estInstallee } from './lib/install';
import { getPushPrefs, syncSubscription } from './lib/push';

/*
 * Ferme l'app au public, sauf pour les comptes admin (cf. ProtectedRoute).
 *
 * Mise à `true` le temps d'installer les niveaux de profil, remise à `false`
 * une fois les huit points de NIVEAUX.md livrés. À savoir si on la remonte :
 * les crons serveur ne sont pas concernés et continuent de notifier.
 */
const MAINTENANCE = false;
/**
 * La racine du site.
 *
 * Un visiteur arrive sur la présentation, un membre sur son tableau de bord.
 * Deux exceptions : tant que la connexion n'est pas tranchée on n'affiche ni
 * l'un ni l'autre — faire clignoter la vitrine devant un membre connecté
 * serait pire que d'attendre —, et dans l'app déjà installée on va droit à la
 * connexion, puisque la vitrine n'aurait plus rien à y proposer.
 */
function Racine() {
  const { user, loading } = useAuth();
  if (loading) return <div className="page loading"><Loader /></div>;
  if (user || estInstallee()) return <ProtectedRoute><Dashboard /></ProtectedRoute>;
  return <Decouvrir />;
}

/**
 * Route réservée au créateur.
 *
 * Le garde-fou est d'affichage : il n'y a rien de sensible derrière, juste
 * une animation qu'on ne veut pas laisser traîner pour tout le monde.
 */
function RouteCreateur({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="page loading"><Loader /></div>;
  if (!user) return <Navigate to="/login" />;
  if (!ADMIN_UIDS.includes(user.uid)) return <Navigate to="/" />;
  return <>{children}</>;
}

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="page loading"><Loader /></div>;
  if (!user) return <Navigate to="/login" />;
  if (MAINTENANCE && !ADMIN_UIDS.includes(user.uid)) return <MaintenanceScreen />;
  return <>{children}</>;
}

/**
 * Une adresse que cette version de l'app ne connaît pas.
 *
 * Sans cette route, React Router ne rendait rien du tout : page noire, décor
 * saisonnier compris, et aucun moyen de deviner ce qui se passait. C'est ce
 * qu'on voyait en ouvrant une page ajoutée par un déploiement récent depuis
 * un appareil qui servait encore l'ancienne version depuis son cache — la
 * route existe, mais pas dans le fichier chargé.
 *
 * On demande donc au service worker d'aller chercher la nouvelle version,
 * puis on recharge. Une seule fois par adresse : si la page reste inconnue
 * après ça, c'est qu'elle n'existe vraiment pas, et on le dit.
 */
const CLE_INCONNUE = 'calicrew-route-inconnue';

function Introuvable() {
  const { pathname } = useLocation();
  /* Lu au montage, et non dans l'effet : savoir si on a déjà rechargé pour
     cette adresse décide de ce qu'on affiche, pas de ce qu'on déclenche. */
  const [abandonne] = useState(() => {
    try {
      return sessionStorage.getItem(CLE_INCONNUE) === pathname;
    } catch {
      // Navigation privée : on tentera le rechargement sans mémoire.
      return false;
    }
  });

  useEffect(() => {
    if (abandonne) return;
    try {
      sessionStorage.setItem(CLE_INCONNUE, pathname);
    } catch {
      // Sans trace du dernier essai, mieux vaut un rechargement qu'aucun.
    }
    const recharge = () => window.location.reload();
    if (!('serviceWorker' in navigator)) {
      recharge();
      return;
    }
    navigator.serviceWorker.getRegistration()
      .then((reg) => reg?.update())
      .catch(() => { /* Hors ligne : on recharge quand même, au cas où. */ })
      .finally(recharge);
  }, [abandonne, pathname]);

  if (!abandonne) return <div className="page loading"><Loader /></div>;

  return (
    <div className="page chargement-echec">
      <h2>Page introuvable</h2>
      <p>Cette adresse n'existe pas, ou plus.</p>
      <button className="primary-btn" onClick={() => { window.location.href = '/'; }}>
        Retour à l'accueil
      </button>
    </div>
  );
}

function AppContent() {
  const { user, loading } = useAuth();
  const [showSplash, setShowSplash] = useState(false);
  /* La saison est relue à chaque rendu, et `getCurrentSeason` rend toujours
     le même objet pour une saison donnée : l'effet ci-dessous ne rejoue
     donc qu'au passage d'une saison à l'autre. */
  const currentSeason = getCurrentSeason();

  /*
   * L'intro part dès que la saison change, sans état figé.
   *
   * Le « déjà vue » était lu une seule fois, à la création du composant.
   * Une app laissée ouverte avant 23 h gardait donc « vue » pour toute la
   * session — la PWA, sur iOS, se réveille sans recharger la page, et
   * l'intro de la saison 2 ne serait jamais partie sans un vrai
   * rechargement. La clé porte l'id de la saison, c'est elle qui décide.
   */
  useEffect(() => {
    if (loading || !user || !currentSeason) return;
    if (localStorage.getItem('calicrew-splash-seen') === currentSeason.id) return;
    setShowSplash(true);
  }, [loading, user, currentSeason]);

  /*
   * Réparer l'abonnement aux notifications au lancement.
   *
   * iOS révoque les abonnements push tout seul — mise à jour de la PWA,
   * réinstallation, ou quelques semaines sans ouvrir l'app. La réparation
   * existait déjà mais n'était tentée que depuis l'écran des réglages de
   * notifications, où personne ne retourne une fois ses rappels activés :
   * un abonnement mort le restait indéfiniment, et la personne ne recevait
   * plus rien sans jamais l'apprendre.
   *
   * Une lecture de document par lancement, et rien d'autre si tout va bien.
   * La ref évite de recommencer à chaque rendu de l'arbre.
   */
  const abonnementVerifie = useRef<string | null>(null);
  useEffect(() => {
    const uid = user?.uid;
    if (loading || !uid || abonnementVerifie.current === uid) return;
    abonnementVerifie.current = uid;
    getPushPrefs(uid)
      .then((prefs) => syncSubscription(uid, prefs))
      .catch((err) => console.error('Abonnement push non vérifié :', err));
  }, [loading, user]);

  const handleSplashDone = useCallback(() => {
    setShowSplash(false);
    if (currentSeason) localStorage.setItem('calicrew-splash-seen', currentSeason.id);
  }, [currentSeason]);

  const season = getSeasonalTheme();

  /*
   * Les écrans qui passent par-dessus tout se taisent sur la page
   * d'autorisation.
   *
   * Elle n'appartient pas à l'app : on y arrive depuis une autre, pour
   * répondre à une question et repartir. Une intro de saison ou une file de
   * badges à taper un par un y cachait la carte de consentement, et de
   * l'extérieur ça ressemblait à une page noire et cassée. Les badges ne
   * sont pas perdus pour autant — ils attendent la prochaine ouverture de
   * l'app, puisque c'est exactement ce qu'ils font déjà.
   */
  const { pathname } = useLocation();
  const enPasse = pathname.startsWith('/autoriser');

  useEffect(() => {
    const root = document.documentElement;
    if (season) root.dataset.season = season;
    else delete root.dataset.season;
  }, [season]);

  return (
    <>
      {showSplash && currentSeason && !enPasse && (
        <IntroSaison season={currentSeason} onDone={handleSplashDone} />
      )}
      {/* Au-dessus des routes : un badge peut tomber sur n'importe quelle
          page, et l'annoncer à la prochaine visite de l'accueil reviendrait
          à ne pas l'annoncer. */}
      {user && !enPasse && <BadgeDeblocage />}
      {/* L'arrivée de la carte passe par-dessus tout, mais jamais pendant la
          maintenance : elle annonce la réouverture, elle ne la précède pas. */}
      {user && !MAINTENANCE && !enPasse && <PorteIntergalactique />}
      {season === 'halloween' && <HalloweenDecor />}
      {season === 'noel' && <NoelDecor />}
      {/* Son horloge est à lui : il commence le 31 à 23h50 et finit le
          1er janvier, quand le thème de décembre est déjà éteint. */}
      {user && !enPasse && <Reveillon />}
      {season === 'pink' && <PinkDecor />}
      <LimiteChargement>
        <Suspense fallback={<div className="page loading"><Loader /></div>}>
          <Routes>
            <Route path="/login" element={<Login />} />
            {/* L'inscription guidée. Séparée de /login : on ne crée pas un
                compte dans le même écran qu'on se reconnecte, et celle-ci
                commence par trois écrans de présentation. */}
            <Route path="/bienvenue" element={<Bienvenue />} />
            {/* L'écran d'autorisation d'un connecteur MCP. Hors
                ProtectedRoute : il gère lui-même le détour par la connexion,
                pour revenir sur la demande en cours plutôt que sur l'accueil. */}
            <Route path="/autoriser" element={<Autoriser />} />
            {/* La vitrine est publique, et surtout servie par le même domaine que
                l'app : c'est ce qui permet à son bouton d'installer réellement
                CaliCrew. Depuis un autre domaine, le navigateur refuserait. */}
            <Route path="/decouvrir" element={<Decouvrir />} />
            <Route path="/telecharger" element={<Decouvrir />} />
            <Route path="/" element={<Racine />} />
            <Route path="/session/new" element={<ProtectedRoute><NewSession /></ProtectedRoute>} />
            <Route path="/session/:id" element={<ProtectedRoute><LiveSession /></ProtectedRoute>} />
            <Route path="/progress" element={<ProtectedRoute><Progress /></ProtectedRoute>} />
            <Route path="/group" element={<ProtectedRoute><Group /></ProtectedRoute>} />
            <Route path="/battlepass" element={<ProtectedRoute><BattlePass /></ProtectedRoute>} />
            {/* « Mes cartes » : saisons et events au même endroit. L'ancienne
                adresse reste, elle est dans les liens déjà envoyés. */}
            <Route path="/cartes" element={<ProtectedRoute><Collection /></ProtectedRoute>} />
            <Route path="/collection" element={<ProtectedRoute><Collection /></ProtectedRoute>} />
            <Route path="/season/:setId" element={<ProtectedRoute><SeasonCards /></ProtectedRoute>} />
            <Route path="/season/:setId/:uid" element={<ProtectedRoute><SeasonCards /></ProtectedRoute>} />
            <Route path="/arrivee" element={<RouteCreateur><ArriveeTest /></RouteCreateur>} />
            <Route path="/intro" element={<RouteCreateur><IntroTest /></RouteCreateur>} />
            <Route path="/test-notif" element={<RouteCreateur><TestNotif /></RouteCreateur>} />
            <Route path="/avent" element={<ProtectedRoute><Avent /></ProtectedRoute>} />
            <Route path="/avent/cartes" element={<ProtectedRoute><AventCartes /></ProtectedRoute>} />
            <Route path="/avent/cartes/:uid" element={<ProtectedRoute><AventCartes /></ProtectedRoute>} />
            <Route path="/faceid" element={<ProtectedRoute><FaceId /></ProtectedRoute>} />
            <Route path="/faceid/cartes" element={<ProtectedRoute><FaceIdCartes /></ProtectedRoute>} />
            <Route path="/faceid/cartes/:uid" element={<ProtectedRoute><FaceIdCartes /></ProtectedRoute>} />
            <Route path="/niveaux" element={<ProtectedRoute><Niveaux /></ProtectedRoute>} />
            <Route path="/badges" element={<ProtectedRoute><Badges /></ProtectedRoute>} />
            <Route path="/badges/:uid" element={<ProtectedRoute><Badges /></ProtectedRoute>} />
            <Route path="/programs" element={<ProtectedRoute><Programs /></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
            <Route path="/profile/:uid" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
            <Route path="*" element={<Introuvable />} />
          </Routes>
        </Suspense>
      </LimiteChargement>
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SessionsProvider>
          <AppContent />
        </SessionsProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
