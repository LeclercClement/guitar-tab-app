# Fiche UX — Étape 2 : Import et bibliothèque

## 1. Ce que fait l'utilisateur
Clément importe une fois son dossier `Guitare/` depuis iCloud Drive, puis choisit un morceau dans la liste.

## 2. Disposition
Un seul écran, identique sur iPad (paysage, portrait) et Mac. Colonne centrée, largeur de lecture max. 720 px, marges 20 px + `env(safe-area-inset-*)`.

```
┌──────────────────────────────────────────────────────┐
│ Morceaux                         [Réimporter]  [ ⋯ ] │  barre du haut, fixe
├──────────────────────────────────────────────────────┤
│ (bandeau d'info éventuel : installation / import)    │
│ EAGLES                                               │  en-tête de section (13 px, gris)
│ ╭──────────────────────────────────────────────────╮ │
│ │ Hotel California                              ✓  │ │  ligne ≥ 60 pt
│ │ 1 Guitar Pro · 1 PDF · Vidéo                     │ │
│ ╰──────────────────────────────────────────────────╯ │
│ PINK FLOYD                                           │
│ ╭──────────────────────────────────────────────────╮ │
│ │ Wish You Were Here                               │ │
│ │ 2 PDF · YouTube                                  │ │
│ ╰──────────────────────────────────────────────────╯ │
│ ...                                                  │
│            12 morceaux · 3,2 Go utilisés             │  pied, discret
└──────────────────────────────────────────────────────┘
```
Structure lue : `Guitare/<Artiste>/<Morceau>/<fichiers>` (un morceau = le dossier qui contient au moins une tablature, une vidéo ou `youtube.txt`). `Guitare/<Morceau>/` est accepté : le morceau va dans la section « Sans artiste », placée en dernier.

Liste « inset grouped » à la iOS : une section par artiste (titre `<h2>` gris en petites capitales au-dessus d'un groupe arrondi `role="list"`), artistes et morceaux triés dans l'ordre français.

Bibliothèque vide : la liste est remplacée par un bloc centré (titre, phrase, bouton, exemple d'arborescence).

## 3. Commandes
| Commande | Rôle | Place / taille | Clavier (Mac) |
|---|---|---|---|
| **Importer le dossier Guitare** | `<input type="file" webkitdirectory>` caché derrière un `<button>` ; ouvre le sélecteur de dossier (iCloud Drive) | Écran vide, centré, bouton plein couleur d'accent, hauteur 50 pt, largeur du texte + 32 px (pas pleine largeur) | ⌘O |
| **Réimporter** | Même sélecteur ; ajoute les nouveaux morceaux, met à jour les modifiés, ne duplique rien, retire après confirmation les morceaux disparus (voir `docs/ux/import-morceaux-supprimes.md`) | Barre du haut, à droite, bouton texte 44 pt | ⌘O |
| **⋯** (menu) | Contient seulement « Tout effacer… » | Barre du haut, extrême droite, 44 × 44 pt, `aria-label="Plus d'options"` | — |
| **Tout effacer…** | Ouvre un `<dialog>` de confirmation ; bouton destructif rouge + « Annuler » (par défaut) | Dans le menu | — |
| **Ligne de morceau** | `<button>` dans un `<li>` ; marque le morceau choisi (coche d'accent à droite + fond teinté), retenu au prochain lancement, liste défilée jusqu'à lui. L'ouverture viendra à l'étape 3 | Toute la largeur, hauteur ≥ 60 pt | ↑ ↓ pour passer d'une ligne à l'autre (d'une section à l'autre aussi), Entrée ou Espace pour choisir |
| **Annuler** (import) | Arrête l'import après le fichier en cours ; les morceaux complètement copiés sont gardés | Sous la barre de progression, 44 pt | Échap |
| **Fermer** (bandeau) | Masque le bandeau d'installation (retenu) | Dans le bandeau, 44 × 44 pt | — |

Pas de suppression par morceau à cette étape : réimporter suffit pour mettre à jour, « Tout effacer » libère la place.

## 4. États
- **Vide (premier lancement)** : bloc d'accueil ci-dessous. Pas d'alerte au lancement.
- **Import en cours** : la liste (ou l'écran vide) est remplacée par une zone fixe : `<progress>` déterminée **en octets** (les vidéos dominent), texte « 12 fichiers sur 40 · 1,2 Go sur 3,4 Go », nom du morceau en cours en secondaire, bouton Annuler. Réimporter et ⋯ désactivés. Les fichiers inchangés (même taille, même date) ne sont pas recopiés.
- **Import terminé** : bandeau en haut de la liste, sans alerte : « 3 morceaux ajoutés, 2 mis à jour. » (+ « Import annulé. » si annulé). Disparaît au prochain choix ou après fermeture. Annoncé par `role="status"`.
- **Morceau sans tablature ni vidéo** : sous-titre « Aucune tablature ni vidéo » en couleur secondaire ; la ligne reste choisissable.
- **Erreurs** (bandeau `role="alert"`, texte + action, la liste existante reste intacte) : espace insuffisant, aucun morceau reconnu, sélection de dossier impossible (bouton d'import remplacé par le message), échec de lecture d'un fichier (import continue, fichier signalé dans le résumé).
- **Stockage non persistant / appli non installée** : un seul bandeau (sur Safari, l'installation donne la persistance). Affiché si `navigator.storage.persist()` renvoie faux **et** que l'appli n'est pas en mode autonome (`display-mode: standalone` / `navigator.standalone`). Texte adapté iPad / Mac.
- **Hors connexion** : rien de particulier, les morceaux sont locaux (mode hors ligne complet : plus tard).

## 5. Textes (vouvoiement, phrases courtes)
- Titre : « Morceaux ». Accueil : « Aucun morceau pour l'instant » / « Dans iCloud Drive, créez un dossier Guitare, puis un dossier par artiste et un sous-dossier par morceau : tablatures (PDF, Guitar Pro), une vidéo ou un fichier youtube.txt. » ; l'exemple d'arborescence montre `Guitare/Eagles/Hotel California/` / bouton « Importer le dossier Guitare ».
- Contenu d'une ligne : « 1 Guitar Pro · 2 PDF · Vidéo » / « … · YouTube » ; accord des nombres ; ordre tri alphabétique français (`localeCompare('fr', { numeric: true })`).
- Pied : « 12 morceaux · 3,2 Go utilisés » (`navigator.storage.estimate().usage`, `Intl.NumberFormat('fr')`).
- Import : « Import en cours… » ; « 12 fichiers sur 40 · 1,2 Go sur 3,4 Go » ; « Annuler ».
- Résumé : « 3 morceaux ajoutés, 2 mis à jour. » / « Aucun changement. » / « Import annulé. 5 morceaux importés. »
- Espace : « Espace insuffisant sur cet appareil. Libérez de la place ou exportez les vidéos en 720p, puis réimportez. »
- Aucun morceau : « Aucun morceau trouvé dans ce dossier. Choisissez le dossier Guitare, organisé en Artiste/Morceau. »
- Navigateur : « Ce navigateur ne permet pas de choisir un dossier. Mettez à jour l'iPad vers iPadOS 18.4 ou plus récent. »
- Installation iPad : « Pour garder vos morceaux sur l'iPad, ajoutez l'appli à l'écran d'accueil : Partager, puis « Sur l'écran d'accueil ». » Mac : « … ajoutez-la au Dock : Fichier, puis « Ajouter au Dock ». »
- Confirmation : titre « Effacer tous les morceaux ? » / « Les fichiers restent dans iCloud Drive. » / « Tout effacer » (rouge) / « Annuler ».

## 6. Règles HIG appliquées
- Police système, tailles en `rem` (texte 17 px, sous-titre 15 px secondaire), mode clair/sombre par `prefers-color-scheme`, couleurs système (accent bleu, rouge destructif, gris secondaire contrastés ≥ 4.5:1) — *hig-foundations (typography, color, dark-mode, accessibility)*.
- Écran vide avec étape suivante claire ; messages d'erreur qui disent quoi faire ; ton direct — *hig-foundations (writing)*.
- Barre du haut fixe, contenu qui remplit l'espace, pas de bouton pleine largeur, rien de critique en bas sur Mac — *hig-foundations (layout)*, *hig-platforms (iPadOS, macOS)*.
- Progression déterminée, précise, toujours au même endroit, avec description et possibilité d'arrêter — *hig-components-status (progress indicators)*, *hig-patterns (loading)*.
- Pas d'alerte au lancement ni pour informer ; confirmation seulement pour la perte irréversible, bouton Annuler par défaut — *hig-components-dialogs (alerts)*, *hig-patterns (feedback)*.
- Retour visible à la sélection, texte de ligne court, restauration du dernier état au lancement — *hig-components-layout (lists and tables)*, *hig-patterns (launching)*.
- Cibles ≥ 44 pt, focus visible, raccourcis ⌘O / Échap / flèches — *hig-inputs*. Transitions ≤ 200 ms, aucune sous `prefers-reduced-motion` — *hig-foundations (motion)*.

**À valider par Clément** : (1) pas de suppression par morceau à cette étape, seulement « Tout effacer » ; (2) Annuler garde les morceaux déjà copiés ; (3) réimporter ne retire un morceau absent du dossier qu'après confirmation (voir `docs/ux/import-morceaux-supprimes.md`) ; (4) vouvoiement dans l'interface.
