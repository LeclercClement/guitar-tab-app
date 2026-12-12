# Fiche UX : plan de travail (« À rejouer »)

**En une phrase** : en ouvrant la bibliothèque, Clément voit trois morceaux terminés à reprendre, en ouvre un d'un toucher, et coche ceux qu'il a rejoués, sans retard ni score.

## 1. Décisions

- **Donnée** : `playedAt?: number` dans `Song` (millisecondes, absent = jamais rejoué). Écrite seulement par `updateSong`, depuis une case cochée à la main. **Jamais** à l'ouverture d'un morceau, à la lecture de la vidéo ou de la tablature. Gardée au réimport (`importedSong` : `playedAt: old?.playedAt`) et ajoutée à `backupFields` (passe comme `status` dans `buildBackup`, `parseBackup` et `applyBackup`). Comme tout appel à `updateSong`, cocher compte dans le rappel de sauvegarde.
- **Liste courante retenue sur l'appareil** (jamais dans la sauvegarde) : `localStorage` `replayPlan` = `{ ids, drawnAt, skipped }`. Elle survit au rechargement de la page. Une ligne est **cochée si `playedAt >= drawnAt`** : la case de l'écran du morceau et celle de la carte disent donc toujours la même chose, sans deuxième état à tenir à jour.
- **Annuler** : en cochant, on retient la date précédente dans `localStorage` `playedPrevious` (`{ [id]: number | null }`). En décochant, on la remet (`null` : le champ est retiré, « Jamais rejoué ») et on efface l'entrée.
- **Rotation** (fonction pure `replayOrder(songs)` dans `library.ts`) : seuls les Terminés. D'abord ceux sans `playedAt`, puis par `playedAt` croissant. En cas d'égalité, l'ordre de la bibliothèque (`bySong`). La liste prend les 3 premiers, ou 1 ou 2 s'il n'y a que 1 ou 2 Terminés.
- **Affichage** (fonction pure `replayList(songs, plan)`) : on garde les `ids` du plan qui sont encore Terminés et présents, puis on complète jusqu'à 3 avec la rotation. Un morceau qui change d'état ou qui est retiré quitte donc la carte sans bruit, et un autre prend sa place, non coché.
- **Autre morceau** : remplace la ligne par le premier morceau de la rotation qui n'est pas affiché et pas dans `skipped`, puis ajoute le morceau écarté à `skipped`. Si plus rien ne reste, on reprend ceux de `skipped`, dans l'ordre. `skipped` est vidé à chaque nouvelle liste : le morceau écarté repasse dans la rotation. Le bouton est **désactivé sur une ligne cochée** et **absent** s'il n'y a aucun autre Terminé.
- **Liste terminée** : quand toutes les lignes sont cochées, la liste reste affichée, cochée, ce qui laisse le temps d'annuler un toucher manqué. L'en-tête dit « Les 3 sont joués. » et propose **Nouvelle liste**. La liste suivante se tire en touchant ce bouton, ou d'elle-même au prochain lancement de l'appli (chargement de la page) si la liste était déjà complète. Les morceaux qu'on vient de jouer passent en fin de rotation, puisque leur date est la plus récente.
- **Écran du morceau, case « Joué »** : affichée **seulement pour un morceau Terminé** (la rotation ne concerne que ceux-là, et la barre est déjà pleine). Elle est cochée si `playedAt` tombe **aujourd'hui** (jour local). La cocher enregistre maintenant. La décocher remet la date précédente (même mécanisme `playedPrevious`). Pour un morceau qui n'est pas Terminé, il n'y a pas de case, et une date déjà enregistrée est gardée sans être affichée.
- **Aucun nouveau jeton.**

## 2. Disposition

Bibliothèque : la carte se place **après la recherche et le filtre** (la recherche reste en tête, comme sur iOS), avant la première section. Elle s'affiche seulement si la recherche est vide et le filtre sur « Tous ». Dès qu'on cherche, les résultats remontent sous le champ. Même place en paysage avec barre latérale, en portrait et sur Mac. La largeur est celle de la colonne (pas une cellule de la grille).

```
│ [🔍 Rechercher…                                  ] │
│ ┌ À rejouer ──────────────────────── Nouvelle liste┐│  en-tête : titre 17/600, légende 13
│ │ Des morceaux terminés à reprendre.               ││
│ │ (○)  Hotel California                 [⇄ Autre morceau] │  ligne 60 pt
│ │      Eagles · Joué il y a 12 jours              ││
│ │ ──────────────────────────────────────────────  ││  filet --separator, retrait 56
│ │ (✓)  Sultans of Swing                 [⇄ Autre morceau] │
│ │      Dire Straits · Jamais rejoué                ││
│ └──────────────────────────────────────────────────┘│
│ Eagles                                              │
│ [HC Hotel California          ● Terminé]            │  carte : « Joué il y a 12 jours » sous le titre
```

Écran du morceau : `‹ Morceaux | Titre (flex) | [✓ Joué] | ↗ YouTube | Tablatures | (♩)`. La case se place juste après le titre, avant les autres commandes. Le métronome reste au bout de la barre.

## 3. Commandes

| Commande | Place, taille, aspect | Clavier |
|---|---|---|
| **Carte « À rejouer »** | `<section aria-labelledby>`, `--surface`, `--radius-l`, `--shadow-raised`, marge haute 24, `padding: 4px 16px`. En-tête : `h2` 17/600, légende 13 `--secondary`. `<ul role="list">` de lignes `min-height: 60px` séparées par un filet `--separator` | – |
| **Case de ligne** | `<label>` de 44 × 60 pt à gauche, contenant un `<input type="checkbox">` en `.visually-hidden` et un rond SVG 24 px qui reprend les tracés de `StatusIcon` : vide (`undefined`, `--secondary`), coché (`done`, coche découpée, `--accent`). Anneau de focus 3 px `--accent` sur le label | Tab, Espace |
| **Titre (ouvrir)** | `<button>` qui occupe le reste de la ligne, appelle `open(song)`. Titre 17/600 sur une ligne avec points de suspension ; dessous, 13 px `--secondary`, `tabular-nums` : « Artiste · Joué il y a… ». Pas de classe `.song` : les flèches ↑ ↓ et `selectedRef` de la liste ne le visent pas | Tab, Entrée |
| **Autre morceau** | `.text-button` 44 pt à droite, icône deux flèches opposées 18 px au trait + « Autre morceau » 15/600 `--accent`. Sous 600 px, le texte passe en `.visually-hidden` (`title` gardé). Désactivé (opacité 0,4) sur une ligne cochée | Tab, Entrée |
| **Nouvelle liste** | `.text-button` 44 pt dans l'en-tête, présent seulement quand toutes les lignes sont cochées | Tab, Entrée |
| **Durée sur les cartes Terminé** | `<span>` 13 px `--secondary` entre `.song-name` et `.badges`, dans le bouton `.song` (lu avec le titre) | – |
| **Joué** (écran du morceau) | `<label>` 44 pt, `--radius-m`, fond `--fill`, texte `--text` 15/600, rond SVG 20 px + « Joué ». Coché : fond `--accent-soft`, texte et rond `--accent-strong`, comme le métronome en marche. Sous 480 px, le texte passe en `.visually-hidden` (rond de 44 pt) | **J** (sans modificateur, hors champ de saisie, `aria-keyshortcuts="J"`) |

Mouvement : le fond et le rond changent en 150 ms, sans transition sous `prefers-reduced-motion`. Une ligne remplacée apparaît sans animation.

## 4. États

- **Chargement**, **import en cours**, **bibliothèque vide** : pas de carte (la liste n'est pas affichée).
- **Aucun Terminé** : carte absente. Pas d'état vide, pas d'incitation.
- **1 ou 2 Terminés** : 1 ou 2 lignes, sans « Autre morceau ».
- **Erreur d'écriture** : la case revient à son état précédent et la bannière d'erreur existante affiche « La date de lecture n’a pas pu être enregistrée. »
- **Hors connexion** : rien de particulier, tout est local.

## 5. Textes et VoiceOver

- **Durées** (`playedLabel(playedAt, now)`, en jours calendaires locaux) : absent → « Jamais rejoué » ; 0 → « Joué aujourd’hui » ; 1 → « Joué hier » ; 2 à 13 → « Joué il y a N jours » ; 14 à 59 → « Joué il y a N semaines » (N = jours ÷ 7, arrondi vers le bas) ; 60 à 364 → « Joué il y a N mois » (jours ÷ 30) ; 365 et plus → « Joué il y a plus d’un an ». Une date future (horloge d'un autre appareil) donne « Joué aujourd’hui ».
- **Carte** : titre « À rejouer », légende « Des morceaux terminés à reprendre. ». Une fois complète : « Les 3 sont joués. », « Les 2 sont joués. » ou « C’est joué. », et le bouton « Nouvelle liste ».
- **Libellés accessibles** : case « Joué : Hotel California » (VoiceOver ajoute « case à cocher, cochée »). Autre morceau : `aria-label` « Autre morceau à la place de Hotel California », `title` « Autre morceau ». Écran du morceau : `aria-label` « Joué aujourd’hui », `title` « Joué aujourd’hui (J) ».
- **Annonces** (zone `aria-live` existante, et sur l'écran du morceau une zone `.visually-hidden` équivalente) : « Hotel California : joué aujourd’hui. » ; « Hotel California : date précédente remise. » ; « Sultans of Swing remplace Hotel California. » ; « Les 3 sont joués. »

## 6. Tests attendus

- `replayOrder` : jamais rejoués d'abord (ordre `bySong`), puis la date la plus ancienne ; les non-Terminés sont exclus.
- `replayList` : ids du plan conservés ; un id qui n'est plus Terminé ou plus présent est remplacé ; 0, 1, 2 Terminés donnent 0, 1, 2 lignes.
- Autre morceau : on prend le suivant hors liste et hors `skipped` ; le morceau écarté revient quand il ne reste rien ; `skipped` est vide dans une nouvelle liste.
- Ligne cochée si `playedAt >= drawnAt` ; décocher remet la date précédente ou retire le champ.
- `playedLabel` : aujourd'hui, hier (y compris à 00 h 30 pour une lecture de la veille à 23 h 30), 2, 13, 14, 59, 60, 364, 365 jours, absent, date future.
- `backup` : `playedAt` écrit, relu et appliqué ; `importedSong` garde `playedAt`.
- Composant : ouvrir un morceau ou lancer la lecture ne change pas `playedAt`.

## 7. Règles HIG appliquées

`hig-components-layout` (liste groupée en carte, comme Rappels), `hig-components-controls` (cases à cocher natives, rond comme Rappels), `hig-inputs` (cibles de 44 pt séparées du titre, raccourci J sur Mac), `hig-patterns` (effet immédiat et réversible, pas de ligne qui disparaît sous le doigt, pas de culpabilisation), `hig-foundations` (jetons existants en clair et en sombre, l'état se lit par la forme, annonces VoiceOver, mouvement coupé sous `reduce`).

## 8. À faire valider par Clément

1. La liste complète reste cochée jusqu'à « Nouvelle liste » ou jusqu'au prochain lancement de l'appli.
2. La case « Joué » de l'écran du morceau seulement pour les Terminés, cochée si la lecture date d'aujourd'hui, avec le raccourci J.
3. La carte cachée pendant une recherche ou avec un filtre autre que « Tous ».
4. L'artiste affiché sous le titre dans la carte.
