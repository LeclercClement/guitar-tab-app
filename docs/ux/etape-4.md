# Fiche UX, étape 4 : lecteur vidéo de travail

**En une phrase** : guitare en main, Clément lance la vidéo, la ralentit, pose A puis B d'un toucher chacun sur le passage à travailler et le laisse tourner en boucle, ou avance image par image pour voir un doigté. Il peut aussi transposer le son pour jouer avec ou sans capo, et marquer d'un toucher les passages (« Intro », « Solo ») pour y revenir ou les boucler.

## 1. Principe

- Les contrôles natifs (`controls`) disparaissent : une **barre de transport** maison, **sous** la vidéo, dans le panneau vidéo. Elle ne recouvre jamais l'image (le manche reste visible), elle ne se masque jamais, elle ne bouge jamais : mêmes boutons au même endroit, en lecture comme en pause. Un bouton indisponible est grisé (`disabled`), jamais retiré.
- **Toucher l'image** (ou cliquer dessus) = lecture/pause. C'est la plus grande cible de l'écran : utilisable sans viser, à un mètre.
- La barre est **toujours sombre** (`color-scheme: dark` sur le panneau, fond `#1c1c1e`, texte blanc, accent `#4da3ff`), comme les lecteurs Apple, en mode clair comme en mode sombre. `<select>` et `<input type="range">` prennent ainsi l'aspect sombre natif.
- Couleur de la boucle : **jaune système** `#ffd60a` (repère des zones de cycle chez Apple), distincte du bleu de la position. Hauteur modifiée : **orange système** `#ff9f0a`. Repères (marque-pages) : traits **blancs** numérotés, sous la piste. Dans cette fiche, A et B sont les « bornes » de la boucle ; « repère » désigne un marque-page.

## 2. Disposition (selon la largeur du panneau, par `@container`)

```
Panneau ≥ 800 px (portrait iPad 10,9 pouces et plus, vidéo seule, Mac si le panneau dépasse 800 px) : une rangée de commandes
┌──────────────────────────────────────────────────────────────┐
│                        VIDÉO (contain)                       │  le reste de la hauteur
├──────────────────────────────────────────────────────────────┤
│ 1:23 ━━━━━━━━━━[A▒▒▒▒▒▒▒●▒▒▒B]━━━━━━|━━━━━━━━━━━  4:05 [⚑+][☰] │  44 pt
│ [−][75 % ▾][+][♮]   [⇤][−5]  (▶)  [+5][◁|][|▷]    [A][B][⟲][±][⛶] │  64 pt
└──────────────────────────────────────────────────────────────┘
   vitesse, hauteur [♮] (gauche)  transport (centre)   boucle (droite)

Panneau < 800 px (côte à côte à 50 % sur iPad paysage et sur Mac 1440 px, iPad mini portrait, Split View) : deux rangées. Seuil mesuré : la rangée unique demande 796 px (226 + 310 + 228 + écarts et marges)
│ 1:23 ━━━━[A▒▒●▒B]━━|━━━━ 4:05 [⚑+][☰] │  44 pt
│      [⇤][−5]  (▶)  [+5][◁|][|▷]        │  64 pt, centrée
│ [−][75 % ▾][+][♮]     [A][B][⟲][±][⛶] │  44 pt
```

- Hauteur de barre : 124 pt (une rangée) ou 168 pt (deux), plus 8 pt de marges. La barre ne rétrécit jamais ; la vidéo prend ce qui reste. Si le séparateur réduit le panneau à 25 %, l'image devient petite, mais les commandes restent entières.
- Panneau étroit (< 480 px, ex. séparateur à 25 % ; la seconde rangée demande 478 px) : on retire dans cet ordre **image par image** (restent au clavier), **plein écran**, puis **− / + de vitesse** (le menu et le bouton Hauteur restent). Sous 340 px (séparateur à 25 % sur iPad paysage : 295 px), vitesse + Hauteur et la boucle passent sur deux rangées (barre de 212 pt) : accepté, l'image est alors limitée par la largeur et ne perd rien. Jamais de débordement caché.
- **Repères dans la rangée de position** (à droite de la durée) : ils ne prennent que de la longueur de piste, aucun seuil de rangées ne change. Sous 480 px, la durée « 4:05 » est masquée (elle reste dans `aria-valuetext`) : à 295 px la piste garde ~130 px.
- Portrait : inchangé (vidéo en haut, 40 %). Vidéo seule : le panneau prend tout l'écran, barre en bas.
- Temps en `font-variant-numeric: tabular-nums`, largeur fixe (`min-width: 4ch`) : rien ne bouge quand les chiffres changent.

## 3. Commandes

| Commande | Rôle | Taille | Clavier (Mac) |
|---|---|---|---|
| **Lecture / Pause** (▶ / ❚❚, disque blanc, icône noire) | lance ou arrête ; aussi toucher l'image | 64 × 64 pt, au centre | Espace |
| **⇤ Retour** | revient à A si la boucle est active, sinon au début | 44 pt | 0 ou Début (fn ←) |
| **−5 / +5** (texte « 5 » dans une flèche circulaire) | recule / avance de 5 s | 44 pt | ← / → (⇧← / ⇧→ : 1 s) |
| **Image précédente / suivante** (◁\| \|▷) | met en pause si besoin, puis recule / avance d'une image | 44 pt | , et . ou ⌥← / ⌥→ (le `.` demande ⇧ sur AZERTY) |
| **Barre de position** (`<input type="range">`) | glisser ou toucher pour se placer ; zone A-B dessinée en jaune sur la piste, bornes A et B | piste 4 pt, pouce 20 pt, zone de saisie 44 pt de haut sur toute la largeur | Tab puis ← / → (5 s) |
| **Vitesse −  /  +** | pas de 5 % | 44 pt | − / + (ou =), ↓ / ↑ |
| **Menu vitesse** (`<select>` natif, affiche « 75 % ») | 25 à 100 % par pas de 5 (16 valeurs) : saut direct à une valeur | 44 pt de haut, 80 pt de large | Tab |
| **A** / **B** | pose le début / la fin de boucle à la position courante, en lecture comme en pause ; fond jaune 25 % quand posé | 44 pt | A / B |
| **⟲ Boucle** | active / désactive (`aria-pressed`) ; s'active tout seul quand B est posé | 44 pt | L |
| **± Ajuster** | ouvre une bulle (`popover`, sous ancrage CSS, au-dessus de la barre) : « A 1:23,4 [−] [+] », « B 1:31,0 [−] [+] » (pas de 0,1 s, boutons 44 pt), bouton « Effacer la boucle » en rouge. La lecture continue pendant le réglage ; toucher ailleurs ou Échap la ferme. Grisé sans A | 44 pt | ⌫ : effacer la boucle |
| **Hauteur** (52 × 44 pt, largeur fixe) | ouvre la bulle Hauteur (section 3 bis). À 0 : icône diapason blanche. Sinon : la valeur en texte (« +2 », « −1 », « −0,3 » avec réglage fin), orange sur fond orange 25 % | 52 × 44 pt, en bout du groupe vitesse | ⇧↑ / ⇧↓ : ± 1 demi-ton ; ⌥⇧↑ / ⌥⇧↓ : ± 5 cents ; H : hauteur d'origine |
| **⚑+ Poser un repère** (drapeau + « + ») | pose un repère à la position courante, en lecture comme en pause (section 3 ter) | 44 pt, bout droit de la rangée de position | M |
| **☰ Repères** | ouvre la bulle Repères : aller, boucler, renommer, supprimer | 44 pt, à droite de ⚑+ | 1…9 : aller au repère n ; ⌥1…⌥9 : boucler la section n ; P / S : précédent / suivant |
| **⛶ Plein écran** | `requestFullscreen()` sur le **panneau vidéo** (vidéo + barre), pas sur `<video>` | 44 pt | F ; Échap pour quitter |

**Boucle (fonction pure, testée)** : A et B sont toujours rangés et séparés d'au moins 0,5 s. Poser A après B (ou B avant A) échange les deux, le toucher n'est jamais perdu. Poser B trop près de A : B = A + 0,5 s. Poser B sans A : A = 0. Boucle active : dès que la position atteint B (ou la fin de la vidéo), retour à A, lecture continue. On peut se placer avant A (pour prendre de l'élan) : la lecture rejoint la boucle. Se placer après B renvoie à A ; pour sortir, on désactive la boucle (L). Désactivée, A et B restent affichés en gris.
**Sans boucle, à la fin** : pause sur la dernière image ; Lecture repart du début.
**Vitesse** : `preservesPitch = true` posé explicitement, 100 % à l'ouverture d'un morceau (mémoire par morceau : étape 8). Pas au-delà de 100 % (ROADMAP).
**Plein écran** : bouton présent seulement si `document.fullscreenEnabled` (sinon absent, et la barre n'est pas décalée : il est en bout de groupe). Safari Mac : OK. Safari iPad : l'API marche sur un élément ; dans l'appli installée sur l'écran d'accueil, si elle est refusée, le bouton n'apparaît pas : l'appli n'a déjà plus la barre de Safari, et le séparateur agrandit la vidéo jusqu'à 75 %. En plein écran, marges `env(safe-area-inset-*)` autour de la barre. Le double toucher sur l'image ne fait rien (pas de plein écran natif, qui perdrait nos commandes).
**Raccourcis** : ↑ / ↓ sans ⇧ restent à la vitesse ; avec ⇧ ou ⌥⇧, à la hauteur (mêmes touches sur AZERTY et QWERTY). Un seul écouteur sur `window`. Ignorés si ⌘ ou ⌃ est enfoncé (Safari garde ⌘←, ⌘[, ⌘+…), si le focus est dans un champ texte ou un `<select>`, ou si l'événement est déjà traité (`defaultPrevented` : le séparateur garde ses flèches, Début, Fin, Entrée quand il a le focus). Espace fait toujours lecture/pause, même si un bouton de la barre a le focus (les boutons s'activent avec Entrée) ; sinon, après un clic sur A, Espace reposerait A. Chaque raccourci figure dans le `title` du bouton : « Lecture (Espace) ». Échap : ferme la bulle ouverte, sinon quitte le plein écran, sinon retour à la liste (comportement de l'étape 3).
**Image par image** : durée d'une image estimée avec `requestVideoFrameCallback` (écart de `mediaTime` entre deux images présentées), sinon 1/30 s. Le même rappel sert à surveiller B à chaque image (`timeupdate` ne passe que 4 fois par seconde : la boucle déborderait jusqu'à 250 ms).

### 3 bis. Hauteur (transposition)

Bulle non modale (`popover`, comme « ± », ancrée au-dessus de la barre, **à gauche**), une seule ouverte à la fois. La lecture continue : on règle en écoutant.

```
┌ Hauteur ──────────────── [Hauteur d'origine] ┐
│  [−]       +2 demi-tons        [+]           │  44 pt
│  Comme un capo en case 2, ou pour jouer…     │  aide, gris clair, 13 pt
│  Réglage fin   [−]  +15 cents  [+]           │  44 pt
└──────────────────────────────────────────────┘
```

- **Plage** : −12 à +12 demi-tons, pas de 1 (au-delà d'une octave le son se dégrade et la guitare n'en a pas besoin). Boutons grisés aux bornes.
- **Réglage fin** : −50 à +50 cents, pas de 5. Sert à se caler sur une vidéo enregistrée un peu haut ou bas, ou accordée en 432 Hz (−32 cents ≈ −30). Ligne secondaire, sous l'aide.
- **Affichage** : signe toujours écrit (« +2 », « −1 », « 0 »), vrai signe moins `−`, chiffres tabulaires. Dans la barre, le total en demi-tons, au dixième s'il y a des cents (« −0,3 » pour −30 cents, « +2,2 » pour +2 et +15 cents ; 5 caractères au plus) ; la valeur exacte est dans la bulle et dans l'`aria-label`.
- **Aide** (32 caractères de large au plus, sur plusieurs lignes, change avec la valeur, sans tenir compte des cents) : 0 → « Son d'origine » ; +n → « Comme un capo en case n, ou pour jouer en accordage standard une vidéo accordée n demi-ton(s) plus bas » ; −n → « Pour jouer sans capo une vidéo jouée avec un capo en case n, ou avec une guitare accordée n demi-ton(s) plus bas ». Vérifié : vidéo en mi♭, guitare en standard → +1.
- **Remise à 0 en un geste** : « Hauteur d'origine » (en haut à droite, grisé à 0) remet demi-tons **et** cents à 0 ; au clavier, H. Au toucher : un toucher bulle ouverte, deux sinon (comme le menu de vitesse).
- **État visible** : bouton orange tant que la hauteur ≠ 0, même bulle fermée ; on ne peut pas oublier qu'on a transposé. 0 à l'ouverture d'un morceau (mémoire : étape 8).
- **Indépendante de la vitesse** : ralentir ne change pas la hauteur, transposer ne change pas la vitesse.
- **Premier changement** : branchement du son (quelques dizaines de ms, sans indicateur). Ensuite le son peut avoir ~0,1 s de retard sur l'image : acceptable pour jouer ; l'image par image n'est pas touchée.
- **Échec** (AudioWorklet indisponible) : hauteur ramenée à 0, message dans la bulle « Changement de hauteur indisponible sur cet appareil. », bouton Hauteur grisé ensuite avec ce texte en `title`. La vidéo et le son d'origine continuent.

### 3 ter. Marque-pages (repères)

Comme les marqueurs de Transcribe! ou les sections d'Anytune, en plus simple : un repère = un instant + un nom facultatif. Ils découpent la vidéo en **sections** (d'un repère au suivant, le dernier jusqu'à la fin).

```
┌ Repères ─────────────────────── [Modifier] ┐   bulle ancrée au-dessus de ☰, à droite
│ 1  Intro                0:12        [⟲]   │   rangée = bouton « aller » + bouton boucler, 44 pt
│ 2  Couplet              0:41        [⟲]   │   section en cours : fond blanc 12 %
│ 3  1:23                             [⟲]   │   sans nom : le temps tient lieu de nom
└────────────────────────────────────────────┘
Mode Modifier :  [Intro_________] [−] 0:12,3 [+] [Supprimer]   (champ, ±0,1 s, rouge)
```

- **Poser** (⚑+, M) : un toucher, sans ouvrir la bulle, la lecture continue. Trié par temps, numéroté dans l'ordre (les numéros suivent l'ordre, pas la date de création). À moins de 0,5 s d'un repère existant : rien n'est ajouté, annonce « Repère 2 déjà à cet endroit. ». Pas de nom par défaut : sans nom, la liste affiche le temps (« Repère 3 » n'apprendrait rien et deviendrait faux après une insertion).
- **Sur la piste** : trait blanc 2 × 12 pt et numéro 11 pt gras **sous** la piste (A et B sont au-dessus : pas de chevauchement), blanc à 70 % (contraste 9:1), `aria-hidden`, **non touchables** (`pointer-events: none`) : sur une piste de 4 pt, deux repères proches ne peuvent pas avoir chacun 44 pt, et la piste doit rester glissable partout.
- **Aller** : toucher la rangée (toute sa largeur, hors ⟲) place la vidéo sur le repère ; lecture ou pause inchangée. La bulle **reste ouverte** (le toucher est dedans) : on enchaîne les sauts d'un toucher chacun. Au clavier : 1…9 par `event.code` (`Digit1`…`Digit9`, `Numpad1`…`Numpad9`), avec ou sans ⇧, donc identiques en AZERTY (& é " ' ( § è ! ç) et en QWERTY ; `Digit0` reste ⇤ Retour. Au-delà de 9 repères : liste et P / S seulement.
- **Précédent / suivant** (P / S, clavier seulement : la liste ouverte fait mieux au toucher) : précédent = dernier repère antérieur à la position − 1 s (comme un lecteur de CD : on peut réécouter la section qu'on vient d'entamer), à défaut le début ; suivant = premier repère après la position, à défaut rien (annonce « Aucun repère après. »).
- **Boucler une section** (⟲ de la rangée, ⌥1…⌥9) : A = ce repère, B = le suivant (ou la fin), boucle activée, retour à A, lecture inchangée. Le réglage fin « ± » s'applique ensuite comme d'habitude. C'est la façon rapide de travailler un passage : deux touchers au lieu de se placer, A, se placer, B.
- **Aller hors de la boucle active** (avant A ou après B, depuis un repère ou P / S) : la boucle est désactivée (bornes conservées, en gris), annonce « Boucle désactivée. ». Sinon la règle « après B → retour à A » rendrait le saut inopérant.
- **Modifier** (bouton texte en haut à droite, devient « OK ») : par rangée, champ nom (`<input type="text">`, 30 caractères, texte indicatif = le temps, `enterkeyhint="done"`), − / + 0,1 s (corrige le retard du toucher, ~0,2 s), « Supprimer » en rouge `#ff453a`, sans confirmation (geste explicite en mode Modifier, annoncé). Échap ou toucher ailleurs ferme la bulle et quitte le mode. Les raccourcis à une lettre sont ignorés dans le champ (règle existante).
- **Nombre** : pas de limite ; la liste défile au-delà de la hauteur disponible (`max-height`, `overflow: auto`).
- **Enregistrement** : les repères sont gardés **avec le morceau** dans IndexedDB (champ `markers: { time, name }[]` du `Song`, `saveSong` à chaque changement), pas seulement en mémoire. Le réimport doit les conserver (aujourd'hui `App.tsx` recrée le `Song` et les effacerait). Vitesse, boucle et hauteur restent non mémorisées (étape 8). « Tout effacer » les efface avec le reste.
- **Logique pure, testée** : ajout trié avec écart minimal de 0,5 s, section en cours, précédent / suivant, bornes d'une section.

## 4. États

- **Chargement** : barre visible tout de suite, commandes grisées (Hauteur, ⚑+ et ☰ compris), temps « –:–– » ; « Chargement… » sur l'image au-delà de 0,5 s (existant).
- **Erreur / fichier introuvable** : message de l'étape 3 à la place de la vidéo **et** de la barre (rien à commander).
- **Pas de vidéo locale, lien YouTube** : emplacement de l'étape 3, inchangé (étape 5).
- **Hors connexion** : rien de particulier, la vidéo est sur l'appareil.
- **Aucun repère** : ☰ reste actif ; la bulle affiche « Aucun repère. Touchez ⚑ pendant la lecture pour marquer un passage (touche M). », « Modifier » grisé.
- **Échec d'enregistrement des repères** : ils restent utilisables pendant la séance ; dans la bulle, en rouge : « Repères non enregistrés : ils seront perdus à la fermeture. » (et annoncé).

## 5. Textes et accessibilité

- Libellés : « Lecture » / « Pause » (le libellé change, pas d'`aria-pressed`), « Reculer de 5 secondes », « Avancer de 5 secondes », « Image précédente », « Image suivante », « Revenir au début de la boucle » / « Revenir au début », « Position », « Vitesse », « Ralentir », « Accélérer », « Poser le début de boucle (A) », « Poser la fin de boucle (B) », « Boucle », « Ajuster la boucle », « Début de boucle », « Fin de boucle », « Effacer la boucle », « Plein écran » / « Quitter le plein écran », « Hauteur, plus 2 demi-tons » (bouton de la barre, valeur dite en toutes lettres), « Baisser d'un demi-ton », « Monter d'un demi-ton », « Baisser de 5 cents », « Monter de 5 cents », « Hauteur d'origine », « Poser un repère », « Repères », « Repère 2, Solo, 1 minute 23 » (rangée ; sans nom : « Repère 3, 1 minute 23 »), « Boucler la section 2 », « Modifier » / « OK », « Nom du repère 2 », « Reculer le repère de 0,1 seconde », « Avancer le repère de 0,1 seconde », « Supprimer le repère 2 ». Rangée de la section en cours : `aria-current="true"`.
- Barre de position : `aria-valuetext` « 1 minute 23 sur 4 minutes 5 » (fonction pure testée : « 45 secondes », « 1 minute », « 1 heure 2 minutes 3 »). Vitesse : « 75 % » (espace fine insécable).
- Zone `aria-live="polite"` invisible : « Début de boucle à 1 minute 23. », « Fin de boucle à 1 minute 31. Boucle activée. », « Boucle désactivée. », « Boucle effacée. », « Vitesse 75 %. » (raccourcis seulement), « Hauteur plus 2 demi-tons. », « Hauteur moins 1 demi-ton, plus 15 cents. », « Hauteur d'origine. » (raccourcis et boutons de la bulle), « Changement de hauteur indisponible sur cet appareil. », « Repère 3 à 1 minute 23. », « Repère 2 déjà à cet endroit. », « Repère 2, Solo. » (aller, P / S), « Aucun repère après. », « Section 2 en boucle, de 41 secondes à 1 minute 23. », « Repère 2 supprimé. », « Repères non enregistrés. »
- Icônes SVG au trait de 24 pt, `aria-hidden`. La boucle se lit sans la couleur : lettres A et B sur les bornes, état du bouton ⟲.
- Contraste : blanc sur `#1c1c1e` 16:1, jaune `#ffd60a` 13:1, `#4da3ff` 6,6:1, orange `#ff9f0a` 8,4:1 (5:1 sur son fond 25 %). Aucune animation ; la barre ne s'affiche ni ne se masque.

## 6. Règles HIG appliquées

- `hig-patterns` (playing video, going full screen) : commandes de lecture familières, plein écran choisi par l'utilisateur, le contenu passe avant les contrôles ; adaptation : contrôles **permanents** et hors image, car les mains sont sur la guitare.
- `hig-components-controls` (sliders, steppers, toggles) et `hig-components-menus` (pop-up buttons) : barre de position glissable, vitesse en pas réguliers plus menu de valeurs, interrupteur de boucle à état visible ; hauteur en stepper borné, valeur toujours affichée.
- `hig-components-presentation` (popovers) : réglage fin de la boucle, hauteur et repères dans des bulles non modales, fermées en touchant ailleurs.
- `hig-components-layout-and-organization` (lists and tables) : liste des repères à rangées de 44 pt, mode Modifier explicite (« Modifier » / « OK »), suppression en rouge ; `hig-patterns` (feedback, undo) : chaque action annoncée, suppression limitée au mode Modifier faute d'annulation.
- `hig-inputs` (touch, keyboards, pointing devices) : cibles de 44 pt (64 pour la principale), aucun geste maison, raccourcis à une touche sans ⌘ pour ne pas gêner Safari, Espace = lecture comme dans QuickTime.
- `hig-foundations` (color, dark mode, accessibility, layout, motion) : couleurs système (orange = réglage actif, jamais seul porteur de l'information : la valeur est écrite), contrastes, libellés, zones sûres en plein écran, pas d'animation.
- `hig-platforms` (iPadOS, macOS) : disposition selon la largeur du panneau (Split View, fenêtre étroite), clavier complet sur Mac.

## 7. Compatibilité (à vérifier sur l'appareil)

`preservesPitch` est standard dans Safari récent ; la qualité du son très ralenti, surtout sous 50 %, n'est pas vérifiable d'ici : à écouter sur iPad et Mac. `requestVideoFrameCallback` : Safari 15.4+. Fullscreen API sur un élément : Safari Mac et iPad ; à tester dans l'appli installée. Hauteur : le son passe par Web Audio ; sur iPad, `navigator.audioSession.type = 'playback'` **avant** le branchement, sinon le mode silencieux coupe le son (à vérifier interrupteur/Centre de contrôle). Retard du son et qualité à ±7 demi-tons et au ralenti combiné : à écouter. Si la vidéo est jouée depuis une autre origine, `createMediaElementSource` donnerait du silence : ici les fichiers sont locaux (OPFS), donc pas de souci.

## 8. Écarté ou plus tard

Au-delà de 100 %, miroir horizontal, pause ou décompte entre deux tours, zoom sur le manche, plusieurs boucles nommées (remplacé par « boucler une section » entre deux repères), gestes sur l'image (double toucher ±5 s), écran maintenu allumé (Screen Wake Lock), Image dans l'image, AirPlay, commandes de l'écran verrouillé, préréglages de vitesse au chiffre. Hauteur : au-delà de ±12, détection et affichage de la tonalité (« Do → Ré »), accordeur intégré, séparation des pistes (façon Moises), hauteur pour YouTube (l'iframe ne donne pas accès au son), mémoire par morceau (étape 8). Repères : touchables sur la piste ou aimantation de la piste, boutons précédent / suivant à l'écran, glisser un repère, couleurs ou types de section, annuler une suppression, « tout supprimer », export ou partage, compensation automatique du temps de réaction, repères sur YouTube (étape 5), synchronisation avec la tablature (ROADMAP, plus tard : le format `time` le permettra).

## 9. Décisions à faire valider par Clément

1. Barre maison toujours visible sous la vidéo, sans contrôles natifs (pas d'AirPlay ni d'Image dans l'image), toujours sombre.
2. Toucher l'image = lecture/pause.
3. Sauts de 5 s ; réglage fin de A et B par 0,1 s dans une bulle « ± ».
4. Vitesse : − / + par 5 % et un menu 25…100 % (deux touchers pour un saut direct), pas au-delà de 100 %.
5. Boucle : B active la boucle ; se placer après B renvoie à A. Pas de pause entre deux tours pour l'instant.
6. Miroir écarté (à reprendre si les vidéos sont filmées face à vous).
7. Plein écran du panneau seulement si le navigateur l'autorise, sinon pas de bouton.
8. Hauteur dans une bulle (bouton de 52 pt en bout du groupe vitesse, orange quand ≠ 0) : −12…+12 demi-tons et réglage fin ±50 cents ; aide « capo » ; ⇧↑ / ⇧↓, ⌥⇧↑ / ⌥⇧↓, H. Seuils de la barre relevés à 800 et 480 px (l'iPad mini en portrait passe à deux rangées).
9. Repères : ⚑+ (un toucher, M) et ☰ (bulle) au bout de la rangée de position, pour ne toucher à aucun seuil ; traits blancs numérotés sous la piste, non touchables ; pas de nom par défaut ; pas de limite.
10. Aller à un repère : rangée de la liste (bulle qui reste ouverte), 1…9 au clavier (`event.code`, AZERTY compris), P / S pour précédent / suivant ; sauter hors de la boucle active la désactive.
11. Boucler une section (⟲ de la rangée, ⌥1…⌥9) : A = repère, B = repère suivant ou fin.
12. **Repères enregistrés dès cette étape avec le morceau** (IndexedDB existante, conservés au réimport), en avance sur l'étape 8 qui garde vitesse, boucle et hauteur.
