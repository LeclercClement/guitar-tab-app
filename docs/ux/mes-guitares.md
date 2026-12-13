# Fiche : page « Mes guitares » (cordes et statistiques)

**En une phrase** : Clément enregistre ses guitares et, à chaque changement de cordes, la date et le jeu posé ; l'appli lui dit depuis quand chaque guitare a ses cordes, combien de temps dure un jeu en moyenne (par guitare et par marque) et vers quand le prochain changement tombera.

Statut : **validé par Clément le 13 décembre 2026** (tous les points de la section 10 acceptés, avec la note de 1 à 5 et le prix).

## 1. Ce que fait l'utilisateur

1. Il ouvre **Mes guitares** depuis la bibliothèque.
2. Il ajoute une guitare (nom, et s'il veut : marque et modèle, type).
3. Quand il change les cordes, il touche **Cordes changées** sur la carte de la guitare : la date du jour et le dernier jeu utilisé sont déjà remplis, il valide en un geste ou corrige.
4. Il peut saisir l'historique passé (dates anciennes) pour avoir des statistiques tout de suite.
5. Il consulte les statistiques : durée moyenne d'un jeu, par guitare, par marque, changements de l'année, prochain changement estimé.

## 2. Décisions

### Données (nouveau fichier `src/guitars.ts`, fonctions pures testées)

```ts
interface Guitar {
  id: string              // crypto.randomUUID()
  name: string            // « Strat », « Martin D-28 »… obligatoire
  model?: string          // marque et modèle, texte libre
  kind?: 'electric' | 'acoustic' | 'classical' | 'bass'
  archived?: boolean      // vendue ou rangée : gardée pour les statistiques
  changes: StringChange[] // triés par date croissante
}
interface StringChange {
  id: string
  date: string            // « 2026-12-12 », jour local (pas d'heure : pas de souci de fuseau)
  brand: string           // « Ernie Ball », obligatoire (sert aux statistiques)
  set?: string            // référence : « Regular Slinky »
  gauge?: string          // tirant : « 10-46 »
  price?: number          // en euros, facultatif
  rating?: number         // note de 1 à 5, facultative
  note?: string           // remarque libre
}
```

- **Stockage** : IndexedDB, nouvelle table `guitars` (base passée en version 2, `onupgradeneeded` crée seulement les tables manquantes : la table `songs` existante n'est pas touchée). Une guitare = un enregistrement, son historique dedans. Rien dans l'OPFS, pas de photo.
- **Indépendant de l'import** : les guitares ne viennent pas du dossier `Guitare/`. La page marche avec une bibliothèque vide, un réimport ne les touche pas, et **« Tout effacer… » ne les efface pas** (son titre dit déjà « Effacer tous les morceaux ? »).
- **Aucune nouvelle dépendance.** Champs de date natifs (`<input type="date">`), suggestions natives (`<datalist>`).

### Durées et statistiques (fonctions pures)

- **Durée d'un jeu** = date du changement suivant sur la même guitare − date de pose, en jours calendaires. Le jeu actuel n'a pas encore de durée : il est affiché « en place depuis N jours » et n'entre dans aucune moyenne.
- **Moyenne d'une guitare** : moyenne des durées de ses jeux terminés. Il faut au moins deux changements ; sinon « Pas encore de durée moyenne ».
- **Moyenne générale** : tous les jeux terminés de toutes les guitares, archivées comprises.
- **Par marque** : pour chaque marque, nombre de jeux posés, nombre de jeux terminés, durée moyenne, plus courte et plus longue. Marques regroupées sans tenir compte des majuscules ni des espaces (« ernie ball » = « Ernie Ball »), affichées avec l'écriture la plus récente. Classement par durée moyenne décroissante ; une marque sans jeu terminé est en bas avec « – ».
- **Par jeu** (marque + référence + tirant) : même tableau, plus fin, replié par défaut.
- **Note** : chaque jeu peut recevoir une note de 1 à 5 (souvent donnée au changement suivant, quand on sait ce qu'il valait). La note moyenne par marque et par jeu s'affiche dans les tableaux (« 4,2 ★ »), « – » sans note.
- **Cette année** : nombre de changements dont la date tombe dans l'année en cours, et coût total si des prix sont saisis.
- **Prochain changement estimé** : date de pose actuelle + moyenne de la guitare (à défaut, moyenne générale ; à défaut, rien). Affiché « Vers le 3 février ». Une fois passé : « Prévu il y a 12 jours », en texte secondaire, **sans rouge ni alerte** (même esprit que « À rejouer » : informer, pas culpabiliser).
- **Libellés de durée** (`durationLabel(days)`) : 0 → « aujourd'hui », 1 → « 1 jour », 2 à 13 → « N jours », 14 à 59 → « N semaines », 60 à 364 → « N mois », 365 et plus → « 1 an et N mois ». Les moyennes s'affichent en jours arrondis (« 74 jours ») avec la forme lisible dessous (« environ 2 mois »).

### Sauvegarde et restauration (cohérence avec la sauvegarde globale)

Les guitares n'existent **que** dans le navigateur (contrairement aux morceaux, dont les fichiers restent dans iCloud). Elles doivent donc passer par le fichier de sauvegarde.

- **Fichier** : la sauvegarde garde `version: 1` et reçoit une clé facultative `guitars: Guitar[]`. Une ancienne sauvegarde sans cette clé reste lisible ; une version actuelle de l'appli qui lit un fichier plus récent ignore simplement ce qu'elle ne connaît pas.
- **Modifications non sauvegardées** : toute écriture sur une guitare (ajout, modification, changement de cordes, archivage, suppression) l'ajoute à la liste `unsavedGuitars` (localStorage), comme `updateSong` le fait pour les morceaux. Une sauvegarde réussie la vide.
- **Rappel** : la bannière existante apparaît dès **1 guitare** modifiée (au lieu de 5 pour les morceaux), puisque ces données sont irremplaçables. Textes : « 1 guitare a des modifications non sauvegardées. » ; avec des morceaux : « 5 morceaux et 1 guitare ont des modifications non sauvegardées. » La même bannière s'affiche aussi en haut de la page Mes guitares.
- **Restauration** (au réimport du dossier, même moment que pour les morceaux, même règle « fichier plus récent que la dernière synchronisation de cet appareil ») :
  - une guitare du fichier absente ici est **ajoutée** ;
  - une guitare présente ici et **non modifiée depuis la dernière sauvegarde** prend la version du fichier ;
  - une guitare modifiée ici depuis la dernière sauvegarde n'est pas touchée ;
  - une guitare présente ici mais absente du fichier est **gardée** (la suppression ne se propage pas d'un appareil à l'autre ; pour la faire disparaître partout, on l'archive).
  - Résumé d'import : « … Guitares restaurées : 2. »
- **Menu « ⋯ »** : il s'affiche désormais s'il y a des morceaux **ou** des guitares, pour que « Sauvegarder les réglages… » (⌘S) reste accessible. Sur la page Mes guitares, ⌘S fonctionne aussi.
- **Mac et iPad** : comme pour les morceaux, on saisit sur un appareil, on sauvegarde, et l'autre récupère les guitares à son prochain réimport.

### Hors ligne

Rien de neuf à faire : tout est local, et la page est dans le même code que le reste (mis en cache par le service worker existant). Une nouvelle version avec la page sera proposée par la bannière « Une nouvelle version est prête. »

## 3. Navigation et disposition

- **Entrée** : un bouton rond 44 pt avec une icône de guitare au trait, dans la barre du haut de la bibliothèque, à gauche de « ⋯ » (`aria-label` « Mes guitares »). Il est là même quand la bibliothèque est vide. Sur grand écran en paysage, une ligne « Mes guitares » s'ajoute aussi en bas de la barre latérale, sous les artistes.
- **Adresse** : `#guitares`, comme `#morceau=…` pour un morceau. Le bouton Retour du navigateur et « ‹ Morceaux » ramènent à la bibliothèque. Une guitare ouverte : `#guitare=<id>`.
- **Page Mes guitares** (une seule colonne, largeur de la bibliothèque) :

```
‹ Morceaux            Mes guitares                     [+]      barre : titre 17/600, bouton Ajouter 44 pt
┌ En bref ─────────────────────────────────────────────────┐
│  74 jours          6               Ernie Ball   12 janv. │  4 tuiles : durée moyenne d'un jeu,
│  durée moyenne     changements     la plus      prochain │  changements cette année, marque la
│  d'un jeu          en 2026         utilisée     changement│ plus utilisée, prochain changement
└──────────────────────────────────────────────────────────┘
Guitares
┌──────────────────────────────────────────────────────────┐
│ (St) Strat                              [Cordes changées]│  carte : monogramme teinté (comme les artistes)
│      Fender Stratocaster · Électrique                    │
│      Ernie Ball Regular Slinky 10-46 · depuis 47 jours   │
│      Vers le 12 janvier · moyenne 68 jours sur 5 jeux    │
└──────────────────────────────────────────────────────────┘
┌ (Ma) Martin D-28  …                                      ┐
Par marque
┌──────────────────────────────────────────────────────────┐
│ Elixir        3 jeux    142 jours   ███████████████      │  barre horizontale proportionnelle
│ Ernie Ball    8 jeux     68 jours   ███████              │  (CSS, couleur --accent)
│ D'Addario     2 jeux      –                              │
│ ▸ Par jeu (marque, référence, tirant)                    │
└──────────────────────────────────────────────────────────┘
Archivées (2) ▸                                                repliée par défaut
```

- **Détail d'une guitare** (toucher la carte, hors bouton) : en-tête avec nom, modèle, type ; ligne « Cordes actuelles » ; la moyenne de la guitare ; puis l'**historique**, du plus récent au plus ancien :

```
12 déc. 2026   Ernie Ball Regular Slinky 10-46      en place depuis 47 jours
26 oct. 2026   Ernie Ball Regular Slinky 10-46      a duré 47 jours
14 août 2026   Elixir Nanoweb 10-46                 a duré 73 jours
```

  Toucher une ligne l'ouvre en modification (avec « Supprimer ce changement »). En bas : « Modifier la guitare », « Archiver la guitare » (ou « Ne plus archiver »), « Supprimer la guitare… » (confirmation, rouge, en dernier).

## 4. Formulaires (feuilles `<dialog>` comme les confirmations existantes)

**Guitare** : Nom (obligatoire), Marque et modèle (facultatif), Type (contrôle segmenté : Électrique, Folk, Classique, Basse ; facultatif). Boutons Annuler / Ajouter (ou Enregistrer).

**Cordes changées** :
- Date : aujourd'hui par défaut, modifiable (saisie d'historique). Une date future est refusée (« La date ne peut pas être dans le futur. »).
- Marque (obligatoire), Référence, Tirant : **pré-remplis avec le dernier jeu de cette guitare** (à défaut, le dernier jeu saisi toutes guitares confondues). Suggestions `<datalist>` : marques et références déjà saisies, puis une courte liste de marques courantes (Ernie Ball, D'Addario, Elixir, Fender, Gibson, Martin, Dunlop, GHS, Rotosound, DR, Savarez, La Bella) et de tirants (09-42, 10-46, 11-49, 12-53, 12-54, 13-56).
- Prix (facultatif, clavier numérique), Note de 1 à 5 (cinq étoiles en boutons radio, facultative, un deuxième toucher sur l'étoile choisie l'efface), Remarque (facultatif).
- Quand on enregistre un nouveau changement, la feuille propose aussi de noter le jeu qu'on retire (« Note du jeu retiré »), s'il n'a pas encore de note.
- Un changement saisi à une date antérieure se range à sa place dans l'historique ; les durées se recalculent seules.
- Deux changements le même jour sur une guitare : autorisé (durée 0, comptée), car c'est rare et la donnée est celle que Clément a saisie.

## 5. Commandes, tailles, clavier

| Commande | Aspect | Clavier |
|---|---|---|
| Mes guitares (bibliothèque) | rond 44 pt sur `--fill`, icône guitare au trait 20 px | Tab, Entrée |
| + Ajouter une guitare | rond 44 pt, `aria-label` « Ajouter une guitare » | ⌘N sur la page |
| Cordes changées | bouton teinté `--accent-soft`, 44 pt ; sous 480 px, icône seule (`aria-label` « Cordes changées : Strat ») | Tab, Entrée |
| Lignes d'historique | rangées de 60 pt, toute la ligne touchable | Tab, Entrée |
| Feuilles | champs 44 pt, `--radius-m`, Entrée valide, Échap annule | Échap, Entrée |

Jetons du système « Studio » uniquement (pas de couleur en dur), chiffres en `tabular-nums`, mouvement 150 ms coupé sous `prefers-reduced-motion`, clair et sombre.

## 6. États et textes (vouvoiement, comme le reste de l'appli)

- **Aucune guitare** : « Ajoutez vos guitares pour suivre vos changements de cordes. » et un bouton plein « Ajouter une guitare ». Pas de tuiles ni de tableau.
- **Guitare sans cordes saisies** : « Aucun changement de cordes enregistré. » et le bouton Cordes changées.
- **Un seul changement** : « depuis 47 jours » ; « Pas encore de durée moyenne : il faut un deuxième changement. »
- **Tuiles « En bref »** : une tuile sans valeur est remplacée par « – » avec sa légende.
- **Erreur d'écriture** : la feuille reste ouverte avec « L’enregistrement a échoué : <message>. »
- **Annonces VoiceOver** (zone `aria-live`) : « Cordes changées sur Strat. », « Guitare ajoutée. », « Changement supprimé. »
- **Libellés** : carte « Strat, Ernie Ball Regular Slinky 10-46, depuis 47 jours » ; barre du tableau masquée pour VoiceOver (les chiffres sont lus).

## 7. Tests attendus

- `daysBetween` sur des dates « AAAA-MM-JJ » (changement d'heure compris).
- Durées d'un historique : jeu actuel exclu ; ordre de saisie quelconque trié par date ; même jour → 0.
- Moyennes : par guitare, générale (archivées comprises), par marque (regroupement casse/espaces, écriture la plus récente), min et max, marque sans jeu terminé.
- Prochain changement estimé : moyenne de la guitare, repli sur la moyenne générale, rien sans durée.
- `durationLabel` : 0, 1, 13, 14, 59, 60, 364, 365, 400 jours.
- Sauvegarde : `guitars` écrit et relu ; fichier sans `guitars` lu sans erreur ; restauration (ajout, remplacement si non modifiée, pas de remplacement si modifiée ici, pas de suppression).
- Base IndexedDB : passage de la version 1 à 2 sans perte des morceaux.
- Composant : ajouter une guitare, puis « Cordes changées » pré-rempli avec le jeu précédent.

## 8. Découpage proposé

Une seule étape, réalisée dans cet ordre (chaque point testable seul) :

1. `guitars.ts` (types, durées, statistiques, libellés) et ses tests.
2. Stockage : table `guitars`, base en version 2, suivi `unsavedGuitars`.
3. Page `#guitares` : liste, ajout et modification de guitare, Cordes changées.
4. Détail d'une guitare et historique modifiable.
5. Statistiques : tuiles « En bref », tableau par marque et par jeu.
6. Sauvegarde, restauration et rappel ; ROADMAP à jour.

Si l'étape paraît trop grosse à relire d'un coup : 1 à 4 d'abord, puis 5 et 6.

## 9. Règles HIG appliquées

`hig-components-layout` (listes groupées en cartes, détail poussé avec retour, comme Réglages), `hig-components-controls` (contrôle segmenté, champs de date natifs), `hig-inputs` (cibles de 44 pt, Échap / Entrée, ⌘N, ⌘S), `hig-patterns` (saisie pré-remplie, données modifiables et réversibles, suppression confirmée, pas d'alerte culpabilisante), `hig-foundations` (jetons existants en clair et en sombre, VoiceOver, mouvement réduit).

## 10. Décisions validées par Clément

1. Une **note de 1 à 5** par jeu, avec la note moyenne par marque et par jeu.
2. **Prix** facultatif, et coût de l'année dans « En bref ».
3. **Rappel de sauvegarde dès 1 guitare modifiée.**
4. **Suppression non propagée** entre Mac et iPad : on archive pour retirer partout.
5. **« Tout effacer… »** garde les guitares.
6. **Pas de rappel « il est temps de changer les cordes »** : seulement la date estimée, discrète, sur la carte.
7. **Entrée par un bouton guitare dans la barre de la bibliothèque** (plus une ligne dans la barre latérale en grand écran).
