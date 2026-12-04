import { estInstallee } from '../lib/install';
import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate, useSearchParams, Link, Navigate } from 'react-router-dom';
import { Dumbbell } from 'lucide-react';
import { isConfigured } from '../lib/firebase';
import LogoGoogle from '../components/LogoGoogle';
import { messageErreurAuth } from '../lib/erreursAuth';

export default function Login() {
  const { signIn, signInGoogle, user, resetPassword } = useAuth();
  const navigate = useNavigate();
  /* Où aller une fois connecté. L'écran d'autorisation d'un connecteur MCP
     renvoie ici quand personne n'est connecté : sans cette suite, le membre
     repartirait sur l'accueil et la demande en cours serait perdue. Une
     adresse interne seulement — une adresse complète ferait de la page de
     connexion un tremplin vers n'importe quel site. */
  const [params] = useSearchParams();
  const brute = params.get('suite') || '';
  const suite = brute.startsWith('/') && !brute.startsWith('//') ? brute : '/';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [lienEnvoye, setLienEnvoye] = useState(false);

  // La vitrine renvoie ici pour « ouvrir l'app » : sans cette garde, un
  // membre déjà connecté retomberait sur le formulaire de connexion.
  /* Une suite qui pointe vers le serveur — l'écran d'autorisation d'un
     connecteur — n'est pas une route de l'app : la suivre en navigation
     interne chercherait une page qui n'existe pas côté client. */
  function vaVers(ou: string) {
    if (ou.startsWith('/api/')) window.location.href = ou;
    else navigate(ou);
  }

  if (user && suite.startsWith('/api/')) {
    window.location.replace(suite);
    return null;
  }
  if (user) return <Navigate to={suite} replace />;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await signIn(email, password);
      vaVers(suite);
    } catch (err: unknown) {
      setError(messageErreurAuth(err));
    } finally {
      setLoading(false);
    }
  }

  async function avecGoogle() {
    setError('');
    setLoading(true);
    try {
      const aFinir = await signInGoogle();
      // Un compte Google inconnu n'a ni pseudo ni date de naissance : on le
      // renvoie finir son inscription plutôt que de le lâcher dans l'app.
      if (aFinir) navigate('/bienvenue');
      else vaVers(suite);
    } catch (err: unknown) {
      setError(messageErreurAuth(err));
      setLoading(false);
    }
  }

  /**
   * Mot de passe oublié.
   *
   * Le message de confirmation est le même que l'adresse ait un compte ou
   * non, et les erreurs de Firebase sont avalées : répondre « ce compte
   * n'existe pas » permettrait à n'importe qui de vérifier, une adresse après
   * l'autre, qui est inscrit.
   */
  async function motDePasseOublie() {
    if (!email.trim()) {
      setError('Entre ton adresse mail au-dessus, puis reclique ici.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await resetPassword(email);
    } catch (err: unknown) {
      // Seule une adresse mal écrite mérite d'être signalée : c'est une faute
      // de frappe, pas une information sur quelqu'un d'autre.
      const code = (err as { code?: string }).code;
      if (code === 'auth/invalid-email') {
        setError('Cette adresse n\'a pas l\'air valide.');
        setLoading(false);
        return;
      }
    }
    setLienEnvoye(true);
    setLoading(false);
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-header">
          <Dumbbell size={40} />
          <h1>CaliCrew</h1>
          <p>Track tes perfs, challenge tes potes</p>
        </div>
        {!isConfigured && (
          <div className="warning-banner">
            Firebase non configuré. Crée un fichier <code>.env</code> à la racine du projet avec tes clés Firebase.
          </div>
        )}
        <form onSubmit={handleSubmit}>
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            type="password"
            placeholder="Mot de passe"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={6}
          />
          {error && <p className="error">{error}</p>}
          <button type="submit" disabled={loading}>
            {loading ? '...' : 'Se connecter'}
          </button>
        </form>

        {/* La connexion Google sert aussi d'inscription : un compte Google
            inconnu est créé, et l'inscription guidée lui demande son pseudo
            et sa date de naissance avant de le laisser entrer. */}
        <div className="login-ou"><span>ou</span></div>
        <button type="button" className="login-google" onClick={avecGoogle} disabled={loading}>
          <LogoGoogle size={18} />
          Continuer avec Google
        </button>

        {lienEnvoye ? (
          <p className="login-reset-ok">
            Si un compte existe avec cette adresse, le lien vient de partir. Regarde tes
            mails, et le dossier indésirables.
          </p>
        ) : (
          <button type="button" className="login-reset" onClick={motDePasseOublie} disabled={loading}>
            Mot de passe oublié ?
          </button>
        )}
        {/* La création de compte a sa propre page : trois écrans de
            présentation, puis le pseudo, la date de naissance et l'adresse. */}
        <p className="toggle-auth">
          <Link to="/bienvenue">Pas de compte ? En créer un</Link>
        </p>
        {/* Beaucoup arrivent ici par un lien et repartent sans savoir que
            l'app s'installe. La vitrine explique et propose l'installation. */}
        {!estInstallee() && (
          <p className="login-install">
            <Link to="/decouvrir">Installer CaliCrew sur cet appareil</Link>
          </p>
        )}
      </div>
    </div>
  );
}
