# GuitarTabApp

Application web personnelle pour travailler la guitare : la tablature (PDF ou Guitar Pro) à côté de la vidéo du morceau, avec ralenti, boucle A-B, repères et lecture audio de la tablature.

Elle tourne dans Safari sur Mac et sur iPad, sans serveur ni compte. Elle est hébergée sur GitHub Pages et s'installe comme une appli (Dock sur Mac, écran d'accueil sur iPad).

Voir `ROADMAP.md` pour l'avancement, `CLAUDE.md` pour les règles du projet et `docs/ux/` pour les fiches de chaque écran.

## Le principe

1. Les morceaux sont rangés dans iCloud Drive, dans un dossier `Guitare/` : un dossier par artiste, puis un dossier par morceau.
2. On importe ce dossier une fois sur chaque appareil. L'appli copie les fichiers dans le navigateur : ensuite, tout marche sans iCloud et sans réseau.
3. On choisit un morceau dans la liste et tout se met en place : tablature et vidéo côte à côte, avec les réglages laissés la dernière fois.
4. Les réglages (états, repères, vitesses, métronome, guitares…) peuvent se synchroniser entre le Mac et l'iPad. Les fichiers, eux, ne quittent jamais l'appareil.

## Organiser le dossier `Guitare/`

```
Guitare/
  Eagles/
    Hotel California/
      Hotel California.gp            tablature Guitar Pro (.gp3 à .gp5, .gpx, .gp)
      Hotel California - solo.pdf    tablature PDF (on peut en mettre plusieurs)
      Hotel California.mp4           vidéo (.mp4, .mov, .m4v, .webm), une au plus
      youtube.txt                    facultatif : un lien YouTube à la place d'une vidéo
  Mon morceau/                       directement dans Guitare/ : rangé sous « Sans artiste »
```

Un morceau peut n'avoir qu'une tablature ou qu'une vidéo : l'écran s'adapte. Conseil : exporter les vidéos en 720p pour économiser la place sur l'iPad.

## Importer et réimporter

- **Premier import** : bouton « Importer le dossier Guitare », puis choisir `Guitare/` dans iCloud Drive (Safari sur Mac, iPadOS 18.4 ou plus).
- **Réimporter** (bouton en haut, ou ⌘O) : l'appli ne copie que ce qui a changé. Les morceaux déjà connus sont mis à jour, jamais dupliqués, et gardent leurs réglages. Les morceaux dont le dossier a disparu sont proposés au retrait.
- Une barre de progression permet de suivre ou d'annuler la copie.
- Sur iPad, il faut **installer l'appli sur l'écran d'accueil** (Partager, puis « Sur l'écran d'accueil ») : sinon Safari peut effacer les données après quelques semaines sans utilisation. L'appli le rappelle tant que ce n'est pas fait.

## La bibliothèque

- Morceaux groupés par artiste, avec recherche (⌘F) et filtre par état dans la barre latérale.
- **États** : À travailler, En cours, Terminé, Plus tard. On touche la pastille d'un morceau pour passer à l'état suivant.
- **Aperçu** : sur Mac, laisser la souris environ 1 s sur un morceau qui a une vidéo la joue dans une bulle. Sur iPad, appui long.
- **À rejouer (plan de travail)** : en haut de la liste, 3 morceaux terminés à reprendre, choisis parmi ceux joués il y a le plus longtemps. On coche ceux qu'on a joués (la date est retenue), « Autre morceau » en propose un autre, et une nouvelle liste est tirée quand les 3 sont cochés.
- **Mes guitares** (icône de guitare) : ses guitares et chaque changement de cordes (date, marque, référence, tirant, prix, note). L'appli calcule la durée moyenne d'un jeu et estime le prochain changement.

## L'écran du morceau

- **Disposition** : tablature et vidéo côte à côte (l'une sous l'autre en portrait), séparation réglable au doigt ou à la souris. S'il y a plusieurs tablatures, un sélecteur passe de l'une à l'autre.
- **Vidéo locale** : vitesse de 25 % à 100 % sans changer la hauteur, changement de hauteur (en demi-tons, comme un capo), boucle A-B, repères pour revenir à un passage, image par image, plein écran.
- **Vidéo YouTube** : mêmes commandes, dans la limite de ce que YouTube permet (vitesse dès 0,25×, pas de changement de hauteur).
- **PDF** : pages, zoom.
- **Guitar Pro** : la partition jouée avec un curseur, tempo, boucle d'un passage, choix des pistes.
- **Métronome** : de 30 à 250 BPM, accent facultatif sur le premier temps.
- Tout est retenu par morceau et remis en place à l'ouverture : vitesse, boucles, repères, disposition, tablature choisie, métronome.

Principaux raccourcis de la vidéo (Mac) :

| Touche | Action |
|---|---|
| Espace | Lecture / pause |
| ← → | Reculer / avancer de 5 s (1 s avec Maj) |
| , . | Image précédente / suivante |
| ↑ ↓ ou + − | Vitesse |
| Maj + ↑ ↓ | Hauteur (demi-ton) ; H remet la hauteur d'origine |
| A, B, L, ⌫ | Placer le début / la fin de la boucle, activer la boucle, l'effacer |
| M, P, S | Ajouter un repère, repère précédent, repère suivant |
| 0 | Revenir au début |
| F | Plein écran |
| Échap ou ⌘[ | Retour à la liste |

## Où sont les données

Tout est dans le navigateur de chaque appareil :

| Donnée | Où |
|---|---|
| Fichiers des morceaux (tablatures, vidéos) | Origin Private File System (OPFS) |
| Liste des morceaux et leurs réglages, guitares | IndexedDB |
| Plan de travail, dernier morceau ouvert, bannières fermées, jeton de synchro | localStorage |

Rien de tout ça ne part sur un serveur, sauf les réglages si la synchronisation est activée (voir plus bas). Le menu ⋯ > « Tout effacer… » vide la bibliothèque de l'appareil ; les fichiers restent dans iCloud Drive.

## Synchronisation entre le Mac et l'iPad

Facultative, gratuite et automatique. Elle partage les états, repères, réglages des lecteurs, métronome, plan de travail et guitares. Les fichiers des morceaux ne sont pas synchronisés : on réimporte `Guitare/` sur chaque appareil.

**Comment ça marche** : les réglages sont écrits dans un fichier JSON rangé dans un *gist* GitHub secret (un petit fichier hébergé par GitHub). Chaque appareil le lit à l'ouverture de l'appli, à chaque retour au premier plan et au retour du réseau. Il le réécrit environ 5 secondes après chaque modification, et tout de suite quand l'appli passe en arrière-plan.

**Les conflits** : chaque appareil retient ce qui a été modifié chez lui depuis la dernière synchro. Pour ces morceaux et ces guitares, sa version gagne ; pour tout le reste, celle du gist gagne. Si le même morceau a été modifié sur les deux appareils avant que l'un ait pu synchroniser, c'est le dernier à synchroniser qui gagne pour ce morceau. Les guitares supprimées d'un côté disparaissent de l'autre. Pour le plan de travail, c'est le tirage le plus récent qui gagne.

**Hors ligne** : tout continue de marcher. Les modifications attendent et partent au retour du réseau.

**L'activer (une fois par appareil)** :

1. Sur GitHub, créer un jeton : [page des jetons fine-grained](https://github.com/settings/personal-access-tokens/new). Durée : la plus longue proposée. Account permissions > **Gists : Read and write**, rien d'autre.
2. Garder le jeton dans le trousseau (app Mots de passe).
3. Dans l'appli : menu ⋯ > **Synchronisation…**, coller le jeton, **Activer**. Le premier appareil crée le gist, le second le retrouve tout seul.

Quand le jeton expire, une bannière rouge propose de le renouveler. « Désactiver » dans la même fenêtre arrête la synchro et efface le jeton de l'appareil.

À savoir : le jeton ne donne accès qu'aux gists, ni aux dépôts ni au compte. Un gist secret n'est pas listé publiquement, mais quelqu'un qui aurait son adresse pourrait lire les noms des morceaux et les réglages.

## Sauvegarde dans un fichier

Menu ⋯ > « Sauvegarder les réglages… » (⌘S) crée `GuitarTabApp - sauvegarde.json` avec les réglages de tous les morceaux et les guitares. Rangé à la racine de `Guitare/`, il est relu au prochain import : utile après une suppression de l'appli. Sans synchro, une bannière rappelle de sauvegarder quand plusieurs morceaux ont des réglages non sauvegardés.

## Hors ligne et mises à jour

Un service worker garde l'appli en cache : elle s'ouvre sans réseau. Quand une nouvelle version est publiée, une bannière « Une nouvelle version est prête » propose de mettre à jour ; l'appli ne se recharge jamais d'elle-même.

## Développement

```
npm install        installe les dépendances
npm run dev        serveur de développement (http://localhost:5173/guitar-tab-app/)
npm run lint       vérifie le code (oxlint)
npm test           lance les tests (Vitest)
npm run build      vérifie les types et construit le site dans dist/
npm run preview    sert dist/ en local
```

Stack : Vite, React, TypeScript, pdf.js (PDF), alphaTab (Guitar Pro), lecteur `<video>` natif et API iframe YouTube, SoundTouch (hauteur), Vitest.

Chaque push sur `main` lance lint, tests et build, puis déploie sur GitHub Pages (`.github/workflows/deploy.yml`). Réglage à faire une seule fois dans GitHub : Settings > Pages > Source : « GitHub Actions ».

Fichiers principaux de `src/` :

| Fichier | Rôle |
|---|---|
| `App.tsx` | Bibliothèque, import, menu, plan de travail |
| `SongView.tsx` | Écran du morceau (disposition, sélecteur de tablature) |
| `VideoPlayer.tsx`, `player.ts`, `youtube.ts` | Lecteur vidéo locale et YouTube |
| `PdfViewer.tsx`, `pdf.ts` | Tablatures PDF |
| `GpPlayer.tsx`, `gp.ts` | Tablatures Guitar Pro |
| `Metronome.tsx`, `metronome.ts` | Métronome |
| `Guitars.tsx`, `guitars.ts` | Mes guitares |
| `library.ts` | Lecture du dossier importé, états, plan de travail |
| `storage.ts`, `opfsWorker.ts` | IndexedDB, OPFS, localStorage |
| `backup.ts` | Format du fichier de sauvegarde |
| `sync.ts` | Synchronisation par gist GitHub |
| `update.ts`, `public/sw.js` | Mode hors ligne et mises à jour |
