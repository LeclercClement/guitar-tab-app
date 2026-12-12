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
- [ ] **Métronome** : tempo réglable (30 à 250 BPM), accent facultatif sur le 1er temps (2, 3 ou 4 temps), réglages retenus par morceau.
- [x] **Mode hors ligne** : l'appli s'ouvre sans réseau (service worker) et propose les nouvelles versions par une bannière.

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
