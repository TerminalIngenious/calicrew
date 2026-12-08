import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth, MAX_DISPLAY_NAME } from '../contexts/AuthContext';
import { ArrowLeft, ArrowRight, Dumbbell, Layers, Trophy } from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { UserPrive } from '../types';
import Loader from '../components/Loader';
import { messageErreurAuth } from '../lib/erreursAuth';
import LogoGoogle from '../components/LogoGoogle';
import './Bienvenue.css';

/**
 * L'inscription guidée.
 *
 * Trois écrans de présentation, puis le formulaire. Le formulaire seul ne
 * disait rien de ce qu'on allait trouver derrière : on demandait une adresse
 * et un mot de passe à quelqu'un qui n'avait encore rien vu de l'app.
 *
 * La vitrine, elle, reste la page d'accueil : elle vend et elle installe.
 * Celle-ci commence là où l'autre s'arrête, une fois la décision prise.
 */

const ECRANS = [
  {
    icone: Dumbbell,
    titre: 'Note tes séances.',
    texte:
      'Chaque série, chaque répétition, chaque kilo. Tes records se calculent tout seuls, et tu vois enfin si tu progresses vraiment.',
  },
  {
    icone: Layers,
    titre: 'Ouvre des cartes.',
    texte:
      'Les séances remplissent le pass. Le pass donne des coffres, les coffres donnent des cartes — et les doublons s\'échangent avec le groupe.',
  },
  {
    icone: Trophy,
    titre: 'Double tes potes.',
    texte:
      'Classement du mois, défis du jour, badges à décrocher. Tout seul c\'est du sport, à plusieurs c\'est une revanche.',
  },
];

/** Le plus vieux compte plausible. En deçà, c'est une faute de frappe. */
const NAISSANCE_MIN = '1920-01-01';

/** La date d'aujourd'hui en YYYY-MM-DD, pour borner le sélecteur. */
function aujourdhui(): string {
  return new Date().toLocaleDateString('en-CA');
}

export default function Bienvenue() {
  const { user, loading: chargement, signUp, signInGoogle, completeProfil } = useAuth();
  const navigate = useNavigate();

  const [etape, setEtape] = useState(0);
  /* L'étape qui ne regarde que les comptes Google : ils arrivent connectés,
     mais sans pseudo choisi ni date de naissance. */
  const [aCompleter, setACompleter] = useState(false);
  const [pseudo, setPseudo] = useState('');
  const [naissance, setNaissance] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  /* Tant qu'on n'a pas lu son profil, on ne sait pas si un compte déjà
     connecté arrive ici pour rien ou pour finir son inscription. Rediriger
     avant de savoir renverrait un compte Google tout neuf dans l'app sans
     pseudo. */
  const [profilLu, setProfilLu] = useState(false);

  useEffect(() => {
    if (!user) return;
    let vivant = true;
    getDoc(doc(db, 'usersPrive', user.uid))
      .then((snap) => {
        if (!vivant) return;
        const profil = snap.exists() ? (snap.data() as UserPrive) : null;
        if (profil?.naissance) return;
        setACompleter(true);
        setEtape(ECRANS.length);
        // Google donne un nom complet : c'est une proposition de pseudo, pas
        // une décision — le champ reste modifiable.
        setPseudo((p) => p || (user.displayName || '').slice(0, MAX_DISPLAY_NAME));
      })
      .finally(() => { if (vivant) setProfilLu(true); });
    return () => { vivant = false; };
  }, [user]);

  if (chargement || (user && !profilLu)) return <div className="page loading"><Loader /></div>;

  // Déjà connecté et profil complet : il n'y a rien à créer.
  if (user && !aCompleter) return <Navigate to="/" replace />;

  function valideProfil(): string {
    if (!pseudo.trim()) return 'Choisis un pseudo.';
    if (!naissance) return 'Indique ta date de naissance.';
    if (naissance > aujourdhui()) return 'Cette date est dans le futur.';
    if (naissance < NAISSANCE_MIN) return 'Cette date n\'a pas l\'air juste.';
    return '';
  }

  async function creeCompte(e: React.FormEvent) {
    e.preventDefault();
    const souci = valideProfil();
    if (souci) {
      setErreur(souci);
      return;
    }
    setErreur('');
    setEnvoi(true);
    try {
      await signUp(email.trim(), password, pseudo.trim(), naissance);
      navigate('/');
    } catch (err: unknown) {
      setErreur(messageErreurAuth(err));
    } finally {
      setEnvoi(false);
    }
  }

  async function avecGoogle() {
    setErreur('');
    setEnvoi(true);
    try {
      const aFinir = await signInGoogle();
      if (aFinir) {
        setACompleter(true);
        setEtape(ECRANS.length);
      } else {
        navigate('/');
      }
    } catch (err: unknown) {
      setErreur(messageErreurAuth(err));
    } finally {
      setEnvoi(false);
    }
  }

  async function finitProfilGoogle(e: React.FormEvent) {
    e.preventDefault();
    const souci = valideProfil();
    if (souci) {
      setErreur(souci);
      return;
    }
    setErreur('');
    setEnvoi(true);
    try {
      await completeProfil(pseudo.trim(), naissance);
      navigate('/');
    } catch (err: unknown) {
      setErreur(messageErreurAuth(err));
    } finally {
      setEnvoi(false);
    }
  }

  const surFormulaire = etape >= ECRANS.length;
  const ecran = ECRANS[Math.min(etape, ECRANS.length - 1)];
  const Icone = ecran.icone;

  return (
    <div className="bv">
      <header className="bv-tete">
        {etape > 0 && !aCompleter ? (
          <button className="bv-retour" onClick={() => setEtape(etape - 1)} aria-label="Revenir">
            <ArrowLeft size={20} />
          </button>
        ) : (
          <span className="bv-retour-vide" />
        )}
        <span className="bv-logo">
          <img src="/icon.svg" alt="" width={22} height={22} />
          CaliCrew
        </span>
        <span className="bv-retour-vide" />
      </header>

      {!surFormulaire ? (
        <section className="bv-ecran" key={etape}>
          <div className="bv-icone"><Icone size={34} /></div>
          <h1 className="bv-titre">{ecran.titre}</h1>
          <p className="bv-texte">{ecran.texte}</p>
        </section>
      ) : (
        <section className="bv-ecran bv-ecran-form">
          <h1 className="bv-titre">{aCompleter ? 'Encore deux choses.' : 'Ton compte.'}</h1>
          <p className="bv-texte">
            {aCompleter
              ? 'Google nous a donné ton adresse, pas ton pseudo.'
              : 'Le pseudo est ce que le groupe verra. Tout le reste reste entre nous.'}
          </p>

          <form className="bv-form" onSubmit={aCompleter ? finitProfilGoogle : creeCompte}>
            <label className="bv-champ">
              <span>Pseudo</span>
              <input
                type="text"
                value={pseudo}
                maxLength={MAX_DISPLAY_NAME}
                autoComplete="nickname"
                placeholder="Celui que tes potes reconnaîtront"
                onChange={(e) => setPseudo(e.target.value)}
                required
              />
            </label>

            <label className="bv-champ">
              <span>Date de naissance</span>
              {/* La date et non l'âge : un âge saisi une fois devient faux
                  l'année suivante, et plus personne ne sait quand il a été
                  donné. */}
              <input
                type="date"
                value={naissance}
                min={NAISSANCE_MIN}
                max={aujourdhui()}
                onChange={(e) => setNaissance(e.target.value)}
                required
              />
            </label>

            {!aCompleter && (
              <>
                <label className="bv-champ">
                  <span>Adresse mail</span>
                  <input
                    type="email"
                    value={email}
                    autoComplete="email"
                    placeholder="toi@exemple.fr"
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </label>

                <label className="bv-champ">
                  <span>Mot de passe</span>
                  <input
                    type="password"
                    value={password}
                    minLength={6}
                    autoComplete="new-password"
                    placeholder="6 caractères minimum"
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </label>
              </>
            )}

            {erreur && <p className="bv-erreur">{erreur}</p>}

            <button type="submit" className="bv-btn bv-btn-primaire" disabled={envoi}>
              {envoi ? '...' : aCompleter ? 'C\'est parti' : 'Créer mon compte'}
            </button>
          </form>

          {!aCompleter && (
            <>
              <div className="bv-ou"><span>ou</span></div>
              <button className="bv-btn bv-btn-google" onClick={avecGoogle} disabled={envoi}>
                <LogoGoogle size={18} />
                Continuer avec Google
              </button>
            </>
          )}
        </section>
      )}

      {!surFormulaire && (
        <footer className="bv-pied">
          <div className="bv-points" aria-hidden="true">
            {ECRANS.map((_, i) => (
              <span key={i} className={`bv-point ${i === etape ? 'actif' : ''}`} />
            ))}
          </div>
          <button className="bv-btn bv-btn-primaire" onClick={() => setEtape(etape + 1)}>
            {etape === ECRANS.length - 1 ? 'Créer mon compte' : 'Suivant'}
            <ArrowRight size={18} />
          </button>
          <button className="bv-passer" onClick={() => setEtape(ECRANS.length)}>
            Passer
          </button>
        </footer>
      )}

      {!aCompleter && (
        <p className="bv-deja">
          Déjà un compte ? <Link to="/login">Se connecter</Link>
        </p>
      )}
    </div>
  );
}
