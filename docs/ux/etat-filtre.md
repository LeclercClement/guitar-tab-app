# Fiche UX : état des morceaux et filtre de la liste

**En une phrase** : dans la liste des morceaux, Clément marque un morceau « En cours » ou « Terminé » d'un toucher sur le rond au début de la ligne, et retrouve un morceau en tapant un bout de nom d'artiste ou de morceau, ou en n'affichant qu'un état.

## 1. Décisions

- **Trois états, un seul geste** : À travailler (par défaut, aucun champ enregistré), En cours, Terminé. Le rond en tête de ligne (comme dans Rappels) passe à l'état suivant à chaque toucher : À travailler → En cours → Terminé → À travailler. Trois états seulement : le cycle reste prévisible et une erreur se répare en deux touchers. Pas de bulle ni de menu (deux touchers pour chaque marquage).
- **Depuis la liste seulement.** On marque un morceau en revenant à la liste, là où on le voit parmi les autres. La barre du morceau est déjà pleine (YouTube, tablatures, métronome) : rien n'y est ajouté.
- **Enregistrement** : champ `status?: 'learning' | 'done'` dans `Song` (absent = À travailler), écrit avec `updateSong` (aucune écriture si la valeur ne change pas), gardé par `importedSong` au réimport.
- **Recherche** : un texte trouvé dans le nom de l'artiste ou du morceau, sans tenir compte des majuscules ni des accents (« beyonce » trouve « Beyoncé »). Une fonction pure dans `library.ts`, avec un petit test. Si le texte correspond à l'artiste, tous ses morceaux s'affichent. Les sections sans résultat disparaissent.
- **Recherche et filtre ne sont pas enregistrés** : ils restent tant que l'appli est ouverte (on les retrouve en revenant d'un morceau, car `App` reste monté), et repartent de « Tous », champ vide, au lancement. Un filtre oublié d'une séance à l'autre cacherait des morceaux sans qu'on comprenne pourquoi.
- **Un morceau qu'on vient de marquer reste à sa place** jusqu'au prochain changement de recherche ou de filtre, même s'il ne correspond plus au filtre. Sinon, avec « À travailler » affiché, la ligne disparaîtrait sous le doigt avant d'atteindre « Terminé ».

## 2. Disposition (identique en paysage, en portrait et sur Mac, colonne de 720 pt)

```
│ Morceaux                                  Réimporter   ⋯ │  barre (inchangée)
│ ┌─ 🔍 Rechercher un artiste ou un morceau ───────── ⊗ ─┐ │  44 pt
│ [   Tous   | À travailler |  En cours  |  Terminés     ] │  44 pt
│ EAGLES                                                    │
│ ┌──────────────────────────────────────────────────────┐ │
│ │ ◐  Hotel California                                › │ │  60 pt
│ │    1 Guitar Pro · 1 PDF · Vidéo                       │ │
│ │ ○  Take It Easy                                    › │ │
│ └──────────────────────────────────────────────────────┘ │
│                 3 morceaux sur 42 · 1,2 Go utilisés       │
```
Champ et contrôle segmenté sous la barre, dans la colonne, sans être collants (ils défilent avec la liste, comme sur iOS). Ils n'apparaissent que s'il y a des morceaux et pendant aucun import. Le rond est un `<button>` frère du bouton de la ligne dans le `<li>` (pas de bouton dans un bouton).

## 3. Commandes

| Commande | Rôle | Taille | Clavier |
|---|---|---|---|
| **Rond d'état** (SVG au trait, 22 pt) | passe à l'état suivant. À travailler : cercle vide `--secondary` ; En cours : cercle à moitié plein `--accent` ; Terminé : cercle plein `--accent` avec coche blanche. La forme change, pas seulement la couleur | 44 pt de large, toute la hauteur de la ligne (60 pt) | Tab puis Espace |
| **Champ de recherche** | `<input type="search">`, filtre à chaque frappe ; loupe au trait en tête, bouton d'effacement natif de Safari ; fond `--surface`, coins de 10 pt, texte 17 px (pas de zoom sur iPad) ; `enterkeyhint="search"`, `autocomplete`, `autocorrect` et `spellcheck` coupés | 44 pt de haut, toute la largeur | ⌘F : place le curseur dans le champ (liste seulement) ; Échap : vide le champ |
| **Filtre d'état** | contrôle segmenté Tous / À travailler / En cours / Terminés, classe `.segmented` existante (boutons radio), toute la largeur | 44 pt | ← → entre les segments |
| **Tout afficher** | dans l'état vide : vide le champ et revient à « Tous » | `.text-button`, 44 pt | – |

Les flèches ↑ ↓ de la liste continuent de passer d'un morceau à l'autre (sélecteur `.song`, pas tous les boutons). La règle CSS qui masque `.segmented` sous 600 px vise la barre du morceau : elle ne doit pas cacher ce filtre.

## 4. États

- **Chargement**, **liste vide** (aucun morceau importé), **import en cours** : inchangés, sans champ ni filtre.
- **Aucun résultat** : à la place des sections, titre « Aucun morceau ne correspond », texte secondaire, bouton « Tout afficher » (`.empty`, sans `margin-top: 15vh` pour rester sous le champ).
- **Erreur d'écriture de l'état** : bannière d'erreur existante « L’état du morceau n’a pas pu être enregistré. », le rond revient à l'état précédent.
- **Hors connexion** : rien de particulier, tout est local.

## 5. Textes

Champ : `placeholder` et `aria-label` « Rechercher un artiste ou un morceau ». Filtre : `aria-label` « Afficher », segments « Tous », « À travailler », « En cours », « Terminés ». Rond : `aria-label` « État : En cours » (puis le nom du morceau est lu par la ligne voisine), `title` « État : En cours. Toucher pour passer à Terminé ». Zone `aria-live` après un toucher : « Hotel California : Terminé. ». Pied : « 42 morceaux » sans filtre, « 3 morceaux sur 42 » avec. Vide : « Aucun morceau ne correspond », « Essayez un autre nom ou un autre état. », « Tout afficher ».

## 6. Règles HIG appliquées

- `hig-components-search` (search fields) : champ en haut de la liste, filtrage à la frappe, bouton d'effacement, texte d'invite qui dit ce qu'on cherche.
- `hig-components-controls` (segmented controls) : choix exclusif court, quatre segments au plus, libellés d'un ou deux mots.
- `hig-components-layout` (lists and tables) : liste groupée inchangée, repère d'état en tête de ligne comme dans Rappels, chevron gardé pour ouvrir.
- `hig-patterns` (feedback, searching) : effet immédiat et réversible, état vide qui explique et propose une sortie, pas de ligne qui disparaît sous le doigt.
- `hig-inputs` (touch, keyboards) : cibles de 44 × 60 pt séparées du reste de la ligne, ⌘F et Échap sur Mac.
- `hig-foundations` (color, dark mode, accessibility, writing) : `--accent` et `--secondary` existants en clair et en sombre, état lisible par la forme et annoncé aux lecteurs d'écran, textes courts en français.
- `hig-platforms` (iPadOS, macOS) : même disposition partout, clavier en plus sur Mac.

## 7. Écarté

Marquage depuis l'écran du morceau, glissement sur la ligne, appui long et menu contextuel, autres états, dates ou progression en pourcentage, filtre par artiste séparé (la recherche le couvre), tri par état, nombre de morceaux dans chaque segment, filtre retenu entre deux lancements.

## 8. À faire valider par Clément

1. Rond qui fait défiler les trois états, depuis la liste seulement.
2. Nom de l'état par défaut : « À travailler ».
3. Recherche et filtre oubliés au relancement de l'appli.
