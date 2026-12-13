# Fiche UX : maîtrise à la relecture (« À rejouer »)

**En une phrase** : quand Clément coche « Joué », il peut dire d'un toucher que le morceau est « à revoir » ; l'appli espace alors les reprises comme une répétition espacée : un morceau maîtrisé revient de moins en moins souvent, un morceau à revoir revient vite.

## 1. Principe : des boîtes, comme des fiches de révision

Chaque morceau Terminé est dans une **boîte** de 0 à 4. Chaque boîte a un intervalle de reprise :

| Boîte | 0 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| Revient après | 3 jours | 1 semaine | 2 semaines | 1 mois | 2 mois |

- **Joué, maîtrisé** (le cas courant, un seul toucher) : le morceau monte d'une boîte (au plus 4).
- **Joué, à revoir** : il retombe en boîte 0, il revient dans 3 jours.
- **Échéance** = date de dernière lecture + intervalle de sa boîte. Rien n'est stocké de plus : l'échéance se calcule.

Pourquoi c'est mieux que « maîtrisé / à revoir » seul : un morceau maîtrisé trois fois de suite ne revient plus que tous les deux mois, et laisse la place à ceux qui en ont besoin. Un seul choix à faire, et seulement quand ça n'a pas été.

## 2. Nouvel ordre des propositions

`replayOrder` (aujourd'hui : jamais rejoués, puis le plus ancien) devient :

1. Les jamais rejoués d'abord (ordre de la bibliothèque).
2. Puis par **retard relatif** décroissant : temps écoulé depuis la lecture ÷ intervalle de la boîte. Un « à revoir » joué il y a 4 jours (4/3 = 1,3) passe avant un maîtrisé en boîte 4 joué il y a 6 semaines (42/60 = 0,7).
3. Égalité : ordre de la bibliothèque.

La carte garde ses 3 lignes même si rien n'est en retard : on montre les plus proches de l'échéance. Rien d'autre ne change (Autre morceau, Nouvelle liste, liste gardée sur l'appareil).

## 3. Disposition

**Carte « À rejouer »**, aucune place en plus. Le bouton « Autre morceau », aujourd'hui désactivé sur une ligne cochée, laisse sa place à un bouton bascule **À revoir** sur cette ligne :

```
│ (○)  Hotel California                  [⇄ Autre morceau] │   non cochée
│      Eagles · Joué il y a 12 jours                        │
│ ───────────────────────────────────────────────────────── │
│ (✓)  Sultans of Swing                  [↺ À revoir]      │   cochée = maîtrisé
│      Dire Straits · Revient dans 2 semaines               │
│ ───────────────────────────────────────────────────────── │
│ (✓)  Wish You Were Here                [↺ À revoir ●]    │   cochée, à revoir activé
│      Pink Floyd · Revient dans 3 jours                    │
```

**Écran du morceau** : à côté de la case « Joué » cochée apparaît le même bouton bascule **À revoir** (même place, même aspect). Il disparaît si on décoche.

`‹ Morceaux | Titre | [✓ Joué] [↺ À revoir] | ↗ YouTube | Tablatures | (♩)`

## 4. Commandes

| Commande | Aspect | Clavier |
|---|---|---|
| **À revoir** (carte) | `.text-button` 44 pt à la place de « Autre morceau » : icône flèche circulaire 18 px + « À revoir » 15/600 `--accent`. Activé (`aria-pressed="true"`) : fond `--accent-soft`, texte `--accent-strong`, comme « Joué ». Sous 600 px, texte en `.visually-hidden` (`title` gardé) | Tab, Espace |
| **À revoir** (écran du morceau) | `<button aria-pressed>` 44 pt, `--radius-m`, fond `--fill`, même aspect que « Joué ». Sous 480 px, icône seule | **R** (sans modificateur, hors champ, `aria-keyshortcuts="R"`) |
| **Détail de la ligne** | Non cochée : « Joué il y a… » (inchangé). Cochée : « Revient dans 3 jours / 1 semaine / 2 semaines / 1 mois / 2 mois » | – |

Mouvement : bascule en 150 ms, coupée sous `prefers-reduced-motion`.

## 5. Données, sauvegarde, synchro

- **Nouveau champ** `box?: number` dans `Song` (0 à 4 ; absent = jamais noté). Ajouté à `backupFields` : il passe donc dans le fichier de sauvegarde et dans la synchro gist, comme `playedAt`. Gardé au réimport (`importedSong`).
- **Cocher « Joué »** : `playedAt` = maintenant et `box` = boîte précédente + 1. **À revoir** activé : `box` = 0. Désactivé : `box` revient à précédente + 1. **Décocher** : `playedAt` et `box` reviennent tous deux à leur valeur d'avant (le mécanisme d'annulation `playedPrevious` retient aussi la boîte).
- **Morceaux déjà rejoués sans boîte** : traités comme boîte 1 (une semaine) jusqu'à la prochaine note. Pas de migration.
- Fonctions pures dans `library.ts` : `nextBox(box, again)`, `dueAt(song)`, `lateness(song, now)`, `playedLabel` complété par `dueLabel(song, now)`.

## 6. Textes et VoiceOver

- Bouton : `aria-label` « À revoir : Hotel California », `aria-pressed`. Sur l'écran du morceau : « À revoir », `title` « À revoir (R) ».
- Annonces : « Hotel California : joué, revient dans 2 semaines. » ; « Hotel California : à revoir, revient dans 3 jours. »
- Pas de mot de reproche, pas de score, pas de compteur de boîtes affiché.

## 7. Tests attendus

- `nextBox` : monte de 1, plafond 4 ; à revoir → 0 ; absent → 1 puis 2.
- `replayOrder` : jamais rejoués d'abord, puis retard relatif décroissant, égalités dans l'ordre de la bibliothèque ; non-Terminés exclus.
- `dueLabel` pour chaque boîte.
- `setPlayed` : cocher, basculer À revoir, décocher remet `playedAt` et `box` d'avant.
- `backup` et synchro : `box` écrit, relu, appliqué ; gardé au réimport.

## 8. Décisions de Clément

Recommandations retenues : boîtes de répétition espacée ; intervalles 3 j, 1 sem., 2 sem., 1 mois, 2 mois ; « maîtrisé » par défaut en cochant, « À revoir » en second toucher ; « À rafraîchir » de « Ma pratique » passe aux échéances ; morceaux déjà rejoués en boîte 1.
