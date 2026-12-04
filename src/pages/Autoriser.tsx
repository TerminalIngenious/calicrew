import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { auth } from '../lib/firebase';
import Loader from '../components/Loader';
import { ShieldCheck, FileText, BarChart3, ListChecks } from 'lucide-react';

/**
 * L'écran d'autorisation d'un connecteur MCP.
 *
 * C'est le seul endroit du flux où quelqu'un prouve qui il est, et c'est
 * voulu : le mot de passe ne sort jamais de CaliCrew. Le client n'apprend
 * rien du membre, il repart avec un jeton qui ne vaut que pour lui.
 *
 * La page dit ce qui sera accessible en toutes lettres. « Autoriser l'accès
 * à votre compte » ne veut rien dire ; « il pourra lire tes séances et
 * écrire des programmes » se décide.
 */

const DROITS = [
  { icone: ListChecks, texte: 'Lire tes séances, tes exercices et tes charges' },
  { icone: BarChart3, texte: 'Lire tes totaux, ton niveau, tes records et le classement du mois' },
  { icone: FileText, texte: 'Créer des programmes dans ton compte' },
];

export default function Autoriser() {
  const [params] = useSearchParams();
  const demande = params.get('demande') || '';
  const { user, displayName, loading } = useAuth();
  const navigate = useNavigate();
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    // Pas connecté : on passe par la connexion et on revient ici, sinon le
    // serveur n'a personne à qui attribuer le jeton.
    if (!loading && !user) navigate(`/login?suite=${encodeURIComponent(`/autoriser?demande=${demande}`)}`, { replace: true });
  }, [loading, user, demande, navigate]);

  async function repond(refus: boolean) {
    if (!auth.currentUser) return;
    setErreur('');
    setEnvoi(true);
    try {
      const jeton = await auth.currentUser.getIdToken();
      const r = await fetch('/api/oauth/approve', {
        method: 'POST',
        headers: { Authorization: `Bearer ${jeton}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ demande, refus: refus || undefined }),
      });
      const corps = await r.json();
      if (!r.ok || !corps.redirect) {
        setErreur(corps.erreur || 'Demande introuvable ou expirée. Relance la connexion depuis Claude.');
        setEnvoi(false);
        return;
      }
      // `replace` et non `assign` : revenir en arrière rejouerait une
      // demande déjà consommée, pour n'afficher qu'une erreur.
      window.location.replace(corps.redirect);
    } catch {
      setErreur('Connexion impossible. Réessaie.');
      setEnvoi(false);
    }
  }

  if (loading || !user) return <div className="page loading"><Loader /></div>;

  if (!demande) {
    return (
      <div className="autz">
        <div className="autz-carte">
          <h1 className="autz-titre">Rien à autoriser</h1>
          <p className="autz-texte">
            Cette page s'ouvre toute seule quand tu connectes CaliCrew depuis une app d'IA.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="autz">
      <div className="autz-carte">
        <div className="autz-icone"><ShieldCheck size={30} /></div>
        <h1 className="autz-titre">Connecter CaliCrew</h1>
        <p className="autz-texte">
          Une app d'IA demande l'accès à ton compte <b>{displayName}</b>. Voici ce qu'elle
          pourra faire :
        </p>

        <ul className="autz-droits">
          {DROITS.map(({ icone: Icone, texte }) => (
            <li key={texte}><Icone size={16} /><span>{texte}</span></li>
          ))}
        </ul>

        <p className="autz-note">
          Elle ne verra que ton compte, jamais ton mot de passe, et ne pourra rien
          supprimer. Tu peux retirer l'accès en te déconnectant du connecteur dans l'app
          d'IA.
        </p>

        {erreur && <p className="autz-erreur">{erreur}</p>}

        <div className="autz-actions">
          <button className="secondary-btn" onClick={() => repond(true)} disabled={envoi}>
            Refuser
          </button>
          <button className="primary-btn" onClick={() => repond(false)} disabled={envoi}>
            {envoi ? '...' : 'Autoriser'}
          </button>
        </div>
      </div>
    </div>
  );
}
