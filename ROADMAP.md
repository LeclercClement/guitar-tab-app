# Feuille de route

Clément lance chaque étape. Les modifications sont écrites directement sur `main` dans son dépôt local ; il les relit, les commite et les pousse lui-même.

## MVP

- [x] **0. Base du projet** : CLAUDE.md, agents developer et reviewer, Ponytail, feuille de route, modèle de PR.
- [x] **1. Squelette** : Vite + React + TypeScript, oxlint, Vitest, déploiement GitHub Pages. Résultat : une page vide en ligne, ouvrable sur iPad.
- [X] **2. Import et bibliothèque** : importer le dossier `Guitare/` depuis iCloud Drive, détecter tous les fichiers de chaque morceau (toutes les tablatures PDF et Guitar Pro, la vidéo, `youtube.txt`), les garder dans l'appli (OPFS + IndexedDB), afficher la liste des morceaux et retenir le dernier choisi. Réimporter met à jour sans dupliquer. Appli installable sur l'écran d'accueil et stockage persistant.
- [X] **3. Écran du morceau** : choisir un morceau ouvre ce qu'il contient, avec une disposition adaptée : tablature et vidéo côte à côte (ou l'une sous l'autre en portrait), séparation réglable au doigt et à la souris ; tablature seule ou vidéo seule en plein écran. S'il y a plusieurs tablatures (PDF et/ou Guitar Pro), un sélecteur permet de passer de l'une à l'autre.
- [X] **4. Vidéo locale** : vitesse de 25 % à 100 % sans changer la hauteur, boucle A-B, changer la hauteur, creer des marque parge pour revenir à un endroit précis de la vidéo, image par image, raccourcis claviers.
- [X] **5. Vidéo YouTube** : lien lu dans `youtube.txt`, mêmes commandes dans la limite de ce que YouTube permet (vitesse à partir de 0,25×).
- [X] **6. PDF** : afficher la tablature PDF du morceau, changer de page, zoomer.
- [X] **7. Guitar Pro** : afficher la tablature .gp/.gpx du morceau, la jouer avec un curseur, régler le tempo, boucler un passage, choisir les pistes.
- [x] **8. Réglages par morceau** : l'appli retient la vitesse, les boucles et la disposition de chaque morceau (IndexedDB) et les remet en place à l'ouverture.
- [x] **Métronome** : tempo réglable (30 à 250 BPM), accent facultatif sur le 1er temps (2, 3 ou 4 temps), réglages retenus par morceau.
- [x] **Import amélioré** : réimporter tout le dossier `Guitare/` n'applique que les différences ; les morceaux disparus du dossier sont proposés au retrait.
- [x] **État des morceaux** : À travailler, En cours, Terminé ; recherche par artiste ou morceau et filtre par état dans la liste.
- [x] **Sauvegarde des réglages** : exporter un fichier de réglages global et le réimporter avec la bibliothèque (après une suppression de l'appli) ; bannière de rappel quand plusieurs morceaux ont des réglages non sauvegardés.
- [x] **Mode hors ligne** : l'appli s'ouvre sans réseau (service worker) et propose les nouvelles versions par une bannière.
- [x] **Refonte du design « Studio »** : système de design (`docs/ux/design-system.md`), bibliothèque avec barre latérale et cartes, écran du morceau avec barre de lecture flottante, puis fenêtres, menus et états restants.
- [x] **Aperçu au survol** : sur Mac, après environ 1 s de survol d'un morceau qui a une vidéo, un aperçu se joue avec le son dans une bulle. Sur iPad (pas de survol), appui long (0,5 s) ; toucher l'aperçu ouvre le morceau.
- [x] **Plus tard (wishlist)** : ajouter un état pour les morceaux qu'on envisage de commencer après.

## Prochaines fonctionnalités

Reprises de `docs/features/features.md`. Clément choisit l'ordre.

- [x] **Tableau de bord** : page « Ma pratique » : pourcentage de morceaux terminés, temps joué par morceau (journal automatique), morceaux en cours et vitesse de travail, classement des artistes, artiste préféré et « à travailler », terminés par mois, morceaux à rafraîchir. Fiche : `docs/ux/tableau-de-bord.md`.
- [ ] **Réglages** : un écran de réglages, dont l'organisation du dossier d'import (par exemple sans niveau artiste, ou d'autres règles de rangement).
- [ ] **Suggestions** : proposer des vidéos YouTube du même artiste ou similaires, absentes de la bibliothèque. À trancher avant de lancer : la recherche YouTube demande une clé d'API et un appel réseau à un service tiers, ce que CLAUDE.md exclut aujourd'hui (« pas de service tiers »). Variante sans API : un lien qui ouvre une recherche YouTube dans le navigateur.
- [ ] **tag dans le morceau** : possibilité de changer le tag dans la vue du morceau (pas que sur la vignette)
- [ ] **Plan de travail** : Ajoute une section qui rappelle 3 morceaux a jouer parmis les terminés, que je coche.Le but etant de creer façons de forcer a rejouer les morceau terminés de manière recurrente pour ne pas les oublier dans le temps. On peut brainstormer sur la meilleure methode si besoin.
- [x] **Vue À réviser** : remplace la proposition des 3 morceaux. Tous les terminés à reprendre, dans l'ordre de la répétition espacée, mis à jour dès qu'on coche « Joué » ou « À revoir ». Fiche : `docs/ux/a-reviser.md`.
- [x] **Synchronisation** : les réglages (états, repères, lecteurs, métronome, guitares) sont les mêmes sur le Mac et l'iPad, par un gist GitHub secret ; un jeton à coller une fois par appareil. Fiche : `docs/ux/synchro.md`.
- [x] **Mes guitares** : enregistrer ses guitares et chaque changement de cordes (date, marque, référence, tirant, prix, note de 1 à 5) ; durée moyenne d'un jeu par guitare, par marque et par jeu, prochain changement estimé ; guitares dans la sauvegarde globale. Fiche : `docs/ux/mes-guitares.md`.

## Organisation des fichiers dans iCloud Drive

Un dossier par artiste, puis un dossier par morceau : une ou plusieurs tablatures (PDF, Guitar Pro), au plus une vidéo :

```
Guitare/
  Eagles/
    Hotel California/
      Hotel California.gp
      Hotel California - solo.pdf
      Hotel California.mp4
      youtube.txt        (facultatif : un lien YouTube)
```

Un dossier morceau placé directement dans `Guitare/` est aussi accepté : il apparaît sous « Sans artiste ».

Conseil : exporter les vidéos en 720p pour économiser la place sur l'iPad.

## Plus tard

- Synchronisation vidéo et tablature par repères.
- Montée progressive du tempo.
