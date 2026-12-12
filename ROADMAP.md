# Feuille de route

Clément lance chaque étape. Les modifications sont écrites directement sur `main` dans son dépôt local ; il les relit, les commite et les pousse lui-même.

## MVP

- [x] **0. Base du projet** : CLAUDE.md, agents developer et reviewer, Ponytail, feuille de route, modèle de PR.
- [ ] **1. Squelette** : Vite + React + TypeScript, oxlint, Vitest, déploiement GitHub Pages. Résultat : une page vide en ligne, ouvrable sur iPad.
- [ ] **2. Google Drive et liste des morceaux** : configuration Google (guidée), connexion dans l'appli, lecture du dossier `Guitare/` et liste des morceaux à choisir.
- [ ] **3. Écran partagé** : choisir un morceau ouvre sa tablature et sa vidéo côte à côte (ou l'une sous l'autre en portrait), séparation réglable au doigt et à la souris.
- [ ] **4. Vidéo locale** : vitesse de 25 % à 100 % sans changer la hauteur, boucle A-B, image par image, raccourcis clavier.
- [ ] **5. Vidéo YouTube** : lien enregistré dans le morceau, mêmes commandes dans la limite de ce que YouTube permet (vitesse à partir de 0,25×).
- [ ] **6. PDF** : afficher la tablature PDF du morceau, changer de page, zoomer.
- [ ] **7. Guitar Pro** : afficher la tablature .gp/.gpx du morceau, la jouer avec un curseur, régler le tempo, boucler un passage, choisir les pistes.
- [ ] **8. Réglages par morceau** : l'appli retient la vitesse, les boucles et la disposition de chaque morceau (dans `guitartabapp.json`) et les remet en place à l'ouverture, sur Mac comme sur iPad.

## Organisation des fichiers dans Google Drive

Un dossier par morceau, avec au plus une tablature et une vidéo. Le fichier `guitartabapp.json` est créé par l'appli.

```
Guitare/
  guitartabapp.json
  Hotel California/
    Hotel California.gp
    Hotel California.mp4
    youtube.txt        (facultatif : un lien YouTube)
```

## Plus tard

- Mode hors ligne complet.
- Synchronisation vidéo et tablature par repères.
- Montée progressive du tempo.
