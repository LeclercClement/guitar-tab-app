# Fiche UX — Mode hors ligne complet

## 1. Ce que fait l'utilisateur
Clément ouvre l'appli sans réseau et travaille comme d'habitude. Quand une nouvelle version est prête, il choisit lui-même le moment de l'installer, depuis la liste des morceaux.

## 2. Disposition
Aucun nouvel écran. Un seul ajout : une bannière sur l'écran liste, identique sur iPad (paysage, portrait) et Mac.

```
┌────────────────────────────────────────────────────────┐
│ Morceaux                          Réimporter   [⋯]     │
│ ┌────────────────────────────────────────────────────┐ │
│ │ Une nouvelle version est prête.                    │ │  bannière (.banner)
│ │                          [Mettre à jour]  [×]      │ │
│ └────────────────────────────────────────────────────┘ │
│ (bannières notice, installation, rappel de sauvegarde) │
│ Recherche, filtre, liste…                              │
└────────────────────────────────────────────────────────┘
```
- **Place** : en tête de `main`, au-dessus des autres bannières, dans son propre conteneur `role="status"` (présent en permanence, vide tant qu'il n'y a rien).
- **Écran morceau** : jamais de bannière. Si la version est prête pendant qu'une vidéo ou une tablature joue, rien ne change. La bannière apparaît au retour sur la liste. On ne recharge jamais l'appli sans un appui de Clément.
- **Pendant un import** : la bannière est masquée, comme les autres.

## 3. Commandes
| Commande | Rôle | Place / taille | Clavier (Mac) |
|---|---|---|---|
| **Mettre à jour** | Active la nouvelle version et recharge l'appli. Clément revient sur la liste. | Dans la bannière, à droite du texte, `.text-button`, ≥ 44 × 44 pt | Tab, puis Entrée |
| **×** | Masque la bannière jusqu'au prochain lancement. La nouvelle version s'appliquera alors toute seule. | Bord droit, `.icon-button` 44 × 44 pt, `aria-label="Fermer"` | Tab, puis Entrée |

Pas de raccourci dédié : l'action est rare. Les réglages sont déjà enregistrés au fil de l'eau, donc recharger ne perd rien.

## 4. États
- **Première visite en ligne** : la mise en cache se fait en silence. Aucun message.
- **Hors connexion** : l'appli s'ouvre normalement. Pas d'indicateur global. YouTube garde son message actuel dans SongView, inchangé.
- **Mise à jour prête** : la bannière ci-dessus.
- **Échec du téléchargement de la mise à jour** : aucun message. On garde la version en place, et le navigateur réessaiera plus tard.
- **Chargement, vide** : sans objet.

## 5. Textes (vouvoiement)
- Bannière : « Une nouvelle version est prête. »
- Bouton : « Mettre à jour »
- Fermer : `aria-label` « Fermer »

## 6. Règles HIG appliquées
- La mise à jour n'interrompt jamais une tâche en cours. Un retour discret, sans fenêtre modale, qu'on peut fermer. Rien n'est affiché quand tout va bien (mise en cache, hors connexion). — *hig-patterns (feedback, loading)*
- Texte court et concret, avec un verbe d'action sur le bouton. — *hig-foundations (writing)*
- Cibles d'au moins 44 pt, focus visible. L'annonce passe par `role="status"`, sans voler le focus. Pas d'animation ajoutée. Couleurs `--surface` existantes en mode clair et en mode sombre. — *hig-foundations (accessibility, motion, color)*, *hig-inputs (touch)*
- Comportement identique sur iPad et Mac. L'appli installée sur l'écran d'accueil s'ouvre sans réseau, comme une appli native. — *hig-platforms (iPadOS, macOS)*
