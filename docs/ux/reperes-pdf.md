# Fiche : repères sur la tablature PDF (liés à la vidéo) et marque-page « Arrêté ici »

**En une phrase** : Clément pose sur le PDF les mêmes repères que sur la vidéo (toucher l'un fait sauter l'autre au même passage), et un marque-page « Arrêté ici » qui retient où il en est dans l'apprentissage.

Statut : **validé par Clément le 13 décembre 2026** (toutes les recommandations de la section 9 acceptées), puis réalisé. Les écarts de réalisation sont notés en section 10.

## 1. Ce que fait l'utilisateur

1. Sur la vidéo, il a déjà ses repères (⚑, touche M) : « Intro », « Couplet », « Solo »…
2. Dans la bulle **Repères** de la vidéo, en mode **Modifier**, chaque repère a un bouton **Placer sur la tablature**. Il le touche, la bulle se ferme, une bande en haut du PDF dit : « Touchez la tablature à l'endroit du repère 2 « Couplet ». » (bouton **Annuler**). Il touche la ligne de tablature voulue : un petit drapeau numéroté **2** apparaît dans la marge gauche, à cette hauteur.
3. Ensuite, dans un sens comme dans l'autre :
   - **toucher le drapeau 2 sur le PDF** : la vidéo saute au repère 2 (comme toucher le repère dans la bulle) ;
   - **sauter au repère 2 sur la vidéo** (bulle, touche 2, P, S) : le PDF défile pour mettre le drapeau 2 vers le haut de la vue (au tiers).
4. Pour noter où il s'est arrêté : bouton **marque-page** dans la barre du PDF, puis il touche l'endroit. Un ruban bleu « Arrêté ici » apparaît dans la marge. À la prochaine ouverture du morceau, le PDF s'ouvre directement à cet endroit.
5. Ça marche aussi sans vidéo : un morceau PDF seul a son marque-page « Arrêté ici » (les drapeaux numérotés, eux, n'existent que s'il y a des repères vidéo).

## 2. Décisions proposées

### Données : rien de nouveau à sauvegarder à part, tout passe par les champs existants

- **Repère lié** : le repère vidéo existant reçoit une position facultative par tablature PDF.

  ```ts
  interface Marker {
    time: number
    name?: string
    tabs?: Record<string, { page: number; at: number }> // par nom de fichier PDF ; page à partir de 0, at = hauteur dans la page (0 à 1)
  }
  ```

  Une seule liste de repères, donc un seul numéro et un seul nom pour la vidéo et le PDF : impossible qu'ils divergent. Renommer, décaler (±0,1 s) ou supprimer un repère vidéo vaut aussi pour son drapeau.
  Par nom de fichier : si le morceau a deux PDF (« Tab », « Solo »), chaque PDF a sa propre position pour le même repère.

- **Marque-page « Arrêté ici »** : un par PDF, rangé avec les réglages du lecteur PDF, à côté du zoom déjà enregistré :

  ```ts
  settings['Morceau.pdf'] = { zoom: 1.25, stop: { page: 2, at: 0.4 } }
  ```

- **Position** : page + hauteur dans la page, comme le calcul `pointAt` / `yOf` déjà utilisé par le zoom (`src/pdf.ts`). Elle reste juste quand on zoome, qu'on tourne l'iPad ou qu'on déplace la séparation. Pas de position horizontale : une ligne de tablature fait toute la largeur.

- **Sauvegarde et synchro** : `markers` et `settings` font déjà partie de `backupFields` (`src/backup.ts`), donc du fichier de sauvegarde **et** du gist de synchro, sans aucune modification de `backup.ts` ni de `sync.ts`. L'écriture passe par `updateSong`, qui marque déjà le morceau « modifié » pour la bannière de sauvegarde et la synchro.
- **Réimport** : repères et réglages sont déjà gardés. Si le PDF est renommé, ses positions restent sous l'ancien nom (sans effet) : il faut replacer les drapeaux. Si le PDF est remplacé par une version mise en page autrement, les drapeaux peuvent tomber à côté : on les replace.
- **Aucune nouvelle dépendance.**

### Liaison entre les deux lecteurs (dans `SongView`)

- `PlayerControl` (déjà passé au lecteur YouTube) est étendu à la vidéo locale et reçoit `goToMarker(i)` ; le PDF l'appelle quand on touche un drapeau.
- Le lecteur vidéo prévient `SongView` quand on saute à un repère (`onMarkerJump(i)`) ; `SongView` le transmet au PDF, qui défile.
- Les repères vivent aujourd'hui dans l'état du lecteur vidéo ; ils remontent dans `SongView` pour être partagés avec le PDF (une seule source).
- Guitar Pro : non concerné (alphaTab a déjà son propre curseur qui suit sa lecture audio).

## 3. Disposition

- **Drapeau de repère** : pastille ronde de 22 pt avec le numéro (même style que `marker-number` dans la bulle Repères), collée au bord gauche de la page, centrée sur la hauteur du repère, avec un trait fin horizontal de 24 pt vers la page. **Zone de toucher 44 × 44 pt** (pastille plus marge invisible). Le repère en cours de lecture (section actuelle de la vidéo) est rempli de la couleur d'accent, les autres sont en gris.
- **Ruban « Arrêté ici »** : forme de marque-page (signet) de couleur orange système, au bord droit de la page, pour ne jamais se confondre avec les drapeaux à gauche. Toucher le ruban ouvre une petite bulle : **Déplacer** / **Retirer**.
- **Barre du PDF** : un bouton de plus, icône signet (SF Symbol `bookmark` redessiné au trait), après les flèches de page. `aria-label` « Marque-page Arrêté ici ». Rempli quand un marque-page existe.
- **Bande de placement** (en mode placement) : en haut du panneau PDF, fond translucide, texte + bouton **Annuler** (Échap aussi). Le curseur devient une croix sur Mac. Un toucher place et quitte le mode ; on peut faire défiler et zoomer avant de toucher.
- **Bulle Repères de la vidéo**, mode Modifier : nouveau bouton icône « épingle » par ligne, `aria-label` « Placer le repère 2 sur la tablature ». Si le repère est déjà placé, le bouton est rempli et propose **Déplacer** ou **Retirer de la tablature**. Le bouton n'apparaît que si le morceau a un PDF affiché.

## 4. Clavier et accessibilité

- Les drapeaux et le ruban sont de vrais `<button>` : « Repère 2, Couplet, page 3 », « Arrêté ici, page 5 ». Dans l'ordre de tabulation, après la barre du PDF.
- Les touches existantes 1…9, P et S de la vidéo font aussi défiler le PDF (puisque le PDF suit chaque saut).
- Touche **B** (marque-page) : place « Arrêté ici » à la ligne en haut de la vue, sans passer par le mode placement. Pratique au clavier, et sans viser.
- Annonces VoiceOver : « Repère 2 placé page 3. », « Arrêté ici, page 5. », « Marque-page retiré. »
- `prefers-reduced-motion` : le défilement automatique est instantané au lieu d'être animé (comme `move` aujourd'hui).

## 5. États et textes

- Placement : « Touchez la tablature à l'endroit du repère 2 « Couplet ». » / « Touchez l'endroit où vous vous êtes arrêté. »
- Échec d'enregistrement : même message que pour les repères aujourd'hui (« Repères non enregistrés. »), le drapeau reste utilisable pendant la séance.
- Repère placé sur une page qui n'existe plus (PDF remplacé, plus court) : le drapeau n'est pas affiché, rien d'autre.

## 6. Tests attendus

- Fonctions pures (`player.ts` / `pdf.ts`) : placer un repère sur un PDF (crée `tabs`, remplace la position existante, ne touche pas les autres PDF) ; retirer ; une position hors des pages est ignorée ; défilement cible = `yOf` − un tiers de la vue, borné en haut et en bas.
- `addMarker`, `nudgeMarker`, renommage : la position PDF d'un repère est conservée.
- Sauvegarde : un repère avec `tabs` et un `stop` survivent à `buildBackup` → `parseBackup` → `applyBackup`.
- Composant : toucher un drapeau appelle `goToMarker` ; un saut vidéo fait défiler le PDF.

## 7. Découpage proposé

1. **Marque-page « Arrêté ici »** seul (PDF uniquement, aucune liaison) : petit, utile tout de suite, même sans vidéo.
2. **Drapeaux liés aux repères vidéo** : placement, toucher → vidéo, saut vidéo → PDF.
3. (Facultatif, voir point 9.c) Suivi automatique pendant la lecture.

## 8. Règles HIG appliquées

Cibles de 44 pt ; une action = un geste (toucher pour aller, toucher pour placer) ; mode de placement toujours annulable et clairement signalé ; couleurs système (accent pour les repères, orange pour le marque-page) qui suivent le mode sombre ; pas d'alerte modale.

## 9. Points à trancher par Clément

a. **Une seule liste de repères pour la vidéo et le PDF** (proposé), plutôt que des repères PDF indépendants. Conséquence : un drapeau numéroté sur le PDF n'existe que s'il existe sur la vidéo. Pour un PDF sans vidéo, seul le marque-page « Arrêté ici » est disponible. *Recommandé : oui.*

b. **Ouvrir le PDF directement au marque-page** « Arrêté ici » (proposé), plutôt qu'en haut avec un bouton « Reprendre ». *Recommandé : ouvrir au marque-page.*

c. **Suivi automatique** : pendant la lecture, quand la vidéo **passe** un repère placé, le PDF défile tout seul jusqu'au drapeau (sauf si Clément a fait défiler le PDF à la main dans les 5 dernières secondes). Ce n'est pas un défilement continu, seulement un saut de section en section. *Recommandé : oui, en 3e tranche, avec un interrupteur dans la barre du PDF.*

d. **Un seul marque-page par PDF** (proposé), plutôt que plusieurs. *Recommandé : un seul ; s'il en faut plus, ce sont des repères.*

e. **Montrer « Arrêté page 5 » dans la bibliothèque**, sous le nom du morceau. *Recommandé : non pour l'instant (la ligne affiche déjà l'état et « Joué il y a… »).*

## 10. Écarts de réalisation (13 décembre 2026)

- **Touche I** (« Arrêté **i**ci ») au lieu de B : B pose déjà la fin de boucle de la vidéo.
- **Ruban bleu** (`#007aff`, comme le bouton signet de la barre) au lieu d'orange : l'accent de l'appli est déjà orange, celui des drapeaux.
- **Pas de bulle sur le ruban** : on le déplace ou on le retire avec le bouton signet de la barre. La bande de placement propose alors **Retirer** à côté d'**Annuler**. Même chose pour un repère déjà placé : son épingle (remplie) rouvre la bande, avec **Retirer**.
- **Drapeau sans trait horizontal** : la pastille seule suffit à l'écran.
- **Suivi automatique** : bouton « Suivre la vidéo » (icône de lien) dans la barre du PDF, affiché seulement quand ce PDF a au moins un drapeau ; activé par défaut, enregistré avec les réglages du PDF (`follow: false` quand on le coupe).
- **Point précis (demande de Clément, 13 décembre)** : le toucher retient aussi la position horizontale (`x`, de 0 à 1) pour viser une mesure ou une note, pas seulement la ligne. Le drapeau devient une épingle numérotée dont la pointe touche le point (sans cacher la note), et le signet « Arrêté ici » pose sa pointe au même endroit. Zoomé, le saut ramène aussi la mesure au milieu de la largeur. Un point sans `x` (posé avec la touche I) reste dans la marge, comme avant.
