/**
 * L'écran d'autorisation, rendu par le serveur.
 *
 * Il vivait dans l'app, comme une page de plus. C'était une erreur : on
 * n'arrive pas ici depuis l'app, on y arrive depuis une autre application,
 * qui ouvre une fenêtre neuve. Un appareil qui servait encore l'ancienne
 * version depuis son cache ne connaissait pas cette adresse — et une adresse
 * inconnue ne rend rien du tout. Page noire, sans explication, au seul
 * moment où quelqu'un d'extérieur regarde.
 *
 * Servie par la fonction, elle arrive toujours du réseau : le service worker
 * laisse passer tout ce qui commence par /api/. Elle ne dépend donc d'aucun
 * fichier mis en cache, d'aucun déploiement vu ou non.
 *
 * La session, elle, est celle de l'app : le SDK Firebase la range par
 * origine, pas par chemin. Cette page est sur le même domaine, elle
 * reconnaît donc le membre déjà connecté sans rien lui redemander.
 */

/** Une version figée, et assez ancienne pour être sûre. */
const SDK = 'https://www.gstatic.com/firebasejs/10.14.1';

export function pageAutorisation(demande: string): string {
  const config = {
    apiKey: process.env.VITE_FIREBASE_API_KEY || '',
    authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN || '',
    projectId: process.env.VITE_FIREBASE_PROJECT_ID || '',
  };
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Connecter CaliCrew</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body {
    margin: 0; min-height: 100dvh; display: flex; align-items: center; justify-content: center;
    padding: max(16px, env(safe-area-inset-left, 0px));
    background: #000; color: #f5f5f7;
    font: 16px/1.5 -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  }
  .carte {
    width: 100%; max-width: 420px; background: #1c1c1e; border: 1px solid #2c2c2e;
    border-radius: 16px; padding: 24px;
  }
  .ecu {
    width: 56px; height: 56px; border-radius: 16px; display: flex; align-items: center;
    justify-content: center; background: rgba(255,159,10,.18); margin-bottom: 16px; font-size: 26px;
  }
  h1 { margin: 0 0 8px; font-size: 22px; letter-spacing: -.01em; }
  p { margin: 0; color: #8e8e93; font-size: 15px; }
  b { color: #f5f5f7; }
  ul { list-style: none; margin: 18px 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
  li { display: flex; gap: 10px; font-size: 15px; align-items: flex-start; }
  li span:first-child { color: #ff9f0a; }
  .note { font-size: 13px; margin-bottom: 18px; }
  .actions { display: flex; gap: 10px; }
  button {
    flex: 1; padding: 14px 16px; border-radius: 12px; font: inherit; font-weight: 700;
    cursor: pointer; border: 1px solid #2c2c2e; background: #2c2c2e; color: #f5f5f7;
  }
  button.oui { background: #ff9f0a; color: #000; border-color: #ff9f0a; }
  button:disabled { opacity: .6; cursor: default; }
  .err { color: #ff453a; font-size: 14px; margin-bottom: 12px; }
  [hidden] { display: none !important; }
</style>
</head>
<body>
<div class="carte">
  <div id="attente"><p>Un instant…</p></div>

  <div id="contenu" hidden>
    <div class="ecu">🛡️</div>
    <h1>Connecter CaliCrew</h1>
    <p>Une app d'IA demande l'accès à ton compte <b id="qui"></b>. Voici ce qu'elle pourra faire :</p>
    <ul>
      <li><span>•</span><span>Lire tes séances, tes exercices et tes charges</span></li>
      <li><span>•</span><span>Lire tes totaux, ton niveau, tes records et le classement du mois</span></li>
      <li><span>•</span><span>Créer des programmes dans ton compte</span></li>
    </ul>
    <p class="note">
      Elle ne verra que ton compte, jamais ton mot de passe, et ne pourra rien supprimer.
      Tu peux retirer l'accès en te déconnectant du connecteur dans l'app d'IA.
    </p>
    <p class="err" id="erreur" hidden></p>
    <div class="actions">
      <button id="non">Refuser</button>
      <button id="oui" class="oui">Autoriser</button>
    </div>
  </div>
</div>

<script src="${SDK}/firebase-app-compat.js"></script>
<script src="${SDK}/firebase-auth-compat.js"></script>
<script>
(function () {
  var demande = ${JSON.stringify(demande)};
  var attente = document.getElementById('attente');
  var contenu = document.getElementById('contenu');
  var erreur = document.getElementById('erreur');

  function montreErreur(texte) {
    erreur.textContent = texte;
    erreur.hidden = false;
    attente.hidden = true;
    contenu.hidden = false;
  }

  firebase.initializeApp(${JSON.stringify(config)});

  firebase.auth().onAuthStateChanged(function (u) {
    if (!u) {
      // Pas de session sur cet appareil : on passe par la connexion de
      // l'app, qui saura revenir ici une fois le membre identifié.
      var retour = location.pathname + location.search;
      location.replace('/login?suite=' + encodeURIComponent(retour));
      return;
    }
    document.getElementById('qui').textContent = u.displayName || u.email || 'toi';
    attente.hidden = true;
    contenu.hidden = false;
  });

  function repond(refus) {
    var oui = document.getElementById('oui');
    var non = document.getElementById('non');
    oui.disabled = true;
    non.disabled = true;
    erreur.hidden = true;
    firebase.auth().currentUser.getIdToken().then(function (jeton) {
      return fetch('/api/oauth/approve', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + jeton, 'Content-Type': 'application/json' },
        body: JSON.stringify({ demande: demande, refus: refus || undefined })
      });
    }).then(function (r) {
      return r.json().then(function (corps) { return { ok: r.ok, corps: corps }; });
    }).then(function (res) {
      if (!res.ok || !res.corps.redirect) throw new Error(res.corps.erreur || 'Demande expirée');
      location.replace(res.corps.redirect);
    }).catch(function (e) {
      oui.disabled = false;
      non.disabled = false;
      montreErreur((e && e.message) || 'Erreur') ;
    });
  }

  document.getElementById('oui').addEventListener('click', function () { repond(false); });
  document.getElementById('non').addEventListener('click', function () { repond(true); });
})();
</script>
</body>
</html>`;
}
