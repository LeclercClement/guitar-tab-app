# Fiche UX : métronome

**En une phrase** : sur l'écran d'un morceau, quel qu'il soit (PDF seul, vidéo, Guitar Pro), Clément ouvre le métronome en haut à droite, règle le tempo, choisit d'accentuer ou non le 1er temps et le lance d'un toucher ; le morceau retrouve ces réglages à la prochaine ouverture.

## 1. Décisions

- **Un bouton dans la barre du morceau, une bulle pour les réglages.** La barre du haut (`song-bar`) existe pour tous les morceaux, avec ou sans lecteur : le métronome y fonctionne donc aussi pour un PDF seul. Rien n'est pris à la tablature ni à la vidéo. On le règle une fois par séance : sa place n'est pas dans les barres de lecture du bas.
- **Mesure : 2, 3 ou 4 temps, visible seulement si l'accent est activé.** Un accent fixé sur 4 temps tomberait faux dans un morceau à 3/4 ou à 6/8, des mesures courantes à la guitare (ballades, folk, valses) : un faux repère est pire que pas de repère. Par défaut : 4. Un 6/8 se compte en 2 (ou en 3 croches lentes, au choix de Clément). Pas de 5/4 ni de 7/8.
- **Sauvegarde par morceau**, comme la séparation et la tablature choisie (étape 8) : un champ `metronome: { bpm, accent, beats }` dans `Song`, gardé lors du réimport, écrit avec `updateSong` à chaque changement (pas d'écriture si la valeur ne change pas). Le tempo dépend du morceau : un réglage global obligerait à le changer à chaque fois. Morceau jamais réglé : 80 BPM, sans accent, 4 temps. **L'état marche/arrêt n'est pas enregistré** : le métronome ne démarre jamais tout seul.
- **Son** : Web Audio API (aucune dépendance). Clic court (env. 30 ms) programmé à l'avance sur l'horloge audio, pour que le tempo reste régulier. Temps normal : 1 000 Hz à volume moyen ; 1er temps accentué : 1 500 Hz, plus fort. `navigator.audioSession.type = 'playback'` puis démarrage dans le geste même (comme à l'étape 7), sinon l'iPad en mode silencieux reste muet.
- **Il joue en même temps que la vidéo ou la tablature Guitar Pro** : c'est un accompagnement, la règle « un seul lecteur à la fois » ne s'applique pas. Il s'arrête quand on quitte le morceau ou que la page passe en arrière-plan. Changer de tablature ne l'arrête pas.

## 2. Disposition (identique en paysage, en portrait et sur Mac)

```
Barre du morceau
│ ‹ Morceaux   Hotel California · Eagles   [↗] [Solo|Rythme]  [♩]   │  arrêté
│ ‹ Morceaux   Hotel California · Eagles   [↗] [Solo|Rythme] [• ♩ 90]│  en marche
                                                    ┌──────────────────────────┐
Bulle (ancrée sous le bouton, 300 pt de large)      │       ( ▶ Démarrer )     │ 64 pt
                                                    │  [−]   [  90  ] BPM  [+] │ 44 pt
                                                    │  Accentuer le 1er temps ◯│ 44 pt
                                                    │  Temps par mesure [2|3|4]│ 44 pt, si accent
                                                    └──────────────────────────┘
```
Le bouton est le dernier élément de la barre, avant la marge `env(safe-area-inset-right)`. Fenêtre étroite : c'est le titre qui raccourcit (points de suspension), jamais le bouton.

## 3. Commandes

| Commande | Rôle | Taille | Clavier |
|---|---|---|---|
| **Bouton Métronome** (icône métronome au trait) | ouvre ou ferme la bulle. En marche : fond `--accent` à 14 %, tempo écrit à côté de l'icône (« 90 », `tabular-nums`), point du temps | 44 × 44 pt minimum | K : marche/arrêt, bulle ouverte ou non |
| **Démarrer / Arrêter** | lance ou coupe le clic ; la bulle reste ouverte | 64 pt de haut, toute la largeur, `--accent-fill` | K ; Espace ou Entrée quand il a le focus |
| **− / +** | tempo de 1 en 1, de 30 à 250 BPM, appliqué immédiatement, même en marche ; grisé à la borne | 44 pt | ↓ / ↑ dans le champ |
| **Champ tempo** | `<input type="number" inputmode="numeric" min=30 max=250>`, 4 ch, centré. Validé avec Entrée ou en quittant le champ ; hors bornes : ramené à la borne ; vide ou invalide : la valeur précédente revient | 44 pt de haut | Entrée : valider |
| **Accentuer le 1er temps** | interrupteur natif `<input type="checkbox" switch>` (Safari 17.4 et plus ; case à cocher ailleurs) ; toute la ligne est touchable | ligne de 44 pt | – |
| **Temps par mesure** | contrôle segmenté 2 / 3 / 4 (classe `.segmented` existante, boutons radio) | 44 pt | – |

K suit les exclusions de l'appli : rien avec ⌘ ou ⌃, rien dans un champ ou un `<select>`, rien si `defaultPrevented`. La touche n'est pas utilisée ailleurs (c'est aussi celle du métronome dans Logic Pro). Échap ou un toucher hors de la bulle la ferme (`popover="auto"`) sans arrêter le clic. La barre ignore déjà Échap quand une bulle est ouverte.

**Indicateur du temps** : un point de 6 pt dans le bouton, allumé environ 100 ms sur chaque temps, en `--accent` sur le 1er temps accentué et gris (`secondary`) sur les autres. Il change de couleur sans bouger ni grossir. Sous `prefers-reduced-motion` : point allumé en continu, sans clignotement.

## 4. États

- **Chargement** : aucun (le son se crée au premier toucher).
- **Morceau vide** (« ni tablature ni vidéo ») : le métronome reste disponible.
- **Erreur** : Web Audio absent ou refusé, le bouton Démarrer est grisé et la bulle affiche « Son indisponible sur cet appareil. » (`role="alert"`).
- **Hors connexion** : rien de particulier, tout est local.

## 5. Textes

Bouton : `aria-label` « Métronome », ou « Métronome, 90 BPM, en marche » ; `title` « Métronome (K) ». Bulle : titre « Métronome », « Démarrer » / « Arrêter » (`title` « … (K) »), « Ralentir », « Accélérer », champ « Tempo » suivi de « BPM », « Accentuer le 1er temps », « Temps par mesure ». Zone `aria-live` : « Métronome démarré, 90 BPM. », « Métronome arrêté. » (annonces au clavier).

## 6. Règles HIG appliquées

- `hig-components-presentation` (popovers) : réglages rares dans une bulle non modale ancrée à son bouton, qu'on ferme sans perdre ce qui joue.
- `hig-components-controls` (steppers, toggles, segmented controls, text fields) : pas de 1 avec valeur toujours écrite et modifiable, interrupteur natif, choix exclusif court en contrôle segmenté.
- `hig-components-layout` (toolbars) : un seul bouton ajouté, au bout de la barre, avec un état visible.
- `hig-patterns` (playing audio, feedback) : son qui démarre dans le geste et passe outre le mode silencieux, état marche/arrêt toujours visible, impossible à saisir une valeur fausse.
- `hig-inputs` (touch, keyboards) : cibles de 44 pt (64 pour Démarrer), raccourci d'une touche sur Mac.
- `hig-foundations` (color, dark mode, motion, accessibility) : couleurs `--accent` existantes en clair et en sombre, indicateur sans mouvement et fixe sous mouvement réduit, accent signalé par la couleur et par le son, pas seulement par la couleur.
- `hig-platforms` (iPadOS, macOS) : même disposition partout, clavier en plus sur Mac.

## 7. Écarté

Tap tempo, volume propre, sons au choix, subdivisions, décompte avant lecture, mesures autres que 2/3/4, synchronisation avec le tempo Guitar Pro ou la vitesse de la vidéo, montée progressive du tempo (déjà dans « Plus tard »), réglage global.

## 8. À faire valider par Clément

1. Bouton en haut à droite et bulle (2 touchers pour démarrer ou arrêter, K sur Mac).
2. Choix 2 / 3 / 4 temps, affiché seulement avec l'accent.
3. Réglages retenus par morceau, 80 BPM par défaut.
4. Le métronome joue en même temps que la vidéo ou le Guitar Pro.
