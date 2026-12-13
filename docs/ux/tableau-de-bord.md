# Fiche UX : tableau de bord « Ma pratique »

**En une phrase** : une page qui montre d'un coup d'œil où en est Clément (combien de morceaux sont terminés, lesquels avancent, combien il a joué cette semaine) avec des chiffres concrets et quelques graphiques simples, sans culpabiliser.

Statut : **validé par Clément le 13 décembre 2026** (propositions de la section 9 acceptées telles quelles : nom « Ma pratique », affichage sans animation).

Changement du 13 décembre 2026 : **le calendrier (section 2) est retiré** à la demande de Clément ; la page garde le nombre de terminés par mois (section 7). Les tuiles « Cette semaine » et « Série » sont retirées aussi : l'en-tête garde « Terminés » et « Terminés cette année ». Le journal de jeu reste : il nourrit « Le plus joué » et le temps joué des morceaux en cours.

## 1. Ce que fait l'utilisateur

1. Il ouvre **Ma pratique** depuis la bibliothèque (bouton rond dans la barre du haut, ligne dans la barre latérale).
2. Il voit en haut quatre chiffres : morceaux terminés, temps joué cette semaine, série de jours, terminés cette année.
3. Il parcourt le calendrier de pratique, les morceaux en cours avec leur vitesse de travail, le classement des artistes.
4. Il touche un morceau n'importe où sur la page : le morceau s'ouvre, comme depuis la bibliothèque.

Rien à saisir : tout se remplit seul.

## 2. Données

### Ce qui existe déjà (utilisable tout de suite)

- **États** des morceaux (À travailler, En cours, Terminé, Plus tard) : pourcentage terminé, répartition, classement des artistes.
- **`playedAt`** (plan de travail) : morceaux terminés dont l'échéance de reprise est passée (fiche `maitrise.md`).
- **Vitesse retenue** de chaque lecteur (`settings[fichier].speed`, vidéo, YouTube et Guitar Pro) : la « vitesse de travail » d'un morceau en cours.
- **Repères** (`markers`) et **guitares** : petits chiffres d'appoint.

### Deux données nouvelles proposées

Sans elles, pas de temps de jeu, pas de série, pas de calendrier, pas de « terminés ce mois-ci ». Les deux sont des champs de `Song`, ajoutés à `backupFields` : elles passent donc **sans code de plus** dans le fichier de sauvegarde, la restauration au réimport et la synchro gist (même règle de fusion que les autres réglages), et sont gardées au réimport (`importedSong`).

1. **`statusAt?: number`** : date (ms) du dernier changement d'état, écrite par le rond d'état (bibliothèque et écran du morceau). Pour un Terminé, c'est la date où il a été terminé. Les morceaux déjà terminés n'ont pas de date : ils comptent dans le total mais pas dans « cette année » ni dans le graphique par mois (pas de date inventée).
2. **`practice?: Record<string, number>`** : journal de jeu, secondes par jour local (`« 2026-12-13 » → 1260`). Compté **automatiquement** pendant qu'un lecteur joue (vidéo locale, YouTube, Guitar Pro) sur l'écran du morceau, **onglet visible seulement** (`document.visibilityState`). L'aperçu au survol ne compte pas. Le métronome seul compte aussi (on joue avec lui).
   - Écriture : le temps s'accumule en mémoire et s'écrit par `updateSong` à la pause, à la fermeture du morceau, au passage en arrière-plan, et au plus toutes les 60 s pendant la lecture. Une séance de moins de 30 s dans la journée est gardée mais ne compte pas comme « jour joué » pour la série.
   - Le journal ne compte **pas** dans le rappel de sauvegarde (sinon la bannière reviendrait après chaque séance) : `markUnsaved` reste appelé pour la synchro, mais le compte du rappel ignore les morceaux dont seul `practice` a changé. Il part dans la sauvegarde suivante avec le reste.
   - Taille : une entrée par jour joué et par morceau, environ 25 octets. Une année de pratique quotidienne sur 3 morceaux fait environ 30 Ko : rien à purger.
   - Conflit de synchro : si le même morceau est joué le même jour sur le Mac et l'iPad entre deux synchros (rare, la synchro part 5 s après), la fusion prend, jour par jour, **le maximum** des deux valeurs plutôt que d'écraser. C'est la seule exception à la règle « le dernier modifié gagne ».

Tout le reste se calcule à l'affichage, par des fonctions pures testées dans un nouveau `src/dashboard.ts`. **Aucune nouvelle dépendance** : les graphiques sont des `<div>` et du CSS (comme les barres « Par marque » de Mes guitares), ou un petit SVG inline pour l'anneau.

## 3. Navigation

- **Entrée** : bouton rond 44 pt, icône au trait « graphique en barres » 20 px, dans la barre du haut de la bibliothèque, à gauche de Mes guitares (`aria-label` « Ma pratique »). Présent dès qu'il y a au moins un morceau. Sur grand écran en paysage, ligne « Ma pratique » en bas de la barre latérale, au-dessus de « Mes guitares ».
- **Adresse** : `#pratique`. Retour du navigateur et « ‹ Morceaux » ramènent à la bibliothèque. Ouvrir un morceau depuis la page puis revenir ramène à la page.
- **Raccourci** : ⌘⇧P sur Mac (hors champ de saisie).

## 4. Disposition

Une colonne de la largeur de la bibliothèque. Sur grand écran (≥ 900 px), les sections 3 et 4 se mettent côte à côte, ainsi que 5 et 6.

```
‹ Morceaux               Ma pratique                                barre : titre 17/600

┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌─────────────┐
│  ◔ 38 %     │ │  2 h 15     │ │  5 jours    │ │  7          │    1. En bref : 4 tuiles
│ 12 sur 32   │ │ cette       │ │ de suite    │ │ terminés    │
│ terminés    │ │ semaine     │ │ record : 11 │ │ en 2026     │
└─────────────┘ └─────────────┘ └─────────────┘ └─────────────┘

Calendrier                                       26 semaines     2. Carte, 7 lignes × 26 colonnes
┌──────────────────────────────────────────────────────────────┐
│ L ▫▫▪▫■▫▫▪▫▫…                                                 │  carrés 12 px, 4 niveaux d'ambre
│ M ▫▪▫▫▫■▪▫▫▫…                                                 │
│ …                                       Moins ▫ ▪ ▣ ■ Plus    │
└──────────────────────────────────────────────────────────────┘

En cours (4)                         Où en sont mes morceaux      3. et 4.
┌──────────────────────────────┐    ┌──────────────────────────┐
│ (HC) Hotel California        │    │ ████████▓▓▓▓░░░░▒▒      │  barre empilée par état
│      Eagles · depuis 23 jours│    │ ● Terminé 12  ● En cours 4│
│      ███████████░░░  75 %    │    │ ● À travailler 13         │
│      3 h 40 jouées           │    │ ○ Plus tard 3             │
│ (SS) Sultans of Swing …      │    └──────────────────────────┘
└──────────────────────────────┘

Artistes                                                        5.
┌──────────────────────────────┐    Le plus joué ce mois-ci      6.
│ ★ Artiste préféré : Eagles   │    ┌──────────────────────────┐
│   5 terminés                 │    │ 1 Hotel California 2 h 10│
│ ◎ À travailler : Dire Straits│    │ 2 Sultans of Swing  55 min│
│   4 pas encore terminés      │    │ 3 Blackbird         20 min│
│ Eagles       █████████  5/7  │    └──────────────────────────┘
│ Dire Straits ███        1/5  │
│ … (5 premiers, « Tout voir ») │
└──────────────────────────────┘

Terminés par mois                                               7. 12 barres verticales
┌──────────────────────────────────────────────────────────────┐
│        ▇           ▅     ▇                                    │
│  ▂  ▃  ▇  ▁     ▃  ▅  ▂  ▇  ▃                                 │
│  j  f  m  a  m  j  j  a  s  o  n  d                           │
└──────────────────────────────────────────────────────────────┘

À rafraîchir                                                    8. lien avec le plan de travail
┌──────────────────────────────────────────────────────────────┐
│ 4 morceaux terminés à reprendre : leur échéance est passée.   │
│ Blackbird · il y a 5 mois     Wonderwall · jamais rejoué  …   │
└──────────────────────────────────────────────────────────────┘
```

## 5. Contenu de chaque section

1. **En bref** (4 tuiles, `--surface`, `--radius-l`, `--shadow-raised`, chiffre 28/700 `tabular-nums`, légende 13 `--secondary`) :
   - **Terminés** : anneau SVG 44 px (`--success` sur `--fill`), « 38 % », légende « 12 sur 32 terminés ». Les « Plus tard » sont **exclus** du total (ce sont des envies, pas du travail en retard).
   - **Cette semaine** : temps joué du lundi à aujourd'hui (« 2 h 15 », « 40 min », « – »). Légende : « la semaine dernière : 1 h 50 ».
   - **Série** : jours de suite avec au moins 30 s de jeu, aujourd'hui compris s'il est joué, sinon jusqu'à hier (la série n'est pas « cassée » avant la fin de la journée). Légende « record : 11 jours ».
   - **Terminés en 2026** : morceaux dont `statusAt` tombe cette année et qui sont Terminés. Légende « dont 2 ce mois-ci ».
2. **Calendrier** : 26 semaines (lundi en haut), un carré par jour, 4 niveaux d'intensité selon les minutes (0, moins de 10, 10 à 30, 30 et plus) en `--fill` puis `--accent` à 35 %, 65 %, 100 % d'opacité. Toucher ou survoler un carré affiche une bulle « Mer. 10 déc. : 25 min, Hotel California et Blackbird ». Sous 600 px de large : 13 semaines. Début du journal : les jours d'avant sont en pointillés, avec la légende « Le journal a commencé le 13 déc. ».
3. **En cours** : chaque morceau En cours (le plus récemment travaillé en premier) : monogramme, titre, artiste, « depuis N jours » (`statusAt`), **vitesse de travail** = la plus haute vitesse retenue parmi ses lecteurs, en barre de progression vers 100 % (`--accent`, 100 % = `--success`), et temps total joué. Sans vitesse retenue : la barre est absente. Toute la ligne ouvre le morceau.
4. **Où en sont mes morceaux** : une barre horizontale empilée, un segment par état avec les couleurs des pastilles (`--success`, `--accent`, `--fill-text`, filet `--separator` pour Plus tard), puis la légende avec les nombres. Toucher un segment ouvre la bibliothèque filtrée sur cet état.
5. **Artistes** (demandé dans la feuille de route) :
   - **Artiste préféré** : le plus de morceaux terminés (égalité : le plus de morceaux au total, puis ordre alphabétique).
   - **Artiste à travailler** : le plus de morceaux pas encore terminés (À travailler + En cours, sans Plus tard).
   - **Classement** : barres horizontales « terminés / total » par artiste, triées par terminés puis par pourcentage, les 5 premiers puis « Tout voir » (dépliant). « Sans artiste » est exclu des deux distinctions mais reste dans le classement.
   - Toucher un artiste ouvre la bibliothèque sur sa section.
6. **Le plus joué ce mois-ci** : les 5 morceaux avec le plus de temps de jeu sur 30 jours glissants, avec la durée. Absente tant que le journal est vide.
7. **Terminés par mois** : 12 barres (12 derniers mois), hauteur = nombre de morceaux terminés ce mois-là (`statusAt`), nombre au-dessus de chaque barre non nulle. Absente tant qu'aucun Terminé n'a de date.
8. **À rafraîchir** : nombre de Terminés dont `playedAt` est absent ou date de plus de 60 jours, et les 3 plus anciens en liens. Rappelle le plan de travail sans le refaire. Absente si aucun.

## 6. États

- **Bibliothèque vide** : pas de bouton d'entrée. Accès direct par `#pratique` : message « Importez votre dossier Guitare pour voir votre pratique. » avec le bouton d'import.
- **Premier jour** (journal vide, aucune date d'état) : sections 1 (Terminés seulement, les trois autres tuiles en « – »), 3, 4, 5 et 8 affichées. Le calendrier s'affiche vide avec « Le journal commence aujourd'hui : le temps passé à jouer s'ajoutera ici. » Sections 6 et 7 absentes.
- **Aucun En cours** : section 3 absente.
- **Clair et sombre** : jetons existants uniquement, aucune couleur en dur. Aucun nouveau jeton.
- **Mouvement** : les barres et l'anneau apparaissent sans animation (une animation de remplissage de 300 ms serait possible, coupée sous `prefers-reduced-motion` ; voir la section 9).

## 7. Accessibilité et textes

- Chaque graphique a un équivalent texte : l'anneau `role="img"` `aria-label` « 38 % des morceaux terminés, 12 sur 32 » ; la barre empilée est une liste lue (« Terminé : 12 ») ; le calendrier est une grille `role="grid"` dont chaque carré a un `aria-label` (« mercredi 10 décembre, 25 minutes »), parcourue aux flèches ; les barres par mois ont un `aria-label` par mois.
- L'intensité du calendrier ne repose pas que sur la couleur : la bulle et le libellé donnent la durée.
- Cibles : chaque ligne touchable fait au moins 44 pt. Les carrés du calendrier font 12 px : ils sont **lisibles** au toucher mais le geste principal sur iPad est le glissé du doigt sur la grille (la bulle suit), et le clavier ou VoiceOver lisent chaque jour.
- Durées : « 45 s » sous la minute, « 12 min », « 1 h 05 », « 12 h » au-delà de 10 h. Fonction pure `practiceLabel(seconds)`.
- Ton : informer, jamais culpabiliser. Pas de rouge, pas de « Vous n'avez pas joué depuis… ». Une série à 0 affiche « – » et la légende « record : 11 jours ».

## 8. Tests attendus (`src/dashboard.test.ts`)

- `donePercent` : Plus tard exclus ; 0 morceau → absent.
- `streak` : aujourd'hui non joué ne casse pas la série ; jour à moins de 30 s ignoré ; record.
- `weekTotal` : début de semaine le lundi, jours locaux.
- `artistRanking`, `favoriteArtist`, `artistToWork` : égalités, « Sans artiste » exclu des distinctions.
- `workSpeed` : maximum des vitesses retenues, absent sans réglage.
- `doneByMonth` : 12 mois glissants, Terminés sans date exclus.
- `practiceLabel` : 0, 45 s, 12 min, 1 h 05, 12 h.
- Synchro : fusion de `practice` au maximum jour par jour ; `statusAt` et `practice` écrits, relus et appliqués par la sauvegarde ; gardés au réimport.
- Compteur : le temps ne s'ajoute que lecteur en marche et onglet visible ; l'aperçu au survol n'écrit rien ; `practice` seul ne fait pas monter le rappel de sauvegarde.

## 9. À faire valider par Clément

1. **Journal de pratique automatique** (`practice`, compté quand un lecteur ou le métronome joue). C'est ce qui rend la page vivante (temps, série, calendrier). Sans lui, le tableau se limite aux sections 1 (Terminés), 3, 4, 5 et 8.
2. **Date de changement d'état** (`statusAt`) pour « depuis N jours », « terminés cette année » et le graphique par mois. Les Terminés actuels restent sans date.
3. **Plus tard exclus** du pourcentage terminé et de l'artiste à travailler.
4. **Série** : 30 s minimum par jour, la journée en cours ne casse pas la série.
5. **Le journal ne déclenche pas le rappel de sauvegarde** (il part dans la sauvegarde suivante et dans la synchro).
6. **Fusion de synchro au maximum** pour le journal, seule exception à « le dernier modifié gagne ».
7. **Sections** : garder les 8, ou en retirer (par exemple « Terminés par mois » ou « À rafraîchir »).
8. **Animation** de remplissage des barres à l'ouverture (300 ms) ou affichage immédiat.
9. **Nom** de la page : « Ma pratique » (proposé), « Tableau de bord » ou « Statistiques ».

## 10. Règles HIG appliquées

`hig-components-layout` (tuiles et cartes groupées, une colonne qui s'élargit en deux), `hig-components-status` (anneau et barres de progression, comme Forme dans Santé et Activité), `hig-foundations` (jetons Studio en clair et en sombre, chiffres `tabular-nums`, information jamais portée par la seule couleur, mouvement coupé sous `reduce`), `hig-inputs` (lignes de 44 pt, flèches dans le calendrier, raccourci sur Mac), `hig-patterns` (rien à saisir, pas de culpabilisation, états vides explicites).
