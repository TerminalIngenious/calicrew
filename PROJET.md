# CaliCrew — le projet, en entier

Application de suivi d'entraînement **streetworkout / calisthenics** pour un
groupe privé d'une vingtaine de personnes. C'est une PWA installable, en
français, pensée téléphone d'abord, dont la moitié du code sert à **donner
envie de s'entraîner** — pass saisonnier, cartes à collectionner, classements
mensuels, notifications, events — et l'autre moitié à **enregistrer ce qui est
fait** sans jamais mentir sur les chiffres.

| | |
|---|---|
| Production | <https://calicrew.vercel.app> |
| Dépôt | `TerminalIngenious/calicrew` — **public**, donc aucun secret en clair |
| Hébergement | Vercel (projet `calicrew`) |
| Base & auth | Firebase (projet `calicrew-ec042`) : Firestore + Auth e-mail |
| Langue | tout en français — interface, code, commentaires, commits |
| Historique | ~411 commits, du 28 mai 2026 à aujourd'hui |

---

## 1. Ce que fait l'app

### Enregistrer une séance
Catalogue de **165 exercices** répartis en dix catégories (`push`, `pull`,
`legs`, `core`, `skill`, `crossfit`, `running`, `velo`, `sportco`, `danse`).
On configure sa séance (séries, objectif, charge), on la lance, on coche ses
séries. Trois formats :

- **standard** — exercice par exercice ;
- **circuit** — un tour de tous les exercices avant de recommencer ; mêmes
  données, seul l'ordre d'affichage change ;
- **AMRAP** — « as many rounds as possible » : un circuit, un chrono, et les
  tours réalisés sont matérialisés en séries à la fin pour que les reps
  comptent comme partout ailleurs.

S'y ajoutent un **échauffement** (catalogue à part, qui ne compte ni en reps,
ni en XP, ni en record), un **chrono de repos**, et un **chrono de maintien**
pour les exercices en secondes.

**Les unités sont le piège central du projet.** Une série en secondes stocke
sa valeur dans `SetLog.reps`, exactement comme une répétition. Tout comptage
doit donc passer par `lib/stats.ts` (`getUnit`, `isTimeBased`, `exerciseReps`,
`exerciseSeconds`, `totalReps`) — sinon un gainage de 60 s compte comme 60
tractions au classement. L'unité d'un exercice est fixée par le catalogue
(`defaultUnit`) et **n'est plus modifiable au lancement d'une séance** : la
possibilité de le faire avait déjà produit des données fausses.

### Progresser
Deux jauges vivent côte à côte et **ne se mélangent jamais** :

- **CaliPass** (`passXp`) — monte le pass de la saison, se gagne sur les
  quêtes, repart de zéro à chaque saison. `lib/passes.ts`.
- **Niveau de profil** (`xp`) — se gagne sur chaque séance finie selon
  l'effort réel, ne redescend jamais. `lib/niveaux.ts`, barème calibré sur les
  382 séances réellement enregistrées par les 17 joueurs (médiane : 106 XP par
  séance), plafonné à 800 XP par séance et 1 200 par jour pour la triche. Les
  relevés sont dans [`NIVEAUX.md`](NIVEAUX.md).

### Collectionner
Chaque saison dure **90 jours** et apporte son jeu de cartes :

- **Saison 1 — « Casier Judiciaire »** (1er sept. 2026), 50 cartes ;
- **Saison 2 — « Fous du bus »** (30 nov. 2026), 49 cartes ;
- **la carte intergalactique**, un event à elle seule : hors saison, tirage
  indépendant à probabilité fixe joué *avant* le coffre, avec sa propre
  animation d'arrivée.

Raretés : `intergalactique` > `historique` > `legendaire` > `epique` > `rare`
> `commune`. Les doublons se rendent contre de l'XP de pass
(`lib/echangeXp.ts`) ou s'échangent entre membres par annonces
(`lib/trades.ts` : l'auteur publie, les autres proposent, l'auteur tranche).

### Se comparer
Un **groupe** rassemble les membres. Cinq classements mensuels : `reps`,
`variety`, `time`, `pas`, `poids`. Chaque podium donne un **badge de
classement** (`lib/badges.ts`), et les meilleurs mois jamais faits sont gardés
comme **records de groupe** (`lib/recordsGroupe.ts`, collection `records`). À
part : **59 badges d'exploit** permanents (`lib/badgesExploits.ts`) — dix
mille répétitions, cent jours d'affilée, une séance avant six heures du matin.
Et un **chat de groupe**.

### Les à-côtés qui font revenir
- **Créatine** — case à cocher quotidienne, streak recalculé depuis la liste
  des jours (jamais stocké, donc jamais faux), trois « gels » de rattrapage
  par mois.
- **Pas** — saisis à la main (aucune API web pour HealthKit), 250 pas = 1 XP,
  les 3 000 premiers ne comptent pas. Donnent de l'XP, jamais des reps.
- **Défi surprise** — déposé par un cron dans la progression, valable trois
  heures, validable en une séance `noReward`.
- **Records personnels** — saisis à la main, volontairement déconnectés des
  séances : un PR se fait souvent hors de l'app.
- **Récap mensuel par e-mail**, envoyé le 1er au matin.
- **Habillages saisonniers** — Octobre Rose, Halloween, Noël, et le
  **réveillon** (31 déc. 23h50 → 1er janv. 00h30) avec compte à rebours, feux
  d'artifice et bilan de l'année.

### Les events
Entièrement à part du pass — ni le même jeu, ni les mêmes coffres, ni le même
écran, ni la même place en base. *Un event qui ressemble au reste de l'app
n'est plus un event.*

- **FaceID** (9 → 30 nov. 2026) — 18 membres du groupe, 2 cartes chacun,
  36 cartes. `lib/faceid.ts`, `userProgress.faceid`.
- **Branlette Hivernale** (1er → 25 déc. 2026) — calendrier de l'avent.
  45 cartes pour 25 cases, et **chaque calendrier est tiré à part depuis
  l'uid** : personne n'a la même collection le 25 au soir, ce qui est tout le
  sujet. Les 20 cartes manquantes sortent de boosters gagnés sur des missions
  hebdomadaires. `lib/avent.ts`, `userProgress.avent`.

---

## 2. Pile technique

| Couche | Choix |
|---|---|
| UI | React 19 + TypeScript, React Router 7 |
| Build | Vite 8 (Rolldown) — `npm run build` = `tsc -b && vite build` |
| PWA | `vite-plugin-pwa` en `injectManifest`, service worker écrit à la main (`src/sw.ts`) |
| Données | Firestore (SDK client, cache persistant, `onSnapshot`) |
| Serveur | fonctions Vercel sous `api/`, compilées en **CommonJS** |
| Push | `web-push` + VAPID |
| Mail | Brevo (ou Resend), par appel HTTP direct, sans dépendance npm |
| 3D | three.js r186, chargé en `React.lazy` pour l'intro de saison |
| Graphiques | Recharts |
| Icônes | lucide-react |
| Son | Web Audio synthétisé à la volée — aucun fichier à précacher |

### Commandes
```bash
npm run dev      # serveur de dev Vite
npm run build    # typecheck + build de production
npx eslint src   # lint de l'app
npm run data     # tableau de bord d'administration en local
```
```bash
npx tsc --noEmit -p tsconfig.api.json   # typecheck des fonctions serveur
```
Le déploiement se fait à la main :
```bash
npx vercel --prod --yes
```

---

## 3. Arborescence

```
src/
  App.tsx              routes, décors saisonniers, écrans par-dessus tout
  main.tsx             point d'entrée
  sw.ts                service worker (navigation hors ligne, cache des cartes, push)
  index.css            l'essentiel du style (~13 000 lignes)
  types/index.ts       TOUS les types de données — le fichier à lire en premier
  contexts/            AuthContext (session Firebase), SessionsContext (séances du joueur)
  lib/                 toute la logique métier, sans JSX
  components/          briques d'interface, dont cardArt/ (les cartes dessinées en CSS)
  pages/               un fichier par écran
api/
  cron/index.ts        répartiteur unique des tâches planifiées
  _lib/taches/         les sept tâches, non publiées comme routes
  _lib/                auth, push, mail, récap, textes des notifications
  data.ts              chiffres de l'app, réservés aux administrateurs
  notify/              notifications déclenchées par un geste dans l'app
outils/                scripts ponctuels (recadrage de photos, migrations, badge de notif)
public/                images des cartes (14 Mo), portraits des events, icônes
```

### Les modules de `lib/` qui comptent
| Fichier | Rôle |
|---|---|
| `stats.ts` | reps / secondes / charges — **le passage obligé de tout comptage** |
| `exercises.ts` | le catalogue des 165 exercices et leurs unités |
| `passes.ts` | saisons, niveaux de pass, quêtes hebdomadaires, coffres |
| `niveaux.ts` | XP de profil et barème d'effort |
| `cards.ts` / `cardsS2.ts` / `cardsS2Art.ts` | les jeux de cartes et leurs textes |
| `intergalactique.ts` | la carte hors saison et son tirage à part |
| `quests.ts` | avancement d'une quête, partagé entre le pass et les events |
| `records.ts` / `recordsGroupe.ts` | records personnels / records de classement |
| `badges.ts` / `badgesExploits.ts` | badges de podium / badges permanents |
| `creatine.ts`, `pas.ts`, `defiSurprise.ts` | les routines quotidiennes |
| `avent.ts`, `faceid.ts` | les deux events |
| `push.ts`, `notify.ts` | abonnements et déclenchements de notifications |
| `lectureCache.ts` | lecture Firestore qui répond depuis le cache sans attendre le serveur |
| `appUpdate.ts` | récupération d'une nouvelle version sans fermer l'app |

---

## 4. Modèle de données (Firestore)

| Collection | Contenu |
|---|---|
| `users/{uid}` | profil public : pseudo, e-mail, date d'inscription |
| `userProgress/{uid}` | **le document central** : XP, pass, cartes, coffres, badges, créatine, pas, défi du jour, records personnels, et les deux events |
| `sessions/{id}` | une séance : exercices, séries, durée, mode, échauffement |
| `groups/{id}` | nom, code d'invitation, membres, demandes en attente |
| `records/{groupId}` | les meilleurs mois jamais faits, par classement |
| `programs/{id}` | programmes réutilisables, privés ou publics |
| `tradeListings/{id}` | annonces d'échange et propositions reçues |
| `chatMessages/{id}` | le chat du groupe |
| `pushSubscriptions/{uid}` | endpoint push et préférences |
| `customExercises/{id}` | exercices créés jadis par les joueurs — **la création est retirée**, les documents restent lus |

Les règles sont dans [`firestore.rules`](firestore.rules). Elles sont
**volontairement permissives en lecture** (tout membre connecté lit tout, le
groupe est privé et se connaît) et strictes en écriture sur ce qui vous
appartient. Deux exceptions commentées dans le fichier : `records`, dont le
calcul est le même que celui du classement et ne sait que monter la barre, et
`userProgress`, ouvert en mise à jour pour que les échanges de cartes
fonctionnent.

> ⚠️ **Firebase n'a pas de CLI dans ce projet.** `firestore.rules` est
> versionné mais jamais déployé par le dépôt : la publication se fait à la
> main dans la console Firebase (Firestore → Règles → coller → Publier).

---

## 5. Le serveur et les tâches planifiées

### Un seul point d'entrée pour les crons
Le forfait Vercel Hobby autorise douze fonctions. À une route par cron, le
déploiement a fini par être refusé. Les tâches vivent donc sous `api/_lib/`,
que Vercel ne publie pas, et `api/cron/index.ts` les appelle par leur nom :
**sept fonctions deviennent une**, et le contrôle du `CRON_SECRET` se fait une
seule fois, à la porte.

### Les 17 rendez-vous (`vercel.json`, heures **UTC**)
| Tâche | Horaire | Ce qu'elle fait |
|---|---|---|
| `daily-challenge` | 15h00 | le défi du jour |
| `creatine` | 18h00 | le rappel créatine |
| `hasard` | 6, 7, 12, 13, 16, 17h | le défi surprise, aux trois heures de Paris |
| `ambiance` | 18, 19, 20h | la vanne du soir, tirée de l'état réel du groupe |
| `pas` | 19, 20, 21, 22h | rappel de saisie, aux seuls retardataires |
| `faceid` | 9h00 | les rendez-vous de l'event |
| `recap` | le 1er à 8h00 | le récap mensuel par mail |

> ⚠️ `creatine` et `daily-challenge` sont en heure d'hiver décalée d'une heure
> — **c'est voulu, ne pas corriger sans accord.**

### Deux pièges du serveur, déjà payés
1. **`firebase-admin/auth` est inutilisable dans `api/`.** `verifyIdToken()`
   tire `jwks-rsa`, qui fait un `require()` de `jose`, ESM pur depuis la v6 :
   la fonction meurt en `ERR_REQUIRE_ESM` avant sa première ligne, en silence.
   `api/_lib/auth.ts` vérifie donc les jetons par un **appel HTTP à l'API
   d'identité de Google**. Ne pas revenir à l'Admin SDK pour ça.
2. **Les textes des notifications tournent sur une liste**, choisie par le
   numéro du jour et non au hasard : tout le groupe reçoit le même texte, et
   c'est précisément ce qui le rend drôle.

Voir [`NOTIFICATIONS.md`](NOTIFICATIONS.md) pour la chaîne complète.

---

## 6. Service worker et mises à jour

- **Toute navigation** est servie par `index.html` précaché, sauf `/api/` :
  sans cette route, seule l'adresse `/` fonctionnait hors ligne.
- **Les images de cartes ne sont pas précachées** (14 Mo à elles seules, l'essentiel du poids du site). Un nouveau
  service worker doit télécharger tout son précache avant de s'activer : à ce
  poids-là, la mise à jour cale sur un téléphone et l'ancienne version
  continue d'être servie indéfiniment. Elles passent en `CacheFirst`, mises en
  cache à l'affichage.
- `sw.js` et `index.html` sont servis en `no-store` (en-têtes dans
  `vercel.json`), sans quoi un correctif peut rester invisible des jours.
- `lib/appUpdate.ts` va chercher une nouvelle version sans qu'on ait à fermer
  l'app — installée sur l'écran d'accueil, CaliCrew n'est presque jamais
  quittée.

---

## 7. Variables d'environnement

Modèle dans `.env.example`. Côté client (`VITE_*`, publiées dans le bundle) :
configuration Firebase et clé VAPID publique. Côté serveur uniquement :

| Nom | Rôle |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | JSON du compte de service, sur une ligne |
| `VAPID_PRIVATE_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_SUBJECT` | signature des notifications |
| `CRON_SECRET` | secret partagé vérifié à la porte des crons |
| `ADMIN_UIDS` | liste d'uid séparés par des virgules, pour `/api/data` |
| `BREVO_API_KEY` / `RESEND_API_KEY` | envoi des mails |

> ⚠️ **`vercel env pull` ne redescend pas les valeurs sensibles** : le fichier
> tiré contient les noms et des valeurs **vides**. Tout outil local qui a
> besoin de l'Admin SDK lit une clé rangée hors du dépôt (`~/.calicrew/`, en
> `chmod 600`) — le dépôt est public.

---

## 8. Conventions du projet

- **Tout en français** : interface, noms de fonctions métier, commentaires,
  messages de commit.
- **Les commentaires expliquent *pourquoi*, pas *quoi*.** Le code dit déjà ce
  qu'il fait ; les en-têtes de fichier racontent la décision, l'alternative
  écartée et le bug qui l'a motivée. C'est la mémoire du projet, et elle est
  dense — `lib/niveaux.ts`, `lib/avent.ts` ou `api/_lib/messages.ts` se lisent
  comme des notes d'intention.
- **Une donnée dérivée ne se stocke pas.** Le streak de créatine, le total de
  reps, le niveau : tout se recalcule depuis les faits. Un compteur stocké
  finit toujours par mentir.
- **Une DA ne doit jamais rendre une information fausse** — un effet visuel ne
  justifie pas un chiffre approximatif.
- **Lint** : la base est à **27 problèmes (23 erreurs, 4 avertissements)**.
  Elle ne doit pas monter.
- Les écrans d'event gardent leur propre rendu et leur propre stockage, pour
  qu'ils puissent être retirés sans toucher au reste.

---

## 9. Pièges connus, et ce qui les a causés

| Symptôme | Cause réelle |
|---|---|
| Le verso d'une carte affiche le recto à l'envers | un `filter` CSS place l'élément dans son propre calque, qui ignore le `backface-visibility` du parent (WebKit). Les deux faces sont masquées à la main, au milieu du retournement. |
| Un bouton « mort » après une animation | l'élément animé est en `opacity: 0` mais occupe toujours sa place et reçoit les clics. Il faut le sortir avec `pointer-events: none`. |
| L'app ne fait que charger sur un PC | `new THREE.WebGLRenderer()` **lève** quand le navigateur refuse un contexte, et l'intro de saison vit hors de `LimiteChargement` : la racine React se vidait. Garde `try/catch` + limite d'erreur `SansScene`. |
| Une notification arrive avec un carré blanc sur Android | le `badge` est dessiné depuis le **seul canal alpha** ; il faut une silhouette dédiée (`public/badge-96.png`, générée par `outils/badge-notif.py`). |
| Un chrono qui a « perdu » du temps | un onglet en veille gèle les intervalles. Tous les comptes à rebours visent une **heure de fin**, jamais un compteur décrémenté. |
| « Duplicated cron job » au déploiement | faux positif de Vercel déjà observé alors que `vercel.json` n'avait pas bougé. Recompter les crons, puis relancer la commande. À noter : le build est produit **avant** ce refus, mais l'alias ne bouge pas — la prod reste sur la version précédente. |
| Une marche comptée deux fois | la même sortie loguée en séance *et* saisie au podomètre cumule sa distance. Non corrigé à ce jour. |

---

## 10. Administration

- `public/data.html` + `/api/data` : inscrits, actifs, séances, exercices,
  groupes et anomalies. La page est publique mais vide sans les chiffres —
  c'est le **serveur** qui vérifie le jeton Firebase puis la présence de l'uid
  dans `ADMIN_UIDS`, parce que la réponse contient des adresses e-mail.
  En local : `npm run data`.
- Routes réservées au créateur : `/intro` (rejouer l'intro de saison),
  `/arrivee` (rejouer l'arrivée de la carte intergalactique), `/test-notif`
  (envoyer une notification de test à tout le groupe, parce que les crons
  n'en gardent aucune trace).
- `lib/admin.ts` tient la liste des comptes qui en voient plus, par
  identifiant et non par pseudo — un pseudo se change.

---

## 11. Documents voisins

- [`NIVEAUX.md`](NIVEAUX.md) — le barème d'XP, ses relevés et sa calibration.
- [`NOTIFICATIONS.md`](NOTIFICATIONS.md) — la chaîne push de bout en bout.
- [`outils/README.md`](outils/README.md) — recadrage des portraits d'event.
- [`outils/data/README.md`](outils/data/README.md) — le tableau de bord.
- `README.md` est encore celui du gabarit Vite et ne décrit pas le projet.
