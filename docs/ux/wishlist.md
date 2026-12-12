# Fiche UX : état « Plus tard » (wishlist)

**En une phrase** : dans la bibliothèque, Clément marque d'un toucher sur la pilule d'état les morceaux qu'il envisage de commencer plus tard, et les retrouve avec le filtre « Plus tard ».

## 1. Décisions

- **Libellé « Plus tard »** : deux mots courts, compris sans explication, invariables (même texte sur la pilule et dans le filtre, comme « En cours »). « Envie » se lit mal comme état (« État : Envie ») ; « Wishlist » n'est pas français ; « À essayer » se confond avec « À travailler ».
- **Quatrième valeur du champ existant** : `status?: 'learning' | 'done' | 'later'` (absent = À travailler, inchangé). `StatusFilter` reçoit `'later'`. Enregistrement (`updateSong`), réimport (`importedSong`) et sauvegarde (`backupFields`, `parseBackup` laisse passer la valeur) n'ont rien d'autre à changer.
- **Cycle** : À travailler → En cours → Terminé → **Plus tard** → À travailler. C'est le seul ordre qui garde le chemin courant à un toucher par étape (commencer, finir). Marquer un morceau neuf « Plus tard » coûte trois touchers, mais se fait rarement, juste après un import, liste en main, pas guitare en main. Revenir de « Plus tard » à « En cours » : deux touchers. `nextStatus` et son test sont mis à jour.
- **Pas d'appui long ni de menu** : la carte utilise déjà l'appui long pour l'aperçu (`usePreview`) ; un second geste caché sur la pilule serait ambigu et invisible. Le cycle reste visible, réversible et annoncé. Si trois touchers gênent à l'usage, on ajoutera un menu (voir §7).
- **Couleur** : aucun nouveau jeton. Pilule « Plus tard » sans fond, filet `--separator` (`box-shadow: inset 0 0 0 1px var(--separator)`), texte et icône `--secondary` : plus effacée qu'« À travailler » (`--fill`), car le morceau n'est pas pour tout de suite. `--secondary` sur `--surface` : 5,1:1 en clair, plus de 7:1 en sombre (AA). L'état se lit par le libellé et par la forme de l'icône, pas par la couleur seule.
- **Icône** : horloge au trait dans la famille de `StatusIcon` (viewBox 22, cercle r 10, trait 1,5) : même cercle + aiguilles `M11 6v5l3.5 2.5`, trait 1,5, bouts et angles arrondis, sans remplissage. Le cercle rappelle les autres états, les aiguilles disent « plus tard » (métaphore de Rappels et de Mail).

## 2. Disposition (inchangée : iPad paysage et Mac avec barre latérale, iPad portrait et Split View sans)

```
Large                                      Étroit (≥ 600 px)
│ ≡ Tous         12 │ [HC Hotel California ◐ En cours ]   [Tous|À travailler|En cours|Terminés|Plus tard]
│ ○ À travailler  4 │ [SS Sultans of Swing ◷ Plus tard]   Étroit (< 600 px) : icônes seules
│ ◐ En cours      3 │                                      [ ≡ | ○ | ◐ | ● | ◷ ]
│ ● Terminés      3 │
│ ◷ Plus tard     2 │
```
« Plus tard » vient en dernier dans le filtre : l'ordre des filtres suit celui du cycle. Cinq segments tiennent à partir de 600 px (112 px chacun) ; en dessous, les libellés passent en `.visually-hidden` et les icônes (aujourd'hui masquées en étroit) s'affichent, chaque segment garde son nom accessible et un `title`.

## 3. Commandes

| Commande | Rôle, place, taille | Clavier |
|---|---|---|
| **Pilule d'état** (`.status`, inchangée : 44 pt de haut, pilule 28 px, icône 14 px, 13/600) | passe à l'état suivant ; `data-status="later"` pour le style ci-dessus | Tab, Espace |
| **Filtre « Plus tard »** | 5ᵉ entrée du groupe radio existant : ligne 44 pt avec horloge 16 px et nombre (large), segment 44 pt (étroit) | ↑ ↓ (large), ← → (étroit) |

Aucun nouveau raccourci : l'action est rare.

## 4. États

- **Chargement, liste vide, import** : inchangés.
- **Aucun résultat** avec « Plus tard » : état vide existant (« Aucun morceau ne correspond », « Tout afficher »).
- **Morceau qui ne correspond plus au filtre après un toucher** : il reste à sa place jusqu'au prochain changement de filtre ou de recherche (règle existante), indispensable ici puisqu'on traverse deux états pour atteindre « Plus tard ».
- **Erreur d'écriture** : bannière existante « L’état du morceau n’a pas pu être enregistré. », la pilule revient à l'état précédent.
- **Hors connexion** : rien de particulier, tout est local.

## 5. Textes

Pilule : « Plus tard ». `aria-label` « État : Plus tard ». `title` « État : Terminé. Toucher pour passer à Plus tard », puis « État : Plus tard. Toucher pour passer à À travailler ». Annonce : « Sultans of Swing : Plus tard. ». Filtre : « Plus tard ». Les autres textes ne changent pas.

## 6. Règles HIG appliquées

`hig-components-controls` (segmented controls : cinq segments au plus, icônes seules quand la place manque), `hig-inputs` (cibles de 44 pt, pas de geste caché), `hig-patterns` (effet immédiat et réversible, pas de ligne qui disparaît sous le doigt), `hig-foundations` (jetons existants en clair et en sombre, contraste AA, l'état ne repose pas sur la couleur, libellé court en français), `hig-components-layout` (sidebars : même liste de filtres, nombre aligné).

## 7. À faire valider par Clément

1. Le libellé « Plus tard ».
2. L'ordre du cycle (Terminé → Plus tard → À travailler) et les trois touchers pour marquer un morceau neuf, sans menu.
3. La pilule sans fond, plus discrète qu'« À travailler ».
