# Fiche UX : refonte « Studio », tranche 2 (écran du morceau)

**En une phrase** : guitare en main, Clément lance, ralentit et boucle la vidéo ou la tablature d'un toucher sur une grande barre de transport toujours au même endroit, pendant que la vidéo et la tablature prennent tout le reste de l'écran.

Maquette validée : `Song.dc.html` (iPad paysage, sombre). Jetons : ceux de la tranche 1 (`:root` de `src/App.css`), un seul ajout : `--canvas` `#E8E8ED` / `#1A1A1D` (fond derrière les pages PDF et la partition GP, jamais sous du texte). Hors périmètre : bibliothèque, logique des lecteurs. **Aucun comportement, raccourci, libellé, `title` ni rôle ARIA ne change** (les tests s'y appuient). Tout se fait en CSS, sauf une ligne de JSX (titre, §2).

## 1. Disposition

```
iPad paysage, Mac (côte à côte, séparateur réglable)        iPad portrait, Split View (empilé, inchangé)
┌───────────────────────────────────────────────────────┐    ┌──────────────────────────────┐
│ ‹ Morceaux        Hotel California      [Solo|GP] (♩) │60  │ ‹ Morceaux  Titre  [▾] (♩)   │
│                        Eagles                         │    ├──────────────────────────────┤
├────────────────────────┬┬─────────────────────────────┤    │ VIDÉO                        │
│ VIDÉO (noir)           ││  canvas  ┌──────────┐       │    │ ╭ barre de transport ──────╮ │
│                        ││          │  page    │       │    │ ╰──────────────────────────╯ │
│ ╭ transport flottant ╮ ││  ╭ − Largeur + │ ⌃ 1/3 ⌄ ╮  │    ╞══════════ séparateur ════════╡
│ ╰────────────────────╯ ││  ╰─────────────────────────╯ │    │ TABLATURE  ╭ pilule PDF ╮    │
└────────────────────────┴┴─────────────────────────────┘    └──────────────────────────────┘
```

- **Barre du haut** (`.song-bar`) : `min-height: calc(60px + env(safe-area-inset-top))`, `padding-inline: calc(16px + env(safe-area-inset-left/right))`, fond `color-mix(in srgb, var(--sidebar) 85%, transparent)` + flou 20 px, filet `--separator`.
- **Séparateur** : la colonne (ou rangée) passe de 1 px à **12 px**, fond `--bg`, poignée 4 × 44 px `--radius` 2, couleur `--secondary` (la teinte de la maquette n'atteint pas 3:1). Zone de saisie : 12 px + débord de 32 px côté tablature = 44 px. Le débord s'arrête au-dessus de la barre du bas de la tablature : `inset: 0 -32px var(--bar-clear) 0`, avec `--bar-clear: 88px` si `.panes:has(.pdf)`, `180px` si `.panes:has(.gp)`. `grid-template` de `.panes` : `var(--split) 12px minmax(0, 1fr)`.
- **Volets** : vidéo sur noir ; `.tab-pane:has(.pdf, .gp)` sur `--canvas` ; les messages d'erreur restent sur `--surface`.

## 2. Commandes

| Commande | Place, taille, aspect | Clavier (inchangé) |
|---|---|---|
| **Morceaux** (retour) | à gauche ; 44 pt, `--radius-m`, chevron 22 px + texte 17 px `--accent` | Échap, ⌘[ |
| **Titre** (`h1`) | centré dans l'espace libre (`flex: 1`, `text-align: center`) : titre 17/600 sur une ligne ; artiste dessous 13 px `--secondary` (`.secondary` en `display: block`). JSX : ` · ` passe dans un `<span className="visually-hidden">` à l'intérieur du span de l'artiste (le `textContent` reste « Titre · Artiste ») | – |
| **Ouvrir dans YouTube**, **Métronome** | ronds 44 pt, fond `--fill`, icône 20 px `--text`. Métronome en marche : fond `--accent-soft`, texte `--accent-strong`, point + BPM | K |
| **Tablature** (2-3) | `.segmented` : piste `--fill` `--radius-m`, pastille `--segment` + `0 1px 3px rgb(0 0 0 / .2)`, 15/600. Menu (`.tab-select`, plus de 3 ou < 600 px) : 44 pt, `--radius-m`, fond `--fill`, `appearance: none`, chevron SVG `#8E8E93` en image de fond | ← → |
| **Barre de transport vidéo** | flottante **sous** l'image (jamais dessus) : `margin: 0 12px 12px`, `padding: 14px 16px 12px`, `--radius-xl`, fond `rgb(30 30 33 / .9)` + flou 20 px, filet `1px rgb(255 255 255 / .08)`, ombre `0 12px 32px rgb(0 0 0 / .45)`, rangées espacées de 10 px. Plein écran : marges + `env(safe-area-inset-*)`. Toujours sombre (`.player` garde `color-scheme: dark`) | |
| **Position** | rail 6 px `rgb(255 255 255 / .18)`, partie lue `rgb(255 255 255 / .55)`, pouce blanc 22 px ; saisie 44 px (inchangée). Temps 15 px `tabular-nums`, durée `#A1A1AA` | ← → ⇧ ⌥ |
| **Zone A-B** | `.track.has-loop::before` sous le rail : 14 px de haut, de A à B, fond `rgb(255 159 67 / .2)`, bords 2 px `--loop`. `--loop` = `var(--accent)` (#FF9F43, plus de jaune). Boucle désactivée : fond `rgb(255 255 255 / .1)`, bords `#98989D` ; lettres A/B au-dessus gardées | A, B, L, ⌫ |
| **Repères** (sur la piste) | trait 3 × 14 px **jaune `#FFD60A`** centré sur le rail, numéro 11/700 jaune dessous | 1…9, ⌥1…9, P, S |
| **Poser un repère**, **Repères** | fin de la rangée de position, 44 pt ronds, sans fond | M |
| **Lecture/Pause** | centre, **68 pt** rond, fond `--accent-fill` (#C2410C, blanc dessus 5,2:1), icône 30 px blanche, ombre `0 6px 18px rgb(0 0 0 / .4)` | Espace |
| **Revenir au début, ±5 s, image par image** | autour de Lecture, écart 12 px : ±5 s en **52 pt** (icône 28 px), les autres 48 pt, sans fond | 0, ← →, `,` `.` |
| **Vitesse** | pilule 48 pt `--radius` 14, fond `rgb(255 255 255 / .1)` faite des trois éléments accolés (−, `<select>`, +, `gap: 0`, coins arrondis aux bouts). `<select>` : `appearance: none`, transparent, 17/600 centré, 64 px min. Seul (< 480 px) : coins arrondis partout | ↑ ↓ − + |
| **Hauteur** (vidéo locale) | pilule 48 × 52 min, même fond, à 10 px de la vitesse. Modifiée : texte `--accent` sur `rgb(255 159 67 / .2)` | ⇧↑ ⇧↓ ⌥⇧ H |
| **A, B, Boucle** | trois boutons accolés 48 pt (44 de large), pilule `rgb(255 255 255 / .1)`, 15/700. Borne posée (`.set`) : texte `--accent` sur `rgb(255 159 67 / .2)` (5,6:1). Boucle active : fond `--accent-fill` intérieur, icône blanche (`border: 4px solid transparent` + deux fonds `padding-box`/`border-box`) | A, B, L |
| **Ajuster la boucle**, **Plein écran** | pilules séparées 48 pt, `--radius` 14, même fond | F |
| **Pilule PDF** (`.pdf-bar`) | flottante : `position: absolute`, centrée, `bottom: 16px` (`.pdf { position: relative }`), `padding: 4px`, `border-radius: 18px`, fond `rgb(255 255 255 / .86)` / `rgb(38 38 42 / .86)` + flou, filet `--separator`, `--shadow-floating`, `max-width: calc(100% - 24px)`. Zoom 44 pt icône `--text`, « Largeur »/« 125 % » 15/600 `--accent` ; trait 1 × 24 ; Reculer et Avancer 48 pt, compteur 15/600 entre les deux (ordre visuel par `order`, DOM inchangé). `.pdf-pages` : `padding: 20px 20px 88px` (la dernière page passe au-dessus de la pilule) | ⌘− ⌘0 ⌘+, Page↑ Page↓, Espace, ← → |
| **Transport Guitar Pro** | même barre, mêmes tailles (−/vitesse/+ en pilule, état BPM 15 px `#A1A1AA`, Revenir 48, Lecture 68 ambre, mesure « 12 / 64 » 15/600, A/B/Boucle, Pistes en pilule). Curseur alphaTab : temps `#C2410C`, mesure `rgb(194 65 12 / .08)`, sélection `rgb(255 159 67 / .3)` | comme aujourd'hui |
| **Lecteur actif** (deux lecteurs) | anneau 2 px `--accent` ajouté à l'ombre de la barre flottante (remplace le trait du haut) | – |
| **Bulles** (boucle, hauteur, repères, pistes) | fond `rgb(44 44 48 / .96)` + flou, `--radius-l`, filet `rgb(255 255 255 / .08)`, ombre de la barre, `padding: 12px`, boutons 44 pt, ancrage inchangé ; A/B (`.adjust-letter`) en `--accent` | Échap |
| **Métronome** (bulle) | inchangée (style `.menu`, Démarrer 64 pt plein) ; « − » et « + » deviennent des icônes SVG (mêmes tracés que la vitesse), `aria-label` inchangés | K, ↑ ↓ |

**Largeurs (`@container`, panneau)** : une rangée de commandes au-delà de **920 px** (la barre agrandie demande environ 914 px ; à mesurer, comme à l'étape 4), sinon Lecture et ses voisins en rangée centrée puis vitesse à gauche / boucle à droite. Guitar Pro : une rangée de 760 à 920 px. Sous 480 px (règle actuelle gardée) : image par image, plein écran et −/+ masqués, et en plus Lecture 60 pt, marges de la barre 8 px, `--radius-l`.

## 3. États

- **Chargement** : « Chargement… » après 0,5 s (inchangé) ; la barre est là, grisée (`disabled`, opacité 0,4).
- **Vide** (ni tablature ni vidéo), **erreurs** (fichier introuvable, vidéo illisible, PDF protégé ou illisible, GP illisible ou vide), **YouTube** (hors connexion avec Réessayer, lien invalide, vidéo introuvable, lecture interdite) : textes et boutons inchangés ; icône 40 px `--secondary`, titre 17/600, sur `--surface`.
- **Hors connexion** : seul YouTube est touché (message ci-dessus, nouvel essai automatique).

## 4. Textes

Aucun texte nouveau. Le retour reste « Morceaux » (la maquette dit « Bibliothèque ») ; les libellés PDF restent « Zoom arrière / Ajuster à la largeur / Zoom avant / Reculer / Avancer » (la maquette dit « Dézoomer, Page précédente… »).

## 5. Mouvement

Aucune animation nouvelle. Transitions existantes de 0,15 s (opacité, fond) coupées sous `prefers-reduced-motion: reduce` (règle globale actuelle) ; défilement PDF déjà `auto` sous `reduce`.

## 6. Écarts avec la maquette

Repères et Plein écran restent où le DOM les met (fin de la rangée de position, fin du groupe boucle) au lieu d'encadrer Lecture : les déplacer demanderait de réorganiser le JSX. Revenir au début et Ajuster la boucle, absents de la maquette, sont gardés. Poignée du séparateur en `--secondary` pour le contraste.

## 7. Règles HIG appliquées

- `hig-foundations` (color, dark mode, accessibility, typography, layout) : un seul accent ambre, transport sombre dans les deux modes comme les lecteurs Apple, AA vérifié (blanc sur `#C2410C` 5,2:1 ; ambre sur pilule 5,6:1 ; `#A1A1AA` sur la barre 7:1), police système, chiffres tabulaires, zones sûres en plein écran.
- `hig-patterns` (playing audio and video, full-screen, loading, feedback) : transport toujours visible et stable, Lecture dominante, annonces vocales inchangées.
- `hig-components-controls` / `hig-components-menus-and-actions` / `hig-components-presentation` : segmented control, curseur de position, pilules groupées, popovers ancrés.
- `hig-inputs` (touch, keyboard, pointer) : 44 pt minimum, 48-68 pt pour le transport (guitare en main, iPad à un mètre), raccourcis Mac inchangés, survol.
- `hig-platforms` (iPadOS, macOS) : panneaux côte à côte en paysage et sur Mac, empilés en portrait et Split View, barre flottante en matière floutée.
