# Fiche UX, étape 7 : tablature Guitar Pro

**En une phrase** : Clément ouvre un morceau, la tablature Guitar Pro s'affiche à la largeur du panneau, il la lance d'un toucher, ralentit le tempo, touche une mesure puis A et B pour boucler un passage, et la partition défile seule pendant qu'il joue.

## 1. Décisions

- **Une barre de lecture comme celle de la vidéo** : sous la partition, **toujours sombre**, mêmes classes, mêmes icônes (▶ / ❚❚, ⇤, A, B, ⟲, − / +), même menu de vitesse, mêmes couleurs (jaune `#ffd60a` = boucle, orange `#ff9f0a` = son modifié). Elle ne se masque jamais, rien ne bouge ; un bouton indisponible est grisé.
- **Défilement vertical** (mise en page « page » d'alphaTab, mesures renvoyées à la ligne à la largeur du panneau), comme le PDF. L'horizontal obligerait à lire une seule ligne qui file sous les yeux et gaspille la hauteur d'un panneau étroit.
- **Défilement automatique** : pendant la lecture, la ligne en cours remonte en haut de la vue à chaque changement de ligne (`scrollMode` continu, 300 ms ; instantané sous `prefers-reduced-motion`). Clément voit toujours la ligne jouée et la suivante. S'il fait défiler à la main, le suivi reprend au changement de ligne suivant (pas de bouton « Suivre »).
- **Tablature seule** (profil « Tab », rythme sous la tablature) : la portée de notes doublerait la hauteur pour une lecture qu'il ne fait pas. Une piste sans cordes (batterie, piano) s'affiche comme alphaTab le prévoit (à vérifier).
- **Une piste affichée à la fois** ; toutes jouent (accompagnement). Piste par défaut : la première piste à cordes non percussive, sinon la première (fonction pure, testée).
- **Boucle par mesures, avec A et B** : toucher une mesure sur la partition y place le curseur (sans lancer la lecture) ; A = début de la mesure du curseur, B = fin de la mesure du curseur. On pose A et B en lecture comme à l'arrêt. B dans la même mesure que A : une mesure en boucle. B avant A : échange (rien n'est perdu). Poser B active la boucle. Fonction pure testée (mesures → bornes). Sur Mac, **glisser à la souris** sur la partition (sélection native d'alphaTab) pose aussi A et B, arrondis aux mesures, et active la boucle. Sur iPad, glisser fait défiler, jamais sélectionner (à vérifier ; si alphaTab capte le glissement au toucher, la sélection est réservée à la souris). La zone bouclée est surlignée en jaune 35 % sur la partition.
- **Tempo en % de l'original** : 25 à 100 % par pas de 5, comme la vidéo (même menu, mêmes − / +). Le BPM est écrit à côté : tempo de départ du morceau × %, arrondi (« 90 BPM »). 100 % à chaque ouverture (mémoire : étape 8).
- **Mode sombre** : la partition reste **noire sur papier blanc** (zone de défilement blanche, `color-scheme: light`), comme le PDF. Seule la barre (déjà sombre) change. Curseur de temps : trait `#0066cc` de 2 pt, mesure en cours teintée de bleu à 10 %.
- **Taille** : un réglage simple, 75 à 200 % par pas de 25 (100 % = taille d'alphaTab), dans la bulle Pistes (section 3) et au clavier. Pas de pincement : chaque changement redessine toute la partition. Remise à 100 % à l'ouverture.
- alphaTab, ses polices, son *worker* et la soundfont sont **servis avec l'appli** (aucun CDN). Nouvelle dépendance `@coderline/alphatab`.

## 2. Disposition (selon la largeur du panneau, `@container`)

```
Panneau ≥ 680 px : une rangée
┌───────────────────────────────────────────────────────────────┐
│  PARTITION (papier blanc, défilement vertical, curseur bleu)  │
├───────────────────────────────────────────────────────────────┤
│ [−][75 % ▾][+] 90 BPM   [⇤] (▶) 12 / 64   [A][B][⟲]  [Pistes] │ 64 pt
└───────────────────────────────────────────────────────────────┘
Panneau < 680 px (côte à côte sur iPad, portrait étroit) : deux rangées
│          [⇤]  (▶)  12 / 64          │ 64 pt
│ [−][75 % ▾][+] 90 BPM [A][B][⟲][♫] │ 44 pt
```

- < 460 px : − / + du tempo masqués (menu et clavier restent). < 360 px (séparateur à 25 % : 295 px) : « 90 BPM » masqué (il reste dans le `title` du menu). Jamais de débordement caché.
- Barre en bas du panneau, `env(safe-area-inset-bottom)` compris. Seule (sans vidéo), la partition prend tout l'écran.

## 3. Commandes

| Commande | Rôle | Taille | Clavier (lecteur actif) |
|---|---|---|---|
| **Lecture / Pause** | lance depuis le curseur, ou arrête sur place | 64 × 64 pt, centre | Espace |
| **⇤ Retour** | au début de la boucle si elle est active, sinon au début du morceau | 44 pt | 0 ou Début |
| **Mesure précédente / suivante** | curseur au début de la mesure voisine | clavier seulement (toucher la partition fait mieux) | ← / → |
| **Compteur** « 12 / 64 » | mesure du curseur, texte seul | `tabular-nums`, `min-width: 7ch` | – |
| **Tempo − / menu / +** | 25…100 %, pas de 5 | 44 pt ; menu 80 pt | − / +, ↓ / ↑ |
| **A / B** | début / fin de boucle à la mesure du curseur ; fond jaune 25 % quand posé | 44 pt | A / B |
| **⟲ Boucle** | active / désactive (`aria-pressed`) ; grisé sans A et B | 44 pt | L ; ⌫ : effacer la boucle |
| **Pistes** (icône 3 lignes de portée) | ouvre la bulle Pistes ; orange s'il y a une piste muette ou en solo | 44 pt, bout droit | – |
| **Partition** | toucher / cliquer une note ou une mesure : curseur à cet endroit, lecture inchangée | tout le panneau | Page préc. / suiv. : défilement d'un écran ; ⌘− / ⌘+ / ⌘0 : taille |

**Bulle Pistes** (`popover` non modal, ancré au-dessus du bouton, la lecture continue) : une rangée de 44 pt par piste : [✓ nom de la piste (toucher = l'afficher)] [M] [S]. M (muet) et S (solo) : boutons texte 44 pt, `aria-pressed`, fond blanc et texte noir quand enfoncés. Dessous, séparé d'un trait : « Taille [−] 100 % [+] ». Nom vide : « Piste 3 ». Échap ou toucher ailleurs ferme.

**Deux lecteurs à l'écran (vidéo et Guitar Pro)** :
- **Un seul joue à la fois** : lancer l'un met l'autre en pause (même règle pour la vidéo locale et YouTube).
- **Lecteur actif** = le dernier touché, cliqué ou lancé (vidéo par défaut). Il reçoit les touches communes : Espace, 0 / Début, ← / →, ↑ / ↓, − / +, A, B, L, ⌫. Les touches propres à la vidéo (M, P, S, 1…9, H, F, `,` `.`, ⇧↑ / ⇧↓) restent toujours à la vidéo ; Page préc. / suiv. et ⌘− / ⌘+ / ⌘0 restent toujours à la tablature (règle de l'étape 6).
- Le lecteur actif est signalé par un trait `--accent` de 2 pt en haut de sa barre (seulement s'il y a deux lecteurs).
- Mêmes exclusions que la vidéo : rien avec ⌘ / ⌃ (sauf la taille), rien dans un champ ou un `<select>`, rien si `defaultPrevented`. Échap : ferme la bulle, sinon retour à la liste. Raccourci dans le `title` : « Lecture (Espace) ».

## 4. États

- **Chargement de la partition** : zone blanche, « Chargement… » en gris au centre après 0,5 s ; barre visible, tout grisé, compteur « – / – ».
- **Préparation du son** (soundfont chargée dès l'ouverture, en arrière-plan) : partition visible et touchable, A / B / tempo / Pistes actifs ; Lecture grisée, « Préparation du son… » à la place de « 90 BPM ». Safari iPad : le son démarre dans le geste du bouton Lecture (`play()` appelé directement dans le gestionnaire), avec `navigator.audioSession.type = 'playback'` posé avant (sinon le mode silencieux coupe le son).
- **Son indisponible** (soundfont ou audio en échec) : la partition reste lisible, Lecture grisée, `title` et texte de la barre « Lecture audio indisponible sur cet appareil. »
- **Fichier introuvable** : message existant `missingText` (`role="alert"`), pas de barre.
- **Fichier illisible** : `Placeholder` (icône document), titre « Fichier Guitar Pro illisible », texte « Ce fichier est peut-être endommagé ou d'une version non prise en charge (Guitar Pro 3 à 8). Ouvrez-le dans Guitar Pro pour vérifier. », `role="alert"`, pas de barre.
- **Aucune piste** : même `Placeholder`, titre « Partition vide », texte « Ce fichier ne contient aucune piste. »
- **Toutes les pistes muettes** : lecture possible (silence) ; le bouton Pistes orange l'explique.
- **Quitter l'écran ou changer de tablature** : lecture arrêtée, lecteur libéré. **Hors connexion** : rien de particulier.

## 5. Textes et accessibilité

Libellés repris de la vidéo (« Lecture », « Pause », « Revenir au début », « Revenir au début de la boucle », « Vitesse », « Ralentir », « Accélérer », « Poser le début de boucle (A) », « Poser la fin de boucle (B) », « Boucle »), plus « Pistes », « Muet, Basse », « Solo, Basse », « Afficher Basse », « Taille plus petite », « Taille plus grande ». Barre `role="toolbar"` « Lecteur Guitar Pro ». Partition : `role="img"`, « Partition, piste Guitare solo » ; compteur `title` « Mesure 12 sur 64 ». Zone `aria-live` : « Début de boucle mesure 12. », « Fin de boucle mesure 15. Boucle activée. », « Boucle désactivée. », « Boucle effacée. », « Tempo 75 %, 90 BPM. », « Basse muette. », « Taille 125 %. » (raccourcis et bulle). Icônes SVG au trait 24 pt, `aria-hidden` ; la boucle se lit aussi sans couleur (A, B, ⟲).

## 6. Règles HIG appliquées

- `hig-patterns` (playing audio, loading, feedback) : commandes de lecture familières et identiques à la vidéo, un seul son à la fois, préparation signalée, erreurs qui disent quoi faire.
- `hig-components-controls` (pop-up buttons, steppers, toggles) : tempo en pas réguliers plus menu, valeur toujours écrite ; muet / solo en interrupteurs à état visible.
- `hig-components-presentation` (popovers) : pistes et taille dans une bulle non modale, réglage rare hors de la barre.
- `hig-inputs` (touch, keyboards, pointing devices) : toucher = placer le curseur, glisser = défiler (geste système préservé), sélection à la souris en plus sur Mac ; cibles 44 pt (64 pour Lecture) ; raccourcis à une touche identiques à la vidéo.
- `hig-foundations` (dark mode, color, motion, accessibility) : document non inversé ; couleurs système avec même sens partout ; défilement doux coupé sous mouvement réduit.
- `hig-platforms` (iPadOS, macOS) : disposition selon la largeur du panneau ; clavier complet et souris sur Mac.

## 7. Écarté

Pincement pour zoomer, portée de notes, plusieurs pistes affichées, au-delà de 100 %, métronome et décompte, boutons mesure ± à l'écran, mémoire du tempo, de la boucle, de la piste et de la taille (étape 8), synchro avec la vidéo (plus tard).

## 8. À faire valider par Clément

1. Barre sombre identique à la vidéo ; défilement vertical avec suivi automatique ligne par ligne.
2. Tablature seule, une piste affichée, toutes jouées ; muet / solo dans la bulle Pistes.
3. Boucle à la mesure : toucher une mesure, puis A, puis B (glisser à la souris en plus sur Mac).
4. Tempo 25–100 % comme la vidéo, BPM affiché.
5. Un seul lecteur joue à la fois ; les touches communes vont au dernier lecteur touché.
6. Papier blanc en mode sombre ; taille 75–200 % dans la bulle et ⌘− / ⌘+ / ⌘0, sans pincement.
