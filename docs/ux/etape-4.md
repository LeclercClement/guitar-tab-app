# Fiche UX, étape 4 : lecteur vidéo de travail

**En une phrase** : guitare en main, Clément lance la vidéo, la ralentit, pose A puis B d'un toucher chacun sur le passage à travailler et le laisse tourner en boucle, ou avance image par image pour voir un doigté.

## 1. Principe

- Les contrôles natifs (`controls`) disparaissent : une **barre de transport** maison, **sous** la vidéo, dans le panneau vidéo. Elle ne recouvre jamais l'image (le manche reste visible), elle ne se masque jamais, elle ne bouge jamais : mêmes boutons au même endroit, en lecture comme en pause. Un bouton indisponible est grisé (`disabled`), jamais retiré.
- **Toucher l'image** (ou cliquer dessus) = lecture/pause. C'est la plus grande cible de l'écran : utilisable sans viser, à un mètre.
- La barre est **toujours sombre** (`color-scheme: dark` sur le panneau, fond `#1c1c1e`, texte blanc, accent `#4da3ff`), comme les lecteurs Apple, en mode clair comme en mode sombre. `<select>` et `<input type="range">` prennent ainsi l'aspect sombre natif.
- Couleur de la boucle : **jaune système** `#ffd60a` (repère des zones de cycle chez Apple), distincte du bleu de la position.

## 2. Disposition (selon la largeur du panneau, par `@container`)

```
Panneau ≥ 760 px (portrait iPad, vidéo seule, Mac si le panneau dépasse 760 px) : une rangée de commandes
┌──────────────────────────────────────────────────────────────┐
│                        VIDÉO (contain)                       │  le reste de la hauteur
├──────────────────────────────────────────────────────────────┤
│ 1:23 ━━━━━━━━━━[A▒▒▒▒▒▒▒●▒▒▒B]━━━━━━━━━━━━━━━━━━━━━━━  4:05 │  44 pt
│ [−] [75 % ▾] [+]    [⇤][−5]  (▶)  [+5][◁|][|▷]    [A][B][⟲][±][⛶] │  64 pt
└──────────────────────────────────────────────────────────────┘
   vitesse (gauche)        transport (centre)         boucle (droite)

Panneau < 760 px (côte à côte à 50 % sur iPad paysage et sur Mac 1440 px, Split View) : deux rangées. Seuil mesuré : la rangée unique demande 742 px (172 + 310 + 228 + écarts et marges)
│ 1:23 ━━━━━━[A▒▒▒●▒▒B]━━━━━━━━━━━━ 4:05 │  44 pt
│      [⇤][−5]  (▶)  [+5][◁|][|▷]        │  64 pt, centrée
│ [−][75 % ▾][+]         [A][B][⟲][±][⛶] │  44 pt
```

- Hauteur de barre : 124 pt (une rangée) ou 168 pt (deux), plus 8 pt de marges. La barre ne rétrécit jamais ; la vidéo prend ce qui reste. Si le séparateur réduit le panneau à 25 %, l'image devient petite, mais les commandes restent entières.
- Panneau étroit (< 440 px, ex. séparateur à 25 %) : on retire dans cet ordre **image par image** (restent au clavier), **plein écran**, puis **− / + de vitesse** (le menu reste). En dernier recours, `flex-wrap` : jamais de débordement caché.
- Portrait : inchangé (vidéo en haut, 40 %). Vidéo seule : le panneau prend tout l'écran, barre en bas.
- Temps en `font-variant-numeric: tabular-nums`, largeur fixe (`min-width: 4ch`) : rien ne bouge quand les chiffres changent.

## 3. Commandes

| Commande | Rôle | Taille | Clavier (Mac) |
|---|---|---|---|
| **Lecture / Pause** (▶ / ❚❚, disque blanc, icône noire) | lance ou arrête ; aussi toucher l'image | 64 × 64 pt, au centre | Espace |
| **⇤ Retour** | revient à A si la boucle est active, sinon au début | 44 pt | 0 ou Début (fn ←) |
| **−5 / +5** (texte « 5 » dans une flèche circulaire) | recule / avance de 5 s | 44 pt | ← / → (⇧← / ⇧→ : 1 s) |
| **Image précédente / suivante** (◁\| \|▷) | met en pause si besoin, puis recule / avance d'une image | 44 pt | , et . ou ⌥← / ⌥→ (le `.` demande ⇧ sur AZERTY) |
| **Barre de position** (`<input type="range">`) | glisser ou toucher pour se placer ; zone A-B dessinée en jaune sur la piste, repères A et B | piste 4 pt, pouce 20 pt, zone de saisie 44 pt de haut sur toute la largeur | Tab puis ← / → (5 s) |
| **Vitesse −  /  +** | pas de 5 % | 44 pt | − / + (ou =), ↓ / ↑ |
| **Menu vitesse** (`<select>` natif, affiche « 75 % ») | 25 à 100 % par pas de 5 (16 valeurs) : saut direct à une valeur | 44 pt de haut, 80 pt de large | Tab |
| **A** / **B** | pose le début / la fin de boucle à la position courante, en lecture comme en pause ; fond jaune 25 % quand posé | 44 pt | A / B |
| **⟲ Boucle** | active / désactive (`aria-pressed`) ; s'active tout seul quand B est posé | 44 pt | L |
| **± Ajuster** | ouvre une bulle (`popover`, sous ancrage CSS, au-dessus de la barre) : « A 1:23,4 [−] [+] », « B 1:31,0 [−] [+] » (pas de 0,1 s, boutons 44 pt), bouton « Effacer la boucle » en rouge. La lecture continue pendant le réglage ; toucher ailleurs ou Échap la ferme. Grisé sans A | 44 pt | ⌫ : effacer la boucle |
| **⛶ Plein écran** | `requestFullscreen()` sur le **panneau vidéo** (vidéo + barre), pas sur `<video>` | 44 pt | F ; Échap pour quitter |

**Boucle (fonction pure, testée)** : A et B sont toujours rangés et séparés d'au moins 0,5 s. Poser A après B (ou B avant A) échange les deux, le toucher n'est jamais perdu. Poser B trop près de A : B = A + 0,5 s. Poser B sans A : A = 0. Boucle active : dès que la position atteint B (ou la fin de la vidéo), retour à A, lecture continue. On peut se placer avant A (pour prendre de l'élan) : la lecture rejoint la boucle. Se placer après B renvoie à A ; pour sortir, on désactive la boucle (L). Désactivée, A et B restent affichés en gris.
**Sans boucle, à la fin** : pause sur la dernière image ; Lecture repart du début.
**Vitesse** : `preservesPitch = true` posé explicitement, 100 % à l'ouverture d'un morceau (mémoire par morceau : étape 8). Pas au-delà de 100 % (ROADMAP).
**Plein écran** : bouton présent seulement si `document.fullscreenEnabled` (sinon absent, et la barre n'est pas décalée : il est en bout de groupe). Safari Mac : OK. Safari iPad : l'API marche sur un élément ; dans l'appli installée sur l'écran d'accueil, si elle est refusée, le bouton n'apparaît pas : l'appli n'a déjà plus la barre de Safari, et le séparateur agrandit la vidéo jusqu'à 75 %. En plein écran, marges `env(safe-area-inset-*)` autour de la barre. Le double toucher sur l'image ne fait rien (pas de plein écran natif, qui perdrait nos commandes).
**Raccourcis** : un seul écouteur sur `window`. Ignorés si ⌘ ou ⌃ est enfoncé (Safari garde ⌘←, ⌘[, ⌘+…), si le focus est dans un champ texte ou un `<select>`, ou si l'événement est déjà traité (`defaultPrevented` : le séparateur garde ses flèches, Début, Fin, Entrée quand il a le focus). Espace fait toujours lecture/pause, même si un bouton de la barre a le focus (les boutons s'activent avec Entrée) ; sinon, après un clic sur A, Espace reposerait A. Chaque raccourci figure dans le `title` du bouton : « Lecture (Espace) ». Échap : ferme la bulle, sinon quitte le plein écran, sinon retour à la liste (comportement de l'étape 3).
**Image par image** : durée d'une image estimée avec `requestVideoFrameCallback` (écart de `mediaTime` entre deux images présentées), sinon 1/30 s. Le même rappel sert à surveiller B à chaque image (`timeupdate` ne passe que 4 fois par seconde : la boucle déborderait jusqu'à 250 ms).

## 4. États

- **Chargement** : barre visible tout de suite, commandes grisées, temps « –:–– » ; « Chargement… » sur l'image au-delà de 0,5 s (existant).
- **Erreur / fichier introuvable** : message de l'étape 3 à la place de la vidéo **et** de la barre (rien à commander).
- **Pas de vidéo locale, lien YouTube** : emplacement de l'étape 3, inchangé (étape 5).
- **Hors connexion** : rien de particulier, la vidéo est sur l'appareil.

## 5. Textes et accessibilité

- Libellés : « Lecture » / « Pause » (le libellé change, pas d'`aria-pressed`), « Reculer de 5 secondes », « Avancer de 5 secondes », « Image précédente », « Image suivante », « Revenir au début de la boucle » / « Revenir au début », « Position », « Vitesse », « Ralentir », « Accélérer », « Poser le début de boucle (A) », « Poser la fin de boucle (B) », « Boucle », « Ajuster la boucle », « Début de boucle », « Fin de boucle », « Effacer la boucle », « Plein écran » / « Quitter le plein écran ».
- Barre de position : `aria-valuetext` « 1 minute 23 sur 4 minutes 5 » (fonction pure testée : « 45 secondes », « 1 minute », « 1 heure 2 minutes 3 »). Vitesse : « 75 % » (espace fine insécable).
- Zone `aria-live="polite"` invisible : « Début de boucle à 1 minute 23. », « Fin de boucle à 1 minute 31. Boucle activée. », « Boucle désactivée. », « Boucle effacée. », « Vitesse 75 %. » (raccourcis seulement).
- Icônes SVG au trait de 24 pt, `aria-hidden`. La boucle se lit sans la couleur : lettres A et B sur les repères, état du bouton ⟲.
- Contraste : blanc sur `#1c1c1e` 16:1, jaune `#ffd60a` 13:1, `#4da3ff` 6,6:1. Aucune animation ; la barre ne s'affiche ni ne se masque.

## 6. Règles HIG appliquées

- `hig-patterns` (playing video, going full screen) : commandes de lecture familières, plein écran choisi par l'utilisateur, le contenu passe avant les contrôles ; adaptation : contrôles **permanents** et hors image, car les mains sont sur la guitare.
- `hig-components-controls` (sliders, steppers, toggles) et `hig-components-menus` (pop-up buttons) : barre de position glissable, vitesse en pas réguliers plus menu de valeurs, interrupteur de boucle à état visible.
- `hig-components-presentation` (popovers) : réglage fin dans une bulle non modale, fermée en touchant ailleurs.
- `hig-inputs` (touch, keyboards, pointing devices) : cibles de 44 pt (64 pour la principale), aucun geste maison, raccourcis à une touche sans ⌘ pour ne pas gêner Safari, Espace = lecture comme dans QuickTime.
- `hig-foundations` (color, dark mode, accessibility, layout, motion) : couleurs système, contrastes, libellés, zones sûres en plein écran, pas d'animation.
- `hig-platforms` (iPadOS, macOS) : disposition selon la largeur du panneau (Split View, fenêtre étroite), clavier complet sur Mac.

## 7. Compatibilité (à vérifier sur l'appareil)

`preservesPitch` est standard dans Safari récent ; la qualité du son très ralenti, surtout sous 50 %, n'est pas vérifiable d'ici : à écouter sur iPad et Mac. `requestVideoFrameCallback` : Safari 15.4+. Fullscreen API sur un élément : Safari Mac et iPad ; à tester dans l'appli installée.

## 8. Écarté ou plus tard

Au-delà de 100 %, miroir horizontal, pause ou décompte entre deux tours, zoom sur le manche, plusieurs boucles nommées (avec l'étape 8), gestes sur l'image (double toucher ±5 s), écran maintenu allumé (Screen Wake Lock), Image dans l'image, AirPlay, commandes de l'écran verrouillé, préréglages de vitesse au chiffre.

## 9. Décisions à faire valider par Clément

1. Barre maison toujours visible sous la vidéo, sans contrôles natifs (pas d'AirPlay ni d'Image dans l'image), toujours sombre.
2. Toucher l'image = lecture/pause.
3. Sauts de 5 s ; réglage fin de A et B par 0,1 s dans une bulle « ± ».
4. Vitesse : − / + par 5 % et un menu 25…100 % (deux touchers pour un saut direct), pas au-delà de 100 %.
5. Boucle : B active la boucle ; se placer après B renvoie à A. Pas de pause entre deux tours pour l'instant.
6. Miroir écarté (à reprendre si les vidéos sont filmées face à vous).
7. Plein écran du panneau seulement si le navigateur l'autorise, sinon pas de bouton.
