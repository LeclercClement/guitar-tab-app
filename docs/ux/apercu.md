# Fiche UX : aperçu au survol

**En une phrase** : dans la bibliothèque, Clément reconnaît un morceau à sa vidéo sans l'ouvrir : sur Mac en laissant le pointeur 1 s sur la carte, sur iPad par un appui long, comme l'aperçu des menus contextuels d'iPadOS.

## 1. Règles

- **Seulement les morceaux avec une vidéo** : fichier vidéo dans OPFS, ou `youtubeUrl`. Fichier et lien : on prend le fichier (local, toujours disponible). Sans vidéo : rien, la carte se comporte comme aujourd'hui.
- **Lecture** : avec le son (demande de Clément), en boucle, sans commandes, depuis le début, ou depuis le point A enregistré (`song.settings[nom de la vidéo ou 'youtube.txt'].loop.a`, nombre positif, sinon 0). Vidéo locale : `<video playsinline loop>` lancée avec le son ; si Safari refuse (pas de geste), relancée muette, et sur iPad le son est rendu au relâchement du doigt (geste valide) sur une URL `blob:` lue dans OPFS (comme `SongView`), libérée à la fermeture. YouTube : `<iframe>` `https://www.youtube-nocookie.com/embed/<id>?autoplay=1&mute=0 (Mac) ou 1 (iPad, aucun geste ne peut atteindre l'iframe)&controls=0&loop=1&playlist=<id>&playsinline=1&disablekb=1&start=<A arrondi>` (la boucle repart de 0 : accepté).
- **Un seul aperçu à la fois.** Aucun aperçu si le menu « Plus d’options » ou un dialogue est ouvert.
- **Bulle décorative** : `aria-hidden="true"` et `inert`, rien de focalisable ; `iframe` avec `title="Aperçu de la vidéo"` et `tabindex="-1"`. La carte, ses boutons et VoiceOver ne changent pas. Le focus clavier ne déclenche jamais l'aperçu.

## 2. Disposition

```
Mac (pointeur)                              iPad (appui long)
           ┌────────────────┐                ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ fond atténué
           │   vidéo 16:9   │ 320 × 180      ░░   ┌────────────────────────┐ ░░
           └────────────────┘ ↕ 8            ░░   │      vidéo 16:9        │ ░░ 480 de large max
 ┌──────────────────────────────┐            ░░   └────────────────────────┘ ░░ ↕ 12
 │ HC Hotel California [◐ En cours]│ ← pointeur  ░ ┌──────────────────────────┐ ░  carte soulevée
 └──────────────────────────────┘            ░░ │ HC Hotel California  [◐] │ ░
                                             ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░
```

- **Bulle** : `position: fixed`, fond `--canvas`, `--radius-l` (comme les cartes), `--shadow-floating`, `overflow: hidden`, ratio 16:9, vidéo en `object-fit: contain`. Mac : 320 × 180 (la largeur minimale d'une carte). iPad : `min(480px, 100vw − 2 × --page-x − zones sûres)`.
- **Position** : centrée horizontalement sur la carte, à 8 px (Mac) ou 12 px (iPad) au-dessus si la place le permet sous la barre collante (64 px + `env(safe-area-inset-top)`), sinon en dessous. Toujours ramenée dans l'écran, marges `--page-x` + `env(safe-area-inset-*)`. Calculée une fois à l'ouverture (`getBoundingClientRect`), puisque tout défilement la ferme.
- **iPad** : fond plein écran `rgb(0 0 0 / .35)` (la valeur du `::backdrop` des dialogues, déjà dans `App.css`), au-dessus de la page ; la carte passe au-dessus du fond, `transform: scale(1.02)` et `--shadow-floating` ; la bulle au-dessus de tout. Aucun nouveau jeton.

## 3. Commandes et gestes

| Geste | Mac (`pointerType` `mouse`, y compris trackpad sur iPad) | iPad (`touch` ou `pen`) |
|---|---|---|
| **Ouvrir** | pointeur sur le bouton `.song` (pas la pastille d'état), immobile 1 s : tout mouvement de plus de 4 px relance le minuteur | appui de 0,5 s sur `.song` ; annulé si le doigt bouge de plus de 10 px, se lève, ou si `pointercancel` (défilement) |
| **Fermer** | le pointeur quitte la carte (`li`), clic n'importe où (le clic sur la carte ouvre le morceau normalement), défilement, Échap, fenêtre en arrière-plan | toucher hors de l'aperçu (ce toucher n'atteint pas la page), défilement, Échap (clavier), page en arrière-plan |
| **Ouvrir le morceau** | clic sur la carte (inchangé) | toucher l'aperçu ou la carte soulevée |

- Mac : la bulle a `pointer-events: none` (elle ne masque jamais la carte voisine au clic).
- iPad : le relâchement qui suit l'appui long **n'ouvre pas** le morceau (le `click` qui suit est ignoré). Sur `.songs li` : `-webkit-touch-callout: none`, `-webkit-user-select: none`, `user-select: none`, et `contextmenu` annulé sur `.song`. Pas de `touch-action: none` : le défilement reste libre. La vidéo et l'iframe ont `pointer-events: none` : le toucher est reçu par la bulle. Pas de menu d'actions pour l'instant.
- **Pas de raccourci clavier** : l'aperçu est un confort du pointeur et du doigt ; au clavier, Entrée ouvre déjà le morceau. Échap ferme l'aperçu sans autre effet.

## 4. États

- **Chargement** : la bulle s'ouvre sur `--canvas`, sans indicateur ; la vidéo apparaît (fondu 150 ms) à l'événement `playing` (YouTube : chargement de l'iframe).
- **Erreur** (fichier absent d'OPFS, `error` de la vidéo, lecture refusée, rien après 5 s) : la bulle se ferme en silence, aucune bannière. La carte reste utilisable.
- **Hors connexion** (`navigator.onLine === false`) : pas d'aperçu pour un morceau YouTube seul ; une vidéo locale fonctionne.
- **Vide** : sans vidéo, pas d'aperçu.

## 5. Mouvement

Ouverture : bulle en fondu + échelle 0,96 → 1, 150 ms ; iPad : soulèvement de la carte et fond en 150 ms. Fermeture immédiate. Sous `prefers-reduced-motion: reduce` : apparition sans animation, carte non agrandie (ombre seule), **la vidéo joue quand même** : Réduire les animations vise les mouvements de l'interface, pas un contenu demandé par un geste volontaire (1 s d'arrêt, appui long), et c'est l'objet même de la fonctionnalité.

## 6. Textes

Aucun texte visible. Seul texte : `title="Aperçu de la vidéo"` sur l'iframe (masqué par `aria-hidden`).

## 7. HIG

`hig-inputs` (pointeur : survol sans conséquence, délai volontaire ; toucher : appui long annulable, défilement préservé), `hig-components-menus` (aperçu de menu contextuel iPadOS : élément soulevé, fond atténué, toucher l'aperçu = ouvrir), `hig-foundations` (accessibilité : rien d'essentiel dans l'aperçu ; mouvement réduit), `hig-patterns` (chargement discret, échec silencieux d'un élément décoratif).
