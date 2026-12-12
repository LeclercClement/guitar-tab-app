# Fiche UX, étape 6 : tablature PDF

**En une phrase** : Clément ouvre un morceau, le PDF s'affiche net à la largeur du panneau, il le fait défiler d'un toucher sur un gros bouton (ou d'une pédale), et zoome d'un pincement si besoin.

## 1. Décisions

- **Défilement continu vertical**, pas page par page : les pages s'enchaînent dans une colonne, séparées de 8 pt, sur fond `--surface`. Une tablature se lit de haut en bas ; à la largeur d'un panneau, une page est souvent plus haute que la vue, et un saut « page entière » ferait sauter le bas de la page.
- **Les boutons ↑ / ↓ avancent d'un écran** (hauteur visible − 15 % de recouvrement, pour garder la dernière ligne lue en haut). Défilement doux natif (`scrollBy({ behavior: 'smooth' })`), instantané sous `prefers-reduced-motion`.
- **Zoom = facteur de la largeur du panneau** : 100 % = « Ajusté à la largeur », par défaut. De 50 % à 300 %, pas de 25 %. Le facteur reste quand la largeur change (séparateur, rotation, Split View) : la page suit toujours le panneau. Pendant un glissement du séparateur ou un pincement, mise à l'échelle CSS immédiate ; nouveau rendu net 150 ms après la fin. Le point du document en haut de la vue (page + position dans la page) est conservé ; pour le pincement, le point sous les doigts.
- **Netteté** : chaque page est dessinée dans un `<canvas>` à `largeur CSS × devicePixelRatio`. Seules les pages visibles ± 1 sont dessinées ; les autres sont des rectangles blancs aux bonnes proportions (pas de saut de mise en page). Plafond de 16 millions de pixels par canevas (limite de Safari iPad) : au-delà, on réduit la résolution, jamais la taille affichée.
- **Mode sombre** : le PDF n'est **pas** inversé (papier blanc, tablatures scannées et couleurs intactes). Seuls le fond autour des pages et la barre suivent le thème.
- **Pas de mémoire** de la page ni du zoom : changer de tablature ou rouvrir le morceau repart en haut, à la largeur. C'est l'étape 8 ; pas indispensable ici.
- pdf.js et son *worker* sont **empaquetés avec l'appli** (aucun CDN : hors connexion et « aucun service tiers »). Pas de couche texte, pas de liens.

## 2. Disposition

```
Panneau tablature (côte à côte, à droite ; l'une sous l'autre, en bas ; seul, plein écran)
┌──────────────────────────────┐
│   ┌──────────────────────┐   │  fond --surface, pages blanches,
│   │  page 3 (blanche)    │   │  ombre légère, 8 pt entre les pages
│   │                      │   │
│   └──────────────────────┘   │
│   ┌──────────────────────┐   │
├──────────────────────────────┤
│ [−][Largeur][+]   3 / 7 [↑][↓] │  barre de 64 pt (+ safe-area-inset-bottom)
└──────────────────────────────┘
```

- Barre **en bas du panneau**, comme celle de la vidéo : les commandes de lecture sont toujours en bas, à la même hauteur des deux côtés. Fond `--surface` flouté, trait `--separator` en haut. Page suivante **tout à droite** (le plus loin du séparateur en côte à côte, sous le pouce).
- Panneau < 360 px (séparateur à 25 % : 295 px) : − et + sont masqués (pincement et ⌘ restent) ; « Largeur / 125 % » reste. Jamais de débordement caché.
- Page plus étroite que le panneau (zoom < 100 %) : centrée. Plus large : défilement horizontal aussi.

## 3. Commandes

| Commande | Rôle | Taille | Clavier (Mac) |
|---|---|---|---|
| **↓ Avancer** (chevron bas au trait) | défile d'un écran vers le bas ; grisé en bas du document | 56 × 56 pt, tout à droite | Page suiv. (fn ↓) |
| **↑ Reculer** (chevron haut) | défile d'un écran vers le haut ; grisé en haut | 56 × 56 pt, à gauche de ↓ | Page préc. (fn ↑) |
| **Indicateur** « 3 / 7 » | page qui occupe le plus de la vue ; texte seul, non interactif | 17 pt, `tabular-nums`, `min-width: 5ch` | – |
| **− / +** (zoom) | −25 % / +25 % ; grisés aux limites | 44 × 44 pt, à gauche | ⌘− / ⌘+ (et ⌘=) |
| **Largeur / 125 %** | affiche le zoom ; toucher = revenir à la largeur (grisé à 100 %) | 44 pt de haut, `min-width: 6ch` | ⌘0 |
| **Pincer** (iPad, trackpad Mac) | zoom continu, borné 50–300 %, ancré sous les doigts | toute la tablature | – |

- **Clavier** : un écouteur `keydown` sur `window`, comme le lecteur. Page préc./suiv. ne sont pris par personne d'autre ; les pédales Bluetooth de partition envoient ces touches par défaut. ⌘+/⌘−/⌘0 remplacent le zoom de Safari tant qu'un PDF est affiché (le lecteur ignore les touches avec ⌘ : pas de conflit). **Sans vidéo à l'écran** seulement : Espace et → = avancer, ⇧Espace et ← = reculer, Début / Fin = haut / bas du document (avec vidéo, ces touches restent au lecteur : Espace, flèches, Début, chiffres, A, B, L, M, P, S, H, F, −, +, `,` `.`). Ignoré dans un champ texte ou un `<select>`, ou si `defaultPrevented`.
- **Pincement** : `touch-action: pan-x pan-y` sur la zone de défilement (Safari ne zoome plus toute la page) et événements `gesturestart/change/end` de Safari (iPad et trackpad Mac), `preventDefault`. Pas de double toucher pour zoomer, pas de toucher sur la page pour tourner (geste maison, risque de déclenchement en défilant).
- Chaque bouton a `aria-label` et `title` avec son raccourci : « Avancer (Page suivante) », « Reculer (Page précédente) », « Zoom avant (⌘+) », « Zoom arrière (⌘−) », « Ajuster à la largeur (⌘0) ». Barre `role="toolbar"` « Tablature PDF ».

## 4. États

- **Chargement** : fond `--surface` ; au-delà de 0,5 s, « Chargement… » en gris au centre. La première page s'affiche dès qu'elle est prête, les autres suivent. Barre visible, boutons grisés, indicateur « – / – ».
- **Fichier absent de l'OPFS** : message existant « Fichier introuvable sur cet appareil. Réimportez le dossier Guitare. » (`role="alert"`), pas de barre.
- **PDF protégé** (`PasswordException`) : titre « PDF protégé par un mot de passe », texte « Enregistrez-en une copie sans mot de passe dans le dossier du morceau, puis réimportez le dossier Guitare. »
- **PDF illisible** (toute autre erreur) : titre « PDF illisible », texte « Ce fichier est peut-être endommagé. Ouvrez-le dans Aperçu ou Fichiers pour vérifier. » Les deux avec `Placeholder` (icône document au trait) et `role="alert"`, pas de barre.
- **Hors connexion** : rien de particulier, tout est sur l'appareil.
- **Guitar Pro** : l'emplacement « bientôt disponible » de l'étape 3 reste (étape 7).

## 5. Textes et accessibilité

Canevas `role="img"`, `aria-label` « Page 3 sur 7 ». L'indicateur a `title` « Page 3 sur 7 » ; il n'est pas annoncé en direct (trop bavard). Zone `aria-live` : « Zoom 125 %. », « Ajusté à la largeur. » (raccourcis et pincement seulement). Zone de défilement focusable (`tabIndex=0`, libellé « Tablature ») pour le défilement au clavier natif.

## 6. Règles HIG appliquées

- `hig-patterns` (loading, feedback) : chargement signalé après un délai, contenu affiché progressivement ; erreurs qui disent quoi faire.
- `hig-inputs` (gestures, keyboards, pointing devices) : pincer = zoom (geste standard), pas de geste maison ; raccourcis standard ⌘+/⌘−/⌘0 et Page préc./suiv. ; aucune collision avec ceux du lecteur.
- `hig-foundations` (layout, dark mode, accessibility, motion) : contenu maximal, barre fine ; cibles de 44 pt (56 pour l'action principale) ; contenu du document non inversé en sombre ; défilement doux désactivé sous mouvement réduit ; zones sûres en bas.
- `hig-components-menus` (toolbars) : peu d'éléments, regroupés par rôle, icônes au trait avec libellé accessible.
- `hig-platforms` (iPadOS, macOS) : disposition selon la largeur du panneau ; pincement du trackpad et clavier complet sur Mac.

## 7. À faire valider par Clément

1. Défilement continu ; ↑ / ↓ avancent d'un écran (pas d'une page exacte).
2. Barre en bas du panneau, page suivante tout à droite.
3. Zoom relatif à la largeur (50–300 %), qui suit le séparateur ; ⌘+/⌘−/⌘0 pris au zoom de Safari quand un PDF est affiché.
4. PDF jamais inversé en mode sombre.
5. Pas de toucher sur la page pour tourner (option possible plus tard) ; pas de mémoire de la page avant l'étape 8.
6. Nouvelle dépendance `pdfjs-dist`, empaquetée (worker compris).
