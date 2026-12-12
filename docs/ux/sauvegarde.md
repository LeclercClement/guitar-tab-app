# Fiche UX — Sauvegarde des réglages

## 1. Ce que fait l'utilisateur
Clément enregistre en un geste les réglages de tous ses morceaux dans un fichier rangé à la racine de `Guitare/`. À la réinstallation de l'appli, ils reviennent seuls quand il importe son dossier.

## 2. Disposition
Aucun nouvel écran. Trois ajouts sur l'écran liste, identiques sur iPad (paysage, portrait) et Mac :

```
┌────────────────────────────────────────────────────────┐
│ Morceaux                          Réimporter   [⋯]     │
│                                  ┌──────────────────────────┐
│                                  │ Sauvegarder les réglages…│  nouvel élément
│                                  ├──────────────────────────┤  séparateur 0,5 px
│                                  │ Tout effacer…   (rouge)  │
│                                  └──────────────────────────┘
│ ┌────────────────────────────────────────────────────┐ │
│ │ 5 morceaux ont des réglages non sauvegardés.       │ │  bannière de rappel
│ │                          [Sauvegarder]  [×]        │ │  (.banner)
│ └────────────────────────────────────────────────────┘ │
│ Recherche, filtre, liste…                              │
└────────────────────────────────────────────────────────┘
```
La bannière de rappel se place sous les bannières `notice` et d'installation, au-dessus de la recherche. Elle est masquée pendant un import. Le menu « ⋯ » n'existe que s'il y a des morceaux, comme aujourd'hui.

## 3. Commandes
| Commande | Rôle | Place / taille | Clavier (Mac) |
|---|---|---|---|
| **Sauvegarder les réglages…** | Crée `GuitarTabApp - sauvegarde.json`. Sur iPad (`pointer: coarse` et `navigator.canShare({ files })`), ouvre la feuille de partage (« Enregistrer dans Fichiers »). Sinon, lance un téléchargement. | 1er élément du menu « ⋯ », `.menu-item`, ≥ 44 pt de haut, séparé de « Tout effacer… » | ⌘S sur l'écran liste, si des morceaux existent et hors import (`preventDefault` : remplace « Enregistrer la page » de Safari). `aria-keyshortcuts="Meta+S"` |
| **Sauvegarder** (bannière) | Même action | Dans la bannière, à droite du texte, `.text-button`, ≥ 44 × 44 pt | Tab, puis Entrée |
| **×** (bannière) | Masque le rappel | Bord droit de la bannière, `.icon-button` 44 × 44 pt, `aria-label="Fermer"` | Tab, puis Entrée |

**Point important pour le developer** : `navigator.share` exige un geste récent de l'utilisateur. Construisez le JSON de façon synchrone à partir de `songs`, déjà en mémoire, sans `await` avant `share()`.

**Fichier** : `{ app: "GuitarTabApp", version: 1, savedAt, songs: { "<id>": { status, markers, split, tab, settings, metronome } } }`. Seuls les champs présents y figurent, seuls les morceaux qui ont au moins un réglage y figurent, et aucun fichier n'est inclus.

**Compteur** : `updateSong` (le seul chemin d'écriture des réglages et de l'état) ajoute l'`id` du morceau à un ensemble gardé dans `localStorage`. Une sauvegarde réussie vide cet ensemble, « Tout effacer » aussi. La restauration à l'import ne compte pas. La bannière s'affiche à partir de 5 morceaux.

**Fermer** (le plus simple, avec un seul nombre) : on retient le nombre de morceaux modifiés au moment de la fermeture. La bannière revient dès qu'un **autre** morceau est modifié (le compteur dépasse ce nombre) ou après une sauvegarde. Modifier encore un morceau déjà compté ne la fait pas revenir.

## 4. Restauration (automatique, à l'import)
Elle s'applique si un fichier `GuitarTabApp*.json` se trouve à la racine du dossier choisi. S'il y en a plusieurs (« … sauvegarde-2.json » créé par un téléchargement Safari), on prend le plus récent (`lastModified`). Les réglages ne s'appliquent qu'aux morceaux **ajoutés** par cet import. Une tablature choisie ou des réglages de lecteur qui visent un fichier absent sont ignorés.

## 5. États et textes (vouvoiement)
- **Succès iPad** (`share()` résolu) et **Mac** (téléchargement lancé), en bannière `notice` : « Réglages sauvegardés. Gardez le fichier à la racine du dossier Guitare dans iCloud Drive : ils seront restaurés si vous réinstallez l'appli. » Le compteur est remis à zéro.
- **Partage annulé** (`AbortError`) : aucun message. Le compteur et la bannière ne changent pas.
- **Erreur** (alerte) : « La sauvegarde a échoué : <message>. »
- **Rappel** : « 1 morceau a des réglages non sauvegardés. » / « 5 morceaux ont des réglages non sauvegardés. » (le texte apparaît à partir de 5, mais `plural` gère le singulier).
- **Résumé d'import**, phrase ajoutée à la fin : « 12 morceaux ajoutés. Réglages restaurés pour 10 morceaux. » (au singulier : « pour 1 morceau »). Rien n'est ajouté si aucun morceau ajouté n'est dans la sauvegarde.
- **Fichier illisible** (JSON invalide, autre `app` ou autre `version`) : l'import continue et le résumé passe en alerte : « 12 morceaux ajoutés. Fichier de sauvegarde illisible : réglages non restaurés. »
- **Chargement, hors connexion** : sans objet. Tout se fait en local et instantanément.

## 6. Règles HIG appliquées
- Les actions rares et secondaires vont dans le menu « ⋯ ». L'action destructive reste en dernier, séparée par une ligne et en rouge. Points de suspension : l'action ouvre une étape de plus (feuille de partage, choix de l'emplacement). — *hig-components-menus*
- Sur iPad, on passe par la feuille de partage du système pour enregistrer dans Fichiers. Sur Mac, on télécharge. ⌘S est le raccourci standard d'enregistrement. — *hig-platforms (iPadOS, macOS)*, *hig-inputs (keyboard)*, *hig-patterns (file management)*
- Retour bref et non bloquant après l'action. Une annulation volontaire ne produit pas de message. Un rappel discret, qu'on peut fermer et qui n'interrompt jamais le travail : pas d'alerte modale. — *hig-patterns (feedback)*
- Textes concrets qui disent où ranger le fichier et pourquoi, au vouvoiement. — *hig-foundations (writing)*
- Cibles d'au moins 44 pt, focus visible. Couleurs `--separator` et `--destructive` du système en mode clair et en mode sombre. La bannière s'affiche sans animation ajoutée. — *hig-foundations (accessibility, color, dark mode, motion)*, *hig-inputs (touch)*

**À valider par Clément** : un morceau déjà présent garde ses réglages locaux, même si la sauvegarde est plus récente. Sur Mac, le fichier part dans Téléchargements, et c'est à lui de le déplacer dans `Guitare/`.
