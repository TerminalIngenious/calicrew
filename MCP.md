# Le connecteur MCP

CaliCrew expose un serveur **MCP** : une app d'IA peut s'y brancher pour lire
les séances d'un membre et lui écrire des programmes.

| | |
|---|---|
| **Adresse** | `https://calicrew.vercel.app/api/mcp` |
| **Transport** | HTTP streamable, requête-réponse (pas de flux SSE) |
| **Authentification** | OAuth 2.1 avec PKCE et inscription dynamique |

## Se connecter

Dans Claude : Paramètres → Connecteurs → Ajouter un connecteur personnalisé,
coller l'adresse ci-dessus. Le reste se fait tout seul — l'app s'inscrit,
ouvre `calicrew.vercel.app/autoriser`, et le membre valide avec son compte
CaliCrew. Aucun jeton à copier, aucun mot de passe à donner à l'app d'IA.

Chaque membre autorise pour lui-même, et ne voit que son propre compte.

## Les outils

| Outil | Ce qu'il fait |
|---|---|
| `mes_seances` | Les séances terminées, avec exercices, séries, charges et durée. |
| `mon_bilan` | Totaux, niveau, XP, CaliPass, records, exercices les plus travaillés. |
| `catalogue_exercices` | Les 180 exercices de l'app, avec catégorie et unité. |
| `classement_du_mois` | Le classement du groupe pour le mois en cours. |
| `cree_programme` | **Écrit** un programme dans le compte du membre. |

`cree_programme` est le seul qui écrit. Il refuse tout exercice absent du
catalogue : un identifiant inventé ferait entrer dans la base un programme
injouable.

## Comment c'est fait

Deux fonctions Vercel, sur les douze du plan Hobby :

- `api/mcp.ts` — le serveur MCP. JSON-RPC : `initialize`, `tools/list`,
  `tools/call`. Sans état, parce qu'une fonction serverless s'éteint entre
  deux appels.
- `api/oauth/[action].ts` — tout le serveur d'autorisation en un seul
  fichier : métadonnées, inscription dynamique, `authorize`, `approve`,
  `token`.

Les adresses de découverte `/.well-known/oauth-authorization-server` et
`/.well-known/oauth-protected-resource` sont redirigées vers cette fonction
par `vercel.json`, avant la règle fourre-tout qui sert l'app.

La page d'autorisation est dans l'app (`src/pages/Autoriser.tsx`) : c'est le
seul endroit du flux où quelqu'un prouve qui il est, et le mot de passe ne
sort jamais de CaliCrew.

### Ce qui est rangé en base

| Collection | Contenu | Durée |
|---|---|---|
| `mcpClients` | Les apps inscrites, avec leurs adresses de retour. | permanent |
| `mcpDemandes` | Une autorisation en attente du clic du membre. | 15 min |
| `mcpCodes` | Un code d'autorisation, consommé à l'échange. | 10 min |
| `mcpJetons` | Les jetons d'accès. | 24 h |
| `mcpRefresh` | Les jetons de renouvellement, qui tournent à chaque usage. | 90 jours |

Rien n'est stocké en clair : seules les empreintes SHA-256 sont écrites, comme
pour un mot de passe. Aucune de ces collections n'a de règle dans
`firestore.rules` — une collection sans règle est refusée à tout le monde
côté client, et seul l'Admin SDK y touche.

## L'identité ne vient jamais des arguments

Les outils reçoivent l'uid du jeton, et rien d'autre. Aucun n'a de champ pour
désigner un membre : un modèle finit toujours par essayer de lire le compte
d'un autre, et la seule défense qui tienne est qu'il n'y ait pas de champ à
remplir.
