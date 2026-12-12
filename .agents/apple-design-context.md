# Apple Design Context

## Product
- **Name**: GuitarTabApp
- **Description**: Appli web personnelle pour travailler la guitare : tablature (PDF ou Guitar Pro) à côté d'une vidéo, avec ralenti, boucle A-B et lecture audio de la tablature.
- **Category**: Musique / outil d'entraînement (usage personnel, un seul utilisateur)
- **Stage**: Development (MVP, étape 1 de `ROADMAP.md`)

## Platforms
| Platform | Supported | Min OS | Notes |
|----------|-----------|--------|-------|
| iOS      | No        |        | Écran trop petit pour tablature + vidéo |
| iPadOS   | Yes       | 26 (Safari 26) | Plateforme principale, tactile, paysage et portrait |
| macOS    | Yes       | 26 (Safari 26) | Souris, trackpad, raccourcis clavier |
| tvOS     | No        |        |       |
| watchOS  | No        |        |       |
| visionOS | No        |        |       |

Uniquement les appareils de Clément, à jour : le CSS et les API web récents sont permis sans contournement.

## Technology
- **UI Framework**: Web, React + TypeScript (Vite), pas de SwiftUI/UIKit. Éléments HTML natifs (`<button>`, `<input type="range">`, `<dialog>`, `<select>`), pas de bibliothèque de composants.
- **Architecture**: Une seule fenêtre, page unique. Écran principal partagé tablature / vidéo, séparation réglable.
- **Apple Technologies**: Aucune. Technologies utilisées : pdf.js, alphaTab, `<video>` natif (`playbackRate`, `preservesPitch`), API iframe YouTube, Google Drive (connexion Google).

## Design System
- **Base**: Valeurs système, pas de design system maison
- **Brand Colors**: Aucune. Couleurs système et contrastes conformes aux HIG.
- **Typography**: Police système (`-apple-system, BlinkMacSystemFont, system-ui`)
- **Icons**: Pas de SF Symbols (interdits sur le web) : icônes SVG simples au trait, ou du texte.
- **Dark Mode**: Prévu dès le départ via `prefers-color-scheme`
- **Dynamic Type**: N/A (web) ; tailles en `rem` pour suivre le zoom du navigateur
- **Design Assets**: Pas de Figma/Sketch. Les fiches `docs/ux/etape-<numero>.md` du ux-designer servent de maquettes.

## Accessibility
- **Target Level**: Baseline
- **Key Considerations**:
  - Cibles tactiles d'au moins 44 × 44 pt (non négociable)
  - Contrastes suffisants en clair et en sombre
  - Libellés accessibles sur toutes les commandes (surtout les boutons à icône)
  - Mouvements désactivés sous `prefers-reduced-motion`
  - Zones sûres via `env(safe-area-inset-*)` en plein écran
  - Raccourcis clavier sur Mac pour les actions fréquentes

## Users
- **Primary Persona**: Clément, seul utilisateur, guitariste qui apprend des morceaux à partir de tablatures et de vidéos.
- **Key Use Cases**:
  - Choisir un morceau dans une liste : tablature et vidéo se mettent en place toutes seules
  - Ralentir la vidéo (25 % à 100 %) sans changer la hauteur, boucler un passage A-B, avancer image par image
  - Lire une tablature PDF (pages, zoom) ou Guitar Pro (lecture audio avec curseur, tempo, boucle, pistes)
  - Retrouver les réglages de chaque morceau sur Mac comme sur iPad
- **Environment**: L'iPad posé à environ un mètre, guitare en main. Il touche l'écran d'une main, vite, sans viser.
- **Known Challenges**:
  - Commandes de lecture grandes, regroupées et toujours au même endroit
  - Tablature et vidéo doivent occuper le maximum de place
  - Disposition côte à côte en paysage, l'une sous l'autre en portrait
  - Limites de l'API YouTube (vitesse minimale de 0,25×, pas d'image par image fiable)
