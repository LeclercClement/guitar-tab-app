# GuitarTabApp

Application web personnelle pour travailler la guitare : une tablature (PDF ou Guitar Pro) à côté d'une vidéo, avec ralenti, boucle A-B et lecture audio de la tablature. Utilisée sur Mac (Safari) et iPad.

## Stack

- Vite + React + TypeScript
- pdf.js pour les PDF, alphaTab pour les fichiers Guitar Pro (.gp3 à .gp5, .gpx, .gp)
- Lecteur `<video>` natif pour les vidéos locales (`playbackRate` + `preservesPitch`), API iframe YouTube pour les liens
- Vitest + Testing Library pour les tests
- Hébergement : GitHub Pages (dépôt public), déployé par GitHub Actions
- Stockage : Google Drive (15 Go gratuits)
- Pas de backend ni de base de données : les fichiers sont dans le Google Drive de Clément, dans un dossier `Guitare/`. L'appli les lit directement depuis le navigateur (connexion Google + API Drive). Le niveau d'accès exact est choisi à l'étape 2, le plus restreint possible.
- Un morceau = un sous-dossier = une tablature (PDF ou Guitar Pro) + une vidéo (fichier ou lien YouTube). La liste des morceaux et leurs réglages sont dans `Guitare/guitartabapp.json`.
- L'utilisateur choisit un morceau dans une liste et tout se met en place. Il n'ouvre jamais les fichiers un par un.
- Aucun secret dans le dépôt (il est public) : seul l'identifiant client OAuth, qui est public par nature, peut y figurer.

## Langue

Tout en français : interface, documentation, commentaires, messages de commit, titres et descriptions de PR.
Exception : les noms de variables, fonctions et composants restent en anglais, comme les API de React et du navigateur.

## Circuit de travail

1. Une étape de `ROADMAP.md` = une branche `etape/<numero>-<nom-court>` = une PR.
2. Clément choisit l'étape à lancer. Rien ne démarre sans son accord.
3. L'agent `developer` réalise l'étape, et seulement elle.
4. L'agent `reviewer` relit la branche avec `/ponytail-review` et rend ses remarques.
5. Le `developer` corrige les points « à corriger ». Les autres points sont présentés à Clément, qui décide.
6. Clément relit, valide chaque commit et merge lui-même. Aucun agent ne merge, ne force-push, ni ne pousse sur `main`.

## Règles de code

- Suivre le skill Ponytail (copié dans `.claude/skills/`) : le moins de code qui fait tout le travail, d'abord ce qui existe déjà (code du projet, navigateur, dépendance installée).
- Pas de nouvelle dépendance sans le dire dans la PR, avec la raison.
- Toute logique non triviale (calcul de boucle, conversion de temps, parsing) a au moins un petit test.
- Accessibilité et compatibilité Safari / iPad (tactile, cibles de 44 px) ne sont jamais sacrifiées.

## Commandes

À compléter à l'étape 1 (`npm run dev`, `npm test`, `npm run build`, `npm run lint`).
