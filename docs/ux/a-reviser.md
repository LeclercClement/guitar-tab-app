# Fiche UX : vue « À réviser »

**En une phrase** : la carte « À rejouer » (3 morceaux tirés au sort, « Autre morceau », « Nouvelle liste ») est remplacée par une vue « À réviser » qui liste tous les morceaux terminés à reprendre, dans l'ordre de la répétition espacée (`maitrise.md`), et se recalcule dès qu'on coche « Joué » ou « À revoir ».

## 1. Où

Un segment **À réviser** dans le filtre de la bibliothèque, juste après « Tous » (icône flèche circulaire, la même que « À revoir »). Le compteur du segment = nombre de morceaux à reprendre maintenant. La recherche s'applique aussi à la vue.

## 2. Contenu et ordre

- **À reprendre** : les Terminés jamais rejoués ou dont l'échéance est passée (retard relatif ≥ 1), dans l'ordre de `replayOrder` : jamais rejoués d'abord, puis le retard relatif décroissant, égalités dans l'ordre de la bibliothèque.
- **Rejoués aujourd'hui** (sous-titre) : les Terminés joués aujourd'hui (jour local), case cochée, la reprise la plus proche d'abord (un « à revoir » passe avant un maîtrisé).
- Cocher « Joué » fait passer la ligne dans « Rejoués aujourd'hui » ; « À revoir » la remonte dans ce groupe ; décocher la remet à sa place dans « À reprendre ». Rien n'est stocké : la liste se calcule à partir de `playedAt` et `box`.
- Rien à reprendre : la carte reste, avec « Rien à reprendre pour l'instant : les morceaux terminés reviennent ici à leur échéance. »

## 3. Disposition

La carte groupée (style Rappels) de l'ancienne « À rejouer » est gardée, en vue principale : titre « À réviser », légende « N morceaux terminés à reprendre, le plus urgent d'abord. », puis les lignes (case 44 pt, nom, « Artiste · Joué il y a… » ou « Revient dans… », bouton « À revoir » sur les lignes cochées). Les sections par artiste ne sont pas affichées dans cette vue.

## 4. Ce qui disparaît

« Autre morceau », « Nouvelle liste », le plan de travail enregistré sur l'appareil et sa synchronisation dans le gist (un ancien plan déjà dans le gist y reste sans effet).
