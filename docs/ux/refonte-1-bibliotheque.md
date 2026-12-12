# Fiche UX : refonte « Studio », tranche 1 (fondations et bibliothèque)

**En une phrase** : Clément retrouve un morceau d'un coup d'œil (filtre d'état, artiste, recherche) et l'ouvre d'un toucher, dans une bibliothèque sobre à l'accent ambre.

Maquettes validées : `Main.dc.html` (système), `Library.dc.html` (bibliothèque). Hors périmètre : l'écran du morceau (il prend seulement les nouveaux jetons).

## 1. Jetons (`:root` de `src/App.css`, clair / sombre via `prefers-color-scheme`)

**Gardés, nouvelles valeurs** (le reste de l'appli les utilise : ne pas renommer) :

| Jeton | Clair | Sombre | Rôle |
|---|---|---|---|
| `--bg` | `#F5F5F7` | `#0B0B0D` | fond de page |
| `--surface` | `#FFFFFF` | `#1C1C1F` | cartes, volets PDF, bannières |
| `--text` | `#1D1D1F` | `#F5F5F7` | texte |
| `--secondary` | `#6E6E73` | `#A1A1AA` | texte secondaire (sur `--bg` / `--surface` seulement) |
| `--separator` | `rgb(0 0 0 / .08)` | `rgb(255 255 255 / .10)` | filets |
| `--accent` | `#C2410C` | `#FF9F43` | texte d'accent, anneau de focus |
| `--accent-fill` | `#C2410C` | `#C2410C` | fond des boutons pleins (blanc dessus : 5,2:1) |
| `--destructive` / `--destructive-fill` | inchangés | inchangés | |
| `--segment` | `#FFFFFF` | `#3A3A3F` | pastille du contrôle segmenté (valeur de `Song.dc.html`) |

**Ajoutés** : `--sidebar` `#FBFBFD` / `#121214` ; `--elevated` `#FFFFFF` / `#232327` (menu, dialogues) ; `--fill` `rgb(120 120 128 / .12)` / `/ .24` (recherche, piste du segmenté, badges, survol) ; `--fill-text` `#545458` / `#A1A1AA` (texte sur `--fill`) ; `--accent-soft` `rgb(194 65 12 / .10)` / `rgb(255 159 67 / .15)` ; `--accent-strong` `#9A3412` / `#FF9F43` (texte sur `--accent-soft`) ; `--success` `#166B2F` / `#30D158` et `--success-soft` `rgb(26 127 55 / .10)` / `rgb(48 209 88 / .14)` ; `--destructive-soft` `rgb(215 0 21 / .08)` / `rgb(255 105 97 / .16)` ; `--shadow-raised` `0 1px 2px rgb(0 0 0 / .06), 0 2px 8px rgb(0 0 0 / .04)` / `0 1px 2px rgb(0 0 0 / .5)` ; `--shadow-floating` `0 12px 32px rgb(0 0 0 / .14)` / `/ .55` ; `--radius-s` 8, `--radius-m` 12, `--radius-l` 16, `--radius-xl` 22 ; quatre teintes de monogramme `--tint-1..4` (fond) et `--tint-1..4-ink` (lettres), valeurs `tints` de `Library.dc.html` (contraste 6:1 et plus).
Espacements : multiples de 4 écrits en dur (4, 8, 12, 16, 24, 32, 48), pas de variable de plus. Seule variable : `--page-x` (20 px, 32 px en mise en page large).

Écarts voulus avec la maquette, pour le contraste AA (mesuré) : `#C2410C` sur `--accent-soft` = 4,1:1, d'où `--accent-strong` ; `#6E6E73` sur `--fill` = 4,1:1, d'où `--fill-text` ; `#1A7F37` sur `--success-soft` = 4,4:1, d'où `#166B2F`.

**Typo** : `font-family: -apple-system, BlinkMacSystemFont, system-ui, sans-serif`. Grand titre 34/700, `letter-spacing: -0.02em` ; titre 22/600 ; corps 17 ; texte de bouton 15/600 ; légende 13 ; badges 12/600. Chiffres (nombres, octets) en `tabular-nums`.

**Écran du morceau, sans y toucher autrement** : `.segmented` prend `background: var(--fill)` (au lieu de `--surface`, devenu blanc) ; le survol `.text-button`, `.icon-button`, `.menu-item` passe à `--fill` ; dans `.player`, `--accent: #FF9F43` (au lieu de `#4da3ff`, comme dans `Song.dc.html`). Supprimer la règle `.song[aria-current] .secondary { color: #545458 }` (plus de ligne teintée).

## 2. Disposition

« Large » = `@media (min-width: 1000px) and (orientation: landscape)` : iPad paysage (1080 pt et plus), fenêtre Mac. Sinon (iPad portrait, Split View, fenêtre étroite) : sans barre latérale.

```
Large                                           Étroit
┌ sidebar 280 ┬─────────────────────────────┐   ┌──────────────────────────────┐
│ ● Tous   12 │ Morceaux       [↻ Réimporter] ⋯│   │ Morceaux   [↻ Réimporter] ⋯ │ barre collante
│ ◐ En cours 4│ (bannières)                    │   │ (bannières)                  │
│ ○ À trav.  5│ [🔍 Rechercher…              ] │   │ [🔍 Rechercher…            ] │
│ ● Terminés 3│ Eagles                         │   │ [Tous|À travailler|En cours|…]│
│ Artistes    │ [HC Hotel California ◐ En cours]│   │ Eagles                       │
│ (E) Eagles 2│ [TE Take It Easy     ● Terminé]│   │ [carte] [carte]              │
└─────────────┴────────────────────────────────┘   └──────────────────────────────┘
```

Un seul exemplaire de chaque élément dans le DOM (les tests cherchent `radio "En cours"` une seule fois). Ordre : `header.bar`, puis `main` : bannières, recherche, `<nav aria-label="Bibliothèque">` (le groupe radio existant + la liste des artistes), sections, pied. En large, la `nav` passe en `position: fixed` à gauche (280 px, toute la hauteur, `overflow-y: auto`, fond `--sidebar`, filet droit `--separator`, `padding-top: calc(24px + env(safe-area-inset-top))`, `padding-left` + `safe-area-inset-left`) et `.app:has(.sidebar)` reçoit `padding-left: 280px`. En étroit, la liste des artistes est masquée et le groupe redevient le contrôle segmenté. La `nav` n'existe que si la liste est affichée (des morceaux, pas d'import en cours), comme le filtre aujourd'hui.

- **Barre** : collante, fond actuel flouté, `min-height: 64px`, `h1` « Morceaux » en grand titre. `scroll-padding-top: calc(64px + env(safe-area-inset-top))`.
- **Cartes** : `ul.songs` en grille `repeat(auto-fill, minmax(min(100%, 320px), 1fr))`, `gap: 12px` ; le `<li>` est la carte (`--surface`, `--radius-l`, `--shadow-raised`, `min-height: 76px`) qui contient les deux boutons frères, comme aujourd'hui. Titre de section : 13/600 `--secondary`, casse normale.

## 3. Commandes

| Commande | Place, taille, aspect | Clavier |
|---|---|---|
| **Réimporter** | barre ; 44 pt, `--radius-m`, fond `--accent-soft`, texte `--accent-strong` 15/600, icône flèche circulaire 18 px | ⌘O (`aria-keyshortcuts="Meta+O"`) |
| **⋯** (« Plus d’options ») | barre ; rond 44 pt fond `--fill`, trois points en SVG. Menu : fond `--elevated`, `--radius-m`, `--shadow-floating`, items 44 pt ; `top: calc(env(safe-area-inset-top) + 60px)`, `right: calc(var(--page-x) + env(safe-area-inset-right))` | ⌘S pour Sauvegarder |
| **Recherche** | 44 pt, fond `--fill`, `--radius-m`, loupe 18 px, texte 17 px | ⌘F (`aria-keyshortcuts="Meta+F"`), Échap vide |
| **Filtres** (large) | lignes de 44 pt, `--radius-s`+2 (10), `StatusIcon` 16 px pour les trois états (rien pour Tous, texte aligné), nombre à droite `aria-hidden`, `tabular-nums`. Sélection : fond `--accent-soft`, texte `--accent-strong` 600 | Tab puis ↑ ↓ (boutons radio) |
| **Filtres** (étroit) | `.segmented` : piste `--fill` `--radius-m`, pastille `--segment` `--shadow-raised` ; nombres et icônes masqués | ← → |
| **Artiste** | sidebar, bouton 44 pt : pastille ronde 26 px (initiales, teinte de l'artiste), nom, nombre de morceaux visibles `aria-hidden`. Fait défiler jusqu'à `#artist-<i>` (`scrollIntoView({ block: 'start' })`) et met le focus sur la première carte (`preventScroll`). Ne liste que les sections affichées | Tab, Entrée |
| **Carte (ouvrir)** | bouton `.song` sur toute la carte sauf la pastille : monogramme 52 px `--radius-m`, titre 17/600 sur une ligne avec points de suspension, badges = `describeSong(song).split(' · ')` (22 px, `--fill`, `--fill-text`, 12/600). Plus de chevron. Morceau retenu : anneau 2 px `--accent` sur le `li` | ↑ ↓ (inchangé) |
| **Pastille d'état** | bouton `.status`, à droite, 44 pt de haut, contenant une pilule 28 px : `StatusIcon` 14 px + libellé 13/600. À travailler `--fill`/`--fill-text` ; En cours `--accent-soft`/`--accent-strong` ; Terminé `--success-soft`/`--success`. `aria-label`, `title` et le cycle inchangés | Tab, Espace |
| **Fermer** (bannière) | 44 pt, croix SVG 14 px `--secondary` | – |

Focus : anneau 3 px `--accent` ; pour la carte, `li:has(.song:focus-visible)` porte l'anneau. Survol (`hover: hover`) : carte un peu plus foncée (`--fill` en fond de `.song`). Appui : opacité 0,6 (inchangé).

Monogramme : nouvelle fonction pure `monogram(name)` dans `library.ts` (initiales des deux premiers mots commençant par une majuscule ou un chiffre, sinon première lettre ; « Sultans of Swing » → « SS ») et `tintIndex(artist)` (somme des codes de caractères modulo 4, même teinte pour un artiste). Un petit test chacune. Monogrammes `aria-hidden`, teinte via `data-tint`.

## 4. États

- **Chargement** : rien (inchangé, IndexedDB répond vite).
- **Vide (premier import)** : centré, largeur 480 max : carré 64 px `--radius-l` fond `--accent-soft` avec la note de musique de la maquette (`--accent-strong`), titre 22/600, texte, bouton plein 50 pt `--accent-fill` `--radius-m`+2 (14), arbre en carte `--surface` `--shadow-raised` `ui-monospace`. Sans sélecteur de dossier : bannière d'erreur.
- **Aucun résultat** : inchangé, sous la recherche.
- **Import en cours** : carte centrée `--surface`, `--radius-l`, `--shadow-raised`, padding 24, 480 max : titre 22/600, `<progress>` (`accent-color: var(--accent-fill)`), chiffres `tabular-nums`, Annuler. Pas de sidebar, de recherche ni de filtres.
- **Bannières** : `--surface` + `--shadow-raised`, `--radius-l`-2 (14), icône 20 px au trait à gauche (« i » cerclé `--accent`). Erreur (`role="alert"`) : fond `--destructive-soft`, texte `--text`, icône triangle `--destructive`.
- **Dialogues** (« Tout effacer », morceaux disparus) : `--elevated`, `--radius-l`, `--shadow-floating`, 400 px max, titre 17/600 ; boutons de 44 pt côte à côte, destructif plein. Fond `rgb(0 0 0 / .35)` inchangé.
- **Hors connexion** : rien de particulier, tout est local.

## 5. Textes

Tous les textes, libellés et rôles ARIA actuels restent identiques (« Morceaux », « Réimporter », « Plus d’options », « Afficher », « Tous / À travailler / En cours / Terminés », « État : … », « Fermer »…). Ajouts : titre « Artistes » dans la sidebar (13/600 `--secondary`), `aria-label="Bibliothèque"` sur la `nav`.

## 6. Mouvement

`html { scroll-behavior: smooth }` seulement sous `prefers-reduced-motion: no-preference` (saut vers un artiste). Transitions de 0,15 s existantes, coupées (`transition: none`) sous `reduce`. Pas d'autre animation.

## 7. Règles HIG appliquées

- `hig-foundations` (color, dark mode, typography, layout, accessibility) : un seul accent, couleurs adaptées au mode sombre, AA vérifié jeton par jeton, police système, grand titre, grille de 4, zones sûres.
- `hig-platforms` (iPadOS, macOS) : barre latérale en paysage et sur Mac, repliée en portrait et Split View ; raccourcis ⌘O, ⌘F, ⌘S.
- `hig-components-layout` (sidebars, lists, collections) : sidebar de filtres et de navigation, collection de cartes en sections par artiste.
- `hig-components-controls` (segmented controls) et `hig-components-search` : segmenté en étroit, recherche en tête.
- `hig-components-menus`, `hig-components-presentation` (alerts) : menu flottant, deux choix clairs, destructif distinct.
- `hig-inputs` (touch, pointer, keyboard) : 44 pt partout, pastille d'état séparée de la carte, survol, focus visible.
- `hig-patterns` (feedback, loading, file management) : bannières avec icône, progression chiffrée annulable, état vide qui guide.

## 8. Écarté (et à faire valider par Clément)

Le logo « Guitare » en tête de sidebar (décoratif) ; le stockage utilisé en bas de sidebar (reste dans le pied de liste) ; le titre qui change selon le filtre (« Tous les morceaux » : le `h1` reste « Morceaux ») ; la bannière verte « succès » (une seule bannière d'info) ; les animations d'ouverture des dialogues.
