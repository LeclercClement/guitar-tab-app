# Fiche UX : état du morceau dans l'écran du morceau

**En une phrase** : sans revenir à la liste, Clément touche la pastille d'état dans la barre du morceau et choisit directement À travailler, En cours, Terminé ou Plus tard ; la carte de la bibliothèque affiche le nouvel état au retour.

## 1. Décision

- **La pastille de la carte, qui ouvre une bulle de 4 choix** (`popover="auto"`, comme le métronome) : même apparence et même icône par état que la carte, un seul toucher pour n'importe quel état (le cycle de la carte en demande jusqu'à 3, et un `<select>` natif ne peut pas montrer les icônes ni la pastille colorée).
- **Même composant sur la carte de la bibliothèque** (demande de Clément, 17 décembre) : la pastille ouvre la même bulle au lieu de faire défiler les états. Rien ne change avant d'avoir choisi. Pas de raccourci E dans la liste.
- Enregistrement : `updateSong(song, () => ({ status, statusAt: Date.now() }))`, rien si l'état choisi est l'état actuel. `updateSong` met à jour l'objet de la liste : la carte est juste au retour, sans rechargement.

## 2. Disposition (paysage, portrait et Mac)

```
│ ‹ Morceaux   Hotel California · Eagles  (✓ Terminé) [○ Joué] [↺ À revoir] [↗] [Solo|Rythme] [♩] │
                                         ┌────────────────────┐
  Bulle ancrée sous la pastille,          │ ○  À travailler    │ 44 pt
  240 pt de large, classe .menu           │ ◐  En cours        │ 44 pt
                                         │ ✓  Terminé       ✓ │ 44 pt, coche à droite
                                         │ ◷  Plus tard       │ 44 pt
                                         └────────────────────┘
```
- **Place** : juste après le titre, avant Joué / À revoir (qui dépendent de lui). Ancrage CSS par pastille (`anchor-name: var(--anchor)`, un nom par carte). Sans ancrage CSS (Safari avant 26), la bulle est placée sous la pastille à l'ouverture.
- **Portrait étroit** : c'est le titre qui raccourcit d'abord (points de suspension). Sous 480 pt, le texte de la pastille passe en `visually-hidden`, comme `.played-label` : il reste une pastille icône de 44 × 44 pt, couleur de l'état conservée.

## 3. Commandes

| Commande | Rôle | Taille | Clavier |
|---|---|---|---|
| **Pastille d'état** (`<button class="status">` + `.status-pill` + `StatusIcon` 14 pt, jetons existants `--fill`, `--accent-soft`, `--success-soft`, `--separator`) | ouvre / ferme la bulle | zone touchable 44 pt de haut (pastille visible 28 pt), 44 pt de large au minimum | **E** (« État ») : ouvre la bulle, focus sur l'état coché |
| **4 lignes d'état** : boutons radio natifs dans `role="radiogroup"`, icône `StatusIcon` 16 pt + libellé, coche `--accent` sur l'état actuel | choisit l'état ; la bulle se ferme une fois l'enregistrement fait (IndexedDB, imperceptible) et le focus revient sur la pastille | lignes de 44 pt, séparateurs `.menu-item` | ↑ / ↓ entre les états, Espace ou Entrée pour valider, Échap ferme sans rien changer |

E suit les exclusions de K : rien avec ⌘, ⌃ ou ⌥, rien dans un champ ou un `<select>`, rien si `defaultPrevented`, pas de répétition. E n'est pris ni par la barre (J, R, Échap, ⌘[), ni par le métronome (K), ni par les lecteurs (Espace, flèches, 0-9, A, B, L, H, M, P, S, F, -, +, «,», «.», ⌫). Les flèches dans la bulle visent des radios : le lecteur vidéo les ignore déjà (`HTMLInputElement`). Échap ferme la bulle avant de quitter le morceau (déjà géré par `:popover-open`).

## 4. Passage à Terminé et sortie de Terminé

- **Vers Terminé** : Joué apparaît à droite de la pastille, décoché (sauf s'il a déjà été joué aujourd'hui, et alors À revoir apparaît aussi). J et R deviennent actifs.
- **Hors de Terminé** : Joué et À revoir disparaissent, J et R ne font plus rien. La date de lecture et la boîte sont gardées (comme sur la carte) : revenir à Terminé les retrouve.
- Pas d'animation de la barre : les éléments apparaissent en place (fondu de 150 ms au plus, supprimé sous `prefers-reduced-motion`). Le focus reste sur la pastille, jamais déplacé sur Joué.

## 5. États

- **Chargement** : aucun, l'état est déjà dans le morceau.
- **Vide** (ni tablature ni vidéo) : la pastille reste disponible.
- **Erreur d'enregistrement** : la bulle reste ouverte, la radio revient à l'état d'avant, et une ligne `role="alert"` en `--destructive` s'affiche en bas de la bulle : « L’état du morceau n’a pas pu être enregistré. » (texte `texts.statusError` déjà existant). Elle disparaît au choix suivant.
- **Hors connexion** : rien de particulier, tout est local ; la synchro part au retour du réseau comme pour la carte.

## 6. Textes et VoiceOver

- Pastille : `aria-label` « État : Terminé », `aria-haspopup="dialog"`, `aria-expanded`, `aria-keyshortcuts="E"`, `title` « État : Terminé (E) ».
- Bulle : `role="dialog"`, `aria-label` « État du morceau » ; groupe radio `aria-label` « État ». Libellés : « À travailler », « En cours », « Terminé », « Plus tard » (`statusLabel`).
- Annonce dans la zone `aria-live` existante de la barre : « Hotel California : En cours. » (même texte que sur la carte).

Règles HIG : `hig-components-presentation` (popover ancré à son bouton), `hig-components-menus` (choix exclusif court, coche sur l'actuel), `hig-inputs` (44 pt, raccourci d'une touche sur Mac).
