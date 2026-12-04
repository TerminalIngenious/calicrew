/**
 * Les erreurs de Firebase Auth, dites en français.
 *
 * Les messages d'origine sont en anglais et exposent le code brut
 * (« Firebase: Error (auth/weak-password) »). Affichés tels quels sous un
 * champ, ils ne disent pas quoi corriger.
 */
export function messageErreurAuth(err: unknown): string {
  const code = (err as { code?: string }).code || '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'Cette adresse a déjà un compte. Connecte-toi.';
    case 'auth/invalid-email':
      return 'Cette adresse n\'a pas l\'air valide.';
    case 'auth/weak-password':
      return 'Mot de passe trop court : six caractères au minimum.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      /* Le même message dans les trois cas : préciser laquelle des deux
         informations est fausse permettrait de vérifier, une adresse après
         l'autre, qui est inscrit. */
      return 'Adresse ou mot de passe incorrect.';
    case 'auth/too-many-requests':
      return 'Trop d\'essais. Attends une minute avant de réessayer.';
    case 'auth/account-exists-with-different-credential':
      return 'Cette adresse a déjà un compte avec un mot de passe. Connecte-toi par mail.';
    case 'auth/operation-not-allowed':
      return 'La connexion Google n\'est pas encore activée sur ce projet.';
    case 'auth/network-request-failed':
      return 'Pas de réseau. Réessaie dans un instant.';
    case 'auth/popup-closed-by-user':
      return '';
    default:
      return (err as { message?: string }).message || 'Une erreur est survenue.';
  }
}
