# Fiche UX, étape 5 : vidéo YouTube

**En une phrase** : Clément ouvre un morceau dont la vidéo est un lien YouTube et la travaille avec la même barre, les mêmes gestes et les mêmes raccourcis qu'une vidéo locale (étape 4) : ralenti, boucle A-B, repères.

Cette fiche ne décrit que les **différences avec l'étape 4**. Tout ce qui n'est pas cité ici est inchangé (barre sombre sous l'image, tailles, couleurs, seuils de disposition, bulles, repères, textes, raccourcis).

## 1. Principe

- Le lecteur YouTube (API iframe) remplace `<video>` dans la zone image ; **la barre de transport est la même composante**, branchée sur l'API YouTube au lieu de l'élément `<video>`. Même place, même ordre, mêmes tailles.
- Iframe sans les commandes de YouTube : `controls=0`, `disablekb=1` (nos raccourcis seuls), `playsinline=1`, `rel=0`, `iv_load_policy=3` (pas d'annotations), `fs=0` (notre plein écran), hôte `www.youtube-nocookie.com`. Le script de l'API n'est chargé qu'à l'ouverture d'un morceau YouTube. Fond noir, l'iframe occupe toute la zone image (YouTube cadre lui-même la vidéo).
- Priorité inchangée (étape 3) : s'il y a une vidéo locale, elle passe avant le lien.
- Un `?t=42` (ou `&t=1m20s`) dans le lien sert de position de départ.

## 2. Ce qui change ou disparaît

| Commande (étape 4) | Avec YouTube |
|---|---|
| Toucher l'image = lecture/pause | Le toucher va au lecteur YouTube, qui lance ou arrête lui-même ; notre bouton suit l'état (`onStateChange`). Pas de calque par-dessus : il bloquerait le premier lancement sur iPad et le bouton « Ignorer » des publicités. |
| Vitesse (−, menu, +) | Mêmes trois commandes, mais les valeurs sont celles de `getAvailablePlaybackRates()` limitées à 100 % (en général **25 %, 50 %, 75 %, 100 %**). − / + passent à la valeur voisine de la liste ; mêmes raccourcis (−, +, ↓, ↑). Le menu ne propose que ces valeurs : jamais de valeur que YouTube arrondirait en silence. Si la liste ne contient que 100 %, les trois commandes restent visibles et grisées, `title` « Vitesse fixée par YouTube pour cette vidéo ». Hauteur conservée au ralenti par YouTube. |
| Hauteur | **Masquée** (bouton et bulle). L'iframe ne donne pas accès au son. |
| Image précédente / suivante | **Masquées.** `seekTo` se cale sur les images clés : un pas d'une image n'est pas fiable. |
| Barre de position, ⇤, −5 / +5 | Identiques, par `seekTo`. Pendant le glissement : `seekTo(t, false)` ; au lâcher : `seekTo(t, true)`. |
| Boucle A-B, ± Ajuster | Identiques. Surveillance de B par lecture de `getCurrentTime()` toutes les 100 ms pendant la lecture (pas de `requestVideoFrameCallback` à travers l'iframe) ; le retour à A peut déborder de 0,1 à 0,3 s et marquer un court chargement : accepté. B = fin : retour à A aussi sur l'état « terminé ». |
| Repères | Identiques (ce sont des temps), enregistrés avec le morceau comme à l'étape 4. |
| Plein écran | Identique : `requestFullscreen()` sur le panneau (iframe + barre). |
| Fin de vidéo sans boucle | YouTube peut afficher son écran de fin ; Lecture repart du début (`seekTo(0)` puis lecture). |

**Masquer plutôt que griser** (`hig-components-controls`, `hig-foundations` accessibilité) : à l'étape 4, on grise ce qui est **momentanément** indisponible (chargement, pas encore de boucle). Ici la hauteur et l'image par image ne seront **jamais** disponibles pour cette vidéo : un bouton gris laisserait croire qu'un réglage le débloque. Le reste de la barre ne bouge pas : la place libérée reste en bout de groupe, le bouton Lecture et la boucle gardent leur position dans leur groupe.

**Seuils de disposition inchangés** (800 et 480 px) même si la rangée est plus courte : à fenêtre égale, Clément retrouve la même disposition qu'avec une vidéo locale.

**Raccourcis sans effet** : `,` `.` `⌥←` `⌥→` annoncent « Image par image indisponible avec YouTube. » ; `⇧↑` `⇧↓` `⌥⇧↑` `⌥⇧↓` `H` annoncent « Hauteur indisponible avec YouTube. » (zone `aria-live` existante). Une réponse vaut mieux qu'une touche muette.

**Focus clavier** : un clic dans l'iframe lui donne le focus et nos raccourcis ne seraient plus reçus. Quand la fenêtre perd le focus au profit de l'iframe (`blur` sur `window` et `document.activeElement` = iframe), le focus revient au panneau vidéo (`tabIndex=-1`). Espace continue donc à faire lecture/pause sur Mac.

## 3. Ouvrir dans YouTube (secours discret)

Bouton icône 44 pt (carré avec flèche sortante, SVG au trait) **à droite de la barre du haut** de l'écran du morceau, loin des commandes de lecture : `<a>` vers le lien, nouvel onglet, avec la position courante (`t=<secondes>`) ; la lecture dans l'appli est mise en pause. Libellé « Ouvrir dans YouTube ». Présent seulement quand le lecteur YouTube est affiché (donc absent pendant tous les messages d'erreur, hors connexion compris, et de retour avec le lecteur). Pas de raccourci (action rare).

## 4. États

Dans la zone image, même emplacement que les messages de l'étape 3 (icône au trait, titre, texte secondaire). En erreur, la barre **disparaît** (rien à commander, règle de l'étape 4), et le lien « Ouvrir dans YouTube » est aussi affiché en clair dans le message.

| État | Détection | Affichage |
|---|---|---|
| Chargement | jusqu'à `onReady` et une durée > 0 | barre visible, commandes grisées, « –:–– » ; « Chargement… » au-delà de 0,5 s, **seulement jusqu'à `onReady`** : ensuite l'iframe montre sa propre image et son bouton, que le texte ne doit pas recouvrir |
| Hors connexion | `navigator.onLine === false` à l'ouverture, ou script de l'API qui ne se charge pas | « Hors connexion » / « La vidéo YouTube a besoin d'Internet. Elle se chargera dès le retour de la connexion. » ; nouvel essai automatique sur l'événement `online`. La tablature reste utilisable. |
| Lien invalide | pas d'identifiant de vidéo dans le lien, ou erreur 2 | « Lien YouTube invalide » / « Vérifiez le lien dans youtube.txt, puis réimportez le dossier. » |
| Vidéo introuvable | erreur 100 | « Vidéo introuvable » / « Elle a peut-être été supprimée ou rendue privée. » + « Ouvrir dans YouTube » |
| Intégration refusée | erreurs 101 et 150 | « Lecture impossible dans l'appli » / « Le propriétaire de cette vidéo n'autorise sa lecture que sur YouTube. » + « Ouvrir dans YouTube » |
| Autre erreur | erreur 5 | « Lecture impossible » / « YouTube n'a pas pu lire cette vidéo. » + « Ouvrir dans YouTube » |
| Publicité | non détectable de façon fiable par l'API | jouée dans l'iframe ; la barre reste, le temps ne bouge pas ; rien de plus |
| Coupure pendant la lecture | — | gérée par YouTube (chargement dans l'image) ; nos commandes restent |

## 5. Textes nouveaux

« Ouvrir dans YouTube », « Vitesse fixée par YouTube pour cette vidéo », « Image par image indisponible avec YouTube. », « Hauteur indisponible avec YouTube. », et les titres et messages du tableau ci-dessus. Le texte « Lecture dans l'appli bientôt disponible. » disparaît. Tous les autres libellés et annonces sont ceux de l'étape 4. Titre de l'iframe : « Vidéo YouTube » (`title`, lu par VoiceOver).

## 6. Règles HIG appliquées

- `hig-patterns` (playing video) : une seule façon de commander la lecture, quelle que soit la source ; (feedback) chaque raccourci répond, même indisponible ; (loading) chargement signalé seulement au-delà d'un court délai.
- `hig-components-controls` et `hig-components-menus` (pop-up buttons) : le menu de vitesse ne propose que des valeurs réellement applicables ; commandes définitivement sans objet masquées, momentanément indisponibles grisées.
- `hig-foundations` (writing) : messages d'erreur qui disent ce qui se passe et quoi faire, sans code d'erreur ; (accessibility) libellés, annonces, titre de l'iframe.
- `hig-inputs` (keyboards, touch) : mêmes raccourcis qu'à l'étape 4, focus rendu à l'appli après un clic dans l'iframe ; cibles de 44 pt ; aucun geste maison sur l'image.
- `hig-platforms` (iPadOS) : lecture en ligne (`playsinline`), pas de plein écran natif qui ferait perdre la barre.

## 7. À vérifier sur l'appareil

Sur iPad, que `playVideo()` lancé par notre bouton démarre bien la première lecture (sinon : premier lancement par le bouton de YouTube sur l'image, puis notre barre). Qu'un toucher sur l'image avec `controls=0` met bien en pause ; sinon, plan B : calque de toucher posé **après** la première lecture. Retour du focus après un clic dans l'iframe (Safari Mac). Plein écran du panneau avec une iframe dedans. Précision de la boucle à 25 %.

## 8. Écarté

Vitesses hors de la liste de YouTube, hauteur, image par image, détection des publicités, lecture hors connexion (impossible avec YouTube), téléchargement de la vidéo, recherche ou choix de vidéo dans l'appli, choix de la qualité (laissé à YouTube).

## 9. Décisions à faire valider par Clément

1. Même barre et mêmes raccourcis ; hauteur et image par image **masquées** (pas grisées) avec YouTube.
2. Vitesse : mêmes −, menu, + mais limités aux valeurs de YouTube (en général 25, 50, 75, 100 %).
3. Toucher l'image laissé au lecteur YouTube (pas de calque), notre bouton suit.
4. « Ouvrir dans YouTube » en bouton icône dans la barre du haut, à la position courante.
5. Seuils de disposition identiques à la vidéo locale.
