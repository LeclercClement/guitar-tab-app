# Fiche UX — Réimport : retirer les morceaux disparus du dossier

## 1. Ce que fait l'utilisateur
Clément réimporte son dossier `Guitare/` et, s'il le confirme, l'appli retire les morceaux dont le dossier n'existe plus.

## 2. Disposition
Aucun nouvel écran. Une seule nouveauté : une confirmation modale (`<dialog>` natif, `showModal()`), même style que « Tout effacer » (`.confirm`), identique sur iPad (paysage, portrait) et Mac. La liste des morceaux défile dans la boîte si elle est longue (`max-height: 40vh`, `overflow-y: auto`), titre et boutons restent visibles.

```
        ┌──────────────────────────────────────┐
        │ 2 morceaux ne sont plus dans le      │  titre <h2>, 17 px gras
        │ dossier Guitare                      │
        │ Leurs repères seront perdus. Les     │  texte secondaire
        │ fichiers restent dans iCloud Drive.  │
        │ ┌──────────────────────────────────┐ │
        │ │ Eagles — Hotel California        │ │  <ul>, 15 px, alignée à gauche,
        │ │ Sans artiste — Gammes            │ │  triée comme la bibliothèque
        │ └──────────────────────────────────┘ │
        │      [ Garder ]  [Retirer de l'appli]│  Garder à gauche, rouge à droite
        └──────────────────────────────────────┘
```

## 3. Déroulé (le plus simple et le plus sûr)
1. Clément choisit le dossier. `runImport` calcule les groupes et `missing` = morceaux de la bibliothèque dont l'`id` n'est dans aucun groupe.
2. **Avant toute copie**, si `missing` n'est pas vide et que la garde « mauvais dossier » ne s'applique pas : la confirmation s'ouvre et l'import attend la réponse.
3. « Retirer de l'appli » : les morceaux sont retirés **tout de suite** (dossier OPFS du morceau, puis entrée IndexedDB, donc repères compris ; dossier artiste supprimé s'il est vide). Cela libère de la place avant la copie. « Garder » ou Échap : rien n'est retiré.
4. Puis l'import continue comme aujourd'hui (progression, Annuler). Annuler la copie ne revient pas sur le retrait déjà confirmé.

Pourquoi avant : la question arrive juste après le geste de Clément, pas après plusieurs minutes de copie de vidéos. Il n'y a pas d'état à garder pendant la copie.

**Garde « mauvais dossier »** : si tous les morceaux de la bibliothèque seraient retirés (aucun morceau en commun avec le dossier choisi, par exemple s'il a choisi `Guitare/Eagles` ou un autre dossier), on ne propose **aucun** retrait. L'import se fait (ajouts seulement) et le résumé ajoute un avertissement. Pour vider l'appli, il y a « Tout effacer… ».

## 4. Commandes
| Commande | Rôle | Place / taille | Clavier (Mac) |
|---|---|---|---|
| **Garder** | Choix par défaut, non destructif : ferme et continue l'import sans rien retirer | Bas de la boîte, à gauche, `.text-button`, ≥ 44 pt de haut, `autofocus` | Échap, ou Entrée (il a le focus) |
| **Retirer de l'appli** | Retire les morceaux listés, puis continue l'import | Bas de la boîte, à droite, `.filled-button.destructive` (rouge), ≥ 44 pt | Tab puis Entrée / Espace |

`<form method="dialog">` avec `value="keep"` / `value="remove"` sur les boutons : Échap donne `returnValue === ''`, traité comme Garder. Pas de bouton « Annuler l'import » : Garder ne perd rien, et l'import a déjà son bouton Annuler. Pas de raccourci pour le bouton destructif.

## 5. États
- **Retrait en cours** : instantané en pratique ; pas d'indicateur propre, la progression d'import prend le relais.
- **Échec d'un retrait** : le morceau reste dans la liste ; le résumé (bandeau `role="alert"`) le signale.
- **Morceau retenu (dernier choisi) retiré** : plus de ligne cochée, aucune alerte.
- **Vide / hors connexion** : inchangés (étape 2). Si le dossier ne contient aucun morceau, le message « Aucun morceau trouvé… » existant s'affiche et rien n'est proposé.

## 6. Textes (vouvoiement)
- Titre : « 1 morceau n'est plus dans le dossier Guitare » / « 2 morceaux ne sont plus dans le dossier Guitare ».
- Texte : « Leurs repères seront perdus. Les fichiers restent dans iCloud Drive. » (au singulier : « Ses repères seront perdus. … »).
- Ligne : « Artiste — Morceau », ou « Sans artiste — Morceau ».
- Boutons : « Garder » / « Retirer de l'appli ».
- Résumé (`importSummary`, parties jointes par des virgules) : « 3 morceaux ajoutés, 2 mis à jour, 1 retiré. » / « 2 morceaux retirés. » / « Aucun changement. » / « Import annulé. 5 morceaux importés, 2 retirés. » Garder ne change pas le résumé.
- Garde mauvais dossier, ajouté au résumé : « Aucun morceau retiré : ce dossier n'a aucun morceau en commun avec l'appli. Vérifiez que vous avez choisi le dossier Guitare. »
- Échec : « Impossible de retirer : Eagles/Hotel California. »

## 7. Règles HIG appliquées
- Confirmation seulement pour une perte irréversible ; titre qui dit ce qui se passe, liste précise des éléments touchés ; bouton destructif rouge jamais par défaut ; bouton sûr à gauche, d'action à droite ; Échap = choix sûr — *hig-components-dialogs (alerts)*, *hig-patterns (feedback)*.
- Libellés d'action explicites (« Retirer de l'appli » plutôt que « OK »), rassurer sur ce qui n'est pas touché (iCloud Drive) — *hig-foundations (writing)*.
- Cibles ≥ 44 pt sur iPad, focus visible, Tab / Entrée / Échap sur Mac — *hig-inputs (keyboard, touch)*, *hig-foundations (accessibility)*.
- Rouge système `--destructive` lisible en clair et sombre ; ouverture du `<dialog>` sans animation ajoutée — *hig-foundations (color, dark-mode, motion)*.
- Ne pas faire attendre la question après un long travail ; état de la bibliothèque toujours cohérent — *hig-patterns (managing files, loading)*.

**À valider par Clément** : (1) renommer un dossier morceau = un retrait + un ajout, donc repères perdus (il le verra dans la liste) ; (2) avec la garde, un seul morceau restant ne peut pas être retiré par réimport (« Tout effacer… » le fait) ; (3) cette fiche remplace la règle (3) de l'étape 2 « réimporter ne supprime jamais ».
