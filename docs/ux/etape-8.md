# Fiche UX, étape 8 : réglages par morceau

**En une phrase** : Clément rouvre un morceau et le retrouve exactement comme il l'a laissé (même tablature, même séparation, même vitesse, même boucle, même hauteur, mêmes pistes, même taille), prêt à jouer d'un seul toucher sur Lecture.

Pas de nouvel écran, pas de nouveau bouton, pas de nouveau raccourci.

## 1. Ce qui est retenu, par morceau

| Réglage | Retenu | Clé |
|---|---|---|
| Séparation côte à côte et l'une sous l'autre (les deux valeurs) | oui | morceau |
| Tablature choisie | oui, **par nom de fichier** (l'index change au réimport) | morceau |
| Vidéo locale : vitesse, hauteur (demi-tons, cents), A, B, boucle active ou non | oui | fichier vidéo |
| YouTube : vitesse, A, B, boucle active ou non | oui | `youtube.txt` |
| Guitar Pro : tempo %, A, B (mesures), boucle active ou non, piste affichée, muet / solo, taille | oui | fichier .gp |
| PDF : zoom | oui (lisible à un mètre, il le règle une fois) | fichier .pdf |
| Repères vidéo | déjà retenus (étape 4), inchangés | morceau |

Les réglages d'un lecteur sont rangés **par fichier** dans le `Song` (IndexedDB, comme `markers`) : chaque tablature garde les siens, et un fichier retiré emporte les siens. Le réimport les conserve (comme `markers` dans `importedSong`) et supprime ceux des fichiers disparus.

**Non retenus, volontairement** :
- **Position de lecture** (temps vidéo, mesure Guitar Pro, page et défilement PDF) : on reprend un morceau pour le retravailler, pas pour finir une écoute. Seule exception, la boucle (ci-dessous).
- **Lecture en cours** : rien ne démarre seul (Safari l'interdit avec le son, et une guitare qui part sans prévenir surprend).
- Plein écran, bulles ouvertes, lecteur actif, erreurs : état de séance.
- La séparation commune (`localStorage` `split-side` / `split-stacked`) n'est plus lue : un morceau jamais réglé part de 50 % / 40 %.

## 2. Retour à l'ouverture

- **Tout est en place au premier affichage**, sans animation, sans message, sans annonce VoiceOver : les commandes montrent directement « 75 % », le bouton Hauteur orange, A et B posés. Pas de passage visible par 100 % (valeurs initiales de l'état, pas un effet après coup). Les repères A / B sur la piste vidéo apparaissent quand la durée est connue, comme aujourd'hui.
- **Boucle remise telle qu'elle était** : active si elle l'était, désactivée (A et B en gris) sinon. **Boucle active : la position de départ est A** (vidéo : `currentTime = A`, YouTube : `start = A` ; Guitar Pro : curseur sur la mesure A, partition défilée jusqu'à elle). Un toucher sur Lecture joue le passage travaillé, sans l'intro. Sinon, départ au début.
- **Hauteur ≠ 0** : appliquée au chargement ; le son passe par SoundTouch dès le premier Lecture (le contexte audio est relancé dans ce geste, `togglePlay`). À vérifier sur iPad : le premier Lecture doit sonner, à la bonne hauteur.
- **Enregistrement** : à chaque changement discret (vitesse, A, B, boucle, hauteur, piste, muet / solo, taille, tablature), en fin de geste pour la séparation et le pincement. Jamais à chaque image. Un seul chemin d'écriture qui fusionne dans le même `Song` (sinon un enregistrement de repères effacerait un réglage, et l'inverse). Échec d'écriture : silencieux, les réglages restent valables pendant la séance (perte sans gravité, contrairement aux repères).

## 3. Réglage qui ne correspond plus

Une fonction pure, testée, valide les réglages au moment de les appliquer ; tout ce qui ne colle pas est **ignoré en silence** et remplacé par la valeur par défaut.

- Tablature retirée au réimport : première tablature.
- Vitesse absente de la liste (YouTube propose moins de vitesses) : la plus proche disponible.
- Vidéo : boucle dont B dépasse la durée (vidéo réexportée plus courte) : boucle effacée.
- Guitar Pro : boucle au-delà du nombre de mesures : effacée ; piste inexistante : `defaultTrack` ; tableau muet / solo d'une autre longueur que la liste des pistes : ignoré (tout joue).
- Séparation, zoom, taille, hauteur hors bornes : ramenés dans les bornes (`clampSplit`, `clampZoom`, `stepScale`, `stepSemitones`, `stepCents`).

## 4. Revenir aux réglages par défaut

**Pas de bouton « Réinitialiser »** : chaque réglage a déjà son retour visible et en un geste : menu de vitesse (100 %), « Hauteur d'origine » (H), « Effacer la boucle » (⌫), double toucher sur le séparateur, « Largeur » (⌘0) pour le PDF, − / + de taille. Ce qui change le son (vitesse, hauteur) est toujours affiché, on ne peut pas l'oublier. « Tout effacer » de la bibliothèque efface aussi les réglages.

## 5. États

Chargement, vide, erreur, hors connexion : inchangés (les réglages arrivent avec le morceau, déjà chargé). Textes : aucun nouveau.

## 6. Règles HIG appliquées

- `hig-patterns` (feedback, loading) : restauration sans bruit ; on ne signale que ce qui demande une action, ici rien.
- `hig-foundations` (motion, accessibility) : aucun mouvement à l'ouverture, aucune annonce superflue ; l'état restauré se lit dans les libellés des commandes.
- `hig-platforms` (iPadOS, macOS) : l'appli reprend là où l'utilisateur l'a laissée ; même comportement sur les deux, chaque appareil gardant sa bibliothèque.
- `hig-components-controls` : chaque réglage garde sa propre remise à zéro, pas de commande globale en plus.

## 7. À faire valider par Clément

1. Tout est retenu sauf la position de lecture ; une boucle active fait partir de A.
2. La séparation devient propre à chaque morceau ; un morceau jamais réglé part de 50 % / 40 %.
3. La hauteur transposée est retenue (bouton orange visible dès l'ouverture).
4. Aucun bouton « Réinitialiser ».
