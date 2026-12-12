# Fiche UX, étape 3 : écran du morceau

**En une phrase** : Clément touche un morceau dans la liste, la vidéo et la tablature s'affichent en grand, il règle la séparation entre les deux d'un glissement, puis revient à la liste.

## 1. Navigation

- Toucher une ligne de la liste ouvre le morceau et le retient (clé `selectedSong` existante). La ligne garde son fond teinté. Le ✓ est remplacé par un chevron › sur **toutes** les lignes : la ligne mène à un autre écran.
- Pas de routeur. L'adresse porte le morceau : `#morceau=<encodeURIComponent(id)>`. Ouvrir ajoute une entrée d'historique ; le bouton Précédent de Safari, le balayage depuis le bord dans Safari et ⌘[ ramènent donc à la liste sans code de geste. Un rechargement rouvre le morceau.
- Le bouton Retour revient en arrière dans l'historique si l'entrée précédente est la liste, sinon il remplace l'adresse (jamais d'entrée en double).
- Au retour, la liste revient à la ligne du morceau, qui reprend le focus clavier.
- Pas de geste maison (l'appli installée n'a pas de balayage retour, et un geste personnalisé entrerait en conflit avec ceux du système) : le bouton Retour suffit.
- Changement d'écran instantané, sans animation.

## 2. Disposition

Barre du haut de 44 pt (plus `env(safe-area-inset-top)`), même fond flouté que la liste. Tout le reste de la hauteur (`100dvh`) va aux panneaux ; la page ne défile pas.

```
Paysage iPad / Mac (zone plus large que haute)
┌─────────────────────────────────────────────────────────┐
│ ‹ Morceaux   Hotel California · Eagles   [ Solo | Guitar Pro ] │ 44 pt
├────────────────────────────┬┬───────────────────────────┤
│                            ││                           │
│          VIDÉO             ┃│        TABLATURE          │
│     (fond noir, contain)   ││                           │
│                            ││                           │
└────────────────────────────┴┴───────────────────────────┘
                     séparateur ┃ (50 % par défaut)

Portrait iPad (zone plus haute que large)
┌────────────────────────────────┐
│ ‹ Morceaux  Hotel Cal…  [Solo|GP]│
├────────────────────────────────┤
│            VIDÉO               │ 40 % par défaut
├━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┤ séparateur
│          TABLATURE             │
│                                │
└────────────────────────────────┘
```

- Le choix côte à côte / l'une sous l'autre dépend des proportions de la zone, pas de l'appareil : il fonctionne aussi en Split View sur iPad et pour une fenêtre Mac étroite.
- Toujours la vidéo en premier (à gauche ou en haut), la tablature ensuite.
- Tablature seule ou vidéo seule : le panneau prend toute la zone, sans séparateur.
- Les panneaux respectent `env(safe-area-inset-left/right/bottom)` ; le fond noir de la vidéo peut aller jusqu'au bord.

## 3. Commandes

| Commande | Place | Taille | Clavier |
|---|---|---|---|
| **‹ Morceaux** (chevron SVG au trait + texte, couleur `--accent`) | à gauche de la barre | 44 pt de haut | ⌘[ ou Échap (sauf pendant le plein écran vidéo, où Échap le quitte) |
| **Titre** : nom du morceau en gras, « · Artiste » en gris, coupé par « … » | après le bouton, prend la place restante | 17 pt | `<h1>`, reçoit le focus à l'ouverture ; `document.title` = « Morceau – Artiste » |
| **Sélecteur de tablature** (absent s'il n'y en a qu'une) | à droite de la barre | 2 ou 3 tablatures : contrôle segmenté (boutons radio natifs stylés), segments égaux, 44 pt de haut, 12 em au plus chacun. 4 ou plus, ou largeur < 600 px : `<select>` natif. | Tab puis flèches (radios). Pas de raccourci dédié : ⌘1…9 et ⌥⌘←/→ appartiennent aux onglets du navigateur |
| **Séparateur** | entre les panneaux | trait de 1 px `--separator`, poignée visible 4 × 36 pt, zone de saisie de 44 pt | focusable (`role="separator"`, `aria-orientation`, `aria-valuenow` en %) ; flèches : ±5 % ; Début / Fin : limites ; Entrée : position par défaut |
| **Vidéo** | panneau vidéo | toute la place, `object-fit: contain` | contrôles natifs du navigateur (étape 4 pour le reste) |

**Séparateur** : glissement au doigt et à la souris (Pointer Events, `setPointerCapture`, `touch-action: none`), curseur `col-resize` ou `row-resize`. Limites : chaque panneau garde au moins 25 %. Double toucher ou double clic : position par défaut. Pendant le glissement, la vidéo ne capte pas le pointeur. Position retenue dans `localStorage`, une valeur pour « côte à côte » et une pour « l'une sous l'autre », commune à tous les morceaux (réglage par morceau : étape 8).

**Nom lisible d'une tablature** (fonction pure, avec test) : on retire l'extension, puis le nom du morceau en tête et les séparateurs (` - `, ` – `, `_`), première lettre en majuscule. Si rien ne reste : « Guitar Pro » ou « PDF ». Si deux noms sont identiques : on ajoute « (PDF) » ou « (Guitar Pro) ». Ex. : `Hotel California - solo.pdf` → « Solo », `Hotel California.gp` → « Guitar Pro ». Le nom complet du fichier va dans `title`. Par défaut : la première tablature dans l'ordre de la liste.

## 4. Contenu des panneaux à cette étape

- **Vidéo locale** : `<video controls playsinline preload="metadata">` alimentée par l'URL du fichier OPFS (`URL.createObjectURL`, libérée en quittant l'écran). Son bouton plein écran natif fait office de mode concentration.
- **Lien YouTube** (sans vidéo locale) : emplacement centré : icône lecture au trait, « Vidéo YouTube », le lien cliquable « Ouvrir dans YouTube » (nouvel onglet), « Lecture dans l'appli bientôt disponible. » Si une vidéo locale existe, elle passe avant le lien.
- **PDF et Guitar Pro** : emplacement centré sur fond `--surface` : icône document au trait, nom du fichier, « Affichage des tablatures PDF bientôt disponible. » (ou « Guitar Pro »). Pas d'affichage natif du PDF : dans Safari iPad et l'appli installée, `<embed>`/`<iframe>` n'affiche souvent que la première page, sans zoom fiable ; on attend pdf.js (étape 6).
- **Plein écran d'un panneau** : hors périmètre. Plein écran de la vidéo : natif. Plein écran de la fenêtre sur Mac : celui du système (⌃⌘F).

## 5. États

- **Chargement** : le panneau vidéo reste noir ; au-delà de 0,5 s, « Chargement… » en gris au centre.
- **Vide** (ni tablature ni vidéo ni lien) : au centre « Ce morceau ne contient ni tablature ni vidéo. », dessous en gris « Ajoutez des fichiers dans son dossier iCloud Drive, puis réimportez le dossier Guitare. », bouton plein « Retour aux morceaux ».
- **Erreurs** (dans le panneau concerné, en `role="alert"`) : fichier absent de l'OPFS → « Fichier introuvable sur cet appareil. Réimportez le dossier Guitare. » ; vidéo illisible (événement `error`) → « Cette vidéo ne peut pas être lue sur cet appareil. » ; adresse vers un morceau inconnu → retour à la liste avec la bannière d'erreur existante « Ce morceau n'est plus dans la bibliothèque. »
- **Hors connexion** : rien de particulier, tout est sur l'appareil. Seul le lien YouTube nécessite le réseau ; il reste affiché.

## 6. Règles HIG appliquées

- `hig-components-layout` (split views) : séparateur fin, tailles minimale et maximale raisonnables, largeurs étroites prises en compte sur iPad ; sélection courante mise en évidence dans la liste.
- `hig-components-controls` (segmented controls) : peu de segments, de même taille, des noms (texte seul) pour passer d'une vue à l'autre ; au-delà, un menu (`hig-components-menus`, pop-up buttons).
- `hig-patterns` (going full screen, playing video) : le contenu passe avant les barres ; plein écran natif, choisi par l'utilisateur ; contrôles vidéo du système.
- `hig-inputs` (gestures, pointing devices, keyboards) : pas de geste qui remplace un geste système, curseur adapté sur le séparateur, ⌘[ standard pour revenir, tout faisable au clavier.
- `hig-foundations` (layout, accessibility, motion) : cibles de 44 pt, zones sûres, couleurs et contrastes existants en clair et sombre, aucune animation.
- `hig-platforms` (iPadOS, macOS) : disposition selon la taille de la zone, pas selon l'appareil ; plein écran système sur Mac.

## 7. Décisions à faire valider par Clément

1. Navigation par l'adresse (`#morceau=…`) : Précédent et ⌘[ fonctionnent, le rechargement rouvre le morceau.
2. La vidéo à gauche / en haut, la tablature à droite / en bas.
3. Au lancement, l'appli montre la liste avec le dernier morceau mis en évidence, sans l'ouvrir (alternative : rouvrir directement le dernier morceau).
4. Contrôle segmenté pour 2 ou 3 tablatures, menu au-delà ; pas de mémoire de la tablature choisie avant l'étape 8.
5. Pas d'aperçu PDF natif avant l'étape 6 ; pas de plein écran de panneau (vidéo : plein écran natif).
6. Vidéo locale prioritaire sur le lien YouTube quand les deux existent.
