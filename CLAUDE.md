# GuitarTabApp

Application web personnelle pour travailler la guitare : une tablature (PDF ou Guitar Pro) à côté d'une vidéo, avec ralenti, boucle A-B et lecture audio de la tablature. Utilisée sur Mac (Safari) et iPad.

## Stack

- Vite + React + TypeScript
- pdf.js pour les PDF, alphaTab pour les fichiers Guitar Pro (.gp3 à .gp5, .gpx, .gp)
- Lecteur `<video>` natif pour les vidéos locales (`playbackRate` + `preservesPitch`), API iframe YouTube pour les liens
- Vitest + Testing Library pour les tests
- Hébergement : GitHub Pages (dépôt public), déployé par GitHub Actions
- Stockage : dans le navigateur. Les fichiers (y compris les vidéos) sont copiés dans l'Origin Private File System (OPFS), et la liste des morceaux et leurs réglages dans IndexedDB.
- Pas de backend : les fichiers ne quittent jamais l'appareil. Seule exception, facultative : la synchronisation des réglages (le contenu du fichier de sauvegarde, plus le plan de travail) dans un gist GitHub secret, avec un jeton que Clément colle sur chaque appareil (`src/sync.ts`, fiche `docs/ux/synchro.md`).
- Import : Clément choisit son dossier `Guitare/` dans iCloud Drive avec le sélecteur de dossier du navigateur (`<input type="file" webkitdirectory>`, Safari macOS, et iPadOS 18.4 et plus). L'appli détecte les fichiers présents et range un morceau par dossier `Artiste/Morceau`. Pour ajouter des morceaux, il réimporte le dossier : les morceaux déjà connus sont mis à jour, pas dupliqués.
- Structure : `Guitare/<Artiste>/<Morceau>/<fichiers>` (un dossier morceau directement dans `Guitare/` est rangé sous « Sans artiste »). Un morceau = un dossier = une ou plusieurs tablatures (PDF et/ou Guitar Pro) et/ou une vidéo (fichier ou lien YouTube dans `youtube.txt`). L'affichage s'adapte à ce qui existe (tablature seule, vidéo seule, ou les deux côte à côte). S'il y a plusieurs tablatures, un sélecteur permet de passer de l'une à l'autre.
- L'utilisateur choisit un morceau dans une liste et tout se met en place. Il n'ouvre jamais les fichiers un par un.
- Sur iPad, l'appli doit être installée sur l'écran d'accueil (manifeste web) et demander un stockage persistant (`navigator.storage.persist()`) : sinon Safari peut effacer les données après quelques semaines sans utilisation.
- Chaque appareil (Mac, iPad) a sa propre bibliothèque : l'import se fait sur chacun. Les réglages, eux, peuvent être synchronisés (voir plus haut).

## Langue

Tout en français : interface, documentation, commentaires, messages de commit, titres et descriptions de PR.
Exception : les noms de variables, fonctions et composants restent en anglais, comme les API de React et du navigateur.

## Circuit de travail

1. Clément choisit l'étape de `ROADMAP.md` à lancer. Rien ne démarre sans son accord.
2. Si l'étape touche l'interface, l'agent `ux-designer` écrit la fiche `docs/ux/etape-<numero>.md` (finition Apple, skills Apple HIG).
3. L'agent `developer` réalise l'étape, et seulement elle, d'après la fiche, directement sur `main`, sans créer de commit.
4. L'agent `reviewer` relit les modifications non commitées avec `/ponytail-review`. L'agent `ux-designer` vérifie l'interface par rapport à sa fiche.
5. Le `developer` corrige les points « à corriger ». Les autres points sont présentés à Clément, qui décide.
6. Les modifications sont écrites dans le dépôt local de Clément. Il les voit en direct, les relit, les commite et les pousse lui-même.
7. Aucun agent ne crée de commit, ne pousse, ne crée de branche ni de PR.

## Règles de code

- Suivre le skill Ponytail (copié dans `.claude/skills/`) : le moins de code qui fait tout le travail, d'abord ce qui existe déjà (code du projet, navigateur, dépendance installée).
- Pas de nouvelle dépendance sans le dire dans le résumé de l'étape, avec la raison.
- Toute logique non triviale (calcul de boucle, conversion de temps, parsing) a au moins un petit test.
- Accessibilité et compatibilité Safari / iPad (tactile, cibles de 44 pt) ne sont jamais sacrifiées.
- Finition type Apple : on suit les Human Interface Guidelines (plugin `apple-hig-skills`, activé dans `.claude/settings.json`).

## Commandes

- `npm install` : installe les dépendances.
- `npm run dev` : serveur de développement (http://localhost:5173/guitar-tab-app/).
- `npm run lint` : vérifie le code avec oxlint (le linter du modèle Vite).
- `npm test` : lance les tests une fois (Vitest).
- `npm run build` : vérifie les types et construit le site dans `dist/`.
- `npm run preview` : sert `dist/` en local pour vérifier le build.

Le déploiement sur GitHub Pages se fait tout seul à chaque push sur `main` (`.github/workflows/deploy.yml`). Les PR lancent lint, tests et build sans déployer.

Réglage à faire une seule fois dans GitHub : Settings > Pages > Source : « GitHub Actions ». Sans lui, le déploiement échoue.
