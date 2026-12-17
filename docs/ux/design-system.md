# Système de design « Studio »

La référence visuelle de GuitarTabApp, validée par Clément le 12 décembre 2026. Toute nouvelle interface la respecte. Les valeurs vivent dans les variables CSS en tête de `src/App.css` (clair dans `:root`, sombre dans `@media (prefers-color-scheme: dark)`). On réutilise ces jetons, on n'écrit pas de couleur en dur.

Maquette d'origine : [GuitarTabApp – nouvelle direction de design](https://claude.ai/artifact/9DQi5YRsbvc78VhvkVmz4q). Fiches détaillées : `refonte-1-bibliotheque.md` (bibliothèque) et `refonte-2-morceau.md` (écran du morceau).

## Principes

- Des surfaces calmes, un seul accent chaleureux (ambre), une interface qui s'efface derrière la tablature et la vidéo.
- Guitare en main : commandes de lecture grandes, regroupées en pilules, toujours au même endroit.
- Clair et sombre automatiques, contraste AA sur tout texte (3:1 pour les éléments d'interface).

## Couleurs (jetons)

| Rôle | Jeton | Clair | Sombre |
|---|---|---|---|
| Fond de page | `--bg` | #F5F5F7 | #0B0B0D |
| Cartes | `--surface` | #FFFFFF | #1C1C1F |
| Barre latérale | `--sidebar` | #FBFBFD | #121214 |
| Menus, dialogues | `--elevated` | #FFFFFF | #232327 |
| Texte | `--text` | #1D1D1F | #F5F5F7 |
| Texte secondaire | `--secondary` | #6E6E73 | #A1A1AA |
| Remplissage gris (champs, boutons ronds, badges) | `--fill` / `--fill-text` | gris 12 % / #545458 | gris 24 % / #A1A1AA |
| Accent (texte, icônes actives) | `--accent` | #C2410C | #FF9F43 |
| Fond des boutons pleins | `--accent-fill` | #C2410C | #C2410C |
| Fond teinté d'accent / texte dessus | `--accent-soft` / `--accent-strong` | ambre 10 % / #9A3412 | ambre 15 % / #FF9F43 |
| Succès (Terminé) | `--success` / `--success-soft` | #166B2F | #30D158 |
| Destructif | `--destructive` / `--destructive-fill` / `--destructive-soft` | #D70015 | #FF6961 |
| Fond derrière PDF et partition | `--canvas` | #E8E8ED | #1A1A1D |
| Monogrammes d'artiste | `--tint-1..4` + `-ink` | pastels | teintes sombres |

La barre de transport du lecteur reste sombre dans les deux modes (elle flotte sur la vidéo), avec l'accent #FF9F43.

## Typographie

Police système (`-apple-system, BlinkMacSystemFont, system-ui`). Grand titre 34/700 (bibliothèque), titre de barre 17/600 avec sous-titre 13, titre de carte 17/600, corps 17, légende 13–15 en `--secondary`. Chiffres de temps, tempo et compteurs en `font-variant-numeric: tabular-nums`.

## Formes, espacement, profondeur

- Grille de 4 : 4 · 8 · 12 · 16 · 24 · 32 · 48. Marge de page `--page-x` (20 px, 32 px en large).
- Rayons : `--radius-s` 8 (badges), `--radius-m` 12 (boutons, champs), `--radius-l` 16 (cartes), `--radius-xl` 22 (barres flottantes).
- Trois niveaux : à plat ; surélevé (`--shadow-raised`, cartes) ; flottant (`--shadow-floating`, barre de lecture, pilule PDF, menus, dialogues), avec matière floutée pour les barres.

## Composants

- **Boutons** : plein ambre 50 pt (action principale), teinté `--accent-soft` (secondaire), texte ambre (tertiaire), rond 44 pt sur `--fill` (icône seule). Lecture : rond ambre 68 pt. Cibles d'au moins 44 pt, 48 à 52 pt dans le transport.
- **Pilules** : boutons accolés dans un fond commun (vitesse − % +, A · B · Boucle, commandes PDF). L'état actif est un fond ambre plein à l'intérieur de la pilule.
- **Contrôle segmenté** : fond `--fill`, segment choisi `--segment` avec ombre légère.
- **Cartes de morceau** : monogramme teinté, titre, badges de contenu, pastille d'état (gris À travailler, ambre En cours, vert Terminé, sans fond avec filet `--separator` et texte `--secondary` Plus tard) qui ouvre la bulle de choix de l'état (`StatusMenu`, aussi dans la barre du morceau). Au survol, la carte se soulève.
- **Bannières** : carte `--surface` avec icône à gauche (info en ambre, erreur sur `--destructive-soft`) et bouton Fermer.
- **Icônes** : SVG au trait (1,75 à 2 px, bouts arrondis), 18 à 24 px, jamais d'emoji ni de glyphe texte.
- **Mouvement** : court (150 ms), coupé sous `prefers-reduced-motion`.
