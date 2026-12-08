import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  sendPasswordResetEmail,
  updateProfile,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
} from 'firebase/auth';
import type { User } from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import type { UserPrive, UserProfile } from '../types';

export const MAX_DISPLAY_NAME = 20;

interface AuthContextType {
  user: User | null;
  /**
   * Pseudo courant. Exposé à part de `user.displayName` car updateProfile()
   * mute l'objet User sans déclencher de rendu React.
   */
  displayName: string;
  loading: boolean;
  signUp: (email: string, password: string, displayName: string, naissance: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  /** Connexion Google. Rend `true` si le compte vient d'être créé. */
  signInGoogle: () => Promise<boolean>;
  /** Complète le profil d'un compte Google, qui ne donne ni pseudo choisi ni date de naissance. */
  completeProfil: (displayName: string, naissance: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateDisplayName: (name: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

/**
 * Le document `users` d'un compte qui vient d'arriver par Google.
 *
 * Google donne un nom complet et une adresse, rien d'autre : ni pseudo choisi
 * ni date de naissance. On écrit ce qu'on a pour que le compte existe
 * partout, et on rend `true` pour dire qu'il reste à compléter.
 *
 * Le document n'est jamais écrasé : revenir par Google sur un compte déjà
 * complet effacerait le pseudo choisi dans l'app.
 */
async function assureProfil(u: User): Promise<boolean> {
  const ref = doc(db, 'users', u.uid);
  const refPrive = doc(db, 'usersPrive', u.uid);
  const [snap, snapPrive] = await Promise.all([getDoc(ref), getDoc(refPrive)]);
  if (snapPrive.exists() && (snapPrive.data() as UserPrive).naissance) return false;

  if (!snap.exists()) {
    const profile: UserProfile = {
      uid: u.uid,
      displayName: (u.displayName || '').slice(0, MAX_DISPLAY_NAME) || 'Nouveau',
      createdAt: Date.now(),
    };
    await setDoc(ref, profile);
  }
  // L'adresse vient de Google : on la range tout de suite, la date de
  // naissance suivra quand le membre l'aura donnée.
  await setDoc(refPrive, { email: u.email || '' }, { merge: true });
  return true;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(true);

  /* Le retour d'une connexion Google par redirection. Sans cette lecture, le
     compte serait bien connecté mais son document `users` ne serait jamais
     écrit : le pseudo manquerait partout dans l'app. */
  useEffect(() => {
    getRedirectResult(auth)
      .then((cred) => { if (cred?.user) return assureProfil(cred.user); })
      .catch(() => { /* Pas de redirection en cours, ou elle a échoué. */ });
  }, []);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setDisplayName(u?.displayName || '');
      setLoading(false);
    });
  }, []);

  async function signUp(email: string, password: string, displayName: string, naissance: string) {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName });
    const profile: UserProfile = {
      uid: cred.user.uid,
      displayName,
      createdAt: Date.now(),
    };
    const prive: UserPrive = { email, naissance };
    await Promise.all([
      setDoc(doc(db, 'users', cred.user.uid), profile),
      setDoc(doc(db, 'usersPrive', cred.user.uid), prive),
    ]);
    setDisplayName(displayName);
  }

  async function signIn(email: string, password: string) {
    await signInWithEmailAndPassword(auth, email, password);
  }

  /**
   * Connexion Google.
   *
   * La fenêtre surgissante d'abord, la redirection en secours : installée sur
   * l'écran d'accueil, l'app n'a pas de barre d'adresse et certains
   * navigateurs refusent d'y ouvrir une fenêtre. Sans ce repli, le bouton ne
   * ferait rien du tout sur les téléphones — c'est-à-dire presque partout.
   *
   * Une fenêtre fermée à la main n'est pas un échec technique : on laisse
   * l'erreur remonter, sinon refuser la connexion déclencherait aussitôt une
   * redirection vers la même page Google.
   *
   * Rend `true` quand le compte vient d'être créé : l'appelant sait alors
   * qu'il reste le pseudo et la date de naissance à demander.
   */
  async function signInGoogle(): Promise<boolean> {
    const provider = new GoogleAuthProvider();
    try {
      const cred = await signInWithPopup(auth, provider);
      return assureProfil(cred.user);
    } catch (err: unknown) {
      const code = (err as { code?: string }).code || '';
      const repli = [
        'auth/popup-blocked',
        'auth/cancelled-popup-request',
        'auth/operation-not-supported-in-this-environment',
      ].includes(code);
      if (!repli) throw err;
      // La redirection quitte la page : la suite se joue au retour, dans
      // l'effet qui lit `getRedirectResult`.
      await signInWithRedirect(auth, provider);
      return false;
    }
  }

  /** Le pseudo et la date de naissance d'un compte Google tout neuf. */
  async function completeProfil(name: string, naissance: string) {
    const current = auth.currentUser;
    if (!current) throw new Error('Non connecté');
    const trimmed = name.trim().slice(0, MAX_DISPLAY_NAME);
    if (!trimmed) throw new Error('Le pseudo ne peut pas être vide');
    await updateProfile(current, { displayName: trimmed });
    await Promise.all([
      setDoc(doc(db, 'users', current.uid), { displayName: trimmed }, { merge: true }),
      setDoc(doc(db, 'usersPrive', current.uid), { naissance }, { merge: true }),
    ]);
    setDisplayName(trimmed);
  }

  /**
   * Le pseudo est dupliqué dans le profil Auth et dans users/{uid} : les
   * classements et le chat lisent la copie Firestore, il faut donc les deux.
   */
  async function updateDisplayName(name: string) {
    const current = auth.currentUser;
    if (!current) throw new Error('Non connecté');

    const trimmed = name.trim().slice(0, MAX_DISPLAY_NAME);
    if (!trimmed) throw new Error('Le pseudo ne peut pas être vide');
    if (trimmed === current.displayName) return;

    await updateProfile(current, { displayName: trimmed });
    await updateDoc(doc(db, 'users', current.uid), { displayName: trimmed });
    setDisplayName(trimmed);
  }

  /**
   * Envoie le lien de réinitialisation.
   *
   * Un mot de passe n'est jamais stocké : Firebase n'en garde qu'une empreinte
   * à sens unique, et personne — nous compris — ne peut le relire. Le seul
   * chemin de retour est donc d'en choisir un nouveau par mail. Firebase
   * envoie le message et héberge la page de changement.
   */
  async function resetPassword(email: string) {
    await sendPasswordResetEmail(auth, email.trim());
  }

  async function signOut() {
    await firebaseSignOut(auth);
  }

  return (
    <AuthContext.Provider
      value={{
        user, displayName, loading, signUp, signIn, signInGoogle,
        completeProfil, signOut, resetPassword, updateDisplayName,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
